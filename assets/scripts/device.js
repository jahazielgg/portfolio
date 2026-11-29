/* Smart Finance: un iPad en 3D con la plantilla real en la pantalla.
   El modelo es procedural (no hay archivo 3D): cuerpo extruido, bisel, cámara frontal.
   GSAP lo gira con el scroll; el puntero lo inclina un poco. */
import * as THREE from "./vendor/three.module.min.js";

const wrap = document.querySelector(".sf-shot");
const canvas = wrap && wrap.querySelector(".sf-3d");
const reduce = document.documentElement.classList.contains("rm");

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// Geometría plana con UV de 0 a 1, para poder poner una textura en una forma redondeada
function flatShape(shape, w, h) {
  const g = new THREE.ShapeGeometry(shape, 24), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  return g;
}

if (canvas) try {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 4.7);

  // Reflejos: un entorno mínimo (franjas de luz) para que el aluminio brille en los bordes
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#8a8680");
  for (const [x, y, z, w, h, c] of [[0, 4, 2, 8, 1.2, "#ffffff"], [-5, 0, 1, 1.2, 6, "#e9e4da"], [5, 1, -1, 1, 5, "#cfd6dc"]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); envScene.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;

  scene.add(new THREE.AmbientLight(0xffffff, .5));
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-3, 4, 5); scene.add(key);

  // iPad Pro 11" apaisado: 248 × 179 × 5,3 mm
  const W = 2.48, H = 1.79, D = 0.053, R = 0.1;
  const ipad = new THREE.Group();
  const aluminum = new THREE.MeshStandardMaterial({ color: "#8f9096", metalness: .9, roughness: .32 });
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roundedRect(W, H, R), { depth: D, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 4, curveSegments: 24 }),
    aluminum);
  body.position.z = -D / 2;
  ipad.add(body);

  const glass = new THREE.Mesh(flatShape(roundedRect(W - .05, H - .05, R - .02), W, H),
    new THREE.MeshStandardMaterial({ color: "#050506", metalness: .2, roughness: .15 }));
  glass.position.z = D / 2 + .008; ipad.add(glass);

  // Pantalla: la plantilla de Smart Finance, recortada para llenar el panel
  const SW = W - .2, SH = H - .2;
  const tex = new THREE.TextureLoader().load("assets/img/smart-finance.webp", (t) => { fit(t); wrap.classList.add("ready"); });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  function fit(t) {
    const ia = t.image.width / t.image.height, sa = SW / SH;
    // Recorte a medida: el título "SMART FINANCE" entra completo y se pierde solo margen
    if (ia > sa) { const w = sa / ia; t.repeat.set(w, 1); t.offset.set(.0425, 0); }
    else { t.repeat.set(1, ia / sa); t.offset.set(0, 1 - ia / sa); }
  }
  const screen = new THREE.Mesh(flatShape(roundedRect(SW, SH, .035), SW, SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.z = D / 2 + .0095; ipad.add(screen);

  // Cámara frontal, en el borde corto izquierdo
  const lens = new THREE.Mesh(new THREE.CircleGeometry(.014, 24), new THREE.MeshBasicMaterial({ color: "#16161c" }));
  lens.position.set(-W / 2 + .052, 0, D / 2 + .0099); ipad.add(lens);

  scene.add(ipad);

  const state = { ry: -0.9, rx: 0.55, z: -1.2, y: -0.25, px: 0, py: 0 };
  const rest = { ry: -0.16, rx: 0.1, z: 0, y: 0 };
  const draw = (t = 0) => {
    const float = reduce ? 0 : Math.sin(t / 1400) * .03;
    ipad.rotation.set(state.rx + state.py * .08 + float * .5, state.ry + state.px * .14, 0);
    ipad.position.set(0, state.y + float, state.z);
    renderer.render(scene, camera);
  };

  const size = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 1.5 ? 5.8 : 4.7;
    camera.updateProjectionMatrix(); draw();
  };
  new ResizeObserver(size).observe(wrap); size();

  if (reduce || !window.gsap) {
    Object.assign(state, rest); draw();
  } else {
    gsap.registerPlugin(ScrollTrigger);
    gsap.to(state, { ...rest, ease: "none", scrollTrigger: { trigger: ".sf", start: "top 85%", end: "top 5%", scrub: .8 } });
    addEventListener("pointermove", (e) => {
      gsap.to(state, { px: e.clientX / innerWidth - .5, py: e.clientY / innerHeight - .5, duration: 1.2, ease: "power3.out" });
    }, { passive: true });
    gsap.ticker.add(() => draw(performance.now()));
  }
} catch (err) {
  console.warn("iPad 3D no disponible, se queda la captura plana", err);
}
