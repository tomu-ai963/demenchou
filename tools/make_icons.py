"""出面帳の PWA アイコンを public/icons/ に書き出す。

  python tools/make_icons.py

図柄: 茶色の地に、生成り色の暦（とじ輪つき）と、朱の確認印「出」。
文字は Windows の游明朝 Demibold（C:/Windows/Fonts/yumindb.ttf）で描く。
1024px で描いてから縮小する。
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
FONT = "C:/Windows/Fonts/yumindb.ttf"

BROWN = "#7a4f2e"
BROWN2 = "#a36a3c"
PAPER = "#fdf5e8"
LINE = "#ddd0bc"
SEAL = "#c0392b"

S = 1024


def draw(scale: float) -> Image.Image:
    """茶色の正方形（全面塗り）に図柄を描く。scale は図柄の大きさ（1.0 で全体の 0.72 幅）。"""
    img = Image.new("RGB", (S, S), BROWN)
    d = ImageDraw.Draw(img)

    def p(v: float) -> float:  # 中心基準で scale をかける
        return S / 2 + (v - S / 2) * scale

    # 暦の紙
    x0, y0, x1, y1 = p(144), p(196), p(880), p(880)
    r = 64 * scale
    d.rounded_rectangle((x0, y0, x1, y1), radius=r, fill=PAPER)
    # 上の帯
    band = p(340)
    d.rounded_rectangle((x0, y0, x1, band), radius=r, fill=BROWN2)
    d.rectangle((x0, band - r, x1, band), fill=BROWN2)
    # とじ輪
    for cx in (p(330), p(694)):
        w, h = 34 * scale, 120 * scale
        d.rounded_rectangle((cx - w, p(140), cx + w, p(140) + h), radius=w, fill=PAPER,
                            outline=BROWN, width=max(1, round(14 * scale)))
    # 日付のます目（薄く）
    gx0, gy0 = p(212), p(410)
    step = 600 * scale / 6
    for row in range(4):
        for col in range(7):
            cx = gx0 + col * step
            cy = gy0 + row * step * 1.05
            rr = 16 * scale
            d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=LINE)

    # 確認印「出」
    cx, cy = p(600), p(640)
    R = 200 * scale
    d.ellipse((cx - R, cy - R, cx + R, cy + R), fill=PAPER)
    ring = max(2, round(26 * scale))
    d.ellipse((cx - R, cy - R, cx + R, cy + R), outline=SEAL, width=ring)
    font = ImageFont.truetype(FONT, round(250 * scale))
    d.text((cx, cy + 6 * scale), "出", font=font, fill=SEAL, anchor="mm")
    return img


def rounded(img: Image.Image, radius_ratio: float) -> Image.Image:
    """角を丸めて外を透明にする（purpose: any 用）。"""
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=S * radius_ratio, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def save(img: Image.Image, name: str, size: int) -> None:
    img.resize((size, size), Image.Resampling.LANCZOS).save(OUT / name, optimize=True)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    full = draw(1.0)
    any_ = rounded(full, 0.18)
    # maskable: 図柄を中心 80%（安全領域）に収める
    mask = draw(0.8)

    save(any_, "icon-192.png", 192)
    save(any_, "icon-512.png", 512)
    save(mask, "icon-maskable-192.png", 192)
    save(mask, "icon-maskable-512.png", 512)
    # iOS は自分で角を丸めるので、全面塗りを渡す
    save(full, "apple-touch-icon.png", 180)
    save(any_, "favicon-32.png", 32)
    any_.resize((48, 48), Image.Resampling.LANCZOS).save(ROOT / "public" / "favicon.ico",
                                              sizes=[(16, 16), (32, 32), (48, 48)])


if __name__ == "__main__":
    main()
