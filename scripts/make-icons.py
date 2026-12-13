#!/usr/bin/env python3
"""สร้างไอคอนแอปทั้งหมดจากรูปโลโก้ต้นฉบับ  assets/source/logo.png

- ตัดขอบขาว/โปร่งใสรอบนอก และตัดมุมโค้งออก (iOS/Android ใส่มุมโค้งให้เอง)
- icon.png           1024x1024 ทึบ (iOS + ทั่วไป)
- adaptive-icon.png  ภาพหน้า Android ย่อให้อยู่ใน safe zone
- adaptive-bg.png    พื้นหลัง Android (ภาพเดียวกันขยาย+เบลอ ให้สีต่อกันเนียน)
- splash-icon.png    โลโก้แบบมุมโค้งสำหรับหน้าเปิดแอป
- favicon.png

ใช้งาน:  pip install pillow && python3 scripts/make-icons.py
"""
import os
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..")
SRC = os.path.join(ROOT, "assets", "source", "logo.png")
OUT = os.path.join(ROOT, "assets", "images")

if not os.path.exists(SRC):
    sys.exit(f"ไม่พบ {SRC}")

img = Image.open(SRC).convert("RGBA")

# 1) หากรอบของตัวภาพ: พิกเซลที่ไม่โปร่งใสและไม่ใช่สีขาว
flat = Image.new("RGBA", img.size, (255, 255, 255, 255))
flat.alpha_composite(img)
diff = ImageChops.difference(flat.convert("RGB"), Image.new("RGB", img.size, (255, 255, 255)))
mask = diff.convert("L").point(lambda v: 255 if v > 40 else 0)
bbox = mask.getbbox()
if not bbox:
    sys.exit("หาโลโก้ในรูปไม่เจอ")
art = flat.crop(bbox).convert("RGB")
w, h = art.size
side = min(w, h)
art = art.crop(((w - side) // 2, (h - side) // 2, (w - side) // 2 + side, (h - side) // 2 + side))

# 2) ตัดมุมโค้งออก: ตัดขอบเข้าไปเล็กน้อยจนมุมเป็นภาพเต็ม
inset = int(side * 0.085)
square = art.crop((inset, inset, side - inset, side - inset)).resize((1024, 1024), Image.LANCZOS)

square.save(os.path.join(OUT, "icon.png"))
print("icon.png")

# 3) Android adaptive icon
# Android ตัดไอคอนเป็นวงกลม/สี่เหลี่ยมมน และเห็นแค่ ~66% ตรงกลาง
# พื้นหลัง = ภาพเดียวกันขยาย+เบลอ, ภาพหน้า = ย่อให้อยู่ในพื้นที่ปลอดภัย แล้วไล่ขอบให้จางกลืนกับพื้นหลัง (ไม่มีกรอบซ้อน)
bg = square.resize((1400, 1400), Image.LANCZOS).crop((188, 188, 1212, 1212)).filter(ImageFilter.GaussianBlur(60))
bg.save(os.path.join(OUT, "adaptive-bg.png"))
SIZE = 700
fg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
inner = square.resize((SIZE, SIZE), Image.LANCZOS).convert("RGBA")
feather = Image.new("L", (SIZE, SIZE), 0)
pad = 46
ImageDraw.Draw(feather).rounded_rectangle((pad, pad, SIZE - pad, SIZE - pad), radius=120, fill=255)
inner.putalpha(feather.filter(ImageFilter.GaussianBlur(pad * 0.55)))
fg.alpha_composite(inner, ((1024 - SIZE) // 2, (1024 - SIZE) // 2))
fg.save(os.path.join(OUT, "adaptive-icon.png"))
print("adaptive-icon.png / adaptive-bg.png")

# 4) splash: โลโก้มุมโค้ง พื้นโปร่งใส
splash = art.resize((512, 512), Image.LANCZOS).convert("RGBA")
m = Image.new("L", (512, 512), 0)
ImageDraw.Draw(m).rounded_rectangle((0, 0, 511, 511), radius=110, fill=255)
splash.putalpha(m.filter(ImageFilter.GaussianBlur(1)))
splash.save(os.path.join(OUT, "splash-icon.png"))
print("splash-icon.png")

square.resize((48, 48), Image.LANCZOS).save(os.path.join(OUT, "favicon.png"))
print("favicon.png")

# 5) ภาพตัวอย่างว่า Android จะตัดไอคอนออกมาหน้าตาแบบไหน (วงกลม / สี่เหลี่ยมมน)
c = Image.open(os.path.join(OUT, "adaptive-bg.png")).convert("RGBA")
c.alpha_composite(Image.open(os.path.join(OUT, "adaptive-icon.png")))
v = int(1024 * 72 / 108)
o = (1024 - v) // 2
vis = c.crop((o, o, o + v, o + v)).resize((300, 300), Image.LANCZOS)
prev = Image.new("RGB", (640, 320), "white")
for k, shape in enumerate(["circle", "squircle"]):
    m = Image.new("L", (300, 300), 0)
    d = ImageDraw.Draw(m)
    if shape == "circle":
        d.ellipse((0, 0, 299, 299), fill=255)
    else:
        d.rounded_rectangle((0, 0, 299, 299), radius=80, fill=255)
    prev.paste(vis, (10 + k * 320, 10), m)
prev.save(os.path.join(ROOT, "assets", "source", "android-preview.png"))
print("android-preview.png")
