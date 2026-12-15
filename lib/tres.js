/* Serena Hollywood — maqueta 3D (three.js).
   Dos escenas: el edificio completo (se gira, se toca un piso) y la planta de cada piso con muros, vidrios y muebles.
   Las medidas salen de los planos generales: 25 px del plano a 1800 px de ancho = 1 metro. */
import * as THREE from "./three.module.min.js";
import { OrbitControls } from "./OrbitControls.js";
import { RoomEnvironment } from "./RoomEnvironment.js";

const ESC = 1 / 25, W = RECORTE.w * ESC, D = RECORTE.h * ESC;
const P = (pts) => pts.map(([x, y]) => new THREE.Vector2((x - RECORTE.x0) * ESC, (y - RECORTE.y0) * ESC));

/* ---------- contornos de cada nivel (px sobre el plano general) ---------- */
const TIPO = P([[505,375],[930,375],[930,465],[1110,465],[1110,375],[1150,375],[1150,130],[1330,130],[1330,160],[1420,160],[1420,410],[1270,410],[1270,540],[1420,540],[1420,800],[505,800]]);
const LOSA_TIPO = P([[470,375],[930,375],[930,465],[1110,465],[1110,375],[1150,375],[1150,85],[1240,85],[1240,130],[1330,130],[1330,160],[1420,160],[1420,410],[1270,410],[1270,540],[1420,540],[1420,800],[1370,800],[1370,835],[660,835],[610,800],[505,800],[470,640]]);
const P8 = P([[555,375],[920,375],[920,465],[1100,465],[1100,375],[1145,375],[1145,130],[1330,130],[1330,160],[1410,160],[1410,400],[1265,400],[1265,540],[1410,540],[1410,745],[555,745]]);
const LOSA_9 = P([[450,375],[920,375],[920,465],[1100,465],[1100,375],[1145,375],[1145,130],[1330,130],[1330,160],[1410,160],[1410,400],[1265,400],[1265,540],[1410,540],[1410,800],[450,800]]);
const P9 = P([[510,415],[865,415],[865,530],[1065,530],[1065,410],[1115,410],[1115,260],[1410,260],[1410,450],[1250,450],[1250,600],[1410,600],[1410,770],[510,770]]);
const PB = P([[535,405],[925,405],[925,480],[1150,480],[1150,150],[1395,150],[1395,775],[535,775]]);   // basamento vidriado, retirado de la línea de fachada como en los renders
const NIVELES = [
  { id: "pb", cuerpo: PB, h: 3.6, local: true },
  { id: "1", cuerpo: PB, losa: PB, h: 3.0, local: true },
  ...["2", "3", "4", "5", "6", "7"].map((id) => ({ id, cuerpo: TIPO, losa: LOSA_TIPO, h: 3.0 })),
  { id: "8", cuerpo: P8, losa: LOSA_TIPO, h: 3.0 },
  { id: "9", cuerpo: P9, losa: LOSA_9, h: 3.0 },
  { id: "azotea", losa: P9, h: 1.3, azotea: true },
];

/* ---------- utilidades ---------- */
const mix = (a, b, k) => a + (b - a) * k, suave = (k) => k * k * (3 - 2 * k);
function crearRenderer(cont) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.8;
  cont.append(r.domElement);
  return r;
}
function ambiente(renderer, scene, fuerza) {                 // reflejos suaves, como una maqueta en un estudio
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = fuerza; pm.dispose();
}
function losa(pts, esp, mat) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: esp, bevelEnabled: false });
  g.rotateX(Math.PI / 2); g.translate(0, esp, 0);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
