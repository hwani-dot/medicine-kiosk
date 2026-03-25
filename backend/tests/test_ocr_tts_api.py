import re
import cv2
import numpy as np
import pandas as pd
import easyocr
import pyttsx3
import requests
import os
from openai import OpenAI
from dotenv import load_dotenv
from difflib import get_close_matches
from google.cloud import vision

os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = "medicine-491101-b1b3a58a48e1.json"

load_dotenv()
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

# 설정
IMAGE_PATH = "images/pill_bag.jpg"
CSV_PATH = "data/hira_drug_code.csv"
EASYDRUG_SERVICE_KEY = os.getenv("EASYDRUG_SERVICE_KEY")
EASYDRUG_API_URL = "http://apis.data.go.kr/1471000/DrbEasyDrugInfoService/getDrbEasyDrugList"


# HIRA CSV 로드
def load_hira_csv():
    try:
        df = pd.read_csv(CSV_PATH, encoding="cp949")
    except:
        df = pd.read_csv(CSV_PATH, encoding="euc-kr")

    df["한글상품명"] = df["한글상품명"].astype(str)
    df["_normalized_name"] = df["한글상품명"].apply(normalize_text)
    return df


# 이미지 기울기 감지 후 보정
def correct_skew(gray):
    edges = cv2.Canny(gray, 50, 150, apertureSize=3)
    lines = cv2.HoughLinesP(edges, 1, np.pi / 180, threshold=100,
                             minLineLength=100, maxLineGap=10)

    if lines is None:
        print("[기울기 보정] 직선 감지 실패, 원본 유지")
        return gray

    angles = []
    for line in lines:
        x1, y1, x2, y2 = line[0]
        if x2 - x1 == 0:
            continue
        angle = np.degrees(np.arctan2(y2 - y1, x2 - x1))
        if -20 < angle < 20:
            angles.append(angle)

    if not angles:
        print("[기울기 보정] 유효한 각도 없음, 원본 유지")
        return gray

    median_angle = np.median(angles)
    print(f"[기울기 보정] 감지 각도: {median_angle:.2f}도")

    if abs(median_angle) < 0.5:
        print("[기울기 보정] 기울기 미미, 보정 생략")
        return gray

    h, w = gray.shape
    center = (w // 2, h // 2)
    M = cv2.getRotationMatrix2D(center, median_angle, 1.0)
    rotated = cv2.warpAffine(gray, M, (w, h),
                              flags=cv2.INTER_CUBIC,
                              borderMode=cv2.BORDER_REPLICATE)
    print(f"[기울기 보정] {median_angle:.2f}도 보정 완료")
    return rotated


# OCR 인식률 향상을 위한 이미지 전처리
def preprocess_image(image_path: str):
    img = cv2.imread(image_path)

    # 그레이스케일 변환
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # 이미지 크기에 따라 배율 자동 조정
    h, w = gray.shape
    target = 1500
    scale = max(target / min(h, w), 1.0)
    gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    print(f"[이미지 크기] {w}x{h} → 배율 {scale:.1f}x 적용")

    # 기울기 보정
    gray = correct_skew(gray)

    # 노이즈 제거
    denoised = cv2.GaussianBlur(gray, (3, 3), 0)

    # 언샤프 마스킹으로 글씨 선명하게
    blurred = cv2.GaussianBlur(denoised, (0, 0), 3)
    sharpened = cv2.addWeighted(denoised, 1.8, blurred, -0.8, 0)

    # 대비 향상 (이미지 크기에 따라 자동 조정)
    tile = max(4, min(h, w) // 100)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(tile, tile))
    enhanced = clahe.apply(sharpened)
    print(f"[CLAHE] tileGridSize={tile}x{tile}")

    # 배경이 복잡한 경우 이진화 적용
    std = np.std(enhanced)
    print(f"[이미지 표준편차] {std:.1f}")
    if std < 60:
        _, enhanced = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        print("[이진화 적용]")
    else:
        print("[이진화 미적용 - 이미지 대비 충분]")

    output_path = "images/preprocessed_easyocr.jpg"
    cv2.imwrite(output_path, enhanced)
    print(f"[전처리 완료] 저장 경로: {output_path}")

    return enhanced


# Google Cloud Vision API로 이미지에서 텍스트 추출
def run_ocr(image_path: str):
    print("\n[Google Cloud Vision OCR 시작]")

    client = vision.ImageAnnotatorClient()

    with open(image_path, "rb") as f:
        content = f.read()

    image = vision.Image(content=content)
    response = client.text_detection(image=image)
    texts = response.text_annotations

    if not texts:
        print("[결과 없음]")
        return []

    full_text = texts[0].description
    lines = [line.strip() for line in full_text.splitlines() if line.strip()]

    print("[OCR 결과]")
    for i, line in enumerate(lines, 1):
        print(f"{i}. {line}")

    return lines


# GPT로 OCR 결과에서 약 이름만 추출
def pick_drug_candidates_with_gpt(ocr_texts):
    print("\n[GPT 약 이름 후보 추출 시작]")

    joined = "\n".join(ocr_texts)

    prompt = f"""아래는 약봉지를 OCR로 인식한 텍스트입니다.

OCR 텍스트에서 약 이름으로 보이는 것만 추출해서 반환하세요.

조건:
- 약 이름만 추출 (복약 방법, 주의사항, 보관법, 효능 설명, 색상, 모양 설명 등은 제외)
- 약 이름은 보통 고유명사 + "정", "캡슐", "시럽", "액", "크림", "연고", "mg" 등이 포함됨
- 결과는 한 줄에 하나씩, 약 이름의 앞부분(제형명 포함, mg 제외)만 출력
  예시: "슈다페드정", "레오다제정", "몬테나츄정"
- 약 이름이 없으면 "없음"이라고만 출력
- 마크다운 형식 없이 순수 텍스트로만 출력할 것 (백틱, 코드블록 사용 금지)

[OCR 텍스트]
{joined}
"""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0
    )

    result = response.choices[0].message.content.strip()
    print(f"[GPT 응답]\n{result}")

    if result == "없음":
        return []

    candidates = [
        line.strip() for line in result.splitlines()
        if line.strip() and line.strip() != "없음" and not line.strip().startswith("`")
    ]

    print("\n[약 이름 후보들]")
    for i, c in enumerate(candidates, 1):
        print(f"{i}. {c}")

    return candidates


# 검색 비교를 위한 텍스트 정규화 (공백, 특수문자 제거 + 소문자화)
def normalize_text(text):
    text = str(text)
    text = re.sub(r"[\s\[\]\(\)\-~·,./:*]", "", text)
    text = text.lower()
    return text


# OCR 후보에서 약 이름 본체 추출 (mg, 괄호 설명 제거)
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


# 원문 → 본체 → 느슨한 검색 순서로 검색 키 생성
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


# HIRA CSV에서 약 이름 검색 (정확 매칭 → 유사도 → 길이 순으로 선택)
def search_hira_csv_all(df, candidates):
    print("\n[HIRA CSV 검색 시작]")

    results = []

    for cand in candidates:
        print(f"\n후보 검색: {cand}")
        search_keys = build_search_keys(cand)
        found = False

        for label, key in search_keys:
            print(f" - {label}: {key}")
            matches = df[df["_normalized_name"].str.contains(key, na=False)]

            if len(matches) > 0:
                print(f"[{label} 성공] {len(matches)}건")
                print(matches[["한글상품명", "업체명", "전문일반구분", "품목기준코드"]].head(5))

                # 1순위: 후보명으로 시작하는 것
                exact = matches[matches["한글상품명"].str.startswith(cand)]
                if len(exact) > 0:
                    first = exact.iloc[0]
                    print(f"[정확 매칭] {first['한글상품명']}")
                else:
                    # 2순위: 유사도 매칭
                    name_list = matches["한글상품명"].tolist()
                    close = get_close_matches(cand, name_list, n=1, cutoff=0.6)
                    if close:
                        first = matches[matches["한글상품명"] == close[0]].iloc[0]
                        print(f"[유사도 매칭] {close[0]}")
                    else:
                        # 3순위: 이름 길이가 가장 짧은 것
                        first = matches.loc[matches["한글상품명"].str.len().idxmin()]
                        print(f"[길이 기반 매칭] {first['한글상품명']}")

                results.append({
                    "matched": True,
                    "source": "HIRA_CSV",
                    "ocr_candidate": cand,
                    "item_name": first["한글상품명"],
                    "entp_name": first["업체명"],
                    "drug_type": first["전문일반구분"],
                    "item_code": str(first["품목기준코드"])
                })
                found = True
                break

        if not found:
            print("[일치 결과 없음]")

    return results


# e약은요 API로 일반의약품 상세 정보 조회
def search_easydrug_api(item_name: str):
    print(f"\n[e약은요 API 조회 시작] - 후보: {item_name}")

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
        body = data.get("body", {})
        items = body.get("items", [])

        if not items:
            print("[e약은요 결과] 검색 결과 없음")
            return None

        item = items[0]
        print("[e약은요 첫 결과]")
        print("제품명:", item.get("itemName", ""))
        print("업체명:", item.get("entpName", ""))

        return item

    except Exception as e:
        print(f"[e약은요 API 오류] {e}")
        return None


# 약 정보를 안내 문장으로 조합
def summarize_text(text, max_len=60):
    if not text:
        return "정보가 없습니다."
    text = re.sub(r"<[^>]+>", "", str(text))
    text = re.sub(r"\s+", " ", text).strip()
    return text[:max_len] + ("..." if len(text) > max_len else "")


def build_guide_script(hira_result, easydrug_result=None):
    item_name = hira_result.get("item_name", "약 정보")
    entp_name = hira_result.get("entp_name", "")
    drug_type = hira_result.get("drug_type", "")

    if easydrug_result:
        efcy = summarize_text(easydrug_result.get("efcyQesitm", ""))
        usage = summarize_text(easydrug_result.get("useMethodQesitm", ""))
        caution = summarize_text(easydrug_result.get("atpnQesitm", ""))

        script = (
            f"{item_name} 안내입니다. "
            f"제조사는 {entp_name} 입니다. "
            f"약 구분은 {drug_type} 입니다. "
            f"효능은 {efcy} "
            f"사용법은 {usage} "
            f"주의사항은 {caution}"
        )
    else:
        script = (
            f"{item_name} 안내입니다. "
            f"제조사는 {entp_name} 입니다. "
            f"약 구분은 {drug_type} 입니다. "
            f"현재 상세 복약 설명 API 조회 결과는 없어서, "
            f"기본 식별 정보만 안내합니다."
        )

    return script


# GPT로 안내 문장을 쉬운 말로 변환
def simplify_guide_script(guide_script: str):
    print("\n[GPT 쉬운 문장 변환 시작]")

    prompt = f"""아래는 약 안내 문장입니다.
고령층이 이해하기 쉬운 말로 바꿔주세요.

조건:
- 어려운 의학 용어나 전문 용어는 쉬운 말로 바꿀 것
- 문장은 짧고 명확하게
- 경어체 유지 (예: ~하세요, ~드세요)
- 예시:
  - "1일 3회 식후 복용" → "하루 세 번, 밥 먹고 나서 드세요"
  - "혈전 생성 억제" → "피가 굳는 것을 막아줘요"
  - "과민증 환자" → "알레르기가 있는 분"
  - "소화성궤양" → "위궤양이 있는 분"
  - "금기" → "드시면 안 돼요"
- 약 이름, 제조사, 약 구분은 그대로 유지
- 전체 흐름은 유지하되 고령층이 바로 이해할 수 있는 수준으로 변환

[원본 안내 문장]
{guide_script}
"""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0
    )

    result = response.choices[0].message.content.strip()
    print(f"[쉬운 문장 변환 결과]\n{result}")

    return result


