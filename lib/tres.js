/* Serena Hollywood — modelo 3D (three.js).
   Dos escenas: el edificio completo (se gira, se toca un piso) y la planta de cada piso con los muros levantados.
   Las medidas salen de los planos generales: 25 px del plano a 1800 px de ancho = 1 metro. */
import * as THREE from "./three.module.min.js";
import { OrbitControls } from "./OrbitControls.js";

const ESC = 1 / 25, W = RECORTE.w * ESC, D = RECORTE.h * ESC;
const P = (pts) => pts.map(([x, y]) => new THREE.Vector2((x - RECORTE.x0) * ESC, (y - RECORTE.y0) * ESC));

/* ---------- contornos de cada nivel (px sobre el plano general) ---------- */
const TIPO = P([[505,375],[930,375],[930,465],[1110,465],[1110,375],[1150,375],[1150,130],[1330,130],[1330,160],[1420,160],[1420,410],[1270,410],[1270,540],[1420,540],[1420,800],[505,800]]);
const LOSA_TIPO = P([[470,375],[930,375],[930,465],[1110,465],[1110,375],[1150,375],[1150,85],[1240,85],[1240,130],[1330,130],[1330,160],[1420,160],[1420,410],[1270,410],[1270,540],[1420,540],[1420,800],[1370,800],[1370,835],[660,835],[610,800],[505,800],[470,640]]);
const P8 = P([[555,375],[920,375],[920,465],[1100,465],[1100,375],[1145,375],[1145,130],[1330,130],[1330,160],[1410,160],[1410,400],[1265,400],[1265,540],[1410,540],[1410,745],[555,745]]);
const LOSA_9 = P([[450,375],[920,375],[920,465],[1100,465],[1100,375],[1145,375],[1145,130],[1330,130],[1330,160],[1410,160],[1410,400],[1265,400],[1265,540],[1410,540],[1410,800],[450,800]]);
const P9 = P([[510,415],[865,415],[865,530],[1065,530],[1065,410],[1115,410],[1115,260],[1410,260],[1410,450],[1250,450],[1250,600],[1410,600],[1410,770],[510,770]]);
const PB = P([[755,465],[1220,465],[1220,80],[1410,80],[1410,770],[835,770],[835,630],[755,630]]);
const NIVELES = [
  { id: "pb", cuerpo: PB, h: 3.6, local: true },
  { id: "1", cuerpo: PB, losa: PB, h: 3.0, local: true },
  ...["2", "3", "4", "5", "6", "7"].map((id) => ({ id, cuerpo: TIPO, losa: LOSA_TIPO, h: 3.0 })),
  { id: "8", cuerpo: P8, losa: LOSA_TIPO, h: 3.0 },
  { id: "9", cuerpo: P9, losa: LOSA_9, h: 3.0 },
  { id: "azotea", losa: P9, h: 1.3, azotea: true },
];

/* ---------- utilidades ---------- */
function crearRenderer(cont) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  cont.append(r.domElement);
  return r;
}
function losa(pts, esp, mat) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: esp, bevelEnabled: false });
  g.rotateX(Math.PI / 2); g.translate(0, esp, 0);       // queda horizontal, de y=0 a y=esp
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
function paredes(pts, y0, y1, mat, mosaico = 4.5) {
  const pos = [], uv = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], L = a.distanceTo(b), u0 = Math.floor(Math.random() * 4), u1 = u0 + L / mosaico;
    pos.push(a.x, y0, a.y, b.x, y0, b.y, b.x, y1, b.y, a.x, y0, a.y, b.x, y1, b.y, a.x, y1, a.y);
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
function texturaFachada() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256;
  const x = c.getContext("2d");
  const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#aebfc6"); gr.addColorStop(1, "#8fa3ab");
  x.fillStyle = gr; x.fillRect(0, 0, 512, 256);
  x.fillStyle = "rgba(255,226,180,.5)"; x.fillRect(250, 30, 120, 226);           // ambiente iluminado
  x.fillStyle = "rgba(245,235,220,.5)"; x.fillRect(395, 30, 46, 226);              // cortina
  x.fillStyle = "#6d6a66"; [246, 372, 444, 508].forEach((px) => x.fillRect(px, 0, 4, 256)); x.fillRect(236, 22, 276, 6);
  x.fillStyle = "#e3c9a4"; x.fillRect(0, 0, 236, 256);                             // paño de madera
  for (let i = 0; i < 236; i += 9) { x.fillStyle = i % 18 ? "#d6b98f" : "#c7a678"; x.fillRect(i, 0, 3, 256); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function cartel(txt, ancho, alto) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 128;
  const x = c.getContext("2d"); x.fillStyle = "rgba(90,74,58,.8)"; x.font = "italic 92px 'Cormorant Garamond', Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(txt, 512, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; return m;
}
function bucle(estado, cuadro) {
  const paso = () => { if (!estado.activo) return; cuadro(); requestAnimationFrame(paso); };
  return (si) => { const antes = estado.activo; estado.activo = si; if (si && !antes) requestAnimationFrame(paso); };
}

