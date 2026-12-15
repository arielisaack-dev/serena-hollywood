/* Serena Hollywood — recorrido interactivo. Sin librerías. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
const m2 = (n) => n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " m²";
const ESTADO_TXT = { disponible: "Disponible", reservada: "Reservada", vendida: "Vendida", consultar: "Consultar" };
const pisoDe = (id) => PISOS.find((p) => p.id === id);
const unidad = (id) => UNIDADES.find((u) => u.id === id);
const hayEstados = UNIDADES.some((u) => u.estado !== "consultar");

let pantalla = "portada", vista = 0, pisoActual = null;

/* ---------- navegación entre pantallas ---------- */
function ir(nombre) {
  pantalla = nombre;
  $$(".pantalla").forEach((p) => p.classList.toggle("activa", p.id === nombre));
  const dentro = nombre === "edificio" || nombre === "planta";
  $("#barra").classList.toggle("oculto", !dentro);
  $("#btnVolver").classList.toggle("oculto", nombre !== "planta");
  $("#pisos").classList.toggle("oculto", !dentro);
  window.M3D?.edificio.activar(nombre === "edificio" && modo === "maqueta"); window.M3D?.planta.activar(nombre === "planta");
  document.body.classList.toggle("claro", nombre === "planta");
  if (nombre !== "intro") $("#introVideo").pause();
  if (nombre === "edificio") { history.replaceState(null, "", "#edificio"); ajustar(); }
}

/* ---------- intro ---------- */
function intro() {
  const v = $("#introVideo");
  const vertical = innerHeight > innerWidth;
  const src = vertical ? "media/video/intro_v.mp4" : "media/video/intro.mp4";
  if (!v.src.endsWith(src)) v.src = src;
  v.currentTime = 0;
  ir("intro");
  v.play().catch(() => ir("edificio"));
}
$("#introVideo").addEventListener("timeupdate", (e) => {
  const v = e.target;
  if (v.duration) $("#introFalta").textContent = "faltan " + Math.max(0, Math.ceil(v.duration - v.currentTime)) + " s";
});
$("#introVideo").addEventListener("ended", () => ir("edificio"));
$("#introVideo").addEventListener("error", () => pantalla === "intro" && ir("edificio"));
$("#btnOmitir").onclick = () => ir("edificio");
$("#btnEntrar").onclick = intro;

/* ---------- edificio ---------- */
function encajar(marco, ratio, area, margen = 0) {
  const W = area.clientWidth - margen * 2, H = area.clientHeight - margen * 2;
  let w = W, alto = W / ratio;
  if (alto > H) { alto = H; w = H * ratio; }
  marco.style.width = w + "px"; marco.style.height = alto + "px";
}
function ajustar() {
  if (modo === "pisos") encajar($("#edMarco"), VISTA_PISOS.ratio, $("#edificio"));
  if (window.M3D) return;                                // con 3D la planta se acomoda sola
  const area = $(".pl-area");
  if (area.clientWidth) encajar($("#plMarco"), RECORTE.w / RECORTE.h, area, innerWidth < 820 ? 6 : 28);
}
addEventListener("resize", ajustar);
/* El edificio tiene tres modos: "foto" (los renders reales, con flechas), "pisos" (el frente con una franja por piso)
   y "maqueta" (el modelo 3D que se gira). */
