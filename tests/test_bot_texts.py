"""Bot texts (supabase/functions/tamga-bot/texts.ts) must follow copy rules and show the same prices as the site."""
import json
import os
import re
import subprocess

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESBUILD = os.path.join(ROOT, "node_modules", ".bin", "esbuild")


@pytest.fixture(scope="module")
def T():
    if not os.path.exists(ESBUILD):
        pytest.skip("npm install first")
    out = os.path.join(ROOT, "tests", "_out", "bot_texts.mjs")
    subprocess.run([ESBUILD, "supabase/functions/tamga-bot/texts.ts", "--format=esm", "--log-level=warning", f"--outfile={out}"], cwd=ROOT, check=True)
    js = f"import {{ T, CHOOSE }} from {json.dumps(out)}; console.log(JSON.stringify({{ T, CHOOSE }}))"
    r = subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from strings(v)
    elif isinstance(x, list):
        for v in x:
            yield from strings(v)


def test_copy_rules(T):
    for s in strings(T):
        assert not re.search(r"[—–]", s), f"dash in bot text: {s[:80]}"
        assert not re.search(r"\b\d+\s*(kun|kunda|дн(я|ей|и)|недел|hafta)\b", s, flags=re.I), f"deadline in bot text: {s[:80]}"


def test_languages_have_same_keys(T):
    uz, ru = T["T"]["uz"], T["T"]["ru"]
    assert set(uz) == set(ru)
    assert len(uz["needs"]) == len(ru["needs"])
    assert len(uz["faq"]) == len(ru["faq"])
    assert set(uz["menu"]) == set(ru["menu"])
    labels = list(uz["menu"].values()) + list(ru["menu"].values())
    assert len(labels) == len(set(labels)), "menu buttons must be unique, the bot routes by button text"


def test_bot_prices_match_site(T):
    import importlib.util
    os.environ["TAMGA_OUT"] = os.path.join(ROOT, "tests", "_out")
    os.makedirs(os.path.join(ROOT, "tests", "_out", "ru"), exist_ok=True)
    spec = importlib.util.spec_from_file_location("tamga_build_for_bot", os.path.join(ROOT, "build.py"))
    m = importlib.util.module_from_spec(spec)
    cwd = os.getcwd()
    try:
        spec.loader.exec_module(m)
    finally:
        os.chdir(cwd)
    fmt = lambda n: f"{n:,}".replace(",", " ")
    site = sorted(p for *_, p in m.SVC)
    for lang in ("uz", "ru"):
        bot = sorted(int(x.replace(" ", "")) for x in re.findall(r"(\d{1,3}(?: \d{3})+)", T["T"][lang]["prices"]))
        assert bot == site, f"{lang}: bot prices {list(map(fmt, bot))} != site {list(map(fmt, site))}"
