/* Piezas compartidas para los dispositivos 3D (iPad, iPhone, Mac) */
import * as THREE from "./vendor/three.module.min.js";
export { THREE };

export function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// Geometría plana con UV de 0 a 1, para poder poner una textura en una forma redondeada
export function flatShape(shape, w, h) {
  const g = new THREE.ShapeGeometry(shape, 24), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  return g;
}


// Entorno de reflejos mínimo (franjas de luz) para que el metal brille en los bordes
export function makeEnv(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#8a8680");
  for (const [x, y, z, w, h, c] of [[0, 4, 2, 8, 1.2, "#ffffff"], [-5, 0, 1, 1.2, 6, "#e9e4da"], [5, 1, -1, 1, 5, "#cfd6dc"]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); envScene.add(m);
  }
  return new THREE.PMREMGenerator(renderer).fromScene(envScene, 0.04).texture;
}

export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, matchMedia("(pointer: coarse)").matches ? 1.25 : 2));
  r.setClearColor(0x000000, 0);
  r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}

export function screenTexture(renderer, url, sw, sh, offsetX = 0, onLoad) {
  const t = new THREE.TextureLoader().load(url, (tx) => {
    const ia = tx.image.width / tx.image.height, sa = sw / sh;
    if (ia > sa) { tx.repeat.set(sa / ia, 1); tx.offset.set(offsetX, 0); }
    else { tx.repeat.set(1, ia / sa); tx.offset.set(0, 1 - ia / sa); }
    onLoad && onLoad(tx);
    dispatchEvent(new Event("tex3d")); // para los modos estáticos: vuelve a dibujar cuando llega la imagen
  });
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
