"""Builds index.html, ru/index.html and sitemap.xml from src/. Run from repo root: python3 build.py"""
import json, os, re
ROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(ROOT)
class _B: pass
b = _B(); _bj = json.load(open("src/brand.json"))
b.LW, b.INK, b.RED, b.PAPER = _bj["LW"], _bj["INK"], _bj["RED"], _bj["PAPER"]
b.lockup = lambda *a: _bj["lockup"]
INK, RED, PAPER = b.INK, b.RED, b.PAPER
OUT = os.environ.get("TAMGA_OUT", ROOT)
tpl = open("src/template.html").read()
LW = b.LW
logo_small = f'<svg viewBox="0 0 {LW:.1f} 88" aria-hidden="true">{b.lockup(INK, RED, PAPER)}</svg>'
tg = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.4 4.1 2.9 11.2c-1.3.5-1.3 1.2-.2 1.6l4.7 1.5 1.8 5.6c.2.6.1.9.8.9.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.5-1.5zM8.6 14l9.3-5.9c.5-.3.9-.1.5.2l-7.9 7.2-.3 3.4L8.6 14z"/></svg>'
I = {"uz": {}, "ru": {}}
def put(k, u, r): I["uz"][k] = u; I["ru"][k] = r
def money(n): return f"{n:,}".replace(",", " ")

