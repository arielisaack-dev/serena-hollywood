"""Acomoda la planta generada por IA sobre el plano real (misma escala y posición) y guarda una imagen de control.
uso: python alinear.py <plano.jpg> <ia.jpg> <salida.jpg> <control.jpg>"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

plano, ia, salida, control = sys.argv[1:5]
P = Image.open(plano).convert("RGB")
A = Image.open(ia).convert("RGB")
W, H = P.size
k = 4                                                     # se busca a un cuarto de tamaño
w, h = W // k, H // k
p = np.asarray(P.resize((w, h), Image.LANCZOS).convert("L"), float)
muros = ndi.binary_opening(p < 150, np.ones((2, 2)))      # muros del plano real
dist = ndi.distance_transform_edt(~muros)                 # qué tan lejos está cada punto de un muro

a_rgb = np.asarray(A, float)
lum = a_rgb.mean(2); sat = a_rgb.max(2) - a_rgb.min(2)
fondo = np.median(a_rgb[40:80, 40:80].reshape(-1, 3), 0)
no_fondo = np.abs(a_rgb - fondo).sum(2) > 30
no_fondo = ndi.binary_opening(no_fondo, np.ones((5, 5)))
et, n = ndi.label(no_fondo)
tam = ndi.sum(no_fondo, et, range(1, n + 1)); edificio = ndi.binary_fill_holes(et == 1 + int(np.argmax(tam)))
claros = (lum > 226) & (sat < 26) & ndi.binary_erosion(edificio, iterations=3)   # muros (cortes claros) de la imagen generada
# búsqueda completa: para cada escala se prueba TODO corrimiento posible de una vez (correlación por Fourier)
blanco = ndi.gaussian_filter(muros.astype(float), 1.5); blanco -= blanco.mean()
FB = np.conj(np.fft.rfft2(blanco))
Cl = Image.fromarray((claros * 255).astype(np.uint8))
mejor = (-1e18, 1, 1, 0, 0)
def probar(sx, sy):
    global mejor
    ww, hh = int(A.size[0] * sx / k), int(A.size[1] * sy / k)
    c = np.zeros((h, w)); r = np.asarray(Cl.resize((ww, hh), Image.BILINEAR), float) / 255
    c[:min(h, hh), :min(w, ww)] = r[:h, :w]
    cc = np.fft.irfft2(np.fft.rfft2(c) * FB, s=(h, w))          # cc[dy,dx]: mover el plano (dy,dx) -> la imagen va al revés
    i = np.unravel_index(np.argmax(cc), cc.shape); dy, dx = i
    if dy > h // 2: dy -= h
    if dx > w // 2: dx -= w
    if cc[i] > mejor[0]: mejor = (cc[i], sx, sy, -dx * k, -dy * k)
for sx in np.arange(1.20, 1.76, 0.012):
    for sy in np.arange(1.20, 1.76, 0.012): probar(sx, sy)
_, bx, by, _, _ = mejor
for sx in np.arange(bx - 0.008, bx + 0.009, 0.002):
    for sy in np.arange(by - 0.008, by + 0.009, 0.002): probar(sx, sy)
c, sx, sy, tx, ty = mejor
print("ajuste: escala %.3f x %.3f, corrimiento %.0f, %.0f px, puntaje %.0f" % (sx, sy, tx, ty, c))

# la imagen generada llevada al marco del plano; lo que queda fuera se rellena con el color de fondo del plano
fondo_p = tuple(int(v) for v in np.median(np.asarray(P)[20:60, 20:60].reshape(-1, 3), 0))
R = A.transform((W, H), Image.AFFINE, (1 / sx, 0, -tx / sx, 0, 1 / sy, -ty / sy), Image.BICUBIC, fillcolor=fondo_p)
# fuera del edificio (más un margen) se usa el fondo del plano, así no quedan bordes de la imagen generada
m = Image.fromarray((ndi.binary_dilation(edificio, iterations=10) * 255).astype(np.uint8)).transform((W, H), Image.AFFINE, (1 / sx, 0, -tx / sx, 0, 1 / sy, -ty / sy), Image.BILINEAR).filter(ImageFilter.GaussianBlur(6))
R = Image.composite(R, Image.new("RGB", (W, H), fondo_p), m)
R.save(salida, quality=88)

# control: muros del plano real en rojo sobre la imagen acomodada
M = np.asarray(P.convert("L")) < 150
c = np.asarray(R).copy(); c[M] = (c[M] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
Image.fromarray(c).resize((W * 3 // 4, H * 3 // 4)).save(control, quality=80)
