import os
import re
import uuid
import pandas as pd
import requests
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from openai import OpenAI
from dotenv import load_dotenv
from difflib import get_close_matches
from google.cloud import vision
import pyttsx3

load_dotenv()
os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = "medicine-491101-37582b7d46e3.json"

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

CSV_PATH = "data/hira_drug_code.csv"
EASYDRUG_SERVICE_KEY = os.getenv("EASYDRUG_SERVICE_KEY")
EASYDRUG_API_URL = "http://apis.data.go.kr/1471000/DrbEasyDrugInfoService/getDrbEasyDrugList"

app = FastAPI()

# CORS 설정 (React PWA에서 호출 가능하게)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 텍스트 정규화
def normalize_text(text):
    text = str(text)
    text = re.sub(r"[\s\[\]\(\)\-~·,./:*]", "", text)
    return text.lower()

# HIRA CSV 로드
def load_hira_csv():
    try:
        df = pd.read_csv(CSV_PATH, encoding="cp949")
    except:
        df = pd.read_csv(CSV_PATH, encoding="euc-kr")
    df["한글상품명"] = df["한글상품명"].astype(str)
    df["_normalized_name"] = df["한글상품명"].apply(normalize_text)
    return df

hira_df = load_hira_csv()


# 약 이름 본체 추출
def extract_base_drug_name(text):
    text = str(text)
    text = re.sub(r"\s+", "", text)
    text = re.sub(r"\[.*?\]|\(.*?\)", "", text)
    m = re.search(r"([가-힣A-Za-z]+?(정|캡슐|시럽|액|과립|산|크림|연고|패치))", text)
    if m:
        return m.group(1)
    text = re.sub(r"(mg|밀리그램).*", "", text, flags=re.IGNORECASE)
    text = re.sub(r"[0-9A-Za-z]+$", "", text)
    return text


# 검색 키 생성
def build_search_keys(candidate):
    search_keys = []
    key1 = normalize_text(candidate)
    if key1:
        search_keys.append(("원문 검색", key1))
    base_name = extract_base_drug_name(candidate)
    key2 = normalize_text(base_name)
    if key2 and key2 not in [k for _, k in search_keys]:
        search_keys.append(("본체 검색", key2))
    looser_name = re.sub(r"(정|캡슐|시럽|액|과립|산|크림|연고|패치)$", "", base_name)
    key3 = normalize_text(looser_name)
    if len(key3) >= 2 and key3 not in [k for _, k in search_keys]:
        search_keys.append(("느슨한 검색", key3))
    return search_keys


# Google Vision OCR
def run_ocr(image_bytes: bytes):
    vision_client = vision.ImageAnnotatorClient()
    image = vision.Image(content=image_bytes)
    response = vision_client.text_detection(image=image)
    texts = response.text_annotations
    if not texts:
        return []
    full_text = texts[0].description
    return [line.strip() for line in full_text.splitlines() if line.strip()]


# GPT 약 이름 추출
def pick_drug_candidates(ocr_texts):
    joined = "\n".join(ocr_texts)
    prompt = f"""아래는 약봉지를 OCR로 인식한 텍스트입니다.

OCR 텍스트에서 약 이름으로 보이는 것만 추출해서 반환하세요.

조건:
- 약 이름만 추출 (복약 방법, 주의사항, 보관법, 효능 설명, 색상, 모양 설명 등은 제외)
- 약 이름은 보통 고유명사 + "정", "캡슐", "시럽", "액", "크림", "연고", "mg" 등이 포함됨
- 결과는 한 줄에 하나씩, 약 이름의 앞부분(제형명 포함, mg 제외)만 출력
- 약 이름이 없으면 "없음"이라고만 출력
- 마크다운 형식 없이 순수 텍스트로만 출력할 것

[OCR 텍스트]
{joined}
"""
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0
    )
    result = response.choices[0].message.content.strip()
    if result == "없음":
        return []
    return [
        line.strip() for line in result.splitlines()
        if line.strip() and line.strip() != "없음" and not line.strip().startswith("`")
    ]


# HIRA CSV 검색
def search_hira_csv(candidates):
    results = []
    for cand in candidates:
        search_keys = build_search_keys(cand)
        for label, key in search_keys:
            matches = hira_df[hira_df["_normalized_name"].str.contains(key, na=False)]
            if len(matches) > 0:
                exact = matches[matches["한글상품명"].str.startswith(cand)]
                if len(exact) > 0:
                    first = exact.iloc[0]
                else:
                    name_list = matches["한글상품명"].tolist()
                    close = get_close_matches(cand, name_list, n=1, cutoff=0.6)
                    if close:
                        first = matches[matches["한글상품명"] == close[0]].iloc[0]
                    else:
                        first = matches.loc[matches["한글상품명"].str.len().idxmin()]
                results.append({
                    "item_name": first["한글상품명"],
                    "entp_name": first["업체명"],
                    "drug_type": first["전문일반구분"],
                    "item_code": str(first["품목기준코드"])
                })
                break
    return results


