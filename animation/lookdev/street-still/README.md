# Street look-development still (v1)

One 1080×1920 frame: the protagonist on a city sidewalk, for approving the upgraded world style.

- Rendered in Blender (Cycles path tracing, 512 samples, denoised) via the `bpy` Python package.
- Environment assets: Poly Haven (CC0): modular apartment facade kit, street tree, hydrant, trash can,
  street lamp, bench, utility box, AC units, planters, café furniture, PBR pavement/asphalt/brick
  textures, and the "qwantani morning" sky. CC0 needs no attribution.
- Cars, storefronts, awnings and signage: modelled procedurally in `build_street.py`.
- Protagonist: drawn by the series engine (`tools/char-card.html`) and composited at his 3D
  position; an invisible card in the 3D scene casts his shadow.

Rebuild: `python fetch.py <assets…>` (see the asset list in the script), then
`python build_street.py -- out.png` and `python composite.py out.png final.png`
(`composite.py` needs `numpy`, `pillow`, `OpenEXR`). Assets are not committed (~400 MB).