const FOTOS = [["esquina", "Esquina Guatemala y Arévalo"], ["atardecer", "Frente sobre Arévalo"], ["guatemala", "Frente sobre Guatemala"], ["frente", "Vista aérea desde Arévalo"], ["ochava", "La ochava"]];
let foto = 0, capaFoto = 0, modo = "foto";
$("#edImg").src = `media/render/${VISTA_PISOS.id}.jpg`;
FOTOS.forEach(([id]) => { new Image().src = `media/render/${id}.jpg`; });
function verFoto(i) {
  foto = (i + FOTOS.length) % FOTOS.length;
  const [id, titulo] = FOTOS[foto], img = new Image();
  img.onload = () => {
    capaFoto = 1 - capaFoto;
    const nueva = $(capaFoto ? "#edFotoB" : "#edFotoA"), vieja = $(capaFoto ? "#edFotoA" : "#edFotoB");
    nueva.src = img.src;
    nueva.classList.toggle("entera", (img.naturalWidth > img.naturalHeight) !== (innerWidth > innerHeight));   // si no coincide la orientación se muestra entera
    nueva.classList.add("ver"); vieja.classList.remove("ver");
  };
  img.src = `media/render/${id}.jpg`;
  $("#edFondo").style.backgroundImage = `url(media/render/${id}_m.jpg)`;
  $("#edTitulo").textContent = titulo;
}
function ponerModo(m) {
  modo = m;
  $("#edificio").classList.toggle("pisos", m === "pisos"); $("#edificio").classList.toggle("maqueta", m === "maqueta");
  $("#btnVerPisos").textContent = m === "pisos" ? "✕ Cerrar pisos" : "☷ Ver pisos";
  $("#btnMaqueta").textContent = m === "maqueta" ? "← Volver a las fotos" : "◈ Maqueta 3D";
  if (m === "pisos") { $("#edFondo").style.backgroundImage = `url(media/render/${VISTA_PISOS.id}_m.jpg)`; ajustar(); }
  if (m === "foto") verFoto(foto);
  window.M3D?.edificio.activar(pantalla === "edificio" && m === "maqueta");
}
$("#btnVerPisos").onclick = () => ponerModo(modo === "pisos" ? "foto" : "pisos");
$("#btnMaqueta").onclick = () => ponerModo(modo === "maqueta" ? "foto" : "maqueta");
$("#edPrev").onclick = () => verFoto(foto - 1);
$("#edNext").onclick = () => verFoto(foto + 1);
addEventListener("keydown", (e) => { if (pantalla === "edificio" && modo === "foto" && !$("#modales").children.length) { if (e.key === "ArrowRight") verFoto(foto + 1); if (e.key === "ArrowLeft") verFoto(foto - 1); } });
verFoto(0);
let separado = false;
$("#btnSeparar").onclick = () => { separado = !separado; window.M3D?.edificio.separar(separado); $("#btnSeparar").textContent = separado ? "Juntar pisos" : "Separar pisos"; };
let tarde = false;
$("#btnTarde").onclick = () => { tarde = !tarde; window.M3D?.edificio.atardecer(tarde); $("#btnTarde").textContent = tarde ? "☀ Día" : "☾ Atardecer"; };
$$("#edVistas button").forEach((b) => { b.onclick = () => window.M3D?.edificio.vista(b.dataset.v); });
function modoPisos() {}

FRANJAS.pisos.forEach(([id, y0, y1]) => {
  const f = h(`<div class="franja" data-piso="${id}" style="left:${FRANJAS.x0 * 100}%;width:${(FRANJAS.x1 - FRANJAS.x0) * 100}%;top:${y0 * 100}%;height:${(y1 - y0) * 100}%"><span>${pisoDe(id).corto}</span></div>`);
  f.onclick = () => verPiso(id);
  f.onmouseenter = () => marcarPiso(id);
  $("#edFranjas").append(f);
});

/* ---------- selector de pisos ---------- */
PISOS.forEach((p) => {
  const b = h(`<button data-piso="${p.id}">${p.corto}</button>`);
  b.onclick = () => verPiso(p.id);
  b.onmouseenter = () => pantalla === "edificio" && marcarPiso(p.id);
  b.onmouseleave = () => pantalla === "edificio" && marcarPiso("");
  $("#pisosLista").append(b);
});
function marcarPiso(id) {
  $$("#pisosLista button").forEach((b) => b.classList.toggle("sel", b.dataset.piso === id));
  $$(".franja").forEach((f) => f.classList.toggle("sel", f.dataset.piso === id));
  window.M3D?.edificio.resaltar(id);
}