function paredes(pts, y0, y1, mat, mosaico = 4.5, sombra = true) {
  const pos = [], uv = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], L = a.distanceTo(b), u0 = Math.random(), u1 = u0 + L / mosaico;
    pos.push(a.x, y0, a.y, b.x, y0, b.y, b.x, y1, b.y, a.x, y0, a.y, b.x, y1, b.y, a.x, y1, a.y);
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = sombra; m.receiveShadow = sombra; return m;
}
const horario = (pts) => pts.reduce((s, a, i) => { const b = pts[(i + 1) % pts.length]; return s + a.x * b.y - b.x * a.y; }, 0) > 0;
/* Recorre el contorno en módulos de fachada y avisa dónde va cada pieza */
function modulos(pts, largo, cada) {
  const signo = horario(pts) ? 1 : -1;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], L = a.distanceTo(b); if (L < 1.2) return;
    const n = Math.max(1, Math.round(L / largo)), dx = (b.x - a.x) / L, dz = (b.y - a.y) / L, nx = dz * signo, nz = -dx * signo;
    for (let k = 0; k < n; k++) cada({ x: a.x + dx * (L / n) * k, z: a.y + dz * (L / n) * k, dx, dz, nx, nz, ancho: L / n, giro: -Math.atan2(dz, dx) });
  });
}
function instancias(geo, mat, lista, sombra = true) {            // lista: [x, y, z, giro, sx, sy, sz]
  const m = new THREE.InstancedMesh(geo, mat, lista.length), o = new THREE.Object3D();
  lista.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[3] || 0, 0); o.scale.set(p[4] || 1, p[5] || 1, p[6] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = sombra; m.receiveShadow = true; return m;
}
function lienzo(w, h, pintar) { const c = document.createElement("canvas"); c.width = w; c.height = h; pintar(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
const texListones = () => lienzo(128, 64, (x) => { x.fillStyle = "#b08455"; x.fillRect(0, 0, 128, 64); for (let i = 0; i < 128; i += 16) { x.fillStyle = "#6f4d2e"; x.fillRect(i, 0, 5, 64); x.fillStyle = "#c79a68"; x.fillRect(i + 5, 0, 3, 64); } });
const texLuces = () => lienzo(256, 32, (x) => { x.fillStyle = "#000"; x.fillRect(0, 0, 256, 32); for (let i = 0; i < 8; i++) { const v = Math.random() < 0.3 ? 0.08 : 0.45 + Math.random() * 0.55; x.fillStyle = `rgb(${255 * v | 0},${196 * v | 0},${120 * v | 0})`; x.fillRect(i * 32 + 2, 0, 28, 32); } });
function cartel(txt, ancho, alto, color = "rgba(255,255,255,.9)", fuente = "italic 92px 'Cormorant Garamond', Georgia, serif") {
  const t = lienzo(1024, 128, (x) => { x.fillStyle = color; x.font = fuente; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, 512, 66); });
  return new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}
function bucle(estado, cuadro) {
  const paso = () => { if (!estado.activo) return; cuadro(); requestAnimationFrame(paso); };
  return (si) => { const antes = estado.activo; estado.activo = si; if (si && !antes) requestAnimationFrame(paso); };
}

/* ================= EDIFICIO ================= */
function Edificio(cont) {
  const renderer = crearRenderer(cont), scene = new THREE.Scene();
  ambiente(renderer, scene, 0.55);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 900);
  const centro = new THREE.Vector3(21, 13, 17);
  const VISTAS3D = { esquina: [-46, 34, 80], guatemala: [-64, 32, 30], arevalo: [20, 30, 94], arriba: [8, 135, 42] };
  camera.position.set(-150, 120, 210);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(centro); controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 40; controls.maxDistance = 260; controls.minPolarAngle = 0.12; controls.maxPolarAngle = 1.5;
  controls.autoRotateSpeed = 0.55;

  const hemi = new THREE.HemisphereLight(0xffffff, 0xd9ccb8, 1);
  const sol = new THREE.DirectionalLight(0xfff0d8, 2.9); sol.castShadow = true;
  sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03; sol.shadow.radius = 3;
  Object.assign(sol.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 1, far: 360 });
  sol.target.position.copy(centro); scene.add(hemi, sol, sol.target);

  const M = (o) => new THREE.MeshStandardMaterial(o);
  const mat = {
    blanco: M({ color: 0xe4ddd0, roughness: 0.92 }),
    piedra: M({ color: 0xd9d1c3, roughness: 0.95 }),
    hormigon: M({ color: 0xa9a39a, roughness: 1 }),
    sofito: M({ color: 0xb08455, roughness: 0.8 }),
    oscuro: M({ color: 0x2a2826, roughness: 0.6, metalness: 0.2 }),
    toldo: M({ color: 0xd8c4a0, roughness: 0.9 }),
    vidrio: M({ color: 0x262c30, roughness: 0.18, metalness: 0.35, emissive: 0xffffff, emissiveMap: texLuces(), emissiveIntensity: 0, side: THREE.DoubleSide }),
    baranda: M({ color: 0xcfe6ee, transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }),
    madera: M({ color: 0xffffff, map: texListones(), roughness: 0.85 }),
    balsa: M({ color: 0xc19a6b, roughness: 0.9 }),
    bronce: M({ color: 0x2f2b28, roughness: 0.5, metalness: 0.4 }),
    local: M({ color: 0x2b2e30, roughness: 0.15, metalness: 0.35, emissive: 0xffb872, emissiveIntensity: 0.14, side: THREE.DoubleSide }),
    agua: M({ color: 0x79c6d8, emissive: 0x3aa9c4, emissiveIntensity: 0.3, roughness: 0.05, metalness: 0.2 }),
    verde: M({ color: 0x7c9763, roughness: 1, flatShading: true }),
    vecino: M({ color: 0xefebe4, roughness: 1 }),
    suelo: M({ color: 0xe2dbcf, roughness: 1 }),
    vereda: M({ color: 0xfaf8f4, roughness: 1 }),
    asfalto: M({ color: 0x8b8680, roughness: 1 }),
    base: M({ color: 0xb08f62, roughness: 0.7 }),
    gente: M({ color: 0x5b5048, roughness: 1 }),
  };
  const caja = (x0, x1, z0, z1, alto, m, y = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, alto, z1 - z0), m); b.position.set((x0 + x1) / 2, y + alto / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; return b; };
  const unidad = new THREE.BoxGeometry(1, 1, 1);
  const tFina = mat.madera.map.clone(); tFina.repeat.set(3, 1); tFina.needsUpdate = true;
  mat.maderaFina = M({ map: tFina, roughness: 0.85 }); mat.maderaOscura = M({ map: tFina, color: 0x8a7a6c, roughness: 0.85 });                                   // listones angostos para paños grandes

  /* --- tablero de la maqueta, calles y manzanas --- */
  const X0 = -36, X1 = 66, Z0 = -24, Z1 = 64;
  scene.add(caja(X0 - 1.5, X1 + 1.5, Z0 - 1.5, Z1 + 1.5, 2.2, mat.base, -2.35), caja(X0, X1, Z0, Z1, 0.16, mat.suelo, -0.16));
  const plano = (x0, x1, z0, z1, m, y) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m); q.rotation.x = -Math.PI / 2; q.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); q.receiveShadow = true; scene.add(q); };
  plano(X0, X1, 34.6, 44.6, mat.asfalto, 0.01); plano(-12.2, -2.6, Z0, Z1, mat.asfalto, 0.012);
  [[-2.6, X1, Z0, 34.6], [-2.6, X1, 44.6, Z1], [X0, -12.2, Z0, 34.6], [X0, -12.2, 44.6, Z1]].forEach(([a, b, c, d]) => scene.add(caja(a, b, c, d, 0.16, mat.vereda)));
  const rayas = [];                                                         // sendas peatonales en la esquina
  for (let i = 0; i < 7; i++) { rayas.push([-11.4 + i * 1.3, 0.03, 32.6, 0, 0.6, 0.02, 2.6], [-11.4 + i * 1.3, 0.03, 46.6, 0, 0.6, 0.02, 2.6], [-0.6, 0.03, 35.4 + i * 1.3, 0, 2.6, 0.02, 0.6], [-14.2, 0.03, 35.4 + i * 1.3, 0, 2.6, 0.02, 0.6]); }
  scene.add(instancias(unidad, mat.vereda, rayas, false));
  const cA = cartel("Arévalo", 30, 3.75, "rgba(255,255,255,.9)"); cA.rotation.x = -Math.PI / 2; cA.position.set(34, 0.04, 39.6); scene.add(cA);
  const cG = cartel("Guatemala", 30, 3.75); cG.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); cG.position.set(-7.4, 0.04, 8); scene.add(cG);
  [[3.4, 29, -20, 12.1, 17], [29.3, 40, -20, 0.3, 11], [40.3, 62, 1, 33, 23], [40.3, 62, -20, 0.5, 9],
   [0, 17, 47, 61, 4], [18, 41, 47, 61, 6], [42, 63, 47, 61, 4], [-33, -14, -21, 2, 6], [-33, -14, 3, 19, 4], [-33, -14, 20, 33, 5], [-33, -14, 47, 61, 4]]
    .forEach(([a, b, c, d, alto]) => { scene.add(caja(a, b, c, d, alto, mat.vecino)); scene.add(caja(a + 0.5, b - 0.5, c + 0.5, d - 0.5, 0.5, mat.vecino, alto)); });
  /* árboles, autos y figuras de escala */
  const arb = [];
  for (let x = 5; x < 62; x += 8.5) { arb.push([x, 33.2]); arb.push([x + 3, 46]); }
  for (let z = -19; z < 30; z += 8.5) { arb.push([-1.2, z]); arb.push([-13.6, z + 4]); }
  for (let z = 49; z < 62; z += 7) { arb.push([-1.2, z]); arb.push([-13.6, z]); }
  scene.add(instancias(new THREE.CylinderGeometry(0.12, 0.18, 3.6, 6), mat.balsa, arb.map(([x, z]) => [x, 1.9, z])));
  scene.add(instancias(new THREE.IcosahedronGeometry(1, 2), mat.verde, arb.map(([x, z], i) => { const r = 1.7 + (i * 7 % 5) * 0.17; return [x, 4.9, z, i, r, r * 1.12, r]; })));
  const autos = [[14, 37.1, 0], [29, 37.1, 0], [50, 42.1, 0], [-20, 42.1, 0], [-9.8, 10, 1], [-9.8, -8, 1], [-5, 56, 1]];
  scene.add(instancias(unidad, mat.vecino, autos.flatMap(([x, z, g]) => [[x, 0.55, z, g * Math.PI / 2, 4.3, 0.75, 1.8], [x, 1.15, z, g * Math.PI / 2, 2.3, 0.6, 1.6]])));
  const gente = [[4, 32], [9.5, 31.6], [10.2, 32], [19, 33.8], [27, 31.8], [36, 33.6], [0.4, 26], [-0.2, 14], [0.6, 13.4], [-13, 31], [12, 45.6], [30, 46.2], [-5.5, 33.4], [-8, 45.6]];
  scene.add(instancias(new THREE.CapsuleGeometry(0.2, 1.15, 3, 8), mat.gente, gente.map(([x, z]) => [x, 1.0, z])));

  /* --- niveles del edificio --- */
  const grupos = [], sensibles = []; let y = 0.16;
  const macetas = (i, n) => {                                    // verde en los balcones
    const l = [];
    if (n.losa === LOSA_TIPO) { for (let x = 10.6 + (i % 2) * 6.1; x < 37; x += 12.2) l.push([x, 30.25]); l.push([2.45, 14.8 + (i % 2) * 5]); }
    if (n.losa === LOSA_9) { for (let x = 3 + (i % 2); x < 39; x += 3.4) l.push([x, 28.9]); for (let z = 13.5; z < 28; z += 3.4) l.push([2, z]); }
    return l;
  };
  NIVELES.forEach((n, i) => {
    const g = new THREE.Group(); g.position.y = y; g.userData = { base: y, i, id: n.id, h: n.h };
    if (n.losa) {
      g.add(losa(n.losa, 0.3, mat.blanco));
      if (!n.local) { const sf = losa(n.losa, 0.05, mat.sofito); sf.position.y = -0.05; g.add(sf);              // cielorraso de madera de los balcones
        g.add(paredes(n.losa, 0.3, 1.32, mat.baranda, 4.5, false), paredes(n.losa, 1.3, 1.36, mat.bronce, 4.5, false)); }
    }
    if (n.cuerpo && n.local) {
      g.add(paredes(n.cuerpo, n.losa ? 0.3 : 0, n.h, mat.local));
      const col = [], faja = [];
      modulos(n.cuerpo, 4.4, (q) => {
        col.push([q.x + q.nx * 0.05, n.h / 2, q.z + q.nz * 0.05, q.giro, 0.14, n.h, 0.3]);
        if (n.id === "1") faja.push([q.x + q.dx * q.ancho / 2 + q.nx * 0.14, n.h - 0.4, q.z + q.dz * q.ancho / 2 + q.nz * 0.14, q.giro, q.ancho + 0.3, 0.8, 0.3]);
      });
      g.add(instancias(unidad, mat.oscuro, col));
      if (faja.length) g.add(instancias(unidad, mat.oscuro, faja));                                              // faja negra de los locales
    } else if (n.cuerpo) {
      const tipo = n.cuerpo === TIPO, alto = n.h - 0.3, ym = 0.3 + alto / 2;
      g.add(paredes(n.cuerpo, 0.3, n.h, mat.vidrio, 4.2 * 8));
      const pan = [], par = [];
      modulos(n.cuerpo, 4.2, (q) => {
        const en = (t, sal) => [q.x + q.dx * q.ancho * t + q.nx * sal, ym, q.z + q.dz * q.ancho * t + q.nz * sal, q.giro];
        const aLaCalle = (Math.abs(q.z - 29.2) < 0.1 && Math.abs(q.dz) < 0.1) || (Math.abs(q.x - 3.4) < 0.1 && Math.abs(q.dx) < 0.1);
        if (q.ancho > 2.2 && !(tipo && aLaCalle)) pan.push([...en(0.2, 0.09), q.ancho * 0.34, alto, 0.16]);
        [0.37, 0.685, 1].forEach((t) => par.push([...en(t, 0.05), 0.07, alto, 0.12]));
      });
      g.add(instancias(unidad, tipo ? mat.madera : mat.piedra, pan), instancias(unidad, mat.bronce, par, false));
      if (tipo) {
        /* frentes a la calle, como en los renders: balcones corridos con tabiques oscuros y esquina en damero madera / vidrio */
        const tab = [7.6, 13.7, 19.8, 25.9, 32, 38].map((x) => [x, ym, 29.7, 0, 0.32, alto, 1.0]);
        [12.4, 17.6, 22.8].forEach((z) => tab.push([2.72, ym, z, 0, 1.38, alto, 0.14]));
        g.add(instancias(unidad, mat.oscuro, tab));
        if ((7 - n.id) % 2 === 0) g.add(caja(3.2, 7.6, 29.15, 29.55, alto, mat.maderaFina, 0.3), caja(38, 40.2, 27.4, 29.5, alto, mat.maderaFina, 0.3));
        else g.add(caja(3.05, 3.45, 22.8, 29.4, alto, mat.maderaFina, 0.3));
      }
    }
    const mc = macetas(i, n);
    if (mc.length) g.add(instancias(unidad, mat.hormigon, mc.map(([x, z]) => [x, 0.55, z, 0, 1.5, 0.5, 0.5])), instancias(new THREE.IcosahedronGeometry(0.5, 1), mat.verde, mc.flatMap(([x, z], k) => [[x - 0.4, 1.0, z, k, 1, 0.9, 0.8], [x + 0.35, 1.05, z, k * 2, 0.9, 1.1, 0.8]])));
    if (n.id === "1") {
      const r = cartel("serena", 6, 0.75, "#fffaf0", "300 96px Jost, Arial, sans-serif"); r.position.set(22, n.h - 0.4, 28.52); g.add(r);
      g.add(instancias(unidad, mat.toldo, [14, 19.5, 25, 30.5, 36].map((x) => [x, 0.15, 29.1, 0, 3.6, 0.08, 1.5])));       // toldos de los locales
    }
    if (n.azotea) {
      g.add(caja(14.6, 27.2, 15.5, 19, 2.9, mat.maderaOscura, 0.3), caja(14.2, 27.6, 15.1, 19.4, 0.18, mat.blanco, 3.2));
      g.add(caja(8.2, 12.5, 13, 23.2, 0.34, mat.blanco, 0.3), caja(8.5, 12.2, 13.3, 22.9, 0.05, mat.agua, 0.62), caja(12.5, 20, 19.4, 23.2, 0.12, mat.balsa, 0.3));
      const vigas = []; for (let x = 21.4; x < 30; x += 0.7) vigas.push([x, 2.95, 23.4, 0, 0.12, 0.22, 5.2]);
      [[21.2, 21], [29.8, 21], [21.2, 25.8], [29.8, 25.8]].forEach(([x, z]) => vigas.push([x, 1.6, z, 0, 0.16, 2.6, 0.16]));
      g.add(instancias(unidad, mat.balsa, vigas));
      g.add(instancias(unidad, mat.blanco, [[11, 0.55, 26, 0, 2.2, 0.5, 0.36], [16, 0.55, 26, 0, 2.2, 0.5, 0.36]]));       // reposeras
      const v = [[4.6, 15], [4.6, 20], [4.6, 25], [36, 10], [36, 14], [33, 26], [37, 26], [26, 12]];
      g.add(instancias(new THREE.IcosahedronGeometry(1, 1), mat.verde, v.map(([x, z], k) => [x, 0.95, z, k, 1.3, 0.75, 1.1])));
      g.add(paredes(n.losa, 0.3, 1.32, mat.baranda, 4.5, false));
    }
    const hg = new THREE.ExtrudeGeometry(new THREE.Shape(n.cuerpo || n.losa), { depth: n.h, bevelEnabled: false });
    hg.rotateX(Math.PI / 2); hg.translate(0, n.h, 0);
    const toque = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: 0xffe2a6, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    toque.userData.id = n.id; g.add(toque); sensibles.push(toque);
    scene.add(g); grupos.push(g); y += n.h;
  });

  /* --- etiquetas de piso (cuando se separan) --- */
  const capa = document.querySelector("#edEtiquetas");
  const etiquetas = grupos.map((g) => { const b = document.createElement("button"); b.textContent = PISOS.find((p) => p.id === g.userData.id).nombre; b.onclick = () => window.verPiso(g.userData.id); b.onmouseenter = () => window.marcarPiso(g.userData.id); capa.append(b); return b; });

  /* --- interacción --- */
  let separado = false, resaltado = null, vuelo = null, noche = 0, nocheA = 0;
  const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2(), tip = document.querySelector("#edTip");
  const pisoEn = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(puntero, camera);
    const hit = rayo.intersectObjects(sensibles, false)[0];
    return hit ? hit.object.userData.id : null;
  };
  const resaltar = (id) => { resaltado = id; };
  const volar = (destino, ms = 1500) => { controls.autoRotate = false; vuelo = { de: camera.position.clone(), a: new THREE.Vector3(...destino), t0: performance.now(), ms }; };
  let abajo = null; const el = renderer.domElement;
  el.addEventListener("pointerdown", (e) => { abajo = [e.clientX, e.clientY]; controls.autoRotate = false; vuelo = null; });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons) { tip.classList.remove("ver"); return; }
    const id = pisoEn(e); el.style.cursor = id ? "pointer" : "grab";
    if (id !== resaltado) window.marcarPiso(id || "");
    if (id) { const p = PISOS.find((q) => q.id === id), n = UNIDADES.filter((u) => u.piso === id).length; tip.innerHTML = `<b>${p.nombre}</b>${n ? `<br>${n} unidades` : ""}<br><i>Tocá para entrar</i>`; tip.style.left = e.clientX + 14 + "px"; tip.style.top = e.clientY + 14 + "px"; }
    tip.classList.toggle("ver", !!id);
  });
  el.addEventListener("pointerleave", () => { tip.classList.remove("ver"); window.marcarPiso(""); });
  el.addEventListener("pointerup", (e) => {
    if (!abajo || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 7) return;
    const id = pisoEn(e); if (id) { tip.classList.remove("ver"); window.verPiso(id); }
  });

  const dia = { sol: new THREE.Color(0xfff0d8), cielo: new THREE.Color(0xffffff), pos: new THREE.Vector3(-55, 85, 70) };
  const tarde = { sol: new THREE.Color(0xffb483), cielo: new THREE.Color(0x8a9ad0), pos: new THREE.Vector3(-110, 30, 60) };
  const v3 = new THREE.Vector3(), estado = { activo: false }; let primera = true;
  const ajustar = () => { const w = cont.clientWidth, h = cont.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 58 : 30; camera.updateProjectionMatrix(); };
  new ResizeObserver(ajustar).observe(cont);
  const activar = bucle(estado, () => {
    if (vuelo) {
      const k = Math.min(1, (performance.now() - vuelo.t0) / vuelo.ms), e = 1 - Math.pow(1 - k, 3);
      const r0 = vuelo.de.distanceTo(centro), r1 = vuelo.a.distanceTo(centro);
      camera.position.lerpVectors(vuelo.de, vuelo.a, e).sub(centro).setLength(mix(r0, r1, e)).add(centro);     // gira alrededor del edificio, no lo atraviesa
      if (k >= 1) { const fin = vuelo.alLlegar; vuelo = null; fin && fin(); }
    }
    grupos.forEach((g) => {
      const sel = g.userData.id === resaltado;
      g.position.y += (g.userData.base + (separado ? g.userData.i * 2.6 : 0) - g.position.y) * 0.12;
      const t = sensibles[g.userData.i]; t.material.opacity += ((sel ? 0.42 : 0) - t.material.opacity) * 0.25;
    });
    controls.target.y += ((separado ? 27 : 13) - controls.target.y) * 0.08;
    nocheA += (noche - nocheA) * 0.05;                                  // pasa de día a atardecer de a poco
    const k = suave(nocheA);
    hemi.intensity = mix(0.5, 0.38, k); hemi.color.lerpColors(dia.cielo, tarde.cielo, k);
    sol.intensity = mix(2.9, 1.0, k); sol.color.lerpColors(dia.sol, tarde.sol, k); sol.position.lerpVectors(dia.pos, tarde.pos, k);
    mat.vidrio.emissiveIntensity = 0.22 + k * 0.75; mat.local.emissiveIntensity = 0.14 + k * 0.8; mat.agua.emissiveIntensity = 0.3 + k * 1.4;
    scene.environmentIntensity = mix(0.28, 0.18, k); renderer.toneMappingExposure = mix(0.8, 0.95, k);
    controls.update(); renderer.render(scene, camera);
    if (separado) { const w = cont.clientWidth, h = cont.clientHeight; grupos.forEach((g, i) => { v3.set(1.5, g.position.y + g.userData.h / 2, 31.5).project(camera); etiquetas[i].style.transform = `translate(${((v3.x + 1) / 2) * w}px,${((1 - v3.y) / 2) * h}px) translate(-112%,-50%)`; }); }
  });
  return {
    activar: (si) => { if (si) { ajustar(); if (primera) { primera = false; volar(VISTAS3D.esquina, 2600); vuelo.alLlegar = () => { controls.autoRotate = true; }; } } activar(si); },
    resaltar, vista: (v) => volar(VISTAS3D[v]),
    separar: (si) => { separado = si; capa.classList.toggle("ver", si); },
    atardecer: (si) => { noche = si ? 1 : 0; cont.classList.toggle("tarde", si); },
  };
}