# e약은요 API 조회
def search_easydrug(item_name: str):
    params = {
        "ServiceKey": EASYDRUG_SERVICE_KEY,
        "pageNo": 1,
        "numOfRows": 5,
        "itemName": item_name,
        "type": "json"
    }
    try:
        response = requests.get(EASYDRUG_API_URL, params=params, timeout=20)
        response.raise_for_status()
        data = response.json()
        items = data.get("body", {}).get("items", [])
        return items[0] if items else None
    except:
        return None


# 텍스트 요약
def summarize_text(text, max_len=60):
    if not text:
        return "정보가 없습니다."
    text = re.sub(r"<[^>]+>", "", str(text))
    text = re.sub(r"\s+", " ", text).strip()
    return text[:max_len] + ("..." if len(text) > max_len else "")


# 안내 문장 생성
def build_guide_script(hira_result, easydrug_result=None):
    item_name = hira_result.get("item_name", "약 정보")
    entp_name = hira_result.get("entp_name", "")
    drug_type = hira_result.get("drug_type", "")

    if easydrug_result:
        efcy = summarize_text(easydrug_result.get("efcyQesitm", ""))
        usage = summarize_text(easydrug_result.get("useMethodQesitm", ""))
        caution = summarize_text(easydrug_result.get("atpnQesitm", ""))
        return (
            f"{item_name} 안내입니다. 제조사는 {entp_name}입니다. "
            f"약 구분은 {drug_type}입니다. "
            f"효능은 {efcy} 사용법은 {usage} 주의사항은 {caution}"
        )
    return (
        f"{item_name} 안내입니다. 제조사는 {entp_name}입니다. "
        f"약 구분은 {drug_type}입니다. "
        f"현재 상세 복약 설명을 확인할 수 없어 기본 정보만 안내합니다."
    )


# GPT 쉬운 문장 변환
def simplify_script(guide_script: str):
    prompt = f"""아래는 약 안내 문장입니다. 누구나 이해하기 쉬운 말로 바꿔주세요.

조건:
- 어려운 의학 용어는 쉬운 말로 바꿀 것
- 문장은 짧고 명확하게
- 경어체 유지 (예: ~하세요, ~드세요)
- 약 이름, 제조사, 약 구분은 그대로 유지
- 마크다운 없이 순수 텍스트로 출력

[원본 안내 문장]
{guide_script}
"""
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0
    )
    return response.choices[0].message.content.strip()


# TTS 음성 파일 생성
def generate_tts(text: str, filename: str):
    output_path = f"outputs/{filename}"
    engine = pyttsx3.init()
    rate = engine.getProperty("rate")
    engine.setProperty("rate", max(120, rate - 40))
    voices = engine.getProperty("voices")
    for v in voices:
        if "KO-KR" in v.id or "Korean" in getattr(v, "name", ""):
            engine.setProperty("voice", v.id)
            break
    engine.save_to_file(text, output_path)
    engine.runAndWait()
    return output_path


# API 엔드포인트
@app.post("/scan")
async def scan_medicine(file: UploadFile = File(...)):
    try:
        # 이미지 읽기
        image_bytes = await file.read()

        # OCR
        ocr_texts = run_ocr(image_bytes)
        if not ocr_texts:
            return JSONResponse(status_code=400, content={"error": "OCR 결과 없음"})

        # 약 이름 추출
        candidates = pick_drug_candidates(ocr_texts)
        if not candidates:
            return JSONResponse(status_code=400, content={"error": "약 이름 후보 없음"})

        # HIRA CSV 검색
        hira_results = search_hira_csv(candidates)
        if not hira_results:
            return JSONResponse(status_code=400, content={"error": "약 식별 실패"})

        # 각 약 정보 처리
        drug_list = []
        for i, hira_result in enumerate(hira_results, 1):
            easydrug_result = None
            if hira_result.get("drug_type") == "일반의약품":
                easydrug_result = search_easydrug(hira_result["item_name"])

            guide_script = build_guide_script(hira_result, easydrug_result)
            simple_script = simplify_script(guide_script)

            # TTS 생성
            tts_filename = f"drug_guide_{uuid.uuid4().hex[:8]}.mp3"
            tts_path = generate_tts(simple_script, tts_filename)

            drug_list.append({
                "item_name": hira_result["item_name"],
                "entp_name": hira_result["entp_name"],
                "drug_type": hira_result["drug_type"],
                "guide_text": simple_script,
                "tts_file": tts_filename
            })

        return JSONResponse(content={"drugs": drug_list})

    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"error": str(e)})

@app.get("/")
def root():
    return {"message": "복약 안내 API 서버 동작 중"}