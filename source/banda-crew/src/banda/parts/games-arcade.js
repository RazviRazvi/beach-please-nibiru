/* assets/games_arcade.js — BANDA V10 · the arcade (contract V9 section 5, contract V10 section 5) · workers V9_brainrot_games, V10_games_wordle_icons.
   window.V9_ARCADE = { version: '10.0', games, icon(id), create(host, options), wordle: { valid(word), answers, clues } }.
   Four one-tap games made deeper in V10 (drop · catch · loud · spin), Festival Wordle, and nine drawn game icons (those five + bet · lyric · bingo · radar).
   Rules kept: no network, no namespace attribute (SVG goes in through innerHTML), no emoji (every sprite is drawn), no web storage,
   nothing touched outside the host, one animation-frame loop and no timer at all (stop() cancels the frame, destroy() removes every listener).
   Clocks: the play clock is real seconds times setTimeScale(k); only reveals and decoration are divided by options.speed(). */
(function () {
  'use strict';
  var W = window, doc = document;
  var GAMES = [
    { id: 'drop', title: 'Bass Drop', xpMin: 100, xpMax: 200, seconds: 13 },
    { id: 'catch', title: 'Shaorma Catch', xpMin: 60, xpMax: 180, seconds: 15 },
    { id: 'loud', title: 'Crowd Loud', xpMin: 60, xpMax: 150, seconds: 12 },
    { id: 'spin', title: 'Spin Chaos', xpMin: 50, xpMax: 150, seconds: 4 }
  ];
  var HINT = { drop: 'Hit DROP on the beat', 'catch': 'Catch the good stuff', loud: 'Keep it in green', spin: 'One tap. Pure luck.' };
  var MAIN = { drop: ['START', 'DROP!'], 'catch': ['START', ''], loud: ['SMASH!', 'SMASH!'], spin: ['SPIN', 'SPIN'] };
  var RANKS = {
    drop: ['WARMING UP', 'ON BEAT', 'DROP MASTER', 'HUMAN METRONOME'],
    'catch': ['STILL ASLEEP', 'SNACK SCOUT', '3AM SURVIVOR', 'LEGENDARY SHAO'],
    loud: ['POLITE CLAP', 'FRONT ROW', 'WALL OF NOISE', 'PYRO UNLOCKED']
  };
  /* the wheel: the eight dares of the contract, word for word; `r` = the rank, the dare's hand-cut short form in capitals (contract 9, A22; `kr` for the Under 18 wording); `kid` = the Under 18 wording */
  var SEGS = [
    { text: 'Chug a full water', r: 'CHUG A FULL WATER', xp: 75, c: '#B9382F', g: 'water' },
    { text: 'High-five someone in green', r: 'HIGH-FIVE SOMEONE', kid: 'High-five your group', kr: 'HIGH-FIVE YOUR GROUP', xp: 100, c: '#F2E6C8', g: 'hand' },
    { text: 'Send a 3-sec scream to your group', r: '3-SEC SCREAM', xp: 75, c: '#1F7A78', g: 'scream' },
    { text: 'JACKPOT', r: 'JACKPOT', xp: 150, c: 'url(#arc-wheel-jp)', g: 'star' },
    { text: 'Put on sunglasses indoors', r: 'SUNGLASSES INDOORS', xp: 75, c: '#B9382F', g: 'shades' },
    { text: 'Point at the Ferris wheel and nod', r: 'FERRIS WHEEL NOD', xp: 50, c: '#F2E6C8', g: 'ferris' },
    { text: 'Compliment a stranger\'s outfit', r: 'COMPLIMENT A STRANGER', kid: 'Compliment a friend\'s outfit', kr: 'COMPLIMENT A FRIEND', xp: 100, c: '#1F7A78', g: 'shirt' },
    { text: 'Do your best robot', r: 'BEST ROBOT', xp: 50, c: '#F2E6C8', g: 'robot' }
  ];

  function byId(id) { for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i]; return null; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function round5(v) { return Math.round(v / 5) * 5; }
  function f(n) { return Math.round(n * 100) / 100; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /* ------------------------------------------------------------------------------------------------ drawing helpers */
  /* angles run clockwise from the top, the way a wheel and a pointer read */
  function polar(cx, cy, r, deg) { var a = deg * Math.PI / 180; return [f(cx + r * Math.sin(a)), f(cy - r * Math.cos(a))]; }
  function wedge(cx, cy, r, a0, a1) { var p = polar(cx, cy, r, a0), q = polar(cx, cy, r, a1); return 'M' + cx + ' ' + cy + 'L' + p[0] + ' ' + p[1] + 'A' + r + ' ' + r + ' 0 0 1 ' + q[0] + ' ' + q[1] + 'Z'; }
  function arcSeg(cx, cy, r, a0, a1) { var p = polar(cx, cy, r, a0), q = polar(cx, cy, r, a1); return 'M' + p[0] + ' ' + p[1] + 'A' + r + ' ' + r + ' 0 0 1 ' + q[0] + ' ' + q[1]; }
  function starPath(cx, cy, R, r) { var d = ''; for (var i = 0; i < 10; i++) { var p = polar(cx, cy, i % 2 ? r : R, i * 36); d += (i ? 'L' : 'M') + p[0] + ' ' + p[1]; } return d + 'Z'; }
  function svgOpen(cls, vb, extra) { return '<svg class="' + cls + '" viewBox="' + vb + '" aria-hidden="true" focusable="false"' + (extra || '') + '>'; }

  /* ------------------------------------------------------------------------------------------------ the nine icons (V10 5.1) */
  /* ------------------------------------------------------------------------------------------------ the nine icons (contract V10 5.1)
     Each icon is ONE physical object drawn like a product illustration: layered gradients, a specular highlight, a contact shadow
     and a fine grain (an inline turbulence filter kept inside the object's own alpha). No plate behind the object, no glow halo.
     Every id inside an icon is prefixed gi-<id>- (deterministic; an optional key follows the prefix), so nine icons can share a page. Helpers used from above: f, polar,
     wedge, arcSeg, starPath. Helpers defined here all start with gi. */
  function giStops(s) { return s.split('|').map(function (t) { var a = t.split(' '); return '<stop offset="' + a[0] + '" stop-color="' + a[1] + '"' + (a[2] ? ' stop-opacity="' + a[2] + '"' : '') + '/>'; }).join(''); }
  function giLin(id, x1, y1, x2, y2, s) { return '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '">' + giStops(s) + '</linearGradient>'; }
  function giRad(id, cx, cy, r, s, fx, fy) { return '<radialGradient id="' + id + '" gradientUnits="userSpaceOnUse" cx="' + cx + '" cy="' + cy + '" r="' + r + '"' + (fx != null ? ' fx="' + fx + '" fy="' + fy + '"' : '') + '>' + giStops(s) + '</radialGradient>'; }
  function giU(p, n) { return 'url(#' + p + n + ')'; }
  /* two filters per icon: <p>g = grain (grey noise, overlay, clipped to the object's alpha) and <p>s = the soft blur of the contact shadow */
  function giDefs(p, seed, a, freq, blur) {
    return '<filter id="' + p + 'g" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="' + freq + '" numOctaves="2" seed="' + seed + '"/><feColorMatrix values=".55 1.86 .19 0 -.8 .55 1.86 .19 0 -.8 .55 1.86 .19 0 -.8 0 0 0 0 ' + a + '"/>' +
      '<feComposite in2="SourceAlpha" operator="in"/><feBlend in2="SourceGraphic" mode="overlay"/></filter>' +
      '<filter id="' + p + 's" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="' + blur + '"/></filter>';
  }
  function giShadow(p, cx, cy, rx, ry, o) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#000" opacity="' + o + '" filter="' + giU(p, 's') + '"/>'; }
  function giScrew(x, y, r, a) { var d = polar(x, y, r * 0.72, a), e = polar(x, y, r * 0.72, a + 180); return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#2B3037" stroke="#F4F6F8" stroke-opacity=".55" stroke-width=".45"/><path d="M' + d[0] + ' ' + d[1] + 'L' + e[0] + ' ' + e[1] + '" stroke="#0A0B0C" stroke-width=".55"/>'; }
  /* a letterpress tile: a darker side (its thickness), the face, a bevel lit from the top left, a pressed blank in the middle */
  function giTile(p, x, y, g, side, rot) {
    return '<g' + (rot ? ' transform="rotate(' + rot + ' ' + (x + 11) + ' ' + (y + 11) + ')"' : '') + '>' +
      '<rect x="' + x + '" y="' + f(y + 3.4) + '" width="22" height="22" rx="3.4" fill="' + side + '"/>' +
      '<rect x="' + x + '" y="' + y + '" width="22" height="22" rx="3.4" fill="' + giU(p, g) + '" stroke="#000" stroke-opacity=".22" stroke-width=".4"/>' +
      '<rect x="' + f(x + 0.75) + '" y="' + f(y + 0.75) + '" width="20.5" height="20.5" rx="2.8" fill="none" stroke="' + giU(p, 'bv') + '" stroke-width="1.5"/>' +
      '<rect x="' + f(x + 6.2) + '" y="' + f(y + 6.2) + '" width="9.6" height="9.6" rx="2.1" fill="' + giU(p, 'db') + '"/></g>';
  }
  /* the shaorma wrap of the icon, in two parts so the game can let the same artwork fall (V10 fix V-14): its gradients and grain, and the drawn body.
     `gold` swaps the foil sleeve for gold foil (the Golden Shaorma). The contact shadow belongs to the icon only. */
  function giWrapDefs(p, gold) {
    return giDefs(p, 9, '.2', '1.3', 1.5) +
      giLin(p + 'br', -12, 0, 12, 0, '0 #B06E28|.26 #F2CE90|.55 #E3B46C|.85 #B67A32|1 #8F5A1F') +
      giLin(p + 'fo', -11.5, 0, 11.5, 0, gold ? '0 #7A5200|.18 #FFE9A6|.4 #D9A52E|.6 #FFF6D0|.8 #C08A1C|1 #6E4600' : '0 #7A838C|.18 #F5F7F9|.4 #AEB6BE|.6 #FFFFFF|.8 #9AA2AA|1 #5E666F');
  }
  function giWrapBody(p) {
    return '<g filter="' + giU(p, 'g') + '" transform="translate(33.6 31) rotate(18) scale(1.08)">' +
      '<ellipse cx="0" cy="-14" rx="12" ry="4.8" fill="#7E4F1C"/>' +
      '<path d="M-11.6-13C-13.8-19-9.6-22.6-7-19.6-7.6-24.6-2.6-26.8-1-22 0-27.2 6.2-26.6 6-21.4 9.2-24.6 13.8-20 11.6-13Z" fill="#58C24E"/>' +
      '<path d="M-9.6-13.4C-10.2-17.6-7-19-5.6-16.4-4.6-20.6 0-20.6.6-17 2.6-20.6 7.6-19.6 7-15.4 9-16.6 10-15 9.6-13.4Z" fill="#2C8A36"/>' +
      '<circle cx="-4.6" cy="-17" r="3.1" fill="#D63A2B"/><path d="M-6.6-18.4a2.6 2.6 0 0 1 2.4-1.2" fill="none" stroke="#FFB4A6" stroke-width=".8" stroke-linecap="round"/>' +
      '<circle cx="5.4" cy="-17.6" r="2.7" fill="#E4502F"/><path d="M-1.6-13.6l2.6-6.4 3.6 1.2-1.8 6Z" fill="#8A4A20"/><path d="M-9.4-13.2l1.4-3.8 2.8.8-.8 3.6Z" fill="#6B3916"/>' +
      '<path d="M-7-21.2q2.2 1.8 4.4 0t4.4.2 4.2.2" fill="none" stroke="#FFF6DE" stroke-width="1.3" stroke-linecap="round"/>' +
      '<path d="M-12-14C-12-8.8 12-8.8 12-14L8.6 22C8.6 26.4-8.6 26.4-8.6 22Z" fill="' + giU(p, 'br') + '" stroke="#6E4015" stroke-opacity=".55" stroke-width=".5"/>' +
      '<ellipse cx="-4.6" cy="-5.6" rx="2.6" ry="1.3" fill="#9A5B1F" fill-opacity=".45"/><ellipse cx="6.4" cy="-8" rx="1.8" ry="1" fill="#9A5B1F" fill-opacity=".4"/>' +
      '<path d="M-9.4-6.6l7.6-3.2M-9-1.8L3.8-7.2M-1 .2L9.9-4.4" fill="none" stroke="#5A3110" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path d="M-7.2-9.4q-.9 5 .1 9.4" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path d="M-11.9 .4L-8 3.2-4.6-.6-1 3.4 3 -1 7 2.8 11.7-2.6 9.4 22.4C9.4 27.6-9.4 27.6-9.4 22.4Z" fill="' + giU(p, 'fo') + '" stroke="#4F5760" stroke-opacity=".7" stroke-width=".5"/>' +
      '<path d="M-8 3.2L-3 12.4-9.9 16.4ZM7 2.8L4 14 9.9 11.6ZM4 14L8.9 22 1 24.6Z" fill="#fff" fill-opacity=".55"/>' +
      '<path d="M-1 3.4L4 14-3 12.4ZM-3 12.4L1 24.6-8.6 22.6Z" fill="#2B3138" fill-opacity=".16"/>' +
      '<path d="M-8 3.2L-3 12.4 4 14 7 2.8M-3 12.4L1 24.6M4 14l4.9 8M-9.9 16.4l6.9-4" fill="none" stroke="#59616A" stroke-opacity=".5" stroke-width=".45" stroke-linejoin="round"/></g>';
  }
  var ICON = {
    /* a speaker driver: brushed basket ring with four screws, rubber surround, charcoal paper cone, glossy dust cap */
    drop: function (p) {
      var i, q, s = '<defs>' + giDefs(p, 4, '.17', '1.5', 1.5) +
        giLin(p + 'ring', 9, 5, 55, 57, '0 #FFFFFF|.2 #B4BCC5|.42 #59616B|.6 #CDD3D9|.8 #747C86|1 #E9ECEF') +
        giLin(p + 'roll', 15, 13, 49, 49, '0 #7A818B|.3 #212428|.68 #050506|1 #3B4047') +
        giRad(p + 'cone', 32, 31, 17, '0 #0E0F12|.4 #2A2D33|.82 #50555E|1 #202328', 29, 27.5) +
        giRad(p + 'cap', 32, 31, 7.4, '0 #A3ABB4|.3 #3A3F46|1 #040405', 29.4, 28) + '</defs>' +
        giShadow(p, 32, 59.9, 19, 2.4, '.5') + '<g filter="' + giU(p, 'g') + '">' +
        '<circle cx="32" cy="31" r="28" fill="' + giU(p, 'ring') + '" stroke="#1D2126" stroke-opacity=".6" stroke-width=".7"/>' +
        '<circle cx="32" cy="31" r="27.1" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".6"/>';
      s += '<circle cx="32" cy="31" r="25" fill="none" stroke="#F4F6F8" stroke-opacity=".7" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 39.27" stroke-dashoffset="19.63"/>' +
        '<circle cx="32" cy="31" r="25" fill="none" stroke="#2B3037" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="0 39.27" stroke-dashoffset="19.63"/><path d="';
      for (i = 0; i < 4; i++) { q = polar(32, 31, 25, 45 + i * 90); s += 'M' + f(q[0] - 1) + ' ' + f(q[1] - 0.6 + (i % 2) * 1.2) + 'l2 ' + f(1.2 - (i % 2) * 2.4); }
      return s + '" stroke="#08090A" stroke-width=".55"/><circle cx="32" cy="31" r="22.2" fill="#060708"/>' +
        '<circle cx="32" cy="31" r="19.5" fill="none" stroke="' + giU(p, 'roll') + '" stroke-width="4.3"/>' +
        '<circle cx="32" cy="31" r="17.2" fill="' + giU(p, 'cone') + '"/>' +
        '<circle cx="32" cy="31" r="13.4" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width=".6"/><circle cx="32" cy="31" r="10.4" fill="none" stroke="#000" stroke-opacity=".3" stroke-width=".6"/>' +
        '<path d="' + wedge(32, 31, 17.2, -62, -24) + '" fill="#fff" fill-opacity=".13"/><path d="' + wedge(32, 31, 17.2, 118, 156) + '" fill="#fff" fill-opacity=".07"/>' +
        '<circle cx="32" cy="31" r="8.3" fill="#050506"/><circle cx="32" cy="31" r="7.7" fill="none" stroke="#35C766" stroke-width=".9"/>' +
        '<circle cx="32" cy="31" r="6.9" fill="' + giU(p, 'cap') + '"/>' +
        '<ellipse cx="29.5" cy="28.3" rx="2.3" ry="1.25" transform="rotate(-38 29.5 28.3)" fill="#fff" fill-opacity=".9"/><circle cx="34.6" cy="34" r=".7" fill="#fff" fill-opacity=".35"/></g>';
    },
    /* a shaorma wrap: toasted flatbread with grill marks, lettuce, tomato and meat at the top, a crinkled foil sleeve */
    'catch': function (p) { return '<defs>' + giWrapDefs(p) + '</defs>' + giShadow(p, 26.5, 59.8, 13, 2.2, '.48') + giWrapBody(p); },
    /* an analogue decibel meter: bakelite housing, a cream dial under glass, a green-amber-red scale, the needle in the red */
    loud: function (p) {
      var q, r, s = '<defs>' + giDefs(p, 2, '.15', '1.5', 1.5) +
        giLin(p + 'bd', 0, 10, 0, 55, '0 #5A5F67|.1 #2B2E33|.75 #101113|1 #000000') +
        giRad(p + 'fc', 32, 20, 34, '0 #FFF9E6|.6 #F2E2B8|1 #CBB27A') +
        giLin(p + 'is', 0, 15, 0, 21, '0 #000 .4|1 #000 0') +
        '<clipPath id="' + p + 'w"><rect x="7.5" y="15" width="49" height="26.5" rx="2.2"/></clipPath></defs>' +
        giShadow(p, 32, 57.8, 26, 2.3, '.5') + '<g filter="' + giU(p, 'g') + '">' +
        '<rect x="3" y="13" width="58" height="43" rx="5.5" fill="#000"/>' +
        '<rect x="3" y="11" width="58" height="42.6" rx="5.5" fill="' + giU(p, 'bd') + '" stroke="#fff" stroke-opacity=".2" stroke-width=".6"/>' +
        '<path d="M8.5 11.8h47" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".8" stroke-linecap="round"/>' +
        '<rect x="6.5" y="14" width="51" height="28.5" rx="3" fill="#000"/><rect x="7.5" y="15" width="49" height="26.5" rx="2.2" fill="' + giU(p, 'fc') + '"/>' +
        '<g clip-path="' + giU(p, 'w') + '">' +
        '<path d="' + arcSeg(32, 49, 25.4, -46, -10) + '" fill="none" stroke="#2F9A52" stroke-width="3.4"/>' +
        '<path d="' + arcSeg(32, 49, 25.4, -10, 18) + '" fill="none" stroke="#E3A31C" stroke-width="3.4"/>' +
        '<path d="' + arcSeg(32, 49, 25.4, 18, 46) + '" fill="none" stroke="#D2342A" stroke-width="3.4"/>' +
        '<path d="' + arcSeg(32, 49, 29.9, -46, 46) + '" fill="none" stroke="#2A2118" stroke-width="3.4" stroke-dasharray=".9 11.1" stroke-dashoffset=".45"/>' +
        '<path d="' + arcSeg(32, 49, 29.1, -46, 46) + '" fill="none" stroke="#2A2118" stroke-width="1.8" stroke-dasharray=".6 11.08" stroke-dashoffset="-5.54"/>';
      q = polar(32, 49, 31, 32); r = polar(33, 49.8, 31, 32);
      return s + '<path d="M33 49.8L' + r[0] + ' ' + r[1] + '" stroke="#000" stroke-opacity=".22" stroke-width="1.3"/>' +
        '<path d="M32 49L' + q[0] + ' ' + q[1] + '" stroke="#15110B" stroke-width="1.05" stroke-linecap="round"/>' +
        '<rect x="7.5" y="15" width="49" height="6" fill="' + giU(p, 'is') + '"/>' +
        '<circle cx="32" cy="43" r="5.4" fill="#131416"/><path d="M28.2 40.4a4.6 4.6 0 0 1 4.6-2.2" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".7" stroke-linecap="round"/>' +
        '<path d="M12.5 15h11.5L14 41.5H7.5V28.5Z" fill="#fff" fill-opacity=".24"/><path d="M27.5 15h4.2L21.2 41.5h-4.2Z" fill="#fff" fill-opacity=".14"/></g>' +
        giScrew(9.6, 47.9, 1.35, 40) + giScrew(54.4, 47.9, 1.35, 110) +
        '<rect x="15" y="46.4" width="11" height="3" rx=".8" fill="#2E3238" stroke="#000" stroke-opacity=".6" stroke-width=".4"/>' +
        '<circle cx="45.6" cy="47.9" r="1.7" fill="#E5392D" stroke="#000" stroke-opacity=".6" stroke-width=".4"/><circle cx="45.1" cy="47.4" r=".55" fill="#FFD0C8"/></g>';
    },
    /* a prize wheel: lacquered wood segments, a brass rim with pegs, a brass hub and a brass pointer */
    spin: function (p) {
      var i, q, s = '<defs>' + giDefs(p, 6, '.16', '1.4', 1.4) +
        giLin(p + 'br', 8, 6, 56, 60, '0 #FFF3C2|.22 #DDB043|.5 #8C6212|.72 #EBCB6B|1 #765110') +
        giRad(p + 'lq', 32, 34, 23, '0 #fff .34|.5 #fff 0|.78 #000 0|1 #000 .4', 25, 25) +
        giRad(p + 'hb', 32, 34, 6.2, '0 #FFF8D6|.45 #D8A93A|1 #6A480C', 30.2, 31.8) + '</defs>' +
        giShadow(p, 32, 61.7, 16, 1.9, '.5') + '<g filter="' + giU(p, 'g') + '">' +
        '<circle cx="32" cy="34" r="27" fill="' + giU(p, 'br') + '" stroke="#4E3508" stroke-opacity=".7" stroke-width=".6"/>' +
        '<circle cx="32" cy="34" r="26.2" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".5"/><circle cx="32" cy="34" r="23.7" fill="#2A1705"/>';
      s += '<circle cx="32" cy="34" r="23" fill="#F1E3C0"/>';
      for (i = 0; i < 4; i++) s += '<path d="' + wedge(32, 34, 23, i * 90 - 22.5, i * 90 + 22.5) + '" fill="' + (i % 2 ? '#16807C' : '#A5241D') + '"/>';
      s += '<circle cx="32" cy="34" r="23" fill="' + giU(p, 'lq') + '"/><path d="';
      for (i = 0; i < 4; i++) { q = polar(32, 34, 23, i * 45 + 22.5); s += 'M' + q[0] + ' ' + q[1] + 'L' + f(64 - q[0]) + ' ' + f(68 - q[1]); }
      s += '" stroke="#C99A2E" stroke-width=".7"/>' +
        '<circle cx="32" cy="34.5" r="25.3" fill="none" stroke="#3A2606" stroke-opacity=".6" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="0 19.87" stroke-dashoffset="9.93"/>' +
        '<circle cx="32" cy="34" r="25.3" fill="none" stroke="#6A480C" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="0 19.87" stroke-dashoffset="9.93"/>' +
        '<circle cx="32" cy="34" r="25.3" fill="none" stroke="#FFF4C8" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="0 19.87" stroke-dashoffset="9.93"/>';
      return s + '<path d="M12.6 28A21 21 0 0 1 40 14.4Q24 17.4 12.6 28Z" fill="#fff" fill-opacity=".22"/>' +
        '<circle cx="32" cy="34.7" r="6.4" fill="#000" fill-opacity=".35"/><circle cx="32" cy="34" r="6.2" fill="' + giU(p, 'hb') + '" stroke="#4E3508" stroke-width=".5"/>' +
        '<circle cx="32" cy="34" r="2.1" fill="#6A480C"/><circle cx="30.3" cy="31.9" r="1.1" fill="#fff" fill-opacity=".85"/>' +
        '<path d="M27.9 4.6h9.4a1.4 1.4 0 0 1 1.2 2.1L33.8 16.3a1.4 1.4 0 0 1-2.4 0L26.7 6.7a1.4 1.4 0 0 1 1.2-2.1Z" fill="#000" fill-opacity=".3"/>' +
        '<path d="M27.3 3.2h9.4a1.4 1.4 0 0 1 1.2 2.1L33.2 14.9a1.4 1.4 0 0 1-2.4 0L26.1 5.3a1.4 1.4 0 0 1 1.2-2.1Z" fill="' + giU(p, 'br') + '" stroke="#4E3508" stroke-width=".6" stroke-linejoin="round"/>' +
        '<path d="M28.4 4.4h4.2l-1.2 7.4Z" fill="#fff" fill-opacity=".4"/><circle cx="32" cy="6.6" r="1.25" fill="#6A480C"/><circle cx="31.6" cy="6.2" r=".45" fill="#FFF4C8"/></g>';
    },
    /* four letterpress tiles: green, gold, dark grey and a loose ivory blank */
    wordle: function (p) {
      return '<defs>' + giDefs(p, 11, '.15', '1.5', 1.7) +
        giLin(p + 'a', -23, -25, -1, -3, '0 #63CF7D|1 #218A3E') + giLin(p + 'b', 1, -25, 23, -3, '0 #F8D35E|1 #C0880F') +
        giLin(p + 'c', -23, -1, -1, 21, '0 #7A818B|1 #393E45') + giLin(p + 'd', 2, 0, 24, 22, '0 #FFFCF1|1 #DCD1B6') +
        '<linearGradient id="' + p + 'bv" x1="0" y1="0" x2="1" y2="1">' + giStops('0 #fff .8|.45 #fff 0|.6 #000 0|1 #000 .42') + '</linearGradient>' +
        '<linearGradient id="' + p + 'db" x1="0" y1="0" x2="1" y2="1">' + giStops('0 #000 .42|.55 #000 .14|1 #fff .34') + '</linearGradient></defs>' +
        '<g transform="translate(32 30.6) rotate(-8)"><rect x="-21" y="-18" width="46" height="46" rx="5" fill="#000" opacity=".45" filter="' + giU(p, 's') + '"/>' +
        '<g filter="' + giU(p, 'g') + '">' + giTile(p, -23, -25, 'a', '#155C2A', 0) + giTile(p, 1, -25, 'b', '#86600A', 0) +
        giTile(p, -23, -1, 'c', '#1B1F23', 0) + giTile(p, 2, 0, 'd', '#A0957A', 9) + '</g></g>';
    },
    /* a paper set list: an off-white sheet with a curled corner, printed lines, a strip of gaffer tape, a gold foil star */
    bet: function (p) {
      var W = [17, 22, 14, 19, 11], i, q, s = '<defs>' + giDefs(p, 5, '.2', '1.5', 1.6) +
        giLin(p + 'pp', -19, -25, 19, 25, '0 #FFFEF8|.6 #F5F0E2|1 #DED5BF') +
        giLin(p + 'st', 5, -21, 18, -5, '0 #FFF8CC|.38 #F1C03C|.72 #AE780E|1 #F6D670') +
        giLin(p + 'tp', 0, -30.5, 0, -22, '0 #3B4047|.45 #17191C|1 #08090A') +
        giLin(p + 'cl', 11, 18, 17.5, 23.5, '0 #FFFFFF|1 #BFB69E') + '</defs>' +
        '<g transform="translate(32 34.4) rotate(-6)"><path d="M-17.5-22H20.5V19.5L12.5 27.5H-17.5Z" fill="#000" opacity=".4" filter="' + giU(p, 's') + '"/>' +
        '<g filter="' + giU(p, 'g') + '"><path d="M-19-25H19V17L11 25H-19Z" fill="' + giU(p, 'pp') + '" stroke="#9E957D" stroke-width=".5" stroke-linejoin="round"/>' +
        '<path d="M19 17L11 25 9.8 16.8Z" fill="#000" fill-opacity=".13"/><path d="M19 17L11 25 12.2 18.2Z" fill="' + giU(p, 'cl') + '" stroke="#9E957D" stroke-width=".4" stroke-linejoin="round"/>' +
        '<rect x="-14" y="-17.4" width="13" height="3.6" rx=".6" fill="#1D2126"/><rect x="-14" y="-12" width="8" height="1" fill="#1D2126" fill-opacity=".55"/>' +
        '<rect x="-11.4" y="-3.3" width="25" height="4.4" rx=".8" fill="#FFE04A" fill-opacity=".7"/>';
      s += '<path d="M-13-7.6v24" stroke="#B5362A" stroke-width="2" stroke-dasharray="2 3.5"/>';
      for (i = 0; i < 5; i++) s += '<rect x="-10.2" y="' + f(-7.6 + i * 5.5) + '" width="' + W[i] + '" height="2" rx=".5" fill="#4A4F57"/>';
      s += '<path d="' + starPath(12.4, -12.2, 7.7, 3.4) + '" fill="#000" fill-opacity=".28"/>' +
        '<path d="' + starPath(11.8, -13, 7.7, 3.4) + '" fill="' + giU(p, 'st') + '" stroke="#80570A" stroke-width=".5" stroke-linejoin="round"/><path d="';
      for (i = 0; i < 5; i++) { q = polar(11.8, -13, 7, i * 72); s += 'M11.8-13L' + q[0] + ' ' + q[1]; }
      return s + '" stroke="#fff" stroke-opacity=".5" stroke-width=".4"/>' + '<ellipse cx="9.6" cy="-15.4" rx="1.9" ry=".9" transform="rotate(-35 9.6 -15.4)" fill="#fff" fill-opacity=".8"/>' +
        '<g transform="rotate(4 0 -26)"><path d="M-9.5-30.5H9.5l1.1 1.4-1.1 1.4 1.1 1.4-1.1 1.4 1.1 1.4-1.1 1.4H-9.5l-1.1-1.4 1.1-1.4-1.1-1.4 1.1-1.4-1.1-1.4Z" fill="' + giU(p, 'tp') + '" stroke="#69707A" stroke-opacity=".7" stroke-width=".4"/>' +
        '<path d="M-8.6-29.2h17.2M-8.6-26.6h17.2M-8.6-24h17.2" stroke="#fff" stroke-opacity=".13" stroke-width=".5"/></g></g></g>';
    },
    /* a chrome stage microphone: a mesh ball head, a chrome band and collar, a dark tapered body */
    lyric: function (p) {
      return '<defs>' + giDefs(p, 8, '.14', '1.5', 1.5) +
        giRad(p + 'hd', 0, -15, 13.2, '0 #FFFFFF|.3 #DDE2E7|.7 #8B939D|1 #474D55', -4.6, -20) +
        giRad(p + 'sh', 0, -15, 13.2, '0 #fff .6|.42 #fff 0|.72 #000 0|1 #000 .5', -5, -20.6) +
        '<pattern id="' + p + 'ms" width="2.5" height="2.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 .3H2.5M.3 0V2.5" stroke="#1D2228" stroke-opacity=".75" stroke-width=".6"/></pattern>' +
        giLin(p + 'ch', -13, 0, 13, 0, '0 #3E444B|.2 #F8FAFB|.4 #9AA2AB|.6 #F0F3F5|.8 #868E98|1 #343A41') +
        giLin(p + 'bd', -6, 0, 6, 0, '0 #1B1D21|.28 #727983|.5 #24272B|.85 #060607|1 #3B4047') + '</defs>' +
        giShadow(p, 30, 60.2, 17, 2.1, '.48') +
        '<g filter="' + giU(p, 'g') + '" transform="translate(32.6 31.4) rotate(38)">' +
        '<path d="M-5.8 1H5.8L3.5 28.5a3.5 2.2 0 0 1-7 0Z" fill="' + giU(p, 'bd') + '" stroke="#7B828C" stroke-opacity=".7" stroke-width=".5"/>' +
        '<path d="M-3 3.6L-1.8 26" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1" stroke-linecap="round"/>' +
        '<rect x="-1.5" y="8.6" width="3" height="6" rx="1.3" fill="#08090A" stroke="#8A919B" stroke-opacity=".7" stroke-width=".4"/><rect x="-.8" y="9.4" width="1.6" height="2.2" rx=".7" fill="#C9CED4"/>' +
        '<path d="M-4 25.4H4L3.5 28.5a3.5 2.2 0 0 1-7 0Z" fill="' + giU(p, 'ch') + '" stroke="#343A41" stroke-width=".35"/>' +
        '<path d="M-7-4.6H7L6 1.5H-6Z" fill="' + giU(p, 'ch') + '" stroke="#343A41" stroke-width=".4" stroke-linejoin="round"/>' +
        '<circle cx="0" cy="-15" r="13.2" fill="' + giU(p, 'hd') + '"/><circle cx="0" cy="-15" r="13.2" fill="' + giU(p, 'ms') + '"/>' +
        '<circle cx="0" cy="-15" r="13.2" fill="' + giU(p, 'sh') + '" stroke="#30363D" stroke-opacity=".8" stroke-width=".5"/>' +
        '<path d="M-13.1-16.8Q0-13.4 13.1-16.8V-13.6Q0-10.2-13.1-13.6Z" fill="' + giU(p, 'ch') + '" stroke="#343A41" stroke-opacity=".7" stroke-width=".35"/>' +
        '<ellipse cx="-5.2" cy="-21.4" rx="3.4" ry="1.9" transform="rotate(-32 -5.2 -21.4)" fill="#fff" fill-opacity=".8"/></g>';
    },
    /* a stamped bingo card: cream card stock, a deep printed header band (a third of the card), a 3 x 3 grid, three red dabber stamps on the diagonal */
    bingo: function (p) {
      var r, c, s = '<defs>' + giDefs(p, 13, '.2', '1.5', 1.6) +
        giLin(p + 'cd', -22, -24, 22, 24, '0 #FFFBEC|.6 #F7EAC8|1 #E0CD9E') +
        giLin(p + 'hd', 0, -24, 0, -8, '0 #3154B0|1 #1B2F6B') +
        giRad(p + 'ik', 0, 0, 3.9, '0 #E84A3B .5|.5 #D2202A .78|.82 #AE111C .96|1 #AE111C .55') +
        '<pattern id="' + p + 'cl" x="-14.4" y="-6.2" width="9.6" height="9.6" patternUnits="userSpaceOnUse"><rect x=".5" y=".5" width="8.6" height="8.6" rx=".9" fill="#FFFDF4" stroke="#1B2F6B" stroke-opacity=".75" stroke-width=".65"/>' +
        '<path d="M3.5 3.3v3M6.1 3.3v3" stroke="#1B2F6B" stroke-opacity=".6" stroke-width="1.8"/></pattern></defs>' +
        '<g transform="translate(32 31.6) rotate(8)"><rect x="-20" y="-19" width="43" height="47" rx="4" fill="#000" opacity=".42" filter="' + giU(p, 's') + '"/>' +
        '<g filter="' + giU(p, 'g') + '"><rect x="-22" y="-22.4" width="44" height="48" rx="4" fill="#B29D66"/>' +
        '<rect x="-22" y="-24" width="44" height="48" rx="4" fill="' + giU(p, 'cd') + '" stroke="#A08D5E" stroke-width=".5"/>' +
        '<path d="M-22-20a4 4 0 0 1 4-4h36a4 4 0 0 1 4 4v12H-22Z" fill="' + giU(p, 'hd') + '"/><path d="M-22-8.4h44" stroke="#0E1C47" stroke-opacity=".5" stroke-width=".8"/>';
      s += '<path d="M-14-16h28" stroke="#FFF6DA" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 7"/><rect x="-14.4" y="-6.2" width="28.8" height="28.8" fill="' + giU(p, 'cl') + '"/>';
      for (r = 0; r < 3; r++) { c = 2 - r; s += '<g transform="translate(' + f(-9.6 + c * 9.6 + (r - 1) * 0.4) + ' ' + f(-1.4 + r * 9.6 - 0.3 + r * 0.25) + ') rotate(' + (r * 70) + ')"><circle r="3.9" fill="' + giU(p, 'ik') + '"/><circle r="3.6" fill="none" stroke="#8E0C16" stroke-opacity=".55" stroke-width=".65" stroke-dasharray="5 1.1 8 1.8"/></g>'; }
      return s + '</g></g>';
    },
    /* a round radar scope: a gunmetal bezel with tick marks, a phosphor screen with range rings, a sweep and two blips, a glass reflection */
    radar: function (p) {
      var i, b1 = polar(32, 31.5, 13.5, 30), b2 = polar(32, 31.5, 17.5, -112), sw = polar(32, 31.5, 23.5, 58), O = ['.34', '.2', '.11', '.05'], s = '<defs>' + giDefs(p, 3, '.13', '1.5', 1.5) +
        giLin(p + 'bz', 8, 5, 56, 58, '0 #A3ABB4|.22 #434951|.55 #0E1013|.8 #2C3138|1 #6A727B') +
        giRad(p + 'sc', 32, 31.5, 23.5, '0 #1A5A33|.6 #0A2C17|1 #020B05') +
        '<clipPath id="' + p + 'c"><circle cx="32" cy="31.5" r="23.5"/></clipPath></defs>' +
        giShadow(p, 32, 60.6, 19, 2.2, '.5') + '<g filter="' + giU(p, 'g') + '">' +
        '<circle cx="32" cy="31.5" r="29" fill="' + giU(p, 'bz') + '" stroke="#000" stroke-opacity=".5" stroke-width=".6"/>' +
        '<circle cx="32" cy="31.5" r="28.2" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width=".6"/>';
      s += '<circle cx="32" cy="31.5" r="25.9" fill="none" stroke="#D5DAE0" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray=".5 6.28" stroke-dashoffset=".25"/>' +
        '<circle cx="32" cy="31.5" r="26.4" fill="none" stroke="#E6EAEE" stroke-width="2.4" stroke-dasharray=".9 40.57" stroke-dashoffset=".45"/>' + '<circle cx="32" cy="31.5" r="24.3" fill="#000"/><circle cx="32" cy="31.5" r="23.5" fill="' + giU(p, 'sc') + '"/><g clip-path="' + giU(p, 'c') + '">';
      for (i = 0; i < 4; i++) s += '<path d="' + wedge(32, 31.5, 23.5, 58 - (i + 1) * 22, 58 - i * 22) + '" fill="#6CFF9A" fill-opacity="' + O[i] + '"/>';
      return s + '<circle cx="32" cy="31.5" r="7.8" fill="none" stroke="#6CFF9A" stroke-opacity=".45" stroke-width=".6"/><circle cx="32" cy="31.5" r="15.6" fill="none" stroke="#6CFF9A" stroke-opacity=".45" stroke-width=".6"/>' +
        '<path d="M32 8v47M8.5 31.5h47" stroke="#6CFF9A" stroke-opacity=".24" stroke-width=".5"/>' +
        '<path d="M32 31.5L' + sw[0] + ' ' + sw[1] + '" stroke="#DCFFE6" stroke-width="1" stroke-linecap="round"/>' +
        '<circle cx="' + b1[0] + '" cy="' + b1[1] + '" r="3.5" fill="#6CFF9A" fill-opacity=".3"/><circle cx="' + b1[0] + '" cy="' + b1[1] + '" r="1.75" fill="#EAFFEF"/>' +
        '<circle cx="' + b2[0] + '" cy="' + b2[1] + '" r="2.6" fill="#6CFF9A" fill-opacity=".2"/><circle cx="' + b2[0] + '" cy="' + b2[1] + '" r="1.2" fill="#A6FFC0"/>' +
        '<circle cx="32" cy="31.5" r="1.2" fill="#DCFFE6"/>' +
        '<path d="M11.4 25.6A21.6 21.6 0 0 1 37 10.5 28 28 0 0 0 11.4 25.6Z" fill="#fff" fill-opacity=".17"/>' +
        '<circle cx="32" cy="31.5" r="23.5" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="1.6"/></g></g>';
    }
  };
  /* icon(id) is deterministic. icon(id, key) puts the key into every id (gi-<id>-<key>-...): use it for a copy that may share the page with a
     copy sitting in a display:none subtree (a definition in a hidden subtree does not resolve, and the first id in the document wins). */
  function icon(id, key) {
    if (!Object.prototype.hasOwnProperty.call(ICON, id)) return '';
    var k = key == null ? '' : String(key).split('').filter(function (c) { return (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9'); }).join('');
    return '<svg class="gicon" data-game-icon="' + id + '" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' + ICON[id]('gi-' + id + '-' + (k ? k + '-' : '')) + '</svg>';
  }

  /* ------------------------------------------------------------------------------------------------ game sprites (60 x 60) */
  var SPRITE = {
    wrap: function () { return svgOpen('arc-sprite', '0 0 64 64') + giWrapBody('arc-wrap-') + '</svg>'; },
    water: function () {
      return svgOpen('arc-sprite', '0 0 60 60') + '<g transform="rotate(-9 30 30)">' +
        '<rect x="24.5" y="3" width="11" height="7" rx="2.2" fill="url(#arc-s-cp)"/><rect x="26" y="9.4" width="8" height="4.4" fill="#9FDCFF"/>' +
        '<path d="M21 22c0-4.5 4.4-5.4 5-9h8c.6 3.6 5 4.5 5 9v29a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5Z" fill="url(#arc-s-pl)" stroke="#2D6E9E" stroke-opacity=".7" stroke-width=".8"/>' +
        '<path d="M22.6 27h14.8v23.6a3.6 3.6 0 0 1-3.6 3.6h-7.6a3.6 3.6 0 0 1-3.6-3.6Z" fill="url(#arc-s-wa)"/>' +
        '<rect x="21.8" y="31" width="16.4" height="11" fill="#F4F9FD"/><path d="M30 32.8c1.9 2.3 2.8 3.8 2.8 5a2.8 2.8 0 0 1-5.6 0c0-1.2.9-2.7 2.8-5Z" fill="#1E6BFF"/>' +
        '<path d="M24.8 21.6v5.6M24.8 45v6" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.8" stroke-linecap="round"/></g></svg>';
    },
    shades: function () {
      var lens = 'M5.4 21.5h21a2 2 0 0 1 2 2.3c-.9 8.6-5 14.2-11.6 14.2-6.2 0-10.8-5.4-12.6-14a2 2 0 0 1 1.2-2.5Z';
      return svgOpen('arc-sprite', '0 0 60 60') + '<g transform="rotate(-6 30 30)">' +
        '<path d="M5 23L2.4 19M55 23l2.6-4" fill="none" stroke="#4A5160" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="' + lens + '" fill="url(#arc-s-ln)" stroke="#4A5160" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path transform="translate(60 0) scale(-1 1)" d="' + lens + '" fill="url(#arc-s-ln)" stroke="#4A5160" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path d="M27.8 25c1.4-1.4 3-1.4 4.4 0" fill="none" stroke="#4A5160" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M10 26.5l5.4 6.5M15.8 26l3 3.6M38 26.5l5.4 6.5M43.8 26l3 3.6" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/></g></svg>';
    },
    battery: function () {
      return svgOpen('arc-sprite', '0 0 60 60') + '<g transform="rotate(-10 30 30)">' +
        '<rect x="6" y="17" width="42" height="26" rx="6" fill="url(#arc-s-bt)" stroke="#6B7480" stroke-width="1.2"/><rect x="49" y="24.5" width="5" height="11" rx="2" fill="#7C8794"/>' +
        '<rect x="9.6" y="19" width="34.8" height="2" rx="1" fill="#fff" fill-opacity=".16"/><rect x="10.4" y="22.4" width="6.4" height="16.2" rx="2.2" fill="#FF3B30"/>' +
        '<path d="M22.5 25.6l4.6 4.6M27.1 25.6l-4.6 4.6M33.9 25.6l4.6 4.6M38.5 25.6l-4.6 4.6" fill="none" stroke="#FF6A5E" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M25.4 38c2.4-2.2 7.8-2.2 10.2 0" fill="none" stroke="#FF6A5E" stroke-width="2.2" stroke-linecap="round"/></g></svg>';
    },
    tray: function () {
      return svgOpen('arc-sprite arc-sprite--tray', '0 0 120 48') +
        '<path d="M8 12h104l-9.5 27.5a6 6 0 0 1-5.7 4H23.2a6 6 0 0 1-5.7-4Z" fill="#232B36"/>' +
        '<path d="M13 24h94l-2.2 6.4H15.2Z" fill="#fff" fill-opacity=".1"/><path d="M34 16l-3 26M60 16v26M86 16l3 26" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="2"/>' +
        '<rect class="arc-acc" x="2" y="5" width="116" height="11.5" rx="5.75"/><rect x="9" y="7.2" width="102" height="3" rx="1.5" fill="#fff" fill-opacity=".55"/></svg>';
    }
  };
  var POINTS = { wrap: 30, water: 25, shades: 20, battery: -15 };

  /* the wheel's little pictures, drawn about 0,0 in a 28-unit box (drawn in white; the wheel re-inks them in walnut on a cream slice) */
  var GLYPH = {
    water: '<path d="M-3.4-13h6.8v3.2c0 2 3.6 3 3.6 6.6V10a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V-3.2c0-3.6 3.6-4.6 3.6-6.6Z" fill="#fff"/><rect x="-7" y="-.6" width="14" height="6" fill="#000" fill-opacity=".2"/>',
    hand: '<path d="M-8.2 2.4v-9.6a1.9 1.9 0 0 1 3.8 0v5.6h.8v-9.8a1.9 1.9 0 0 1 3.8 0v9.8h.8v-8.6a1.9 1.9 0 0 1 3.8 0v9h.8v-5.4a1.8 1.8 0 0 1 3.6 0V3.4c0 5.8-3.6 9.8-9.2 9.8-3.9 0-6-1.6-8-4.4l-4.2-6.2a2 2 0 0 1 3-2.5Z" fill="#fff"/>',
    scream: '<path d="M-12.5-3.6h5l9.6-7v21.2l-9.6-7h-5Z" fill="#fff"/><path d="M6-5.4a7 7 0 0 1 0 10.8M9.6-9.6a12.4 12.4 0 0 1 0 19.2" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>',
    star: '<path d="' + starPath(0, 0.6, 13.4, 5.8) + '" fill="#fff" stroke="#8A5600" stroke-width="1.4" stroke-linejoin="round"/>',
    shades: '<path d="M-13.6-4.6h11.4a1.1 1.1 0 0 1 1.1 1.3C-1.6 2-4 5.4-7.6 5.4c-3.4 0-5.9-3-6.9-8.6a1.1 1.1 0 0 1 .9-1.4Z" fill="#fff"/><path transform="scale(-1 1)" d="M-13.6-4.6h11.4a1.1 1.1 0 0 1 1.1 1.3C-1.6 2-4 5.4-7.6 5.4c-3.4 0-5.9-3-6.9-8.6a1.1 1.1 0 0 1 .9-1.4Z" fill="#fff"/><path d="M-2-3.2c1.2-1 2.8-1 4 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
    ferris: '<path d="M0-2.4L-6.4 13M0-2.4L6.4 13M-8.6 13H8.6" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/><path d="M0-11.6v18.4M-9.2-2.4H9.2M-6.5-8.9l13 13M6.5-8.9l-13 13" fill="none" stroke="#fff" stroke-width="1.2"/><circle cx="0" cy="-2.4" r="9.2" fill="none" stroke="#fff" stroke-width="2.3"/><circle cx="0" cy="-11.6" r="2.3" fill="#fff"/><circle cx="9.2" cy="-2.4" r="2.3" fill="#fff"/><circle cx="-9.2" cy="-2.4" r="2.3" fill="#fff"/><circle cx="0" cy="6.8" r="2.3" fill="#fff"/>',
    shirt: '<path d="M-5-11.4c1.2 2.2 3 3.2 5 3.2s3.8-1 5-3.2l8.4 3.8-3 6.4-3.4-1.5V12H-7V-2.7l-3.4 1.5-3-6.4Z" fill="#fff"/><path d="M0 2.2c1.5-2.4 4.6-1.2 4.6 1.2C4.6 5.6 2 7.6 0 9c-2-1.4-4.6-3.4-4.6-5.6C-4.6 1-1.5-.2 0 2.2Z" fill="#000" fill-opacity=".28"/>',
    robot: '<path d="M0-7.4v-4.4" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="0" cy="-12.6" r="2.3" fill="#fff"/><rect x="-13.2" y="-1.6" width="3.4" height="6.4" rx="1.3" fill="#fff"/><rect x="9.8" y="-1.6" width="3.4" height="6.4" rx="1.3" fill="#fff"/><rect x="-10" y="-7.4" width="20" height="18" rx="4.4" fill="#fff"/><circle cx="-4.4" cy="-.4" r="2.5" fill="#000" fill-opacity=".6"/><circle cx="4.4" cy="-.4" r="2.5" fill="#000" fill-opacity=".6"/><rect x="-5.2" y="5" width="10.4" height="2.6" rx="1.3" fill="#000" fill-opacity=".6"/>'
  };

  /* ================================================================================================= create */
  function create(host, o) {
    o = o || {};
    var meta = byId(o.game) || GAMES[0], id = meta.id;
    var env = { theme: o.theme === 'light' ? 'light' : 'dark', festival: o.festival === 'nb' ? 'nb' : 'bp', motion: o.motion === 'reduced' ? 'reduced' : 'full', age: o.age === 'minor' ? 'minor' : 'adult' };
    var phase = 'ready', dead = false, running = false, raf = 0, k = 1, lastReal = 0, lastFrame = 0, fxClock = 0, fxQ = [];
    var score = 0, xp = 0, rank = '', credited = null, tier = 1, best = typeof o.best === 'number' ? o.best : null, newBest = false, plays = 0;
    var ending = false, endT = 0, endDur = 0, lastShout = '', keyOn = false, drag = null, kbd = false;
    var root = null, stage = null, mainBtn = null, fx = null, G = null;
    var seed = (typeof o.seed === 'number' ? o.seed : Math.floor(Math.random() * 4294967296)) >>> 0;
    function rnd() { seed = (seed + 0x6D2B79F5) >>> 0; var t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    function speed() { var s = 1; try { s = typeof o.speed === 'function' ? +o.speed() : 1; } catch (e) { s = 1; } return s > 0 && isFinite(s) ? s : 1; }
    function full() { return env.motion === 'full'; }
    function q(sel) { return root ? root.querySelector(sel) : null; }
    function kick(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

    /* ---------- effects: every node lives in the stage's fx layer and is swept by the frame loop (no timer) ---------- */
    function timed(n, ms) { fxQ.push({ n: n, at: fxClock + ms }); }
    function sweep(all) { for (var i = fxQ.length - 1; i >= 0; i--) if (all || fxQ[i].at <= fxClock) { var n = fxQ[i].n; if (n && n.parentNode) n.parentNode.removeChild(n); fxQ.splice(i, 1); } }
    function shout(text, mod) {
      lastShout = text; if (!fx) return;
      var old = fx.querySelectorAll('.arcade__shout'); for (var i = 0; i < old.length; i++) if (old[i].parentNode) old[i].parentNode.removeChild(old[i]);
      var n = doc.createElement('div'); n.className = 'arcade__shout t-display' + (mod ? ' arcade__shout--' + mod : ''); n.textContent = text;
      if (text.length > 9) n.setAttribute('data-long', '1');
      fx.appendChild(n); timed(n, 950);
    }
    function pop(text, x, y, mod) {
      if (!fx) return;
      var n = doc.createElement('span'); n.className = 'arcade__pop t-display' + (mod ? ' arcade__pop--' + mod : ''); n.textContent = text;
      n.style.left = f(x) + 'px'; n.style.top = f(y) + 'px'; fx.appendChild(n); timed(n, 800);
    }
    function burst(x, y, n, colors, reach) {
      if (!fx || !full()) return;
      for (var i = 0; i < n; i++) {
        var p = doc.createElement('i'), a = Math.random() * Math.PI * 2, d = (reach || 90) * (0.45 + Math.random() * 0.75);
        p.className = 'arcade__p'; p.style.left = f(x) + 'px'; p.style.top = f(y) + 'px';
        p.style.setProperty('--dx', f(Math.cos(a) * d) + 'px'); p.style.setProperty('--dy', f(Math.sin(a) * d - 20) + 'px');
        p.style.background = colors[i % colors.length]; p.style.width = p.style.height = f(5 + Math.random() * 7) + 'px';
        fx.appendChild(p); timed(p, 760);
      }
    }
    function pulse() { if (full()) kick(stage, 'is-pulse'); }
    function squash() { kick(mainBtn, 'is-hit'); }
    function endRound(revealMs) { if (ending) return; ending = true; endT = 0; endDur = revealMs; if (root) root.setAttribute('data-ending', '1'); if (mainBtn) mainBtn.setAttribute('aria-disabled', 'true'); }

    /* ================================================================================ BASS DROP (V10)
       Eight drops on a fixed timeline in three BPM phases (110, 128, 140: a ring lasts three beats). One or two drops are double: a twin ring
       two thirds of a beat behind, two taps. A tap is judged against the earliest ring still open: PERFECT within 90 ms, GOOD within 450 ms.
       Consecutive hits build the multiplier: x2 at 2, x3 at 4, FEVER (x4) at 6. Score = sum of (perfect 2, good 1) x multiplier. */
    function dropGame() {
      var BPM = [110, 128, 140], PH = [0, 0, 0, 1, 1, 1, 2, 2], N = 8, BEATS = 3, R0 = 172, RT = 78, WP = 0.09, WG = 0.45, MINT = 0.16, DEB = 0.1;
      var CIN = 0.9, cin = 0, cinShown = -1, cinEl = null;
      var rings = [], doubles = [], cur = 0, t = 0, total = 0, sinceTap = 9, over = false, grades = [], perfects = 0, goods = 0, misses = 0, streak = 0, bestStreak = 0, mult = 1, fever = false, grade = '', offset = null, maxScore = 46, shownPh = -1;
      var ringEls = [], svgEl, spk, pips, comboEl, shock, bpmEl, liveEl;
      function multOf(s) { return s >= 6 ? 4 : s >= 4 ? 3 : s >= 2 ? 2 : 1; }
      function plan() {
        var d1 = [2, 4, 5][Math.floor(rnd() * 3) % 3], two = rnd() < 0.5, at = 0, i, s = 0, m = 0;
        doubles = two ? [d1, 7] : [d1]; rings = [];
        for (i = 0; i < N; i++) {
          var beat = 60 / BPM[PH[i]], dur = BEATS * beat, dbl = doubles.indexOf(i) >= 0;
          at += dur; rings.push({ drop: i, twin: false, dbl: dbl, arrive: at, dur: dur, state: '', frozen: 0, outT: 0 });
          if (dbl) { at += beat * 2 / 3; rings.push({ drop: i, twin: true, dbl: true, arrive: at, dur: dur, state: '', frozen: 0, outT: 0 }); }
        }
        total = at + WG;
        for (i = 0; i < rings.length; i++) { s++; m += 2 * multOf(s); }
        maxScore = m;
      }
      function radius(rg) { return Math.max(RT - 34, R0 + (RT - R0) * ((t - (rg.arrive - rg.dur)) / rg.dur)); }
      function html() {
        var eq = '', sc = '', rg = '', pp = '', i;
        for (i = 0; i < 16; i++) eq += '<i style="--i:' + i + '"></i>';
        for (i = 0; i < 4; i++) { var p = polar(0, 0, 60, 45 + i * 90); sc += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="#3A4450"/>'; }
        for (i = 0; i < 10; i++) rg += '<circle class="arc-drop__ring" r="' + R0 + '" style="display:none"/>';
        for (i = 0; i < N; i++) pp += '<i data-drop="' + i + '"><b></b><b></b></i>';
        return '<div class="arcade__hud arcade__hud--drop"><b class="arc-drop__bpm" id="arcade-bpm"><span class="t-display">110</span> BPM</b><b class="arcade__live t-display" id="arcade-live">0</b></div>' +
          '<div class="arcade__pips arcade__pips--drop" id="arcade-pips">' + pp + '</div><div class="arc-drop__count" id="arc-count" aria-hidden="true"><i></i><i></i><i></i></div>' +
          '<div class="arc-drop">' + svgOpen('arc-drop__svg', '-180 -180 360 360') +
          '<circle class="arc-drop__guide" r="172"/><circle class="arc-drop__guide" r="125"/>' +
          '<circle class="arc-drop__zone" r="' + RT + '"/><circle class="arc-drop__zoneline" r="' + RT + '"/>' +
          '<g class="arc-drop__spk"><circle r="66" fill="#0B0F14" stroke="#2A323C" stroke-width="3"/>' + sc +
          '<circle r="54" fill="#151B23"/><circle r="54" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="6"/><circle r="45" fill="#1F2833"/><circle r="45" fill="none" stroke="#2E3946" stroke-width="2"/>' +
          '<circle r="33" fill="#161D26"/><circle class="arc-acc arc-drop__cap" r="20"/><circle r="20" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="3"/><circle cx="-7" cy="-7" r="5.5" fill="#fff" fill-opacity=".75"/>' +
          '<path d="M-40-21a45 45 0 0 1 19-19" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="5" stroke-linecap="round"/></g>' +
          rg + '</svg><div class="arc-drop__shock" id="arc-shock"></div></div>' +
          '<div class="arcade__combo t-display" id="arcade-combo"></div><div class="arc-eq" aria-hidden="true">' + eq + '</div>';
      }
      function mount() {
        ringEls = root ? [].slice.call(root.querySelectorAll('.arc-drop__ring')) : [];
        svgEl = q('.arc-drop__svg'); spk = q('.arc-drop__spk'); pips = q('#arcade-pips'); comboEl = q('#arcade-combo'); shock = q('#arc-shock'); cinEl = q('#arc-count'); bpmEl = q('#arcade-bpm'); liveEl = q('#arcade-live');
      }
      function hud() {
        var ph = PH[Math.min(N - 1, rings[Math.min(cur, rings.length - 1)].drop)];
        if (ph !== shownPh) {
          shownPh = ph;
          if (bpmEl) { bpmEl.firstChild.textContent = String(BPM[ph]); bpmEl.setAttribute('data-phase', String(ph + 1)); if (full() && ph > 0) kick(bpmEl, 'is-bump'); }
          if (stage) { stage.setAttribute('data-bpm', String(BPM[ph])); stage.style.setProperty('--beat', f(60 / BPM[ph]) + 's'); }
        }
        if (stage) stage.classList.toggle('is-fever', fever);
        if (comboEl) { var txt = fever ? 'FEVER' : mult > 1 ? 'x' + mult : ''; if (comboEl.textContent !== txt) { comboEl.textContent = txt; comboEl.setAttribute('data-mult', String(mult)); if (txt) kick(comboEl, 'is-on'); else comboEl.classList.remove('is-on'); } }
        if (liveEl && liveEl.textContent !== String(score)) { liveEl.textContent = String(score); if (full()) kick(liveEl, 'is-bump'); }
      }
      function begin() {
        cur = 0; t = 0; sinceTap = 9; over = false; grades = []; perfects = 0; goods = 0; misses = 0; streak = 0; bestStreak = 0; mult = 1; fever = false; grade = ''; offset = null; score = 0; shownPh = -1;
        cin = CIN; cinShown = -1; plan();
        for (var i = 0; i < ringEls.length; i++) { ringEls[i].setAttribute('class', 'arc-drop__ring'); ringEls[i].style.display = 'none'; }
        if (pips) for (i = 0; i < N; i++) { var p = pips.children[i]; p.className = doubles.indexOf(i) >= 0 ? 'is-double' : ''; p.children[0].className = ''; p.children[1].className = ''; }
        hud();
      }
      function countIn(dtReal) {                                  /* three pips, 0.3 s each; the rings and the play clock wait for them */
        if (cin <= 0) return;
        cin = Math.max(0, cin - (dtReal || 0) * speed());
        var lit = cin <= 0 ? 4 : Math.min(3, Math.floor((CIN - cin) / (CIN / 3)) + 1), i;
        if (lit === cinShown || !cinEl) return;
        cinShown = lit;
        for (i = 0; i < 3; i++) cinEl.children[i].className = i < lit ? 'is-on' : '';
        cinEl.className = 'arc-drop__count' + (lit > 3 ? '' : ' is-on');
        if (lit <= 3 && full()) kick(spk, 'is-kick');
      }
      function waves(n) {
        if (!shock || !full()) return;
        for (var i = 0; i < n; i++) { var w = doc.createElement('i'); w.style.setProperty('--d', i); shock.appendChild(w); timed(w, 700 + i * 140); }
      }
      function resolve(g) {
        var rg = rings[cur], was = fever, w = stage ? stage.offsetWidth : 361, h = stage ? stage.offsetHeight : 520, pts = 0;
        rg.state = g; rg.frozen = radius(rg); rg.outT = t; grade = g; grades.push(g); offset = Math.round((t - rg.arrive) * 1000);
        if (g === 'miss') { misses++; streak = 0; } else { streak++; if (streak > bestStreak) bestStreak = streak; if (g === 'perfect') perfects++; else goods++; }
        mult = multOf(streak); fever = streak >= 6;
        if (g !== 'miss') { pts = (g === 'perfect' ? 2 : 1) * mult; score += pts; }
        var pip = pips ? pips.children[rg.drop] : null; if (pip) { pip.children[rg.twin ? 1 : 0].className = 'is-' + g; if (!rg.dbl) pip.children[1].className = 'is-' + g; }
        var el = ringEls[cur]; if (el) el.setAttribute('class', 'arc-drop__ring is-out is-' + g);
        if (g === 'perfect') { shout('PERFECT!', 'perfect'); waves(2); pulse(); if (full()) kick(spk, 'is-kick'); pop('+' + pts, w / 2, h / 2 - 96, 'good'); burst(w / 2, h / 2, fever ? 22 : 14, fever ? ['#FFC83D', '#FF8A1F', '#fff'] : ['var(--accent)', '#fff'], 130); }
        else if (g === 'good') { shout('GOOD', 'good'); waves(1); if (full()) kick(spk, 'is-kick'); pop('+' + pts, w / 2, h / 2 - 96, 'small'); }
        else { shout('MISS', 'miss'); if (full()) kick(spk, 'is-miss'); }
        if (fever && !was) { lastShout = 'FEVER'; pulse(); }
        cur++;
        if (cur >= rings.length) { over = true; endRound(900); }
        hud();
      }
      function advance(dt) {
        if (over || cin > 0) return;
        t += dt; sinceTap += dt;
        while (!over && cur < rings.length && t > rings[cur].arrive + WG) resolve('miss');
      }
      function tap() {
        if (over || cin > 0 || sinceTap < DEB) return false;
        var rg = rings[cur]; if (!rg || t < rg.arrive - rg.dur + MINT) return false;      /* no ring on screen yet: nothing to hit, nothing to burn */
        sinceTap = 0;
        var a = Math.abs(t - rg.arrive); resolve(a <= WP ? 'perfect' : a <= WG ? 'good' : 'miss'); return true;
      }
      function draw(dtReal) {
        countIn(dtReal);
        var near = 0;
        for (var i = 0; i < ringEls.length; i++) {
          var el = ringEls[i], rg = rings[i];
          if (!rg || cin > 0 || t < rg.arrive - rg.dur || (rg.state && t - rg.outT > 0.34)) { if (el.style.display !== 'none') el.style.display = 'none'; continue; }
          if (el.style.display === 'none') el.style.display = '';
          var r = rg.state ? rg.frozen : radius(rg);
          el.setAttribute('r', f(r));
          el.style.opacity = rg.state ? '' : f(Math.min(1, (t - (rg.arrive - rg.dur)) * 5));
          if (!rg.state && i === cur) near = clamp(1 - Math.abs(r - RT) / 70, 0, 1);
        }
        if (svgEl) svgEl.style.setProperty('--near', f(near));
      }
      plan();
      return {
        html: html, mount: mount, begin: begin, advance: advance, tap: tap, draw: draw,
        timeLeft: function () { return over ? 0 : Math.max(0, total - t); },
        round: function () { return Math.min(N, (rings[Math.min(cur, rings.length - 1)] || { drop: 0 }).drop + 1); }, rounds: N, combo: function () { return streak; },
        extra: function () {
          var rg = rings[Math.min(cur, rings.length - 1)], live = !over && cur < rings.length, ph = PH[rg.drop];
          return { bpm: BPM[ph], bpmPhase: ph + 1, mult: mult, fever: fever, streak: streak, 'double': !!rg.dbl, grade: grade,
            ring: f(over ? 1 : clamp((t - (rg.arrive - rg.dur)) / rg.dur, 0, 1)), offsetMs: live ? Math.round((t - rg.arrive) * 1000) : offset, lastOffsetMs: offset,
            drop: rg.drop + 1, drops: N, ringIndex: cur, rings: rings.length, doubles: doubles.map(function (d) { return d + 1; }), twin: !!rg.twin,
            grades: grades.slice(), perfects: perfects, goods: goods, misses: misses, bestStreak: bestStreak, maxScore: maxScore, countIn: f(cin), clock: f(t),
            windows: { perfectMs: WP * 1000, goodMs: WG * 1000 } };
        },
        result: function () { var fr = maxScore ? score / maxScore : 0, tr = fr >= 0.85 ? 3 : fr >= 0.5 ? 2 : fr >= 0.2 ? 1 : 0; return { score: score, xp: clamp(round5(100 + 4 * score), 100, 200), rank: RANKS.drop[tr], tier: tr + 1 }; },
        scoreHtml: function () { return '<b class="t-display">' + score + '</b><span>points · best streak ' + bestStreak + '</span>'; }
      };
    }

    /* ================================================================================ SHAORMA CATCH (V10)
       Twenty-six drawn items fall for 15 s; the fall speeds up at 5 s and at 10 s. Every third catch in a row adds +10 (x3, x6 ...). One rare
       Golden Shaorma with extra sauce (+80) falls fast. Hazards break the streak: a dead battery (-15), an empty cup and a crumpled wrapper (-20).
       The tray follows a drag anywhere (field or pad), a tap on a half steps, the arrow keys step. */
    function catchGame() {
      var T = 15, N = 26, PAD = 58, STEP = 0.25, GOODR = 52, BADR = 38, PTS = { wrap: 30, water: 25, shades: 20, gold: 80, battery: -15, cup: -20, paper: -20 };
      var t = 0, plan = [], next = 0, items = [], tray = 0.5, target = 0.5, w = 361, h = 520, line = 420, streak = 0, bestStreak = 0, caught = 0, golden = 0, hazards = 0, missed = 0, bonus = 0, level = 1, over = false, uid = 0, moved = false;
      var itemsEl, trayEl, liveEl, barEl, spdEl, strEl;
      var SPR = {
        gold: function () { return svgOpen('arc-sprite', '0 0 64 64') + giWrapBody('arc-gold-') + '</svg>'; },
        cup: function () {
          return svgOpen('arc-sprite', '0 0 60 60') + '<g transform="rotate(24 30 30)">' +
            '<path d="M17 14h26l-3.6 34a4 4 0 0 1-4 3.6H24.6a4 4 0 0 1-4-3.6Z" fill="url(#arc-s-cu)" stroke="#5E6772" stroke-width="1" stroke-linejoin="round"/>' +
            '<path d="M19.4 27h21.2l-.9 9H20.3Z" fill="#E2483A"/>' +
            '<ellipse cx="30" cy="14" rx="13.6" ry="3.8" fill="#12151B" stroke="#8C96A2" stroke-width="1.4"/>' +
            '<path d="M33 14L39.5 2.5l6-.5" fill="none" stroke="#E2483A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="M22.4 40.5l.8 8" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.8" stroke-linecap="round"/></g></svg>';
        },
        paper: function () {
          return svgOpen('arc-sprite', '0 0 60 60') +
            '<path d="M13 25l8-12 13-4 12 7 4 14-6 12-14 6-12-6-6-9Z" fill="url(#arc-s-pa)" stroke="#5E6772" stroke-width="1" stroke-linejoin="round"/>' +
            '<path d="M21 13l6 13-14-1M27 26l19-10M27 26l23 4M27 26l3 22M27 26l-9 16M44 42L27 26" fill="none" stroke="#7F8A96" stroke-width="1.1" stroke-linejoin="round"/>' +
            '<path d="M34 9l-7 17 19-10Z" fill="#fff" fill-opacity=".5"/><path d="M30 48l14-6 6-12-23-4Z" fill="#000" fill-opacity=".12"/>' +
            '<path d="M36.5 30.5l5 5M41.5 30.5l-5 5" fill="none" stroke="#E2483A" stroke-width="2.4" stroke-linecap="round"/></svg>';
        }
      };
      /* one set of gradients and grain for every falling copy (a zero-size svg, never display:none: a hidden gradient does not resolve) */
      function defs() {
        return svgOpen('arc-defs', '0 0 1 1', ' width="0" height="0"') + '<defs>' + giWrapDefs('arc-wrap-') + giWrapDefs('arc-gold-', true) +
          giLin('arc-s-pl', 21, 0, 39, 0, '0 #8FC3E6|.25 #F2FAFF|.6 #CFEBFB|1 #76ACD2') + giLin('arc-s-wa', 22, 0, 38, 0, '0 #1E86D8|.3 #5CC0FF|1 #1670BD') + giLin('arc-s-cp', 0, 3, 0, 10, '0 #3F86FF|1 #1247B8') +
          giLin('arc-s-ln', 0, 21, 0, 38, '0 #8478FF|.45 #3A2FC0|1 #170F5E') + giLin('arc-s-bt', 0, 17, 0, 43, '0 #5A636F|.5 #2A3038|1 #14171C') +
          giLin('arc-s-cu', 17, 0, 43, 0, '0 #BFC7D0|.3 #FBFCFD|.7 #E3E8ED|1 #A6B0BB') + giLin('arc-s-pa', 13, 9, 50, 48, '0 #F4F6F8|1 #B4BDC7') + '</defs></svg>';
      }
      function sprite(kk) { return (SPR[kk] || SPRITE[kk])(); }
      function bad(kk) { return PTS[kk] < 0; }
      function lvl(at) { return at >= 10 ? 1.5 : at >= 5 ? 1.25 : 1; }
      function ux(u) { return PAD + u * (w - 2 * PAD); }
      function html() {
        return '<div class="arcade__hud"><div class="arcade__time"><i id="arcade-timebar"></i></div>' +
          '<span class="arc-catch__speed" id="arcade-speed" data-speed="1" aria-hidden="true"><i></i><i></i><i></i></span><b class="arcade__live t-display" id="arcade-live">0</b></div>' +
          '<b class="arc-catch__streak t-display" id="arcade-streak"></b>' +
          '<div class="arc-catch">' + defs() + '<div class="arc-catch__floor"></div><div class="arc-catch__items" id="arc-items"></div><div class="arc-catch__tray" id="arc-tray"><div class="arc-catch__trayin">' + SPRITE.tray() + '</div></div></div>';
      }
      function measure() { w = (stage && stage.offsetWidth) || 361; h = (stage && stage.offsetHeight) || 520; line = h - 92; }
      function mount() { itemsEl = q('#arc-items'); trayEl = q('#arc-tray'); liveEl = q('#arcade-live'); barEl = q('#arcade-timebar'); spdEl = q('#arcade-speed'); strEl = q('#arcade-streak'); measure(); place(); }
      function makePlan() {
        var bag = [], i, j, tmp;
        function put(kk, n) { while (n-- > 0) bag.push(kk); }
        put('wrap', 9); put('water', 6); put('shades', 4); put('battery', 2); put('cup', 2); put('paper', 2);
        for (i = bag.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp; }
        /* the first thing that falls is a wrap, straight onto the tray; no hazard in the first two; never two hazards in a row */
        j = bag.indexOf('wrap'); tmp = bag[0]; bag[0] = bag[j]; bag[j] = tmp;
        for (var pass = 0; pass < 5; pass++) for (i = 1; i < bag.length; i++) if (bad(bag[i]) && (i < 2 || bad(bag[i - 1]))) {
          for (j = bag.length - 1; j > 1; j--) if (!bad(bag[j]) && !bad(bag[j - 1]) && (j + 1 >= bag.length || !bad(bag[j + 1])) && j !== i && j !== i + 1 && j !== i - 1) { tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp; break; }
        }
        bag.splice(9 + Math.floor(rnd() * 10), 0, 'gold');      /* the golden one: once, in the faster two thirds */
        /* five lanes, one step of the tray apart. A good item lands one or two lanes from the last one (always reachable);
           a hazard mostly falls where the tray was last needed, so moving on to the next snack is also the dodge. */
        var lane = 2, badLane = -1; plan = [];
        for (i = 0; i < N; i++) {
          var nl = 2, dir = rnd() < 0.5 ? -1 : 1, at = 0.3 + i * (12.9 / (N - 1)) + (i ? (rnd() - 0.5) * 0.1 : 0);
          if (i && bad(bag[i])) { nl = rnd() < 0.6 ? lane : lane + dir; if (nl < 0 || nl > 4) nl = lane - dir; badLane = nl; }
          else if (i) {
            var st = bag[i] === 'gold' || rnd() < 0.65 ? 1 : 2; nl = lane + dir * st; if (nl < 0 || nl > 4) nl = lane - dir * st;
            if (nl === badLane) { nl = lane - dir * st; if (nl < 0 || nl > 4 || nl === badLane) nl = lane + (lane < 2 ? 1 : -1) * (st === 1 ? 2 : 1); }
            nl = clamp(nl, 0, 4); lane = nl; badLane = -1;
          }
          plan.push({ k: bag[i], u: nl / 4, at: at, fall: bag[i] === 'gold' ? 1.0 : 1.9 / lvl(at) });
        }
      }
      function hud() {
        if (spdEl) spdEl.setAttribute('data-speed', level >= 1.5 ? '3' : level >= 1.25 ? '2' : '1');
        if (strEl) { var txt = streak >= 2 ? 'x' + streak : ''; if (strEl.textContent !== txt) { strEl.textContent = txt; strEl.setAttribute('data-hot', streak >= 6 ? '1' : '0'); } }
        if (liveEl && liveEl.textContent !== String(score)) { liveEl.textContent = String(score); if (full()) kick(liveEl, 'is-bump'); }
      }
      function begin() {
        t = 0; next = 0; streak = 0; bestStreak = 0; caught = 0; golden = 0; hazards = 0; missed = 0; bonus = 0; level = 1; over = false; score = 0; tray = target = 0.5; moved = false;
        for (var i = 0; i < items.length; i++) if (items[i].el && items[i].el.parentNode) items[i].el.parentNode.removeChild(items[i].el);
        items = []; measure(); makePlan(); hud(); place();
      }
      function spawn(p) {
        var el = null;
        if (itemsEl) { el = doc.createElement('div'); el.className = 'arc-item arc-item--' + p.k + (bad(p.k) ? ' arc-item--bad' : ''); el.innerHTML = sprite(p.k); itemsEl.appendChild(el); }
        items.push({ id: ++uid, k: p.k, u: p.u, y: -34, v: (line + 34) / p.fall, rot: (rnd() - 0.5) * 30, vr: (rnd() - 0.5) * 120, el: el });
      }
      function collect(it) {
        var pts = PTS[it.k], x = ux(it.u);
        if (pts > 0) {
          caught++; streak++; if (streak > bestStreak) bestStreak = streak;
          var extra = streak % 3 === 0 ? 10 : 0; bonus += extra; score += pts + extra;
          pop('+' + pts, x, line - 34, it.k === 'gold' ? 'gold' : 'good'); if (full()) kick(trayEl, 'is-catch');
          if (extra) { pop('x' + streak, clamp(x, 70, w - 70), line - 84, 'hot'); lastShout = 'x' + streak; }
          if (it.k === 'gold') { golden++; shout('GOLDEN!', 'gold'); pulse(); burst(x, line - 6, 22, ['#FFC83D', '#FFF0B8', '#fff'], 110); }
          else burst(x, line - 6, 7, ['var(--accent)', '#fff', '#FFD23C'], 56);
          if (streak === 9) shout('UNSTOPPABLE!', 'perfect');
        } else {
          hazards++; streak = 0; score = Math.max(0, score + pts);
          pop('−' + Math.abs(pts), x, line - 34, 'bad'); if (full()) { kick(trayEl, 'is-ouch'); kick(stage, 'is-ouch'); }
        }
        hud();
      }
      function advance(dt) {
        if (over) return;
        t += dt;
        var lv = lvl(t); if (lv !== level) { level = lv; shout('FASTER!', 'good'); hud(); if (full()) kick(spdEl, 'is-bump'); }
        while (next < N && plan[next].at <= t) spawn(plan[next++]);
        for (var i = items.length - 1; i >= 0; i--) {
          var it = items[i]; it.y += it.v * dt; it.rot += it.vr * dt;
          var gone = false;
          if (it.y >= line - 24 && it.y <= line + 22 && Math.abs(ux(it.u) - ux(tray)) < (bad(it.k) ? BADR : GOODR)) { collect(it); gone = true; }
          else if (it.y > h + 40) { if (!bad(it.k)) { missed++; if (streak) { streak = 0; hud(); } } gone = true; }
          if (gone) { if (it.el && it.el.parentNode) it.el.parentNode.removeChild(it.el); items.splice(i, 1); }
        }
        if (t >= T) { over = true; endRound(650); }
      }
      function place() {
        if (trayEl) trayEl.style.transform = 'translate3d(' + f(ux(tray)) + 'px,' + f(line) + 'px,0)';
        for (var i = 0; i < items.length; i++) { var it = items[i]; if (it.el) it.el.style.transform = 'translate3d(' + f(ux(it.u)) + 'px,' + f(it.y) + 'px,0) rotate(' + f(full() ? it.rot : 0) + 'deg)'; }
        if (barEl) barEl.style.transform = 'scaleX(' + f(clamp(1 - t / T, 0, 1)) + ')';
      }
      function draw(dtReal) { if (tray !== target) { tray += (target - tray) * (1 - Math.exp(-dtReal * 26)); if (Math.abs(target - tray) < 0.002) tray = target; } place(); }
      return {
        html: html, mount: mount, begin: begin, advance: advance, draw: draw, tap: function () { return false; },
        moveTo: function (frac) { moved = true; target = clamp((frac * w - PAD) / (w - 2 * PAD), 0, 1); },
        setTray: function (u) { moved = true; target = tray = clamp(+u || 0, 0, 1); place(); },
        step: function (dir) { moved = true; target = clamp(target + dir * STEP, 0, 1); },
        timeLeft: function () { return Math.max(0, T - t); }, round: function () { return next; }, rounds: N, combo: function () { return streak; },
        extra: function () {
          var list = items.map(function (it) { return { kind: it.k, points: PTS[it.k], x: f(it.u), y: f(clamp(it.y / line, -0.2, 1.3)) }; });
          return { streak: streak, golden: golden, hazards: hazards, speed: level, tray: f(tray), trayTarget: f(target), items: items.length, itemList: list, caught: caught, hits: hazards, missed: missed, spawned: next, total: N, bestStreak: bestStreak, bestCombo: bestStreak, streakBonus: bonus, clock: f(t), moved: moved };
        },
        result: function () { var tr = !moved ? 0 : score >= 480 ? 3 : score >= 300 ? 2 : score >= 200 ? 1 : 0; return { score: score, xp: clamp(round5(60 + score / 4), 60, 180), rank: RANKS['catch'][tr], tier: tr + 1 }; },
        scoreHtml: function () { return '<b class="t-display">' + score + '</b><span>points · best streak ' + bestStreak + '</span>'; }
      };
    }

    /* ================================================================================ CROWD LOUD (V10)
       Call and response in three waves of 4 s. A sweet-spot zone (green, gold core) sits on the meter and moves each wave. A press pushes the
       needle (2.6 dB; 4.4 dB on the beat of the lamp); it sinks by itself. The needle inside the zone fills the wave's bar (faster in the core);
       above the zone the meter overheats and the bar drains. Three full bars fire the pyro. Score = percent of zone time. */
    function loudGame() {
      var WAVES = [{ lo: 90, hi: 100, bpm: 100 }, { lo: 103, hi: 111, bpm: 128 }, { lo: 95, hi: 102, bpm: 150 }], WT = 4, T = 12, GAIN = 2.6, BEATGAIN = 4.4, BEATWIN = 0.09, NEED = 2.4, CX = 160, CY = 168, R = 126;
      var t = 0, level = 80, peak = 80, taps = 0, kickV = 0, pyro = false, over = false, wob = 0, wave = 0, fills = [0, 0, 0], heat = 0, inZone = false, hot = false, core = false, onBeat = false, beatHits = 0, lamp = 0, shownWave = -1, saidHot = false;
      var needle, dbEl, barEl, bars = [], readEl, zoneEl, coreEl, hotEl, lampEl, waveEls = [], meterEl;
      function ang(v) { return -90 + 180 * (v - 80) / 40; }
      function zone() { return WAVES[wave]; }
      function coreOf(z) { var d = (z.hi - z.lo) * 0.3; return [z.lo + d, z.hi - d]; }
      function beatDist() { var p = 60 / zone().bpm, tb = t - wave * WT, d = tb - Math.round(tb / p) * p; return Math.abs(d); }
      function sinceBeat() { var p = 60 / zone().bpm, tb = t - wave * WT; return tb - Math.floor(tb / p) * p; }
      function percent() { return Math.round(100 * (fills[0] + fills[1] + fills[2]) / 3); }
      function html() {
        var s = svgOpen('arc-loud__meter', '0 0 320 200'), i;
        s += '<path d="' + arcSeg(CX, CY, R, -90, 90) + '" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="26"/>';
        s += '<path class="arc-loud__hot" id="arc-hot" d="' + arcSeg(CX, CY, R, ang(100), 90) + '" fill="none" stroke="#FF3B30" stroke-width="22"/>';
        s += '<path class="arc-loud__zone" id="arc-zone" d="' + arcSeg(CX, CY, R, ang(90), ang(100)) + '" fill="none" stroke="#2FD67B" stroke-width="26"/>';
        s += '<path class="arc-loud__core" id="arc-core" d="' + arcSeg(CX, CY, R, ang(93), ang(97)) + '" fill="none" stroke="#FFC83D" stroke-width="26"/>';
        for (i = 0; i <= 8; i++) { var a = ang(80 + i * 5), p0 = polar(CX, CY, R + 17, a), p1 = polar(CX, CY, R + (i % 2 ? 23 : 29), a); s += '<path d="M' + p0[0] + ' ' + p0[1] + 'L' + p1[0] + ' ' + p1[1] + '" fill="none" stroke="#fff" stroke-opacity="' + (i % 2 ? '.35' : '.7') + '" stroke-width="' + (i % 2 ? 2 : 3) + '" stroke-linecap="round"/>'; }
        s += '<g id="arc-needle" transform="rotate(-90 ' + CX + ' ' + CY + ')"><path d="M' + (CX - 6) + ' ' + CY + 'L' + (CX - 1.6) + ' ' + (CY - R - 8) + 'h3.2L' + (CX + 6) + ' ' + CY + 'Z" fill="#fff"/><path d="M' + CX + ' ' + (CY - 40) + 'V' + (CY - R - 6) + '" fill="none" stroke="#FF3B30" stroke-width="2.4" stroke-linecap="round"/></g>';
        s += '<circle cx="' + CX + '" cy="' + CY + '" r="19" fill="#12171E" stroke="#fff" stroke-width="3"/><circle class="arc-loud__lamp" id="arc-lamp" cx="' + CX + '" cy="' + CY + '" r="11"/></svg>';
        var b = ''; for (i = 0; i < 17; i++) b += '<i></i>';
        var sp = ''; for (i = 0; i < 16; i++) sp += '<path d="' + wedge(0, 0, i % 2 ? 150 : 104, i * 22.5 - 5, i * 22.5 + 5) + '" fill="' + (i % 2 ? '#FFD23C' : '#fff') + '"/>';
        return '<div class="arcade__hud arcade__hud--loud"><div class="arc-loud__waves" id="arcade-waves"><i data-wave="1"><b></b></i><i data-wave="2"><b></b></i><i data-wave="3"><b></b></i></div></div>' +
          '<div class="arc-loud"><div class="arc-loud__burst" id="arc-burst">' + svgOpen('arc-loud__burstsvg', '-160 -160 320 320') + sp + '<circle r="46" fill="#FFF3C4"/><circle r="30" fill="#fff"/></svg></div>' +
          '<div class="arc-loud__jet arc-loud__jet--l"></div><div class="arc-loud__jet arc-loud__jet--r"></div>' + s +
          '<div class="arc-loud__read" id="arc-read"><b class="t-display" id="arcade-db">80</b><span>dB</span></div><div class="arc-loud__bars" id="arc-bars" aria-hidden="true">' + b + '</div></div>';
      }
      function mount() {
        needle = q('#arc-needle'); dbEl = q('#arcade-db'); readEl = q('#arc-read'); zoneEl = q('#arc-zone'); coreEl = q('#arc-core'); hotEl = q('#arc-hot'); lampEl = q('#arc-lamp'); meterEl = q('.arc-loud__meter');
        var be = q('#arc-bars'); bars = be ? [].slice.call(be.children) : [];
        var we = q('#arcade-waves'); waveEls = we ? [].slice.call(we.children) : [];
        shownWave = -1; draw(0);
      }
      function begin() { t = 0; level = 80; peak = 80; taps = 0; kickV = 0; pyro = false; over = false; wave = 0; fills = [0, 0, 0]; heat = 0; inZone = false; hot = false; core = false; onBeat = false; beatHits = 0; lamp = 0; shownWave = -1; saidHot = false; score = 0; if (stage) stage.classList.remove('is-pyro'); }
      function fire() {
        var w = stage ? stage.offsetWidth : 361, h = stage ? stage.offsetHeight : 520;
        pyro = true; over = true; if (stage) stage.classList.add('is-pyro'); shout('PYRO UNLOCKED!', 'perfect');
        burst(w / 2, h * 0.4, 34, ['#FFD23C', '#fff', '#FF8A1F', 'var(--accent)'], 190); burst(w * 0.14, h * 0.7, 12, ['#FFD23C', '#FF8A1F'], 120); burst(w * 0.86, h * 0.7, 12, ['#FFD23C', '#FF8A1F'], 120);
        endRound(1600);
      }
      function advance(dt) {
        if (over) return;
        t += dt;
        var wv = Math.min(2, Math.floor(t / WT)); if (wv !== wave) { wave = wv; saidHot = false; }
        level = Math.max(80, level - (6.5 + 0.14 * (level - 80)) * dt);
        var z = zone(), c = coreOf(z);
        inZone = level >= z.lo && level <= z.hi; hot = level > z.hi; core = inZone && level >= c[0] && level <= c[1];
        heat = hot ? Math.min(1, heat + dt * 2.2) : Math.max(0, heat - dt * 1.6);
        if (fills[wave] < 1) {
          if (inZone) { fills[wave] = Math.min(1, fills[wave] + dt * (core ? 1.4 : 1) / NEED); if (fills[wave] >= 1) { score = percent(); if (fills[0] >= 1 && fills[1] >= 1 && fills[2] >= 1) { fire(); return; } shout('FULL!', 'perfect'); pulse(); } }
          else if (hot) { fills[wave] = Math.max(0, fills[wave] - dt * 0.6 / NEED); if (!saidHot && heat > 0.5) { saidHot = true; shout('TOO HOT!', 'miss'); } }
        }
        score = percent();
        if (t >= T) { over = true; endRound(700); }
      }
      function tap() {
        if (over) return false;
        onBeat = beatDist() <= BEATWIN; if (onBeat) beatHits++;
        var g = onBeat ? BEATGAIN : GAIN;
        taps++; level = Math.min(120, level + g); if (level > peak) peak = level; kickV = Math.min(5, kickV + 2);
        var w = stage ? stage.offsetWidth : 361, h = stage ? stage.offsetHeight : 520;
        if (fx && fx.querySelectorAll('.arcade__pop').length < 5) pop('+' + Math.round(g), w * (onBeat ? [0.13, 0.87][taps % 2] : [0.16, 0.84, 0.3, 0.7, 0.22][taps % 5]), h - 118 - (taps % 2) * 16, onBeat ? 'beat' : 'small');
        if (full() && readEl) kick(readEl, 'is-bump');
        return true;
      }
      function draw(dtReal) {
        kickV *= Math.exp(-(dtReal || 0) * 12); wob += (dtReal || 0);
        var shown = clamp(level + kickV, 80, 121), fr = clamp((shown - 80) / 40, 0, 1.03), z = zone(), c = coreOf(z), i;
        if (needle) needle.setAttribute('transform', 'rotate(' + f(-90 + 180 * fr) + ' ' + CX + ' ' + CY + ')');
        if (wave !== shownWave) {
          shownWave = wave;
          if (zoneEl) zoneEl.setAttribute('d', arcSeg(CX, CY, R, ang(z.lo), ang(z.hi)));
          if (coreEl) coreEl.setAttribute('d', arcSeg(CX, CY, R, ang(c[0]), ang(c[1])));
          if (hotEl) hotEl.setAttribute('d', arcSeg(CX, CY, R, ang(z.hi), 90));
          if (meterEl && full() && phase === 'playing') kick(meterEl, 'is-move');
        }
        if (meterEl) { meterEl.setAttribute('data-zone', pyro ? 'pyro' : hot ? 'hot' : core ? 'core' : inZone ? 'in' : 'out'); meterEl.style.setProperty('--heat', f(heat)); }
        if (lampEl) { lamp = phase === 'playing' && !over ? clamp(1 - sinceBeat() / 0.16, 0, 1) : 0; lampEl.style.opacity = full() ? f(0.22 + 0.78 * lamp) : (lamp > 0 ? '1' : '0.3'); }
        for (i = 0; i < waveEls.length; i++) {
          var el = waveEls[i]; el.firstChild.style.transform = 'scaleX(' + f(fills[i]) + ')';
          el.className = (fills[i] >= 1 ? 'is-full' : '') + (i === wave && !over ? ' is-now' : '');
        }
        if (dbEl) { var txt = String(Math.floor(level + 1e-6)); if (dbEl.textContent !== txt) dbEl.textContent = txt; }
        if (stage) { stage.style.setProperty('--lvl', f(heat)); }
        for (i = 0; i < bars.length; i++) { var base = 0.35 + 0.65 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1), live = full() ? 0.62 + 0.38 * Math.sin(wob * (9 + (i % 5) * 2.3) + i) : 0.85; bars[i].style.transform = 'scaleY(' + f(0.06 + clamp((level - 80) / 40, 0, 1) * base * live) + ')'; }
      }
      return {
        html: html, mount: mount, begin: begin, advance: advance, tap: tap, draw: draw,
        timeLeft: function () { return over ? 0 : Math.max(0, T - t); }, round: function () { return wave + 1; }, rounds: 3, combo: function () { return taps; },
        extra: function () { var z = zone(), c = coreOf(z); return { wave: wave + 1, waves: 3, zone: { lo: z.lo, hi: z.hi }, core: { lo: f(c[0]), hi: f(c[1]) }, inZone: inZone, inCore: core, heat: f(heat), overheat: hot, fill: f(fills[wave]), fills: fills.map(f), onBeat: onBeat, beatHits: beatHits, beatMs: Math.round(60000 / z.bpm), toBeatMs: Math.round(beatDist() * 1000), tempo: z.bpm, percent: percent(), db: f(level), peak: f(peak), taps: taps, pyro: pyro, gainDb: GAIN, beatGainDb: BEATGAIN, clock: f(t) }; },
        result: function () {
          var pc = percent(), all = fills[0] >= 1 && fills[1] >= 1 && fills[2] >= 1, tr = all ? 3 : pc >= 60 ? 2 : pc >= 25 ? 1 : 0;
          return { score: pc, xp: all ? 150 : Math.min(140, 60 + round5(0.8 * pc)), rank: RANKS.loud[tr], tier: tr + 1 };
        },
        scoreHtml: function () { return '<b class="t-display">' + score + '%</b><span>in the zone</span>'; }
      };
    }

    /* ================================================================================ SPIN CHAOS (V10)
       The first spin lands on one of V9's eight prizes. Then the offer: collect it, or `Double or chaos` on a rarer, wilder bonus wheel
       (x2, x2, x1.5, JACKPOT 150, two CHAOS: keep half, two festival challenges that pay +25 on top). XP = the result, held in 50 to 150. */
    function spinGame() {
      var T = 4, TB = 3.2, TURNS = 5, S = 0.3;
      var BONUS = [
        { k: 'x2', label: 'x2', rank: 'DOUBLE UP', c: '#1F7A78' },
        { k: 'chaos', label: '1/2', rank: 'CHAOS', text: 'Chaos: keep half', c: '#2A1705' },
        { k: 'x15', label: 'x1.5', rank: 'NICE BUMP', c: '#F2E6C8' },
        { k: 'charm', label: '+25', rank: 'CHARM TRADER', text: 'Trade a bracelet charm', kid: 'Trade a bracelet charm with a friend', c: '#B9382F' },
        { k: 'x2', label: 'x2', rank: 'DOUBLE UP', c: '#1F7A78' },
        { k: 'chaos', label: '1/2', rank: 'CHAOS', text: 'Chaos: keep half', c: '#2A1705' },
        { k: 'jackpot', label: '150', rank: 'JACKPOT', text: 'JACKPOT', c: 'url(#arc-wheel-jp)' },
        { k: 'dance', label: '+25', rank: 'GREEN DANCER', text: 'Dance with the next person in green', kid: 'Dance with a friend in green', c: '#F2E6C8' }
      ];
      var BG = {
        bolt: '<path d="M3-13L-8 2h6l-3 11L8-3H2Z" fill="#FFC83D" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>',
        charm: '<circle cx="0" cy="-8" r="4" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M0-4L7 4 0 13-7 4Z" fill="#fff"/><path d="M0-4L3 4 0 13-3 4Z" fill="#000" fill-opacity=".18"/>',
        dance: '<circle cx="1" cy="-10" r="3.4" fill="#fff"/><path d="M1-6v8M1-4l-7-4M1-4l7 3M1 2l-5 10M1 2l6 9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
        up: '<path d="M0-12l9 10H4v12h-8V-2h-5Z" fill="#fff"/>'
      };
      function dare(i) { var g = SEGS[i]; return env.age === 'minor' && g.kid ? g.kid : g.text; }
      function rankOf(i) { var g = SEGS[i]; return env.age === 'minor' && g.kr ? g.kr : (g.r || dare(i).toUpperCase()); }
      function btext(i) { var b = BONUS[i]; return env.age === 'minor' && b.kid ? b.kid : (b.text || ''); }
      var t = 0, a0 = 0, a1 = 0, angle = -22.5, landing = null, forced = null, forcedB = null, spinning = false, over = false, vel = 0, dur = T;
      var stg = 'first', offer = 0, bonus = null, final = 0, face = 'prize';
      var wheel, ptr, svgEl, offerEl = null;
      function pay(i) { var b = BONUS[i], raw = b.k === 'x2' ? offer * 2 : b.k === 'x15' ? round5(offer * 1.5) : b.k === 'jackpot' ? 150 : b.k === 'chaos' ? round5(offer / 2) : offer + 25; return clamp(raw, 50, 150); }
      function segAt(a) { return Math.floor(((((-a) % 360) + 360) % 360) / 45) % 8; }
      /* V10 fix V-13 · the wheel is the icon's wheel: lacquered slices in cream, teal and red (walnut for CHAOS, brass leaf for the JACKPOT),
         brass spokes and pegs, a brass rim, hub and pointer. The gloss lies over the turning disc and does not turn with it. */
      var CREAM = '#F2E6C8', WALNUT = '#2A1705', LEAF = 'url(#arc-wheel-jp)', BRASS = '0 #FFF3C2|.22 #DDB043|.5 #8C6212|.72 #EBCB6B|1 #765110';
      function inkOf(c) { return c === CREAM ? WALNUT : c === LEAF ? '#3A2500' : '#FFF6DE'; }
      function glyphOn(g, c) { return c === CREAM ? g.replace(/#fff/g, WALNUT).replace(/#000/g, CREAM) : g; }
      function faces(kind) {
        var s = '', i, p, bon = kind === 'bonus', list = bon ? BONUS : SEGS, c, ink;
        for (i = 0; i < 8; i++) s += '<path class="arc-spin__seg" data-seg="' + i + '" d="' + wedge(0, 0, 152, i * 45, i * 45 + 45) + '" fill="' + list[i].c + '"/>';
        for (i = 0; i < 8; i++) { p = polar(0, 0, 152, i * 45); s += '<path d="M0 0L' + p[0] + ' ' + p[1] + '" fill="none" stroke="#C99A2E" stroke-width="2.6"/>'; }
        for (i = 0; i < 8; i++) {
          c = list[i].c; ink = inkOf(c);
          if (bon) { var b = BONUS[i], g = b.k === 'chaos' ? BG.bolt : b.k === 'charm' ? BG.charm : b.k === 'dance' ? BG.dance : b.k === 'jackpot' ? GLYPH.star : BG.up; var top = b.k === 'x2' || b.k === 'x15' ? '<text class="arc-spin__kind" x="0" y="-98" text-anchor="middle" fill="' + ink + '">' + b.label + '</text>' : '<g transform="translate(0 -112) scale(1.35)">' + glyphOn(g, c) + '</g>'; s += '<g class="arc-spin__face" data-seg="' + i + '" data-pay="' + pay(i) + '" transform="rotate(' + (i * 45 + 22.5) + ')">' + top + '<text class="arc-spin__xp" x="0" y="-60" text-anchor="middle" fill="' + ink + '">' + pay(i) + '</text></g>'; }
          else s += '<g class="arc-spin__face" data-seg="' + i + '" transform="rotate(' + (i * 45 + 22.5) + ')"><g transform="translate(0 -108) scale(1.6)">' + glyphOn(GLYPH[SEGS[i].g], c) + '</g><text class="arc-spin__xp" x="0" y="-62" text-anchor="middle" fill="' + ink + '">' + SEGS[i].xp + '</text></g>';
        }
        for (i = 0; i < 8; i++) { p = polar(0, 0, 159.5, i * 45); s += '<circle cx="' + p[0] + '" cy="' + f(p[1] + 1.2) + '" r="5" fill="#3A2606" fill-opacity=".6"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.8" fill="#FFF4C8" stroke="#6A480C" stroke-width="1.6"/>'; }
        return s;
      }
      function html() {
        var s = svgOpen('arc-spin__wheel', '-170 -170 340 340') + '<defs>' + giLin('arc-wheel-br', -150, -160, 150, 160, BRASS) +
          giRad('arc-wheel-jp', 0, 0, 152, '0 #8C6212|.3 #D9AB3C|.68 #F6DD8C|1 #B98A22') +
          giRad('arc-wheel-lq', 0, 0, 152, '0 #fff .24|.5 #fff 0|.8 #000 0|1 #000 .34', -46, -60) +
          giRad('arc-wheel-hb', 0, 0, 31, '0 #FFF8D6|.45 #D8A93A|1 #6A480C', -9, -11) + '</defs>' +
          '<circle r="168.5" fill="#1C1004"/><circle class="arc-spin__rim" r="166.5" fill="url(#arc-wheel-br)" stroke="#4E3508" stroke-width="1.2"/>' +
          '<circle r="164.2" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="1"/><circle r="154.5" fill="' + WALNUT + '"/>' +
          '<g id="arc-wheel" transform="rotate(' + f(angle) + ')">' + faces(face) + '</g>' +
          '<circle r="152" fill="url(#arc-wheel-lq)" pointer-events="none"/><path d="M-128-62A142 142 0 0 1 62-128Q-44-112-128-62Z" fill="#fff" fill-opacity=".13" pointer-events="none"/>' +
          '<circle cy="3" r="33" fill="#000" fill-opacity=".38"/><circle r="31" fill="url(#arc-wheel-hb)" stroke="#4E3508" stroke-width="1.6"/>' +
          '<circle r="23.5" fill="none" stroke="#6A480C" stroke-opacity=".5" stroke-width="1"/><circle r="9.5" fill="#6A480C"/><circle cx="-9" cy="-11" r="5" fill="#fff" fill-opacity=".8"/></svg>';
        return '<div class="arc-spin"><div class="arc-spin__wrap">' + s + '<div class="arc-spin__pointer" id="arc-pointer">' + svgOpen('', '0 0 44 58') + '<defs>' + giLin('arc-ptr-br', 4, 2, 40, 52, BRASS) + '</defs>' +
          '<path d="M6 4h32a4 4 0 0 1 3.4 6.1L25.4 51a4 4 0 0 1-6.8 0L2.6 10.1A4 4 0 0 1 6 4Z" fill="url(#arc-ptr-br)" stroke="#4E3508" stroke-width="2.4" stroke-linejoin="round"/>' +
          '<path d="M9.5 8h11l-3 28Z" fill="#fff" fill-opacity=".36"/><circle cx="22" cy="15" r="4.6" fill="#6A480C"/><circle cx="20.6" cy="13.6" r="1.6" fill="#FFF4C8"/></svg></div></div>' +
          '<div class="arc-spin__prize" id="arc-prize"></div></div>';
      }
      function mount() { wheel = q('#arc-wheel'); ptr = q('#arc-pointer'); svgEl = q('.arc-spin__wheel'); offerEl = null; draw(0); }
      function setFace(kind) { if (face === kind) return; face = kind; if (wheel) wheel.innerHTML = faces(kind); if (svgEl) svgEl.setAttribute('data-face', kind); if (stage) stage.classList.toggle('is-bonus', kind === 'bonus'); }
      function clearWin() { if (svgEl) svgEl.classList.remove('is-landed'); var win = root ? root.querySelectorAll('.is-win') : []; for (var i = 0; i < win.length; i++) win[i].classList.remove('is-win'); }
      function hideOffer() { if (offerEl && offerEl.parentNode) offerEl.parentNode.removeChild(offerEl); offerEl = null; if (mainBtn) mainBtn.style.display = ''; }
      function showOffer() {
        if (!root) return;
        hideOffer(); if (mainBtn) mainBtn.style.display = 'none';
        offerEl = doc.createElement('div'); offerEl.className = 'arcade__offer'; offerEl.id = 'arcade-offer';
        offerEl.innerHTML = '<button type="button" class="arcade__choice arcade__choice--collect" id="arcade-collect" data-arcade="collect"><span class="t-display">Collect +' + offer + ' XP</span></button>' +
          '<button type="button" class="arcade__choice arcade__choice--double" id="arcade-double" data-arcade="double">' + svgOpen('arcade__dice', '0 0 24 24') + '<rect x="3" y="3" width="18" height="18" rx="4.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="8.4" cy="8.4" r="1.7" fill="currentColor"/><circle cx="15.6" cy="15.6" r="1.7" fill="currentColor"/><circle cx="15.6" cy="8.4" r="1.7" fill="currentColor"/><circle cx="8.4" cy="15.6" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/></svg><span class="t-display">Double or chaos</span></button>';
        root.appendChild(offerEl);
      }
      function spinTo(target, secs) {
        t = 0; dur = secs; spinning = true;
        var want = -(target * 45 + 22.5 + (rnd() - 0.5) * 28), delta = (((want - angle) % 360) + 360) % 360;
        a0 = angle; a1 = angle + delta + 360 * TURNS; clearWin();
      }
      function begin() {
        over = false; score = 0; stg = 'first'; offer = 0; bonus = null; final = 0; hideOffer(); setFace('prize');
        landing = forced != null ? forced : Math.floor(rnd() * 8) % 8; forced = null;
        var pz = q('#arc-prize'); if (pz) { pz.innerHTML = ''; pz.classList.remove('is-on'); }
        spinTo(landing, T);
      }
      function mark(i) { if (svgEl) svgEl.classList.add('is-landed'); var nodes = root ? root.querySelectorAll('[data-seg="' + i + '"]') : []; for (var n = 0; n < nodes.length; n++) nodes[n].classList.add('is-win'); }
      function land() {
        var w = stage ? stage.offsetWidth : 361, h = stage ? stage.offsetHeight : 520, pz = q('#arc-prize');
        if (stg === 'first') {
          var seg = SEGS[landing]; offer = seg.xp; score = offer; stg = 'offer'; mark(landing);
          if (pz) { pz.innerHTML = icon('spin', 'offer') + '<b class="t-display">+' + seg.xp + ' XP</b>'; kick(pz, 'is-on'); }
          lastShout = landing === 3 ? 'JACKPOT!' : '+' + seg.xp + ' XP';
          if (landing === 3) { shout('JACKPOT!', 'perfect'); burst(w / 2, h * 0.42, 36, ['#FFD23C', '#fff', 'var(--accent)'], 190); pulse(); } else burst(w / 2, h * 0.42, 12, [seg.c, '#FFF4C8', '#DDB043'], 120);
          if (env.age === 'minor') { final = clamp(offer, 50, 150); score = final; stg = 'done'; over = true; endRound(1500); return; }      /* A11 · Under 18: no Double or chaos */
          showOffer(); return;
        }
        var b = BONUS[bonus];
        final = pay(bonus); score = final; stg = 'done'; over = true; mark(bonus);
        if (pz) { pz.innerHTML = '<b class="t-display"' + (final < offer ? ' data-down="1"' : '') + '>' + (final < offer ? 'CHAOS ' : '') + '+' + final + ' XP</b>'; kick(pz, 'is-on'); }
        lastShout = b.k === 'chaos' ? 'CHAOS!' : b.k === 'jackpot' ? 'JACKPOT!' : '+' + final + ' XP';
        if (b.k === 'chaos') { shout('CHAOS!', 'miss'); if (full()) kick(stage, 'is-ouch'); }
        else if (b.k === 'jackpot') { shout('JACKPOT!', 'perfect'); burst(w / 2, h * 0.42, 36, ['#FFD23C', '#fff', 'var(--accent)'], 190); pulse(); }
        else { shout(b.k === 'x2' ? 'DOUBLED!' : b.k === 'x15' ? 'x1.5!' : '+25!', 'perfect'); burst(w / 2, h * 0.42, 18, [b.c, '#FFF4C8', '#DDB043'], 140); }
        endRound(1500);
      }
      function choose(what) {
        if (stg !== 'offer' || over) return false;
        if (what === 'collect') { final = clamp(offer, 50, 150); score = final; stg = 'done'; over = true; hideOffer(); lastShout = 'COLLECTED'; endRound(450); return true; }
        if (what === 'double') {
          if (env.age === 'minor') return false;
          stg = 'bonus'; hideOffer(); setFace('bonus');
          bonus = forcedB != null ? forcedB : Math.floor(rnd() * 8) % 8; forcedB = null;
          var pz = q('#arc-prize'); if (pz) { pz.innerHTML = '<span class="arc-spin__cap" id="arcade-bonusnote">Each slice shows what it pays · max 150 XP</span>'; pz.classList.add('is-on'); }
          spinTo(bonus, TB); return true;
        }
        return false;
      }
      function advance(dt) {
        if (!spinning) return;
        t += dt; var x = Math.min(1, t / dur), u = x - 1, prev = angle;
        angle = a0 + (a1 - a0) * (1 + (S + 1) * u * u * u + S * u * u); vel = dt > 0 ? (angle - prev) / dt : 0;
        if (x >= 1) { angle = a1; vel = 0; spinning = false; land(); }
      }
      function draw() {
        if (wheel) wheel.setAttribute('transform', 'rotate(' + f(angle) + ')');
        if (ptr) { var ph = ((angle % 45) + 45) % 45, d = spinning && full() && vel > 4 ? Math.max(0, 1 - ph / 7) * 26 * clamp(0.35 + vel / 500, 0, 1) : 0; ptr.style.transform = 'translateX(-50%) rotate(' + f(-d) + 'deg)'; }
      }
      function bonusInfo(i) { var b = BONUS[i]; return { index: i, kind: b.k, label: b.label, rank: b.rank, text: btext(i), pays: offer ? pay(i) : null }; }
      /* the sentence under the rank on a doubled round: the one number it states is always the XP paid (`final`), at the floor and at the cap too */
      function bonusLine(b) {
        var raw = b.k === 'x2' ? offer * 2 : b.k === 'x15' ? round5(offer * 1.5) : b.k === 'chaos' ? round5(offer / 2) : b.k === 'jackpot' ? 150 : offer + 25;
        if (b.k === 'jackpot') return 'Bonus wheel · jackpot ' + final;
        if (b.k === 'chaos') return raw < 50 ? 'Chaos · the 50 XP floor holds' : 'Chaos · kept ' + final + ' of ' + offer;
        if (b.k === 'x2') return raw > 150 ? '×2 · capped at 150' : '×2 · ' + offer + ' doubled to ' + final;
        if (b.k === 'x15') return raw > 150 ? '×1.5 · capped at 150' : '×1.5 · ' + offer + ' raised to ' + final;
        return 'Then: ' + btext(bonus) + (raw > 150 ? ' · capped at 150' : ' · ' + offer + ' + 25 = ' + final);
      }
      return {
        html: html, mount: mount, begin: begin, advance: advance, draw: draw, tap: function () { return false; }, choose: choose,
        force: function (i, j) { forced = (i >= 0 && i < 8) ? Math.floor(i) : null; forcedB = (j >= 0 && j < 8) ? Math.floor(j) : null; },
        timeLeft: function () { return spinning ? Math.max(0, dur - t) : 0; }, round: function () { return stg === 'first' || stg === 'offer' ? 1 : 2; }, rounds: 2, combo: function () { return 0; },
        extra: function () {
          var sg = segAt(angle);
          return { stage: stg, offer: stg === 'first' ? null : offer, bonus: bonus == null ? null : bonusInfo(bonus), result: stg === 'done' ? final : null,
            angle: f(((angle % 360) + 360) % 360), turned: f(angle), segment: sg, landing: landing, spinning: spinning, face: face, dare: landing == null ? dare(sg) : dare(landing),
            segments: SEGS.map(function (x, i) { return { text: dare(i), rank: rankOf(i), xp: x.xp }; }), bonusSegments: BONUS.map(function (x, i) { return bonusInfo(i); }) };
        },
        result: function () {
          var at = landing == null ? segAt(angle) : landing, val = stg === 'done' ? final : clamp(SEGS[at].xp, 50, 150);
          return { score: val, xp: val, rank: bonus != null && stg === 'done' ? BONUS[bonus].rank : rankOf(at), tier: val >= 150 ? 4 : val >= 100 ? 3 : val >= 75 ? 2 : 1 };
        },
        scoreHtml: function () {
          var at = landing == null ? 0 : landing, d = dare(at), out = '', b = bonus != null ? BONUS[bonus] : null;
          if (d.toUpperCase() !== rankOf(at) || b) out += '<span class="arcade__dare">' + esc(d) + '</span>';
          if (b) out += '<span class="arcade__bonusline" id="arcade-bonusline">' + esc(bonusLine(b)) + '</span>';
          return out + '<span class="arcade__prize">Wheel prize · ' + score + ' XP</span>';
        },
        lock: true
      };
    }

    /* ================================================================================ the shell */
    function attrs(ph) { return 'class="arcade" data-game="' + id + '" data-phase="' + ph + '" data-motion="' + env.motion + '" data-theme="' + env.theme + '" data-festival="' + env.festival + '" data-age="' + env.age + '" style="--arc-k:' + f(speed()) + '"'; }
    function mainLabel(playing) {
      if (id === 'catch' && playing) return '<span class="arcade__arrows" aria-hidden="true">' + svgOpen('', '0 0 40 40') + '<path d="M25 7L12 20l13 13" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>' + svgOpen('', '0 0 40 40') + '<path d="M15 7l13 13-13 13" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
      var txt = MAIN[id][playing ? 1 : 0], tri = !playing && (id === 'drop' || id === 'catch') ? svgOpen('arcade__tri', '0 0 24 24') + '<path d="M6 3.5v17a1.5 1.5 0 0 0 2.3 1.3l13-8.5a1.5 1.5 0 0 0 0-2.6l-13-8.5A1.5 1.5 0 0 0 6 3.5Z" fill="currentColor"/></svg>' : '';
      return tri + '<span class="arcade__biglabel t-display">' + txt + '</span>';
    }
    function paintPlay() {
      if (dead) return;
      sweep(true);
      host.innerHTML = '<div ' + attrs('ready') + '>' +
        '<div class="arcade__stage" id="arcade-stage" data-arcade="stage">' + G.html() +
        '<div class="arcade__fx" id="arcade-fx" aria-hidden="true"></div>' +
        '<div class="arcade__ready" id="arcade-ready"><span class="arcade__readyicon">' + icon(id, 'ready') + '</span><p class="arcade__hint t-display" id="arcade-hint">' + HINT[id] + '</p></div></div>' +
        '<button type="button" class="arcade__big" id="arcade-main" data-arcade="main" aria-label="' + (id === 'catch' ? 'Start. Then drag, tap a side or use the arrow keys' : MAIN[id][0].replace('!', '')) + '">' + mainLabel(false) + '</button></div>';
      root = host.firstChild; stage = q('#arcade-stage'); mainBtn = q('#arcade-main'); fx = q('#arcade-fx');
      G.mount();
    }
    function paintDone() {
      if (dead) return;
      sweep(true);
      var len = rank.length > 18 ? 'xl' : rank.length > 13 ? 'l' : rank.length > 9 ? 'm' : 's', stars = '', conf = '', i;
      for (i = 0; i < 4; i++) stars += svgOpen('arcade__star' + (i < tier ? ' is-on' : ''), '0 0 24 24', ' style="--i:' + i + '"') + '<path d="' + starPath(12, 12.6, 11, 4.9) + '"/></svg>';
      if (full()) for (i = 0; i < 26; i++) conf += '<i style="--x:' + f(4 + Math.random() * 92) + '%;--d:' + f(Math.random() * 0.5) + ';--r:' + Math.round(Math.random() * 360) + 'deg;--h:' + f(0.7 + Math.random() * 0.6) + ';--c:' + ['var(--accent)', '#FFD23C', '#fff', '#19A9F5', '#FF8A1F'][i % 5] + '"></i>';
      var xpHtml = credited > 0 ? '<b class="t-display">+' + credited + ' XP</b>' : '<span>' + (id === 'spin' ? 'First spin of the day pays. This one was for fun.' : 'Best already banked') + '</span>';
      host.innerHTML = '<div ' + attrs('done') + ' data-tier="' + tier + '">' +
        '<div class="arcade__result" id="arcade-result"><div class="arcade__confetti" aria-hidden="true">' + conf + '</div>' +
        '<span class="arcade__resicon">' + (G.badge ? G.badge() : icon(id, 'done')) + '</span>' +
        '<p class="arcade__rank t-display" id="arcade-rank" data-len="' + len + '">' + esc(rank) + '</p>' +
        '<div class="arcade__stars" aria-hidden="true">' + stars + '</div>' +
        '<p class="arcade__score" id="arcade-score" data-score="' + score + '">' + G.scoreHtml() + '</p>' +
        '<p class="arcade__xp' + (credited > 0 ? '' : ' is-banked') + '" id="arcade-xp" data-credited="' + credited + '">' + xpHtml + '</p>' +
        (newBest && credited > 0 ? '<p class="arcade__best" id="arcade-best">New best today</p>' : '') + '</div>' +      /* never under "Best already banked": a higher score that pays nothing more would read as a contradiction */
        '<button type="button" class="btn btn--primary btn--block arcade__again" id="arcade-again" data-arcade="again"><span>Play again</span></button>' +
        '<button type="button" class="btn btn--quiet btn--block arcade__done" id="arcade-done" data-act="back"><span>Done</span></button></div>';
      root = host.firstChild; stage = null; mainBtn = null; fx = null;
    }

    /* ---------- the clock ---------- */
    function sync() {
      var now = W.performance.now(), dt = (now - lastReal) / 1000 * k; lastReal = now;
      if (dt <= 0 || phase !== 'playing' || !running || ending) return;
      var steps = Math.min(600, Math.max(1, Math.ceil(dt * 60))), h = dt / steps;
      for (var i = 0; i < steps && !ending; i++) G.advance(h);
    }
    function frame(now) {
      raf = 0; if (dead || !running) return;
      var dtReal = Math.max(0, Math.min(0.25, (now - lastFrame) / 1000)); lastFrame = now;
      sync();
      fxClock += dtReal * 1000 * speed(); sweep(false);
      G.draw(dtReal);
      if (ending) { endT += dtReal * 1000 * speed(); if (endT >= endDur) { finish(); return; } }
      raf = W.requestAnimationFrame(frame);
    }
    function go() { running = true; lastReal = lastFrame = W.performance.now(); if (!raf) raf = W.requestAnimationFrame(frame); if (id === 'catch' && !keyOn) { doc.addEventListener('keydown', onKey, true); keyOn = true; } }
    function halt() { running = false; if (raf) { W.cancelAnimationFrame(raf); raf = 0; } if (keyOn) { doc.removeEventListener('keydown', onKey, true); keyOn = false; } drag = null; }
    function begin(fromTap) {
      if (dead || phase === 'playing') return;
      if (phase === 'done' || !root || !stage) paintPlay();
      phase = 'playing'; plays++; score = 0; xp = 0; rank = ''; credited = null; newBest = false; ending = false; endT = 0; lastShout = '';
      root.setAttribute('data-phase', 'playing'); root.removeAttribute('data-ending'); root.style.setProperty('--arc-k', f(speed()));
      mainBtn.innerHTML = mainLabel(true); if (G.lock) mainBtn.setAttribute('aria-disabled', 'true'); else mainBtn.removeAttribute('aria-disabled');
      if (id !== 'catch') mainBtn.setAttribute('aria-label', MAIN[id][1].replace('!', ''));
      G.begin(); go();
      if (fromTap && id === 'loud') G.tap();
      if (kbd) { try { mainBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }
    function finish() {
      if (dead || phase !== 'playing') return;
      halt();
      var r = G.result(); score = r.score; xp = clamp(r.xp, meta.xpMin, meta.xpMax); rank = r.rank; tier = r.tier; phase = 'done'; ending = false;
      newBest = best != null && score > best; if (best == null || score > best) best = score;
      var back = null;
      if (typeof o.onFinish === 'function') { try { back = o.onFinish({ game: id, score: score, xp: xp, rank: rank }); } catch (e) { back = null; } }
      credited = back && typeof back.credited === 'number' && isFinite(back.credited) ? Math.max(0, back.credited) : xp;
      paintDone();
      var again = q('#arcade-again'); if (again && kbd) { try { again.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }

    /* ---------- input ---------- */
    function press() {
      if (dead) return;
      if (phase === 'ready') { begin(true); squash(); return; }
      if (phase !== 'playing') return;
      if (!running) go();
      squash();
      if (ending) return;
      sync(); G.tap();
    }
    function onDown(e) {
      kbd = false;
      if (dead || phase === 'done' || (e.button != null && e.button > 0)) return;
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var inMain = t.closest('#arcade-main'), inStage = t.closest('#arcade-stage');
      if (!inMain && !inStage) return;
      if (id !== 'catch') { press(); return; }
      if (phase === 'ready') begin(true); else if (!running) go();
      if (inMain) squash();
      if (ending) return;
      drag = { pid: e.pointerId, x0: e.clientX, moved: false, main: !!inMain };
      try { host.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointers cannot be captured */ }
      if (e.cancelable) e.preventDefault();
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.pid || !stage || phase !== 'playing') return;
      if (!drag.moved && Math.abs(e.clientX - drag.x0) > 5) drag.moved = true;
      if (!drag.moved) return;
      var r = stage.getBoundingClientRect(); if (r.width > 0) { sync(); G.moveTo((e.clientX - r.left) / r.width); }   /* a fraction of the element's own rectangle: the phone's scale drops out */
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.pid) return;
      var d = drag; drag = null;
      try { host.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (d.moved || phase !== 'playing' || ending || e.type === 'pointercancel') return;
      var el = d.main ? mainBtn : stage; if (!el) return;
      var r = el.getBoundingClientRect(); sync(); G.step((e.clientX - r.left) / r.width < 0.5 ? -1 : 1);
    }
    function onClick(e) {
      if (dead) return;
      var b = e.target && e.target.closest ? e.target.closest('[data-arcade]') : null; if (!b) return;
      var a = b.getAttribute('data-arcade');
      if (a === 'again') { if (phase === 'done') { phase = 'ready'; paintPlay(); begin(false); } return; }
      if (a === 'collect' || a === 'double') { if (phase === 'playing' && !ending && G.choose) { if (!running) go(); sync(); G.choose(a); } return; }      /* V10 · Spin Chaos, the offer */
      /* a real pointer press was already played on pointerdown; a click with no pointer behind it is the keyboard (Space, Enter) or a script */
      if (a === 'main' && e.detail === 0) { if (id === 'catch') { if (phase === 'ready') begin(true); } else press(); }
    }
    function onKeyHost(e) { kbd = true; if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target && e.target.closest && e.target.closest('#arcade-main')) e.preventDefault(); }
    function onKey(e) {
      if (dead || id !== 'catch' || phase !== 'playing' || ending) return;
      var tag = e.target && e.target.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      var dir = e.key === 'ArrowLeft' || e.key === 'Left' ? -1 : e.key === 'ArrowRight' || e.key === 'Right' ? 1 : 0;
      if (!dir) return;
      kbd = true; sync(); G.step(dir); squash(); e.preventDefault();
    }
    host.addEventListener('pointerdown', onDown); host.addEventListener('pointermove', onMove); host.addEventListener('pointerup', onUp); host.addEventListener('pointercancel', onUp);
    host.addEventListener('click', onClick); host.addEventListener('keydown', onKeyHost);

    G = id === 'drop' ? dropGame() : id === 'catch' ? catchGame() : id === 'loud' ? loudGame() : spinGame();

    var api = {
      /* begins a round (the same as the start button); resumes a round that stop() paused */
      start: function () { if (dead) return api; if (phase === 'playing') { if (!running) go(); return api; } if (phase === 'done') phase = 'ready'; begin(false); return api; },
      input: function (kind, value) {
        if (dead) return api;
        if (phase === 'ready') begin(false); else if (phase === 'playing' && !running) go();
        if (phase !== 'playing' || ending) return api;
        sync();
        if (ending) return api;
        if (id === 'catch') { if (kind === 'move') G.setTray(value); else if (kind === 'step' || kind === 'left' || kind === 'right') G.step(kind === 'left' ? -1 : kind === 'right' ? 1 : (value < 0 ? -1 : 1)); }
        else if (id === 'spin') { if (kind === 'collect' || kind === 'double') G.choose(kind); /* `spin`: begin() already spun */ }
        else if (kind === 'tap' || kind == null) { G.tap(); squash(); }
        return api;
      },
      /* tests: land a spin on a given segment (0 to 7) the next time the wheel starts */
      rig: function (i, j) { if (G.force) G.force(i, j); return api; },
      setTimeScale: function (v) { sync(); v = +v; k = v > 0 && isFinite(v) ? v : 1; return api; },
      setTheme: function (v) { env.theme = v === 'light' ? 'light' : 'dark'; if (root) root.setAttribute('data-theme', env.theme); return api; },
      setFestival: function (v) { env.festival = v === 'nb' ? 'nb' : 'bp'; if (root) root.setAttribute('data-festival', env.festival); return api; },
      setMotion: function (v) { env.motion = v === 'reduced' ? 'reduced' : 'full'; if (root) root.setAttribute('data-motion', env.motion); if (!full() && fx) { var ps = fx.querySelectorAll('.arcade__p'); for (var i = 0; i < ps.length; i++) if (ps[i].parentNode) ps[i].parentNode.removeChild(ps[i]); } return api; },
      setAge: function (v) { env.age = v === 'minor' ? 'minor' : 'adult'; if (root) root.setAttribute('data-age', env.age); return api; },
      stop: function () { if (dead) return api; if (running) sync(); halt(); sweep(true); return api; },
      destroy: function () {
        if (dead) return; halt(); sweep(true); dead = true;
        host.removeEventListener('pointerdown', onDown); host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerup', onUp); host.removeEventListener('pointercancel', onUp);
        host.removeEventListener('click', onClick); host.removeEventListener('keydown', onKeyHost);
        host.innerHTML = ''; root = stage = mainBtn = fx = null;
      },
      state: function () {
        if (running && phase === 'playing') sync();
        var s = { game: id, title: meta.title, phase: phase, score: score, xp: xp, rank: rank, credited: credited, timeLeft: f(phase === 'playing' ? G.timeLeft() : phase === 'ready' ? meta.seconds : 0),
          round: phase === 'ready' ? 0 : G.round(), rounds: G.rounds, combo: G.combo(), best: best, running: running, ending: ending, plays: plays, shout: lastShout, timeScale: k,
          motion: env.motion, theme: env.theme, festival: env.festival, age: env.age, frames: raf ? 1 : 0, listeners: keyOn ? 1 : 0 };
        var x = G.extra(); for (var key in x) if (Object.prototype.hasOwnProperty.call(x, key)) s[key] = x[key];
        return s;
      }
    };
    paintPlay();
    return api;
  }

  /* ================================================================================================= FESTIVAL WORDLE (contract V10 5.3)
     Its own small shell: a theme-following board, an on-screen keyboard and the physical keys. The logic is synchronous (a guess is
     judged, the keys are coloured and a finished word is reported the moment it is entered); the flip, the dance and the delay before
     the result card are decoration on a frame-driven queue (no timer), divided by options.speed(). */
  var WD_LIST = [
    ['stage', 'Where the headliner stands'], ['beach', 'Sand between your toes'], ['crowd', 'Thousands, moving as one'], ['dance', 'What your feet do at the drop'],
    ['music', 'The reason everyone came'], ['party', 'It starts when the sun goes down'], ['light', 'It cuts through the haze'], ['night', 'When the main stage wakes up'],
    ['sound', 'The system pushes it out'], ['vibes', 'Good ones only'], ['banda', 'The app in your hand'], ['laser', 'A green beam over the crowd'],
    ['drums', 'They carry the beat'], ['remix', 'A song, taken apart and rebuilt'], ['tempo', 'How fast the beat runs'], ['smoke', 'The machine makes it, the lights love it'],
    ['waves', 'They roll in at the shore'], ['beats', 'Counted in fours'], ['merch', 'The tee you take home'], ['flags', 'They wave above the crowd'],
    ['ocean', 'Blue, all the way to the horizon'], ['coast', 'Where the land meets the sea'], ['disco', 'Home of the mirror ball'], ['lyric', 'A line you sing back'],
    ['chant', 'The crowd says it again and again'], ['cheer', 'What the crowd does for an encore'], ['vinyl', 'A record you can hold'], ['group', 'The people you came with'],
    ['pulse', 'The beat you feel in your chest'], ['spark', 'Every firework starts with one'], ['booth', 'Where the DJ works'], ['track', 'One song in a set'],
    ['tents', 'The campsite is full of them'], ['shore', 'Where the sea ends'], ['sunny', 'The forecast you hope for'], ['chord', 'Three notes at once'],
    ['tunes', 'What the DJ plays'], ['sandy', 'Your shoes after day one'], ['shade', 'You look for it at noon'], ['stars', 'Above the stage after midnight'],
    ['queue', 'The line at the gate'], ['wrist', 'Where your festival band goes'], ['photo', 'You take one for the story'], ['story', 'Your night, cut into one reel'],
    ['flame', 'It shoots up at the drop'], ['shout', 'Louder than a cheer'], ['salty', 'The air by the sea'], ['towel', 'First thing on the sand'],
    ['verse', 'It comes before the chorus'], ['intro', 'How every set begins'], ['synth', 'Keys that sound electric'], ['decks', 'A DJ has two of them'],
    ['fader', 'The slider on a mixing desk'], ['house', 'Four on the floor'], ['album', 'A dozen songs, one cover'], ['wheel', 'The big one lights up at night'],
    ['shell', 'A souvenir from the sand']
  ].filter(function (r) { return /^[a-z]{5}$/.test(r[0]); });
  var WD_XP = [150, 130, 110, 90, 70, 50], WD_RANK = ['GENIUS', 'HEADLINER', 'MAIN STAGE', 'CROWD FAVE', 'LATE ENTRY', 'PHEW'];
  var WD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], WD_BEST = { correct: 3, present: 2, absent: 1 };
  var wdSeq = 0, wdSet = null;
  function wdDict() {
    if (wdSet) return wdSet;
    wdSet = Object.create(null);
    var i, p = W.V10_WORDS && typeof W.V10_WORDS.guesses === 'string' ? W.V10_WORDS.guesses : '';
    for (i = 0; i + 5 <= p.length; i += 5) wdSet[p.substr(i, 5)] = 1;
    for (i = 0; i < WD_LIST.length; i++) wdSet[WD_LIST[i][0]] = 1;
    return wdSet;
  }
  /* any five letters with a vowel (or y) and no letter four times pass, so an ordinary word is never unfairly rejected */
  function wdPlausible(w) { if (!/[aeiouy]/.test(w)) return false; var c = {}, i, ch; for (i = 0; i < 5; i++) { ch = w.charAt(i); c[ch] = (c[ch] || 0) + 1; if (c[ch] >= 4) return false; } return true; }
  function wdWord(w) { w = String(w == null ? '' : w).trim().toLowerCase(); return /^[a-z]{5}$/.test(w) ? w : ''; }
  function wdValid(w) { w = wdWord(w); return !!w && (wdDict()[w] === 1 || wdPlausible(w)); }
  /* the standard duplicates rule: greens first, then a letter is `present` only as many times as it is left in the answer */
  function wdJudge(g, a) {
    var res = [], left = {}, i, ch;
    for (i = 0; i < 5; i++) { if (g.charAt(i) === a.charAt(i)) res[i] = 'correct'; else { res[i] = 'absent'; ch = a.charAt(i); left[ch] = (left[ch] || 0) + 1; } }
    for (i = 0; i < 5; i++) { ch = g.charAt(i); if (res[i] !== 'correct' && left[ch] > 0) { res[i] = 'present'; left[ch]--; } }
    return res;
  }

  function createWordle(host, o, meta) {
    var N = WD_LIST.length;
    var env = { theme: o.theme === 'light' ? 'light' : 'dark', festival: o.festival === 'nb' ? 'nb' : 'bp', motion: o.motion === 'reduced' ? 'reduced' : 'full', age: o.age === 'minor' ? 'minor' : 'adult' };
    var dead = false, phase = 'playing', running = false, raf = 0, lastFrame = 0, clock = 0, queue = [], keyOn = false, k = 1, plays = 0, view = 'board';
    var idx = 0, answer = '', clue = '', custom = false, guesses = [], results = [], cur = '', keys = {}, hintUsed = false, hint = null, solved = false, tries = 0;
    var score = 0, xp = 0, rank = '', credited = null, tier = 1, msg = '', msgSeq = 0, spam = 0;
    var root = null, gridEl = null, msgEl = null, kbEl = null;
    function speed() { var s = 1; try { s = typeof o.speed === 'function' ? +o.speed() : 1; } catch (e) { s = 1; } return s > 0 && isFinite(s) ? s : 1; }
    function full() { return env.motion === 'full'; }
    function q(sel) { return root ? root.querySelector(sel) : null; }
    function kick(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

    /* ---------- the decoration queue: one frame loop that sleeps when nothing is waiting ---------- */
    function frame(now) {
      raf = 0; if (dead || !running) return;
      var dt = Math.max(0, Math.min(250, now - lastFrame)); lastFrame = now; clock += dt * speed();
      for (var i = 0; i < queue.length; i++) if (queue[i].at <= clock) { var fn = queue[i].fn; queue.splice(i, 1); i--; try { fn(); } catch (e) { /* a decoration step never breaks the game */ } if (dead) return; }
      if (queue.length && running) raf = W.requestAnimationFrame(frame);
    }
    function wake() { if (dead || !running || raf || !queue.length) return; lastFrame = W.performance.now(); raf = W.requestAnimationFrame(frame); }
    function later(ms, fn) { queue.push({ at: clock + ms, fn: fn }); wake(); }
    function bind() { if (!keyOn && !dead) { doc.addEventListener('keydown', onKey); keyOn = true; } }
    function unbind() { if (keyOn) { doc.removeEventListener('keydown', onKey); keyOn = false; } }

    /* ---------- painting ---------- */
    function attrs() { return 'class="arcade arcade--wd" data-game="wordle" data-phase="' + phase + '" data-view="' + view + '" data-motion="' + env.motion + '" data-theme="' + env.theme + '" data-festival="' + env.festival + '" data-age="' + env.age + '" style="--arc-k:' + f(speed()) + '"'; }
    function keyHtml(kk) {
      if (kk === 'enter') return '<button type="button" class="wd__key wd__key--wide" tabindex="-1" data-key="enter" data-wd="key" aria-label="Enter">Enter</button>';
      if (kk === 'back') return '<button type="button" class="wd__key wd__key--wide" tabindex="-1" data-key="back" data-wd="key" aria-label="Backspace">' + svgOpen('wd__backicon', '0 0 28 20') + '<path d="M9.2 1.5h15.3a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H9.2a2 2 0 0 1-1.5-.7L1.6 10l6.1-7.8a2 2 0 0 1 1.5-.7Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M13 6.5l7 7M20 6.5l-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>';
      return '<button type="button" class="wd__key" tabindex="-1" data-key="' + kk + '" data-wd="key" aria-label="' + kk + '">' + kk.toUpperCase() + '</button>';
    }
    function paintBoard() {
      if (dead) return;
      var r, c, grid = '', kb = '';
      for (r = 0; r < 6; r++) { grid += '<div class="wd__row" data-row="' + r + '">'; for (c = 0; c < 5; c++) grid += '<span class="wd__tile" data-state="empty" data-col="' + c + '" style="--i:' + c + '"></span>'; grid += '</div>'; }
      for (r = 0; r < 3; r++) {
        kb += '<div class="wd__kbrow" data-kbrow="' + r + '">' + (r === 2 ? keyHtml('enter') : '');
        for (c = 0; c < WD_ROWS[r].length; c++) kb += keyHtml(WD_ROWS[r].charAt(c));
        kb += (r === 2 ? keyHtml('back') : '') + '</div>';
      }
      view = 'board';
      host.innerHTML = '<div ' + attrs() + '><div class="wd" id="wd">' +
        '<div class="wd__top"><p class="wd__clue" id="wd-clue"></p>' +
        '<button type="button" class="wd__hint" id="wd-hint" data-wd="hint">' + svgOpen('wd__hinticon', '0 0 20 20') + '<path d="M10 2.2a5.6 5.6 0 0 0-3.3 10.1c.5.4.8 1 .8 1.6v.4h5v-.4c0-.6.3-1.2.8-1.6A5.6 5.6 0 0 0 10 2.2Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 17.2h4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span>Clue · −20 XP</span></button></div>' +
        '<div class="wd__board"><div class="wd__grid" id="wd-grid">' + grid + '</div><p class="wd__msg" id="wd-msg" role="status" aria-live="polite"></p></div>' +
        '<div class="wd__kb" id="wd-kb">' + kb + '</div></div></div>';
      root = host.firstChild; gridEl = q('#wd-grid'); msgEl = q('#wd-msg'); kbEl = q('#wd-kb');
      sync();
    }
    function setAttr(el, name, v) { if (el.getAttribute(name) !== v) el.setAttribute(name, v); }
    function sync() {
      if (!root || view !== 'board' || !gridEl) return;
      var r, c, row, t, word, st, ch;
      for (r = 0; r < 6; r++) {
        row = gridEl.children[r]; word = r < guesses.length ? guesses[r] : r === guesses.length && phase === 'playing' ? cur : '';
        for (c = 0; c < 5; c++) {
          t = row.children[c]; ch = word.charAt(c);
          st = r < guesses.length ? results[r][c] : ch ? 'tbd' : 'empty';
          if (t.textContent !== ch.toUpperCase()) t.textContent = ch.toUpperCase();
          setAttr(t, 'data-state', st);
          if (hint && !ch && r === guesses.length && phase === 'playing' && c === hint.pos) setAttr(t, 'data-ghost', hint.letter.toUpperCase()); else if (t.hasAttribute('data-ghost')) t.removeAttribute('data-ghost');
        }
        if (r === guesses.length && phase === 'playing') setAttr(row, 'data-current', '1'); else if (row.hasAttribute('data-current')) row.removeAttribute('data-current');
      }
      var ks = kbEl ? kbEl.querySelectorAll('.wd__key') : [];
      for (r = 0; r < ks.length; r++) { ch = ks[r].getAttribute('data-key'); if (keys[ch]) setAttr(ks[r], 'data-state', keys[ch]); else if (ks[r].hasAttribute('data-state')) ks[r].removeAttribute('data-state'); }
      var hb = q('#wd-hint'); if (hb) { if (hintUsed || phase !== 'playing') { hb.setAttribute('aria-disabled', 'true'); hb.setAttribute('data-used', hintUsed ? '1' : '0'); } else { hb.removeAttribute('aria-disabled'); hb.removeAttribute('data-used'); } var hl = hb.lastChild, ht = hintUsed ? 'Clue' : 'Clue · −20 XP'; if (hl && hl.textContent !== ht) hl.textContent = ht; }      /* the price shows until it is paid; a used button goes back to one word so the clue line keeps its room */
      var cl = q('#wd-clue');
      if (cl) {
        var want = hintUsed ? 'clue' : 'kicker';
        if (cl.getAttribute('data-kind') !== want) {
          cl.setAttribute('data-kind', want);
          if (hintUsed) { var slots = ''; for (c = 0; c < 5; c++) slots += '<i' + (hint && c === hint.pos ? ' class="is-on"' : '') + '>' + (hint && c === hint.pos ? hint.letter.toUpperCase() : '') + '</i>'; cl.innerHTML = '<span class="wd__cluetext">' + esc(clue) + '</span><span class="wd__slots" aria-label="Letter ' + (hint ? hint.pos + 1 : 0) + ' is ' + (hint ? hint.letter.toUpperCase() : '') + '">' + slots + '</span>'; }
          else cl.innerHTML = '<span class="wd__kicker t-display">Word ' + (custom ? '' : (idx + 1 < 10 ? '0' : '') + (idx + 1)) + '</span><span class="wd__sub">Five letters. Six tries.</span>';
        }
      }
      if (msgEl && msgEl.textContent !== msg) msgEl.textContent = msg;
    }
    function say(text, sticky) {
      msg = text; var mine = ++msgSeq;
      if (msgEl) { msgEl.textContent = msg; if (full()) kick(msgEl, 'is-on'); }
      if (!sticky) later(1500, function () { if (mine === msgSeq && phase === 'playing') { msg = ''; if (msgEl) msgEl.textContent = ''; } });
    }
    function nope(text) { say(text, false); if (gridEl && full()) kick(gridEl.children[Math.min(5, guesses.length)], 'is-shake'); }
    function paintDone() {
      if (dead || phase !== 'done') return;
      var mini = '', r, c, stars = '', i, len = rank.length > 9 ? 'm' : 's';
      for (r = 0; r < guesses.length; r++) { mini += '<span class="wd__minirow">'; for (c = 0; c < 5; c++) mini += '<i data-state="' + results[r][c] + '"></i>'; mini += '</span>'; }
      for (i = 0; i < 4; i++) stars += svgOpen('arcade__star' + (i < tier ? ' is-on' : ''), '0 0 24 24', ' style="--i:' + i + '"') + '<path d="' + starPath(12, 12.6, 11, 4.9) + '"/></svg>';
      var word = ''; for (c = 0; c < 5; c++) word += '<i data-state="' + (solved ? 'correct' : 'reveal') + '">' + answer.charAt(c).toUpperCase() + '</i>';
      var xpHtml = credited > 0 ? '<b class="t-display">+' + credited + ' XP</b>' : '<span>Best already banked</span>';
      view = 'result';
      host.innerHTML = '<div ' + attrs() + ' data-tier="' + tier + '" data-solved="' + (solved ? '1' : '0') + '">' +
        '<div class="arcade__result wd__result" id="arcade-result">' +
        '<p class="wd__verdict">' + (solved ? 'Solved in ' + tries + (tries === 1 ? ' try' : ' tries') : 'The word was') + '</p>' +
        '<p class="wd__answer" id="wd-answer" data-answer="' + answer + '" aria-label="' + answer.toUpperCase() + '">' + word + '</p>' +
        '<p class="wd__answerclue">' + esc(clue) + '</p>' +
        '<p class="arcade__rank t-display" id="arcade-rank" data-len="' + len + '">' + esc(rank) + '</p>' +
        '<div class="arcade__stars" aria-hidden="true">' + stars + '</div>' +
        '<div class="wd__mini" aria-hidden="true">' + mini + '</div>' +
        '<p class="arcade__score wd__scoreline" id="arcade-score" data-score="' + score + '"><span>' + (solved ? tries + ' / 6' : 'X / 6') + (hintUsed ? ' · clue used −20 XP' : '') + '</span></p>' +
        '<p class="arcade__xp' + (credited > 0 ? '' : ' is-banked') + '" id="arcade-xp" data-credited="' + credited + '">' + xpHtml + '</p></div>' +
        '<button type="button" class="btn btn--primary btn--block arcade__again" id="wd-next" data-wd="next"><span>Play next word</span></button>' +
        '<button type="button" class="btn btn--quiet btn--block arcade__done" id="arcade-done" data-act="back"><span>Done</span></button></div>';
      root = host.firstChild; gridEl = msgEl = kbEl = null;
    }

    /* ---------- the game ---------- */
    function pick(i) { idx = ((i % N) + N) % N; answer = WD_LIST[idx][0]; clue = WD_LIST[idx][1]; custom = false; }
    function fresh() {
      guesses = []; results = []; cur = ''; keys = {}; hintUsed = false; hint = null; solved = false; tries = 0; score = 0; xp = 0; rank = ''; credited = null; tier = 1; msg = ''; msgSeq++;
      queue.length = 0; phase = 'playing'; plays++;
      paintBoard(); if (running) bind();
    }
    function conclude() {
      tries = guesses.length; phase = 'done';
      xp = clamp((solved ? WD_XP[tries - 1] : 20) - (hintUsed ? 20 : 0), 20, 150); score = solved ? 7 - tries : 0; rank = solved ? WD_RANK[tries - 1] : 'NEXT TIME';
      tier = !solved ? 0 : tries <= 2 ? 4 : tries <= 4 ? 3 : tries === 5 ? 2 : 1;
      if (!custom) wdSeq = (idx + 1) % N;
      unbind();
      var back = null;
      if (typeof o.onFinish === 'function') { try { back = o.onFinish({ game: 'wordle', score: score, xp: xp, rank: rank, solved: solved, tries: tries }); } catch (e) { back = null; } }
      if (dead) return;
      credited = back && typeof back.credited === 'number' && isFinite(back.credited) ? Math.max(0, back.credited) : xp;
      if (root) { root.setAttribute('data-phase', 'done'); root.setAttribute('data-solved', solved ? '1' : '0'); }
      var flip = full() ? 1320 : 0;
      if (solved) {
        if (full()) { try { if (W.V10_FX && typeof W.V10_FX.confetti === 'function') W.V10_FX.confetti({ power: 'big' }); } catch (e) { /* the confetti is optional */ } }
        if (gridEl) gridEl.children[tries - 1].classList.add('is-win');
        say(['Genius', 'Magnificent', 'Impressive', 'Splendid', 'Great', 'Phew'][tries - 1], true);
        later(flip + 1100, paintDone);
      } else { say(answer.toUpperCase(), true); if (msgEl) msgEl.setAttribute('data-answer', '1'); later(flip + 1500, paintDone); }
      sync();
    }
    function type(ch) { if (phase !== 'playing' || cur.length >= 5) return; cur += ch; sync(); }
    function back() { if (phase !== 'playing' || !cur.length) return; cur = cur.slice(0, -1); sync(); }
    function enter() {
      if (phase !== 'playing') return;
      if (cur.length < 5) { nope('Not enough letters'); return; }
      if (!wdValid(cur)) { nope('Not in word list'); return; }
      var g = cur, res = wdJudge(g, answer), r = guesses.length, i;
      guesses.push(g); results.push(res); cur = '';
      for (i = 0; i < 5; i++) { var ch = g.charAt(i); if (!keys[ch] || WD_BEST[res[i]] > WD_BEST[keys[ch]]) keys[ch] = res[i]; }
      if (msg && phase === 'playing') { msg = ''; msgSeq++; }
      if (gridEl) gridEl.children[r].classList.add('is-reveal');
      if (g === answer) { solved = true; conclude(); } else if (guesses.length >= 6) conclude(); else sync();
    }
    function useHint() {
      if (phase !== 'playing' || hintUsed) return;
      var done = [false, false, false, false, false], r, c, p = 0;
      for (r = 0; r < results.length; r++) for (c = 0; c < 5; c++) if (results[r][c] === 'correct') done[c] = true;
      while (p < 4 && done[p]) p++;
      hintUsed = true; hint = { pos: p, letter: answer.charAt(p) };
      sync();
    }
    function next() {
      if (dead) return;
      if (phase === 'done') pick(custom ? wdSeq : idx + 1); else pick(idx + 1);
      wdSeq = idx; fresh();
    }

    /* ---------- input ---------- */
    function blocked() {
      if (!host.isConnected && !doc.documentElement.contains(host)) return true;
      try { if (W.BANDA && W.BANDA.state) return !!W.BANDA.state.sheet; } catch (e) { /* fall through to the DOM */ }
      var app = host.closest ? host.closest('.banda-app') : null, sh = app ? app.querySelector('#sheet') : null;
      return !!(sh && sh.offsetHeight > 0);
    }
    function onKey(e) {
      if (dead || phase !== 'playing' || !running || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      var t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      var key = e.key, kind = key === 'Enter' ? 'enter' : key === 'Backspace' ? 'back' : (typeof key === 'string' && key.length === 1 && /[a-zA-Z]/.test(key)) ? 'key' : '';
      if (!kind || blocked()) return;
      if (t && t.closest && t.closest('button, a, input, textarea, select, [contenteditable]') && !t.closest('#wd')) return;      /* A11 · a key aimed at a button, link or field outside the board is not the game's */
      if (kind === 'enter' && t && t.closest && t.closest('button') && !t.closest('.wd__key')) return;      /* Enter on the focused Clue button is that button's */
      e.preventDefault();
      if (kind === 'enter') { if (!e.repeat) enter(); } else if (kind === 'back') back(); else if (!e.repeat) type(key.toLowerCase());
    }
    function onClick(e) {
      if (dead) return;
      var b = e.target && e.target.closest ? e.target.closest('[data-wd]') : null; if (!b) return;
      var a = b.getAttribute('data-wd');
      if (a === 'next') { next(); return; }
      if (a === 'hint') { useHint(); return; }
      if (a === 'key') { var kk = b.getAttribute('data-key'); if (kk === 'enter') enter(); else if (kk === 'back') back(); else type(kk); }
    }
    function onMouseDown(e) { if (e.target && e.target.closest && e.target.closest('.wd__key, .wd__hint')) e.preventDefault(); }      /* a key press never takes the focus, so Enter stays the game's */
    host.addEventListener('click', onClick); host.addEventListener('mousedown', onMouseDown);

    var api = {
      start: function () { if (dead) return api; running = true; if (phase === 'done' && view === 'result') next(); else if (phase === 'playing') bind(); wake(); return api; },
      input: function (kind, value) {
        if (dead) return api;
        if (!running) { running = true; if (phase === 'playing') bind(); wake(); }
        if (kind === 'next') { next(); return api; }
        if (phase !== 'playing') return api;
        if (kind === 'key') { var ch = String(value == null ? '' : value).toLowerCase(); if (/^[a-z]$/.test(ch)) type(ch); else if (ch === 'enter') enter(); else if (ch === 'back' || ch === 'backspace') back(); }
        else if (kind === 'enter') enter();
        else if (kind === 'back') back();
        else if (kind === 'guess') { var w = String(value == null ? '' : value).trim().toLowerCase().replace(/[^a-z]/g, '').slice(0, 5); cur = w; sync(); enter(); }
        else if (kind === 'hint') useHint();
        return api;
      },
      /* tests only: play this word next (a fresh board) */
      setAnswer: function (word) {
        var w = wdWord(word); if (!w || dead) return api;
        var at = -1; for (var i = 0; i < N; i++) if (WD_LIST[i][0] === w) at = i;
        if (at >= 0) pick(at); else { answer = w; clue = 'A word set by a test'; custom = true; idx = -1; }
        fresh(); return api;
      },
      rig: function () { return api; },
      setTimeScale: function (v) { v = +v; k = v > 0 && isFinite(v) ? v : 1; return api; },
      setTheme: function (v) { env.theme = v === 'light' ? 'light' : 'dark'; if (root) root.setAttribute('data-theme', env.theme); return api; },
      setFestival: function (v) { env.festival = v === 'nb' ? 'nb' : 'bp'; if (root) root.setAttribute('data-festival', env.festival); return api; },
      setMotion: function (v) { env.motion = v === 'reduced' ? 'reduced' : 'full'; if (root) root.setAttribute('data-motion', env.motion); return api; },
      setAge: function (v) { env.age = v === 'minor' ? 'minor' : 'adult'; if (root) root.setAttribute('data-age', env.age); return api; },
      stop: function () { if (dead) return api; running = false; if (raf) { W.cancelAnimationFrame(raf); raf = 0; } unbind(); return api; },
      destroy: function () {
        if (dead) return; running = false; if (raf) { W.cancelAnimationFrame(raf); raf = 0; } unbind(); dead = true; queue.length = 0;
        host.removeEventListener('click', onClick); host.removeEventListener('mousedown', onMouseDown);
        host.innerHTML = ''; root = gridEl = msgEl = kbEl = null;
      },
      state: function () {
        var s = { game: 'wordle', title: meta.title, phase: phase, row: Math.min(guesses.length, 6), col: cur.length, guesses: guesses.slice(), results: results.map(function (r) { return r.slice(); }), current: cur,
          solved: solved, keys: {}, hintUsed: hintUsed, hint: hint ? { pos: hint.pos, letter: hint.letter } : null, word: idx, words: N, clue: hintUsed || phase === 'done' ? clue : null,
          score: score, xp: xp, rank: rank, credited: credited, tries: tries, timeLeft: 0, round: guesses.length, rounds: 6, combo: 0, best: null, running: running, plays: plays, message: msg, view: view,
          timeScale: k, motion: env.motion, theme: env.theme, festival: env.festival, age: env.age, frames: raf ? 1 : 0, listeners: keyOn ? 1 : 0, pending: queue.length };
        for (var key in keys) if (Object.prototype.hasOwnProperty.call(keys, key)) s.keys[key] = keys[key];
        if (phase === 'done') s.answer = answer;
        return s;
      }
    };
    pick(typeof o.word === 'number' && isFinite(o.word) ? Math.floor(o.word) : wdSeq);
    running = true; plays = 0; fresh();
    return api;
  }

  GAMES.push({ id: 'wordle', title: 'Festival Wordle', xpMin: 20, xpMax: 150, seconds: 0 });
  W.V9_ARCADE = { version: '10.0', games: GAMES, icon: icon, create: function (host, o) { o = o || {}; return o.game === 'wordle' ? createWordle(host, o, byId('wordle')) : create(host, o); },
    wordle: { valid: wdValid, answers: WD_LIST.map(function (r) { return r[0]; }), clues: WD_LIST.map(function (r) { return r[1]; }), judge: function (g, a) { g = wdWord(g); a = wdWord(a); return g && a ? wdJudge(g, a) : null; }, order: function () { return wdSeq; } } };
})();
