// Tamga Studio Telegram bot. Webhook on Supabase Edge Functions. Texts without dashes.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const TOKEN = Deno.env.get("TAMGA_BOT_TOKEN") ?? "";
const SB = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const API = `https://api.telegram.org/bot${TOKEN}`;

type Lang = "uz" | "ru";
const T: Record<Lang, any> = {
  uz: {
    lang_btn: "Özbekça",
    welcome: "Assalomu alaykum! Bu Tamga Studio.\nHar qanday darajadagi biznes uçun sayt va ilovalar yasaymiz: lending, internet dökon, Telegram bot, Mini App, mobil ilova va CRM. Prototipni bepul körsatamiz, tölov bosqiçma bosqiç, natijani körib.\nSizni nima qiziqtiradi?",
    menu: { services: "💻 Xizmatlar", examples: "🎞 Iş namunalari", prices: "💳 Narxlar", lead: "✍️ Ariza qoldiriş", faq: "❓ Savollar", lang: "🌐 Til" },
    services: "<b>Lending.</b> Reklama uçun bir sahifa: taklif, narxlar va ariza formasi.\n\n<b>Korporativ sayt.</b> Kompaniya, xizmatlar, portfolio, ikki tilda, admin panel bilan.\n\n<b>Internet dökon.</b> Katalog, savat, Payme va Click orqali tölov, yetkazib beriş.\n\n<b>Telegram bot.</b> Ariza, yoziliş, buyurtma va savollarga javob 24/7.\n\n<b>Telegram Mini App.</b> Telegram içida töliq dökon yoki servis, yuklab olmasdan.\n\n<b>Mobil ilova.</b> iOS va Android, App Store va Google Play ga joylaş bilan.\n\n<b>CRM va tizimlar.</b> Buyurtmalar, xodimlar, ombor va hisobotlar bir joyda.\n\n<b>Brending.</b> Logotip, logotip animatsiyasi va firma uslubi. Qöşimça xizmat.",
    prices: "<b>Lending</b> 2 000 000 sömdan\n<b>Korporativ sayt</b> 5 000 000 sömdan\n<b>Internet dökon</b> 8 000 000 sömdan\n<b>Telegram bot</b> 2 500 000 sömdan\n<b>Telegram Mini App</b> 6 000 000 sömdan\n<b>Mobil ilova</b> 20 000 000 sömdan\n<b>CRM va tizimlar</b> 12 000 000 sömdan\n<b>Brending</b> 500 000 sömdan\n\nNarxlar boşlanğiç. Aniq narxni vazifani bilgandan keyin yozma belgilaymiz. Prototip bepul, tölov bosqiçma bosqiç.\n\nNarxni bir daqiqada hisoblaş: https://tamgastudio.uz/#calc",
    faq: [
      ["Prototip nima uçun bepul?", "Bizga ham, sizga ham natijani oldindan körish muhim. Prototip yoqsa, işni davom ettiramiz."],
      ["Qanday tölanadi?", "Bosqiçma bosqiç. Har bir bosqiç natijasini körasiz, keyin uni tölaysiz."],
      ["Narx qanday aniqlanadi?", "Vazifani muhokama qilamiz va aniq narxni yozma belgilaymiz. Keyin narx özgarmaydi."],
      ["Sayt yoki ilova kimga tegişli böladi?", "Sizga. Domen, kod va admin panel sizning nomingizda."],
      ["Iş tugagandan keyin yordam berasizmi?", "Ha. Topşirgandan keyin xatolarni bepul tuzatamiz, keyin xohlasangiz qöllab quvvatlaşni kelişamiz."],
      ["Payme, Click, 1C, iiko ulaysizmi?", "Ha. Tölov tizimlari, 1C, iiko, Poster va boşqa xizmatlar bilan integratsiya qilamiz."],
      ["Mening şahrim bilan işlaysizmi?", "Ha. Butun Özbekiston böylab Telegram orqali masofadan işlaymiz."],
      ["Logotip ham qilasizmi?", "Ha. Brending qöşimça xizmat: logotip, animatsiya va firma uslubi."],
    ],
    examples_intro: "Iş namunalari. Bular demo keyslar, brendlar töqima.",
    examples_empty: "Namunalar tez orada qöşiladi. Hozircha @tamgauz ga yozing, namunalarni körsatamiz.",
    q1: "Biznesingiz nomi nima?",
    q2: "Qaysi şaharda?",
    q3: "Nima kerak? Bir neçtasini tanlang, keyin «Tayyor» tugmasini bosing.",
    needs: ["Sayt yoki lending", "Internet dökon", "Telegram bot", "Mini App", "Mobil ilova", "CRM", "Brending", "Hali bilmayman"],
    done: "Tayyor ✅",
    need_pick: "Kamida bittasini tanlang.",
    q4: "Instagram yoki Telegram sahifangiz havolasi, agar bölsa.",
    skip: "Yöq",
    q5: "Boğlaniş uçun Telegramingiz. Pastdagi tugmani bosing.",
    contact_btn: "📱 Kontaktimni yuboriş",
    contact_wrong: "Iltimos, «Kontaktimni yuboriş» tugmasini bosing.",
    thanks: "Rahmat! Arizangiz bizda. Bekzod sizga Telegramda yozadi, iş vaqtida odatda 15 daqiqa içida.",
    cancel: "Bekor qiliş",
    cancelled: "Ariza bekor qilindi.",
    prefill: (n: string) => `Ajoyib! «${n}» uçun ariza boşlaymiz.`,
    unknown: "Pastdagi menyudan tanlang.",
  },
  ru: {
    lang_btn: "Русский",
    welcome: "Здравствуйте! Это Tamga Studio.\nДелаем сайты и приложения для бизнеса любого уровня: лендинги, интернет-магазины, Telegram-боты, Mini Apps, мобильные приложения и CRM. Прототип показываем бесплатно, оплата по этапам, после результата.\nВыберите, что вас интересует.",
    menu: { services: "💻 Услуги", examples: "🎞 Примеры работ", prices: "💳 Цены", lead: "✍️ Оставить заявку", faq: "❓ Вопросы", lang: "🌐 Язык" },
    services: "<b>Лендинг.</b> Одна страница под рекламу: предложение, цены и форма заявки.\n\n<b>Корпоративный сайт.</b> Компания, услуги, портфолио, два языка, своя админка.\n\n<b>Интернет-магазин.</b> Каталог, корзина, оплата Payme и Click, доставка.\n\n<b>Telegram-бот.</b> Заявки, запись, заказы и ответы на вопросы 24/7.\n\n<b>Telegram Mini App.</b> Полноценный магазин или сервис внутри Telegram, без скачивания.\n\n<b>Мобильное приложение.</b> iOS и Android, с публикацией в App Store и Google Play.\n\n<b>CRM и системы.</b> Заказы, сотрудники, склад и отчёты в одном месте.\n\n<b>Брендинг.</b> Логотип, анимация логотипа и фирменный стиль. Дополнительная услуга.",
    prices: "<b>Лендинг</b> от 2 000 000 сум\n<b>Корпоративный сайт</b> от 5 000 000 сум\n<b>Интернет-магазин</b> от 8 000 000 сум\n<b>Telegram-бот</b> от 2 500 000 сум\n<b>Telegram Mini App</b> от 6 000 000 сум\n<b>Мобильное приложение</b> от 20 000 000 сум\n<b>CRM и системы</b> от 12 000 000 сум\n<b>Брендинг</b> от 500 000 сум\n\nЦены стартовые. Точную цену фиксируем письменно, когда понимаем задачу. Прототип бесплатно, оплата по этапам.\n\nПосчитать стоимость за минуту: https://tamgastudio.uz/ru/#calc",
    faq: [
      ["Почему прототип бесплатно?", "Важно, чтобы вы увидели результат заранее. Понравится прототип, продолжаем работу."],
      ["Как оплатить?", "По этапам. Видите результат каждого этапа и оплачиваете его."],
      ["Как считается цена?", "Обсуждаем задачу и фиксируем цену письменно. Потом цена не меняется."],
      ["Кому принадлежит сайт или приложение?", "Вам. Домен, код и админка оформляются на вас."],
      ["Помогаете после сдачи?", "Да. После сдачи бесплатно исправляем ошибки, дальше по желанию договоримся о поддержке."],
      ["Подключите Payme, Click, 1C, iiko?", "Да. Интегрируем платёжные системы, 1C, iiko, Poster и другие сервисы."],
      ["Вы работаете с моим городом?", "Да. Работаем удалённо через Telegram по всему Узбекистану."],
      ["Логотип тоже делаете?", "Да. Брендинг идёт дополнительной услугой: логотип, анимация и фирменный стиль."],
    ],
    examples_intro: "Примеры работ. Это демо-кейсы, бренды вымышлены.",
    examples_empty: "Примеры скоро появятся. Пока напишите @tamgauz, покажем образцы.",
    q1: "Как называется ваш бизнес?",
    q2: "В каком городе?",
    q3: "Что нужно? Можно выбрать несколько, затем нажмите «Готово».",
    needs: ["Сайт или лендинг", "Интернет-магазин", "Telegram-бот", "Mini App", "Мобильное приложение", "CRM", "Брендинг", "Пока не знаю"],
    done: "Готово ✅",
    need_pick: "Выберите хотя бы один пункт.",
    q4: "Ссылка на ваш Instagram или Telegram, если есть.",
    skip: "Нет",
    q5: "Ваш Telegram для связи. Нажмите кнопку внизу.",
    contact_btn: "📱 Отправить мой контакт",
    contact_wrong: "Пожалуйста, нажмите кнопку «Отправить мой контакт».",
    thanks: "Спасибо! Заявка у нас. Бекзод напишет вам в Telegram, в рабочие часы обычно в течение 15 минут.",
    cancel: "Отмена",
    cancelled: "Заявка отменена.",
    prefill: (n: string) => `Отлично! Начинаем заявку для «${n}».`,
    unknown: "Выберите пункт в меню внизу.",
  },
};
const CHOOSE = "Assalomu alaykum! Tilni tanlang.\nЗдравствуйте! Выберите язык.";