# ---------- copy ----------
base = {
 "title": ["Sayt va ilova yaratish biznes uchun | Tamga Studio, Toshkent", "Разработка сайтов и приложений для бизнеса | Tamga Studio, Ташкент"],
 "cta_short": ["Telegramda yozish", "Написать в Telegram"], "cta": ["Ariza qoldirish", "Оставить заявку"],
 "h1a": ["Sayt va", "Сайты"], "h1b": ["ilovalar", "и приложения"], "h1c": ["biznes uchun", "для бизнеса"],
 "lede": ["Lending, internet do‘kon, Telegram bot, Mini App, mobil ilova va CRM. Kichik do‘kondan yirik kompaniyagacha.",
          "Лендинги, интернет-магазины, Telegram-боты, Mini Apps, мобильные приложения и CRM. От небольшого магазина до крупной компании."],
 "cta_try": ["Narxni hisoblash", "Рассчитать стоимость"],
 "note": ["Bepul prototip. To‘lov bosqichma bosqich, natijani ko‘rib.", "Бесплатный прототип. Оплата по этапам, после результата."],
 "cap": ["Biznesingiz belgisi raqamli dunyoda.", "Знак вашего бизнеса в цифровом мире."], "scroll": ["Pastga suring", "Листайте вниз"],
 "manifest": ["Tamg‘a turkiy urug‘larda oila belgisi bo‘lgan. Bugun biznesning belgisi uning sayti va ilovasi: mijoz sizni o‘sha yerda topadi, tanlaydi va xarid qiladi. Biz shu raqamli belgini yaratamiz.",
              "У тюркских родов тамга была знаком семьи. Сегодня знак бизнеса это его сайт и приложение: там вас находят, выбирают и покупают. Мы делаем этот цифровой знак."],
 "calc_h": ["Narxni bir daqiqada hisoblang", "Рассчитайте стоимость за минуту"],
 "calc_p": ["Taxminiy narx. Aniq narxni vazifani ko‘rib, yozma belgilaymiz.", "Ориентировочная цена. Точную фиксируем письменно после разговора о задаче."],
 "calc_need": ["Nima kerak?", "Что нужно?"], "calc_extra": ["Qo‘shimcha", "Дополнительно"], "calc_res": ["Taxminiy narx", "Ориентировочно"],
 "calc_cta": ["Shu hisob bilan ariza qoldirish", "Оставить заявку с этим расчётом"],
 "calc_note": ["Prototip bepul. To‘lov bosqichma bosqich, natijani ko‘rib.", "Прототип бесплатно. Оплата по этапам, после результата."],
 "mo_h": ["Brending ham qilamiz", "Брендинг тоже делаем"],
 "mo_p": ["Logotip, logotip animatsiyasi va firma uslubi. Sayt yoki ilova bilan birga yoki alohida, 500 000 so‘mdan.", "Логотип, анимация логотипа и фирменный стиль. Вместе с сайтом или отдельно, от 500 000 сум."],
 "reel": ["Animatsiyalar shoureeli", "Шоурил анимаций"],
 "how_h": ["Qanday ishlaymiz", "Как мы работаем"],
 "s1": ["Ariza qoldirasiz yoki Telegramga yozasiz", "Оставляете заявку или пишете в Telegram"],
 "s2": ["Vazifani muhokama qilamiz va bepul prototip ko‘rsatamiz", "Обсуждаем задачу и показываем бесплатный прототип"],
 "s3": ["Bosqichma bosqich ishlaymiz, har bosqichni ko‘rib to‘laysiz", "Делаем по этапам, вы принимаете и оплачиваете каждый этап"],
 "s4": ["Ishga tushiramiz va qo‘llab quvvatlaymiz", "Запускаем и сопровождаем"],
 "cases_h": ["Loyihalar", "Проекты"], "cases_p": ["Demo loyihalar, brendlar to‘qima.", "Демо-проекты, бренды вымышлены."],
 "svc_h": ["Xizmatlar va narxlar", "Услуги и цены"], "svc_p": ["Narxlar boshlang‘ich. Aniq narx vazifaga qarab.", "Цены стартовые. Точная цена зависит от задачи."],
 "why_h": ["Nega Tamga", "Почему Tamga"],
 "w1h": ["Bepul prototip", "Бесплатный прототип"], "w1p": ["To‘lovdan oldin asosiy ekranni ko‘rasiz.", "Видите главный экран до любой оплаты."],
 "w2h": ["Har qanday darajadagi biznes uchun", "Для бизнеса любого уровня"], "w2p": ["Kichik do‘konga lending, kompaniyaga CRM va mobil ilova.", "Небольшому магазину лендинг, компании CRM и мобильное приложение."],
 "w3h": ["Bitta jamoa, to‘liq sikl", "Одна команда, полный цикл"], "w3p": ["Dizayn, dasturlash, logotip va ishga tushirish bir joyda.", "Дизайн, разработка, логотип и запуск в одном месте."],
 "faq_h": ["Savollar", "Вопросы"],
 "fin_h": ["Loyihangiz haqida yozing", "Расскажите о проекте"],
 "fin_p": ["Ish vaqtida odatda 15 daqiqada javob beramiz.", "В рабочее время обычно отвечаем за 15 минут."],
 "fin_cta": ["Yoki hozir Telegramga yozing", "Или напишите в Telegram сейчас"],
 "f_name": ["Ismingiz", "Ваше имя"], "f_contact": ["Telegram yoki telefon", "Telegram или телефон"], "f_need": ["Nima kerak?", "Что нужно?"],
 "f_budget": ["Byudjet", "Бюджет"], "f_desc": ["Vazifa qisqacha", "Коротко о задаче"], "f_send": ["Ariza yuborish", "Отправить заявку"],
 "f_ok": ["Rahmat! Arizangiz qabul qilindi. Tez orada Telegramda yozamiz.", "Спасибо! Заявка у нас. Скоро напишем в Telegram."],
 "f_err": ["Yuborib bo‘lmadi. Telegramga yozing: @tamgauz", "Не удалось отправить. Напишите в Telegram: @tamgauz"],
 "f_need_contact": ["Telegram (@username) yoki telefon raqamingizni yozing, masalan @tamgauz yoki 90 123 45 67.", "Укажите Telegram (@username) или телефон, например @tamgauz или 90 123 45 67."],
 "f_sending": ["Yuborilmoqda...", "Отправляем..."],
 "foot": ["Tamga Studio. Toshkent va butun O‘zbekiston bo‘ylab.", "Tamga Studio. Ташкент и весь Узбекистан."],
 "sum_fmt": ["{a} dan {b} so‘mgacha", "от {a} до {b} сум"],
 "snd": ["Ovoz", "Звук"],
}
for k, (u, r) in base.items(): put(k, u, r)
# aria-label texts for screen readers (elements marked data-ka="key")
for k, (u, r) in {"a_snd": ("Ovoz", "Звук"), "a_stage": ("3D muhr Tamga belgisini qog‘ozga bosadi", "3D-печать ставит знак Tamga на бумагу"),
                  "a_prev": ("Oldingi", "Назад"), "a_next": ("Keyingi", "Вперёд")}.items(): put(k, u, r)

