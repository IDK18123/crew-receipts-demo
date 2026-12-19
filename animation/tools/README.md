# Rendering

All commands run from `animation/` with `NODE_PATH=$(npm root -g)` (Playwright + Chromium).

```bash
# 5-second engine test scene (One Sock, 4.1s–9.1s of the story)
Q='&scene=test' node tools/render-frames.js /tmp/test 4 0 5
python3 tools/music.py /tmp/music.wav
ffmpeg -framerate 30 -i /tmp/test/f%05d.jpg -ss 4.1 -t 5 -i /tmp/music.wav \
  -c:v libx264 -preset slow -crf 18 -tune animation -pix_fmt yuv420p -c:a aac -b:a 160k -shortest preview-test-scene.mp4

# Full film (legacy shot list)
node tools/render-frames.js /tmp/frames 4
ffmpeg -framerate 30 -i /tmp/frames/f%05d.jpg -i /tmp/music.wav \
  -c:v libx264 -preset slow -crf 20 -tune animation -pix_fmt yuv420p -c:a aac -b:a 192k -shortest one-sock.mp4

# Character model sheet (every cast member, 5 views + expressions)
Q='&sheet' node tools/render-frames.js /tmp/sheet 1 0 0.04
```

Browser playback: `one-sock.html` (film), `one-sock.html?scene=test`, `one-sock.html?sheet`.

See `../STYLE_GUIDE.md` for the engine layout and the rules every episode follows.
