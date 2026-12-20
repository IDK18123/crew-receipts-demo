# Downloads Poly Haven CC0 assets (gltf models at 2k, texture maps at 2k, HDRI at 4k).
import json, os, sys, urllib.request
ROOT = os.path.join(os.path.dirname(__file__), 'assets')
UA = {'User-Agent': 'asset-fetch'}
def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r, open(path, 'wb') as f: f.write(r.read())
def files(aid): return json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{aid}', headers=UA), timeout=60))
def model(aid, res='2k'):
    d = files(aid)['gltf']; r = d.get(res) or d['1k']
    base = os.path.join(ROOT, 'models', aid)
    get(r['gltf']['url'], os.path.join(base, os.path.basename(r['gltf']['url'])))
    for rel, v in r['gltf'].get('include', {}).items(): get(v['url'], os.path.join(base, rel))
    print('model', aid)
def texture(aid, res='2k'):
    d = files(aid); base = os.path.join(ROOT, 'textures', aid)
    for m in ['Diffuse', 'nor_gl', 'Rough', 'Displacement', 'AO']:
        if m in d and res in d[m]:
            fmt = 'jpg' if 'jpg' in d[m][res] else 'png'; u = d[m][res][fmt]['url']; get(u, os.path.join(base, os.path.basename(u)))
    print('texture', aid)
def hdri(aid, res='4k'):
    u = files(aid)['hdri'][res]['hdr']['url']; get(u, os.path.join(ROOT, 'hdri', os.path.basename(u))); print('hdri', aid)
if __name__ == '__main__':
    for a in sys.argv[1:]:
        kind, aid = a.split(':'); globals()[kind](aid)