# calculator: (key, uz, ru, base price)
TYPES = [("landing", "Lending", "Лендинг", 2000000), ("corp", "Korporativ sayt", "Корпоративный сайт", 5000000),
         ("shop", "Internet do‘kon", "Интернет-магазин", 8000000), ("bot", "Telegram bot", "Telegram-бот", 2500000),
         ("miniapp", "Telegram Mini App", "Telegram Mini App", 6000000), ("mobile", "Mobil ilova (iOS va Android)", "Мобильное приложение (iOS и Android)", 20000000),
         ("crm", "CRM tizimi", "CRM-система", 12000000)]
EXTRAS = [("pay", "Payme va Click orqali to‘lov", "Оплата Payme и Click", 1000000), ("lang", "Ikki til (uz va ru)", "Два языка (uz и ru)", 500000),
          ("admin", "Admin panel", "Админ-панель", 1500000), ("integr", "1C, iiko, Poster bilan integratsiya", "Интеграция с 1С, iiko, Poster", 3000000),
          ("brand", "Logotip va firma uslubi", "Логотип и фирменный стиль", 1000000), ("ai", "AI yordamchi", "AI-ассистент", 2500000)]
ctypes = ""
for i, (k, u, r, p) in enumerate(TYPES):
    put(f"t_{k}", u, r)
    ctypes += f'<label class="opt"><input type="radio" name="ctype" value="{k}" data-price="{p}"{" checked" if i == 0 else ""}><span data-k="t_{k}">{u}</span></label>'
cextras = ""
for k, u, r, p in EXTRAS:
    put(f"x_{k}", u, r)
    cextras += f'<label class="opt"><input type="checkbox" name="cextra" value="{k}" data-price="{p}"><span data-k="x_{k}">{u}</span><small>+{money(p)}</small></label>'
put("t_unknown", "Hali bilmayman", "Пока не знаю")
NONE_OPT = '<option value="" data-k="f_none" selected>Tanlanmagan</option>'  # empty first option: untouched selects send nothing
put("f_none", "Tanlanmagan", "Не выбрано")
fneed = NONE_OPT + "".join(f'<option value="{u}" data-k="t_{k}">{u}</option>' for k, u, r, p in TYPES) + '<option value="Hali bilmayman" data-k="t_unknown">Hali bilmayman</option>'
BUD = [("b1", "10 mln so‘mgacha", "до 10 млн сум"), ("b2", "10 mln dan 30 mln gacha", "от 10 до 30 млн"), ("b3", "30 mln dan ko‘p", "больше 30 млн"), ("b4", "Bilmayman", "Не знаю")]
for k, u, r in BUD: put(k, u, r)
fbudget = NONE_OPT + "".join(f'<option value="{u}" data-k="{k}">{u}</option>' for k, u, r in BUD)

# services
ic = {
 "landing": '<rect x="5" y="5" width="22" height="22"/><path d="M5 12h22M10 17h12M10 21h7"/>',
 "corp": '<rect x="4" y="6" width="24" height="20"/><path d="M4 12h24M10 18h6"/>',
 "shop": '<path d="M5 8h22l-2 13H7z"/><path d="M11 8a5 5 0 0 1 10 0"/>',
 "bot": '<path d="M5 15 L27 6 L21 26 L15 18 Z M15 18 L27 6"/>',
 "miniapp": '<rect x="9" y="3" width="14" height="26" rx="2"/><path d="M13 8h6M13 12h6M13 16h4"/>',
 "mobile": '<rect x="9" y="3" width="14" height="26" rx="2"/><circle cx="16" cy="24" r="1.4"/>',
 "crm": '<rect x="4" y="5" width="24" height="22"/><path d="M4 11h24M11 11v16M15 16h9M15 21h6"/>',
 "brand": '<rect x="5" y="5" width="22" height="22"/><path d="M11 12h10M16 12v10"/>'}
