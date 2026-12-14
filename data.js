/* Serena Hollywood — datos del edificio.
   Fuente: "Planos Generales SH 10-2026" y planos individuales (Drive, _Comercial Finales).
   Las posiciones de los puntos (x, y) están en píxeles sobre el plano general a 1800 px de ancho. */

const CONFIG = {
  nombre: "Serena Hollywood",
  direccion: "Guatemala 5984, esq. Arévalo",
  barrio: "Palermo Hollywood · CABA",
  // WhatsApp comercial en formato internacional sin "+"
  whatsapp: "5491155861071",
  mensajeReunion: "¡Hola! Quiero agendar una reunión para conocer el proyecto Serena Hollywood.",
  instagram: "https://www.instagram.com/pbg_desarrollos/",
  brochure: "media/Serena-Hollywood-Brochure.pdf",
  mapa: "https://www.google.com/maps?q=Guatemala%205984%2C%20Buenos%20Aires&z=16&output=embed",
  otrosProyectos: [
    { nombre: "Serena Ramsay", url: "https://metaverse.winbuild.app/PBG/serena" },
  ],
};

/* Recorte que se le hizo al plano general (ver tools/procesar_material.py) */
const RECORTE = { x0: 420, y0: 70, w: 1100, h: 815 };

/* Posiciones de cámara alrededor del edificio. Entre una y la siguiente hay un video de pasaje
   (media/video/t_01.mp4, t_12.mp4 y sus vueltas t_10.mp4, t_21.mp4). */
const VISTAS = [
  { id: "pos0", titulo: "Frente sobre Guatemala" },
  { id: "pos1", titulo: "Esquina Guatemala y Arévalo" },
  { id: "pos2", titulo: "Frente sobre Arévalo" },
];
const RATIO_VISTA = 1076 / 1920;
/* Render fijo sobre el que se elige piso tocando la fachada */
const VISTA_PISOS = { id: "atardecer", titulo: "Elegí un piso", ratio: 2000 / 1594 };

/* Franjas de cada piso sobre el render del frente (fracción del alto de la imagen) */
const FRANJAS = { x0: 0.11, x1: 0.875, pisos: [
  ["azotea", 0.195, 0.228], ["9", 0.228, 0.250], ["8", 0.250, 0.276], ["7", 0.276, 0.358],
  ["6", 0.358, 0.442], ["5", 0.442, 0.533], ["4", 0.533, 0.618], ["3", 0.618, 0.703],
  ["2", 0.703, 0.790], ["pb", 0.790, 0.912],
] };

const P = { // posiciones de los puntos por planta tipo
  tipo: { "01": [700, 420], "02": [620, 630], "03": [828, 700], "04": [993, 700], "05": [1158, 700], "06": [1330, 680], "07": [1260, 320] },
  p8: { "01": [700, 460], "02": [720, 660], "03": [1025, 680], "04": [1280, 660], "05": [1260, 320] },
  p9: { "01": [700, 600], "02": [1180, 700], "03": [1240, 400] },
};

const T = { // tipologías: [ambientes, cubiertos, semicubiertos, amenities, total]
  t201: [2, 51.52, 11.12, 3.47, 66.11], t206: [3, 71.03, 20.21, 5.11, 96.35], t207: [4, 121.0, 45.29, 8.08, 174.37],
  x01: [2, 51.52, 6.32, 3.47, 61.31], x02: [4, 106.7, 16.71, 7.4, 130.81], x03: [2, 45.37, 10.09, 3.33, 58.79],
  x06: [3, 71.03, 8.76, 4.79, 84.58], x07: [4, 121.0, 10.62, 7.9, 139.52],
  u801: [3, 80.17, 8.49, 5.32, 93.98], u802: [3, 77.67, 60.83, 5.94, 144.44], u803: [2, 51.21, 30.62, 3.72, 85.55],
  u804: [3, 83.26, 29.72, 5.62, 118.6], u805: [4, 121.0, 8.98, 7.8, 137.78],
  u901: [4, 126.17, 52.37, 8.67, 187.21], u902: [3, 84.35, 29.89, 5.69, 119.93], u903: [3, 86.26, 43.63, 6.09, 135.98],
};

