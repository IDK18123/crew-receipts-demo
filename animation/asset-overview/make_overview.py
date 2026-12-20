import json, math, os, glob, numpy as np
from PIL import Image, ImageDraw, ImageFont
OUT = '/home/user/crew-receipts-demo/animation/asset-overview'
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-%s.otf' % ('Bold' if b else 'Medium'), s)
BG = (34, 36, 40); CARD = (52, 55, 61); TXT = (235, 235, 238); SUB = (160, 164, 172)
SP = '/home/user/crew-receipts-demo/animation/assets/sprites/worker/hd/'
def sheet(title, groups, cw, ch, cols, path):
    rows = sum(math.ceil(len(items) / cols) for _, items in groups)
    W = cols * cw + 80; H = 130 + rows * (ch + 50) + len(groups) * 70
    S = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(S)
    d.text((40, 40), title, font=F(48, True), fill=TXT); y = 130
    for gname, items in groups:
        d.text((40, y), gname, font=F(30, True), fill=(250, 204, 21)); y += 55
        for i, (img, lab) in enumerate(items):
            x = 40 + (i % cols) * cw
            if i and i % cols == 0: y += ch + 50
            d.rounded_rectangle((x + 6, y, x + cw - 6, y + ch), 16, fill=CARD)
            im = img.copy(); im.thumbnail((cw - 30, ch - 24), Image.LANCZOS)
            S.paste(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2), im if im.mode == 'RGBA' else None)
            d.text((x + cw // 2, y + ch + 10), lab, font=F(22), fill=SUB, anchor='mt')
        y += ch + 65
    S.save(path, quality=92); print(path, S.size)
L = lambda n: Image.open(SP + n + '.png')
views = [('view_front', 'Front'), ('view_3q_left', '3/4 left'), ('view_side_left', 'Side left'), ('view_back', 'Back'), ('view_side_right', 'Side right'), ('view_3q_right', '3/4 right')]
walk = [(f'walk_{i}', f'Walk {i}') for i in range(1, 9)]
expr = [('expr_' + k, k.capitalize()) for k in ['neutral', 'happy', 'smirk', 'angry', 'surprised', 'scared', 'sad', 'thinking', 'confused']]
mouth = [('mouth_' + k, k.capitalize()) for k in ['closed', 'slight', 'open', 'wide', 'round', 'frown', 'teeth', 'smile']]
eyes = [('eyes_open', 'Eyes open'), ('eyes_half', 'Eyes half'), ('eyes_closed', 'Eyes closed')]
if 0: sheet('Your character: 35 sprite assets (HD, transparent)', [
    ('Turnaround views', [(L(n), l) for n, l in views] + [(L('hero'), 'Hero pose')]),
    ('Walk cycle', [(L(n), l) for n, l in walk]),
], 230, 560, 8, OUT + '/1_character_body.jpg')
if 0: sheet('Your character: faces', [
    ('Expressions', [(L(n), l) for n, l in expr]),
    ('Talking mouth shapes', [(L(n), l) for n, l in mouth]),
    ('Blink / eye states', [(L(n), l) for n, l in eyes]),
], 230, 230, 9, OUT + '/2_character_faces.jpg')
ST = '/tmp/claude-0/s/041587273323/scratchpad/still/'
env = [(Image.open(ST + 'plate.png').convert('RGB'), 'Clean 3D street (no character)'),
       (Image.open('/home/user/crew-receipts-demo/animation/lookdev/street-still/street-still-v1.png').convert('RGB'), 'Approved look-dev still'),
       (Image.open(ST + 'sw_frames/f00230.jpg').convert('RGB'), 'Your character in the street'),
       (Image.open(ST + 'diag1.png').convert('RGB'), 'Café facade close-up'),
       (Image.open(ST + 'diag_car3.png').convert('RGB'), 'Modelled cars close-up')]
if 0: sheet('3D environment: city street (Blender/Cycles, Poly Haven CC0 assets)', [('Renders', env)], 380, 660, 5, OUT + '/3_environment.jpg')
V = '/tmp/claude-0/s/041587273323/scratchpad/vest/cast_'
def crop(p): im = Image.open(p); return im.crop(im.getbbox())
cast = [(crop(V + 'narrator.png'), 'Narrator (One Sock / Sim. Error)'), (crop(V + 'coffee.png'), 'Coffee woman'), (crop(V + 'helper.png'), 'Helper man'),
        (crop(V + 'priya.png'), 'Priya'), (crop(V + 'old.png'), 'Old man'), (crop(V + 'vest.png'), 'Stick build (earlier attempt)')]
sheet('Engine characters (vector rig, fully animatable)', [('Cast', cast)], 300, 620, 6, OUT + '/4_engine_cast.jpg')