SVC = [("landing", "Lending", "Bitta sahifa reklama uchun: taklif, narx va ariza formasi.", "Лендинг", "Одна страница под рекламу: предложение, цены и форма заявки.", 2000000),
       ("corp", "Korporativ sayt", "Kompaniya, xizmatlar, portfolio, ikki tilda, admin panel bilan.", "Корпоративный сайт", "Компания, услуги, портфолио, два языка, своя админка.", 5000000),
       ("shop", "Internet do‘kon", "Katalog, savat, Payme va Click orqali to‘lov, yetkazib berish.", "Интернет-магазин", "Каталог, корзина, оплата Payme и Click, доставка.", 8000000),
       ("bot", "Telegram bot", "Ariza, yozilish, buyurtma va savollarga javob 24/7.", "Telegram-бот", "Заявки, запись, заказы и ответы на вопросы 24/7.", 2500000),
       ("miniapp", "Telegram Mini App", "Telegram ichida to‘liq do‘kon yoki xizmat, ilova yuklamasdan.", "Telegram Mini App", "Полноценный магазин или сервис внутри Telegram, без скачивания.", 6000000),
       ("mobile", "Mobil ilova", "iOS va Android uchun, App Store va Google Play’ga joylash bilan.", "Мобильное приложение", "iOS и Android, с публикацией в App Store и Google Play.", 20000000),
       ("crm", "CRM va tizimlar", "Buyurtmalar, xodimlar, ombor va hisobotlar bir joyda.", "CRM и системы", "Заказы, сотрудники, склад и отчёты в одном месте.", 12000000),
       ("brand", "Brending", "Logotip, logotip animatsiyasi va firma uslubi. Qo‘shimcha xizmat.", "Брендинг", "Логотип, анимация логотипа и фирменный стиль. Дополнительная услуга.", 500000)]
sv = ""
for i, (k, uh, up, rh, rp, p) in enumerate(SVC):
    put(f"v{i}h", uh, rh); put(f"v{i}p", up, rp); put(f"v{i}pr", f"{money(p)} so‘mdan", f"от {money(p)} сум")
    sv += f'<div><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">{ic[k]}</svg><div><h3 data-k="v{i}h">{uh}</h3><p data-k="v{i}p">{up}</p><p class="pr" data-k="v{i}pr">{money(p)} so‘mdan</p></div></div>'

# cases
CASES = [("Sariq Fil", "Telegram Mini App, qahvaxona", "Telegram Mini App, кофейня"), ("Olmos Tabassum", "Sayt va onlayn yozilish, klinika", "Сайт с онлайн-записью, клиника"),
         ("Temir Taroq", "Telegram bot, sartaroshxona", "Telegram-бот, барбершоп"), ("Yo‘l Express", "CRM tizimi, logistika", "CRM-система, логистика"),
         ("Binafsha Qutisi", "Internet do‘kon, gullar", "Интернет-магазин, цветы"), ("Qozon Yo‘li", "Mobil ilova, restoran", "Мобильное приложение, ресторан")]
cs = ""
for i, (n, u, r) in enumerate(CASES):
    put(f"c{i}", u, r); put(f"alt{i}", f"Demo loyiha {n}: {u}", f"Демо-проект {n}: {r}")
    cs += f'<figure><div class="ph"><img src="dev/case{i+1}.jpg" alt="Demo loyiha {n}: {u}" data-kalt="alt{i}" loading="lazy" width="720" height="1280"></div><figcaption><b>{n}</b><span data-k="c{i}">{u}</span></figcaption></figure>'

# marquee
NICHES = [("Restoranlar", "Рестораны"), ("Klinikalar", "Клиники"), ("Do‘konlar", "Магазины"), ("Logistika", "Логистика"), ("Ta’lim", "Образование"),
          ("Mehmonxonalar", "Отели"), ("Salonlar", "Салоны"), ("Qurilish", "Строительство"), ("Avtoservis", "Автосервис"), ("Fitnes", "Фитнес")]
mq = ""
for i, (u, r) in enumerate(NICHES):
    put(f"m{i}", u, r); mq += f'<span class="item"><span data-k="m{i}">{u}</span><i></i></span>'

# branding motion block (3 tiles + reel)
MOV = [("Klassika", "Классика"), ("Muhr zarbasi", "Удар печати"), ("Bitta chiziq", "Одной линией")]
mo = ""
for j, (vi, (u, r)) in enumerate(zip([1, 4, 5], MOV)):
    put(f"mv{j}", u, r)
    mo += f'<figure><video src="motion/v{vi}.mp4" poster="motion/v{vi}.jpg" muted loop playsinline preload="none" aria-label="{u}" data-ka="mv{j}"></video><figcaption data-k="mv{j}">{u}</figcaption></figure>'

