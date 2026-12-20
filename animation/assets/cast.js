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