# 쉬운 문장을 TTS 음성 파일로 저장
def save_tts(text: str, output_path="outputs/drug_guide.mp3"):
    print(f"\n[TTS 저장 시작] -> {output_path}")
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
    print("[TTS 완료]")


# 전체 실행
def main():
    hira_df = load_hira_csv()

    # OCR
    ocr_texts = run_ocr(IMAGE_PATH)

    if not ocr_texts:
        print("\n[중단] OCR 결과가 없음")
        return

    # GPT로 약 이름 추출
    candidates = pick_drug_candidates_with_gpt(ocr_texts)

    if not candidates:
        print("\n[중단] GPT가 약 이름 후보를 찾지 못했음")
        return

    # HIRA CSV 검색
    hira_results = search_hira_csv_all(hira_df, candidates)

    if not hira_results:
        print("\n[중단] HIRA CSV에서 약 식별 실패")
        return

    # 각 약마다 e약은요 조회 + 안내 문장 생성 + TTS 저장
    for i, hira_result in enumerate(hira_results, 1):
        print(f"\n{'='*50}")
        print(f"[{i}번째 약 안내]")

        easydrug_result = None
        if hira_result.get("drug_type") == "일반의약품":
            easydrug_result = search_easydrug_api(hira_result["item_name"])
        else:
            print("[안내] 전문의약품으로 식별되어 e약은요 상세 조회는 건너뜀")

        guide_script = build_guide_script(hira_result, easydrug_result)
        print("\n[최종 안내 문장 (원문)]")
        print(guide_script)

        simple_script = simplify_guide_script(guide_script)

        output_path = f"outputs/drug_guide_{i}.mp3"
        save_tts(simple_script, output_path)

    print("\n[성공] 전체 흐름 완료")


if __name__ == "__main__":
    main()