// 3D stamp in the hero. Loaded as a separate chunk after the page is usable, so three.js does not block the form or calculator.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

let stageEl, S, LOW, RM, thump;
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

export function start(opts) {
  ({ stageEl, S, LOW, RM, thump } = opts);
  initStamp();
}