const PISOS = [
  { id: "azotea", nombre: "Azotea", corto: "Azotea", plano: "azotea", amenities: [["Piscina", "piscina"], ["Solárium", "piscina"], ["Parrillas", "parrillas"], ["Estar-jardín", "parrillas"]] },
  { id: "9", nombre: "Piso 9", corto: "09", plano: "9", pos: P.p9, tipos: { "01": "u901", "02": "u902", "03": "u903" } },
  { id: "8", nombre: "Piso 8", corto: "08", plano: "8", pos: P.p8, tipos: { "01": "u801", "02": "u802", "03": "u803", "04": "u804", "05": "u805" } },
  ...[7, 6, 5, 4, 3].map((n) => ({
    id: String(n), nombre: "Piso " + n, corto: "0" + n, plano: n % 2 ? "357" : "46", pos: P.tipo,
    tipos: { "01": "x01", "02": "x02", "03": "x03", "04": "x03", "05": "x03", "06": "x06", "07": "x07" },
  })),
  { id: "2", nombre: "Piso 2", corto: "02", plano: "2", pos: P.tipo, tipos: { "01": "t201", "02": "x02", "03": "x03", "04": "x03", "05": "x03", "06": "t206", "07": "t207" } },
  { id: "1", nombre: "Piso 1 · Wellness", corto: "01", plano: "1", amenities: [["Gimnasio", "gym"], ["Espacio wellness", "wellness"], ["Vestuarios", null], ["Hall en doble altura", "hall"]] },
  { id: "pb", nombre: "Planta baja", corto: "PB", plano: "pb", amenities: [["Hall de acceso", "hall"], ["SUM", "sum"], ["Expansión del SUM y jardín", "jardin"], ["Local comercial 1", null], ["Local comercial 2", null]] },
  { id: "ss1", nombre: "Subsuelo 1", corto: "SS 01", plano: "ss1", amenities: [["Cocheras", null]] },
  { id: "ss2", nombre: "Subsuelo 2", corto: "SS 02", plano: "ss2", amenities: [["Cocheras", null]] },
  { id: "ss3", nombre: "Subsuelo 3", corto: "SS 03", plano: "ss3", amenities: [["Cocheras", null]] },
];

const GALERIA = [
  ["atardecer", "Frente sobre Arévalo"], ["frente", "Desde la esquina"], ["esquina", "Esquina Guatemala y Arévalo"], ["ochava", "La ochava"], ["guatemala", "Frente sobre Guatemala"],
  ["hall", "Hall de acceso"], ["gym", "Gimnasio"], ["wellness", "Espacio wellness"], ["sum", "SUM"], ["jardin", "Expansión del SUM"],
  ["piscina", "Piscina y solárium"], ["parrillas", "Parrillas en la azotea"],
  ["u501", "Unidad de 2 ambientes"], ["u502", "Unidad de 4 ambientes"], ["u502dorm", "Dormitorio"], ["u507", "Unidad de 4 ambientes"],
];
const FOTOS_POR_AMB = { 2: ["u501", "u502dorm"], 3: ["u507", "u502dorm"], 4: ["u502", "u507", "u502dorm"] };

/* Arma la lista de unidades */
const UNIDADES = [];
for (const piso of PISOS) {
  if (!piso.tipos) continue;
  for (const [nro, tipo] of Object.entries(piso.tipos)) {
    const [amb, cub, semi, amen, total] = T[tipo];
    const id = piso.id + nro;
    let plano = id;
    if (+piso.id >= 3 && +piso.id <= 7) plano = nro === "02" ? (+piso.id % 2 ? "x02impar" : "x02par") : "x" + nro;
    const [px, py] = piso.pos[nro];
    UNIDADES.push({
      id, piso: piso.id, amb, cub, semi, amen, total, plano: "media/unidad/" + plano + ".jpg",
      fx: (px - RECORTE.x0) / RECORTE.w, fy: (py - RECORTE.y0) / RECORTE.h,
      estado: (typeof ESTADOS !== "undefined" && ESTADOS[id]) || "consultar",
    });
  }
}
