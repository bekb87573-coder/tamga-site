// Tamga Studio: lead form endpoint for tamgastudio.uz. Saves the lead and pings the owner in Telegram at once.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { buildLead, corsFor, leadMessage, MAX_BODY_BYTES, originAllowed, tgLink } from "./lib.ts";

const TOKEN = Deno.env.get("TAMGA_BOT_TOKEN") ?? "";
const SB = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const hits = new Map<string, number[]>(); // per-instance burst limit; the DB checks below survive restarts
const DUP_WINDOW_MIN = 10; // same contact again within this window: saved once, no second ping
const FLOOD_LIMIT = 30; // more site leads than this in the window: stop pinging Telegram

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const CORS = corsFor(origin);
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ ok: false }, 405);
  if (!originAllowed(origin)) return json({ ok: false, error: "origin" }, 403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return json({ ok: false, error: "too big" }, 413);

  let raw = ""; try { raw = await req.text(); } catch { return json({ ok: false, error: "bad body" }, 400); }
  if (raw.length > MAX_BODY_BYTES) return json({ ok: false, error: "too big" }, 413);
  let b: any; try { b = JSON.parse(raw); } catch { return json({ ok: false, error: "bad json" }, 400); }
  if (b && b.website) return json({ ok: true }); // honeypot

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  const now = Date.now(); const list = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60e3);
  if (list.length >= 5) return json({ ok: false, error: "too many" }, 429);
  list.push(now); hits.set(ip, list);

  const { lead, error } = buildLead(b);
  if (!lead) return json({ ok: false, error }, 400);

  const since = new Date(now - DUP_WINDOW_MIN * 60e3).toISOString();
  const recent = await fetch(`${SB}/rest/v1/tamga_leads?source=eq.site&created_at=gte.${encodeURIComponent(since)}&select=id,contact`, { headers: H })
    .then((x) => (x.ok ? x.json() : [])).catch(() => []);
  const dup = Array.isArray(recent) ? recent.find((x: any) => String(x.contact).toLowerCase() === lead.contact.toLowerCase()) : null;
  if (dup) return json({ ok: true }); // same answer as a new lead: do not reveal duplicates

  const r = await fetch(`${SB}/rest/v1/tamga_leads`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(lead) });
  if (!r.ok) { console.error("db", r.status, await r.text()); return json({ ok: false, error: "db" }, 500); }
  const [row] = await r.json();

  const flood = Array.isArray(recent) && recent.length >= FLOOD_LIMIT;
  if (flood) console.warn("flood: telegram ping skipped", recent.length);
  const s = await fetch(`${SB}/rest/v1/tamga_bot_settings?key=eq.admin_chat_id&select=value`, { headers: H }).then((x) => x.json()).catch(() => []);
  const admin = s?.[0]?.value;
  if (admin && TOKEN && !flood) {
    const link = tgLink(lead.contact);
    await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: Number(admin), text: leadMessage(lead, row?.id), parse_mode: "HTML", disable_web_page_preview: true,
        reply_markup: link ? { inline_keyboard: [[{ text: link.label, url: link.url }]] } : undefined }) })
      .then(async (x) => { if (!x.ok) console.error("tg", await x.text()); }).catch((e) => console.error("tg", e));
  }
  return json({ ok: true }); // no lead id: ids are sequential and would reveal lead volume
});
