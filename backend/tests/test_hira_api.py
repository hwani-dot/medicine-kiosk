import requests
import xml.etree.ElementTree as ET

# =========================
# 1) 설정
# =========================
SERVICE_KEY = "9c323e79cfce1af5e10ab3964b78b96717f8e130efb30948f995500881517b58"

# 약가기준정보조회서비스 요청 주소
API_URL = "http://apis.data.go.kr/B551182/durPrdlstInfoService/getDurPrdlstInfoList"

# 테스트할 약 이름
ITEM_NAME = "발트렉스정500밀리그램"

# =========================
# 2) HIRA API 호출
# =========================
def call_hira_api(item_name: str):
    params = {
        "serviceKey": SERVICE_KEY,
        "pageNo": 1,
        "numOfRows": 5,
        "itemName": item_name,
    }

    print(f"[HIRA API 조회 시작] 후보: {item_name}")
    response = requests.get(API_URL, params=params, timeout=20)
    print("[HTTP 상태코드]", response.status_code)
    print("[응답 본문 앞부분]")
    print(response.text[:1000])
    return response.text

# =========================
# 3) XML 파싱
# =========================
def parse_hira_xml(xml_text: str):
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        print("[XML 파싱 실패] 응답이 XML 형식이 아닐 수 있음")
        return
    
    # 에러 확인용 출력
    result_code = root.findtext(".//resultCode")
    result_msg = root.findtext(".//resultMsg")
    print("[resultCode]", result_code)
    print("[resultMsg]", result_msg)

    items = root.findall(".//item")
    print("[조회된 item 수]", len(items))

    if not items:
        print("[결과 없음]")
        return

    for idx, item in enumerate(items, 1):
        print(f"\n--- item {idx} ---")
        for child in item:
            tag = child.tag
            text = child.text.strip() if child.text else ""
            print(f"{tag}: {text}")

# =========================
# 4) 실행
# =========================
def main():
    xml_text = call_hira_api(ITEM_NAME)

    print("\n[원본 XML 일부 미리보기]")
    print(xml_text[:1000])  # 너무 길 수 있으니 앞부분만

    print("\n[XML 파싱 결과]")
    parse_hira_xml(xml_text)

if __name__ == "__main__":
    main()