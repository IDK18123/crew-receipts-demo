'use strict';
/* Model sheet: every cast member from the MASTER model in the standard views,
   at one scale on one ground line, plus an expression row. Rendered via
   one-sock.html?sheet to QC consistency (heights, eye lines, limb widths). */
function modelSheet(t) {
  setLight({ x: -.55, y: -.83 });
  RIM = { x: .8, y: -.6, color: 'rgba(150,190,255,.3)', w: 5 };
  g.fillStyle = '#efe6d6'; g.fillRect(0, 0, W, H);
  texFill(rect(0, 0, W, H), TEX.paper, .5, {});
  const views = [['FRONT', VIEW.front], ['3/4', VIEW.threeQuarter], ['SIDE', VIEW.side], ['3/4 BACK', VIEW.backThreeQuarter], ['REAR', VIEW.rear]];
  const cast = Object.keys(CHARS), s = 46, colW = W / views.length;
  g.font = '800 26px Inter'; g.textAlign = 'center'; g.fillStyle = '#3a2a22';
  g.fillText('SERIES MODEL SHEET — MASTER MODEL v3', W / 2, 60);
  cast.forEach((id, row) => {
    const gy = 470 + row * 470;
    // guide lines: ground, hip, shoulder, eye line, head top (identical for everyone)
    const lines = [[0, 'ground'], [HIP_H, 'hip'], [HIP_H + MASTER.torso.len + .2, 'shoulder'], [HIP_H + MASTER.torso.len + MASTER.neck.len + 1.02, 'eyes'], [HIP_H + MASTER.torso.len + MASTER.neck.len + 2.06, 'top']];
    for (const [h, lb] of lines) { g.fillStyle = 'rgba(60,40,30,.25)'; g.fillRect(0, gy - h * s, W, 2); g.font = '600 16px Inter'; g.textAlign = 'left'; g.fillText(lb, 8, gy - h * s - 5); }
    g.font = '800 24px Inter'; g.textAlign = 'left'; g.fillStyle = '#3a2a22'; g.fillText(id.toUpperCase(), 8, gy - 330);
    views.forEach(([lb, by], i) => {
      const x = colW * (i + .5);
      drawChar(id, { x, y: gy, s, by, ce: .1, idle: 0, breath: 0 }, { noBlink: true, lid: CHARS[id].lid }, 0);
      if (row === 0) { g.font = '700 20px Inter'; g.textAlign = 'center'; g.fillStyle = '#3a2a22'; g.fillText(lb, x, 110); }
    });
  });
  // expression row
  const ex = [['neutral', {}], ['smile', { mouth: 'smile', eyes: 'happy', blush: .35 }], ['curious', { bB: 1.4, aA: -.3, mouth: 'smirk', look: { x: -.8, y: .2 } }],
    ['surprised', { b: 1.6, lid: 1, mouth: 'o', mo: .8 }], ['sad', { a: .8, lid: .55, mouth: 'frown', look: { x: 0, y: -1 } }], ['talk', { mouth: 'talk', mo: .6, b: .4 }]];
  cast.forEach((id, row) => {
    ex.forEach(([lb, E], i) => {
      const x = W / ex.length * (i + .5), y = 1500 + row * 230;
      drawChar(id, { x, y: y + 300, s: 70, by: .35, ce: .08, noLegs: true, noShadow: true, idle: 0, breath: 0 }, Object.assign({ noBlink: true }, E), 0);
      if (row === 0) { g.font = '700 18px Inter'; g.textAlign = 'center'; g.fillStyle = '#3a2a22'; g.fillText(lb, x, 1355); }
    });
  });
}
