'use strict';
/* ============================== SERIES CAST ==============================
   Every character is the MASTER model (engine/character.js) plus kits.
   Allowed differences: hair style, top, facial hair, age details, palette,
   name tag, resting lid. NEVER proportions, head shape, eyes, nose, hands.
   To add a character: copy a block, pick existing kits (or add a new kit to
   the wardrobe in character.js), choose colours. Keep the seed fixed forever:
   it drives the character's hand-drawn wobble, blink rhythm and idle noise. */
defineCharacter('priya', {
  seed: 3, hairStyle: 'bun', top: 'polo-apron', age: 'adult', brows: 'fine', lashes: true, tag: 'PRIYA', lid: .8,
  shoeStyle: 'sneaker',
  palette: {
    skin: '#fbf8f3', skinSh: 'rgba(170,96,80,0.22)',
    hair: '#5a321d', hairDk: '#3a1e10', hairHi: 'rgba(196,128,82,0.55)',
    shirt: '#2e958f', shirtDk: '#1f6d69', apron: '#3b4a55', apronDk: '#28343c',
    pants: '#36435e', pantsDk: '#252f45', shoe: '#efe9df', shoeDk: '#a54a3a',
  },
});
defineCharacter('old', {
  seed: 11, hairStyle: 'flatcap-tufts', top: 'cardigan', age: 'senior', brows: 'bushy', facial: 'mustache', lid: .74,
  shoeStyle: 'leather',
  palette: {
    skin: '#faf7f2', skinSh: 'rgba(160,96,80,0.24)',
    hair: '#d8d3cc', hairDk: '#9d968d', hairHi: 'rgba(255,255,255,0.5)',
    cap: '#5b616b', capDk: '#41464e', shirt: '#ece2c8', card: '#33466d', cardDk: '#223150',
    pants: '#6b655a', pantsDk: '#4b463e', shoe: '#5a3826', shoeDk: '#3a2216',
    browCol: '#6e6760', browHi: '#e7e2da', facialCol: '#a39b91', browEl: .23,
  },
});

/* ---------- The Simulation Error ---------- */
defineCharacter('narrator', {          // the protagonist ("I")
  seed: 21, hairStyle: 'short', top: 'tee', age: 'adult', brows: 'fine', lid: .8, shoeStyle: 'sneaker',
  palette: {
    skin: '#fbf8f3', skinSh: 'rgba(160,100,90,0.2)',
    hair: '#4a3324', hairDk: '#2b1d14', hairHi: 'rgba(180,130,90,.4)', browCol: '#2b1d14',
    shirt: '#8c939c', shirtDk: '#6b727b', pants: '#3b3f48', pantsDk: '#2a2d34', shoe: '#e6e2d9', shoeDk: '#9aa0a8',
  },
});
defineCharacter('coffee', {            // the woman who drops her coffee at 8:42
  seed: 33, hairStyle: 'bob', top: 'coat', age: 'adult', brows: 'fine', lid: .82, shoeStyle: 'leather',
  palette: {
    skin: '#fbf8f3', skinSh: 'rgba(160,100,90,0.2)',
    hair: '#2c2321', hairDk: '#181211', hairHi: 'rgba(120,100,90,.4)', browCol: '#181211',
    coat: '#c39a6b', coatDk: '#8f6a43', shirt: '#b8453a', pants: '#2f3241', pantsDk: '#212331', shoe: '#3a2a24', shoeDk: '#22180f',
  },
});
defineCharacter('helper', {            // the man who helps her, every time
  seed: 45, hairStyle: 'short', top: 'suit', age: 'adult', brows: 'fine', facial: 'glasses', lid: .78, shoeStyle: 'leather',
  palette: {
    skin: '#fbf8f3', skinSh: 'rgba(160,100,90,0.2)',
    hair: '#6f6c69', hairDk: '#4a4846', hairHi: 'rgba(220,220,220,.4)', browCol: '#3a3836', frameCol: '#1d1512',
    jacket: '#4a505b', shirt: '#f1efe9', tie: '#7a2a2e', pants: '#3f444e', pantsDk: '#2c3038', shoe: '#2a201c', shoeDk: '#160f0c',
  },
});

/* ---------- series lead (stick build): smug, hi-vis vest, handlebar mustache ---------- */
defineCharacter('vest', {
  seed: 57, build: 'stick', hairStyle: 'messy', top: 'vest-bean', age: 'adult', facial: 'handlebar-goatee', lid: .5, lidLine: .06,
  torsoLen: 1.45, bodyW: 1.12, hipW: .2, shoulderW: .56, neckLen: 0, headUp: .78, limbW: .1, armW: .085,
  browArch: .07, browHalf: .2, browW: .055, browEl: .34, eyeAz: .4, eyeEl: .06, eyeRx: .14, eyeRy: .14, mouthEl: -.47, mouth: 'smirk', mouthK: .9, handK: 1,
  palette: {
    skin: '#fbf8f3', skinSh: 'rgba(160,100,90,0.2)', handCol: '#1b1513', handLine: '#2e2522',
    hair: '#3b2618', hairDk: '#1f130b', hairHi: 'rgba(180,130,90,.4)', browCol: '#1d1512', facialCol: '#3e2718',
    shirt: '#2b2a2d', shirtDk: '#1c1b1e', vest: '#f2c12e', vestDk: '#b98c10',
    pants: '#1b1513', pantsDk: '#1b1513', shoe: '#1b1513', shoeDk: '#1b1513',
  },
});
