// Pure helpers for tamga-lead. No Deno or network APIs here, so they can be unit tested in Node.

export const ALLOWED_ORIGINS = ["https://tamgastudio.uz", "https://www.tamgastudio.uz"];
export const MAX_BODY_BYTES = 10_000;

// Strip control characters (except newline and tab), trim, cut to n chars.
export const clip = (s: unknown, n: number): string =>
  String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, n);

export const esc = (s: unknown): string => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Browsers always send Origin on cross-site POST. No Origin means a script or curl: allowed, but rate limits still apply.
export function originAllowed(origin: string | null, allowed: string[] = ALLOWED_ORIGINS): boolean {
  if (!origin) return true;
  return allowed.includes(origin);
}

export function corsFor(origin: string | null, allowed: string[] = ALLOWED_ORIGINS): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin && allowed.includes(origin) ? origin : allowed[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}

// A contact must look like a Telegram username, a t.me link, or a phone number with at least 9 digits.
export function contactValid(contact: string): boolean {
  const c = contact.trim();
  if (/^@?[A-Za-z][A-Za-z0-9_]{3,31}$/.test(c)) return true;
  if (/t\.me\/[A-Za-z][A-Za-z0-9_]{3,31}/.test(c)) return true;
  const digits = c.replace(/\D/g, "");
  return /^[+\d\s()\-]+$/.test(c) && digits.length >= 9 && digits.length <= 15;
}

export function tgLink(contact: string): { url: string; label: string } | null {
  const c = contact.trim();
  const u = c.match(/^@?([A-Za-z][A-Za-z0-9_]{3,31})$/) || c.match(/t\.me\/([A-Za-z][A-Za-z0-9_]{3,31})/);
  if (u) return { url: `https://t.me/${u[1]}`, label: "Написать в Telegram" };
  const digits = c.replace(/[^0-9+]/g, "");
  if (digits.replace(/\D/g, "").length >= 9) {
    const d = digits.startsWith("+") ? digits : (digits.length === 9 ? "+998" + digits : "+" + digits);
    return { url: `https://t.me/${d}`, label: "Открыть номер в Telegram" };
  }
  return null;
}

export type Lead = {
  source: "site"; lang: "uz" | "ru"; name: string; contact: string; business: string; needs: string[];
  budget: string; description: string; estimate: string; utm: Record<string, string> | null; page: string;
};

export function buildLead(b: any): { lead?: Lead; error?: string } {
  if (!b || typeof b !== "object" || Array.isArray(b)) return { error: "bad body" };
  const contact = clip(b.contact, 80);
  if (!contactValid(contact)) return { error: "contact" };
  const utm = b.utm && typeof b.utm === "object" && !Array.isArray(b.utm)
    ? Object.fromEntries(Object.entries(b.utm).filter(([k]) => /^[a-z_]{2,30}$/.test(k)).slice(0, 8).map(([k, v]) => [k, clip(v, 120)]))
    : null;
  const page = clip(b.page, 200);
  return {
    lead: {
      source: "site", lang: b.lang === "ru" ? "ru" : "uz",
      name: clip(b.name, 80), contact, business: clip(b.business, 120),
      needs: Array.isArray(b.needs) ? b.needs.slice(0, 8).map((x: unknown) => clip(x, 60)) : (b.need ? [clip(b.need, 60)] : []),
      budget: clip(b.budget, 60), description: clip(b.description, 1500), estimate: clip(b.estimate, 120),
      utm: utm && Object.keys(utm).length ? utm : null,
      page: page.startsWith("/") ? page : "",
    },
  };
}

export function leadMessage(lead: Lead, id: unknown): string {
  const u = lead.utm || {};
  const src = [u.utm_source, u.utm_medium, u.utm_campaign].filter(Boolean).join(" / ") || "прямой заход";
  return `🔥 <b>Горячая заявка с сайта</b> #${esc(id ?? "")}\nОтветьте в течение 5 минут\n\n` +
    `<b>Имя:</b> ${esc(lead.name || "не указано")}\n<b>Контакт:</b> ${esc(lead.contact)}\n` +
    (lead.business ? `<b>Бизнес:</b> ${esc(lead.business)}\n` : "") +
    `<b>Нужно:</b> ${esc(lead.needs.join(", ") || "не выбрано")}\n` +
    (lead.budget ? `<b>Бюджет:</b> ${esc(lead.budget)}\n` : "") +
    (lead.estimate ? `<b>Калькулятор:</b> ${esc(lead.estimate)}\n` : "") +
    (lead.description ? `<b>Задача:</b> ${esc(lead.description)}\n` : "") +
    `<b>Язык:</b> ${lead.lang}\n<b>Источник:</b> ${esc(src)}`;
}
