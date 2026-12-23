# 005: The Lighthouse: behind-the-scenes renders

Every image here was rendered by the production engine from the film's actual
scene data (`src/scenes/the-lighthouse.ts`, `src/scenes/lighthouse-bts.ts`).
They use the same meshes, poses, IK and cameras as the film. The only change
is the opt-in `look.debug` viewport mode (`src/engine/DebugView.tsx`), which
swaps materials or overlays the rig after the scene is built:

- `clay`: every mesh in plain untextured grey; effects (rain, fog, beams) hidden
- `wire`: real triangle topology (characters in amber, set in blue)
- `xray`: ghosted characters with the joint hierarchy (yellow joints, red bones)
- `rig`: the final textured frame with the rig drawn over it

`raw/` holds the 1080x1920 frames; `compare/` holds labelled side-by-side sheets.
PS1 pixelation is switched off for the clay, wire and rig views so the geometry
reads clearly. The `final` views use the film's normal look.

Regenerate a frame: `node scripts/stills.mjs --scene BTS-char-keeper-wire --frames 0 --scale 1`
