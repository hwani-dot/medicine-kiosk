import cv2
import numpy as np
import easyocr

IMAGE_PATH = "images/pill_bag.jpg"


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

    # 3. 기울기 보정
    gray = correct_skew(gray)

    # 4. 노이즈 제거
    denoised = cv2.GaussianBlur(gray, (3, 3), 0)

    # 5. 언샤프 마스킹
    blurred = cv2.GaussianBlur(denoised, (0, 0), 3)
    sharpened = cv2.addWeighted(denoised, 1.8, blurred, -0.8, 0)

    # 6. 대비 향상 (CLAHE)
    tile = max(4, min(h, w) // 100)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(tile, tile))
    enhanced = clahe.apply(sharpened)
    print(f"[CLAHE] tileGridSize={tile}x{tile}")

    # 7. 이진화 조건부 적용
    # 표준편차가 낮으면 배경이 복잡한 것으로 판단해서 이진화 적용
    std = np.std(enhanced)
    print(f"[이미지 표준편차] {std:.1f}")
    if std < 60:
        _, enhanced = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        print("[이진화 적용]")
    else:
        print("[이진화 미적용 - 이미지 대비 충분]")

    output_path = "images/preprocessed_test.jpg"
    cv2.imwrite(output_path, enhanced)
    print(f"[전처리 완료] 저장 경로: {output_path}")

    return enhanced


def correct_skew(gray):
    """
    이미지 기울기 감지 후 보정
    """
    # 엣지 감지
    edges = cv2.Canny(gray, 50, 150, apertureSize=3)

    # 허프 변환으로 직선 감지
    lines = cv2.HoughLinesP(edges, 1, np.pi / 180, threshold=100,
                             minLineLength=100, maxLineGap=10)

    if lines is None:
        print("[기울기 보정] 직선 감지 실패, 원본 유지")
        return gray

    # 감지된 직선들의 각도 계산
    angles = []
    for line in lines:
        x1, y1, x2, y2 = line[0]
        if x2 - x1 == 0:
            continue
        angle = np.degrees(np.arctan2(y2 - y1, x2 - x1))
        # 너무 기울어진 건 제외 (-20 ~ 20도만)
        if -20 < angle < 20:
            angles.append(angle)

    if not angles:
        print("[기울기 보정] 유효한 각도 없음, 원본 유지")
        return gray

    median_angle = np.median(angles)
    print(f"[기울기 보정] 감지 각도: {median_angle:.2f}도")

    # 기울기가 0.5도 이상일 때만 보정
    if abs(median_angle) < 0.5:
        print("[기울기 보정] 기울기 미미, 보정 생략")
        return gray

    # 회전 보정
    h, w = gray.shape
    center = (w // 2, h // 2)
    M = cv2.getRotationMatrix2D(center, median_angle, 1.0)
    rotated = cv2.warpAffine(gray, M, (w, h),
                              flags=cv2.INTER_CUBIC,
                              borderMode=cv2.BORDER_REPLICATE)
    print(f"[기울기 보정] {median_angle:.2f}도 보정 완료")
    return rotated


def detect_and_crop_text_regions(enhanced, scale):
    print("[텍스트 영역 감지 시작]")
    reader = easyocr.Reader(['ko', 'en'], gpu=False)
    results = reader.readtext(enhanced, detail=1, paragraph=False)

    vis = cv2.cvtColor(enhanced, cv2.COLOR_GRAY2BGR)

    cropped_list = []
    for (bbox, text, conf) in results:
        if conf < 0.2:
            continue

        (tl, tr, br, bl) = bbox
        x1, y1 = int(tl[0]), int(tl[1])
        x2, y2 = int(br[0]), int(br[1])

        if (x2 - x1) < 20 or (y2 - y1) < 10:
            continue

        pad = 5
        x1 = max(0, x1 - pad)
        y1 = max(0, y1 - pad)
        x2 = min(enhanced.shape[1], x2 + pad)
        y2 = min(enhanced.shape[0], y2 + pad)

        crop = enhanced[y1:y2, x1:x2]
        crop_enlarged = cv2.resize(crop, None, fx=2.0, fy=2.0, interpolation=cv2.INTER_CUBIC)
        cropped_list.append((crop_enlarged, text))

        cv2.rectangle(vis, (x1, y1), (x2, y2), (0, 255, 0), 2)
        cv2.putText(vis, text[:10], (x1, y1 - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 1)

    print(f"[감지된 텍스트 영역] {len(cropped_list)}개")

    cv2.namedWindow("텍스트 영역 감지 결과", cv2.WINDOW_NORMAL)
    cv2.resizeWindow("텍스트 영역 감지 결과", 1280, 720)
    cv2.moveWindow("텍스트 영역 감지 결과", 100, 100)
    cv2.imshow("텍스트 영역 감지 결과", vis)
    cv2.waitKey(0)
    cv2.destroyAllWindows()

    return cropped_list


def main():
    enhanced = preprocess_image(IMAGE_PATH)
    cropped_list = detect_and_crop_text_regions(enhanced, 1.0)

    print("\n[감지된 텍스트 목록]")
    for i, (crop, text) in enumerate(cropped_list, 1):
        print(f"{i}. {text}")


if __name__ == "__main__":
    main()