FAQ = {"uz": [["Narx qanday hisoblanadi?", "Saytdagi narxlar boshlang‘ich. Aniq narxni vazifani muhokama qilgandan keyin yozma belgilaymiz va u o‘zgarmaydi."],
              ["Oldindan to‘lov kerakmi?", "Prototip bepul. Keyin har bir bosqich natijasini ko‘rib, qabul qilib to‘laysiz."],
              ["Qancha vaqt ketadi?", "Muddat vazifaga bog‘liq. Uni ish boshlanishidan oldin yozma kelishamiz."],
              ["Ishga tushgandan keyin nima bo‘ladi?", "Hosting, domen va texnik yordamni olib boramiz. Kerak bo‘lsa yangi funksiyalar qo‘shamiz."],
              ["Payme va Click ulaysizmi?", "Ha. Shuningdek 1C, iiko, Poster va boshqa tizimlar bilan integratsiya qilamiz."],
              ["Ilovani App Store va Google Play’ga joylaysizmi?", "Ha, joylash va tekshiruvdan o‘tkazishni o‘zimiz qilamiz."],
              ["Kod kimga tegishli bo‘ladi?", "To‘liq to‘lovdan keyin kod, dizayn va akkauntlar sizniki."],
              ["Viloyatlar bilan ishlaysizmi?", "Ha, masofadan butun O‘zbekiston bo‘ylab."]],
       "ru": [["Как считается цена?", "Цены на сайте стартовые. Точную цену фиксируем письменно после обсуждения задачи, дальше она не меняется."],
              ["Нужна ли предоплата?", "Прототип бесплатно. Дальше вы оплачиваете каждый этап после того, как увидели и приняли результат."],
              ["Сколько времени занимает?", "Срок зависит от задачи. Его фиксируем письменно до начала работ."],
              ["Что после запуска?", "Помогаем с хостингом, доменом и техподдержкой. Нужны новые функции, добавим."],
              ["Подключаете Payme и Click?", "Да. Также делаем интеграции с 1С, iiko, Poster и другими системами."],
              ["Публикуете в App Store и Google Play?", "Да, публикацию и прохождение проверки берём на себя."],
              ["Кому принадлежит код?", "После полной оплаты код, дизайн и аккаунты ваши."],
              ["Работаете с регионами?", "Да, удалённо по всему Узбекистану."]]}

DESC = {"uz": "Lending, korporativ sayt, internet do‘kon, Telegram bot, Mini App, mobil ilova va CRM yaratish. Toshkent va butun O‘zbekiston. Bepul prototip, 2 000 000 so‘mdan.",
        "ru": "Создание лендингов, сайтов, интернет-магазинов, Telegram-ботов, Mini Apps, мобильных приложений и CRM. Ташкент и весь Узбекистан. Бесплатный прототип, от 2 000 000 сум."}
OGT = {"uz": "Tamga Studio: sayt va ilovalar biznes uchun", "ru": "Tamga Studio: сайты и приложения для бизнеса"}

def jsonld(lang):
    offers = [{"@type": "Offer", "name": (uh if lang == "uz" else rh), "priceSpecification": {"@type": "PriceSpecification", "minPrice": p, "priceCurrency": "UZS"}, "description": (up if lang == "uz" else rp)} for k, uh, up, rh, rp, p in SVC]
    org = {"@context": "https://schema.org", "@type": "ProfessionalService", "@id": "https://tamgastudio.uz/#studio", "name": "Tamga Studio", "url": "https://tamgastudio.uz/",
           "image": "https://tamgastudio.uz/og.png", "logo": "https://tamgastudio.uz/apple-touch-icon.png", "description": DESC[lang], "priceRange": "2000000-20000000 UZS",
           "areaServed": {"@type": "Country", "name": "Uzbekistan"}, "address": {"@type": "PostalAddress", "addressLocality": "Tashkent", "addressCountry": "UZ"},
           "sameAs": ["https://t.me/tamgauz", "https://t.me/tamgastudio_bot"], "knowsLanguage": ["uz", "ru"],
           "hasOfferCatalog": {"@type": "OfferCatalog", "name": ("Xizmatlar va narxlar" if lang == "uz" else "Услуги и цены"), "itemListElement": offers}}
    faq = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ[lang]]}
    return "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>' for x in (org, faq))

