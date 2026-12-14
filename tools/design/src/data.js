// The colorway spec of the single-standing unit (design basis CW-1 and CW-2, Dec 2026).
// Four parts change, each in one of six colors. Nothing else on the unit changes.
//
//   paint  = the color painted on the walls and on the front door
//   roof   = the nearest stock finish of the standing seam roof panel (that line has no mustard: Sierra Tan stands in)
//   awn    = the awning maker's own solid fabric nearest to that color, with the number printed on its card
//            (no pale blue, mint or orange solid: Aqua, Sage and Brick stand in; its Yellow is lighter than the mustard paint)

export const COLORS = [
  { id: 'blue',       paint: '#CDDFEB', en: 'Light blue',  es: 'Azul claro',  roof: { name: 'Slate Blue',   hex: '#5A8090' }, awn: { name: 'Aqua',   no: '314153', hex: '#60B9C4' } },
  { id: 'green',      paint: '#CBE0CB', en: 'Light green', es: 'Verde claro', roof: { name: 'Patina Green', hex: '#7C9C70' }, awn: { name: 'Sage',   no: '338775', hex: '#869B8C' } },
  { id: 'terracotta', paint: '#A6491A', en: 'Terracotta',  es: 'Terracota',   roof: { name: 'Terra Cotta',  hex: '#8F4235' }, awn: { name: 'Brick',  no: '338777', hex: '#8D413F' } },
  { id: 'white',      paint: '#F1EDE2', en: 'White',       es: 'Blanco',      roof: { name: 'Bone White',   hex: '#E4E6E2' }, awn: { name: 'White',  no: '314910', hex: '#E3E3E3' } },
  { id: 'mustard',    paint: '#C08A17', en: 'Mustard',     es: 'Mostaza',     roof: { name: 'Sierra Tan',   hex: '#A38F78', standIn: true }, awn: { name: 'Yellow', no: '338779', hex: '#DCBA43' } },
  { id: 'red',        paint: '#B5332A', en: 'Red',         es: 'Rojo',        roof: { name: 'Deep Red',     hex: '#A42A36' }, awn: { name: 'Red',    no: '314001', hex: '#B42730' } }
];
export const BY_ID = {};
COLORS.forEach(c => { BY_ID[c.id] = c; });

// mats: the model's material names each part paints. BLDG_trim is the downspouts and the thin joint battens, painted with the walls.
export const PARTS = [
  { id: 'walls',  mats: ['BLDG_body', 'BLDG_trim'], kind: 'paint' },
  { id: 'door',   mats: ['BLDG_door'],              kind: 'paint' },
  { id: 'roof',   mats: ['BLDG_roof'],              kind: 'roof' },
  { id: 'awning', mats: ['BBQ_fabric'],             kind: 'awn' }
];
export const PART_IDS = PARTS.map(p => p.id);

// The colorways of the photographs: 1 to 5 from design basis CW-2, 6 to 12 added with CW-3, each in its order.
export const PRESETS = [
  { n: 1, walls: 'blue',       door: 'terracotta', roof: 'white',   awning: 'mustard' },
  { n: 2, walls: 'white',      door: 'red',        roof: 'red',     awning: 'red' },
  { n: 3, walls: 'green',      door: 'mustard',    roof: 'green',   awning: 'white' },
  { n: 4, walls: 'terracotta', door: 'blue',       roof: 'blue',    awning: 'blue' },
  { n: 5, walls: 'mustard',    door: 'white',      roof: 'mustard', awning: 'green' },
  { n: 6, walls: 'white',      door: 'blue',       roof: 'blue',    awning: 'blue' },
  { n: 7, walls: 'green',      door: 'terracotta', roof: 'white',   awning: 'terracotta' },
  { n: 8, walls: 'blue',       door: 'mustard',    roof: 'blue',    awning: 'white' },
  { n: 9, walls: 'white',      door: 'mustard',    roof: 'white',   awning: 'mustard' },
  { n: 10, walls: 'terracotta', door: 'green',     roof: 'green',   awning: 'green' },
  { n: 11, walls: 'red',       door: 'white',      roof: 'white',   awning: 'white' },
  { n: 12, walls: 'mustard',   door: 'blue',       roof: 'blue',    awning: 'blue' }
];
// The photo view repaints one of the five colorway renders it has masks for (design basis CW-2).
export const BASES = PRESETS.filter(p => p.n <= 5);
export const DEFAULT = PRESETS[0];