/* ---------- planta ---------- */
function verPiso(id) {
  const p = pisoDe(id);
  if (!p) return;
  pisoActual = id;
  marcarPiso(id);
  $("#plImg").src = `media/planta/${p.plano}.jpg`;
  const lista = $("#plLista"), puntos = $("#plPuntos");
  lista.innerHTML = `<h2>${p.nombre}</h2>`; puntos.innerHTML = "";
  if (p.tipos) {
    UNIDADES.filter((u) => u.piso === id).forEach((u) => {
      const item = h(`<button class="u" data-u="${u.id}"><b>Unidad ${u.id}</b><small>${u.amb} ambientes · <span class="tot">${m2(u.total)}</span> · <span>${ESTADO_TXT[u.estado]}</span></small></button>`);
      const pt = h(`<div class="punto" data-u="${u.id}" data-fx="${u.fx}" data-fy="${u.fy}" style="left:${u.fx * 100}%;top:${u.fy * 100}%"><div class="tip"><b class="t-${u.estado}">${ESTADO_TXT[u.estado]}</b><br>Unidad ${u.id}<br>${u.amb} ambientes<br>${m2(u.total)}</div><i class="e-${u.estado}"></i><em>${u.id}</em></div>`);
      [item, pt].forEach((el) => {
        el.onclick = () => verUnidad(u.id);
        el.onmouseenter = () => { $$(`[data-u="${u.id}"]`, $("#planta")).forEach((x) => x.classList.add("sobre")); window.M3D?.planta.resaltar(u.id); };
        el.onmouseleave = () => { $$(".sobre", $("#planta")).forEach((x) => x.classList.remove("sobre")); window.M3D?.planta.resaltar(null); };
      });
      lista.append(item); puntos.append(pt);
    });
    lista.append(h(`<p class="nota">Tocá una unidad para ver su plano y sus superficies.</p>`));
  } else {
    p.amenities.forEach(([nombre, foto]) => {
      const a = h(`<button class="am">${foto ? `<img src="media/render/${foto}_m.jpg" alt="">` : ""}<span>${nombre}</span></button>`);
      if (foto) a.onclick = () => luz(GALERIA.findIndex((g) => g[0] === foto));
      lista.append(a);
    });
  }
  history.replaceState(null, "", "#piso=" + id);
  ir("planta");
  window.M3D?.planta.mostrar(p.plano);
  ajustar();
}
$("#btnVolver").onclick = () => { ir("edificio"); modoPisos(true); };

/* ---------- modales ---------- */
function abrir(nodo) { $("#modales").append(nodo); nodo.addEventListener("click", (e) => { if (e.target === nodo || e.target.closest("[data-x]")) cerrar(nodo); }); return nodo; }
function cerrar(nodo) { nodo.remove(); if (!$("#modales").children.length && pisoActual && pantalla === "planta") history.replaceState(null, "", "#piso=" + pisoActual); }
addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const l = $(".luz"); if (l) return l.remove();
  const ms = $("#modales").children; if (ms.length) return cerrar(ms[ms.length - 1]);
  cerrarMenu();
});
function aviso(txt) { const a = $("#aviso"); a.textContent = txt; a.classList.add("ver"); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove("ver"), 2600); }

function linkContacto(texto) {
  if (CONFIG.whatsapp) return `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`;
  return CONFIG.instagram;
}

