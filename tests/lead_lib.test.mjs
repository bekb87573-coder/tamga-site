// Unit tests for supabase/functions/tamga-lead/lib.ts (transpiled to tests/_out/lead_lib.mjs by `npm test`).
import test from "node:test";
import assert from "node:assert/strict";
import { buildLead, clip, contactValid, corsFor, esc, leadMessage, originAllowed, tgLink } from "./_out/lead_lib.mjs";

test("contactValid accepts usernames, links and phones", () => {
  for (const c of ["@bekzod", "bekzod_87", "https://t.me/tamgauz", "+998 90 123 45 67", "90 123 45 67", "(90) 123-45-67", "901234567"]) {
    assert.equal(contactValid(c), true, c);
  }
});

test("contactValid rejects junk", () => {
  for (const c of ["", "ab", "@1abc", "hello world", "12345", "<script>", "+998 90 123 45 67 89 00 11"]) {
    assert.equal(contactValid(c), false, c);
  }
});

test("buildLead requires a valid contact", () => {
  assert.equal(buildLead({ contact: "x" }).error, "contact");
  assert.equal(buildLead(null).error, "bad body");
  assert.equal(buildLead([1]).error, "bad body");
});

test("buildLead clips, normalises and drops bad fields", () => {
  const { lead } = buildLead({
    contact: "  @tamga_test ", name: "A".repeat(500), lang: "en", need: "Bot", page: "https://evil.example/x",
    utm: { utm_source: "meta", "bad key!": "x", utm_campaign: "y".repeat(500) }, description: "line1\nline2\u0007",
  });
  assert.equal(lead.contact, "@tamga_test");
  assert.equal(lead.name.length, 80);
  assert.equal(lead.lang, "uz");
  assert.deepEqual(lead.needs, ["Bot"]);
  assert.equal(lead.page, "");
  assert.deepEqual(Object.keys(lead.utm), ["utm_source", "utm_campaign"]);
  assert.equal(lead.utm.utm_campaign.length, 120);
  assert.equal(lead.description, "line1\nline2");
});

test("clip strips control characters", () => {
  assert.equal(clip("a\u0000b\u001Fc", 10), "abc");
  assert.equal(clip(undefined, 5), "");
});

test("leadMessage escapes HTML so a lead cannot inject markup into Telegram", () => {
  const { lead } = buildLead({ contact: "@tamga_test", name: "<b>x</b>", description: "a & b" });
  const m = leadMessage(lead, 7);
  assert.ok(m.includes("&lt;b&gt;x&lt;/b&gt;"));
  assert.ok(m.includes("a &amp; b"));
  assert.ok(m.includes("#7"));
  assert.ok(m.includes("прямой заход"));
});

test("origin allowlist", () => {
  assert.equal(originAllowed("https://tamgastudio.uz"), true);
  assert.equal(originAllowed("https://www.tamgastudio.uz"), true);
  assert.equal(originAllowed("https://evil.example"), false);
  assert.equal(originAllowed(null), true);
  assert.equal(corsFor("https://evil.example")["Access-Control-Allow-Origin"], "https://tamgastudio.uz");
  assert.equal(corsFor("https://www.tamgastudio.uz")["Access-Control-Allow-Origin"], "https://www.tamgastudio.uz");
});

test("tgLink builds Telegram links", () => {
  assert.equal(tgLink("@tamgauz").url, "https://t.me/tamgauz");
  assert.equal(tgLink("901234567").url, "https://t.me/+998901234567");
  assert.equal(tgLink("+998 90 123 45 67").url, "https://t.me/+998901234567");
  assert.equal(tgLink("hello world"), null);
});

test("esc", () => assert.equal(esc("<&>"), "&lt;&amp;&gt;"));
