"""Arma la carpeta media/ a partir del material comercial del Drive.
Uso: python tools/procesar_material.py "<carpeta Serena Hollywood del Drive>" "<carpeta del sitio>"
"""
import sys, os, glob, subprocess, shutil
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC, DST = sys.argv[1], sys.argv[2]
M = os.path.join(DST, 'media')

def jpg(src, dst, w, q=82, crop=None):
    im = Image.open(src).convert('RGB')
    if crop:
        W, H = im.size
        im = im.crop((int(crop[0]*W), int(crop[1]*H), int(crop[2]*W), int(crop[3]*H)))
    im.thumbnail((w, w), Image.LANCZOS)
    im.save(dst, quality=q, optimize=True, progressive=True)

# Plantas generales: se recorta el dibujo (la lista de unidades la arma el sitio con datos)
CROP = (420/1800, 70/1013, 1520/1800, 885/1013)
plantas = {'SS3':'ss3','SS2':'ss2','SS1':'ss1','PB':'pb','PISO 1':'1','PISO 2':'2','PISO 3-5-7':'357','PISO 4-6':'46','PISO 8':'8','PISO 9':'9','AZOTEA':'azotea'}
for k, v in plantas.items():
    jpg(os.path.join(SRC,'Planos','Generales',f'SH_{k}.jpg'), os.path.join(M,'planta',f'{v}.jpg'), 2200, crop=CROP)

ind = os.path.join(SRC,'Planos','Individuales')
m = {f'SH_{n}.jpg': f'{n}.jpg' for n in [201,202,203,204,205,206,207,801,802,803,804,805,901,902,903]}
m.update({'SH_301 A 701.jpg':'x01.jpg','SH_302-502-702.jpg':'x02impar.jpg','SH_402-602.jpg':'x02par.jpg'})
for n in range(3,8): m[f'SH_30{n} A 70{n}.jpg'] = f'x0{n}.jpg'
for a, b in m.items():
    jpg(os.path.join(ind,a), os.path.join(M,'unidad',b), 2400, q=80)

r = os.path.join(SRC,'Renders','Finales','Baja')
ren = {'2026-06-10_ARE_E-05_nm':'frente','2026-10-01_ARE_E-04_nm':'atardecer','2026-10-01_ARE_E-01_nm':'esquina','2026-10-01_ARE_E-02_nm':'guatemala','2026-10-01_ARE_E-03_nm':'ochava',
 'VIEW01_HALL':'hall','VIEW02_GYM':'gym','VIEW03_WELLNESS':'wellness','VIEW04_SUM':'sum','VIEW05_EXPANSION':'jardin','VIEW06_UNIDAD 501':'u501','VIEW07_UNIDAD 502':'u502','VIEW08_UNIDAD 507':'u507','VIEW09_DORMITORIO':'u502dorm','VIEW10_SOLARIUM':'piscina','VIEW11_PARRILLAS':'parrillas'}
for f in glob.glob(os.path.join(r,'*.jpg')):
    for k, v in ren.items():
        if k in os.path.basename(f):
            jpg(f, os.path.join(M,'render',v+'.jpg'), 2200, q=80)
            jpg(f, os.path.join(M,'render',v+'_m.jpg'), 700, q=72)

def vid(src, dst, ss, t, scale):
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(ss),'-t',str(t),'-i',src,'-an','-vf',f'scale={scale}','-c:v','libx264','-crf','25','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart',dst], check=True)
v = os.path.join(SRC,'Videos')
vid(os.path.join(v,'crudos','SH PBG Horizontal crudo.mov'), os.path.join(M,'video','intro.mp4'), 3, 21, '1600:-2')
vid(os.path.join(v,'crudos','0.Serena Hollywood Completo crudo.mov'), os.path.join(M,'video','intro_v.mp4'), 3, 21, '-2:1280')
for s in glob.glob(os.path.join(SRC,'Brochure','*.pdf')):
    shutil.copy(s, os.path.join(M,'Serena-Hollywood-Brochure.pdf'))
print('listo')

# Pasajes entre vistas del edificio: salen de un solo clip ("Alternativa Intro"), partido en dos
# y también dado vuelta, para que ir y volver sea continuo. Las fotos fijas son cuadros del mismo clip.
clip = os.path.join(v, 'crudos', 'Alternativa Intro.mov')
def tramo(f, dst):
    subprocess.run(['ffmpeg','-v','error','-y','-i',clip,'-an','-vf',f+',setpts=(PTS-STARTPTS)/1.35','-c:v','libx264','-crf','23','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart',os.path.join(M,'video',dst)], check=True)
tramo('trim=start_frame=0:end_frame=121', 't_01.mp4'); tramo('trim=start_frame=120:end_frame=241', 't_12.mp4')
tramo('trim=start_frame=0:end_frame=121,reverse', 't_10.mp4'); tramo('trim=start_frame=120:end_frame=241,reverse', 't_21.mp4')
for n, nombre in [(0,'pos0'),(120,'pos1'),(240,'pos2')]:
    d = os.path.join(M,'render',nombre+'.jpg')
    subprocess.run(['ffmpeg','-v','error','-y','-i',clip,'-vf',f'select=eq(n\\,{n})','-frames:v','1','-q:v','2',d], check=True)
    jpg(d, os.path.join(M,'render',nombre+'_m.jpg'), 400, q=72)
