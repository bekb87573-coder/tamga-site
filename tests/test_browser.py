"""Browser checks with Playwright: every page loads clean, calculator math, lead form (network is mocked, nothing is sent)."""
import functools
import http.server
import json
import os
import threading

import pytest

pw = pytest.importorskip("playwright.sync_api")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEAD_URL = "https://yysodxwxpfdaalwjfizs.supabase.co/functions/v1/tamga-lead"
PAGES = ["/", "/ru/", "/logotip-yasash/", "/logotip-animatsiyasi/", "/kafe-uchun-logotip/", "/salon-uchun-logotip/",
         "/ru/sozdanie-logotipa/", "/ru/animaciya-logotipa/", "/ru/logotip-dlya-kafe/", "/ru/logotip-dlya-salona/", "/404.html"]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


@pytest.fixture(scope="session")
def base_url():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    yield f"http://127.0.0.1:{srv.server_address[1]}"
    srv.shutdown()


@pytest.fixture(scope="session")
def browser():
    with pw.sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        yield b
        b.close()


@pytest.fixture
def page(browser):
    ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    # Block every request that leaves localhost so tests never send real data.
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") else r.abort())
    pg = ctx.new_page()
    pg.errors = []
    pg.on("pageerror", lambda e: pg.errors.append(str(e)))
    pg.on("console", lambda m: pg.errors.append(m.text) if m.type == "error" and "net::ERR_FAILED" not in m.text else None)
    yield pg
    ctx.close()


