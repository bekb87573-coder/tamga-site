"""Checks for build.py output: reproducible, complete, consistent prices, SEO tags, client text rules."""
import html
import json
import os
import re
import subprocess
import sys

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "tests", "_out")


@pytest.fixture(scope="session")
def built():
    os.makedirs(os.path.join(OUT, "ru"), exist_ok=True)
    env = dict(os.environ, TAMGA_OUT=OUT)
    subprocess.run([sys.executable, "build.py"], cwd=ROOT, env=env, check=True, capture_output=True)
    pages = {"uz": open(os.path.join(OUT, "index.html")).read(), "ru": open(os.path.join(OUT, "ru", "index.html")).read()}
    return pages


def load_build_module():
    import importlib.util
    cwd = os.getcwd()
    try:
        env_before = os.environ.get("TAMGA_OUT")
        os.environ["TAMGA_OUT"] = OUT
        spec = importlib.util.spec_from_file_location("tamga_build", os.path.join(ROOT, "build.py"))
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        return m
    finally:
        os.chdir(cwd)
        if env_before is None:
            os.environ.pop("TAMGA_OUT", None)
        else:
            os.environ["TAMGA_OUT"] = env_before


def visible_text(page):
    body = re.sub(r"<script.*?</script>|<style.*?</style>|<svg.*?</svg>", " ", page, flags=re.S)
    return html.unescape(re.sub(r"<[^>]+>", " ", body))


def test_committed_output_matches_sources(built):
    """index.html and ru/index.html in the repo must be what build.py produces (nobody edited output by hand)."""
    assert open(os.path.join(ROOT, "index.html")).read() == built["uz"], "index.html is stale: run npm run build"
    assert open(os.path.join(ROOT, "ru", "index.html")).read() == built["ru"], "ru/index.html is stale: run npm run build"
    assert open(os.path.join(ROOT, "404.html")).read() == open(os.path.join(OUT, "404.html")).read(), "404.html is stale: run npm run build"


def test_404_page(built):
    page = open(os.path.join(OUT, "404.html")).read()
    assert '<meta name="robots" content="noindex">' in page
    assert 'href="/"' in page and 'href="/ru/"' in page and "t.me/tamgastudio_bot" in page
    assert not re.search(r"[—–]", visible_text(page))


def test_no_unfilled_placeholders(built):
    for lang, page in built.items():
        left = re.findall(r"%[A-Z_]{3,}%", page)
        assert not left, f"{lang}: placeholders left {left}"


def test_lang_and_seo_tags(built):
    uz, ru = built["uz"], built["ru"]
    assert '<html lang="uz"' in uz and '<html lang="ru"' in ru
    for page, canon in ((uz, "https://tamgastudio.uz/"), (ru, "https://tamgastudio.uz/ru/")):
        assert f'<link rel="canonical" href="{canon}">' in page
        assert 'hreflang="uz"' in page and 'hreflang="ru"' in page and 'hreflang="x-default"' in page
        assert re.search(r"<title>[^<]{20,70}</title>", page), "title missing or wrong length"
        assert re.search(r'<meta name="description" content="[^"]{70,170}">', page), "description missing or wrong length"


def test_jsonld_is_valid_and_prices_match(built):
    m = load_build_module()
    min_prices = sorted(p for *_, p in m.SVC)
    for lang, page in built.items():
        blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', page, flags=re.S)
        assert blocks, f"{lang}: no JSON-LD"
        data = [json.loads(b) for b in blocks]
        offers = [o for d in data for o in d.get("makesOffer", d.get("hasOfferCatalog", {}).get("itemListElement", []) or [])] if data else []
        found = sorted(int(o["priceSpecification"]["minPrice"]) for o in offers if "priceSpecification" in o)
        assert found, f"{lang}: JSON-LD has no offers"
        assert found == min_prices, f"{lang}: JSON-LD prices {found} != services {min_prices}"


def test_calculator_types_match_service_prices():
    m = load_build_module()
    svc = {k: p for k, *_, p in m.SVC}
    for k, _uz, _ru, price in m.TYPES:
        assert svc.get(k) == price, f"calculator '{k}' {price} != price list {svc.get(k)}"


def test_service_prices_shown_on_page(built):
    m = load_build_module()
    fmt = lambda n: f"{n:,}".replace(",", " ")
    for k, *_, p in m.SVC:
        assert fmt(p) in visible_text(built["ru"]), f"price {p} for {k} not shown on ru page"
        assert fmt(p) in visible_text(built["uz"]), f"price {p} for {k} not shown on uz page"


def test_client_text_rules(built):
    """House rules for client-facing copy: no dashes, no promised deadlines, no phone-call offers."""
    for lang, page in built.items():
        t = visible_text(page)
        i18n = re.search(r"window\.__I18N=(\{.*?\});window", page, flags=re.S)
        assert i18n, "I18N dictionary not found in page"
        t += " " + " ".join(v for d in json.loads(i18n.group(1)).values() for v in d.values() if isinstance(v, str))
        faq = re.search(r"window\.__FAQ=(\{.*?\});", page, flags=re.S)
        assert faq, "FAQ not found in page"
        t += " " + " ".join(x for qa in json.loads(faq.group(1)).values() for pair in qa for x in pair)
        assert not re.search(r"[—–]", t), f"{lang}: dash in client text"
        assert not re.search(r"\b\d+\s*(kun|kunda|kunda tayyor|дн(я|ей|и)|недел|hafta)\b", t, flags=re.I), f"{lang}: deadline promised"
        assert not re.search(r"позвоним|звонок|qo‘ng‘iroq qilamiz", t, flags=re.I), f"{lang}: phone call offered"