/* ---------- ficha de unidad ---------- */
function verUnidad(id) {
  const u = unidad(id); if (!u) return;
  const p = pisoDe(u.piso), fotos = FOTOS_POR_AMB[u.amb] || [];
  const msj = `¡Hola! Me gustaría recibir más información sobre la unidad ${u.id} de ${CONFIG.nombre}.`;
  const chip = `<span class="chip e-${u.estado}">${ESTADO_TXT[u.estado]}</span>`;
  const nodo = h(`<div class="modal unidad">
    <div class="caja plano" style="flex:1">
      <header>Unidad ${u.id} ${chip}<button class="x" data-x>✕</button></header>
      <div class="tabs"><button class="sel" data-t="plano">Plano</button><button data-t="gal">Imágenes</button></div>
      <div class="visor" data-p="plano"><img src="${u.plano}" alt="Plano de la unidad ${u.id}" draggable="false"></div>
      <div class="zoom"><button data-z="1.35">+</button><button data-z="0.74">−</button><button data-z="0">⟲</button></div>
      <div class="cuerpo oculto" data-p="gal"><div class="gal">${fotos.map((f) => `<figure data-f="${f}"><img src="media/render/${f}_m.jpg" alt=""><figcaption>${GALERIA.find((g) => g[0] === f)[1]} · imagen de referencia</figcaption></figure>`).join("")}</div></div>
    </div>
    <div class="caja ficha">
      <header>Unidad ${u.id} ${chip}<button class="x" data-x>✕</button></header>
      <div class="cuerpo">
        ${fotos[0] ? `<img class="foto" src="media/render/${fotos[0]}_m.jpg" alt="">` : ""}
        <div class="acciones">
          <a class="btn" href="${linkContacto(msj)}" target="_blank" rel="noopener">Contactar</a>
          <button class="btn sec" data-compartir>Compartir</button>
          <a class="btn sec" href="${u.plano}" download="Serena-Hollywood-${u.id}.jpg" style="grid-column:1/-1">Descargar plano ↓</a>
        </div>
        <div class="bloque"><h4>Tipología</h4><p>${u.amb} ambientes</p><h4>Piso</h4><p>${p.nombre.replace("Piso ", "")}</p></div>
        <div class="bloque"><h4>Detalle de superficie</h4>
          <div class="fila"><span>Superficie total</span><b>${m2(u.total)}</b></div>
          <div class="fila"><span>Cubierta</span><b>${m2(u.cub)}</b></div>
          <div class="fila"><span>Semicubierta</span><b>${m2(u.semi)}</b></div>
          <div class="fila"><span>Amenities</span><b>${m2(u.amen)}</b></div>
        </div>
        <div class="bloque"><h4>Ubicación en planta</h4><div class="mini"><img src="media/planta/${p.plano}.jpg" alt=""><i style="left:${u.fx * 100}%;top:${u.fy * 100}%"></i></div></div>
        <p class="legal">Las medidas y superficies son aproximadas y pueden ajustarse por requerimientos municipales, constructivos y de mensura. Las imágenes son de referencia y no son vinculantes.</p>
      </div>
    </div></div>`);
  $$(".tabs button", nodo).forEach((b) => b.onclick = () => {
    $$(".tabs button", nodo).forEach((x) => x.classList.toggle("sel", x === b));
    $$("[data-p]", nodo).forEach((x) => x.classList.toggle("oculto", x.dataset.p !== b.dataset.t));
    $(".zoom", nodo).classList.toggle("oculto", b.dataset.t !== "plano");
  });
  // zoom y arrastre del plano
  const visor = $(".visor", nodo), img = $("img", visor); let z = 1;
  const poner = (nz) => { z = Math.min(5, Math.max(1, nz)); img.style.width = z * 100 + "%"; };
  $$(".zoom button", nodo).forEach((b) => b.onclick = () => poner(+b.dataset.z ? z * +b.dataset.z : 1));
  visor.addEventListener("wheel", (e) => { e.preventDefault(); poner(z * (e.deltaY < 0 ? 1.15 : 0.87)); }, { passive: false });
  let arr = null;
  visor.onpointerdown = (e) => { arr = [e.clientX + visor.scrollLeft, e.clientY + visor.scrollTop]; visor.setPointerCapture(e.pointerId); };
  visor.onpointermove = (e) => { if (arr && e.pointerType === "mouse") { visor.scrollLeft = arr[0] - e.clientX; visor.scrollTop = arr[1] - e.clientY; } };
  visor.onpointerup = () => arr = null;
  $$("figure", nodo).forEach((f) => f.onclick = () => luz(GALERIA.findIndex((g) => g[0] === f.dataset.f)));
  $("[data-compartir]", nodo).onclick = async () => {
    const url = location.origin + location.pathname + "#u=" + u.id;
    try { if (navigator.share) await navigator.share({ title: `${CONFIG.nombre} · Unidad ${u.id}`, url }); else { await navigator.clipboard.writeText(url); aviso("Link copiado"); } } catch {}
  };
  history.replaceState(null, "", "#u=" + u.id);
  abrir(nodo);
}

/* ---------- galería ---------- */
function galeria() {
  const nodo = h(`<div class="modal"><div class="caja ancha"><header>Galería<button class="x" data-x>✕</button></header><div class="cuerpo"><div class="gal">${GALERIA.map(([f, t], i) => `<figure data-i="${i}"><img loading="lazy" src="media/render/${f}_m.jpg" alt="${t}"><figcaption>${t}</figcaption></figure>`).join("")}</div></div></div></div>`);
  $$("figure", nodo).forEach((f) => f.onclick = () => luz(+f.dataset.i));
  abrir(nodo);
}
function luz(i) {
  if (i < 0) return;
  $(".luz")?.remove();
  const nodo = h(`<div class="luz"><img alt=""><p></p><button class="x">✕</button><button class="a">‹</button><button class="s">›</button></div>`);
  const ver = (n) => { i = (n + GALERIA.length) % GALERIA.length; $("img", nodo).src = `media/render/${GALERIA[i][0]}.jpg`; $("p", nodo).textContent = GALERIA[i][1]; };
  $(".a", nodo).onclick = () => ver(i - 1); $(".s", nodo).onclick = () => ver(i + 1);
  nodo.onclick = (e) => { if (e.target === nodo || e.target.classList.contains("x")) nodo.remove(); };
  ver(i); document.body.append(nodo);
}

