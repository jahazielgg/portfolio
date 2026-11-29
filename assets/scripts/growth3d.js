/* Growth: un iPhone y una Mac en 3D con las capturas reales de la app.
   Modelos procedurales (sin archivos 3D). GSAP/ScrollTrigger mueve el progreso de la escena
   (los mismos 10 pasos de la línea de tiempo de site.js) y aquí solo se lee ese progreso. */
import { THREE, roundedRect, flatShape, makeEnv, makeRenderer, screenTexture } from "./lib3d.js?v=pinned-mobile";

const reduce = document.documentElement.classList.contains("rm");
const touch = matchMedia("(pointer: coarse)").matches;
const small = matchMedia("(max-width: 879px)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
const lerp = (a, b, k) => a + (b - a) * k;

function stage(canvas) {
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  scene.environment = makeEnv(renderer);
  scene.add(new THREE.AmbientLight(0xffffff, .5));
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-3, 4, 5); scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  return { renderer, scene, camera };
}

/* ── iPhone ─────────────────────────────────────────────── */
function iphone(canvas, box) {
  const { renderer, scene, camera } = stage(canvas);
  const H = 2.06, W = H * 786 / 1704, D = 0.11, R = 0.17;
  const phone = new THREE.Group();
  const titanium = new THREE.MeshStandardMaterial({ color: "#6a665f", metalness: .9, roughness: .34 });
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(W, H, R), { depth: D, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 5, curveSegments: 28 }), titanium);
  body.position.z = -D / 2; phone.add(body);
  const glass = new THREE.Mesh(flatShape(roundedRect(W - .05, H - .05, R - .02), W, H), new THREE.MeshStandardMaterial({ color: "#050506", metalness: .2, roughness: .15 }));
  glass.position.z = D / 2 + .014; phone.add(glass);
  const SW = W - .07, SH = H - .07;
  const tex = screenTexture(renderer, "assets/img/growth-mobile.webp", SW, SH, 0, () => box.classList.add("ready"));
  const screen = new THREE.Mesh(flatShape(roundedRect(SW, SH, R - .035), SW, SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.z = D / 2 + .0155; phone.add(screen);
  const island = new THREE.Mesh(flatShape(roundedRect(.27, .075, .037), .27, .075), new THREE.MeshBasicMaterial({ color: "#020203" }));
  island.position.set(0, H / 2 - .105, D / 2 + .017); phone.add(island);
  for (const [y, h] of [[.55, .2], [.25, .13], [.07, .13]]) { // botones laterales
    const b = new THREE.Mesh(new THREE.BoxGeometry(.016, h, .03), titanium); b.position.set(-W / 2 - .006, y, 0); phone.add(b);
  }
  const power = new THREE.Mesh(new THREE.BoxGeometry(.016, .3, .03), titanium); power.position.set(W / 2 + .006, .3, 0); phone.add(power);
  scene.add(phone);

  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // el lienzo es 12 % más alto que la caja: el teléfono llena exactamente la caja
    camera.position.set(0, 0, (H * 1.12) / (2 * Math.tan(THREE.MathUtils.degToRad(15))));
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(size).observe(canvas); size();
  return { set: (s) => { phone.rotation.set(s.rx, s.ry, 0); phone.position.y = s.y || 0; }, draw: () => renderer.render(scene, camera) };
}

/* ── MacBook ────────────────────────────────────────────── */
function keyboardTexture() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 420;
  const g = c.getContext("2d"); g.fillStyle = "#0c0c0e"; g.fillRect(0, 0, 1024, 420);
  g.fillStyle = "#1b1b1f";
  const rows = [14, 14, 14, 13, 11];
  rows.forEach((n, r) => {
    const kw = (1024 - 40) / n - 8;
    for (let i = 0; i < n; i++) { g.beginPath(); g.roundRect(20 + i * (kw + 8), 18 + r * 64, kw, 54, 8); g.fill(); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function macbook(canvas, box) {
  const { renderer, scene, camera } = stage(canvas);
  const LW = 3.04, LH = 2.0, LD = .045, BW = 3.06, BD = 1.95, BT = .075;
  const mac = new THREE.Group();
  const aluminum = new THREE.MeshStandardMaterial({ color: "#a9aab0", metalness: .92, roughness: .3 });
  const base = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(BW, BD, .1), { depth: BT, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 4, curveSegments: 24 }), aluminum);
  base.rotation.x = -Math.PI / 2; base.position.y = -BT; mac.add(base);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(BW - .34, (BW - .34) * 420 / 1024), new THREE.MeshBasicMaterial({ map: keyboardTexture() }));
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, .0115, -.38); mac.add(deck);
  const pad = new THREE.Mesh(flatShape(roundedRect(1.05, .66, .05), 1.05, .66), new THREE.MeshStandardMaterial({ color: "#8f9096", metalness: .8, roughness: .4 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, .0115, .62); mac.add(pad);

  const hinge = new THREE.Group(); hinge.position.set(0, 0, -BD / 2 + .05); mac.add(hinge);
  const lid = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(LW, LH, .08), { depth: LD, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 4, curveSegments: 24 }), aluminum);
  lid.position.set(0, LH / 2, -LD); hinge.add(lid);
  const SW = LW - .16, SH = SW / 1.6;
  const glass = new THREE.Mesh(flatShape(roundedRect(LW - .03, LH - .03, .065), LW, LH), new THREE.MeshStandardMaterial({ color: "#050506", metalness: .2, roughness: .15 }));
  glass.position.set(0, LH / 2, .0115); hinge.add(glass);
  const tex = screenTexture(renderer, "assets/img/growth-desktop.webp", SW, SH, 0, () => box.classList.add("ready"));
  const screen = new THREE.Mesh(flatShape(roundedRect(SW, SH, .02), SW, SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(0, LH / 2 - .02, .0125); hinge.add(screen);
  const notch = new THREE.Mesh(flatShape(roundedRect(.3, .05, .02), .3, .05), new THREE.MeshBasicMaterial({ color: "#020203" }));
  notch.position.set(0, LH / 2 - .02 + SH / 2 - .02, .0135); hinge.add(notch);
  mac.position.y = -.9;
  scene.add(mac);

  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = 16; // lente cerrada: la base no se ensancha tanto
    const z = (BW / .84) / (2 * Math.tan(THREE.MathUtils.degToRad(8)) * camera.aspect);
    camera.position.set(0, .55, z); camera.lookAt(0, .14, 0);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(size).observe(canvas); size();
  return {
    set: (s) => { hinge.rotation.x = s.lid; mac.rotation.set(s.rx, s.ry, 0); },
    draw: () => renderer.render(scene, camera),
  };
}

/* ── Montaje ────────────────────────────────────────────── */
const section = document.querySelector(".gr");
const phoneBox = document.querySelector(".phone"), phoneCv = phoneBox && phoneBox.querySelector(".ph-3d");
const macBox = document.querySelector(".mac"), macCv = macBox && macBox.querySelector(".mac-3d");

try {
  if (section && phoneCv && macCv) {
    const ph = iphone(phoneCv, phoneBox), mc = macbook(macCv, macBox);
    const OPEN = -0.2, CLOSED = Math.PI / 2;
    const phone = { rx: 0, ry: 0 }, mac = { lid: OPEN, rx: .22, ry: -.12 }, goal = { t: 0, px: 0, py: 0 };
    const cur = { t: 0, px: 0, py: 0 };

    const pose = () => {
      const t = cur.t;
      const enter = 1 - ease(t / 1.2);                        // el iPhone entra inclinado y se acomoda
      const drift = small ? 0 : ease((t - 3) / 7);            // y luego sigue girando despacio mientras haces scroll
      phone.ry = -.4 * enter - .22 * drift + cur.px * .06;
      phone.rx = .22 * enter + cur.py * .04;
      // Escritorio: la tapa de la Mac se abre al entrar y ya no desaparece. Móvil: aparece al final.
      const open = small ? ease((t - 7.0) / 1.5) : ease(t / 1.4);
      mac.lid = lerp(CLOSED, OPEN, open);
      mac.ry = -.12 + (1 - open) * .35 + drift * .1 + cur.px * .08;
      mac.rx = .22 - cur.py * .04;
      macCv.style.opacity = small ? clamp((t - 6.9) / .35) : clamp(t / .3);
      ph.set(phone); mc.set(mac);
    };
    const draw = () => {
      pose();
      if (!small || cur.t < 7.4 || reduce) ph.draw();
      if (!small || cur.t >= 6.9 || reduce) mc.draw();
    };

    if (reduce || !window.gsap || !window.ScrollTrigger) {
      cur.t = 10; draw();
      addEventListener("tex3d", draw);
    } else {
      let live = false;
      ScrollTrigger.create({
        trigger: section, start: "top top", end: () => "+=" + (section.offsetHeight - 2 * section.querySelector(".pin").clientHeight),
        onUpdate: (self) => { goal.t = self.progress * 10; },
      });
      // también dibuja un poco antes de entrar, para que no aparezca de golpe
      ScrollTrigger.create({ trigger: section, start: "top bottom", end: "bottom top", onToggle: (self) => { live = self.isActive; } });
      if (!touch) addEventListener("pointermove", (e) => { goal.px = e.clientX / innerWidth - .5; goal.py = e.clientY / innerHeight - .5; }, { passive: true });
      let lastTime = -1;
      addEventListener("tex3d", () => { lastTime = -1; });
      gsap.ticker.add(() => {
        if (!live) return;
        cur.t = touch ? goal.t : lerp(cur.t, goal.t, .14); cur.px = lerp(cur.px, goal.px, .06); cur.py = lerp(cur.py, goal.py, .06);
        if (touch && lastTime === cur.t) return;
        lastTime = cur.t;
        draw();
      });
      draw();
    }
  }
} catch (err) {
  console.warn("Dispositivos 3D de Growth no disponibles, se quedan las capturas planas", err);
  document.querySelectorAll(".phone,.mac").forEach((e) => e.classList.add("no3d"));
}
