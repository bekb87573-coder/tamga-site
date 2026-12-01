// Tamga Studio: lead form endpoint for tamgastudio.uz. Saves the lead and pings the owner in Telegram at once.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const TOKEN = Deno.env.get("TAMGA_BOT_TOKEN") ?? "";
const SB = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type" };
const hits = new Map<string, number[]>();

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const clip = (s: unknown, n: number) => String(s ?? "").trim().slice(0, n);
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function tgLink(contact: string): { url: string; label: string } | null {
  const c = contact.trim();
  const u = c.match(/^@?([A-Za-z][A-Za-z0-9_]{3,31})$/) || c.match(/t\.me\/([A-Za-z][A-Za-z0-9_]{3,31})/);
  if (u) return { url: `https://t.me/${u[1]}`, label: "Написать в Telegram" };
  const digits = c.replace(/[^0-9+]/g, "");
  if (digits.replace(/\D/g, "").length >= 9) { const d = digits.startsWith("+") ? digits : (digits.length === 9 ? "+998" + digits : "+" + digits); return { url: `https://t.me/${d}`, label: "Открыть номер в Telegram" }; }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ ok: false }, 405);
  let b: any; try { b = await req.json(); } catch { return json({ ok: false, error: "bad json" }, 400); }
  if (b.website) return json({ ok: true }); // honeypot
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  const now = Date.now(); const list = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60e3);
  if (list.length >= 5) return json({ ok: false, error: "too many" }, 429);
  list.push(now); hits.set(ip, list);

  const lead = {
    source: "site", lang: b.lang === "ru" ? "ru" : "uz",
    name: clip(b.name, 80), contact: clip(b.contact, 80), business: clip(b.business, 120),
    needs: Array.isArray(b.needs) ? b.needs.slice(0, 8).map((x: unknown) => clip(x, 60)) : (b.need ? [clip(b.need, 60)] : []),
    budget: clip(b.budget, 60), description: clip(b.description, 1500), estimate: clip(b.estimate, 120),
    utm: typeof b.utm === "object" && b.utm ? Object.fromEntries(Object.entries(b.utm).slice(0, 8).map(([k, v]) => [clip(k, 30), clip(v, 120)])) : null,
    page: clip(b.page, 200),
  };
  if (!lead.contact || lead.contact.length < 4) return json({ ok: false, error: "contact" }, 400);

  const r = await fetch(`${SB}/rest/v1/tamga_leads`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(lead) });
  if (!r.ok) { console.error("db", r.status, await r.text()); return json({ ok: false, error: "db" }, 500); }
  const [row] = await r.json();

  const s = await fetch(`${SB}/rest/v1/tamga_bot_settings?key=eq.admin_chat_id&select=value`, { headers: H }).then((x) => x.json()).catch(() => []);
  const admin = s?.[0]?.value;
  if (admin && TOKEN) {
    const u = lead.utm || {};
    const src = [u.utm_source, u.utm_medium, u.utm_campaign].filter(Boolean).join(" / ") || "прямой заход";
    const text = `🔥 <b>Горячая заявка с сайта</b> #${row?.id ?? ""}\nОтветьте в течение 5 минут\n\n` +
      `<b>Имя:</b> ${esc(lead.name || "не указано")}\n<b>Контакт:</b> ${esc(lead.contact)}\n` +
      (lead.business ? `<b>Бизнес:</b> ${esc(lead.business)}\n` : "") +
      `<b>Нужно:</b> ${esc(lead.needs.join(", ") || "не выбрано")}\n` +
      (lead.budget ? `<b>Бюджет:</b> ${esc(lead.budget)}\n` : "") +
      (lead.estimate ? `<b>Калькулятор:</b> ${esc(lead.estimate)}\n` : "") +
      (lead.description ? `<b>Задача:</b> ${esc(lead.description)}\n` : "") +
      `<b>Язык:</b> ${lead.lang}\n<b>Источник:</b> ${esc(src)}`;
    const link = tgLink(lead.contact);
    await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: Number(admin), text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: link ? { inline_keyboard: [[{ text: link.label, url: link.url }]] } : undefined }) })
      .then(async (x) => { if (!x.ok) console.error("tg", await x.text()); }).catch((e) => console.error("tg", e));
  }
  return json({ ok: true, id: row?.id });
});
