import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const LOW = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3 || (matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 400);
const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!RM) {
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href"); if (id.length < 2) return;
    e.preventDefault(); lenis.scrollTo(id, { offset: -70, duration: 1.4 });
  }));
}
addEventListener("scroll", () => $("#top").classList.toggle("scrolled", scrollY > 8), { passive: true });

/* ---------- i18n ---------- */
const I18N = window.__I18N, FAQ = window.__FAQ;
let lang = "uz";
function setLang(l) {
  lang = l; document.documentElement.lang = l;
  $$("[data-k]").forEach((el) => { const v = I18N[l][el.dataset.k]; if (v != null && el.textContent !== v) el.textContent = v; }); // skip same text: rewriting it repaints and delays LCP
  $$(".lang button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === l));
  document.title = I18N[l].title;
  $("#faq").innerHTML = FAQ[l].map(([a, b]) => `<details><summary>${a}</summary><div class="ans"><p>${b}</p></div></details>`).join("");
  buildManifest();
  try { localStorage.setItem("tamga_lang", l); } catch (e) {}
  drawDemo(false);
  requestAnimationFrame(() => ScrollTrigger.refresh());
}
$$(".lang button").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));

/* ---------- 3D stamp ---------- */
const stageEl = $("#stage3d");
const S = { hover: 1, press: 0, lift: 0, imprint: 0, mx: 0, my: 0 };
let renderer, scene, camera, stamp, pad, imprintMesh, shadowPlane, running = true;

function inkTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#A8261B"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#F3EDE2";
  // T from master geometry, 88 grid -> 512
  const k = 512 / 88;
  g.fillRect(18 * k, (22 - 6.5) * k, 52 * k, 13 * k);
  g.fillRect((44 - 6.5) * k, 22 * k, 13 * k, 50 * k);
  // ink grain
  const d = g.getImageData(0, 0, 512, 512), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const n = Math.random();
    if (n < 0.06) a[i + 3] = 150 + Math.random() * 60;
    else if (n < 0.012) a[i + 3] = 0;
  }
  g.putImageData(d, 0, 0);
  // soft uneven edge
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 90; i++) {
    const side = i % 4, t = Math.random() * 512, r = 0.8 + Math.random() * 2;
    const x = side === 0 ? t : side === 1 ? 512 - Math.random() * 3 : side === 2 ? t : Math.random() * 3;
    const y = side === 0 ? Math.random() * 3 : side === 1 ? t : side === 2 ? 512 - Math.random() * 3 : t;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

function initStamp() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !LOW, alpha: true, powerPreference: "high-performance" });
  } catch (e) { stageEl.classList.add("nogl"); return; }
  renderer.setPixelRatio(LOW ? 1 : Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  stageEl.appendChild(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 8.6, 9.2); camera.lookAt(0, 1.1, 0);

  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x8a7a68, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-4, 9, 5); key.castShadow = true;
  key.shadow.mapSize.set(LOW ? 512 : 2048, LOW ? 512 : 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd9c8, 0.9); rim.position.set(5, 3, -4); scene.add(rim);

  shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.16 }));
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.receiveShadow = true; scene.add(shadowPlane);

  imprintMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: inkTexture(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  imprintMesh.rotation.x = -Math.PI / 2; imprintMesh.position.y = 0.003; scene.add(imprintMesh);

  const red = new THREE.MeshStandardMaterial({ color: 0xa8261b, roughness: 0.55, metalness: 0.0 });
  const redDeep = new THREE.MeshStandardMaterial({ color: 0x7a1a12, roughness: 0.7 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3f2e, roughness: 0.62, metalness: 0.02 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x2b1d15, roughness: 0.4, metalness: 0.05 });
  const paperM = new THREE.MeshStandardMaterial({ color: 0xf3ede2, roughness: 0.8 });

  stamp = new THREE.Group();
  pad = new THREE.Group();
  const rubber = new THREE.Mesh(new RoundedBoxGeometry(2.24, 0.22, 2.24, 4, 0.05), red); rubber.position.y = 0.2;
  // T relief under the rubber (mirrored so the imprint reads correctly)
  const k = 2.2 / 88;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(52 * k, 0.09, 13 * k), redDeep); bar.position.set(0, 0.045, (22 - 44) * k);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(13 * k, 0.09, 50 * k), redDeep); stem.position.set(0, 0.045, (47 - 44) * k);
  const frame = new THREE.Group();
  pad.add(rubber, bar, stem, frame);
  const base = new THREE.Mesh(new RoundedBoxGeometry(2.42, 0.5, 2.42, 5, 0.12), wood); base.position.y = 0.56;
  const band = new THREE.Mesh(new RoundedBoxGeometry(2.46, 0.08, 2.46, 3, 0.03), woodDark); band.position.y = 0.34;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 1.25, 40), wood); neck.position.y = 1.42;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.06, 16, 48), woodDark); collar.rotation.x = Math.PI / 2; collar.position.y = 1.0;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.62, LOW ? 20 : 48, LOW ? 14 : 32), woodDark); knob.scale.y = 0.86; knob.position.y = 2.42;
  // brand inlay on top of the wooden base: a small T in paper colour
  const inlayBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.16), paperM); inlayBar.position.set(0, 0.815, 0.62);
  const inlayStem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.5), paperM); inlayStem.position.set(0, 0.815, 0.87);
  stamp.add(pad, base, band, neck, collar, knob, inlayBar, inlayStem);
  stamp.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(stamp);

  const ro = new ResizeObserver(resize); ro.observe(stageEl); resize();
  addEventListener("pointermove", (e) => { S.mx = (e.clientX / innerWidth) * 2 - 1; S.my = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  new IntersectionObserver(([e]) => { running = e.isIntersecting; if (running) loop(); }).observe(stageEl);
  loop();
}
function resize() {
  if (!renderer) return;
  const w = stageEl.clientWidth, h = stageEl.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.position.z = w / h < 0.9 ? 11.5 : 9.2;
  camera.updateProjectionMatrix();
}
let t0 = performance.now(), rx = 0, ry = 0, lastImp = 0, idleFrames = 0;
function loop() {
  if (!running || !renderer) return;
  requestAnimationFrame(loop);
  if (S.imprint > 0.5 && lastImp <= 0.5) thump(0.9);
  lastImp = S.imprint;
  if (S.lift >= 0.999 && S.hover <= 0.001) { if (++idleFrames > 3) return; } else idleFrames = 0;
  const t = (performance.now() - t0) / 1000;
  const floatY = RM ? 0 : Math.sin(t * 1.3) * 0.12 * S.hover;
  // target tilt follows the cursor while hovering
  const tx = (S.my * 0.18 + 0.22) * S.hover, ty = (S.mx * 0.5 + (RM ? 0 : Math.sin(t * 0.4) * 0.25)) * S.hover;
  rx += (tx - rx) * 0.06; ry += (ty - ry) * 0.06;
  const y = 1.55 * S.hover + floatY - 0.07 * S.press + 7 * S.lift;
  stamp.position.y = Math.max(y, -0.07 * S.press);
  stamp.rotation.set(rx, ry, -0.12 * S.hover);
  pad.scale.y = 1 - 0.18 * S.press;
  imprintMesh.material.opacity = S.imprint;
  shadowPlane.material.opacity = 0.16 * Math.max(0, 1 - S.lift * 2.2);
  renderer.render(scene, camera);
}

function stampTimeline() {
  return gsap.timeline({ defaults: { ease: "power3.inOut" } })
    .to(S, { hover: 0, duration: 1 })
    .to(S, { press: 1, duration: 0.18, ease: "power2.in" })
    .to(S, { imprint: 1, duration: 0.05 }, "<0.12")
    .to(S, { press: 0, duration: 0.2, ease: "power2.out" })
    .to(S, { lift: 1, duration: 1.1, ease: "power2.in" }, ">0.1");
}

function heroMotion() {
  // headline intro (one orchestrated load moment)
  const lines = $$(".hero h1 .ln > span");
  if (RM) { S.hover = 0; S.imprint = 1; S.lift = 1; $$(".after-stamp").forEach((e) => (e.style.opacity = 1)); return; }
  // On a slow connection the text has been on screen for a while when this script arrives.
  // Hiding it again to replay the intro looks like a flash and pushes LCP to the end of the download.
  const late = performance.now() > 1200;
  const intro = gsap.timeline({ delay: 0.15 }).from(S, { hover: 0, lift: 0.6, duration: 1.4, ease: "power3.out" }, 0);
  if (!late) {
    gsap.set(lines, { yPercent: 110 });
    intro.to(lines, { yPercent: 0, duration: 1.1, ease: "expo.out", stagger: 0.09 }, 0.2)
      .from(".hero .lede, .hero .actions, .hero .note", { opacity: 0, y: 18, duration: 0.8, stagger: 0.08, ease: "power2.out" }, 0.7);
  }
  intro.from(".scroll-cue", { opacity: 0, duration: 0.6 }, 1.2);

  const mm = gsap.matchMedia();
  mm.add("(min-width: 0px)", () => {
    const tl = stampTimeline();
    tl.to(".after-stamp", { opacity: 1, y: 0, duration: 0.5, stagger: 0.1 }, "-=0.9");
    ScrollTrigger.create({ trigger: ".hero", start: "top top", end: "+=110%", pin: true, scrub: 0.6, animation: tl, anticipatePin: 1 });
  });
  stageEl.addEventListener("click", () => {
    if (S.lift < 0.5) return;
    gsap.timeline().set(S, { imprint: 0 }).to(S, { lift: 0, hover: 1, duration: 0.9, ease: "power3.out" })
      .add(stampTimeline().timeScale(1.4), "+=0.2");
  });
}

/* ---------- manifest (words light up while scrolling) ---------- */
let manifestST = null;
function buildManifest() {
  const el = $("#manifest"); if (!el) return;
  const text = I18N[lang].manifest;
  el.innerHTML = text.split(" ").map((w) => `<span class="w">${w}</span>`).join(" ");
  if (manifestST) manifestST.kill();
  if (RM) { $$(".w", el).forEach((w) => (w.style.opacity = 1)); return; }
  manifestST = gsap.fromTo($$(".w", el), { opacity: 0.12 }, { opacity: 1, stagger: 0.08, ease: "none",
    scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: true } }).scrollTrigger;
}