/* ================= EDIFICIO ================= */
function Edificio(cont) {
  const renderer = crearRenderer(cont), scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 600);
  const centro = new THREE.Vector3(24, 14, 17);
  camera.position.set(-48, 34, 78);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(centro); controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 45; controls.maxDistance = 170; controls.minPolarAngle = 0.25; controls.maxPolarAngle = 1.52;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.7;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9ccb8, 1.25));
  const sol = new THREE.DirectionalLight(0xfff0d8, 2.3); sol.position.set(-45, 70, 60); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004;
  Object.assign(sol.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 260 });
  sol.target.position.copy(centro); scene.add(sol, sol.target);

  const mat = {
    fachada: new THREE.MeshStandardMaterial({ map: texturaFachada(), roughness: 0.8, side: THREE.DoubleSide }),
    losa: new THREE.MeshStandardMaterial({ color: 0xfbf8f3, roughness: 0.9 }),
    local: new THREE.MeshStandardMaterial({ color: 0xc9d3d6, emissive: 0xffd9a0, emissiveIntensity: 0.12, roughness: 0.35, side: THREE.DoubleSide }),
    vidrio: new THREE.MeshStandardMaterial({ color: 0xcfe3ea, transparent: true, opacity: 0.22, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }),
    madera: new THREE.MeshStandardMaterial({ color: 0xd9bd95, roughness: 0.85 }),
    agua: new THREE.MeshStandardMaterial({ color: 0x74c2d6, emissive: 0x2a7f96, emissiveIntensity: 0.35, roughness: 0.2 }),
    verde: new THREE.MeshStandardMaterial({ color: 0xb7c7a0, roughness: 1, flatShading: true }),
    vecino: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
  };

  // terreno, calles y entorno
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: 1 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.03; suelo.receiveShadow = true; scene.add(suelo);
  const asfalto = new THREE.MeshStandardMaterial({ color: 0xcfcac2, roughness: 1 });
  const calle = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), asfalto); m.rotation.x = -Math.PI / 2; m.position.set(x, -0.01, z); m.receiveShadow = true; scene.add(m); };
  calle(500, 10, 24, 39.5); calle(9.5, 500, -7.2, 17);
  const cA = cartel("Arévalo", 30, 3.75); cA.position.set(24, 0.02, 39.5); scene.add(cA);
  const cG = cartel("Guatemala", 30, 3.75); cG.position.set(-7.2, 0.02, 15); cG.rotation.z = -Math.PI / 2; scene.add(cG);
  const caja = (x0, x1, z0, z1, alto, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, alto, z1 - z0), m); b.position.set((x0 + x1) / 2, alto / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; return b; };
  scene.add(caja(3.4, 29, -16, 12.1, 17, mat.vecino), caja(29.3, 40, -16, 0.3, 11, mat.vecino), caja(40.2, 62, 1, 33, 23, mat.vecino), caja(40.2, 62, -16, 0.5, 9, mat.vecino));
  const arbol = (x, z, s = 1) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.4, 6), mat.madera); t.position.set(x, 1.7, z); t.castShadow = true;
    const copa = new THREE.Mesh(new THREE.IcosahedronGeometry(2 * s, 1), mat.verde); copa.position.set(x, 4.6, z); copa.scale.y = 1.15; copa.castShadow = true; scene.add(t, copa);
  };
  [6, 14, 22, 30, 37].forEach((x, i) => arbol(x, 32.9, 0.9 + (i % 2) * 0.2)); [5, 13, 21].forEach((z, i) => arbol(-0.4, z, 1 + (i % 2) * 0.15));

  // niveles
  const grupos = [], sensibles = []; let y = 0;
  NIVELES.forEach((n, i) => {
    const g = new THREE.Group(); g.position.y = y; g.userData = { base: y, i, id: n.id };
    if (n.losa) { g.add(losa(n.losa, 0.32, mat.losa)); if (!n.local) g.add(paredes(n.losa, 0.32, 1.35, mat.vidrio)); }
    if (n.cuerpo) g.add(paredes(n.cuerpo, n.losa ? 0.32 : 0, n.h, n.local ? mat.local : mat.fachada));
    if (n.azotea) {
      g.add(caja(14.6, 27.2, 15.5, 19, 2.9, mat.madera).translateY(0.32));
      const pileta = caja(8.4, 12.3, 13.2, 23, 0.16, mat.agua); pileta.position.y = 0.4; g.add(pileta);
      const deck = caja(12.3, 20, 19, 23, 0.1, mat.madera); deck.position.y = 0.37; g.add(deck);
      [[22, 24, 2.2], [36, 10, 1.6], [30, 26, 1.4]].forEach(([x, z, s]) => { const v = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), mat.verde); v.position.set(x, 0.9, z); v.scale.y = 0.6; g.add(v); });
    }
    // volumen que se ilumina y recibe el toque
    const hg = new THREE.ExtrudeGeometry(new THREE.Shape(n.cuerpo || n.losa), { depth: n.h, bevelEnabled: false });
    hg.rotateX(Math.PI / 2); hg.translate(0, n.h, 0);
    const toque = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: 0xfff0cf, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    toque.userData.id = n.id; g.add(toque); sensibles.push(toque);
    scene.add(g); grupos.push(g); y += n.h;
  });

  // interacción
  let separado = false, resaltado = null;
  const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2(), tip = document.querySelector("#edTip");
  const pisoEn = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(puntero, camera);
    const hit = rayo.intersectObjects(sensibles, false)[0];
    return hit ? hit.object.userData.id : null;
  };
  const resaltar = (id) => { resaltado = id; sensibles.forEach((s) => { s.material.opacity = s.userData.id === id ? 0.5 : 0; }); };
  let abajo = null;
  const el = renderer.domElement;
  el.addEventListener("pointerdown", (e) => { abajo = [e.clientX, e.clientY]; controls.autoRotate = false; });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons) { tip.classList.remove("ver"); return; }
    const id = pisoEn(e); el.style.cursor = id ? "pointer" : "grab";
    if (id !== resaltado) window.marcarPiso(id || "");
    if (id) { const p = PISOS.find((q) => q.id === id), n = UNIDADES.filter((u) => u.piso === id).length; tip.innerHTML = `<b>${p.nombre}</b>${n ? `<br>${n} unidades` : ""}`; tip.style.left = e.clientX + 14 + "px"; tip.style.top = e.clientY + 14 + "px"; }
    tip.classList.toggle("ver", !!id);
  });
  el.addEventListener("pointerleave", () => tip.classList.remove("ver"));
  el.addEventListener("pointerup", (e) => {
    if (!abajo || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 7) return;
    const id = pisoEn(e); if (id) { tip.classList.remove("ver"); window.verPiso(id); }
  });

  const estado = { activo: false };
  const ajustar = () => { const w = cont.clientWidth, h = cont.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 64 : 32; camera.updateProjectionMatrix(); };
  new ResizeObserver(ajustar).observe(cont);
  const activar = bucle(estado, () => {
    grupos.forEach((g) => { const dest = g.userData.base + (separado ? g.userData.i * 2.4 : 0); g.position.y += (dest - g.position.y) * 0.12; });
    controls.target.y += ((separado ? 26 : 14) - controls.target.y) * 0.08;
    controls.update(); renderer.render(scene, camera);
  });
  return { activar: (si) => { if (si) ajustar(); activar(si); }, resaltar, separar: (si) => { separado = si; } };
}

