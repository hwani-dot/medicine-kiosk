import pytesseract
from PIL import Image

pytesseract.pytesseract.tesseract_cmd = r"C:\Users\leeja\AppData\Local\Programs\Tesseract-OCR\tesseract.exe"

IMAGE_PATH = "images/pill_bag.jpg"

img = Image.open(IMAGE_PATH)
text = pytesseract.image_to_string(img, lang="kor+eng")

print("[Tesseract OCR 결과]")
print(text)