/* ---------- calculator ---------- */
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
let lastEstimate = "";
function calc() {
  const t = $('input[name="ctype"]:checked'); if (!t) return;
  let sum = +t.dataset.price; const ex = $$('input[name="cextra"]:checked');
  ex.forEach((x) => (sum += +x.dataset.price));
  const a = sum, b = Math.round((sum * 1.5) / 500000) * 500000;
  $("#cout").textContent = I18N[lang].sum_fmt.replace("{a}", fmt(a)).replace("{b}", fmt(b));
  const tl = I18N.ru["t_" + t.value]; const xl = ex.map((x) => I18N.ru["x_" + x.value]);
  lastEstimate = `${tl}${xl.length ? " + " + xl.join(", ") : ""}: ${fmt(a)} .. ${fmt(b)}`;
  if (!RM) gsap.fromTo("#cout", { opacity: 0.4, y: 6 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out", overwrite: true });
}
function drawDemo() { calc(); }
$$('#calc input').forEach((x) => x.addEventListener("change", calc));
const calcCta = $("#calc-cta");
if (calcCta) calcCta.addEventListener("click", () => {
  const t = $('input[name="ctype"]:checked');
  $("#festimate").value = lastEstimate;
  if (t) { const v = I18N.uz["t_" + t.value]; const opt = [...$("#fneed").options].find((o) => o.value === v); if (opt) $("#fneed").value = v; }
  setTimeout(() => { const c = $('#leadform input[name="contact"]'); c && c.focus({ preventScroll: true }); }, 900);
});

/* ---------- lead form ---------- */
const LEAD_URL = "https://yysodxwxpfdaalwjfizs.supabase.co/functions/v1/tamga-lead";
function utm() {
  const q = new URLSearchParams(location.search); const u = {};
  ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "yclid"].forEach((k) => { if (q.get(k)) u[k] = q.get(k); });
  try { if (Object.keys(u).length) localStorage.setItem("tamga_utm", JSON.stringify(u)); else return JSON.parse(localStorage.getItem("tamga_utm") || "{}"); } catch (e) {}
  return u;
}
const firstUtm = utm();
// Same rule as supabase/functions/tamga-lead/lib.ts contactValid: Telegram username, t.me link or phone with 9 to 15 digits.
function contactValid(c) {
  c = c.trim();
  if (/^@?[A-Za-z][A-Za-z0-9_]{3,31}$/.test(c) || /t\.me\/[A-Za-z][A-Za-z0-9_]{3,31}/.test(c)) return true;
  const d = c.replace(/\D/g, "");
  return /^[+\d\s()\-]+$/.test(c) && d.length >= 9 && d.length <= 15;
}
const form = $("#leadform");
if (form) form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#fmsg"), btn = $("button[type=submit]", form), fd = new FormData(form);
  const contact = String(fd.get("contact") || "").trim();
  if (!contactValid(contact)) { msg.className = "fmsg err"; msg.textContent = I18N[lang].f_need_contact; $('input[name="contact"]', form).focus(); return; }
  btn.disabled = true; msg.className = "fmsg"; msg.textContent = I18N[lang].f_sending;
  const body = { name: fd.get("name"), contact, need: fd.get("need"), budget: fd.get("budget"), description: fd.get("description"),
    estimate: fd.get("estimate") || lastEstimate, website: fd.get("website"), lang, utm: firstUtm, page: location.pathname };
  try {
    const r = await fetch(LEAD_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error("fail");
    msg.className = "fmsg ok"; msg.textContent = I18N[lang].f_ok; form.reset(); thump(0.8);
    try { window.ym && window.ym(window.__YM, "reachGoal", "lead"); window.fbq && window.fbq("track", "Lead"); window.gtag && window.gtag("event", "generate_lead"); } catch (e2) {}
  } catch (err) { msg.className = "fmsg err"; msg.textContent = I18N[lang].f_err; }
  btn.disabled = false;
});