def preloads(lang):
    """Fonts used above the fold. Cyrillic files for the ru page, latin for uz."""
    sub = "cyrillic" if lang == "ru" else "latin"
    files = [f"unbounded-{sub}-800-normal", f"onest-{sub}-400-normal"]
    if lang == "ru":
        files.append("unbounded-latin-800-normal")  # brand name Tamga Studio in the hero
    return "\n".join(f'<link rel="preload" href="fonts/{f}.woff2" as="font" type="font/woff2" crossorigin>' for f in files)

def head(lang):
    url = "https://tamgastudio.uz/" if lang == "uz" else "https://tamgastudio.uz/ru/"
    t = I[lang]["title"]
    return f'''<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{'<base href="/">' if lang == "ru" else ""}
<title>{t}</title>
<meta name="description" content="{DESC[lang]}">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="uz" href="https://tamgastudio.uz/">
<link rel="alternate" hreflang="ru" href="https://tamgastudio.uz/ru/">
<link rel="alternate" hreflang="x-default" href="https://tamgastudio.uz/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Tamga Studio">
<meta property="og:locale" content="{'uz_UZ' if lang == 'uz' else 'ru_RU'}">
<meta property="og:title" content="{OGT[lang]}">
<meta property="og:description" content="{DESC[lang]}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="https://tamgastudio.uz/og-{lang}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#A8261B">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 88 88'%3E%3Crect width='88' height='88' fill='%23A8261B'/%3E%3Cpath d='M18 22H70M44 22V72' stroke='%23F3EDE2' stroke-width='13'/%3E%3C/svg%3E">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
{preloads(lang)}
{jsonld(lang)}'''

fonts = open("src/fonts.css").read()
body = (tpl.replace("%LOGO_SMALL%", logo_small).replace("%TG_ICON%", tg).replace("%MARQUEE%", mq).replace("%MOTION%", mo)
        .replace("%CASES%", cs).replace("%SERVICES%", sv).replace("%CTYPES%", ctypes).replace("%CEXTRAS%", cextras)
        .replace("%FNEED%", fneed).replace("%FBUDGET%", fbudget)
        .replace("%I18N%", json.dumps(I, ensure_ascii=False)).replace("%FAQ%", json.dumps(FAQ, ensure_ascii=False)))
hs = body.index("<head>") + 6; st = body.index("<style>")
body_wo_head = body[:hs] + "\n%HEAD%\n" + body[st:]
body_wo_head = body_wo_head.replace("<style>", "<style>\n" + fonts, 1)
body_wo_head = body_wo_head.replace('<script src="js/app.js" defer></script>', '<script type="module" src="js/app.js?v=4"></script>')
FOOTLINKS = {
 "uz": '<nav class="wrap foot-links" aria-label="Brending"><b>Brending:</b><a href="/logotip-yasash/">Logotip yasash</a><a href="/logotip-animatsiyasi/">Logotip animatsiyasi</a><a href="/kafe-uchun-logotip/">Kafe uchun logotip</a><a href="/salon-uchun-logotip/">Salon uchun logotip</a></nav>',
 "ru": '<nav class="wrap foot-links" aria-label="Брендинг"><b>Брендинг:</b><a href="/ru/sozdanie-logotipa/">Создание логотипа</a><a href="/ru/animaciya-logotipa/">Анимация логотипа</a><a href="/ru/logotip-dlya-kafe/">Логотип для кафе</a><a href="/ru/logotip-dlya-salona/">Логотип для салона</a></nav>'}
SEO_PAGES = [("logotip-yasash","ru/sozdanie-logotipa"),("logotip-animatsiyasi","ru/animaciya-logotipa"),("kafe-uchun-logotip","ru/logotip-dlya-kafe"),("salon-uchun-logotip","ru/logotip-dlya-salona")]
import base64, hashlib
# Cache busting: app.js URL changes whenever its content changes (GitHub Pages caches for 10 minutes).
JS_VER = hashlib.sha256(open(os.path.join(ROOT, "js", "app.js"), "rb").read()).hexdigest()[:10]
CONNECT = ["https://yysodxwxpfdaalwjfizs.supabase.co"]
CFG = json.load(open(os.environ.get("TAMGA_CONFIG", os.path.join(ROOT, "src", "config.json"))))
YM_ID = str(CFG.get("yandex_metrica_id") or "").strip()
PIXEL_ID = str(CFG.get("meta_pixel_id") or "").strip()
for _name, _v in (("yandex_metrica_id", YM_ID), ("meta_pixel_id", PIXEL_ID)):
    if _v and not _v.isdigit():
        raise SystemExit(f"src/config.json: {_name} must be digits only, got {_v!r}")
