#!/usr/bin/env python3
"""สร้างไอคอนแอป, splash, ไอคอนแจ้งเตือน และเสียงปลุก โดยไม่ต้องใช้ไลบรารีภายนอก

ใช้งาน:  python3 scripts/generate-assets.py
"""
import math
import os
import struct
import wave
import zlib

ROOT = os.path.join(os.path.dirname(__file__), "..", "assets")
IMG = os.path.join(ROOT, "images")
SND = os.path.join(ROOT, "sounds")
os.makedirs(IMG, exist_ok=True)
os.makedirs(SND, exist_ok=True)


def write_png(path, w, h, pixels):
    """pixels: list of rows, each row a bytearray RGBA"""
    raw = b"".join(b"\x00" + bytes(row) for row in pixels)

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def clamp(x):
    return 0.0 if x < 0 else 1.0 if x > 1 else x


def seg_dist(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    t = clamp((wx * vx + wy * vy) / (vx * vx + vy * vy))
    dx, dy = wx - t * vx, wy - t * vy
    return math.hypot(dx, dy)


def glyph_coverage(x, y, s):
    """นาฬิกาปลุก + หมวกบัณฑิตเล็ก ๆ ในพิกัด 0..1 (s = ขนาดพิกเซลสำหรับ antialias)"""
    aa = 1.0 / s
    cx, cy = 0.5, 0.54
    d = math.hypot(x - cx, y - cy)
    cov = 0.0
    # วงหน้าปัด
    ring = abs(d - 0.27) - 0.045
    cov = max(cov, clamp(0.5 - ring / aa))
    # กระดิ่งสองข้าง
    for bx in (0.30, 0.70):
        bd = math.hypot(x - bx, y - 0.25) - 0.085
        if y < 0.30:
            cov = max(cov, clamp(0.5 - bd / aa))
    # ขา
    for ax, bx in ((0.36, 0.30), (0.64, 0.70)):
        ld = seg_dist(x, y, ax, 0.78, bx, 0.86) - 0.03
        cov = max(cov, clamp(0.5 - ld / aa))
    # เข็ม
    h1 = seg_dist(x, y, cx, cy, cx, cy - 0.17) - 0.028
    h2 = seg_dist(x, y, cx, cy, cx + 0.13, cy + 0.06) - 0.028
    cov = max(cov, clamp(0.5 - h1 / aa), clamp(0.5 - h2 / aa))
    hub = d - 0.04
    cov = max(cov, clamp(0.5 - hub / aa))
    return cov


def make_image(size, bg=True, scale=1.0, color=(255, 255, 255)):
    rows = []
    top = (120, 120, 245)
    bot = (72, 58, 200)
    for j in range(size):
        row = bytearray(size * 4)
        v = j / (size - 1)
        br = [int(top[k] + (bot[k] - top[k]) * v) for k in range(3)]
        for i in range(size):
            # ย่อ/ขยายกราฟิกรอบจุดกึ่งกลาง
            x = 0.5 + (i / size - 0.5) / scale
            y = 0.5 + (j / size - 0.5) / scale
            c = glyph_coverage(x, y, size * scale) if 0 <= x <= 1 and 0 <= y <= 1 else 0.0
            o = i * 4
            if bg:
                for k in range(3):
                    row[o + k] = int(br[k] * (1 - c) + color[k] * c)
                row[o + 3] = 255
            else:
                row[o], row[o + 1], row[o + 2] = color
                row[o + 3] = int(255 * c)
        rows.append(row)
    return rows


def main():
    print("icon.png")
    write_png(os.path.join(IMG, "icon.png"), 1024, 1024, make_image(1024, bg=True, scale=0.9))
    print("adaptive-icon.png")
    write_png(os.path.join(IMG, "adaptive-icon.png"), 1024, 1024, make_image(1024, bg=False, scale=0.6))
    print("splash-icon.png")
    write_png(os.path.join(IMG, "splash-icon.png"), 512, 512, make_image(512, bg=False, scale=1.0))
    print("notification-icon.png")
    write_png(os.path.join(IMG, "notification-icon.png"), 96, 96, make_image(96, bg=False, scale=1.0))
    print("favicon.png")
    write_png(os.path.join(IMG, "favicon.png"), 48, 48, make_image(48, bg=True, scale=0.95))

    rate = 22050
    DUR = 25.0

    def save(name, samples):
        frames = bytearray()
        for v in samples:
            frames += struct.pack("<h", int(max(-1.0, min(1.0, v)) * 26000))
        with wave.open(os.path.join(SND, name + ".wav"), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes(bytes(frames))
        print(name + ".wav")

    def tone(freq, dur, harm=0.15, attack=0.005, decay=None):
        n = int(rate * dur)
        out = []
        for k in range(n):
            t = k / rate
            env = min(1.0, t / attack, (dur - t) / 0.01) if decay is None else min(1.0, t / attack) * math.exp(-t / decay)
            out.append((math.sin(2 * math.pi * freq * t) * 0.7 + math.sin(4 * math.pi * freq * t) * harm) * env)
        return out

    def silence(dur):
        return [0.0] * int(rate * dur)

    def loop(pattern):
        out = []
        while len(out) < rate * DUR:
            out += pattern
        return out[: int(rate * DUR)]

    # 1) คลาสสิก: ติ๊ด ๆ ๆ ๆ สองโทน
    p = []
    for f in (988, 1319, 988, 1319):
        p += tone(f, 0.11) + silence(0.05)
    save("alarm", loop(p + silence(0.36)))

    # 2) ระฆังนุ่ม: arpeggio แบบมาริมบา
    p = []
    for f in (523, 659, 784, 1047):
        p += tone(f, 0.45, harm=0.3, decay=0.18)
    save("chime", loop(p + silence(0.6)))

    # 3) ดิจิทัล: ปี๊บถี่ ๆ แบบนาฬิกาดิจิทัล
    p = []
    for _ in range(4):
        p += tone(2048, 0.07, harm=0.0) + silence(0.06)
    save("digital", loop(p + silence(0.5)))

    # 4) กระดิ่ง: เสียงระฆังที่ค่อย ๆ จางยาว
    p = tone(880, 1.4, harm=0.45, decay=0.5)
    save("bell", loop(p + silence(0.3)))

    # 5) ค่อย ๆ ดังขึ้น: เสียงเดียวกันแต่ดังขึ้นทีละนิด
    base = []
    for f in (740, 988):
        base += tone(f, 0.18) + silence(0.07)
    base += silence(0.45)
    out = loop(base)
    out = [v * (0.15 + 0.85 * min(1.0, i / (rate * 18))) for i, v in enumerate(out)]
    save("rising", out)
    print("done")


if __name__ == "__main__":
    main()