def test_sitemap_lists_existing_pages():
    sm = open(os.path.join(ROOT, "sitemap.xml")).read()
    locs = re.findall(r"<loc>https://tamgastudio\.uz(/[^<]*)</loc>", sm)
    assert len(locs) >= 10
    for loc in locs:
        f = os.path.join(ROOT, loc.lstrip("/"), "index.html") if loc.endswith("/") else os.path.join(ROOT, loc.lstrip("/"))
        assert os.path.exists(f), f"sitemap lists missing page {loc}"


def test_form_fields(built):
    for lang, page in built.items():
        form = re.search(r'<form[^>]*id="leadform".*?</form>', page, flags=re.S).group(0)
        assert 'name="contact"' in form and "required" in re.search(r'<input[^>]*name="contact"[^>]*>', form).group(0)
        assert 'name="website"' in form, "honeypot missing"
        assert 'id="festimate"' in form


def _build_with_config(tmp_path, cfg):
    out = tmp_path / "site"
    (out / "ru").mkdir(parents=True)
    cfgf = tmp_path / "config.json"
    cfgf.write_text(json.dumps(cfg))
    env = dict(os.environ, TAMGA_OUT=str(out), TAMGA_CONFIG=str(cfgf))
    return subprocess.run([sys.executable, "build.py"], cwd=ROOT, env=env, capture_output=True, text=True), out


def test_analytics_off_by_default(built):
    for page in built.values():
        assert "mc.yandex.ru" not in page and "fbevents" not in page


def test_analytics_on_when_ids_set(tmp_path):
    import base64
    import hashlib
    r, out = _build_with_config(tmp_path, {"yandex_metrica_id": "98765432", "meta_pixel_id": "1234567890"})
    assert r.returncode == 0, r.stderr
    page = (out / "ru" / "index.html").read_text()
    assert "ym(98765432,\"init\"" in page and "window.__YM=98765432" in page
    assert "fbq('init','1234567890')" in page
    csp = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', page).group(1)
    assert "https://mc.yandex.ru" in csp and "https://connect.facebook.net" in csp
    for inline in re.findall(r"<script>(.*?)</script>", page, flags=re.S):
        h = "'sha256-" + base64.b64encode(hashlib.sha256(inline.encode()).digest()).decode() + "'"
        assert h in csp, "inline script not allowed by CSP hash"


def test_analytics_rejects_bad_id(tmp_path):
    r, _ = _build_with_config(tmp_path, {"yandex_metrica_id": "12a<script>", "meta_pixel_id": ""})
    assert r.returncode != 0 and "digits only" in (r.stderr + r.stdout)


def test_ru_screen_reader_labels_are_russian(built):
    labels = re.findall(r'aria-label="([^"]*)" data-ka="', built["ru"]) + re.findall(r'alt="([^"]*)" data-kalt="', built["ru"])
    assert len(labels) >= 8
    for lab in labels:
        assert re.search(r"[А-Яа-яЁё]", lab), f"ru page has non-Russian aria-label: {lab}"


def test_uz_page_does_not_mix_latin_alphabets(built):
    """Old Latin (o‘ g‘ sh ch) and the new one (ö ğ ş ç) must not be mixed on the uz page."""
    t = visible_text(built["uz"]) + " " + " ".join(re.findall(r'aria-label="([^"]*)"', built["uz"]))
    old = len(re.findall(r"[og]‘", t))
    new = len(re.findall(r"[öğşçÖĞŞÇ]", t))
    assert not (old and new), f"mixed alphabets: old-style {old}, new-style {new}"


def test_og_images_exist_and_show_current_min_price(built):
    from PIL import Image
    m = load_build_module()
    lo = f"{min(p for *_, p in m.SVC if p >= 1_000_000):,}".replace(",", " ")
    script = open(os.path.join(ROOT, "scripts", "make_og.py")).read()
    assert script.count(lo) == 2, f"scripts/make_og.py shows an old starting price, expected {lo}; edit it and run python3 scripts/make_og.py"
    for lang in ("uz", "ru"):
        assert f'content="https://tamgastudio.uz/og-{lang}.png"' in built[lang]
        assert Image.open(os.path.join(ROOT, f"og-{lang}.png")).size == (1200, 630)


def test_every_page_has_csp_and_referrer():
    import glob
    pages = [p for p in glob.glob(os.path.join(ROOT, "**", "*.html"), recursive=True)
             if "/node_modules/" not in p and "/tests/" not in p and "/src/" not in p and not p.endswith("google30225f2611c1c9be.html")]
    assert len(pages) >= 11
    for p in pages:
        s = open(p).read()
        assert 'http-equiv="Content-Security-Policy"' in s, f"no CSP: {p}"
        assert "object-src 'none'" in s, f"weak CSP: {p}"



def test_case_images_say_demo(built):
    for lang, word in (("uz", "Demo"), ("ru", "Демо")):
        alts = re.findall(r'<img src="dev/case\d\.jpg" alt="([^"]*)"', built[lang])
        assert len(alts) == 6 and all(a.startswith(word) for a in alts), alts
