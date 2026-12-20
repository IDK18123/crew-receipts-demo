# Street walk shot performed by the sprite character (assets/sprites/worker) over the Cycles plate.
# Writes the actor layer frames + info.json in the format comp_frames.py expects.
# usage: sprite_shot.py outdir [frame,frame...]
import sys, os, json, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ANIM = os.path.join(HERE, '..', '..')
sys.path.insert(0, os.path.join(ANIM, 'engine'))
from sprite_rig import Camera, SpriteCharacter, Performance
from PIL import Image

S = 1.2; W, H = round(1080 * S), round(1920 * S); FPS = 30; DUR = 9.0
cam = Camera((-1.6, -3.05, 1.42), (9.0, -2.2, 2.35), 1800 * S, (W, H))
ch = SpriteCharacter(os.path.join(ANIM, 'assets', 'sprites', 'worker', 'hd'), height_m=1.75)
MARK, START = (3.1, -2.0), (8.7, -1.85)
to_cam = math.degrees(math.atan2(-3.05 - MARK[1], -1.6 - MARK[0]))
p = Performance(ch, START, math.degrees(math.atan2(MARK[1] - START[1], MARK[0] - START[0])))
p.walk(.25, MARK, speed=1.05, end_heading=to_cam)
p.face(-1, 'neutral')
p.glance(6.15, 'side_right', .85)         # something on the street catches his eye: head snaps to profile
p.glance(7.0, '3q_right', .6, out=.0)     # ...coming back, still puzzled
p.face(6.35, 'confused')
p.blink(7.05)
p.face(7.75, 'sad')                      # a beat of unease after he looks back
p.face(8.35, 'neutral')

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
only = {int(v) for v in sys.argv[2].split(',')} if len(sys.argv) > 2 else None
info = {}
for i in range(int(DUR * FPS)):
    t = i / FPS
    if only and i not in only: continue
    rgba, inf = p.render(t, cam)
    Image.fromarray((np.clip(rgba, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(out, f'f{i:05d}.png'), compress_level=1)
    X, Y = inf['pos']
    info[f'f{i:05d}'] = dict(t=t, id='worker', pos=[-100 * Y, 100 * X], heading=inf['heading'], foot=[inf['foot'][0] / S, inf['foot'][1] / S],
                             feet=inf['feet'], view=inf['view'], expr=inf['expr'], blink=inf['blink'])
    if i % 30 == 0: print('frame', i, inf['view'], flush=True)
if not only: json.dump(info, open(os.path.join(out, 'info.json'), 'w'))
