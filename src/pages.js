import { offered } from './sensors.js'
import { places } from './story.js'
const paths = {
  jump: 'M4 19h16M12 15V3m-6 6 6-6 6 6',
  duck: 'M4 21h16M12 3v13M6 10l6 6 6-6',
  flip: 'M4 11a8 8 0 0 1 14-4l2 3m0-5v5h-5M20 13a8 8 0 0 1-14 4l-2-3m0 5v-5h5',
  focus: 'M3 12q9-14 18 0-9 14-18 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  gear: 'M4 7h8m4 0h4M4 17h3m4 0h9M16 7a2 2 0 1 1-4 0a2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
  left: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
  pause: 'M8 5v14M16 5v14',
  map: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',
  book: 'M12 6Q6 2 2 5v14q5-2 10 1 5-3 10-1V5q-5-3-10 1v14',
  pen: 'M4 21L17 4M6 18C7 7 11 3 21 2l-2 8-4 1 2 1c-2 4-4 5-11 6Z',
  oar: 'M5 4l15 15M2 7l5-5m4 14 5-5 6 7-4 4z',
  sprint:
    'M14 4a1.55 1.55 0 1 0 3 0 1.55 1.55 0 1 0-3 0M6 12l2-4 5-1 3 5 4 .5M13 8l-3 6 5 2 1 6M3 20l5-1 2-5',
  phones: 'M3 14v-2a9 9 0 1 1 18 0v2M3 13q0-1 1-1h3v8H5q-2 0-2-2ZM21 13q0-1-1-1h-3v8h2q2 0 2-2Z',
  sound: 'M3 9v6h4l5 4V5L7 9zM15 8q4 4 0 8M18 5q7 7 0 14',
  muted: 'M3 9v6h4l5 4V5L7 9zM16 9l6 6m0-6-6 6',
  full: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  back: 'M20 12H4m6-6-6 6 6 6',
}
export const icon = (name) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[name] + '"/></svg>'
export const button = (action, name, key = '') =>
  `<button data-action="${action}">${name}${key ? '<small>' + key + '</small>' : ''}</button>`
export const edge = (action, name, on = false) =>
  `<button data-action="${action}" class="linebtn ${on ? 'on' : ''}">${name}</button>`
export const back = (label = 'Back') =>
  `<button class="back" data-action="back">${icon('back')} ${label}</button>`
export const heading = (text, top = 'Akbar   ·   A Day in Sikri') =>
  `<span class="eyebrow">${top}</span><h2>${text}</h2>`
export const primary = (action, text) =>
  `<button class="imperial" data-action="${action}"><span>${text}</span></button>`
export const check = (k, label, on) =>
  `<label class="control">${label}<input type="checkbox" data-key="${k}" ${on ? 'checked' : ''}></label>`
export const slider = (k, label, min, max, value, step) =>
  `<label class="control">${label}<input type="range" data-key="${k}" min="${min}" max="${max}" value="${value}" step="${step}"></label>`
export const select = (k, label, values, val) =>
  `<label class="control">${label}<select data-key="${k}">${values.map(([v, n]) => '<option value="' + v + '" ' + (v == val ? 'selected' : '') + '>' + n + '</option>').join('')}</select></label>`