// The colors parts that never change are drawn in (the mini house and the photo-free fallback use them too).
export const FIXED = { wood: '#7d5239', fascia: '#363c43', window: '#1b1d1f' };

// What a part shows for a color id: its swatch color and its name.
export function shown(partId, colorId, lang) {
  const c = BY_ID[colorId];
  if (!c) return null;
  if (partId === 'roof') return { hex: c.roof.hex, name: c.roof.name, standIn: !!c.roof.standIn };
  if (partId === 'awning') return { hex: c.awn.hex, name: c.awn.name, no: c.awn.no };
  return { hex: c.paint, name: lang === 'es' ? c.es : c.en };
}

// ---------------------------------------------------------------- the words
export const STR = {
  en: {
    doc_title: 'Design one: pick the colors of your Sidesuites ADU | Sidesuites',
    eyebrow: 'The Marcos · one bedroom',
    title: 'Design one',
    lede: 'Pick a color for the walls, the front door, the roof and the grill awning. Drag the model to walk around it, scroll to look closer.',
    lede_touch: 'Pick a color for the walls, the front door, the roof and the grill awning. Drag the model to walk around it, pinch to look closer.',
    presets_h: 'Start from a colorway',
    preset: n => 'Colorway ' + n,
    preset_aria: (n, d) => 'Colorway ' + n + ': ' + d,
    mix: 'Your own mix',
    part_walls: 'Walls', part_door: 'Front door', part_roof: 'Roof', part_awning: 'Grill awning',
    show_part: p => 'Show the ' + p.toLowerCase(),
    note_walls: 'The painted wall panels and the downspouts.',
    note_door: 'The paint on the front door. Its frosted glass stays.',
    note_roof: 'The stock finishes of the standing seam roof. That line has no mustard, so Sierra Tan stands in for it.',
    note_awning: 'The awning maker’s own solid fabrics, with the fabric number. It has no pale blue, mint or orange, so Aqua, Sage and Brick stand in, and its Yellow is lighter than the mustard paint.',
    standin: 'closest to mustard',
    sum_h: 'Your Sidesuites ADU',
    sum_paint: n => n + ' paint',
    sum_roof: n => n + ' standing seam',
    sum_awn: (n, no) => n + ' fabric ' + no,
    swatch_aria: (part, name) => part + ': ' + name,
    share: 'Share this design', copied: 'Link copied', copy_fail: 'Copy the address bar to share',
    save: 'Save a picture',
    cta_wait: 'Join the waitlist', cta_walk: 'Walk through it',
    fixed_h: 'Always the same',
    fixed: 'The wood-look panels and joint boards, the black window frames and the charcoal fascia are the same on all Sidesuites.',
    fine: 'Screen colors are approximate: we confirm paint, roof and fabric from physical samples before anything is ordered. The model is The Marcos, our one-bedroom, without a porch; the yard is a stand-in.',
    views_aria: 'Jump to a view',
    v_front: 'Front', v_corner: 'Corner', v_grill: 'Grill side', v_back: 'Back', v_ac: 'A/C side', v_above: 'Above',
    zoom_in: 'Zoom in', zoom_out: 'Zoom out', reset: 'Back to the front',
    hint_mouse: 'Drag to spin around · Scroll to zoom', hint_touch: 'Drag to spin · Pinch to zoom',
    canvas_aria: 'The Marcos in 3D, in your colors. Drag to spin around it, scroll or pinch to zoom. Arrow keys spin, plus and minus zoom.',
    canvas_aria_embed: 'The Marcos in 3D, in your colors. Drag to spin around it; click it, then scroll to zoom, or pinch. Arrow keys spin, plus and minus zoom.',
    loading: 'Loading the 3D model', load_fail: 'The 3D model did not load. Check the connection and reload the page.',
    no3d: n => 'No 3D in this browser. Here is Colorway ' + n + ', the closest to your colors: a Sidesuites render.',
    lede_no3d: 'Pick a color for the walls, the front door, the roof and the grill awning. The picture shows them on our photo-real render of The Marcos.',
    lede_fallback: 'Pick a color for the walls, the front door, the roof and the grill awning. The picture shows the closest of our colorways.',
    stage_aria: '3D model',
    tip_change_mouse: 'Click to change', tip_change_touch: 'Tap to change',
    tip_fixed: 'Same on all Sidesuites',
    fx_wood: 'Wood-look panels', fx_frames: 'Black window frames', fx_glass: 'Windows', fx_doorglass: 'Door glass',
    fx_fascia: 'Charcoal fascia', fx_soffit: 'Soffit', fx_grill: 'Grill station', fx_case: 'Awning case', fx_ac: 'Outdoor A/C unit',
    fx_concrete: 'Concrete', fx_meter: 'Electric meter', fx_joints: 'Panel joints', fx_lights: 'Lights', fx_fixtures: 'Fixtures',
    lang_btn: 'ES', lang_aria: 'ES, cambiar a español',
    menu_aria: 'Menu', nav_aria: 'Main', brand_aria: 'Sidesuites, home',
    nav_home: 'The home', nav_price: 'Price', nav_lending: 'Lending', nav_team: 'Team', nav_guides: 'Guides',
    nav_walk: 'Walk through', nav_wait: 'Join the waitlist', nav_cta: 'Check my lot',
    skip: 'Skip to the colors',
    photo_alt: n => 'Colorway ' + n + ' of the Sidesuites one-bedroom, a Sidesuites render',
    // inside the home page (/design/?embed=1)
    lede_embed: 'Pick a color for the walls, the front door, the roof and the grill awning.',
    hint_embed_mouse: 'Drag to spin around · Click the model, then scroll to zoom', hint_embed_touch: 'Swipe sideways to spin · Pinch to zoom',
    coop: 'Click the model, then scroll to zoom',
    full: 'Full screen', full_aria: 'Open Design one full screen',
    tabs_aria: 'Parts to color',
    tab_walls: 'Walls', tab_door: 'Door', tab_roof: 'Roof', tab_awning: 'Awning',
    // the photo-real view (real.js)
    real_btn: 'Make it photo-real', real_back: 'Back to the 3D model',
    real_note: 'Your colors on our photo-real render of The Marcos, from three sides, in a moment.',
    real_making: 'Making your picture', real_fail: 'The picture did not load. Check the connection and try again.',
    real_fail_short: 'The picture did not load.', real_retry: 'Try again',
    real_wait: 'Your Sidesuites ADU, photo-real. Loading.',
    real_views_aria: 'Pick a side', a_front: 'Front corner', a_aerial: 'From above', a_back: 'Back corner',
    a_front_s: 'Front', a_aerial_s: 'Above', a_back_s: 'Back',
    a_of: { front: 'from the front corner', aerial: 'from above', back: 'from the back corner' },
    real_alt: (side, desc) => 'Your Sidesuites ADU ' + side + ': ' + desc + '. A Sidesuites render.',
    real_ready: side => 'Photo-real picture ' + side,
    real_save: 'Save this picture', real_3d: '3D',
    render_tag: 'Sidesuites render'
  },
  es: {
    doc_title: 'Diseña una: elige los colores de tu ADU Sidesuites | Sidesuites',
    eyebrow: 'The Marcos · un dormitorio',
    title: 'Diseña una',
    lede: 'Elige un color para las paredes, la puerta principal, el techo y el toldo de la parrilla. Arrastra el modelo para rodearlo y usa la rueda para acercarte.',
    lede_touch: 'Elige un color para las paredes, la puerta principal, el techo y el toldo de la parrilla. Arrastra el modelo para rodearlo y pellizca para acercarte.',
    presets_h: 'Empieza con una combinación',
    preset: n => 'Combinación ' + n,
    preset_aria: (n, d) => 'Combinación ' + n + ': ' + d,
    mix: 'Tu propia mezcla',
    part_walls: 'Paredes', part_door: 'Puerta principal', part_roof: 'Techo', part_awning: 'Toldo de la parrilla',
    show_part: p => 'Ver ' + (p === 'Paredes' ? 'las paredes' : p === 'Puerta principal' ? 'la puerta principal' : p === 'Techo' ? 'el techo' : 'el toldo de la parrilla'),
    note_walls: 'Los paneles pintados de las paredes y los bajantes.',
    note_door: 'La pintura de la puerta principal. Su vidrio esmerilado no cambia.',
    note_roof: 'Los acabados de fábrica del techo metálico de junta alzada. Esa línea no tiene mostaza, así que Sierra Tan la sustituye.',
    note_awning: 'Las telas lisas del propio fabricante del toldo, con su número. No tiene azul pálido, menta ni naranja, así que Aqua, Sage y Brick los sustituyen, y su Yellow es más claro que la pintura mostaza.',
    standin: 'lo más cercano a mostaza',
    sum_h: 'Tu ADU Sidesuites',
    sum_paint: n => 'Pintura ' + ({ Blanco: 'blanca', Rojo: 'roja' }[n] || n.toLowerCase()),
    sum_roof: n => n + ', junta alzada',
    sum_awn: (n, no) => 'Tela ' + n + ' ' + no,
    swatch_aria: (part, name) => part + ': ' + name,
    share: 'Comparte este diseño', copied: 'Enlace copiado', copy_fail: 'Copia la barra de direcciones para compartir',
    save: 'Guarda una imagen',
    cta_wait: 'Únete a la lista de espera', cta_walk: 'Recórrela',
    fixed_h: 'Siempre igual',
    fixed: 'Los paneles con aspecto de madera y sus listones, los marcos negros de las ventanas y la fascia color carbón son iguales en todas las Sidesuites.',
    fine: 'Los colores en pantalla son aproximados: confirmamos la pintura, el techo y la tela con muestras físicas antes de pedir nada. El modelo es The Marcos, nuestra casa de un dormitorio, sin porche; el patio es ilustrativo.',
    views_aria: 'Ir a una vista',
    v_front: 'Frente', v_corner: 'Esquina', v_grill: 'Lado de la parrilla', v_back: 'Atrás', v_ac: 'Lado del A/C', v_above: 'Desde arriba',
    zoom_in: 'Acercar', zoom_out: 'Alejar', reset: 'Volver al frente',
    hint_mouse: 'Arrastra para girar · Rueda para acercar', hint_touch: 'Arrastra para girar · Pellizca para acercar',
    canvas_aria: 'The Marcos en 3D, con tus colores. Arrastra para girar a su alrededor; usa la rueda o pellizca para acercar. Las flechas giran, más y menos acercan.',
    canvas_aria_embed: 'The Marcos en 3D, con tus colores. Arrastra para girar a su alrededor; haz clic en él y luego usa la rueda para acercar, o pellizca. Las flechas giran, más y menos acercan.',
    loading: 'Cargando el modelo 3D', load_fail: 'El modelo 3D no cargó. Revisa la conexión y vuelve a cargar la página.',
    no3d: n => 'Sin 3D en este navegador. Esta es la Combinación ' + n + ', la más parecida a tus colores: un render de Sidesuites.',
    lede_no3d: 'Elige un color para las paredes, la puerta principal, el techo y el toldo de la parrilla. La imagen los muestra en nuestro render fotorrealista de The Marcos.',
    lede_fallback: 'Elige un color para las paredes, la puerta principal, el techo y el toldo de la parrilla. La imagen muestra la más parecida de nuestras combinaciones.',
    stage_aria: 'Modelo 3D',
    tip_change_mouse: 'Haz clic para cambiar', tip_change_touch: 'Toca para cambiar',
    tip_fixed: 'Igual en todas las Sidesuites',
    fx_wood: 'Paneles con aspecto de madera', fx_frames: 'Marcos negros de las ventanas', fx_glass: 'Ventanas', fx_doorglass: 'Vidrio de la puerta',
    fx_fascia: 'Fascia color carbón', fx_soffit: 'Plafón del alero', fx_grill: 'Estación de parrilla', fx_case: 'Caja del toldo', fx_ac: 'Unidad exterior del A/C',
    fx_concrete: 'Concreto', fx_meter: 'Medidor eléctrico', fx_joints: 'Juntas de los paneles', fx_lights: 'Luces', fx_fixtures: 'Accesorios',
    lang_btn: 'EN', lang_aria: 'EN, switch to English',
    menu_aria: 'Menú', nav_aria: 'Principal', brand_aria: 'Sidesuites, inicio',
    nav_home: 'La casa', nav_price: 'Precio', nav_lending: 'Financiamiento', nav_team: 'Equipo', nav_guides: 'Guías',
    nav_walk: 'Recórrela', nav_wait: 'Lista de espera', nav_cta: 'Revisa mi lote',
    skip: 'Saltar a los colores',
    photo_alt: n => 'Combinación ' + n + ' de la Sidesuites de un dormitorio, un render de Sidesuites',
    lede_embed: 'Elige un color para las paredes, la puerta principal, el techo y el toldo de la parrilla.',
    hint_embed_mouse: 'Arrastra para girar · Haz clic en el modelo y usa la rueda para acercar', hint_embed_touch: 'Desliza de lado para girar · Pellizca para acercar',
    coop: 'Haz clic en el modelo y usa la rueda para acercar',
    full: 'Pantalla completa', full_aria: 'Abrir Diseña una en pantalla completa',
    tabs_aria: 'Partes para colorear',
    tab_walls: 'Paredes', tab_door: 'Puerta', tab_roof: 'Techo', tab_awning: 'Toldo',
    real_btn: 'Hazla fotorrealista', real_back: 'Volver al modelo 3D',
    real_note: 'Tus colores en nuestro render fotorrealista de The Marcos, desde tres lados, en un momento.',
    real_making: 'Preparando tu imagen', real_fail: 'La imagen no cargó. Revisa la conexión e inténtalo de nuevo.',
    real_fail_short: 'La imagen no cargó.', real_retry: 'Reintentar',
    real_wait: 'Tu ADU Sidesuites, fotorrealista. Cargando.',
    real_views_aria: 'Elige un lado', a_front: 'Esquina del frente', a_aerial: 'Desde arriba', a_back: 'Esquina de atrás',
    a_front_s: 'Frente', a_aerial_s: 'Arriba', a_back_s: 'Atrás',
    a_of: { front: 'desde la esquina del frente', aerial: 'desde arriba', back: 'desde la esquina de atrás' },
    real_alt: (side, desc) => 'Tu ADU Sidesuites ' + side + ': ' + desc + '. Un render de Sidesuites.',
    real_ready: side => 'Imagen fotorrealista ' + side,
    real_save: 'Guarda esta imagen', real_3d: '3D',
    render_tag: 'Render de Sidesuites'
  }
};

