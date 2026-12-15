"""Lee cada plano de media/planta y saca los muros (trazo oscuro y grueso) como rectángulos,
para levantarlos en 3D. Escribe media/muros.js.  Uso: python tools/generar_muros.py <carpeta del sitio> [carpeta de control]"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
DST = sys.argv[1]; DBG = sys.argv[2] if len(sys.argv) > 2 else None
GW, GH = 825, 611
out = {}
for nombre in ['ss3','ss2','ss1','pb','1','2','357','46','8','9','azotea']:
    im = Image.open(os.path.join(DST,'media','planta',nombre+'.jpg')).convert('RGB').resize((GW*2, GH*2), Image.LANCZOS)
    a = np.asarray(im).astype(int)
    lum = a.sum(axis=2) / 3
    osc = lum < 150                                   # marrón oscuro del muro
    grueso = ndi.binary_opening(osc, structure=np.ones((5,5)))   # descarta líneas finas (muebles, cotas)
    lab, n = ndi.label(grueso)
    areas = ndi.sum(grueso, lab, range(1, n+1))
    sl = ndi.find_objects(lab)
    keep = np.zeros(n+1, bool)
    for i in range(n):                                # descarta letras y símbolos sueltos
        h = sl[i][0].stop - sl[i][0].start; w = sl[i][1].stop - sl[i][1].start
        keep[i+1] = areas[i] > 900 or max(h, w) > 70
    m = keep[lab]
    m = m.reshape(GH, 2, GW, 2).mean(axis=(1,3)) > 0.4
    m[int(GH*0.86):, int(GW*0.93):] = False           # rosa de los vientos
    # rectángulos: tramos por fila, unidos hacia abajo si coinciden
    rects, abiertos = [], {}
    for y in range(GH):
        fila = m[y]; x = 0; tramos = []
        while x < GW:
            if fila[x]:
                x0 = x
                while x < GW and fila[x]: x += 1
                tramos.append((x0, x - x0))
            else: x += 1
        nuevos = {}
        for t in tramos:
            if t in abiertos: r = abiertos[t]; r[3] += 1; nuevos[t] = r
            else: r = [t[0], y, t[1], 1]; rects.append(r); nuevos[t] = r
        abiertos = nuevos
    out[nombre] = [v for r in rects for v in r]
    print(nombre, len(rects), 'rectángulos')
    if DBG:
        Image.fromarray((~m * 255).astype('uint8')).save(os.path.join(DBG, f'muros_{nombre}.png'))
with open(os.path.join(DST,'media','muros.js'),'w') as f:
    f.write(f'/* Generado por tools/generar_muros.py */\nconst MUROS = {{ gw: {GW}, gh: {GH}, planos: {json.dumps(out, separators=(",",":"))} }};\n')
