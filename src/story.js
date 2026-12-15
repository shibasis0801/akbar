// Fictional scenes, keyed to physical places. Nobody has to visit them in order.
export const places = [
  ['Lake steps', -1, 49.4, 0, 0.078, 'Water and timber'],
  ['Cloth market', -0.66, 39.98, 0.47, 0, 'The awning'],
  ['Money changer', -8.9, 35.43, 0.12, -0.17, 'Weighing silver'],
  ['Imperial workshop', 9.1, 23.58, -1.34, -0.08, 'The painters'],
  ['Anup Talao', 6.65, 17.25, 0.66, 0.088, 'The four bridges'],
  ['Panch Mahal', -16.5, -15.6, 0.78, 0.27, 'Two brothers'],
  ['Columned hall', -1.14, -28.6, 0.31, 0.043, 'An argument over a picture'],
  ['Mosque court', -35.12, -0.78, 1.57, 0.11, 'A quiet passage'],
  ['Audience pavilion', 31.35, -1.31, -1.63, 0.097, 'A petition'],
  ['Upper terrace', -23.41, -21.7, -2.34, -0.32, 'Over the roofs of Sikri'],
  ['Pachisi court', 0.2, -17.66, 0, -0.507, 'A race with cowries'],
  ['Jodha Bai’s Palace', -44.07, 29.25, 1.406, 0.106, 'The blue-tiled court'],
]
export const times = [
  ['Dawn', 0.034, 'A song on the lake'],
  ['Morning', 0.269, 'The market opens'],
  ['Afternoon', 0.548, 'Light in the workshop'],
  ['Sunset', 0.798, 'The twelve candles'],
  ['Night', 0.974, 'A quieter city'],
]
export function hourName(h) {
  return h < 0.14
    ? 'Dawn'
    : h < 0.43
      ? 'Morning'
      : h < 0.696
        ? 'Afternoon'
        : h < 0.89
          ? 'Sunset'
          : 'Night'
}
export function area(x, z) {
  if (x <= -37.52 && z > 16.95 && z < 39.05) return 'Jodha Bai’s Palace'
  if (x < -31.7 && z >= 17 && z <= 39) return 'Palace forecourt'
  if (z > 48.1) return 'Lake steps'
  if (z > 29.4 && x < -16) return 'Caravanserai'
  if (z > 29.4) return x < -7 ? 'Money changer' : 'Cloth market'
  if (x < -6.05 && x > -11.18 && z > 20.3 && z < 26.9) return 'Flower arcade'
  if (z > 18.9 && x > 6.8 && x < 21.4 && z < 28) return 'Imperial workshop'
  if (x < -34) return 'Mosque court'
  if (x > 28) return 'Audience pavilion'
  if (z < -26.6 && Math.abs(x) < 8.2) return 'Columned hall'
  if (z < -12.6 && x < -15.09) return 'Panch Mahal'
  if (z > 24.7 && x < -19) return 'Elephant Gate'
  if (z > 23.2) return 'Palace gate'
  if (Math.abs(z + 21.31) < 4.16 && Math.abs(x) < 3.58) return 'Pachisi court'
  if (Math.abs(x) < 19.2 && Math.abs(z) < 21.24) return 'Anup Talao'
  if (z < -20) return 'North court'
  return 'Palace arcade'
}
export const readings = {
  start: [
    ['Yusuf · Singer', 'Let me have one more try at the high note.'],
    ['Boatman', 'Shall I come in with you?'],
    ['Yusuf · Singer', 'Have mercy on me. I nearly had it that time.'],
    ['Your master’s words', 'One page for Sikri. You choose where I look first.'],
  ],
  boat: [
    ['Boatman', 'You draw for the emperor?'],
    ['Boatman', 'Leave this patch out of the drawing, then. I told my wife I’d mended it.'],
  ],
  dye: [['Reva · Dyer', 'Give it air. The blue comes up as you watch.']],
  grind: [['Zohra · Colourist', 'A little gold. Keep some for the water.']],
  gift: [['Zohra · Colourist', 'Here, by the window. You can see both our names from the door.']],
  pigeons: [['Pigeon keeper', 'Watch the white one. She always brings the others home.']],
  cloth: [
    ['Reva · Dyer', 'He wants the indigo by morning.'],
    ['Reva · Dyer', 'I want the silver he promised for the last lot. See which of us waits longer.'],
  ],
  printer: [
    ['Karim · Printer', 'My father carved this block. See the break in the vine?'],
    ['Karim · Printer', 'I find it on cloth that comes back to me from across the sea.'],
    ['Karim · Printer', 'Here. Take an impression for the edge of your page.'],
  ],
  high: [
    ['Karim · Printer', 'Higher. There. Mind the top bale!'],
    ['Yusuf · Singer', 'I’ll take the arcade. The stone sings half the note for me.'],
  ],
  low: [
    ['Karim · Printer', 'That knot will hold. Tell the cart to go round.'],
    ['Yusuf · Singer', 'Bring the drum into the shade. We can stay.'],
  ],
  holi: [
    ['Gauri · Garland maker', 'Hasan, that bowl of colour is for the emperor’s Holi.'],
    ['Hasan · Dyer', 'Then he’ll have to take my sleeve as well.'],
  ],
  templeCloth: [
    ['Hasan · Dyer', 'Is this the red they wanted at Madan Mohan’s temple?'],
    ['Gauri · Garland maker', 'Yes. My brother will take it to Vrindavan tomorrow.'],
    ['Hasan · Dyer', 'Tell him my mother stitched the birds along the hem.'],
  ],
  pearls: [
    ['Pearl stringer', 'Hold this end. The two small pearls go beside the clasp.'],
    ['Pearl stringer', 'Now draw the thread through them twice. See how it disappears?'],
  ],
  saffron: [
    ['Spice seller', 'A pinch for the kitchens, and a pinch for the painters.'],
    ['Spice seller', 'Put a strand in warm water. You can watch the yellow run out of it.'],
  ],
  silver: [
    ['Money changer', 'I weighed that rupee here yesterday. How did you get it back so soon?'],
    ['Runner', 'You paid the dyer. She paid the carter. He sent me for change.'],
    ['Money changer', 'All that work, and I still owe you a dam.'],
  ],
  paint: [
    ['Zohra · Colourist', 'I kept the table by the window for us.'],
    ['Zohra · Colourist', 'You have filled my outlines for three years. Today I fill yours.'],
    ['Zohra · Colourist', 'Look around. Make a sketch of whatever holds your eye. One is enough.'],
  ],
  translation: [
    ['Sanskrit reader', 'In the Mahabharata, he has given his word. It binds him even now.'],
    ['Persian scribe', '“He kept his promise.” Four words, and you hear no cost in it.'],
    ['Sanskrit reader', 'Read me the line before it again.'],
    ['Persian scribe', 'The line where his mother asks him to stay?'],
    ['Sanskrit reader', 'Yes. Give the painter that moment.'],
  ],
  gathering: [
    ['Jesuit', 'When I look at this face, I remember the story my mother told me.'],
    [
      'Muslim jurist',
      'And when the painter gives him his own father’s face? What will a child remember then?',
    ],
    ['Pandit', 'You both speak as though we came to an image only to remember.'],
    ['Interpreter', 'He says the person who looks may also be—'],
    ['Jesuit', 'But I never said—'],
    ['In the circle', 'Akbar raises a hand, then turns an open palm towards the interpreter.'],
    ['Interpreter', 'Seen. The person who looks may also be seen.'],
    ['Muslim jurist', 'Then perhaps the painter owes us two portraits.'],
  ],
  brothers: [
    ['Jalal · Clerk', 'You came all this way. Come in with me.'],
    ['Hamid · His brother', 'I’ll serve him till I’m an old man. You know that.'],
    ['Jalal · Clerk', 'Then why turn back at the door?'],
    ['Hamid · His brother', 'Because you’re asking me to take my emperor as my spiritual guide.'],
    ['Hamid · His brother', 'I have a teacher. He still keeps a place for me on his floor.'],
    ['Jalal · Clerk', 'Wait for me here, then. We’ll walk home together.'],
  ],
  court: [
    [
      'Petitioner',
      'A hundred lengths of cotton for the court, and the storekeeper won’t pass the last six.',
    ],
    ['Clerk', 'Was the seal broken?'],
    ['Petitioner', 'Yes. At his request. So that he could look at the cloth.'],
  ],
  guest: [
    ['Traveller', 'I walked from the gate counting the steps I would need to find my way back.'],
    ['Traveller', 'Then a boy asked where I’d come from and I lost count.'],
  ],
  music: [
    ['Yusuf · Singer', 'Keep a little time with your hand. Four even taps.'],
    ['Yusuf · Singer', 'I’ll try to take the phrase a little further.'],
  ],
  encore: [['Yusuf · Singer', 'There. Did you hear it turn? I can reach the note from here.']],
  sunset: [
    ['Yusuf · Singer', 'Wait. There’s the last light.'],
    ['The song across the water', 'The phrase you heard on the lake finds its last note.'],
  ],
  evening: [
    ['An attendant', 'One light for each stand. Stand back a little and the water doubles them.'],
  ],
  finish: [
    ['Zohra · Colourist', 'You left someone out. Look down in the corner.'],
    ['Zohra · Colourist', 'There you are, drawing us.'],
  ],
}
export function encounter(w) {
  const { player: p, people } = w
  if (!people) return
  if (w.terrace) return ['descend', 'Return to the arcade']
  if (p.z > 51) return ['land', 'Step ashore']
  let best = 999,
    selected = null
  function near(x, z, name, label, reach = 2.95) {
    const dx = x - p.x,
      dz = z - p.z,
      d = Math.hypot(dx, dz)
    const dot = -(dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / Math.max(0.01, d)
    if (d > reach || (dot < -0.42 && d > 1.2)) return
    const score = d - 0.9 * dot
    if (score < best) {
      selected = [name, label]
      best = score
    }
  }
  const A = (person, ...args) => near(people[person].x, people[person].z, ...args)
  if (!w.visits.includes('dye')) near(-2.15, 43.81, 'dye', 'Dye the cotton', 2.86)
  if (w.visits.includes('paint') && !w.visits.includes('grind'))
    near(13.35, 25.41, 'grind', 'Grind gold for Zohra', 2.67)
  if (w.signed)
    near(18.38, 27.48, 'gift', w.exhibited ? 'Look at the finished page' : 'Hang your miniature', 3.23)
  A(
    'printer',
    w.tie ? 'printer' : 'tie',
    w.tie
      ? w.print
        ? 'Ask about the printed cloth'
        : 'Print a border with Karim'
      : 'Help tie the awning',
    3.9,
  )
  A('dyer', 'cloth', 'Listen to the dyer', 2.9)
  near(-3.88, 32.54, 'pearls', 'Study the pearl stringer’s work', 2.69)
  near(3.88, 32.54, 'saffron', 'Ask for a pinch of saffron', 2.69)
  near(-9.3, 33.45, 'silver', 'Weigh a square rupee', 3.1)
  // Both customs are off the painter’s route. Approach the platform from the east.
  if (p.x > -60 && !w.visits.includes('flower'))
    near(-60.09, 28, 'flower', 'Offer a flower to Krishna', 2.88)
  if (p.x > -8.96 && p.z > 20.3 && p.z < 23.6) {
    const ready = w.visits.includes('holi')
    near(
      -8.62,
      21.98,
      ready ? 'templeCloth' : 'holi',
      ready ? 'Ask about the red cloth' : 'Steep tesu flowers for Holi',
      2.73,
    )
  }
  A('reader', 'translation', 'Listen to the translation', 3.55)
  A('scribe', 'translation', 'Listen to the translation', 3.33)
  A('colourist', 'paint', 'Speak with Zohra', 2.98)
  near(13.8, 21.53, 'book', 'Lay out your page', 2.32)
  if (!w.visits.includes('paint') || w.visits.includes('grind'))
    near(13.8, 25.5, 'book', 'Lay out your page', 2.32)
  near(-3.6, -33.76, 'gathering', 'Stay for the debate', 5.85)
  if (p.x < -19 && p.x > -32.8 && p.z < -14.22 && p.z > -29.25)
    return ['ascend', 'Climb to the upper terrace']
  A('brother', 'brothers', 'Stay with the brothers', 4.76)
  A('clerk', 'brothers', 'Stay with the brothers', 3.15)
  A('guest', 'guest', 'Speak with the traveller')
  near(0, -21.31, 'pachisi', 'Play a round of Pachisi', 4.24)
  A('court', 'court', 'Hear the petition', 4.72)
  A('boatman', 'boat', 'Speak with the boatman', 3.16)
  A(
    'voice',
    w.hour > 0.696 ? 'sunset' : 'music',
    w.hour > 0.696 ? 'Hear the evening song' : 'Rehearse with Yusuf',
    3.18,
  )
  if (Math.max(Math.abs(p.x), Math.abs(p.z)) < 5.45)
    near(
      0,
      0,
      'ceremony',
      w.hour > 0.69 ? 'Relight the twelve candles' : 'Wait for the candle ceremony',
      6,
    )
  return selected
}