/* ---------- cases: horizontal scroll on desktop ---------- */
function casesMotion() {
  const mm = gsap.matchMedia();
  mm.add("(max-width: 899px)", () => { inkReveal(null); });
  mm.add("(min-width: 900px) and (prefers-reduced-motion: no-preference)", () => {
    const track = $("#strip");
    const dist = () => track.scrollWidth - innerWidth + 48;
    const tw = gsap.to(track, { x: () => -dist(), ease: "none",
      scrollTrigger: { trigger: ".cases", start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true } });
    $$("figure img", track).forEach((img) => {
      gsap.fromTo(img, { scale: 1.12 }, { scale: 1, ease: "none", scrollTrigger: { trigger: img, containerAnimation: tw, start: "left right", end: "center center", scrub: true } });
    });
    $$("figure", track).forEach((f, i) => gsap.fromTo(f, { y: i % 2 ? 60 : -30 }, { y: i % 2 ? -30 : 40, ease: "none", scrollTrigger: { trigger: f, containerAnimation: tw, start: "left right", end: "right left", scrub: true } }));
    inkReveal(tw);
    const bar = $(".cases .progress i");
    gsap.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { trigger: ".cases", start: "top top", end: () => "+=" + dist(), scrub: true } });
  });
}

/* ---------- section reveals: one grammar site-wide ---------- */
function reveals() {
  if (RM) return;
  $$("[data-reveal]").forEach((el) => gsap.from(el, { yPercent: 14, opacity: 0, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 88%", once: true } }));
  $$(".steps li").forEach((li, i) => gsap.from(li, { y: 40, opacity: 0, duration: 0.9, delay: i * 0.08, ease: "expo.out", scrollTrigger: { trigger: ".steps", start: "top 80%", once: true } }));
  $$(".steps .n").forEach((n) => {
    const v = +n.textContent; const o = { v: 0 };
    gsap.to(o, { v, duration: 1.2, ease: "power2.out", onUpdate: () => (n.textContent = Math.round(o.v)), scrollTrigger: { trigger: n, start: "top 85%", once: true } });
  });
  gsap.from(".plan", { y: 60, opacity: 0, duration: 1, stagger: 0.12, ease: "expo.out", scrollTrigger: { trigger: ".plans", start: "top 80%", once: true } });
  gsap.from(".seal-badge", { scale: 2.4, opacity: 0, rotate: -30, duration: 0.5, ease: "power4.in", delay: 0.6, scrollTrigger: { trigger: ".plans", start: "top 80%", once: true } });
  gsap.fromTo(".final .bigT", { rotate: -12, scale: 0.8 }, { rotate: 6, scale: 1, ease: "none", scrollTrigger: { trigger: ".final", start: "top bottom", end: "bottom top", scrub: true } });
  // marquee
  $$(".marquee .track").forEach((tr, i) => {
    const tw = gsap.to(tr, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
    ScrollTrigger.create({ trigger: tr, start: "top bottom", end: "bottom top", onUpdate: (s) => gsap.to(tw, { timeScale: 1 + Math.min(Math.abs(s.getVelocity()) / 400, 5), duration: 0.2, overwrite: true, onComplete: () => gsap.to(tw, { timeScale: 1, duration: 1 }) }) });
  });
}

/* ---------- magnetic buttons ---------- */
function magnetic() {
  if (RM || matchMedia("(hover: none)").matches) return;
  $$(".btn").forEach((b) => {
    const xTo = gsap.quickTo(b, "x", { duration: 0.5, ease: "power3" }), yTo = gsap.quickTo(b, "y", { duration: 0.5, ease: "power3" });
    b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.25); yTo((e.clientY - r.top - r.height / 2) * 0.35); });
    b.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
  });
}


/* ---------- sound ---------- */
let AC = null, soundOn = false;
try { soundOn = localStorage.getItem("tamga_snd") === "1"; } catch (e) {}
const sndBtn = $("#snd");
function setSnd(v) { soundOn = v; sndBtn.setAttribute("aria-pressed", v); try { localStorage.setItem("tamga_snd", v ? "1" : "0"); } catch (e) {} if (v) { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume && AC.resume(); thump(0.7); } }
sndBtn.addEventListener("click", () => setSnd(!soundOn));
sndBtn.setAttribute("aria-pressed", soundOn);
function thump(vol = 1) {
  if (!soundOn || !AC) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.16);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7 * vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + 0.3);
  const n = AC.createBuffer(1, AC.sampleRate * 0.06, AC.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  const src = AC.createBufferSource(), ng = AC.createGain(), f = AC.createBiquadFilter();
  f.type = "lowpass"; f.frequency.value = 1400; ng.gain.value = 0.35 * vol;
  src.buffer = n; src.connect(f).connect(ng).connect(AC.destination); src.start(t);
}