EXTRA = {"script": [], "img": [], "connect": []}
if YM_ID:
    EXTRA["script"] += ["https://mc.yandex.ru"]; EXTRA["img"] += ["https://mc.yandex.ru", "https://mc.yandex.com"]; EXTRA["connect"] += ["https://mc.yandex.ru", "https://mc.yandex.com"]
if PIXEL_ID:
    EXTRA["script"] += ["https://connect.facebook.net"]; EXTRA["img"] += ["https://www.facebook.com"]; EXTRA["connect"] += ["https://www.facebook.com"]

def analytics_snippet():
    """Official loader snippets, added only when an ID is set in src/config.json. Webvisor is off to keep CSP strict."""
    js = ""
    if YM_ID:
        js += ('(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();'
               'for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}'
               'k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})'
               '(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");'
               f'window.__YM={YM_ID};ym({YM_ID},"init",{{clickmap:true,trackLinks:true,accurateTrackBounce:true}});')
    if PIXEL_ID:
        js += ("!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};"
               "if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;"
               "s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');"
               f"fbq('init','{PIXEL_ID}');fbq('track','PageView');")
    return f"<script>{js}</script>\n" if js else ""

def csp_meta(h):
    """Content Security Policy as a meta tag. Inline scripts are allowed only by their exact hash."""
    inline = re.findall(r"<script>(.*?)</script>", h, flags=re.S)
    hashes = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(x.encode()).digest()).decode() + "'" for x in inline)
    pol = ["default-src 'self'", " ".join(["script-src 'self'"] + EXTRA["script"] + ([hashes] if hashes else [])), "style-src 'self' 'unsafe-inline'",
           " ".join(["img-src 'self' data: blob:"] + EXTRA["img"]), "font-src 'self'", "media-src 'self'",
           " ".join(["connect-src 'self'"] + CONNECT + EXTRA["connect"]), "object-src 'none'", "base-uri 'self'", "form-action 'self'"]
    return f'<meta http-equiv="Content-Security-Policy" content="{"; ".join(pol)}">\n<meta name="referrer" content="strict-origin-when-cross-origin">'

def render(lang, path):
    h = body_wo_head.replace("%HEAD%", head(lang))
    h = h.replace('<html lang="uz">', '<html lang="uz">' if lang == "uz" else '<html lang="ru" data-force-lang="ru">')
    if True:  # static text from the dictionary for crawlers (both languages)
        for k, v in I[lang].items():
            h = re.sub(r'(data-k="' + re.escape(k) + r'"[^>]*>)([^<]*)(<)', lambda m: m.group(1) + v + m.group(3), h)
            h = re.sub(r'alt="[^"]*"( data-kalt="' + re.escape(k) + r'")', lambda m: 'alt="' + v.replace('"', "&quot;") + '"' + m.group(1), h)
            h = re.sub(r'aria-label="[^"]*"( data-ka="' + re.escape(k) + r'")', lambda m: 'aria-label="' + v.replace('"', "&quot;") + '"' + m.group(1), h)
    h = h.replace("%FOOTLINKS%", FOOTLINKS[lang])
    h = h.replace("js/app.js?v=4", f"js/app.js?v={JS_VER}")
    h = h.replace("</head>", analytics_snippet() + "</head>", 1)
    h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + csp_meta(h), 1)
    os.makedirs(os.path.dirname(path), exist_ok=True); open(path, "w").write(h)
    return h
u = render("uz", f"{OUT}/index.html"); r = render("ru", f"{OUT}/ru/index.html")

