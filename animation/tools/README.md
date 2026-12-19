# Rendering "One Sock"

```bash
node tools/render-frames.js /tmp/frames 4          # 870 JPEG frames, 1080x1920 @ 30fps (4 parallel pages)
python3 tools/music.py /tmp/music.wav              # synthesized score (bell at 7.0s, sparkle at 25.6s)
ffmpeg -framerate 30 -i /tmp/frames/f%05d.jpg -i /tmp/music.wav \
  -c:v libx264 -preset slow -crf 23 -tune grain -pix_fmt yuv420p -c:a aac -b:a 192k -shortest one-sock.mp4
```

Open `one-sock.html` in a browser for live playback with a scrubber.

Engine layout: `engine.js` (noise, procedural textures, organic ink, 3D camera with near-plane clipping,
parallax layers, depth of field, grading), `rig.js` (character rig), `sets.js` (environments & props),
`shots.js` (shot list).