/* ---------- cursor stamp ---------- */
function cursorStamp() {
  if (!FINE) return;
  const cur = $("#cursor"); const xTo = gsap.quickTo(cur, "x", { duration: 0.18, ease: "power3" }), yTo = gsap.quickTo(cur, "y", { duration: 0.18, ease: "power3" });
  addEventListener("pointermove", (e) => { xTo(e.clientX); yTo(e.clientY); }, { passive: true });
  $$(".cases, .ba-sec").forEach((sec) => {
    sec.addEventListener("pointerenter", () => document.body.classList.add("stamping"));
    sec.addEventListener("pointerleave", () => document.body.classList.remove("stamping"));
    sec.addEventListener("pointerdown", (e) => {
      if (e.target.closest("input,button,a")) return;
      gsap.fromTo(cur, { scale: 1 }, { scale: 0.78, duration: 0.08, yoyo: true, repeat: 1 });
      const im = document.createElement("div"); im.className = "imp";
      im.innerHTML = '<svg viewBox="0 0 88 88" width="64" height="64"><rect width="88" height="88" fill="#A8261B"/><path d="M18 22H70M44 22V72" stroke="#F3EDE2" stroke-width="13" fill="none"/></svg>';
      im.style.left = e.pageX - 32 + "px"; im.style.top = e.pageY - 32 + "px"; document.body.appendChild(im);
      gsap.fromTo(im, { scale: 1.5, opacity: 0, rotate: gsap.utils.random(-14, 14) }, { scale: 1, opacity: 0.92, duration: 0.12, ease: "power4.in" });
      gsap.to(im, { opacity: 0, duration: 1.4, delay: 1.6, onComplete: () => im.remove() });
      thump(0.8);
    });
  });
}

