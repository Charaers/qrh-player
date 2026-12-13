"""生成 PWA / 移动端图标（Pillow）。

运行：python tools/make-icons.py
输出：icons/icon-192.png、icon-512.png、icon-maskable-512.png、apple-touch-icon.png
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"

TOP = (0x5B, 0x5B, 0xD6)
BOTTOM = (0x8B, 0x5C, 0xF6)


def gradient_square(size: int) -> Image.Image:
    img = Image.new("RGB", (size, size))
    draw = ImageDraw.Draw(img)
    for y in range(size):
        t = y / max(1, size - 1)
        color = tuple(int(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3))
        draw.line([(0, y), (size, y)], fill=color)
    return img


def draw_check(img: Image.Image) -> None:
    size = img.width
    scale = size / 64.0
    draw = ImageDraw.Draw(img)
    points = [(18 * scale, 33 * scale), (27 * scale, 42 * scale), (46 * scale, 21 * scale)]
    width = max(2, int(7 * scale))
    draw.line(points, fill="white", width=width, joint="curve")
    radius = width / 2
    for x, y in (points[0], points[-1]):
        draw.ellipse([x - radius, y - radius, x + radius, y + radius], fill="white")


def make(size: int, name: str) -> None:
    scale = 4
    big = gradient_square(size * scale)
    draw_check(big)
    img = big.resize((size, size), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / name, "PNG", optimize=True)
    print(f"  ok icons/{name}")


if __name__ == "__main__":
    make(192, "icon-192.png")
    make(512, "icon-512.png")
    make(512, "icon-maskable-512.png")
    make(180, "apple-touch-icon.png")