export function settings(o, playing) {
  return (
    heading('Settings & controls') +
    `<div class="split"><div>
 ${select(
   'quality',
   'Graphics',
   [
     ['7680', 'Maximum · 8K fixed'],
     ['speed', '120 FPS · Adaptive'],
     ['3840', '4K · 3,840 px'],
     ['1920', 'HD · 1,920 px'],
     ['auto', 'Auto · Frame rate'],
   ],
   o.quality,
 )}
 ${check('compact', playing ? 'Compact textures on restart' : 'Compact textures', o.compact)}
 ${matchMedia('(any-pointer:fine)').matches ? check('rawMouse', 'Raw mouse input', o.rawMouse) : ''}
 ${check('stayAwake', 'Keep screen awake during play', o.stayAwake)}
 ${slider('sensitivity', 'Look speed', 0.3, 2.5, o.sensitivity, 0.1)}
 ${slider('volume', 'Volume', 0, 1, o.volume, 0.05)}
 ${slider('music', 'Music', 0, 1, o.music, 0.05)}
 ${check('mute', 'Mute all sound', o.mute)}
 ${check('captions', 'Sound directions', o.captions)}
 ${check('motion', 'Walking movement', o.motion)}
 ${check('stats', 'Performance display', o.stats)}
 ${offered ? check('motionLook', 'Turn phone to look', o.motionLook) + check('tiltSteer', 'Tilt to steer the boat', o.tiltSteer) : ''}
 <p>Maximum draws at up to 7,680 pixels on the long edge with detailed figures, shadows and reflections. It stays fixed as the frame rate changes. Adaptive aims for 120 FPS by adjusting resolution with the workload. Frame rates depend on your hardware and display. Auto favours battery life.</p>
 </div><div><h3>Walking through Sikri</h3>
 <p><b>W A S D</b> to move, <b>Shift</b> to run, <b>Space</b> to jump and <b>C</b> to crouch. Click the scene to capture the mouse. You can also drag to look or use the arrow keys.</p>
 <p>Row with <b>W</b>, steer with <b>A/D</b>, pull harder with <b>R</b> or step ashore with <b>E</b>. On the terrace, press <b>R</b> to call the pigeons. <b>N</b> toggles the painter’s route.</p>
 <p>Hold right mouse to focus and scroll to zoom. <b>L</b> opens the flying camera. Use <b>Space / C</b> to rise or lower it.</p>
 <p><b>E</b> to interact, <b>F</b> to sketch, <b>B</b> for your book, <b>R</b> to tap the pulse. <b>M</b> opens the map, <b>T</b> changes the hour, <b>P</b> takes an 8K photograph, <b>G</b> shows frame times, <b>H</b> hides the display. <b>Esc</b> pauses or returns.</p>
 <p>At a craft bench, press <b>E</b> when the pointer crosses gold. In the Pachisi court, <b>E</b> throws and <b>1 / 2</b> moves a counter. The map also leads to the terrace and workshop.</p>
 <p>On touch, drag anywhere on the left to walk, push past the ring to run and swipe on the right to look. Hold the eye for a closer view. Pinch to zoom and tap twice to level the view. At the lake, steer on the left and tap the oar to row. On a controller, use both sticks, A to act, X to sketch, Y for the map, B to back out, right trigger to run and Start to pause.</p>
 <div class="flow"><span class="flip">${edge('flip', 'Flip landscape')}</span>${edge('fullscreen', 'Fullscreen')}${playing ? edge('photo', '8K photograph') : ''}</div></div></div>${back()}`
  )
}
const link = (url, label) =>
  '<a target="_blank" rel="noopener noreferrer" href="' + url + '">' + label + '</a>'
