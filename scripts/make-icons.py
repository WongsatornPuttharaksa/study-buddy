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
bg = square.resize((1024, 1024)).filter(ImageFilter.GaussianBlur(48))
bg.save(os.path.join(OUT, "adaptive-bg.png"))
fg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
inner = square.resize((760, 760), Image.LANCZOS).convert("RGBA")
r = Image.new("L", (760, 760), 0)
ImageDraw.Draw(r).rounded_rectangle((0, 0, 759, 759), radius=150, fill=255)
r = r.filter(ImageFilter.GaussianBlur(1))
inner.putalpha(r)
fg.alpha_composite(inner, ((1024 - 760) // 2, (1024 - 760) // 2))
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