# 404 page for GitHub Pages: both languages, links back to the site and the bot.
NF = f"""<!doctype html>
<html lang="uz">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Sahifa topilmadi | Страница не найдена | Tamga Studio</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 88 88'%3E%3Crect width='88' height='88' fill='%23A8261B'/%3E%3Cpath d='M18 22H70M44 22V72' stroke='%23F3EDE2' stroke-width='13'/%3E%3C/svg%3E">
<style>
@font-face{{font-family:Unbounded;font-weight:800;font-display:swap;src:url(/fonts/unbounded-latin-800-normal.woff2) format("woff2")}}
@font-face{{font-family:Unbounded;font-weight:800;font-display:swap;src:url(/fonts/unbounded-cyrillic-800-normal.woff2) format("woff2");unicode-range:U+0400-045F}}
@font-face{{font-family:Onest;font-weight:400;font-display:swap;src:url(/fonts/onest-latin-400-normal.woff2) format("woff2")}}
@font-face{{font-family:Onest;font-weight:400;font-display:swap;src:url(/fonts/onest-cyrillic-400-normal.woff2) format("woff2");unicode-range:U+0400-045F}}
*{{box-sizing:border-box;margin:0}}
body{{min-height:100vh;display:flex;flex-direction:column;justify-content:center;gap:40px;padding:40px max(24px,8vw);background:{PAPER};color:{INK};font:18px/1.5 Onest,system-ui,sans-serif}}
.logo svg{{width:180px;height:auto}}
h1{{font-family:Unbounded,system-ui,sans-serif;font-weight:800;font-size:clamp(34px,6vw,64px);line-height:1.05}}
.cols{{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:32px}}
p{{margin-top:12px;color:#3A352E;max-width:34ch}}
.btns{{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}}
a.btn{{display:inline-block;padding:14px 20px;border:2px solid {INK};color:{INK};text-decoration:none;font-weight:600}}
a.btn.red{{background:{RED};border-color:{RED};color:{PAPER}}}
a:focus-visible{{outline:3px solid {RED};outline-offset:3px}}
</style>
</head>
<body>
<a class="logo" href="/" aria-label="Tamga Studio">{logo_small}</a>
<div class="cols">
  <section lang="uz"><h1>Sahifa topilmadi</h1><p>Havola eskirgan yoki manzilda xato bor. Bosh sahifaga qayting yoki Telegramda yozing.</p>
    <div class="btns"><a class="btn red" href="/">Bosh sahifa</a><a class="btn" href="https://t.me/tamgastudio_bot">Telegram bot</a></div></section>
  <section lang="ru"><h1>Страница не найдена</h1><p>Ссылка устарела или в адресе ошибка. Вернитесь на главную или напишите в Telegram.</p>
    <div class="btns"><a class="btn red" href="/ru/">На главную</a><a class="btn" href="https://t.me/tamgastudio_bot">Telegram-бот</a></div></section>
</div>
</body>
</html>
"""
open(f"{OUT}/404.html", "w").write(NF)
sm = '''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url><loc>https://tamgastudio.uz/</loc><lastmod>2026-11-30</lastmod><changefreq>weekly</changefreq><priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="uz" href="https://tamgastudio.uz/"/><xhtml:link rel="alternate" hreflang="ru" href="https://tamgastudio.uz/ru/"/></url>
  <url><loc>https://tamgastudio.uz/ru/</loc><lastmod>2026-11-30</lastmod><changefreq>weekly</changefreq><priority>0.9</priority>
    <xhtml:link rel="alternate" hreflang="uz" href="https://tamgastudio.uz/"/><xhtml:link rel="alternate" hreflang="ru" href="https://tamgastudio.uz/ru/"/></url>
'''
for uzp, rup in SEO_PAGES:
    for loc in (uzp, rup):
        sm += f'''  <url><loc>https://tamgastudio.uz/{loc}/</loc><lastmod>2026-11-11</lastmod><changefreq>monthly</changefreq><priority>0.6</priority>
    <xhtml:link rel="alternate" hreflang="uz" href="https://tamgastudio.uz/{uzp}/"/><xhtml:link rel="alternate" hreflang="ru" href="https://tamgastudio.uz/{rup}/"/><xhtml:link rel="alternate" hreflang="x-default" href="https://tamgastudio.uz/{uzp}/"/></url>
'''
sm += '</urlset>\n'
open(f"{OUT}/sitemap.xml", "w").write(sm)
print(len(u), len(r), "dash:", any(c in u + r for c in "—–"), "pct:", re.findall(r"%[A-Z_]+%", u))