/* ================= PLANTA ================= */
function Planta(cont) {
  const renderer = crearRenderer(cont), scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
  const centro = new THREE.Vector3(W / 2 - 0.4, 0, D / 2 - 0.3);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(centro); controls.enableDamping = true; controls.maxPolarAngle = 1.25; controls.minDistance = 10; controls.screenSpacePanning = false;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cbb6, 1.2));
  const sol = new THREE.DirectionalLight(0xfff3e0, 2.1); sol.position.set(W / 2 - 22, 38, D / 2 + 20); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0006; sol.shadow.radius = 5;
  Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 1, far: 120 });
  sol.target.position.copy(centro); scene.add(sol, sol.target);

  const matPiso = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matPiso);
  piso.rotation.x = -Math.PI / 2; piso.position.set(W / 2, 0, D / 2); piso.receiveShadow = true; scene.add(piso);
  const base = new THREE.Mesh(new THREE.BoxGeometry(W, 0.7, D), new THREE.MeshStandardMaterial({ color: 0xeadfce, roughness: 1 }));
  base.position.set(W / 2, -0.36, D / 2); scene.add(base);
  const matMuro = new THREE.MeshStandardMaterial({ color: 0xfbf7f0, roughness: 0.9 });
  const matVidrio = new THREE.MeshStandardMaterial({ color: 0x9fc9d8, transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0.1, depthWrite: false });
  const matMueble = new THREE.MeshStandardMaterial({ color: 0xe9d6b8, roughness: 0.9 });
  let piezas = [], anim = 0, dist = 60;
  const cargador = new THREE.TextureLoader();

  function levantar(rects, alto, material, sombra = true) {
    const c = W / MUROS.gw, pos = [];
    const cara = (a, b, c2, d) => pos.push(...a, ...b, ...c2, ...a, ...c2, ...d);
    for (let i = 0; i < rects.length; i += 4) {
      const x0 = rects[i] * c, z0 = rects[i + 1] * c, x1 = x0 + rects[i + 2] * c, z1 = z0 + rects[i + 3] * c, h = alto;
      cara([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]);           // tapa
      cara([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1]);           // frente
      cara([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0]);           // fondo
      cara([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]);           // izquierda
      cara([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1]);           // derecha
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, material); m.castShadow = sombra; m.receiveShadow = sombra; return m;
  }
  function encuadrar() {
    const w = cont.clientWidth, h = cont.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    const t = Math.tan((camera.fov * Math.PI) / 360);
    dist = Math.max((D * 0.6) / t, (W * 0.6) / (t * camera.aspect)) * 1.12;
    controls.maxDistance = dist * 1.5;
  }
  function mostrar(plano) {
    piezas.forEach((m) => { scene.remove(m); m.geometry.dispose(); });
    const alto = plano === "azotea" ? 1.1 : 2.7;
    piezas = [levantar(MUROS.planos[plano] || [], alto, matMuro), levantar(MUROS.muebles[plano] || [], 0.5, matMueble), levantar(MUROS.vidrios[plano] || [], alto, matVidrio, false)];
    piezas[2].renderOrder = 2; scene.add(...piezas);
    cargador.load(`media/planta/${plano}.jpg`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); matPiso.map?.dispose(); matPiso.map = t; matPiso.needsUpdate = true; });
    encuadrar(); controls.target.copy(centro); anim = performance.now();
  }
  new ResizeObserver(() => { encuadrar(); }).observe(cont);

  const v = new THREE.Vector3(), estado = { activo: false };
  const activar = bucle(estado, () => {
    if (anim) {                                           // entrada: de vista cenital a vista inclinada
      const k = Math.min(1, (performance.now() - anim) / 1100), e = 1 - Math.pow(1 - k, 3), ang = 0.02 + e * 0.6;
      camera.position.set(centro.x - Math.sin(ang) * dist * 0.1 * e, Math.cos(ang) * dist, centro.z + Math.sin(ang) * dist);
      if (k >= 1) anim = 0;
    }
    controls.update(); renderer.render(scene, camera);
    const w = cont.clientWidth, h = cont.clientHeight;
    document.querySelectorAll("#plPuntos .punto").forEach((p) => {
      v.set(p.dataset.fx * W, 1.6, p.dataset.fy * D).project(camera);
      p.style.left = ((v.x + 1) / 2) * w + "px"; p.style.top = ((1 - v.y) / 2) * h + "px";
    });
  });
  renderer.domElement.addEventListener("pointerdown", () => { anim = 0; });
  return { activar: (si) => { if (si) encuadrar(); activar(si); }, mostrar };
}

try {
  const edificio = Edificio(document.querySelector("#ed3d")), planta = Planta(document.querySelector("#pl3d"));
  window.M3D = { edificio, planta };
  dispatchEvent(new Event("m3d-listo"));
} catch (err) { console.warn("Sin 3D, queda la vista de respaldo:", err); }
