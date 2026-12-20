// Street walk test shot: the protagonist walks toward camera along the sidewalk, stops in front of the café,
// glances at the street (something is off), and looks back. Camera matches build_street.py (Blender).
(() => {
  const FL = 15;                                     // sidewalk top, cm
  const MARK = b2e([3.1, -2.0, 0]), START = b2e([8.7, -1.85, 0]);
  const nar = new Actor('narrator', { pos: [START[0], START[2]], heading: Math.atan2(MARK[0] - START[0], MARK[2] - START[2]), floor: FL });
  nar.walk(0.25, [MARK[0], MARK[2]], { speed: 104, step: 52, endHeading: Math.PI - 0.38 });
  nar.look(-10, b2e([-1.6, -3.05, 1.42]), { head: .35 });           // eyes ahead, toward camera
  nar.look(6.15, b2e([3.5, -9.0, 1.3]), { head: .85 });              // the street: something caught his attention
  nar.look(7.55, b2e([-1.6, -3.05, 1.42]), { head: .6, slow: true }); // back to us
  nar.face(-10, { lid: .8, mouth: 'neutral' });
  nar.face(6.2, { lid: .9, b: .2 }, .25);
  nar.face(7.6, { lid: .72, b: -.1, mouth: 'flat' }, .5);              // uneasy
  window.SHOT = { duration: 9.0, cam: { pos: [-1.6, -3.05, 1.42], target: [9.0, -2.2, 2.35], f: 1800 }, actors: [nar] };
})();
