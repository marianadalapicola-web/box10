# Gera os ícones G10 (Box 10 Garagem) e F10 (Box 10 Futebol) no mesmo estilo do ícone "10".
# Uso: python3 scripts/gerar_icones.py   (precisa da fonte Anton e do Pillow)
import base64, io, os, sys
from PIL import Image, ImageDraw, ImageFont

FONTE = os.environ.get('ANTON', '/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf')
LIME, PRETO = (200, 240, 49, 255), (11, 11, 12, 255)
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DENS = {'ldpi': 36, 'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}

def selo(texto, fundo):
    """1024x1024: quadrado limão arredondado (192..832) com o texto em preto, como o ícone original."""
    S = 1024
    im = Image.new('RGBA', (S, S), fundo)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((192, 192, 832, 832), radius=180, fill=LIME)
    # maior tamanho de fonte que cabe em 470 x 390 px
    alvo_w, alvo_h = 470, 390
    tam = 400
    while True:
        f = ImageFont.truetype(FONTE, tam)
        x0, y0, x1, y1 = d.textbbox((0, 0), texto, font=f)
        if (x1 - x0) <= alvo_w and (y1 - y0) <= alvo_h: break
        tam -= 4
    x0, y0, x1, y1 = d.textbbox((0, 0), texto, font=f)
    d.text((512 - (x0 + x1) / 2, 512 - (y0 + y1) / 2), texto, font=f, fill=PRETO)
    return im

def salvar(im, caminho, tam):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    im.resize((tam, tam), Image.LANCZOS).save(caminho)

for app, texto in (('garagem', 'G10'), ('futebol', 'F10')):
    cheio = selo(texto, PRETO)
    frente = selo(texto, (0, 0, 0, 0))
    redondo = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    mascara = Image.new('L', (1024, 1024), 0); ImageDraw.Draw(mascara).ellipse((0, 0, 1023, 1023), fill=255)
    redondo.paste(cheio, (0, 0), mascara)

    base = os.path.join(RAIZ, 'icones', app)
    salvar(cheio, f'{base}/icon-1024.png', 1024)
    # web (PWA / iPhone)
    salvar(cheio, f'{base}/web/icon-512.png', 512)
    salvar(cheio, f'{base}/web/icon-192.png', 192)
    salvar(cheio, f'{base}/web/apple-touch-icon.png', 180)
    buf = io.BytesIO(); cheio.resize((256, 256), Image.LANCZOS).save(buf, 'PNG')
    with open(f'{base}/web/icon.svg', 'w') as fsvg:
        fsvg.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><image width="256" height="256" href="data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}"/></svg>')
    # Android
    for dens, px in DENS.items():
        r = f'{base}/android/res/mipmap-{dens}'
        salvar(cheio, f'{r}/ic_launcher.png', px)
        salvar(redondo, f'{r}/ic_launcher_round.png', px)
        salvar(frente, f'{r}/ic_launcher_foreground.png', px)
        salvar(Image.new('RGBA', (1024, 1024), PRETO), f'{r}/ic_launcher_background.png', px)
    print('ok', app)
