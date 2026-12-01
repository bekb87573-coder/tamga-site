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
