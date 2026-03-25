import re
import cv2
import numpy as np
import pandas as pd
import easyocr
from openai import OpenAI
from dotenv import load_dotenv
import os

load_dotenv()
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

IMAGE_PATH = "images/pill_bag.jpg"
CSV_PATH = "data/hira_drug_code.csv"


def load_csv():
    try:
        df = pd.read_csv(CSV_PATH, encoding="cp949")
    except:
        df = pd.read_csv(CSV_PATH, encoding="euc-kr")
    return df


def preprocess_image(image_path: str):
    img = cv2.imread(image_path)

    # 1. 그레이스케일 변환
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # 2. 이미지 크기에 따라 배율 자동 조정
    h, w = gray.shape
    target = 1500
    scale = max(target / min(h, w), 1.0)
    gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    print(f"[이미지 크기] {w}x{h} → 배율 {scale:.1f}x 적용")

    # 3. 노이즈 제거
    denoised = cv2.GaussianBlur(gray, (3, 3), 0)

    # 4. 언샤프 마스킹
    blurred = cv2.GaussianBlur(denoised, (0, 0), 3)
    sharpened = cv2.addWeighted(denoised, 1.8, blurred, -0.8, 0)

    # 5. 대비 향상 (CLAHE)
    tile = max(4, min(h, w) // 100)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(tile, tile))
    enhanced = clahe.apply(sharpened)
    print(f"[CLAHE] tileGridSize={tile}x{tile}")

    output_path = "images/preprocessed_easyocr.jpg"
    cv2.imwrite(output_path, enhanced)
    print(f"[전처리 완료] 저장 경로: {output_path}")

    return enhanced


def run_easyocr(enhanced):
    print("\n[EasyOCR 텍스트 영역 감지 시작]")
    reader = easyocr.Reader(['ko', 'en'], gpu=False)

    results = reader.readtext(enhanced, detail=1, paragraph=False)

    ocr_texts = []
    for (bbox, text, conf) in results:
        if conf < 0.3:
            continue

        text = text.strip()
        if not text:
            continue

        (tl, tr, br, bl) = bbox
        x1, y1 = int(tl[0]), int(tl[1])
        x2, y2 = int(br[0]), int(br[1])

        if (x2 - x1) < 20 or (y2 - y1) < 10:
            continue

        ocr_texts.append(text)

    print("[OCR 결과]")
    for i, text in enumerate(ocr_texts, 1):
        print(f"{i}. {text}")

    return ocr_texts


def pick_drug_candidates_with_gpt(ocr_texts, df, drug_name_col="한글상품명"):
    print("\n[GPT 약 이름 후보 추출 시작]")

    joined = "\n".join(ocr_texts)

    prompt = f"""아래는 약봉지를 OCR로 인식한 텍스트입니다.
OCR 특성상 글자가 잘못 인식된 경우가 있을 수 있습니다.

OCR 텍스트에서 약 이름으로 보이는 것만 추출하고, 오인식된 글자를 교정해서 반환하세요.

조건:
- 약 이름만 추출 (복약 방법, 주의사항, 보관법, 효능 설명, 색상, 모양 설명 등은 제외)
- 약 이름은 보통 고유명사 + "정", "캡슐", "시럽", "액", "크림", "연고", "mg" 등이 포함됨
- 결과는 한 줄에 하나씩, 교정된 약 이름의 앞부분(제형명 포함, mg 제외)만 출력
  예시: "슈다페드정", "레오다제정", "몬테나츄정"
- 약 이름이 없으면 "없음"이라고만 출력

[OCR 오인식 교정 기준]
한국 약 이름은 고유명사이므로 아래 패턴을 참고해서 가장 약 이름처럼 보이는 형태로 교정할 것.

1. 자음 오인식
   - ㄷ ↔ ㅍ (예: 되드 → 페드)
   - ㅈ ↔ ㅊ (예: 주정 → 츄정)
   - ㄴ ↔ ㅁ (예: 나 → 마)
   - ㄹ ↔ ㄴ (예: 리 → 니)
   - ㅂ ↔ ㅍ (예: 바 → 파)
   - ㄱ ↔ ㅋ (예: 가 → 카)

2. 모음 오인식
   - ㅜ ↔ ㅠ (예: 주 → 츄)
   - ㅗ ↔ ㅛ (예: 오 → 요)
   - ㅓ ↔ ㅏ (예: 버 → 바)
   - ㅐ ↔ ㅔ (예: 래 → 레)

3. 숫자/영문 혼동
   - 숫자 0 ↔ 영문 O (예: 1ODmg → 100mg, 3OOmg → 300mg)
   - 숫자 1 ↔ 영문 l
   - 숫자 5 ↔ 영문 S (예: Smg → 5mg)
   - 숫자 6 ↔ 영문 G
   - 숫자 8 ↔ 영문 B

4. 받침 오인식
   - 받침 탈락 또는 추가
   - 쌍자음 오인식 (예: ㄲ ↔ ㄱ, ㄸ ↔ ㄷ)
   - 캡슐 오인식 (예: 컵술 → 캡슐, 캅슐 → 캡슐, 고프 → 코프)

5. 기타
   - 띄어쓰기 오인식으로 붙거나 떨어진 경우 약 이름 단위로 묶어서 처리
   - 대괄호, 소괄호 안 내용은 약 이름이 아닐 가능성이 높으므로 제외
   - 확신이 없으면 가장 약 이름처럼 보이는 형태로 교정할 것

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
        if line.strip() and line.strip() != "없음"
    ]

    print("\n[약 이름 후보들]")
    for i, c in enumerate(candidates, 1):
        print(f"{i}. {c}")

    return candidates


def normalize_text(text):
    text = str(text)
    text = re.sub(r"[\s\[\]\(\)\-~·,./:*]", "", text)
    text = text.lower()
    return text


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


def search_in_csv(df, candidates, drug_name_col="한글상품명"):
    print("\n[CSV 검색 시작]")

    df[drug_name_col] = df[drug_name_col].astype(str)
    df["_normalized_name"] = df[drug_name_col].apply(normalize_text)

    found_any = False

    for cand in candidates:
        print(f"\n후보 검색: {cand}")

        search_keys = build_search_keys(cand)
        matched = None

        for label, key in search_keys:
            print(f" - {label}: {key}")

            matches = df[df["_normalized_name"].str.contains(key, na=False)]

            if len(matches) > 0:
                matched = matches
                print(f"[{label} 성공] {len(matches)}건")
                print(matches[[drug_name_col, "업체명", "전문일반구분", "품목기준코드"]].head(5))
                found_any = True
                break

        if matched is None:
            print("[일치 결과 없음]")

    if not found_any:
        print("\n[최종] CSV에서 일치하는 약을 찾지 못했음")


def main():
    df = load_csv()

    print("[CSV 컬럼명]")
    print(df.columns.tolist())

    enhanced = preprocess_image(IMAGE_PATH)
    ocr_texts = run_easyocr(enhanced)

    if not ocr_texts:
        print("\n[중단] OCR 결과가 없음")
        return

    candidates = pick_drug_candidates_with_gpt(ocr_texts, df)

    if not candidates:
        print("\n[중단] GPT가 약 이름 후보를 찾지 못했음")
        return

    search_in_csv(df, candidates, "한글상품명")


if __name__ == "__main__":
    main()