// ---------- Supabase REST helpers ----------
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  const t = await r.text();
  if (!r.ok) console.error("db", path, r.status, t);
  return t ? JSON.parse(t) : null;
}
async function setting(k: string): Promise<string | null> {
  const r = await db(`tamga_bot_settings?key=eq.${k}&select=value`);
  return r?.[0]?.value ?? null;
}
async function setSetting(k: string, v: string) {
  await db("tamga_bot_settings", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: k, value: v }) });
}
type State = { chat_id: number; lang: Lang | null; step: string | null; data: any };
async function getState(chat: number): Promise<State> {
  const r = await db(`tamga_bot_state?chat_id=eq.${chat}&select=*`);
  return r?.[0] ?? { chat_id: chat, lang: null, step: null, data: {} };
}
async function saveState(s: State) {
  await db("tamga_bot_state", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ ...s, updated_at: new Date().toISOString() }) });
}

// ---------- Telegram helpers ----------
async function tg(method: string, body: any) {
  const r = await fetch(`${API}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!j.ok) console.error("tg", method, JSON.stringify(j));
  return j;
}
const send = (chat: number, text: string, extra: any = {}) => tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true, ...extra });
const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function menuKb(l: Lang) {
  const m = T[l].menu;
  return { keyboard: [[{ text: m.services }, { text: m.examples }], [{ text: m.prices }, { text: m.lead }], [{ text: m.faq }, { text: m.lang }]], resize_keyboard: true };
}
const langKb = { keyboard: [[{ text: T.uz.lang_btn }, { text: T.ru.lang_btn }]], resize_keyboard: true, one_time_keyboard: true };
const cancelKb = (l: Lang) => ({ keyboard: [[{ text: T[l].cancel }]], resize_keyboard: true });
function needsKb(l: Lang, picked: number[]) {
  const rows = T[l].needs.map((n: string, i: number) => [{ text: (picked.includes(i) ? "✓ " : "") + n, callback_data: `need:${i}` }]);
  rows.push([{ text: T[l].done, callback_data: "need:done" }]);
  return { inline_keyboard: rows };
}

async function showMenu(s: State, text?: string) {
  const l = s.lang as Lang;
  await send(s.chat_id, text ?? T[l].welcome, { reply_markup: menuKb(l) });
}

// ---------- admin ----------
async function isAdmin(chat: number) { return (await setting("admin_chat_id")) === String(chat); }
async function adminCommand(msg: any): Promise<boolean> {
  const chat = msg.chat.id; const text: string = msg.text ?? msg.caption ?? "";
  if (text.startsWith("/admin ")) {
    const code = text.slice(7).trim(); const want = await setting("admin_claim_code");
    if (want && code === want) { await setSetting("admin_chat_id", String(chat)); await setSetting("admin_claim_code", ""); await send(chat, "Готово. Этот чат теперь получает заявки.\n\nКоманды:\n/leads последние 10 заявок\nФото или видео с подписью /add добавить пример работ\n/clear_examples удалить все примеры"); }
    else await send(chat, "Код неверный.");
    return true;
  }
  if (!(await isAdmin(chat))) return false;
  if (text.startsWith("/add") && (msg.photo || msg.video || msg.animation)) {
    const kind = msg.photo ? "photo" : msg.video ? "video" : "animation";
    const file_id = msg.photo ? msg.photo[msg.photo.length - 1].file_id : (msg.video ?? msg.animation).file_id;
    const caption = text.replace(/^\/add\s*/, "");
    await db("tamga_bot_examples", { method: "POST", body: JSON.stringify({ kind, file_id, caption }) });
    const n = await db("tamga_bot_examples?select=id"); await send(chat, `Пример добавлен. Всего примеров: ${n?.length ?? "?"}`);
    return true;
  }
  if (text === "/clear_examples") { await db("tamga_bot_examples?id=gt.0", { method: "DELETE" }); await send(chat, "Примеры удалены."); return true; }
  if (text === "/leads") {
    const r = await db("tamga_leads?select=*&order=created_at.desc&limit=10");
    if (!r?.length) { await send(chat, "Заявок пока нет."); return true; }
    const out = r.map((x: any) => `${new Date(x.created_at).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })} · ${x.source === "site" ? "сайт" : "бот"}\n<b>${esc(x.business || x.name || "без названия")}</b>${x.city ? ", " + esc(x.city) : ""}\n${esc((x.needs ?? []).join(", "))}${x.estimate ? "\n" + esc(x.estimate) : ""}\n${esc(x.contact ?? x.phone ?? "")} ${x.username ? "@" + esc(x.username) : ""}`).join("\n\n");
    await send(chat, out.length > 4000 ? out.slice(0, 4000) + "\n…" : out); // Telegram limit is 4096
    return true;
  }
  return false;
}

// ---------- main update handler ----------
async function startPrefill(s: State) {
  const l = s.lang as Lang; const name = String(s.data.prefill);
  s.data = { business: name }; s.step = "q2"; await saveState(s);
  return send(s.chat_id, `${T[l].prefill(esc(name))}\n\n${T[l].q2}`, { reply_markup: cancelKb(l) });
}

async function onMessage(msg: any) {
  const chat = msg.chat.id; if (msg.chat.type !== "private") return;
  if (await adminCommand(msg)) return;
  const text: string = msg.text ?? "";
  const s = await getState(chat);

  if (text.startsWith("/start ")) {
    const pl = text.slice(7).trim(); s.data = {}; s.step = null;
    if (pl.startsWith("n_")) {
      try { const b = pl.slice(2).replace(/-/g, "+").replace(/_/g, "/"); const bin = atob(b + "===".slice((b.length + 3) % 4));
        s.data = { prefill: new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))).slice(0, 100) }; } catch (_e) { s.data = {}; }
    }
    if (s.lang && s.data.prefill) return startPrefill(s);
    await saveState(s); return send(chat, CHOOSE, { reply_markup: langKb });
  }
  if (text === "/start" || !s.lang) {
    if (text === T.uz.lang_btn || text === T.ru.lang_btn) { s.lang = text === T.uz.lang_btn ? "uz" : "ru"; s.step = null; if (s.data?.prefill) return startPrefill(s); s.data = {}; await saveState(s); return showMenu(s); }
    s.step = null; s.data = {}; await saveState(s);
    return send(chat, CHOOSE, { reply_markup: langKb });
  }
  const l = s.lang as Lang; const L = T[l];
  if (text === T.uz.lang_btn || text === T.ru.lang_btn) { s.lang = text === T.uz.lang_btn ? "uz" : "ru"; s.step = null; await saveState(s); return showMenu(s); }
  if (text === L.cancel) { s.step = null; s.data = {}; await saveState(s); return showMenu(s, L.cancelled); }

  if (s.step) {
    if (s.step === "q1" && text) { s.data.business = text.slice(0, 200); s.step = "q2"; await saveState(s); return send(chat, L.q2, { reply_markup: cancelKb(l) }); }
    if (s.step === "q2" && text) { s.data.city = text.slice(0, 100); s.data.needs = []; s.step = "q3"; await saveState(s); return send(chat, L.q3, { reply_markup: needsKb(l, []) }); }
    if (s.step === "q3") return send(chat, L.q3, { reply_markup: needsKb(l, s.data.needs ?? []) });
    if (s.step === "q4" && text) {
      s.data.link = text === L.skip ? "" : text.slice(0, 300); s.step = "q5"; await saveState(s);
      return send(chat, L.q5, { reply_markup: { keyboard: [[{ text: L.contact_btn, request_contact: true }], [{ text: L.cancel }]], resize_keyboard: true } });
    }
    if (s.step === "q5") {
      if (!msg.contact || msg.contact.user_id !== msg.from.id) return send(chat, L.contact_wrong);
      const lead = { chat_id: chat, username: msg.from.username ?? null, first_name: msg.from.first_name ?? null, phone: msg.contact.phone_number, lang: l, business: s.data.business, city: s.data.city, needs: (s.data.needs ?? []).map((i: number) => T.ru.needs[i]).filter(Boolean), link: s.data.link ?? "" };
      await db("tamga_leads", { method: "POST", body: JSON.stringify(lead) });
      const admin = await setting("admin_chat_id");
      if (admin) await send(Number(admin), `🔥 <b>Горячая заявка из бота</b>\nОтветьте в течение 5 минут\n\n<b>Бизнес:</b> ${esc(lead.business)}\n<b>Город:</b> ${esc(lead.city)}\n<b>Нужно:</b> ${esc(lead.needs.join(", "))}\n<b>Ссылка:</b> ${esc(lead.link || "нет")}\n<b>Контакт:</b> ${esc(lead.first_name ?? "")} ${lead.username ? "@" + esc(lead.username) : ""} ${esc(lead.phone)}\n<b>Язык:</b> ${l}`, { reply_markup: lead.username ? { inline_keyboard: [[{ text: "Написать", url: `https://t.me/${lead.username}` }]] } : undefined });
      s.step = null; s.data = {}; await saveState(s);
      return showMenu(s, L.thanks);
    }
  }

  const m = L.menu;
  if (text === m.services) return send(chat, L.services);
  if (text === m.prices) return send(chat, L.prices);
  if (text === m.faq) return send(chat, L.faq.map(([q, a]: string[]) => `<b>${q}</b>\n${a}`).join("\n\n"));
  if (text === m.examples) {
    const ex = await db("tamga_bot_examples?select=*&order=id.asc&limit=10");
    if (!ex?.length) return send(chat, L.examples_empty);
    await send(chat, L.examples_intro);
    const photos = ex.filter((e: any) => e.kind === "photo");
    if (photos.length > 1) await tg("sendMediaGroup", { chat_id: chat, media: photos.map((e: any) => ({ type: "photo", media: e.file_id, caption: e.caption || undefined })) });
    else if (photos.length === 1) await tg("sendPhoto", { chat_id: chat, photo: photos[0].file_id, caption: photos[0].caption || undefined });
    for (const e of ex.filter((e: any) => e.kind !== "photo")) await tg(e.kind === "video" ? "sendVideo" : "sendAnimation", { chat_id: chat, [e.kind]: e.file_id, caption: e.caption || undefined });
    return;
  }
  if (text === m.lead) { s.step = "q1"; s.data = {}; await saveState(s); return send(chat, L.q1, { reply_markup: cancelKb(l) }); }
  if (text === m.lang) { s.step = null; await saveState(s); return send(chat, CHOOSE, { reply_markup: langKb }); }
  return send(chat, L.unknown, { reply_markup: menuKb(l) });
}

