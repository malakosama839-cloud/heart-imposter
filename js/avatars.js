/* HEART IMPOSTER - procedural SVG portraits (no external image assets). */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};
  var uid = 0;

  var SKINS = ['#f6d2b8', '#efc09f', '#d9a273', '#b97a50', '#8a5739', '#f2c9a5'];
  var HAIRS = ['#1d1714', '#2f211a', '#4a2f20', '#0f1218', '#6b4a2f', '#9aa3b2', '#3a2a22'];
  var SKILL = {
    doctor: { coat: '#eef5ff', shirt: '#0f2742', label: 'Doctor' },
    nurse: { coat: 'PAL', shirt: '#f7fbff', label: 'Nurse' },
    patient: { coat: '#cfe2f2', shirt: '#9fb8cc', label: 'Patient' },
    engineer: { coat: '#dbe7f6', shirt: '#12263e', label: 'Biomedical Engineer' }
  };

  function palColors(palId) {
    var p = (HI.PALETTES && HI.PALETTES[palId]) || { color: '#22d3ee', dark: '#0e7490' };
    return p;
  }
  function hash(str) { var h = 2166136261; str = String(str || 'x'); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function portrait(opts) {
    opts = opts || {};
    var appearance = opts.appearance || 'doctor';
    var pal = palColors(opts.palette);
    var seed = opts.seed == null ? hash(opts.name || appearance) : opts.seed;
    var skin = opts.skin || SKINS[seed % SKINS.length];
    var hair = HAIRS[(seed >> 3) % HAIRS.length];
    var hairStyle = (seed >> 5) % 6;
    var u = 'av' + (++uid);
    var accent = pal.color, dark = pal.dark;
    var skill = SKILL[appearance] || SKILL.doctor;
    var coat = skill.coat === 'PAL' ? dark : skill.coat;
    var coatShade = appearance === 'nurse' ? 'rgba(0,0,0,.22)' : 'rgba(130,160,200,.28)';
    var s = '';

    s += '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + (skill.label) + ' portrait">';
    s += '<defs>';
    s += '<radialGradient id="' + u + 'bg" cx="35%" cy="25%" r="90%"><stop offset="0" stop-color="' + accent + '" stop-opacity=".55"/><stop offset=".55" stop-color="' + dark + '" stop-opacity=".42"/><stop offset="1" stop-color="#050d1b"/></radialGradient>';
    s += '<linearGradient id="' + u + 'coat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + coat + '"/><stop offset="1" stop-color="' + coat + '" stop-opacity=".82"/></linearGradient>';
    s += '<linearGradient id="' + u + 'skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + skin + '"/><stop offset="1" stop-color="' + skin + '" stop-opacity=".82"/></linearGradient>';
    s += '<linearGradient id="' + u + 'hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + hair + '"/><stop offset="1" stop-color="#0b0c10" stop-opacity=".85"/></linearGradient>';
    s += '</defs>';
    s += '<rect x="1" y="1" width="118" height="118" rx="28" fill="url(#' + u + 'bg)"/>';
    s += '<rect x="1" y="1" width="118" height="118" rx="28" fill="none" stroke="' + accent + '" stroke-opacity=".45" stroke-width="1.5"/>';
    // decorative grid and ECG trace
    s += '<g opacity=".22" stroke="' + accent + '" stroke-width=".6">';
    for (var gx = 14; gx < 120; gx += 14) s += '<line x1="' + gx + '" y1="6" x2="' + gx + '" y2="114"/>';
    for (var gy = 14; gy < 120; gy += 14) s += '<line x1="6" y1="' + gy + '" x2="114" y2="' + gy + '"/>';
    s += '</g>';
    s += '<polyline points="6,24 20,24 25,18 30,30 35,24 50,24 54,20 58,34 63,10 68,30 72,24 114,24" fill="none" stroke="' + accent + '" stroke-opacity=".35" stroke-width="1.4" stroke-linejoin="round"/>';

    // shoulders / torso
    s += '<path d="M10 120 C12 96 28 86 43 83 L60 94 L77 83 C92 86 108 96 110 120 Z" fill="url(#' + u + 'coat)"/>';
    if (appearance === 'doctor' || appearance === 'engineer') {
      // inner shirt V
      s += '<path d="M46 84 L60 94 L74 84 L68 120 L52 120 Z" fill="' + (appearance === 'engineer' ? dark : '#132a44') + '"/>';
      s += '<path d="M46 84 L54 120 L44 120 L38 88 Z" fill="rgba(30,64,110,.28)"/>';
      s += '<path d="M74 84 L66 120 L76 120 L82 88 Z" fill="rgba(30,64,110,.2)"/>';
      s += '<path d="M60 94 L60 120" stroke="rgba(30,64,110,.35)" stroke-width="1.3"/>';
      // pocket + badge
      s += '<rect x="78" y="98" width="13" height="9" rx="1.5" fill="' + accent + '" opacity=".9"/>';
      s += '<rect x="80" y="100" width="5" height="2" rx="1" fill="#04121f" opacity=".6"/><rect x="80" y="103" width="8" height="1.4" rx=".7" fill="#04121f" opacity=".5"/>';
      // stethoscope for doctor; signal coil for engineer
      if (appearance === 'doctor') {
        s += '<path d="M43 85 C42 100 50 104 54 107" fill="none" stroke="#0e2238" stroke-width="2.4" stroke-linecap="round"/>';
        s += '<path d="M77 85 C74 95 66 96 63 101" fill="none" stroke="#0e2238" stroke-width="2.4" stroke-linecap="round"/>';
        s += '<circle cx="57" cy="109" r="4.5" fill="#b9cbe0" stroke="#0e2238" stroke-width="1.6"/><circle cx="57" cy="109" r="1.6" fill="' + accent + '"/>';
        s += '<path d="M56 85 L52 120" stroke="' + accent + '" stroke-width="1" opacity=".5" stroke-dasharray="2 3"/>';
      } else {
        s += '<polyline points="34,102 39,102 42,96 46,108 50,102 57,102" fill="none" stroke="' + accent + '" stroke-width="1.8" stroke-linejoin="round"/>';
      }
    } else if (appearance === 'nurse') {
      s += '<path d="M46 84 L60 96 L74 84 C70 98 66 112 64 120 L56 120 C54 112 50 98 46 84 Z" fill="url(#' + u + 'coat)"/>';
      s += '<path d="M46 84 L60 96 L74 84" fill="none" stroke="' + accent + '" stroke-width="2.2" stroke-linejoin="round"/>';
      // pocket + pen + ID
      s += '<rect x="80" y="100" width="12" height="8" rx="1.5" fill="rgba(255,255,255,.82)"/><rect x="82" y="102" width="8" height="1.6" rx=".8" fill="' + dark + '"/>';
      s += '<rect x="32" y="99" width="11" height="7" rx="1.5" fill="' + accent + '" opacity=".9"/>';
    } else {
      // patient gown pattern
      s += '<path d="M44 85 L60 97 L76 85" fill="none" stroke="rgba(50,90,130,.35)" stroke-width="2"/>';
      s += '<g fill="' + accent + '" opacity=".42"><circle cx="34" cy="102" r="2.2"/><circle cx="48" cy="108" r="1.7"/><circle cx="72" cy="108" r="1.7"/><circle cx="86" cy="102" r="2.2"/><circle cx="60" cy="113" r="1.6"/><circle cx="28" cy="114" r="1.5"/><circle cx="92" cy="114" r="1.5"/></g>';
      // electrode dots
      s += '<circle cx="42" cy="94" r="2.2" fill="#ff5d75"/><circle cx="78" cy="94" r="2.2" fill="#ffd166"/>';
      s += '<path d="M42 96 C40 104 44 108 48 112" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="1"/>';
    }

    // neck
    s += '<path d="M52 72 L52 84 C55 90 65 90 68 84 L68 72 Z" fill="' + skin + '"/>';
    s += '<path d="M52 79 C56 84 64 84 68 79 L68 86 C64 90 56 90 52 86 Z" fill="rgba(0,0,0,.14)"/>';

    // ears
    s += '<ellipse cx="39" cy="55" rx="4" ry="6" fill="' + skin + '"/><ellipse cx="81" cy="55" rx="4" ry="6" fill="' + skin + '"/>';

    // hair back (long styles)
    if (hairStyle === 2 || hairStyle === 4) {
      s += '<path d="M37 52 C32 26 48 24 60 25 C74 24 89 30 84 56 C86 68 82 76 78 78 L74 56 L46 56 L42 78 C38 74 35 66 37 52 Z" fill="url(#' + u + 'hair)"/>';
    }
    // head
    s += '<ellipse cx="60" cy="55" rx="21" ry="25" fill="url(#' + u + 'skin)"/>';
    s += '<ellipse cx="60" cy="63" rx="15" ry="15" fill="rgba(255,255,255,.06)"/>';
    // hair front styles
    if (hairStyle === 0) { // short side part
      s += '<path d="M39 49 C38 30 52 27 62 28 C78 27 85 38 81 49 C76 41 71 39 62 39 C52 39 45 42 39 49 Z" fill="url(#' + u + 'hair)"/>';
      s += '<path d="M40 49 C41 43 45 40 50 39 L46 49 Z" fill="url(#' + u + 'hair)"/>';
    } else if (hairStyle === 1) { // cropped / fade
      s += '<path d="M40 48 C39 32 52 29 61 29 C74 29 82 36 80 48 C74 40 67 38 59 39 C51 39 45 42 40 48 Z" fill="url(#' + u + 'hair)"/>';
    } else if (hairStyle === 2) { // bun / tied back
      s += '<circle cx="60" cy="27" r="8" fill="url(#' + u + 'hair)"/>';
      s += '<path d="M40 49 C40 33 52 29 62 30 C75 29 82 37 80 49 C74 41 68 39 60 40 C52 40 45 43 40 49 Z" fill="url(#' + u + 'hair)"/>';
    } else if (hairStyle === 3) { // curls / volume
      s += '<g fill="url(#' + u + 'hair)"><circle cx="48" cy="36" r="9"/><circle cx="60" cy="31" r="10"/><circle cx="72" cy="36" r="9"/><circle cx="41" cy="45" r="6"/><circle cx="79" cy="45" r="6"/></g>';
    } else if (hairStyle === 4) { // long side-swept
      s += '<path d="M39 53 C36 31 53 27 64 28 C79 29 86 41 81 55 C77 44 71 40 62 40 C54 40 48 45 43 53 Z" fill="url(#' + u + 'hair)"/>';
      s += '<path d="M43 44 C46 48 44 60 41 66 L38 55 Z" fill="url(#' + u + 'hair)"/>';
    } else { // receding / bald top
      s += '<path d="M40 49 C39 40 43 35 48 36 C47 42 47 46 46 51 Z" fill="url(#' + u + 'hair)"/><path d="M80 49 C81 40 77 35 72 36 C73 42 73 46 74 51 Z" fill="url(#' + u + 'hair)"/>';
    }

    // eyebrows
    var browY = 49 + (hairStyle === 5 ? -1 : 0);
    s += '<path d="M47 ' + (browY + 1) + ' Q51 ' + (browY - 2) + ' 56 ' + browY + '" fill="none" stroke="' + hair + '" stroke-width="1.8" stroke-linecap="round"/>';
    s += '<path d="M64 ' + browY + ' Q69 ' + (browY - 2) + ' 73 ' + (browY + 1) + '" fill="none" stroke="' + hair + '" stroke-width="1.8" stroke-linecap="round"/>';
    // eyes
    s += '<ellipse cx="52" cy="54.5" rx="3" ry="2.3" fill="#f7fbff"/><ellipse cx="68" cy="54.5" rx="3" ry="2.3" fill="#f7fbff"/>';
    s += '<circle cx="52.3" cy="54.7" r="1.6" fill="#22303f"/><circle cx="67.7" cy="54.7" r="1.6" fill="#22303f"/>';
    s += '<circle cx="52.8" cy="54.1" r=".55" fill="#fff"/><circle cx="68.2" cy="54.1" r=".55" fill="#fff"/>';
    if (appearance === 'engineer' || hairStyle === 1) {
      // glasses
      s += '<g fill="none" stroke="' + accent + '" stroke-width="1.5" opacity=".95"><rect x="44.5" y="50.8" width="14.5" height="8" rx="2.5"/><rect x="61" y="50.8" width="14.5" height="8" rx="2.5"/><path d="M59 54.5 C60 53.5 61 53.5 61 54.5"/><path d="M44.5 53.5 L40 52"/><path d="M75.5 53.5 L80 52"/></g>';
    }
    // nose
    s += '<path d="M60 56 C59 60 57.5 63 58.5 65 C60 66.5 62.5 66 63.5 64.8" fill="none" stroke="rgba(70,35,20,.38)" stroke-width="1.4" stroke-linecap="round"/>';
    // mouth by appearance/personality
    if (appearance === 'patient') {
      s += '<path d="M54 71 Q60 73 66 71" fill="none" stroke="#8c3a45" stroke-width="1.7" stroke-linecap="round"/>';
    } else if (seed % 3 === 0) {
      s += '<path d="M54 70 Q60 74.5 66 70" fill="none" stroke="#8c3a45" stroke-width="1.7" stroke-linecap="round"/>';
    } else {
      s += '<path d="M55 71 L65 71" fill="none" stroke="#8c3a45" stroke-width="1.7" stroke-linecap="round"/>';
    }
    // cheeks
    s += '<ellipse cx="46.5" cy="63" rx="3.4" ry="1.9" fill="#e87575" opacity=".16"/><ellipse cx="73.5" cy="63" rx="3.4" ry="1.9" fill="#e87575" opacity=".16"/>';

    // nurse cap
    if (appearance === 'nurse') {
      s += '<path d="M46 34 C48 23 72 23 74 34 L72 38 L48 38 Z" fill="#f6fbff" stroke="' + accent + '" stroke-width="1.5"/>';
      s += '<path d="M60 26 L60 35 M55.5 30.5 L64.5 30.5" stroke="' + dark + '" stroke-width="2.2" stroke-linecap="round"/>';
      s += '<path d="M46 37 C52 41 68 41 74 37" fill="none" stroke="' + accent + '" stroke-width="1.4" opacity=".8"/>';
    }
    // engineer collar badge glow
    if (appearance === 'engineer') {
      s += '<rect x="27" y="95" width="6" height="10" rx="1.5" fill="' + accent + '" opacity=".85"/>';
      s += '<circle cx="30" cy="100" r="2" fill="#06121e" opacity=".6"/>';
    }
    s += '</svg>';
    return s;
  }

  HI.Avatars = {
    svg: portrait,
    character: function (id) {
      var c = HI.CHAR_BY_ID[id];
      if (!c) return portrait({ appearance: 'doctor', palette: 'teal', seed: 1 });
      return portrait({ appearance: c.appearance, palette: c.palette, seed: c.seed, name: c.name });
    },
    player: function (profile) {
      var av = (profile && profile.avatar) || { appearance: 'doctor', palette: 'blue' };
      return portrait({ appearance: av.appearance, palette: av.palette, seed: hash((profile && profile.name) || 'player') % 100000, name: (profile && profile.name) || 'player' });
    },
    portrait: portrait,
    palette: palColors
  };
})(window);