// The model's fixed materials, named for the hover label.
export function fixedKey(mat) {
  if (mat === 'BLDG_wood_v' || mat === 'BLDG_wood_h') return 'fx_wood';
  if (mat === 'BLDG_black') return 'fx_frames';
  if (mat === 'BLDG_glass') return 'fx_glass';
  if (mat === 'BLDG_frost') return 'fx_doorglass';
  if (mat === 'BLDG_dark') return 'fx_fascia';
  if (mat === 'BLDG_soffit') return 'fx_soffit';
  if (mat === 'BBQ_case') return 'fx_case';
  if (mat === 'BLDG_odu') return 'fx_ac';
  if (mat === 'BLDG_slab' || mat === 'BBQ_pad') return 'fx_concrete';
  if (mat === 'BLDG_meter') return 'fx_meter';
  if (mat === 'BLDG_groove') return 'fx_joints';
  if (mat === 'BLDG_glow') return 'fx_lights';
  if (mat.indexOf('BBQ_') === 0) return 'fx_grill';
  return 'fx_fixtures';
}

// A small drawing of the unit from its front corner, in a colorway: the roof, the walls, the door and the awning.
export function miniHouse(s) {
  const w = BY_ID[s.walls].paint, d = BY_ID[s.door].paint, r = BY_ID[s.roof].roof.hex, a = BY_ID[s.awning].awn.hex;
  // two-point view: the long (grill) side recedes to the left, the door end to the right, as in the front-corner photographs
  return '<svg class="mini" viewBox="0 0 70 44" aria-hidden="true" focusable="false">' +
    '<path d="M3 13.2 44 10.4 67 9.4 26 8.2Z" fill="' + r + '" stroke="rgba(20,40,62,.3)" stroke-width=".5" stroke-linejoin="round"/>' +
    '<path d="M3 13.2 44 10.4V14L3 16.6Z" fill="' + FIXED.fascia + '"/>' +
    '<path d="M44 10.4 67 9.4V13L44 14Z" fill="' + FIXED.fascia + '"/>' +
    '<path d="M4 16.6 44 14V40L4 37.5Z" fill="' + w + '"/>' +
    '<path d="M44 14 66 13V38.5L44 40Z" fill="' + w + '"/>' +
    '<path d="M44 14 58 13.4V39.1L44 40Z" fill="' + FIXED.wood + '"/>' +
    '<path d="M46.5 19.5 51 19.3V39.5L46.5 39.8Z" fill="' + d + '"/>' +
    '<path d="M53 19.4 57 19.2V26.8L53 27Z" fill="' + FIXED.window + '"/>' +
    '<path d="M4 16.6 44 14V40L4 37.5ZM44 14 66 13V38.5L44 40Z" fill="none" stroke="rgba(20,40,62,.28)" stroke-width=".6" stroke-linejoin="round"/>' +
    '<path d="M12 18.2 28 17.2 27 23.6 8.5 25.2Z" fill="' + a + '" stroke="rgba(20,40,62,.35)" stroke-width=".5" stroke-linejoin="round"/>' +
    '</svg>';
}