/* ---------- motion videos: play only when visible ---------- */
function videos() {
  const vio = new IntersectionObserver((es) => es.forEach((e) => { const v = e.target; if (e.isIntersecting) { if (v.preload === "none") v.preload = "auto"; v.play().catch(() => {}); } else v.pause(); }), { threshold: 0.25 });
  $$(".motion-sec video").forEach((v) => { if (RM) { v.removeAttribute("loop"); } vio.observe(v); });
  if (!RM) gsap.from(".mo-tiles figure, .reel", { y: 50, opacity: 0, duration: 1, stagger: 0.07, ease: "expo.out", scrollTrigger: { trigger: ".motion-sec", start: "top 75%", once: true } });
}

/* ---------- before / after ---------- */
function beforeAfter() {
  $$(".ba").forEach((el) => {
    const inp = $("input", el);
    const set = (v) => el.style.setProperty("--p", v + "%");
    inp.addEventListener("input", () => set(inp.value));
    if (!RM) {
      const o = { v: 82 }; set(82);
      gsap.to(o, { v: 50, duration: 1.6, ease: "expo.inOut", onUpdate: () => { set(o.v); inp.value = o.v; }, scrollTrigger: { trigger: el, start: "top 75%", once: true } });
    }
  });
}

/* ---------- ink reveal of case images ---------- */
function inkReveal(tw) {
  if (RM) return;
  $$("#strip .ph").forEach((ph) => {
    ph.classList.add("ink"); ph.style.setProperty("--m", "0%");
    const st = tw ? { trigger: ph, containerAnimation: tw, start: "left 92%", toggleActions: "play none none none" } : { trigger: ph, start: "top 90%", horizontal: false, once: true };
    if (tw) gsap.to(ph, { "--m": "320%", duration: 1.5, ease: "power2.inOut", scrollTrigger: st });
  });
  if (!tw) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { gsap.to(e.target, { "--m": "320%", duration: 1.3, ease: "power2.inOut" }); io.unobserve(e.target); } }), { root: $("#strip-wrap"), threshold: 0.3 });
    $$("#strip .ph").forEach((ph) => io.observe(ph));
  }
}

/* ---------- strip arrows (mobile) ---------- */
$("#prev").addEventListener("click", () => $("#strip-wrap").scrollBy({ left: -300, behavior: "smooth" }));
$("#next").addEventListener("click", () => $("#strip-wrap").scrollBy({ left: 300, behavior: "smooth" }));

/* ---------- init ---------- */
let start = document.documentElement.dataset.forceLang || new URLSearchParams(location.search).get("lang");
try { if (!document.documentElement.dataset.forceLang) start = start || localStorage.getItem("tamga_lang"); } catch (e) {}
const ready = document.fonts ? document.fonts.ready : Promise.resolve();
initStamp();
ready.then(() => {
  setLang(start === "ru" ? "ru" : "uz");
  heroMotion(); casesMotion(); reveals(); magnetic(); cursorStamp(); videos(); beforeAfter();
  calc();
  ScrollTrigger.refresh();
});