async function onCallback(cq: any) {
  const chat = cq.message?.chat?.id; if (!chat) return;
  const s = await getState(chat); const l = (s.lang ?? "ru") as Lang; const L = T[l];
  if (s.step !== "q3" || !String(cq.data).startsWith("need:")) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return; }
  const v = String(cq.data).slice(5); s.data.needs = s.data.needs ?? [];
  if (v === "done") {
    if (!s.data.needs.length) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: L.need_pick }); return; }
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
    s.step = "q4"; await saveState(s);
    await tg("editMessageReplyMarkup", { chat_id: chat, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } });
    return send(chat, L.q4, { reply_markup: { keyboard: [[{ text: L.skip }], [{ text: L.cancel }]], resize_keyboard: true } });
  }
  await tg("answerCallbackQuery", { callback_query_id: cq.id });
  const i = Number(v);
  if (!Number.isInteger(i) || i < 0 || i >= L.needs.length) return; // forged callback data
  s.data.needs = s.data.needs.includes(i) ? s.data.needs.filter((x: number) => x !== i) : [...s.data.needs, i];
  await saveState(s);
  await tg("editMessageReplyMarkup", { chat_id: chat, message_id: cq.message.message_id, reply_markup: needsKb(l, s.data.needs) });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  // one-time setup: registers webhook; protected by setup key stored in DB
  if (req.method === "GET" && url.searchParams.get("setup")) {
    const key = await setting("setup_key");
    if (!key || url.searchParams.get("setup") !== key) return new Response("forbidden", { status: 403 });
    if (!TOKEN) return new Response("no token", { status: 500 });
    const secret = await setting("webhook_secret");
    const hook = `${SB}/functions/v1/tamga-bot`;
    const r1 = await tg("setWebhook", { url: hook, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
    await tg("setMyCommands", { commands: [{ command: "start", description: "Boşlaş / Начать" }] });
    const me = await tg("getMe", {});
    return new Response(JSON.stringify({ webhook: r1, bot: me?.result?.username }), { headers: { "Content-Type": "application/json" } });
  }
  if (req.method !== "POST") return new Response("ok");
  const secret = await setting("webhook_secret");
  if (!secret || req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== secret) return new Response("forbidden", { status: 403 });
  try {
    const u = await req.json();
    if (u.message) await onMessage(u.message);
    else if (u.callback_query) await onCallback(u.callback_query);
  } catch (e) { console.error("update error", e); }
  return new Response("ok");
});