/* ---------- buscador ---------- */
function buscador() {
  const tots = UNIDADES.map((u) => u.total), min = Math.floor(Math.min(...tots)), max = Math.ceil(Math.max(...tots));
  const comparar = new Set();
  const nodo = h(`<div class="modal"><div class="caja ancha"><header>Buscar unidades<button class="x" data-x>✕</button></header>
    <div class="cuerpo">
      <div class="filtros">
        <select data-f="amb"><option value="">Tipologías</option><option value="2">2 ambientes</option><option value="3">3 ambientes</option><option value="4">4 ambientes</option></select>
        <select data-f="piso"><option value="">Pisos</option>${PISOS.filter((p) => p.tipos).map((p) => `<option value="${p.id}">${p.nombre}</option>`).reverse().join("")}</select>
        <select data-f="estado" ${hayEstados ? "" : "disabled"}><option value="">Estados</option><option value="disponible">Disponible</option><option value="reservada">Reservada</option><option value="vendida">Vendida</option></select>
        <div class="rango"><span data-rango></span><div class="dos"><input type="range" data-f="min" min="${min}" max="${max}" value="${min}"><input type="range" data-f="max" min="${min}" max="${max}" value="${max}"></div></div>
      </div>
      <div class="res-cab"><span data-cant></span><span><button data-comparar class="oculto"></button> <button data-orden>Ordenar: N°</button></span></div>
      <div class="tarjetas"></div>
    </div></div></div>`);
  let orden = 0; const ORDENES = [["N°", (a, b) => a.id - b.id], ["menor superficie", (a, b) => a.total - b.total], ["mayor superficie", (a, b) => b.total - a.total]];
  const f = (k) => $(`[data-f="${k}"]`, nodo).value;
  const pintar = () => {
    let lo = +f("min"), hi = +f("max"); if (lo > hi) [lo, hi] = [hi, lo];
    $("[data-rango]", nodo).textContent = `Superficie total: ${lo} – ${hi} m²`;
    const lista = UNIDADES.filter((u) => (!f("amb") || u.amb === +f("amb")) && (!f("piso") || u.piso === f("piso")) && (!f("estado") || u.estado === f("estado")) && u.total >= lo && u.total <= hi + 1).sort(ORDENES[orden][1]);
    $("[data-cant]", nodo).textContent = lista.length === 1 ? "1 unidad encontrada" : `${lista.length} unidades encontradas`;
    const cont = $(".tarjetas", nodo); cont.innerHTML = "";
    lista.forEach((u) => {
      const foto = (FOTOS_POR_AMB[u.amb] || [])[0];
      const t = h(`<div class="tarj"><img loading="lazy" src="media/render/${foto}_m.jpg" alt=""><div class="d"><div class="l1"><b>${u.id}</b><label><input type="checkbox" ${comparar.has(u.id) ? "checked" : ""}> Comparar</label><span class="chip e-${u.estado}">${ESTADO_TXT[u.estado]}</span></div><div class="l2"><span>⤢ ${m2(u.total)}</span><span>${u.amb} ambientes</span><span>Piso ${u.piso}</span></div></div></div>`);
      t.onclick = (e) => { if (e.target.closest("label")) return; verUnidad(u.id); };
      $("input", t).onchange = (e) => {
        if (e.target.checked && comparar.size >= 3) { e.target.checked = false; return aviso("Se comparan hasta 3 unidades"); }
        e.target.checked ? comparar.add(u.id) : comparar.delete(u.id);
        const b = $("[data-comparar]", nodo); b.classList.toggle("oculto", comparar.size < 2); b.textContent = `Comparar ${comparar.size}`;
      };
      cont.append(t);
    });
  };
  $$("[data-f]", nodo).forEach((el) => el.oninput = pintar);
  $("[data-orden]", nodo).onclick = (e) => { orden = (orden + 1) % ORDENES.length; e.target.textContent = "Ordenar: " + ORDENES[orden][0]; pintar(); };
  $("[data-comparar]", nodo).onclick = () => {
    const us = [...comparar].map(unidad);
    const fila = (t, fn) => `<tr><td>${t}</td>${us.map((u) => `<td>${fn(u)}</td>`).join("")}</tr>`;
    abrir(h(`<div class="modal" style="align-items:center"><div class="caja" style="width:min(640px,100%)"><header>Comparar unidades<button class="x" data-x>✕</button></header><div class="cuerpo"><table class="comp"><tr><th></th>${us.map((u) => `<th>Unidad ${u.id}</th>`).join("")}</tr>${fila("Piso", (u) => u.piso)}${fila("Ambientes", (u) => u.amb)}${fila("Superficie total", (u) => `<b>${m2(u.total)}</b>`)}${fila("Cubierta", (u) => m2(u.cub))}${fila("Semicubierta", (u) => m2(u.semi))}${fila("Amenities", (u) => m2(u.amen))}${fila("Estado", (u) => ESTADO_TXT[u.estado])}</table></div></div></div>`));
  };
  pintar(); abrir(nodo);
}