/* ================= PLANTA ================= */
function Planta(cont) {
  const renderer = crearRenderer(cont), scene = new THREE.Scene();
  ambiente(renderer, scene, 0.12); renderer.toneMapping = THREE.NoToneMapping;        // el plano tiene que verse con sus colores reales
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
  const centro = new THREE.Vector3(W / 2 - 0.4, 0, D / 2 - 0.3);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(centro); controls.enableDamping = true; controls.minDistance = 8; controls.maxPolarAngle = 1.2;
  /* Las plantas que tienen su imagen amoblada ("<plano>r.jpg") se arman como maqueta que se gira; el resto se mira desde arriba */
  const AMOBLADAS = new Set(["46"]);
  let real = false;
  function modoCamara() {
    controls.enableRotate = real; controls.screenSpacePanning = !real;
    controls.mouseButtons = { LEFT: real ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    controls.touches = { ONE: real ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    const ay = document.querySelector(".pl-ayuda"); if (ay) ay.textContent = real ? "Arrastrá para girar · rueda o dos dedos para acercar" : "Arrastrá para mover · rueda o dos dedos para acercar";
  }

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c9b4, 1.25));
  const sol = new THREE.DirectionalLight(0xfff1dc, 2.3); sol.position.set(W / 2 - 9, 46, D / 2 - 8); sol.castShadow = true;
  sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.02; sol.shadow.radius = 4;
  Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 1, far: 120 });
  sol.target.position.copy(centro); scene.add(sol, sol.target);

  const M = (o) => new THREE.MeshStandardMaterial(o);
  const matPiso = M({ color: 0xffffff, roughness: 1 });
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matPiso);
  piso.rotation.x = -Math.PI / 2; piso.position.set(W / 2, 0, D / 2); piso.receiveShadow = true; scene.add(piso);
  const tabla = (m, esp, y, borde) => { const b = new THREE.Mesh(new THREE.BoxGeometry(W + borde, esp, D + borde), m); b.position.set(W / 2, y - esp / 2, D / 2); b.receiveShadow = true; scene.add(b); };
  tabla(M({ color: 0xe9dfce, roughness: 1 }), 0.5, -0.01, 0);       // cartón + base de madera
  const mats = {
    muroR: M({ color: 0xe9e1d3, roughness: 0.95 }), corteR: M({ color: 0xfbf7ef, roughness: 0.9 }),
    muro: M({ color: 0xcbbfad, roughness: 0.95 }), corte: M({ color: 0xf3ecdf, roughness: 0.9 }),               // el muro cortado se ve oscuro arriba
    mueble: M({ color: 0xbfb6a8, roughness: 0.9 }), tapa: M({ color: 0xe6dfd3, roughness: 0.85 }),
    vidrio: M({ color: 0x8fc3d6, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.2, depthWrite: false }),
  };
  let piezas = [], zonas = {}, anim = 0, dist = 60;

  /* Levanta rectángulos de la grilla del plano como prismas; devuelve los lados y las tapas por separado */
  function levantar(rects, alto, mLados, mTapa, celda = W / MUROS.gw, sombra = true) {
    const lados = [], tapas = [];
    const cara = (p, a, b, c2, d) => p.push(...a, ...b, ...c2, ...a, ...c2, ...d);
    for (let i = 0; i < rects.length; i += 4) {
      const x0 = rects[i] * celda, z0 = rects[i + 1] * celda, x1 = x0 + rects[i + 2] * celda, z1 = z0 + rects[i + 3] * celda, h = alto;
      cara(tapas, [x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]);
      if (!mLados) continue;
      cara(lados, [x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1]); cara(lados, [x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0]);
      cara(lados, [x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]); cara(lados, [x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1]);
    }
    return [[lados, mLados], [tapas, mTapa]].filter(([p]) => p.length).map(([p, m]) => {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
      const o = new THREE.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = sombra; return o;
    });
  }
  function encuadrar() {
    const w = cont.clientWidth, h = cont.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    const t = Math.tan((camera.fov * Math.PI) / 360);
    dist = Math.max((D * 0.5) / t, (W * 0.5) / (t * camera.aspect)) * 1.04;
    controls.maxDistance = dist * 1.5;
  }
  function mostrar(plano) {
    piezas.forEach((m) => { scene.remove(m); m.geometry.dispose(); });
    real = AMOBLADAS.has(plano); modoCamara();
    const alto = real ? 1.5 : plano === "azotea" ? 1.1 : 2.6, mb = real ? {} : MUROS.muebles[plano] || {};      // amoblada: los muebles ya vienen en la imagen
    piezas = [...levantar(MUROS.planos[plano] || [], alto, real ? mats.muroR : mats.muro, real ? mats.corteR : mats.corte),
      ...Object.keys(mb).flatMap((c) => levantar(mb[c], c / 100, mats.mueble, mats.tapa))];
    const vid = levantar(MUROS.vidrios[plano] || [], alto - 0.25, mats.vidrio, mats.vidrio, undefined, false); vid.forEach((v) => { v.renderOrder = 2; });
    zonas = {};
    Object.entries(MUROS.zonas[plano] || {}).forEach(([suf, r]) => {
      const z = levantar(r, 0.035, null, new THREE.MeshBasicMaterial({ color: 0xd9a441, transparent: true, opacity: 0, depthWrite: false }), W / Math.floor(MUROS.gw / 2), false)[0];
      z.renderOrder = 1; zonas[suf] = z; piezas.push(z);
    });
    piezas.push(...vid); scene.add(...piezas);
    const img = new Image();                                 // el plano se pega en el piso con más contraste que el original
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const x = c.getContext("2d");
      if (real) x.drawImage(img, 0, 0);
      else {
      x.filter = "contrast(1.25) saturate(1.2)"; x.drawImage(img, 0, 0); x.filter = "none";
      /* piso de madera adentro de cada departamento, multiplicado sobre el plano para que se sigan viendo sus líneas */
      const tabl = document.createElement("canvas"); tabl.width = 96; tabl.height = 14;
      const tx = tabl.getContext("2d"); tx.fillStyle = "#e6cfb1"; tx.fillRect(0, 0, 96, 14); tx.fillStyle = "#d6ba97"; tx.fillRect(0, 0, 96, 1); tx.fillRect(40, 0, 1, 7); tx.fillRect(80, 7, 1, 7); tx.fillRect(0, 7, 96, 1);
      x.globalCompositeOperation = "multiply"; x.fillStyle = x.createPattern(tabl, "repeat");
      const k = c.width / Math.floor(MUROS.gw / 2);
      Object.values(MUROS.zonas[plano] || {}).forEach((r) => { for (let i = 0; i < r.length; i += 4) x.fillRect(r[i] * k, r[i + 1] * k, r[i + 2] * k + 0.5, r[i + 3] * k + 0.5); });
      x.globalCompositeOperation = "source-over";
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      matPiso.map?.dispose(); matPiso.map = t; matPiso.needsUpdate = true;
    };
    img.src = `media/planta/${plano}${real ? "r" : ""}.jpg`;
    encuadrar(); controls.target.copy(centro); anim = performance.now();
  }
  new ResizeObserver(() => { encuadrar(); }).observe(cont);

  let elegida = null;
  const v = new THREE.Vector3(), estado = { activo: false };
  const activar = bucle(estado, () => {
    if (anim) {
      const k = Math.min(1, (performance.now() - anim) / 900), e = 1 - Math.pow(1 - k, 3);
      const ang = real ? 0.02 + e * 0.6 : 0.002, d = dist * (real ? 1.08 : 1.25 - 0.25 * e);     // amoblada: se inclina como maqueta; si no, baja suave desde arriba
      camera.position.set(centro.x - (real ? Math.sin(ang) * d * 0.14 * e : 0), Math.cos(ang) * d, centro.z + Math.sin(ang) * d);
      if (k >= 1) anim = 0;
    }
    Object.entries(zonas).forEach(([suf, z]) => { z.material.opacity += ((suf === elegida ? 0.5 : 0) - z.material.opacity) * 0.2; });
    controls.update(); renderer.render(scene, camera);
    const w = cont.clientWidth, h = cont.clientHeight;
    document.querySelectorAll("#plPuntos .punto").forEach((p) => {
      v.set(p.dataset.fx * W, 1.6, p.dataset.fy * D).project(camera);
      p.style.left = ((v.x + 1) / 2) * w + "px"; p.style.top = ((1 - v.y) / 2) * h + "px";
    });
  });
  renderer.domElement.addEventListener("pointerdown", () => { anim = 0; });
  return { activar: (si) => { if (si) encuadrar(); activar(si); }, mostrar, resaltar: (id) => { elegida = id ? String(id).slice(-2) : null; } };
}

try {
  const edificio = Edificio(document.querySelector("#ed3d")), planta = Planta(document.querySelector("#pl3d"));
  window.M3D = { edificio, planta };
  dispatchEvent(new Event("m3d-listo"));
} catch (err) { console.warn("Sin 3D, queda la vista de respaldo:", err); }
