"""Renders og-uz.png and og-ru.png (1200x630 link previews) with Playwright. Run: python3 scripts/make_og.py"""
import json, os
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bj = json.load(open(os.path.join(ROOT, "src", "brand.json")))
F = "file://" + os.path.join(ROOT, "fonts")
LOGO = f'<svg viewBox="0 0 {bj["LW"]:.1f} 88" width="300">{bj["lockup"]}</svg>'
TEXT = {
    "uz": ("Sayt va ilovalar<br>biznes uchun", "Lending, internet do‘kon, Telegram bot, Mini App, mobil ilova, CRM", "2 000 000 so‘mdan · Bepul prototip"),
    "ru": ("Сайты и приложения<br>для бизнеса", "Лендинги, магазины, Telegram-боты, Mini Apps, приложения, CRM", "от 2 000 000 сум · Бесплатный прототип"),
}
CSS = f"""
@font-face{{font-family:U;font-weight:800;src:url({F}/unbounded-latin-800-normal.woff2)}}
@font-face{{font-family:U;font-weight:800;src:url({F}/unbounded-cyrillic-800-normal.woff2);unicode-range:U+0400-045F}}
@font-face{{font-family:O;font-weight:400;src:url({F}/onest-latin-400-normal.woff2)}}
@font-face{{font-family:O;font-weight:400;src:url({F}/onest-cyrillic-400-normal.woff2);unicode-range:U+0400-045F}}
@font-face{{font-family:O;font-weight:600;src:url({F}/onest-latin-600-normal.woff2)}}
@font-face{{font-family:O;font-weight:600;src:url({F}/onest-cyrillic-600-normal.woff2);unicode-range:U+0400-045F}}
*{{margin:0}}body{{width:1200px;height:630px;background:{bj["PAPER"]};color:{bj["INK"]};padding:64px 72px;box-sizing:border-box;position:relative;font-family:O}}
h1{{font-family:U;font-weight:800;font-size:68px;line-height:1.04;margin-top:44px;white-space:nowrap}}
p{{font-size:28px;margin-top:28px;color:#3A352E;max-width:44ch;line-height:1.35}}
.pr{{position:absolute;left:72px;bottom:58px;font-weight:600;font-size:26px}}
.bar{{position:absolute;left:0;right:0;bottom:0;height:30px;background:{bj["RED"]}}}
"""

with sync_playwright() as p:
    b = p.chromium.launch()
    for lang, (h, sub, price) in TEXT.items():
        tmp = os.path.join(ROOT, "tests", "_out", f"og_{lang}.html")
        os.makedirs(os.path.dirname(tmp), exist_ok=True)
        open(tmp, "w").write(f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{LOGO}<h1>{h}</h1><p>{sub}</p><div class="pr">{price}</div><div class="bar"></div></body></html>')
        pg = b.new_page(viewport={"width": 1200, "height": 630})
        pg.goto("file://" + tmp)
        pg.wait_for_timeout(600)
        pg.screenshot(path=os.path.join(ROOT, f"og-{lang}.png"))
        pg.close()
    b.close()
print("og-uz.png og-ru.png")
