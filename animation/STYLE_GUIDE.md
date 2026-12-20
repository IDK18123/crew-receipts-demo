# Series Style Guide & Engine Bible

Every episode is built with this engine. Episodes **add** characters, locations and shots. They do
not change the master model, the motion rules or the lighting conventions.

## Layout

| Folder | Contents | Reused across episodes? |
|---|---|---|
| `engine/core.js` | Noise, procedural textures, organic ink (`paint`, `brush`, `tube`), `Cam3` pinhole camera, blur, grading | yes |
| `engine/character.js` | **MASTER** body/face spec, wardrobe kits (`HAIR_STYLES`, `TOPS`, `FACIAL`, `AGE`), `defineCharacter`, rig and drawing | yes |
| `engine/actor.js` | `Actor` (walks, turns, gaze, hands, faces), `Prop` (held/placed), `renderScene` depth sort | yes |
| `engine/camera.js` | `CAM` presets, `lookAt`, `move`, `drift` | yes |
| `engine/lighting.js` | Lighting rigs (`defineRig`, `applyRig`), `groundShadow`, depth-of-field cap | yes |
| `assets/cast.js` | Character definitions (palette + kit choices only) | yes, grows |
| `assets/locations.js`, `assets/props.js` | Sets and props | yes, grows |
| `episodes/<name>/` | Shot lists and scene choreography | per episode |
| `tools/` | Frame renderer, music, model sheet | yes |

## 1. Characters: one master model

* Everyone shares the same head (radius `HR` = 26cm units), face geometry, eye/brow/nose/mouth placement,
  neck, torso, arm and leg proportions. These are defined once in `MASTER`, which is frozen.
* A character is **only** a palette plus kit choices:
  `defineCharacter(id, { hairStyle, top, age, brows, lashes, facial, tag, shoeStyle, palette })`.
* Height is about 171cm. Eye line, shoulder line, hip (`HIP_H`) and ground line are identical for all
  characters. Check with the model sheet (`?sheet`) whenever a kit is added.
* Views: front 0, 3/4 0.62, side π/2, back 3/4, rear π (`VIEW`). Body yaw always comes from the
  actor heading relative to the camera, never set by hand per shot.
* A character's look never changes between shots unless the story calls for a wardrobe change,
  which then becomes a new kit.

### Face style: iconic (series default, `FACE_STYLE = 'iconic'`)
* A plain white round face (`FACE_WHITE`), with no ears, nose, blush, lashes, wrinkles or eye shine.
* Eyes are dark ovals cut flat across the top by the lid. Blinks are a short line, and happy eyes are `^` arcs.
* Brows are one short, thick, rounded stroke each (`ICONIC.browW`). They sit just above the eyes, or under a hat brim.
* The mouth is a small line or shape. A mustache stands in for a resting mouth.
* Expression comes only from lid height, lid slant, brow raise and angle, and mouth shape.

### Hair
* Hair is one solid, simple shape with at most a few static part lines. It has no strands, sheen, flyaways or side locks.
* Hair never animates. It only follows the head's rotation.

## 2. Motion

* **Walks:** `actor.walk(t, to, {speed, step})`. Feet are planted and driven by distance
  travelled, so they never slide. Speed eases in and out. Each foot casts its own contact shadow,
  which fades as the foot lifts.
* **Idle:** breathing, a weight shift between legs, and blinks at random 2.2–4.5s intervals.
* **Gaze:** `look(t, target)`. Eyes lead and the head follows through a critically damped spring
  (`slow` for thoughtful turns). Never snap the head.
* **Hands:** `hand(side, keys)` with world-space targets, poses (`grip`, `pinch`, `open`, `point`),
  elbow hints and eased timing. Add anticipation with an `easeOutBack` reach, a pre-move or an overshoot.
* **Props:** a `Prop` is either held (drawn inside the fingers, inheriting hand motion plus
  pendulum and secondary motion from the actor's acceleration) or placed (world drawable with a
  ground shadow). Hand-offs blend so nothing pops or disappears.
* Anything behind a counter or table is cut by geometry (reveal pass), not by hiding it.

## 3. Camera

Presets in `CAM`: `establishing`, `threeQuarter`, `ots`, `closeUp`, `overhead`, `track`.

* Match the angle to the beat: establishing for arrival, OTS for exchanges, close-up for reactions.
* Frame the speaking or reacting character on thirds, with headroom ≤ 1 head.
* `move()` caps zoom at ±6% per shot. Operator `drift()` stays subtle. No move without a reason.
* In 9:16 frames, keep foreground shoulders large but not covering more than ~45% of the frame.
* Never let a set piece or actor sit within 40cm of the lens. If one does, move the camera.

## 3b. Environments (`assets/dressing.js`)
* Worlds are detailed and believable, while characters stay simple. Every location gets dressing at three depths: foreground, mid and background.
* Build props from `box3` / `prism` (3D, face-culled, shaded from the scene key) so they hold up from any camera.
* The kit includes `sedan`, `facade` (shopfront, awning, sign, lit windows, fire escape, blade sign), `streetTree`, `hydrant`, `parkingMeter`, `newsBox`, `chair` and `streetBeyond` (the full street seen through windows and doors).
* Text on world planes uses `planeText` / `onPlane`. Choose `u` so the text reads left to right from the viewer's side.
* Keep environment contrast and saturation below the characters', and never put dressing within 40cm of a lens.

## 4. Lighting

* Each location has a rig: a key direction and colour, shadow tint, rim light, cast-shadow
  strength and grade (`laundromat`, `street-night`, `pier-moon`).
* Character shading comes from the rig's key, converted to screen space for the current camera.
  The rim shows only when its source is behind the subject.
* Every actor and placed prop has a contact shadow that is offset away from the key.
* Background blur is capped at 4px. Environments stay detailed but lower in contrast than the characters.
* No additive glow on characters, no transparency on bodies, no blown highlights.

## 5. Quality control (every episode, before the full render)

1. Render the model sheet and confirm the guide lines match for all cast members.
2. Render a 5-second test scene covering a walk, a hand/prop interaction and a reaction close-up.
3. Inspect actual frames, both a contact sheet and full-resolution crops of feet, hands and props:
   * feet planted, no sliding or floating; shadows under each foot
   * hands meet the objects they hold; props never pop, clip or vanish
   * nothing intrudes near the lens; speaking characters framed properly
   * light direction consistent across cuts
4. Fix the issues found, re-render and re-inspect. A successful render is not a pass.