@pytest.mark.parametrize("path", PAGES)
def test_page_loads_without_errors(page, base_url, path):
    bad = []
    page.on("response", lambda r: bad.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.goto(base_url + path)
    page.wait_for_timeout(800)
    assert page.errors == [], page.errors
    assert bad == [], bad
    assert page.evaluate("document.documentElement.scrollWidth") <= 1280, "horizontal overflow"


def test_mobile_has_no_horizontal_overflow(browser, base_url):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") else r.abort())
    pg = ctx.new_page()
    for path in ("/", "/ru/"):
        pg.goto(base_url + path)
        pg.wait_for_timeout(800)
        assert pg.evaluate("document.documentElement.scrollWidth") <= 390, f"{path}: horizontal overflow on mobile"
    ctx.close()


def _pick(page, value, kind):
    page.eval_on_selector(f'input[name="{kind}"][value="{value}"]', "e => { e.checked = true; e.dispatchEvent(new Event('change', {bubbles: true})); }")


def test_calculator_sums_type_and_extras(page, base_url):
    page.goto(base_url + "/ru/")
    page.wait_for_timeout(500)
    _pick(page, "shop", "ctype")
    _pick(page, "pay", "cextra")
    _pick(page, "lang", "cextra")
    page.wait_for_timeout(200)
    out = page.text_content("#cout")
    # 8 000 000 + 1 000 000 + 500 000 = 9 500 000; upper bound rounds 1.5x to 500 000
    assert "9 500 000" in out and "14 500 000" in out, out


def test_calculator_every_type_shows_its_price(page, base_url):
    page.goto(base_url + "/ru/")
    page.wait_for_timeout(500)
    types = page.eval_on_selector_all('input[name="ctype"]', "els => els.map(e => [e.value, +e.dataset.price])")
    assert len(types) >= 7
    for value, price in types:
        _pick(page, value, "ctype")
        out = page.text_content("#cout").replace(" ", " ")
        assert f"{price:,}".replace(",", " ") in out, (value, out)


def _mock_lead(page, status=200, body=None):
    sent = []

    def handler(route):
        sent.append(json.loads(route.request.post_data or "{}"))
        route.fulfill(status=status, content_type="application/json", body=json.dumps(body if body is not None else {"ok": True, "id": 1}),
                      headers={"Access-Control-Allow-Origin": "*"})
    page.context.unroute("**/*")
    page.context.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") else (handler(r) if r.request.url == LEAD_URL else r.abort()))
    return sent


def test_lead_form_sends_payload_and_shows_success(page, base_url):
    sent = _mock_lead(page)
    page.goto(base_url + "/ru/?utm_source=test&utm_campaign=night")
    page.wait_for_timeout(500)
    _pick(page, "bot", "ctype")
    page.click("#calc-cta")
    page.fill('#leadform input[name="name"]', "Тест")
    page.fill('#leadform input[name="contact"]', "@tamga_test")
    page.fill('#leadform textarea[name="description"]', "Бот для заказов")
    page.click('#leadform button[type="submit"]')
    page.wait_for_selector("#fmsg.ok", timeout=5000)
    assert len(sent) == 1
    p = sent[0]
    assert p["contact"] == "@tamga_test" and p["name"] == "Тест" and p["lang"] == "ru"
    assert p["utm"].get("utm_source") == "test" and p["utm"].get("utm_campaign") == "night"
    assert "2 500 000" in p["estimate"], p["estimate"]
    assert p["website"] == "", "honeypot must be empty for humans"
    assert page.errors == [], page.errors


@pytest.mark.parametrize("contact", ["ab", "hello world", "12345", "@1abc"])
def test_lead_form_rejects_bad_contact(page, base_url, contact):
    sent = _mock_lead(page)
    page.goto(base_url + "/ru/")
    page.wait_for_timeout(500)
    page.fill('#leadform input[name="contact"]', contact)
    page.eval_on_selector("#leadform", "f => f.dispatchEvent(new Event('submit', {cancelable: true}))")
    page.wait_for_timeout(300)
    assert sent == [], contact
    assert "err" in (page.get_attribute("#fmsg", "class") or "")
    assert "@username" in page.text_content("#fmsg")


@pytest.mark.parametrize("contact", ["@tamga_test", "+998 90 123 45 67", "90 123 45 67"])
def test_lead_form_accepts_good_contact(page, base_url, contact):
    sent = _mock_lead(page)
    page.goto(base_url + "/ru/")
    page.wait_for_timeout(500)
    page.fill('#leadform input[name="contact"]', contact)
    page.click('#leadform button[type="submit"]')
    page.wait_for_selector("#fmsg.ok", timeout=5000)
    assert len(sent) == 1 and sent[0]["contact"] == contact


def test_lead_form_shows_error_when_server_fails(page, base_url):
    _mock_lead(page, status=500, body={"ok": False})
    page.goto(base_url + "/")
    page.wait_for_timeout(500)
    page.fill('#leadform input[name="contact"]', "@tamga_test")
    page.click('#leadform button[type="submit"]')
    page.wait_for_selector("#fmsg.err", timeout=5000)
    assert "@tamgauz" in page.text_content("#fmsg")
    assert page.is_enabled('#leadform button[type="submit"]'), "button must be usable again after an error"


@pytest.mark.parametrize("path", ["/", "/ru/"])
def test_csp_blocks_nothing_while_scrolling(page, base_url, path):
    page.add_init_script("window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));")
    page.goto(base_url + path)
    assert page.locator('meta[http-equiv="Content-Security-Policy"]').count() == 1
    h = page.evaluate("document.documentElement.scrollHeight")
    for y in range(0, h, 700):
        page.evaluate(f"window.scrollTo(0, {y})")
        page.wait_for_timeout(120)
    page.wait_for_timeout(500)
    assert page.evaluate("window.__csp") == []
    assert page.errors == [], page.errors


@pytest.mark.parametrize("path", ["/", "/ru/"])
def test_hero_layout_stays_centered_on_desktop(browser, base_url, path):
    """Guards the pinned hero: content must keep the page margins at load and while pinned."""
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") else r.abort())
    pg = ctx.new_page()
    pg.goto(base_url + path)
    pg.wait_for_timeout(1500)
    for y in (0, 500):
        pg.evaluate(f"window.scrollTo(0, {y})")
        pg.wait_for_timeout(600)
        left = pg.evaluate("document.querySelector('.hero h1').getBoundingClientRect().left")
        assert left > 60, f"{path} scroll {y}: hero glued to the left edge ({left}px)"
    ctx.close()


def test_3d_stamp_loads_lazily(page, base_url):
    """three.js is a separate chunk: not in the first request wave, canvas appears after load."""
    js = []
    page.on("request", lambda r: js.append(r.url) if r.resource_type == "script" else None)
    page.goto(base_url + "/ru/")
    page.wait_for_selector("#stage3d canvas", timeout=15000)
    assert any("/js/chunks/stamp3d-" in u for u in js), js
    assert page.errors == [], page.errors


AXE = os.path.join(ROOT, "node_modules", "axe-core", "axe.min.js")


@pytest.mark.skipif(not os.path.exists(AXE), reason="npm install first (axe-core)")
@pytest.mark.parametrize("path", ["/", "/ru/", "/logotip-yasash/", "/ru/sozdanie-logotipa/", "/404.html"])
def test_accessibility_wcag_aa(browser, base_url, path):
    """axe-core WCAG 2 A/AA. Allowed exception: manifesto words fade in on scroll (.w), they start pale on purpose."""
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, bypass_csp=True)
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") else r.abort())
    pg = ctx.new_page()
    pg.goto(base_url + path)
    pg.wait_for_timeout(2500)  # let the intro fades finish
    pg.add_script_tag(path=AXE)
    res = pg.evaluate("axe.run(document, {runOnly: ['wcag2a', 'wcag2aa']})")
    problems = []
    for v in res["violations"]:
        nodes = [n for n in v["nodes"] if not (v["id"] == "color-contrast" and ".w" in str(n["target"]))]
        problems += [f"{v['id']}: {n['target']}" for n in nodes]
    ctx.close()
    assert problems == [], problems


def test_reduced_motion_disables_autoplay(browser, base_url):
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, reduced_motion="reduce")
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") else r.abort())
    pg = ctx.new_page()
    pg.goto(base_url + "/ru/")
    pg.wait_for_timeout(800)
    pg.evaluate("document.querySelector('.motion-sec').scrollIntoView()")
    pg.wait_for_timeout(1200)
    state = pg.eval_on_selector_all(".motion-sec video", "vs => vs.map(v => [v.paused, v.controls])")
    assert state and all(paused and controls for paused, controls in state), state
    ctx.close()


def test_untouched_selects_send_empty(page, base_url):
    sent = _mock_lead(page)
    page.goto(base_url + "/ru/")
    page.wait_for_timeout(500)
    page.fill('#leadform input[name="contact"]', "@tamga_test")
    page.click('#leadform button[type="submit"]')
    page.wait_for_selector("#fmsg.ok", timeout=5000)
    assert sent[0]["need"] == "" and sent[0]["budget"] == "", sent[0]