/* ---------- ubicación y contacto ---------- */
function ubicacion() {
  abrir(h(`<div class="modal"><div class="caja" style="flex:1"><header>Ubicación · ${CONFIG.direccion}<button class="x" data-x>✕</button></header><iframe class="mapa" loading="lazy" src="${CONFIG.mapa}" title="Mapa"></iframe></div></div>`));
}
function contacto() {
  const nodo = h(`<div class="modal" style="align-items:center"><div class="caja"><header>Contactanos<button class="x" data-x>✕</button></header><form class="form">
    <input name="nombre" placeholder="Nombre *" required><input name="tel" placeholder="Teléfono" inputmode="tel"><textarea name="msj" rows="3" placeholder="Mensaje"></textarea>
    <button class="btn">Enviar por ${CONFIG.whatsapp ? "WhatsApp" : "Instagram"}</button></form></div></div>`);
  $("form", nodo).onsubmit = (e) => {
    e.preventDefault(); const d = new FormData(e.target);
    const txt = `¡Hola! Soy ${d.get("nombre")}${d.get("tel") ? " (" + d.get("tel") + ")" : ""}. Me gustaría recibir más información sobre ${CONFIG.nombre}. ${d.get("msj") || ""}`.trim();
    open(linkContacto(txt), "_blank", "noopener"); cerrar(nodo);
  };
  abrir(nodo);
}

/* ---------- menú y barra ---------- */
function cerrarMenu() { $("#menu").classList.add("oculto"); $("#velo").classList.add("oculto"); }
$("#btnMenu").onclick = () => { $("#menu").classList.remove("oculto"); $("#velo").classList.remove("oculto"); };
$("#velo").onclick = cerrarMenu; $("#menu [data-cerrar]").onclick = cerrarMenu;
const ACCIONES = { intro, edificio: () => { modoPisos(false); ir("edificio"); }, galeria, ubicacion, contacto };
$$("#menu [data-ir]").forEach((a) => a.onclick = () => { cerrarMenu(); ACCIONES[a.dataset.ir](); });
$("#mDireccion").textContent = CONFIG.direccion; $("#mBarrio").textContent = CONFIG.barrio;
$("#mBrochure").href = CONFIG.brochure;
if (CONFIG.otrosProyectos.length) $("#mProyectos").innerHTML = "<h5>OTROS PROYECTOS</h5>" + CONFIG.otrosProyectos.map((p) => `<a href="${p.url}" target="_blank" rel="noopener" style="display:block">${p.nombre}</a>`).join("");
$("#btnBuscar").onclick = buscador;
$("#btnGaleria").onclick = galeria;
$("#btnPantalla").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
$("#wa").href = linkContacto(CONFIG.mensajeReunion);

/* ---------- arranque ---------- */
addEventListener("m3d-listo", () => {                   // el motor 3D carga después: se engancha a lo que ya esté en pantalla
  document.body.classList.add("con3d");
  $("#plMarco").style.width = $("#plMarco").style.height = "";
  M3D.edificio.activar(pantalla === "edificio" && modo === "maqueta");
  if (pantalla === "planta") { M3D.planta.activar(true); M3D.planta.mostrar(pisoDe(pisoActual).plano); }
});
const mm = location.hash.match(/^#(u|piso)=(\w+)$/);
if (mm && mm[1] === "u" && unidad(mm[2])) { verPiso(unidad(mm[2]).piso); verUnidad(mm[2]); }
else if (mm && pisoDe(mm[2])) verPiso(mm[2]);
else if (location.hash === "#edificio") ir("edificio");
