/* Smart Finance: un iPad en 3D con la plantilla real en la pantalla.
   El modelo es procedural (no hay archivo 3D): cuerpo extruido, bisel, cámara frontal.
   GSAP lo gira con el scroll; el puntero lo inclina un poco. */
import { THREE, roundedRect, flatShape, makeEnv, makeRenderer, screenTexture } from "./lib3d.js?v=pinned-mobile";

const wrap = document.querySelector(".sf-shot");
const canvas = wrap && wrap.querySelector(".sf-3d");
const reduce = document.documentElement.classList.contains("rm");

if (canvas) try {
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 4.7);

  scene.environment = makeEnv(renderer);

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
  const tex = screenTexture(renderer, "assets/img/smart-finance.webp", SW, SH, .0425, () => wrap.classList.add("ready"));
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
    addEventListener("tex3d", () => draw());
  } else {
    gsap.registerPlugin(ScrollTrigger);
    gsap.to(state, { ...rest, ease: "none", scrollTrigger: { trigger: ".sf", start: "top 85%", end: "top 5%", scrub: .8 } });
    if (matchMedia("(pointer: fine)").matches) addEventListener("pointermove", (e) => {
      gsap.to(state, { px: e.clientX / innerWidth - .5, py: e.clientY / innerHeight - .5, duration: 1.2, ease: "power3.out" });
    }, { passive: true });
    let visible = false; // no dibujar si el iPad no está en pantalla
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(wrap);
    gsap.ticker.add(() => { if (visible) draw(performance.now()); });
  }
} catch (err) {
  console.warn("iPad 3D no disponible, se queda la captura plana", err);
}
