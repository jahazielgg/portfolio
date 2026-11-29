/* Gemelo digital: maqueta del aula con dos cámaras y personas que se mueven.
   Es una ilustración de la idea de la tesis, no datos reales. */
import * as THREE from "./vendor/three.module.min.js";

const canvas = document.querySelector(".tw-3d");
if (canvas) {
  const reduce = document.documentElement.classList.contains("rm");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia("(pointer: coarse)").matches ? 1.25 : 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0c1117");
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);

  // Aula de 10 × 7 m y 3 m de alto
  const RW = 10, RD = 7, RH = 3;
  const lineMat = new THREE.LineBasicMaterial({ color: "#3b4a58" });
  const room = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(RW, RH, RD)), lineMat);
  room.position.y = RH / 2;
  scene.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), new THREE.MeshBasicMaterial({ color: "#121a22" }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const grid = new THREE.GridHelper(RW, 20, "#1c2833", "#1c2833");
  grid.scale.z = RD / RW;
  grid.position.y = 0.002;
  scene.add(grid);

  // Carpetas en filas
  const deskGeo = new THREE.BoxGeometry(1.1, 0.75, 0.55);
  const deskMat = new THREE.MeshBasicMaterial({ color: "#1f2b36" });
  const deskEdge = new THREE.LineBasicMaterial({ color: "#2f3e4c" });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const x = -3.3 + c * 2.2, z = -1.2 + r * 1.6;
    const d = new THREE.Mesh(deskGeo, deskMat); d.position.set(x, 0.375, z); scene.add(d);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(deskGeo), deskEdge); e.position.copy(d.position); scene.add(e);
  }

  // Dos cámaras en esquinas opuestas, con su campo de visión
  const camMat = new THREE.LineBasicMaterial({ color: "#ff5b2e", transparent: true, opacity: .55 });
  function securityCam(pos, look) {
    const g = new THREE.Group();
    g.position.copy(pos); g.lookAt(look);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.4), new THREE.MeshBasicMaterial({ color: "#ff5b2e" }));
    g.add(body);
    const far = 6.5, hw = 3.2, hh = 2;
    const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => new THREE.Vector3(x, y, far));
    const geo = new THREE.BufferGeometry().setFromPoints([
      ...pts.flatMap((p) => [new THREE.Vector3(), p]),
      pts[0], pts[1], pts[1], pts[2], pts[2], pts[3], pts[3], pts[0],
    ]);
    g.add(new THREE.LineSegments(geo, camMat));
    scene.add(g);
  }
  securityCam(new THREE.Vector3(-RW / 2 + .2, RH - .2, -RD / 2 + .2), new THREE.Vector3(1.5, 0, 1));
  securityCam(new THREE.Vector3(RW / 2 - .2, RH - .2, RD / 2 - .2), new THREE.Vector3(-1.5, 0, -1));

  // Personas: cuerpo simple, recorrido suave por el aula y su estela
  const people = [];
  const bodyGeo = new THREE.CapsuleGeometry(0.19, 0.95, 6, 16);
  const headGeo = new THREE.SphereGeometry(0.15, 20, 14);
  scene.add(new THREE.AmbientLight("#ffffff", 1.4));
  const sun = new THREE.DirectionalLight("#ffffff", 2.2); sun.position.set(4, 8, 5); scene.add(sun);
  const TRAIL = 90;
  [[3.6, 2.4, .21, 0, "#ffffff"], [2.8, 1.6, .17, 1.7, "#ffffff"], [4.1, 2.8, .13, 3.1, "#ff5b2e"],
   [1.8, 2.2, .24, 4.4, "#ffffff"], [3.2, 1.2, .19, 5.6, "#ffffff"]].forEach(([ax, az, sp, ph, color]) => {
    const mat = new THREE.MeshLambertMaterial({ color: color === "#ffffff" ? "#d9dee3" : color });
    const g = new THREE.Group();
    const b = new THREE.Mesh(bodyGeo, mat); b.position.y = .67; g.add(b);
    const h = new THREE.Mesh(headGeo, mat); h.position.y = 1.5; g.add(h);
    scene.add(g);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: color === "#ffffff" ? .28 : .9 }));
    scene.add(trail);
    people.push({ g, trail, ax, az, sp, ph });
  });
  const posAt = (p, t) => [p.ax * Math.sin(t * p.sp + p.ph), p.az * Math.sin(t * p.sp * 1.7 + p.ph * .6)];
  function placePeople(t) {
    for (const p of people) {
      const [x, z] = posAt(p, t);
      p.g.position.set(x, 0, z);
      const arr = p.trail.geometry.attributes.position.array;
      for (let i = 0; i < TRAIL; i++) {
        const [tx, tz] = posAt(p, t - i * .06);
        arr[i * 3] = tx; arr[i * 3 + 1] = .02; arr[i * 3 + 2] = tz;
      }
      p.trail.geometry.attributes.position.needsUpdate = true;
    }
  }

  // Órbita: arrastrar gira; si nadie toca, gira despacio
  let yaw = -.6, pitch = .55, dragging = false, lastX = 0, lastY = 0;
  canvas.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    yaw -= (e.clientX - lastX) * .006;
    pitch = Math.min(1.25, Math.max(.2, pitch + (e.clientY - lastY) * .004));
    lastX = e.clientX; lastY = e.clientY;
    if (reduce) frame(0);
  });
  addEventListener("pointerup", () => { dragging = false; });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);

  const clock = new THREE.Clock();
  let t = 12;
  function frame(dt) {
    t += dt;
    if (!dragging && !reduce) yaw += dt * .05;
    const r = innerWidth < 880 ? 17 : 13.5;
    camera.position.set(Math.sin(yaw) * r * Math.cos(pitch), r * Math.sin(pitch), Math.cos(yaw) * r * Math.cos(pitch));
    camera.lookAt(innerWidth < 880 ? 0 : -1.6, .6, 0);
    placePeople(t);
    renderer.render(scene, camera);
  }

  let visible = false, raf = 0;
  const loop = () => { frame(Math.min(clock.getDelta(), .05)); raf = visible ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !reduce && !raf) { clock.getDelta(); raf = requestAnimationFrame(loop); }
  }).observe(canvas);
  resize();
  frame(0);
}