const ph = (slug, name) => link('https://polyhaven.com/a/' + slug, name)
const cleveland = (id, title) => link('https://www.clevelandart.org/art/' + id, title)
const met = (id, title) => link('https://www.metmuseum.org/art/collection/search/' + id, title)
export function credits() {
  return (
    back() +
    heading('Sources & credits', 'A Day in Sikri') +
    `
<p class="quote">A spring day assembled from many days in the early 1580s.</p>
<h3>What survives</h3>
<p>The pool, the four bridges, the stepped Panch Mahal and the central column are drawn from the surviving palace and published surveys. Our pool spans 29.26 metres. The other dimensions, road network, shore, working rooms, furnishings and colours are interpretive. The lake comes much closer to the court here. The upper terrace is reached by a scene transition.</p>
<p>${link('https://www.archnet.org/sites/2636', 'Anup Talao')} · ${link('https://next.archnet.org/sites/2652', 'Daulat Khana')} · ${link('https://archive.org/details/dli.csl.8679', 'E. W. Smith’s survey')} · ${link('https://commons.wikimedia.org/wiki/File:Anup_Talao-1.jpg', 'David Castor')} · ${link('https://commons.wikimedia.org/wiki/File:Fatehpur_Sikri_near_Agra,_Uttar_Pradesh.jpg', 'RndmCrs')} · ${link('https://commons.wikimedia.org/wiki/File:The_interior_of_the_so-called_Divan-i_Khas_in_the_palace_at_Fathpur_Sikri_-_British_Library_Add.Or.4854.jpg', 'Sita Ram')}</p>
<h3>The court and the city</h3>
<p>The painters, commission, weighing puzzle and dialogue are fictional. Collaborative manuscript work and the Persian translation of the Mahabharata inform the workshop. The discussion about images draws on interreligious debates. The original meeting place of the Ibadat Khana is disputed. Our columned hall is an imagined setting.</p>
<p>Akbar’s ideal of <i>sulh-i kull</i>, peace with all, appears in the shared work of the court. The brothers’ private conversation concerns imperial discipleship, often called Din-i Ilahi. It was a personal commitment among a small circle.</p>
<p>${link('https://www.vam.ac.uk/articles/the-arts-of-the-mughal-empire/', 'V&A · The imperial arts')} · ${link('https://searcharchives.bl.uk/catalog/032-003271913', 'British Library · Razmnama')} · ${link('https://www.cambridge.org/core/books/time-in-early-modern-islam/safavid-mughal-and-ottoman-empires/9D55F0A0262017473EC8A9A7ED86C508', 'Cambridge · Imperial piety')}</p>
<p>${link('https://franpritchett.com/00litlinks/abulfazl/ain_1_1_18.html', 'Abu’l Fazl')} describes twelve candles and a singer at sunset. Yusuf, the music and the staging beside Anup Talao were created for this chapter.</p>
<p>The cross of paving stones in the ${link('https://next.archnet.org/sites/6438', 'Pachisi Court')} inspired a short two-player race. The rules, location within the compressed city, pieces and scoring are inventions for this game. ${link('https://persian.packhum.org/text/000702051/6', 'Abu’l Fazl’s account of pigeons')} informed the flying display. The roost and flight paths are imagined.</p>
<h3>The palace and Holi</h3>
<p>Jodha Bai’s Palace is a popular name for the ${link('https://next.archnet.org/sites/2649', 'Shabistan-i Iqbal')}. We cannot securely identify a particular resident. We compressed the court, keeping its screened eastern approach, square tank and blue-tiled pavilions. The raised western hall may have served as a place of worship.</p>
<p>We imagined a household shrine there. The deity, the lamps and the flower offering are our interpretation. The painted image adapts ${met(448183, 'Krishna Holds Up Mount Govardhan to Shelter the Villagers of Braj')}, a page from a <i>Harivamsa</i> of about 1590–95, a little later than our story. The Metropolitan Museum of Art, Open Access, CC0.</p>
<p>${link('https://www.cambridge.org/core/books/time-in-early-modern-islam/safavid-mughal-and-ottoman-empires/9D55F0A0262017473EC8A9A7ED86C508', 'Stephen Blake')} describes Akbar celebrating Holi with his Rajput wives at Sikri in the 1580s. Gauri and Hasan make their colour with ${link('https://www.indiascienceandtechnology.gov.in/sites/all/themes/vigyan/pdf_file/newsletter_dreams_2047/2020/dream-march-2020-eng.pdf#page=9', 'tesu blossoms')}. The two artisans and the cloth they send to Vrindavan are fictional. A ${link('https://journals.sagepub.com/doi/pdf/10.1177/2348448919834794#page=5', '1565 imperial order')} granted tax-free land to Gopal Das, a priest of the Madan Mohan temple there.</p>
<h3>Stonecutters, merchants and painters</h3>
<p>Carved shafts, arch mouldings and bracket forms draw on ${link('https://www.archnet.org/sites/2656', 'Archnet · Panch Mahal')} and ${link('https://ccrtindia.gov.in/wp-content/uploads/2020/09/Pub_FatehpurSikri2.pdf', 'CCRT · Fatehpur Sikri drawings')}. The individual panels, colours, bridge inlays and stall arrangements are imagined. The stalls bring different trades together on a short walk.</p>
<p>The Metropolitan Museum of Art, Open Access (CC0). Patterns adapted from Gujarati printed cottons ${met(448524, '30.112.30')} and ${met(448525, '30.112.31')}, Iranian velvets with ${met(445692, 'flowers')}, ${met(452365, 'birds')} and ${met(452624, 'a scrolling vine')}, and a ${met(450393, 'medallion carpet')}. Textile fragments were cropped, recoloured and repeated. They suggest what traded goods might have looked like.</p>
<p>The Cleveland Museum of Art, Open Access (CC0). The painters’ table holds studies after ${cleveland('2013.293', 'a prince with flowers')}, ${cleveland('2013.302.a', 'a prince visiting a holy man')} and ${cleveland('1932.36', 'a Tarikh-i Alfi manuscript opening')}. These works date from about 1580 to 1595. The table imagines a working studio. See also ${link('https://www.metmuseum.org/essays/the-art-of-the-mughals-before-1600', 'The Art of the Mughals before 1600')}.</p>
<p>The changer’s till uses a detail of ${link('https://commons.wikimedia.org/wiki/File:Silver_Rupee_Akbar.jpg', 'Akbar’s silver rupee, AH 983')}, public domain via Wikimedia Commons. The coins are enlarged for play. The square piece on the balance is a separate model.</p>
<h3>Art & materials</h3>
<p>The Metropolitan Museum of Art, Open Access (CC0). ${met(448530, 'Printed cotton')}, ${met(452310, 'animal carpet')}, ${met(451959, 'Babur receiving a visitor')}, ${met(448470, 'a court audience')} and ${met(451317, 'a Razmnama page')}. Some paintings postdate the setting and appear here as studies. Public domain images via Wikimedia Commons include ${link("https://commons.wikimedia.org/wiki/File:Jesuits_at_Akbar's_court.jpg", 'Nar Singh, attributed')} and ${link('https://commons.wikimedia.org/wiki/File:Balchand._Akbar_inspecting_construction_for_his_new_capital_Fatehpur_Sikri,_Akbarnama,_1603-5,_Chester_Beatty_Library.jpg', 'Balchand · The building of Sikri')}.</p>
<p>Painted map, carved frieze designs and four miniature figures created with OpenAI ImageGen. The title opens on a live view of the playable city. A frame from the same camera covers loading. The painter’s studies use your own view, with ink outlines, pigment colours and gold borders.</p>
<p>${link('https://polyhaven.com/license', 'Poly Haven · CC0')}. Amal Kumar, ${ph('red_sandstone_pavement', 'pavement')}, ${ph('red_sandstone_tiles', 'tiles')}, ${ph('red_sandstone_wall', 'masonry')} and ${ph('clay_plaster', 'plaster')}. These are material analogues. Greg Zaal and Jarod Guest, ${ph('kloppenheim_06_puresky', 'sky')}. Rob Tuytel and Rico Cilliers, ${ph('island_tree_01', 'Island Tree 01')} and ${ph('island_tree_02', '02')}. Dimitrios Savva and Rico Cilliers, ${ph('weathered_brown_planks', 'wood')}. Colormass and Rico Cilliers, ${ph('rough_linen', 'linen')}. Rico Cilliers, ${ph('brass_pot_01', 'brass pot')}. Kuutti Siitonen, ${ph('wicker_basket_01', 'basket')}. Oliver Harries, ${ph('food_pomegranate_01', 'pomegranate')} and ${ph('wooden_bowl_01', 'bowl')}.</p>
<h3>Motion & sound</h3>
<p>Adapted touch controls, landscape stage, geometry, character shaders, animation, skin, tree views and audio processing from ${link('https://github.com/shibasis0801/konark', 'Konark · Landfall')}. ${link('https://static.makehumancommunity.org/mpfb/faq/can_i_sell_models.html', 'MakeHuman Community core assets')}, CC0. Facial movement from Mika Suominen’s ${link('https://static.makehumancommunity.org/assets/assetpacks/faceunits01.html', 'Faceunits 01')} and Visemes 01. Faces shaped with MPFB morph targets and detailed with CC0 skin maps from ${link('https://static.makehumancommunity.org/assets/assetpacks/skins01.html', 'CutOff3D · Indian Female Enhanced')} and ${link('https://static.makehumancommunity.org/assets/assetpacks/skins02.html', 'Mindfront · Middle Age African Male')}.</p>
<p>The data used in this project was obtained from ${link('https://mocap.cs.cmu.edu/', 'mocap.cs.cmu.edu')}. The database was created with funding from NSF EIA-0196217. Clips 07_01, 07_04, 113_21, 18_08, 19_08, 13_14 and 143_25.</p>
<p><i>The First Rain at Sikri</i> is an original instrumental for this game. Flute, harp, violin, viola and cello notes from ${link('https://github.com/sgossner/VSCO-2-CE', 'Versilian Studios Chamber Orchestra 2 · Community Edition')}, CC0. Recordings by Sam Gossner and Simon Dalzell, sample editing by Elan Hickler of Soundemote. Synthesised percussion, vowel tones, footsteps and page sounds. Field recordings via Freesound, CC0, edited and mixed. ${link('https://freesound.org/people/nickcase/sounds/552692/', 'nickcase · market')}, ${link('https://freesound.org/people/TimBahrij/sounds/234917/', 'TimBahrij · birds and water')}, ${link('https://freesound.org/people/Alex_hears_things/sounds/352356/', 'Alex_hears_things · shore')} and ${link('https://freesound.org/people/craigsmith/sounds/483355/', 'craigsmith · timber')}.</p>
<h3>Engine & typography</h3><p>${link('/THREE.txt', 'Three.js · MIT')} with WebGL 2 and Web Audio. Distant people and props simplified with ${link('https://github.com/zeux/meshoptimizer', 'meshoptimizer')} by Arseny Kapoulkine. Texture encoding with ${link('https://github.com/ARM-software/astc-encoder', 'Arm astcenc')}. ${link('/fonts/cinzel.txt', 'Cinzel')}, ${link('/fonts/cormorant-garamond.txt', 'Cormorant Garamond')} and ${link('/fonts/manrope.txt', 'Manrope')} under the SIL Open Font License. Your page and progress stay in this browser.</p>${back()}`
  )
}
export function mapPage(player) {
  const px = (x) => (x < -37 ? 106.59 + 3.17 * (x + 37) : 289 + 4.93 * x),
    py = (z) => 218 + Math.min(64, z) * (z > 0 ? 5.11 : 4.76)
  const stops = [
    [284, 479],
    [284, 413],
    [225, 380],
    [367, 327],
    [291, 218],
    [161, 100],
    [293, 67],
    [76, 211],
    [477, 215],
    [118, 61],
    [289, 117],
    [54, 361],
  ]
  const ink = places
    .map(([name], i) => {
      const [a, b] = stops[i]
      return `<g transform="translate(${a} ${b})" data-action="travel-${i}" tabindex="0" role="button" aria-label="${name}"><circle r="19" fill="transparent"/><circle class="pin" r="13.4" fill="#183832" stroke="#fbd998" stroke-width="2.2"/><text y="4.75" style="font:700 14px Manrope;fill:#fff2d4;stroke:none" text-anchor="middle">${i + 1}</text></g>`
    })
    .join('')
  return `<div class="split"><div class="letter"><svg class="map" viewBox="0 0 568 568" aria-label="Map of Sikri"><image width="568" height="568" href="/art/map.webp"/>${ink}<rect x="6" y="6" width="556" height="556" fill="none" stroke="#865730" stroke-width="3"/>
 <g transform="translate(${px(player.x)},${py(player.z)}) rotate(${(-player.yaw * 180) / Math.PI})" style="pointer-events:none"><path d="M0-15L9 10 0 6-9 10Z" stroke="#ffebbd" stroke-width="2.3" fill="#9b2118"/></g></svg></div><div>${heading('Sikri', 'Walk or travel directly')}<div class="menu">${places.map(([name, x, z, a, b, desc], i) => button('travel-' + i, i + 1 + '&nbsp; ' + name, desc)).join('')}</div>${back()}</div></div>`
}
