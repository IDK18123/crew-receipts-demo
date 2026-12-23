#!/usr/bin/env python3
"""
Cached ElevenLabs generator (speech with word timing, and sound effects).

    python3 scripts/eleven.py public/audio/stay-asleep/lines.json

lines.json: {"lines": [{"id", "voice", "model", "text", "settings"?, "seed"?}],
             "sfx":   [{"id", "prompt", "seconds", "influence"?}]}

Every request is hashed (voice + model + text + settings, or prompt + length).
If <dir>/<id>.mp3 exists with the same hash in cache.json, it is NOT requested
again, so rerenders cost no credits. Change a line's text or settings to
regenerate just that line. Speech is fetched /with-timestamps and the
character alignment saved next to the audio (<id>.align.json).

The API key is never read here: the environment's network proxy adds it.
Requests go through curl so they use the proxy and its CA bundle.
"""
import base64, hashlib, json, os, subprocess, sys

API = 'https://api.elevenlabs.io'


def curl_json(url, body):
    r = subprocess.run(
        ['curl', '-sS', '--max-time', '180', '-X', 'POST', url, '-H', 'Content-Type: application/json',
         '-H', 'Accept: application/json', '--data-binary', '@-', '-w', '\n%{http_code}'],
        input=json.dumps(body).encode(), capture_output=True, check=True)
    out, code = r.stdout.rsplit(b'\n', 1)
    return int(code), out


def credits():
    r = subprocess.run(['curl', '-sS', '--max-time', '30', f'{API}/v1/user/subscription'], capture_output=True)
    try:
        d = json.loads(r.stdout)
        return d['character_count'], d['character_limit']
    except Exception:
        return None, None


def main(spec_path):
    d = os.path.dirname(os.path.abspath(spec_path))
    spec = json.load(open(spec_path))
    cache_path = os.path.join(d, 'cache.json')
    cache = json.load(open(cache_path)) if os.path.exists(cache_path) else {}
    used0, limit = credits()
    print(f'credits used before: {used0} / {limit}')
    made = 0
    for ln in spec.get('lines', []):
        key = hashlib.sha256(json.dumps([ln['voice'], ln['model'], ln['text'], ln.get('settings')] + ([ln['seed']] if 'seed' in ln else []), sort_keys=True).encode()).hexdigest()
        mp3 = os.path.join(d, ln['id'] + '.mp3')
        if cache.get(ln['id']) == key and os.path.exists(mp3):
            print(f"  cached  {ln['id']}")
            continue
        body = {'text': ln['text'], 'model_id': ln['model']}
        if ln.get('settings'):
            body['voice_settings'] = ln['settings']
        if 'seed' in ln:
            body['seed'] = ln['seed']
        code, out = curl_json(f"{API}/v1/text-to-speech/{ln['voice']}/with-timestamps?output_format=mp3_44100_128", body)
        if code != 200:
            sys.exit(f"  FAILED {ln['id']}: HTTP {code} {out[:300]!r}")
        res = json.loads(out)
        open(mp3, 'wb').write(base64.b64decode(res['audio_base64']))
        json.dump(res.get('normalized_alignment') or res.get('alignment'), open(os.path.join(d, ln['id'] + '.align.json'), 'w'))
        cache[ln['id']] = key
        json.dump(cache, open(cache_path, 'w'), indent=1)
        made += 1
        print(f"  made    {ln['id']}")
    for fx in spec.get('sfx', []):
        key = hashlib.sha256(json.dumps(['sfx', fx['prompt'], fx['seconds'], fx.get('influence')], sort_keys=True).encode()).hexdigest()
        mp3 = os.path.join(d, fx['id'] + '.mp3')
        if cache.get(fx['id']) == key and os.path.exists(mp3):
            print(f"  cached  {fx['id']}")
            continue
        body = {'text': fx['prompt'], 'duration_seconds': fx['seconds'], 'prompt_influence': fx.get('influence', 0.5)}
        r = subprocess.run(['curl', '-sS', '--max-time', '180', '-X', 'POST', f'{API}/v1/sound-generation?output_format=mp3_44100_128',
                            '-H', 'Content-Type: application/json', '--data-binary', '@-', '-o', mp3, '-w', '%{http_code}'],
                           input=json.dumps(body).encode(), capture_output=True, check=True)
        if r.stdout.strip() != b'200':
            msg = open(mp3, 'rb').read(300)
            os.remove(mp3)
            sys.exit(f"  FAILED {fx['id']}: HTTP {r.stdout.decode()} {msg!r}")
        cache[fx['id']] = key
        json.dump(cache, open(cache_path, 'w'), indent=1)
        made += 1
        print(f"  made    {fx['id']}")
    used1, _ = credits()
    print(f'requests made: {made}; credits used after: {used1} (the balance can lag a few seconds)')


if __name__ == '__main__':
    main(sys.argv[1])
