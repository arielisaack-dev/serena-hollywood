"""Lee cada plano de media/planta y saca, como rectángulos para levantar en 3D:
   - muros (trazo oscuro y grueso), - vidrios (borde del interior donde no hay muro), - muebles (formas cerradas de trazo fino).
Escribe media/muros.js.  Uso: python tools/generar_muros.py <carpeta del sitio> [carpeta de control]"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
DST = sys.argv[1]; DBG = sys.argv[2] if len(sys.argv) > 2 else None
GW, GH = 825, 611
PXM = 2200 / 44.0                                       # px del plano por metro

def rects(m):
    out, abiertos = [], {}
    for y in range(m.shape[0]):
        fila = m[y]; x = 0; tramos = []; n = m.shape[1]
        while x < n:
            if fila[x]:
                x0 = x
                while x < n and fila[x]: x += 1
                tramos.append((x0, x - x0))
            else: x += 1
        nuevos = {}
        for t in tramos:
            if t in abiertos: r = abiertos[t]; r[3] += 1; nuevos[t] = r
            else: r = [t[0], y, t[1], 1]; out.append(r); nuevos[t] = r
        abiertos = nuevos
    return [v for r in out for v in r]
def a_grilla(m, umbral=0.4):
    return np.asarray(Image.fromarray((m * 255).astype('uint8')).resize((GW, GH), Image.BOX)) > 255 * umbral

muros, vidrios, muebles, zonas = {}, {}, {}, {}
TIPO = {"01":(700,420),"02":(620,630),"03":(828,700),"04":(993,700),"05":(1158,700),"06":(1330,680),"07":(1260,320)}
PUNTOS = {"2": TIPO, "357": TIPO, "46": TIPO,                     # mismos puntos que data.js (px del plano general a 1800)
          "8": {"01":(700,460),"02":(720,660),"03":(1025,680),"04":(1280,660),"05":(1260,320)},
          "9": {"01":(700,600),"02":(1180,700),"03":(1240,400)}}
for nombre in ['ss3','ss2','ss1','pb','1','2','357','46','8','9','azotea']:
    orig = Image.open(os.path.join(DST,'media','planta',nombre+'.jpg')).convert('RGB')
    # ---- muros
    a = np.asarray(orig.resize((GW*2, GH*2), Image.LANCZOS)).astype(int)
    osc = a.sum(axis=2) / 3 < 150
    grueso = ndi.binary_opening(osc, structure=np.ones((5,5)))
    lab, n = ndi.label(grueso); areas = ndi.sum(grueso, lab, range(1, n+1)); sl = ndi.find_objects(lab)
    keep = np.zeros(n+1, bool)
    for i in range(n):
        h = sl[i][0].stop - sl[i][0].start; w = sl[i][1].stop - sl[i][1].start
        keep[i+1] = areas[i] > 900 or max(h, w) > 70
    m = keep[lab].reshape(GH, 2, GW, 2).mean(axis=(1,3)) > 0.4
    m[int(GH*0.86):, int(GW*0.93):] = False
    muros[nombre] = rects(m)
    # ---- a tamaño completo
    F = np.asarray(orig).astype(int); H, Wd = F.shape[:2]
    lum = F.sum(axis=2) / 3
    muroF = np.asarray(Image.fromarray((m*255).astype('uint8')).resize((Wd, H), Image.NEAREST)) > 0
    muroF = ndi.binary_dilation(muroF, iterations=2)
    # ---- vidrios: borde del interior (fondo más oscuro) contra el exterior, donde no hay muro
    suave = ndi.median_filter(lum, size=9)
    interior = (suave > 188) & (suave < 228)
    interior = ndi.binary_closing(interior | muroF, structure=np.ones((15,15))) & ~muroF
    interior = ndi.binary_opening(interior, structure=np.ones((25,25)))
    lab, n = ndi.label(interior); ar = ndi.sum(interior, lab, range(1, n+1))
    interior = np.isin(lab, [i+1 for i in range(n) if ar[i] > 6 * PXM * PXM])      # ambientes de más de 6 m²
    lleno = interior | muroF
    borde = ndi.binary_dilation(lleno, iterations=4) & ~lleno & ndi.binary_dilation(interior, iterations=4) & ~ndi.binary_dilation(muroF, iterations=5)
    lab, n = ndi.label(borde, structure=np.ones((3,3))); sl = ndi.find_objects(lab)
    ok = [i+1 for i in range(n) if max(sl[i][0].stop - sl[i][0].start, sl[i][1].stop - sl[i][1].start) > 1.15 * PXM]   # las puertas de entrada quedan afuera
    v = a_grilla(np.isin(lab, ok), 0.3) & ~m
    vidrios[nombre] = rects(v)
    # ---- muebles: zonas cerradas por trazo fino, del tamaño de un mueble
    linea = (lum < 186) | muroF
    libre = ~ndi.binary_dilation(linea, iterations=1)
    lab, n = ndi.label(libre); ar = ndi.sum(libre, lab, range(1, n+1)); sl = ndi.find_objects(lab)
    interiorG = ndi.binary_dilation(interior, iterations=6)
    mb = {c: np.zeros_like(libre) for c in (45, 50, 72, 90)}; zdbg = []
    for i in range(n):
        if not (0.10 * PXM * PXM < ar[i] < 4.2 * PXM * PXM): continue
        s = tuple(slice(max(0, q.start - 6), q.stop + 6) for q in sl[i])
        reg = lab[s] == i + 1
        if not ndi.binary_erosion(reg, iterations=5).any(): continue            # tiras finas (deck, rayados)
        if (reg & interiorG[s]).sum() < 0.7 * reg.sum(): continue               # solo adentro del piso
        anillo = ndi.binary_dilation(reg, iterations=5) & ~reg
        if (anillo & muroF[s]).sum() > 0.45 * anillo.sum(): continue            # encerrado por muros = ambiente, no mueble
        h = sl[i][0].stop - sl[i][0].start; w = sl[i][1].stop - sl[i][1].start
        if ar[i] < 0.45 * h * w: continue                                       # formas raras (sobrantes entre líneas)
        wm, hm, am = w / PXM, h / PXM, ar[i] / PXM / PXM                         # medidas en metros
        if min(wm, hm) <= 0.78 and max(wm, hm) >= 1.5: clase = 90                # mesada, placard, bañera
        elif am >= 2.2: clase = 50                                               # cama
        elif am >= 0.9: clase = 72                                               # mesa
        else: clase = 45                                                         # silla, sillón, sanitario
        mb[clase][s] |= ndi.binary_dilation(reg, iterations=2)
    muebles[nombre] = {}; mbg = np.zeros((GH, GW), bool)
    for clase in mb:
        g = a_grilla(mb[clase], 0.5) & ~m & ~mbg; mbg |= g
        if g.any(): muebles[nombre][str(clase)] = rects(g)
    # ---- zona de cada unidad: los departamentos vecinos tienen el fondo en dos tonos alternados
    zonas[nombre] = {}
    tonos = [ndi.binary_closing((suave > 188) & (suave < 209), structure=np.ones((9,9))) & ~muroF,
             ndi.binary_closing((suave >= 209) & (suave < 228), structure=np.ones((9,9))) & ~muroF]
    etiq = [ndi.label(ndi.binary_opening(t, structure=np.ones((7,7))))[0] for t in tonos]
    for suf, (px, py) in PUNTOS.get(nombre, {}).items():
        x, y = int((px - 420) * 2), int((py - 70) * 2); mejor = None
        for e in etiq:
            c = np.bincount(e[y-45:y+45, x-45:x+45].ravel()); c[0] = 0
            if c.max() > 0 and (mejor is None or c.max() > mejor[0]): mejor = (c.max(), e == c.argmax())
        if mejor is None: continue
        z = ndi.binary_closing(mejor[1], structure=np.ones((21,21)))
        if not (25 < z.sum() / PXM / PXM < 240): continue
        zg = np.asarray(Image.fromarray((z * 255).astype('uint8')).resize((GW // 2, GH // 2), Image.BOX)) > 127
        zonas[nombre][suf] = rects(zg)
        if DBG: zdbg.append((suf, zg))
    print(nombre, len(muros[nombre])//4, 'muros,', len(vidrios[nombre])//4, 'vidrios,', {k: len(r)//4 for k, r in muebles[nombre].items()}, 'zonas', list(zonas[nombre]))
    if DBG:
        d = np.asarray(orig.resize((GW, GH))).copy(); d[m] = (90, 60, 40); d[v] = (0, 150, 255); d[mbg] = (230, 60, 60)
        for k, (suf, zg) in enumerate(zdbg):
            zz = np.repeat(np.repeat(zg, 2, 0), 2, 1); zz = np.pad(zz, ((0, GH - zz.shape[0]), (0, GW - zz.shape[1])))
            col = np.array([(255,200,0),(0,200,120),(160,80,255),(255,120,0),(0,160,255),(255,0,160),(120,200,0)][k % 7])
            sel = zz & ~mbg & ~m & ~v; d[sel] = (d[sel] * 0.55 + col * 0.45).astype('uint8')
        Image.fromarray(d).resize((GW*2, GH*2), Image.NEAREST).save(os.path.join(DBG, f'det_{nombre}.png'))
J = lambda o: json.dumps(o, separators=(",",":"))
with open(os.path.join(DST,'media','muros.js'),'w') as f:
    f.write(f'/* Generado por tools/generar_muros.py */\nconst MUROS = {{ gw: {GW}, gh: {GH}, planos: {J(muros)}, vidrios: {J(vidrios)}, muebles: {J(muebles)}, zonas: {J(zonas)} }};\n')
