/* assets/story_studio.js — BANDA V10 · the modular Night Story studio (V10_story_modular). Contract V10 section 6 (V9 section 3 still holds).
   One story of one night, already playing: EIGHT looks (No Filter (Raw), 3AM VHS Tape, Night Receipt, Editorial Cut, Cyber Glitch 2026,
   Disposable 35mm, Y2K Camcorder, Thermal Bass) and SIX removable layers (look, grain, captions, stats, stamp, logo) that work on every look.
   Photographs and real video clips share ONE timeline: every overlay is a pure function of the story time `t` (seconds at speed 1), so
   setTime(s) paints an exact frame. A video moment is one reused video element (only the current clip is in the DOM; stop() releases it).
   LAYER MAP  look = the colour grade on the picture or clip, washes, cut flashes, camera move · grain = scan lines, noise, dust, interlace,
   film edge · captions = the kinetic caption and the look's titles · stats = meters and numbers (and the finale's stat lines) ·
   stamp = date, time code, venue, coordinates · logo = the festival mark. No layer on = raw: nothing but the untouched picture.
   Every overlay node carries data-ov; state().overlays counts the ones that are really visible. */
(function () {
  'use strict';
  var W = window, doc = document;
  var STYLES = [{ id: 'raw', label: 'No Filter (Raw)' }, { id: 'vhs', label: '3AM VHS Tape' }, { id: 'receipt', label: 'Night Receipt' }, { id: 'editorial', label: 'Editorial Cut' },
    { id: 'glitch', label: 'Cyber Glitch 2026' }, { id: 'film35', label: 'Disposable 35mm' }, { id: 'y2k', label: 'Y2K Camcorder' }, { id: 'thermal', label: 'Thermal Bass' }];
  var LAYERS = [{ id: 'look', label: 'Color look' }, { id: 'grain', label: 'Film grain / scanlines' }, { id: 'captions', label: 'Funny captions' }, { id: 'stats', label: 'Wristband stats' },
    { id: 'stamp', label: 'Date / venue stamp' }, { id: 'logo', label: 'Beach, Please! logo mark', nb: 'NIBIRU logo mark' }];
  var LAYER_ID = { look: 'story-layer-look', grain: 'story-layer-grain', captions: 'story-captions', stats: 'story-stats', stamp: 'story-layer-stamp', logo: 'story-layer-logo' };
  var LK = LAYERS.map(function (l) { return l.id; }), SK = STYLES.map(function (s) { return s.id; });
  var NBSP = String.fromCharCode(160);                            /* a stage name never breaks across two caption lines */
  var MIN = 3, PICK = 7, HOLD_EV = ['pointerdown', 'pointerup', 'pointercancel', 'pointerleave'];
  var PHOTO_LEN = 1.9, VIDEO_MAX = 4.6, FIN_LEN = 4, HOLD_LEN = 2;   /* seconds at speed 1: a photograph, the longest clip, the finale card, the plain last frame */
  var HOLD_MS = 240;                                             /* a press shorter than this is a tap; longer is hold-to-pause */
  var BASE = { raw: 1, vhs: 1.07, receipt: 1.06, editorial: 1.03, glitch: 1.06, film35: 1.04, y2k: 1.05, thermal: 1.03 };   /* the look's resting zoom (hides a filter's soft edge) */
  var STILL = { glitch: 1.06, y2k: 1.05, thermal: 1.03 };                              /* reduced motion: only the looks whose filter needs the crop keep it */
  var CARD_BG = { raw: 1, receipt: 1, glitch: 1, y2k: 1, thermal: 1 };   /* finales that keep the last moment behind their card */
  var LAYS = ['cover', 'split', 'polaroid'], POPROT = [-5, 3, -2, 6, -4, 2];
  var GLYPHS = '#$%&/=+*[]{}01XZ';
  var CAP = { wristband: 'BAND ON. NO PLAN.', random: 'THESE WERE WHITE', carnival: 'WHOSE IDEA WAS THIS', backstage: 'CONFETTI IN MY HAIR', chaos: 'WHO IS CARRYING ME', crowd: 'LOST THE GROUP. FOUND A NEW ONE.' };
  var CHAP = { gates: 'Gates', wristband: 'Doors', squad: 'Squad', random: 'Damage', v_crowd: 'Rush', artist: 'Set', v_stage: 'Lights', snack: 'Snack', carnival: 'Ride', backstage: 'Drop', v_fire: 'Fire', chaos: 'Chaos', lasers: 'Beams', food: 'Refuel', crowd: 'Pit', sunrise: 'Dawn', v_dawn: 'Sea' };
  var MON = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
  var FALLBACK = { bp: 'Beach, Please!', nb: 'NIBIRU', place: 'Costinești', night: 'THU 9 JUL', nightLong: 'Thursday 9 July', year: 2026, artist: 'Nemzzz', stage: 'Main Stage', artistTime: '23:20', sets: 4, steps: 18420, sleepHours: 0, coords: '43.965°N 28.643°E' };

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function up(s) { return String(s == null ? '' : s).toUpperCase(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function prog(ts, from, dur) { return clamp((ts - from) / dur, 0, 1); }
  function out3(p) { return 1 - Math.pow(1 - p, 3); }
  function back(p) { var c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function comma(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function r2(v) { return Math.round(v * 100) / 100; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function icon(name) { try { return W.V6_ICONS && W.V6_ICONS.svg ? W.V6_ICONS.svg(name) : ''; } catch (e) { return ''; } }
  function css(el, k, v) { if (!el) return; var c = el._s || (el._s = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v; } }
  function txt(el, v) { if (el && el._t !== v) { el._t = v; el.textContent = v; } }
  function words(text, tag) { return String(text).split(' ').map(function (w) { return '<' + tag + ' class="w">' + esc(w) + '</' + tag + '>'; }).join(' '); }
  function chars(text) { return String(text).split(' ').map(function (w) { return '<span class="w">' + w.split('').map(function (c) { return '<i>' + esc(c) + '</i>'; }).join('') + '</span>'; }).join(' '); }
  function bubble(text) { return String(text).split(' ').map(function (w) { return '<span class="w" data-t="' + esc(w) + '"><i>' + esc(w) + '</i></span>'; }).join(' '); }
  function boxed(text) { return String(text).split(' ').map(function (w) { return '<span class="w" data-t="' + esc(w) + '">' + esc(w) + '</span>'; }).join(' '); }
  function rep(n, s) { return new Array(n + 1).join(s); }

  /* noise: one small tile, made once, moved by transform (never redrawn) */
  var NOISE = null;
  function noiseTile() {
    if (NOISE !== null) return NOISE;
    try {
      var c = doc.createElement('canvas'); c.width = c.height = 96;
      var x = c.getContext('2d'), d = x.createImageData(96, 96), i, v;
      for (i = 0; i < d.data.length; i += 4) { v = (Math.random() * 255) | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = (Math.random() * Math.random() * 190) | 0; }
      x.putImageData(d, 0, 0); NOISE = c.toDataURL('image/png');
    } catch (e) { NOISE = ''; }
    return NOISE;
  }
  var CHEV_SVG = '<svg class="story__chev" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var PLAY_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><polygon points="7 4 20 12 7 20" fill="currentColor"/></svg>';
  var REW_SVG = '<svg viewBox="0 0 30 24" width="18" height="14" aria-hidden="true" focusable="false"><polygon points="14 4 2 12 14 20" fill="currentColor"/><polygon points="28 4 16 12 28 20" fill="currentColor"/></svg>';
  var CAM_SVG = '<svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true" focusable="false"><polygon points="8 5 20 12 8 19" fill="currentColor"/></svg>';
  /* inline filters for the looks that CSS functions cannot make (they work on a picture and on a playing clip alike) */
  var SPLIT = function (src, d) {
    return '<feColorMatrix in="' + src + '" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/><feOffset in="r" dx="-' + d + '" dy="0" result="r2"/>' +
      '<feColorMatrix in="' + src + '" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="gb"/><feOffset in="gb" dx="' + d + '" dy="0" result="gb2"/><feBlend in="r2" in2="gb2" mode="screen"/>';
  };
  var TEAR = function (id, seed, freq, table, scale) {
    return '<filter id="' + id + '" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.0001 ' + freq + '" numOctaves="1" seed="' + seed + '" result="n"/>' +
      '<feComponentTransfer in="n" result="map"><feFuncR type="discrete" tableValues="' + table + '"/><feFuncG type="discrete" tableValues="0.5"/><feFuncA type="discrete" tableValues="1"/></feComponentTransfer>' +
      '<feDisplacementMap in="SourceGraphic" in2="map" scale="' + scale + '" xChannelSelector="R" yChannelSelector="G" result="d"/>' + SPLIT('d', 6) + '</filter>';
  };
  var DEFS = '<svg class="story__defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>' +
    '<filter id="sfx-glitch" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' + SPLIT('SourceGraphic', 3.2) + '</filter>' +
    TEAR('sfx-tear1', 3, 0.045, '0.5 0.5 0.5 0.18 0.5 0.5 0.86 0.5 0.5 0.5', 64) + TEAR('sfx-tear2', 11, 0.07, '0.5 0.5 0.5 0.5 0.9 0.5 0.12 0.5 0.5 0.5', 52) + TEAR('sfx-tear3', 23, 0.03, '0.5 0.5 0.5 0.8 0.5 0.24 0.5 0.5 0.5 0.5', 76) +
    '<filter id="sfx-y2k" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="1.15 0.4" result="soft"/><feColorMatrix in="SourceGraphic" type="saturate" values="2.1" result="sat"/>' +
      '<feGaussianBlur in="sat" stdDeviation="5.5 0.7" result="chroma"/><feOffset in="chroma" dx="3.4" dy="0" result="chroma2"/><feBlend in="chroma2" in2="soft" mode="color" result="mix"/>' +
      '<feComponentTransfer in="mix"><feFuncR type="linear" slope="0.95" intercept="0.05"/><feFuncG type="linear" slope="0.97" intercept="0.05"/><feFuncB type="linear" slope="1.02" intercept="0.08"/></feComponentTransfer></filter>' +
    '<filter id="sfx-thermal" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="1.2"/>' +
      '<feColorMatrix type="matrix" values="0.46 0.82 0.22 0 0.02  0.46 0.82 0.22 0 0.02  0.46 0.82 0.22 0 0.02  0 0 0 1 0"/>' +
      '<feComponentTransfer><feFuncR type="table" tableValues="0.01 0.04 0.04 0.05 0.27 0.86 1.00 0.91 1.00"/><feFuncG type="table" tableValues="0.02 0.10 0.33 0.63 0.82 0.87 0.59 0.16 1.00"/><feFuncB type="table" tableValues="0.09 0.49 0.78 0.77 0.43 0.16 0.08 0.06 1.00"/></feComponentTransfer></filter>' +
    '</defs></svg>';

  function create(host, o) {
    o = o || {};
    var M = W.V10_STORY_MEDIA || W.V9_STORY_MEDIA || { photos: [], defaults: [] }, photos = (M.moments || M.photos || []).slice();
    if (photos.length < MIN) {                                                                 /* no camera roll in this build: a quiet line and an inert handle, never a throw */
      host.innerHTML = '<div class="story story--empty"><p class="story__credit">The story studio has no photos in this build.</p></div>';
      var idle = {}, none = function () { return idle; };
      ['setFestival', 'setTheme', 'setMotion', 'setAge', 'setFacts', 'setState', 'start', 'stop', 'play', 'pause', 'toggle', 'next', 'prev', 'seek', 'setTime'].forEach(function (k) { idle[k] = none; });
      idle.destroy = function () { host.innerHTML = ''; };
      idle.state = function () { return { shots: [], style: 'vhs', look: true, grain: true, captions: true, stats: true, stamp: true, logo: true, layers: { look: true, grain: true, captions: true, stats: true, stamp: true, logo: true }, raw: false, overlays: 0, video: null, videos: 0, moments: 0,
        playing: false, running: false, scene: 0, scenes: 0, time: 0, duration: 0, finale: false, loaded: 0, lines: [], receipt: [], age: o.age || 'adult', motion: o.motion || 'full', festival: o.festival || 'bp', theme: o.theme || 'dark' }; };
      return idle;
    }
    var st = { shots: [], style: 'vhs', look: true, grain: true, captions: true, stats: true, stamp: true, logo: true };
    var memo = null, lastLook = 'vhs';                                                         /* the layers as they were before raw; the look to come back to */
    var env = { festival: o.festival === 'nb' ? 'nb' : 'bp', theme: o.theme === 'light' ? 'light' : 'dark', motion: o.motion === 'reduced' ? 'reduced' : 'full', age: o.age === 'minor' ? 'minor' : 'adult', facts: o.facts || null };
    var t = 0, playing = true, running = false, raf = 0, last = 0, played = false, dead = false;
    var list = [], starts = [0], builtKey = null, refs = {}, pics = {}, shown = null, shownStill = false, timers = [], el = {}, hold = null, swallow = false;
    var vid = null, vidId = null;
    var parked = false;                                                                        /* V-01 · a moment reached by a jump while nothing plays is painted settled, never mid-cut */

    function speed() { var s = typeof o.speed === 'function' ? Number(o.speed()) : 1; return s > 0 ? s : 1; }
    function photo(id) { for (var i = 0; i < photos.length; i++) if (photos[i].id === id) return photos[i]; return null; }
    function isVid(p) { return !!p && p.kind === 'video' && !!p.video; }
    function anyLayer() { for (var i = 0; i < LK.length; i++) if (st[LK[i]]) return true; return false; }
    function hasCard() { return st.captions || st.stats; }                                    /* the finale card is text and numbers: no captions and no stats = the plain last frame */
    function mLen(p) { return isVid(p) && env.motion !== 'reduced' ? clamp(Math.min(Number(p.dur) || 4, VIDEO_MAX), PHOTO_LEN, VIDEO_MAX) : PHOTO_LEN; }
    function retime() { var a = [0], i; for (i = 0; i < list.length; i++) a.push(a[i] + mLen(list[i])); starts = a; }
    function nightMin(p) { var a = String(mTime(p)).split(':'), h = Number(a[0]) || 0; return (h < 12 ? h + 24 : h) * 60 + (Number(a[1]) || 0); }      /* an hour before noon belongs to the night before */
    function relist() {                                                                        /* always in night order, by the hour each moment SHOWS (A-26: the artist moment takes the facts' hour) */
      list = ordered().filter(function (p) { return st.shots.indexOf(p.id) >= 0; });
      retime();
    }
    function ordered() { return photos.map(function (p, k) { return { p: p, m: nightMin(p), k: k }; }).sort(function (a, b) { return a.m - b.m || a.k - b.k; }).map(function (x) { return x.p; }); }      /* all sixteen, the same order (the roll and the credits follow it too) */
    function chooseStyle(id) {
      var k;
      if (id === 'raw') {
        if (anyLayer()) { memo = {}; for (k = 0; k < LK.length; k++) memo[LK[k]] = st[LK[k]]; }
        for (k = 0; k < LK.length; k++) st[LK[k]] = false;
        if (st.style !== 'raw') lastLook = st.style;
        st.style = 'raw';
      } else {
        if (st.style === 'raw' || !anyLayer()) { for (k = 0; k < LK.length; k++) st[LK[k]] = st[LK[k]] || (memo ? !!memo[LK[k]] : true); memo = null; }      /* back from raw: the layers as they were, plus any the user switched on meanwhile */
        st.style = id; lastLook = id; st.look = true;
      }
    }
    function setLayer(k, on) {
      if (k === 'look' && on && st.style === 'raw') st.style = lastLook || 'vhs';              /* colour needs a look: back to the last one */
      st[k] = !!on;
    }
    function apply(p) {
      if (!p) return;
      var k, explicit = false;
      if (Array.isArray(p.shots)) { var seen = {}, ids = p.shots.filter(function (id) { if (seen[id] || !photo(id)) return false; seen[id] = 1; return true; }); if (ids.length >= MIN) st.shots = ids; }
      for (k = 0; k < LK.length; k++) if (typeof p[LK[k]] === 'boolean') explicit = true;
      if (typeof p.style === 'string' && SK.indexOf(p.style) >= 0 && p.style !== st.style) {
        if (explicit && p.style !== 'raw' && st.style !== 'raw') { st.style = p.style; lastLook = p.style; } else chooseStyle(p.style);
      }
      for (k = 0; k < LK.length; k++) if (typeof p[LK[k]] === 'boolean') setLayer(LK[k], p[LK[k]]);
    }
    apply({ shots: (M.defaults || []).slice() });
    if (st.shots.length < MIN) st.shots = photos.slice(0, PICK).map(function (p) { return p.id; });
    apply(o.state); relist();
    function copy() { return { shots: st.shots.slice(), style: st.style, look: st.look, grain: st.grain, captions: st.captions, stats: st.stats, stamp: st.stamp, logo: st.logo }; }
    function changed() { if (typeof o.onChange === 'function') { try { o.onChange(copy()); } catch (e) { /* the app's business */ } } }

    /* ---------- facts and copy ---------- */
    function F() {
      var f = env.facts || {};
      function pick(k) { return f[k] != null && f[k] !== '' ? f[k] : FALLBACK[k]; }
      function num(k) { var v = Number(f[k]); return f[k] != null && isFinite(v) && v >= 0 ? v : FALLBACK[k]; }
      var m = Number(f.matches);
      return { festival: f.festival || FALLBACK[env.festival] || FALLBACK.bp, place: pick('place'), night: pick('night'), year: pick('year'), artist: pick('artist'), stage: pick('stage'), artistTime: pick('artistTime'),
        sets: num('sets'), steps: num('steps'), sleepHours: num('sleepHours'), matches: env.age !== 'minor' && isFinite(m) && m > 0 ? Math.floor(m) : 0, coords: pick('coords'),
        nightLong: pick('nightLong'), printed: f.printed ? String(f.printed) : '', group: f.crew ? String(f.crew) : '', groupSize: Number(f.crewSize) > 0 ? Math.floor(Number(f.crewSize)) : 0, name: f.name ? String(f.name) : '', level: Number(f.level) > 0 ? Math.floor(Number(f.level)) : 0 };
    }
    function kid() { return env.age === 'minor'; }
    function mTime(p) { return p.id === 'artist' ? String(F().artistTime || p.time) : p.time; }
    function mTag(p) {                                                                         /* V-28 · `Random` is a sorting word, not a label: the tile says what the picture shows · Under 18: no 3AM */
      var g = /^random$/i.test(String(p.tag)) ? (p.id === 'random' ? 'Sneakers' : String(p.place || p.tag)) : String(p.tag);
      return kid() && /3AM/i.test(g) ? g.replace(/3AM\s*/i, '') : g;
    }
    function mPlace(p) { return p.id === 'artist' ? String(F().stage || p.place) : kid() && /3AM/i.test(p.place) ? p.place.replace(/3AM\s*/i, '') : p.place; }
    function capText(p) {
      if (p.id === 'artist') return up(F().stage) + ' LOST IT';
      if (p.id === 'sunrise' && !kid()) return 'STILL STANDING · ' + up(F().place);
      var c = (kid() && p.capMinor) || p.cap || '', at = c.indexOf(' — ');
      if (c) return at >= 0 ? c.slice(at + 3) : c;
      if (p.id === 'squad') return kid() ? 'WE SAID HOME BY MIDNIGHT' : 'WE SAID ONE DRINK';
      if (p.id === 'food') return kid() ? 'SURVIVAL FOOD' : '3AM SURVIVAL FOOD';
      if (p.id === 'sunrise') return 'SUNRISE WITH THE GROUP';
      return CAP[p.id] || up(p.place);
    }
    function plain(p) { return mTime(p) + ' · ' + mPlace(p); }
    function caption(p) { return mTime(p) + ' — ' + capText(p); }
    function sceneLines(p) {
      if (st.captions) { var a = [caption(p)]; if (p.id === 'artist' && F().artist) a.push(up(F().artist)); return a; }
      return st.stamp ? [plain(p)] : [];
    }
    function receipt() {
      var f = F(), a = ['1x ' + up(f.artist) + ' · ' + up(f.stage), kid() ? '1x SURVIVAL FOOD' : '1x 3AM SURVIVAL FOOD'];
      if (st.stats) { a.push(f.sets + 'x SETS SEEN'); a.push(comma(f.steps) + ' STEPS'); if (f.matches > 0) a.push(f.matches + (f.matches === 1 ? ' NEW MATCH' : ' NEW MATCHES')); }
      if (!kid()) a.push(f.sleepHours + (f.sleepHours === 1 ? ' HOUR SLEEP' : ' HOURS SLEEP'));                 /* no sleep line for an Under 18 band */
      a.push(up(f.place) + ' · ' + up(f.night));
      return a;
    }
    function dateStamp() { var f = F(); return up(f.night) + ' ' + f.year; }
    function venueStamp() { var f = F(); return up(f.night) + ' · ' + up(f.stage); }
    function dateParts() { var f = F(), m = /(\d{1,2})\s+([A-Z]{3})/.exec(up(f.night)); return m && MON[m[2]] ? { d: Number(m[1]), m: MON[m[2]], mon: m[2], y: Number(f.year) || 2026 } : null; }
    function dateNum() { var d = dateParts(); return d ? String.fromCharCode(8217) + two(d.y % 100) + ' ' + d.m + ' ' + d.d : up(F().night); }
    function dateLong() { var d = dateParts(); return d ? d.d + ' ' + d.mon + ' ' + d.y : dateStamp(); }
    function ampm(tm) { var a = String(tm).split(':'), h = Number(a[0]) || 0; return ((h % 12) || 12) + ':' + (a[1] || '00') + (h < 12 ? ' AM' : ' PM'); }
    function clock(p) { var a = String(mTime(p)).split(':'), h = Number(a[0]) || 0, m = Number(a[1]) || 0, mins = (h < 12 ? h + 24 : h) * 60 + m - 20 * 60; return Math.max(0, mins); }   /* tape time since doors (20:00) */
    function stepsAt(i) { return comma(Math.round(F().steps * (i + 1) / (list.length + 1) / 10) * 10); }
    function setsAt(i) { var n = F().sets; return Math.max(n > 0 ? 1 : 0, Math.round(n * (i + 1) / list.length)) + ' / ' + n; }
    function bpmAt(i) { return 118 + Math.round(hash(i * 3.3 + 2) * 24); }
    function tempAt(i) { return 36.2 + hash(i * 2.9 + 4) * 5.4; }

    /* ---------- the timeline ---------- */
    function finLen() { return hasCard() ? FIN_LEN : HOLD_LEN; }
    function nScenes() { return list.length + 1; }
    function duration() { return starts[list.length] + finLen(); }
    function sceneAt(tt) { for (var i = list.length; i > 0; i--) if (tt + 1e-9 >= starts[i]) return i; return 0; }
    function sceneStart(i) { return starts[clamp(i, 0, list.length)]; }
    function sceneDur(i) { return i >= list.length ? finLen() : mLen(list[i]); }
    function full() { return env.motion !== 'reduced'; }
    function moving() { return running && playing && !dead && !(hold && hold.held); }          /* the story time is advancing */

    /* ---------- the skeleton (built once) ---------- */
    function mount() {
      var layer = function (l) { return '<button type="button" class="story__layer" id="' + LAYER_ID[l.id] + '" data-story="layer" data-layer="' + l.id + '" role="switch" aria-checked="' + st[l.id] + '"><span class="story__layername">' + esc(l.label) + '</span><span class="story__sw" aria-hidden="true"><i></i></span></button>'; };
      host.innerHTML = '<div class="story">' + DEFS +
        '<div class="story__stage">' +
          '<div class="story__player" id="story-player" role="group" aria-roledescription="story" aria-label="Your night story">' +
            '<div class="sf" aria-hidden="true">' +
              '<div class="sf__pics">' + photos.map(function (p) { return '<img class="sf__pic" data-id="' + esc(p.id) + '" alt="" draggable="false" decoding="async">'; }).join('') + '</div>' +
              '<div class="sf__fxpic" data-ov="look"><div class="sf__ch sf__ch--c"><img alt="" draggable="false"></div><div class="sf__ch sf__ch--r"><img alt="" draggable="false"></div><div class="sf__tear"><img alt="" draggable="false"></div></div>' +
              '<div class="sf__shade" data-ov="look"></div><div class="sf__ui"></div>' +
              '<div class="sf__noise" data-ov="grain"></div><div class="sf__scan" data-ov="grain"></div><div class="sf__band" data-ov="grain"></div><div class="sf__edge" data-ov="grain"><i></i><i></i><b></b></div>' +
              '<span class="story__stamp" id="story-stamp" data-ov="stamp"></span><span class="story__logo" id="story-logo" data-ov="logo"></span>' +
              '<div class="sf__flash" data-ov="look"></div>' +
            '</div>' +
            '<div class="story__bars" aria-hidden="true"></div>' +
            '<button type="button" class="story__zone story__zone--prev" id="story-prev" data-story="prev" aria-label="Previous moment"></button>' +
            '<button type="button" class="story__zone story__zone--next" id="story-next" data-story="next" aria-label="Next moment"></button>' +
            '<button type="button" class="story__toggle" id="story-toggle" data-story="toggle" aria-pressed="false" aria-label="Pause"></button>' +
          '</div>' +
          '<div class="story__layers" id="story-layers" role="group" aria-label="Layers"><span class="story__layershead"><b>Layers</b><i id="story-layercount"></i></span>' + LAYERS.map(layer).join('') + '</div>' +
        '</div>' +
        '<div class="story__styles" id="story-styles" role="group" aria-label="Look">' + STYLES.map(function (s) { return '<button type="button" class="story__style" data-story="style" data-style-id="' + s.id + '" aria-pressed="false"><span class="story__swatch" data-look="' + s.id + '" aria-hidden="true"><i></i></span><span class="story__stylelabel">' + esc(s.label) + '</span></button>'; }).join('') + '</div>' +
        '<button type="button" class="btn btn--primary btn--block story__share" id="story-share" data-act="open-share">' + icon('share') + '<span>Share my night story</span></button>' +
        '<div class="story__rollhead"><span class="story__count" id="story-count"></span><span class="story__hint" id="story-hint" role="status"></span><button type="button" class="story__shuffle" id="story-shuffle" data-story="shuffle">' + icon('swap') + '<span>Shuffle mix</span></button></div>' +
        '<div class="story__roll" id="story-roll" role="group" aria-label="Camera roll">' + photos.map(function (p) {
          return '<button type="button" class="story__tile" data-story="shot" data-shot="' + esc(p.id) + '" data-kind="' + (isVid(p) ? 'video' : 'photo') + '" aria-pressed="false" aria-label="' + esc(mTag(p) + ', ' + p.time) + '" title="' + esc(p.credit || '') + '"><img alt="" draggable="false">' +
            (isVid(p) ? '<span class="story__vid">' + CAM_SVG + 'VIDEO 0:' + two(Math.round(Number(p.dur) || 4)) + '</span>' : '') +
            '<span class="story__tick" aria-hidden="true">' + icon('check') + '</span><span class="story__tag">' + esc(mTag(p)) + '</span><span class="story__time">' + esc(p.time) + '</span></button>';
        }).join('') + '</div>' +
        '<p class="story__source" id="story-source"></p>' +
        '<button type="button" class="story__creditsbtn" id="story-credits" data-story="credits" aria-expanded="false" aria-controls="story-credits-list"><span>Photo credits</span>' + CHEV_SVG + '</button>' +
        '<div class="story__credits" id="story-credits-list" hidden></div>' +
      '</div>';
      var q = function (s) { return host.querySelector(s); };
      el.root = q('.story'); el.player = q('#story-player'); el.film = q('.sf'); el.picsBox = q('.sf__pics'); el.fx = q('.sf__fxpic'); el.chC = q('.sf__ch--c'); el.chR = q('.sf__ch--r'); el.tear = q('.sf__tear');
      el.shade = q('.sf__shade'); el.ui = q('.sf__ui'); el.noise = q('.sf__noise'); el.scan = q('.sf__scan'); el.band = q('.sf__band'); el.edge = q('.sf__edge'); el.flash = q('.sf__flash'); el.bars = q('.story__bars'); el.toggle = q('#story-toggle');
      el.stamp = q('#story-stamp'); el.logo = q('#story-logo'); el.styles = q('#story-styles'); el.layerCount = q('#story-layercount');
      el.count = q('#story-count'); el.hint = q('#story-hint'); el.source = q('#story-source'); el.creditsBtn = q('#story-credits'); el.credits = q('#story-credits-list');
      el.fxImgs = [el.chC.firstChild, el.chR.firstChild, el.tear.firstChild];
      var n = noiseTile(); if (n) { el.noise.style.backgroundImage = 'url("' + n + '")'; el.band.style.backgroundImage = 'linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,.34) 46%, rgba(255,255,255,.08) 100%), url("' + n + '")'; }
      /* the sixteen pictures (a clip's poster frame counts): one element each, decoded once */
      Array.prototype.forEach.call(el.picsBox.children, function (img) {
        var p = photo(img.getAttribute('data-id')); pics[p.id] = img; img.src = p.src;
        if (img.decode) img.decode().then(function () { if (!dead) frame(); }, function () { /* a broken picture stays dark */ });
      });
      Array.prototype.forEach.call(host.querySelectorAll('.story__tile'), function (b) { var p = photo(b.getAttribute('data-shot')); b.querySelector('img').src = p.src; });
    }

    /* ---------- the one video element ---------- */
    function wantPlay() { return running && playing && !dead && env.motion !== 'reduced' && !(hold && hold.held); }      /* A12 · reduced motion: a clip is its poster, held still */
    function syncVideo() {
      if (!vid || !vidId) return;
      try { vid.playbackRate = clamp(speed(), 0.25, 16); } catch (e) { /* an unsupported rate keeps the default */ }
      if (wantPlay()) { if (vid.paused) { try { var pr = vid.play(); if (pr && pr.catch) pr.catch(function () { /* a cut or a pause interrupted it */ }); } catch (e2) { /* not ready yet: autoplay starts it */ } } }
      else if (!vid.paused) vid.pause();
    }
    function mountVideo(p) {
      if (!vid) {
        vid = doc.createElement('video'); vid.className = 'story__video sf__pic';
        vid.muted = true; vid.defaultMuted = true; vid.loop = true; vid.autoplay = true; vid.playsInline = true; vid.preload = 'auto'; vid.tabIndex = -1;
        ['autoplay', 'loop', 'muted', 'playsinline', 'disablepictureinpicture', 'disableremoteplayback'].forEach(function (a) { vid.setAttribute(a, ''); });
        vid.setAttribute('aria-hidden', 'true');
        vid.addEventListener('play', function () { if (!wantPlay()) vid.pause(); });           /* autoplay never overrides a paused story */
        vid.addEventListener('loadeddata', function () { if (!dead && !wantPlay()) frame(); });
      }
      vid.autoplay = env.motion !== 'reduced';
      if (vidId !== p.id) { vidId = p.id; vid._s = null; vid.style.transform = ''; vid.poster = p.src; vid.src = p.video; }
      if (vid.parentNode !== el.picsBox) el.picsBox.appendChild(vid);
      vid.classList.add('is-on');
      syncVideo();
    }
    function releaseVideo() {
      if (!vid || (!vidId && !vid.parentNode)) return;
      try { vid.pause(); } catch (e) { /* nothing to pause */ }
      if (vid.parentNode) vid.parentNode.removeChild(vid);
      vid.removeAttribute('src'); vid.removeAttribute('poster');
      try { vid.load(); } catch (e2) { /* released */ }
      vidId = null;
    }
    /* the picture or clip on screen; `still` shows a clip's poster frame instead of mounting the clip (a stopped studio, the tape rewind) */
    function showMedia(p, still) {
      var useVid = !!p && isVid(p) && !still && running, id = p ? p.id : null;
      if (shown === id && shownStill === !useVid) { if (useVid) mountVideo(p); return; }
      if (shown && pics[shown]) pics[shown].classList.remove('is-on');
      shown = id; shownStill = !useVid;
      if (useVid) mountVideo(p); else { releaseVideo(); if (id && pics[id]) pics[id].classList.add('is-on'); }
    }
    function mediaEl() { return !shown ? null : (!shownStill && vid && vidId === shown ? vid : pics[shown]); }
    function parkVideo(ts, dur) {                                                               /* a paused story shows the clip's frame for this exact story time */
      if (!vid || !vidId || shownStill || wantPlay() || vid.readyState < 1 || env.motion === 'reduced') return;
      var d = isFinite(vid.duration) && vid.duration > 0 ? vid.duration : dur, want = clamp(ts % d, 0, Math.max(0, d - 0.06));
      if (Math.abs(vid.currentTime - want) > 0.04) { try { vid.currentTime = want; } catch (e) { /* not seekable yet */ } }
    }

    /* ---------- controls that follow the state ---------- */
    function show(node, on) { if (!node) return; if (on) node.removeAttribute('hidden'); else node.setAttribute('hidden', ''); }
    function syncControls() {
      var r = el.root, i, k, n = 0, f = F();
      retime();
      r.setAttribute('data-style', st.style); r.setAttribute('data-playing', String(playing)); r.setAttribute('data-age', env.age); r.setAttribute('data-motion', env.motion);
      r.setAttribute('data-festival', env.festival); r.setAttribute('data-theme', env.theme); r.setAttribute('data-captions', String(st.captions));
      for (k = 0; k < LK.length; k++) { if (LK[k] !== 'captions') r.setAttribute('data-' + LK[k], st[LK[k]] ? 'on' : 'off'); if (st[LK[k]]) n++; }
      r.setAttribute('data-raw', String(n === 0));
      r.style.setProperty('--story-speed', String(speed()));
      Array.prototype.forEach.call(host.querySelectorAll('.story__style'), function (b) { var sid = b.getAttribute('data-style-id'), on = sid === 'raw' ? (n === 0 || st.style === 'raw') : (n > 0 && sid === st.style); b.classList.toggle('is-on', on);      /* A12 · the raw pill is lit whenever no layer is on */
        b.classList.toggle('is-base', n === 0 && sid === st.style && sid !== 'raw'); b.setAttribute('aria-pressed', String(on)); });
      Array.prototype.forEach.call(host.querySelectorAll('.story__layer'), function (b) {
        var id = b.getAttribute('data-layer'), lab = id === 'logo' && env.festival === 'nb' ? LAYERS[5].nb : null;
        b.setAttribute('aria-checked', String(!!st[id]));
        if (id === 'logo') txt(b.firstChild, lab || LAYERS[5].label);
      });
      txt(el.layerCount, n === 0 ? 'Raw' : n + ' / 6');
      show(el.shade, st.look); show(el.fx, st.look); show(el.flash, st.look); show(el.noise, st.grain); show(el.scan, st.grain); show(el.band, st.grain); show(el.edge, st.grain);
      show(el.stamp, st.stamp); show(el.logo, st.logo);
      txt(el.stamp, venueStamp());
      var marks = W.V10_MEDIA && W.V10_MEDIA.logos ? W.V10_MEDIA.logos : null, mark = marks ? (env.festival === 'nb' ? marks.nbMark || marks.nb : marks.bpMark || marks.bp) : '';
      var mk = env.festival + '|' + (mark ? 1 : 0);
      if (el.logo._k !== mk) { el.logo._k = mk; el.logo.innerHTML = mark || '<b class="story__logotext">' + esc(up(f.festival)) + '</b>'; }
      Array.prototype.forEach.call(host.querySelectorAll('.story__tile'), function (b) {
        var p = photo(b.getAttribute('data-shot')), on = st.shots.indexOf(p.id) >= 0, tg = mTag(p), tm = mTime(p), key = tg + '|' + tm;
        b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
        if (b._k !== key) { b._k = key; b.querySelector('.story__tag').textContent = tg; b.querySelector('.story__time').textContent = tm; b.setAttribute('aria-label', (isVid(p) ? 'Video, ' : '') + tg + ', ' + tm); }      /* the artist tile shows the facts' time */
      });
      var seq = ordered(), roll = host.querySelector('#story-roll'), seqKey = seq.map(function (p) { return p.id; }).join();
      if (roll && seqKey !== Array.prototype.map.call(roll.children, function (b) { return b.getAttribute('data-shot'); }).join()) seq.forEach(function (p) { var b = roll.querySelector('[data-shot="' + p.id + '"]'); if (b) roll.appendChild(b); });      /* A-26 · the roll is in the same night order as the story */
      txt(el.source, 'From your wristband and camera roll · ' + f.nightLong);
      var rows = seq.map(function (p) { var c = String(p.credit || '').split(' · '); return '<li><b>' + esc(mTag(p) + ' ' + mTime(p)) + '</b> · ' + esc(c[0] || 'Unknown') + ' · ' + esc(c[1] || '') + '</li>'; }).join('');
      if (el.credits._t !== rows) { el.credits._t = rows; el.credits.innerHTML = '<p class="story__creditlead">Example photographs from Wikimedia Commons, cropped and colour-graded. The video moments are short clips from the same source.</p><ul class="story__creditrows">' + rows + '</ul>'; }
      txt(el.count, list.length + ' of ' + photos.length + ' moments');
      el.toggle.innerHTML = playing ? (icon('pause') || '<b>II</b>') : (icon('play') || PLAY_SVG);
      el.toggle.setAttribute('aria-pressed', String(!playing)); el.toggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      var bars = '';
      for (i = 0; i < nScenes(); i++) bars += '<i style="flex-grow:' + r2(sceneDur(i)) + '"></i>';
      el.bars.innerHTML = bars;
      builtKey = null;
    }

    /* ---------- per-scene markup: every block belongs to one layer and exists only while that layer is on ---------- */
    function uiMoment(i, p) {
      var time = mTime(p), text = p.id === 'artist' ? up(F().stage).replace(/ /g, NBSP) + ' LOST IT' : capText(p), stamp = plain(p), f = F(), s = st.style, C = st.captions, T = st.stats, D = st.stamp;
      var sub = C && p.id === 'artist' && f.artist ? up(f.artist) : '', no = two(i + 1) + '/' + two(list.length), h = '';
      if (s === 'raw') {
        if (C) h += '<div class="n-cap" data-ov="captions" data-k="fade"><b class="n-time">' + esc(time) + '</b><span class="n-text">' + esc(text) + '</span>' + (sub ? '<span class="n-sub">' + esc(sub) + '</span>' : '') + '</div>';
        else if (D) h += '<div class="n-cap n-cap--plain" data-ov="stamp"><span class="n-plain">' + esc(stamp) + '</span></div>';
        if (T) h += '<div class="n-stat" data-ov="stats"><b>' + stepsAt(i) + '</b> steps · set ' + esc(setsAt(i)) + '</div>';
        return h;
      }
      if (s === 'vhs') {
        if (D) h += '<div class="v-hud" data-ov="stamp"><span class="v-rec"><i data-k="dot"></i>REC</span><span class="v-tc" data-k="tc"></span><span class="v-sp">SP</span></div>';
        if (T) h += '<div class="v-meters" data-ov="stats"><span class="v-batt"><i></i><i></i><i></i></span><span class="v-beat"><i data-k="beat"></i></span></div>';
        if (C) h += '<div class="v-cap" data-ov="captions"><b class="v-time" data-k="time">' + esc(time) + '</b><span class="v-text" data-k="text">' + chars(text) + '</span>' + (sub ? '<span class="v-sub" data-k="sub">' + esc(sub) + ' · LIVE</span>' : '') + '</div>';
        else if (D) h += '<div class="v-cap v-cap--plain" data-ov="stamp"><span class="v-stamp" data-k="time">' + esc(stamp) + '</span></div>';
        return h;
      }
      if (s === 'receipt') {
        if (T) h += '<div class="r-top" data-ov="stats"><span class="r-item">Item ' + no + '</span><span class="r-fest">' + stepsAt(i) + ' steps</span></div><div class="r-viz" data-k="viz" data-ov="stats">' + rep(24, '<i></i>') + '</div>';
        if (C) h += '<div class="r-strip" data-k="strip" data-ov="captions"><span class="r-row"><b class="r-time">' + esc(time) + '</b><span class="r-dots"></span><span class="r-qty">1x</span></span><span class="r-text" data-k="text">' + words(text, 'i') + '</span>' + (sub ? '<span class="r-sub">' + esc(sub) + '</span>' : '') + '</div>';
        else if (D) h += '<div class="r-strip" data-k="strip" data-ov="stamp"><span class="r-row"><b class="r-time">' + esc(time) + '</b><span class="r-dots"></span><span class="r-qty">' + esc(mTag(p) === mPlace(p) ? '1x' : mTag(p)) + '</span></span><span class="r-text" data-k="text">' + words(mPlace(p), 'i') + '</span></div>';
        return h;
      }
      if (s === 'editorial') {
        var lay = C ? LAYS[i % 3] : '', word = String(CHAP[p.id] || p.place);
        h = '<div class="e-page" data-lay="' + lay + '"' + (C && word.length > 3 ? ' data-wide="1"' : '') + '>';
        if (C) {
          if (lay === 'split') h += '<div class="e-block" data-k="block" data-ov="captions"></div><div class="e-inset" data-k="inset" data-ov="captions"><img alt="" src="' + p.src + '"></div>';
          if (lay === 'polaroid') h += '<div class="e-pola" data-k="pola" data-ov="captions"><img alt="" src="' + p.src + '"><span>' + esc(stamp) + '</span></div>';
          h += '<div class="e-title" data-ov="captions"><span class="e-kick" data-k="kick">' + two(i + 1) + ' — The</span><span class="e-mask"><b class="e-word" data-k="word"' + (word.length > 5 ? ' style="--wfit:' + r2(5.2 / word.length) + '"' : '') + '>' + esc(word) + '</b></span></div>' +
            '<div class="e-quote" data-k="quote" data-ov="captions"><span class="e-stamp">' + esc(time) + '</span><span class="e-line">' + esc(text) + '</span>' + (sub ? '<span class="e-sub">' + esc(sub) + '</span>' : '') + '</div>';
        } else if (D) h += '<div class="e-quote e-quote--plain" data-k="quote" data-ov="stamp"><span class="e-stamp">' + esc(stamp) + '</span></div>';
        if (D) h += '<span class="e-coords" data-ov="stamp">' + esc(f.coords) + '</span>';
        if (T) h += '<div class="e-folio" data-ov="stats"><span>' + stepsAt(i) + ' steps in</span><b>' + two(i + 1) + ' / ' + two(nScenes()) + '</b></div>';
        return h + '</div>';
      }
      if (s === 'glitch') {
        if (T) h += '<div class="g-hud" data-ov="stats"><i class="g-c g-c--tl"></i><i class="g-c g-c--tr"></i><i class="g-c g-c--bl"></i><i class="g-c g-c--br"></i>' +
          '<span class="g-sig">SIGNAL<b data-k="sig"><i></i><i></i><i></i><i></i><i></i></b></span><span class="g-bpm"><b>' + bpmAt(i) + '</b> BPM</span><span class="g-steps">STEPS <b>' + stepsAt(i) + '</b></span><span class="g-hex" data-k="hex"></span></div>';
        if (D) h += '<div class="g-tc" data-ov="stamp"><span data-k="tc"></span><span>' + esc(f.coords) + '</span></div>';
        if (st.grain) h += '<div class="g-blocks" data-ov="grain" data-k="blocks"><i></i><i></i><i></i><i></i><i></i><i></i></div>';
        if (C) h += '<div class="g-cap" data-ov="captions"><span class="g-kick" data-k="kick">// SIGNAL ' + no + ' · ' + esc(time) + '</span><span class="g-text" data-k="scr">' + boxed(text) + '</span>' + (sub ? '<span class="g-sub">&gt; ' + esc(sub) + '</span>' : '') + '</div>';
        else if (D) h += '<div class="g-cap g-cap--plain" data-ov="stamp"><span class="g-kick">// ' + esc(up(stamp)) + '</span></div>';
        return h;
      }
      if (s === 'film35') {
        if (T) h += '<div class="f-exp" data-ov="stats"><b>' + two(i + 1) + '</b><span>/ 27 EXP</span><i data-k="lamp"></i></div>';
        if (D) h += '<div class="f-date" data-ov="stamp"><span>' + esc(dateNum()) + '</span><span>' + esc(time) + '</span></div>';
        if (C) h += '<div class="f-cap" data-ov="captions" data-k="write"><span class="f-time">' + esc(time) + ' —</span><span class="f-text">' + esc(text) + '</span>' + (sub ? '<span class="f-sub">' + esc(sub) + '</span>' : '') + '</div>';
        else if (D) h += '<div class="f-cap f-cap--plain" data-ov="stamp" data-k="write"><span class="f-time">' + esc(stamp) + '</span></div>';
        return h;
      }
      if (s === 'y2k') {
        if (D) h += '<div class="y-osd" data-ov="stamp"><span class="y-rec"><i data-k="dot"></i>REC</span><span class="y-cnt" data-k="tc"></span><span class="y-date">' + esc(dateLong()) + '<br>' + esc(ampm(time)) + '</span></div>';
        if (T) h += '<div class="y-menu" data-ov="stats" data-k="menu"><b>Wristband</b><span><i>STEPS</i><i>' + stepsAt(i) + '</i></span><span><i>SETS</i><i>' + esc(setsAt(i)) + '</i></span><span><i>BPM</i><i>' + bpmAt(i) + '</i></span><span><i>BATT</i><i>' + (212 - i * 17) + ' MIN</i></span></div>' +
          '<div class="y-zoom" data-ov="stats"><i>W</i><b><u data-k="zoom"></u></b><i>T</i></div>';
        if (C) h += '<div class="y-cap" data-ov="captions"><span class="y-time">' + esc(time) + '</span><span class="y-text" data-k="text">' + bubble(text) + '</span>' + (sub ? '<span class="y-sub">' + esc(sub) + '</span>' : '') + '</div>';
        else if (D) h += '<div class="y-cap y-cap--plain" data-ov="stamp"><span class="y-time">' + esc(stamp) + '</span></div>';
        return h;
      }
      /* thermal */
      if (T) h += '<div class="t-scale" data-ov="stats"><b>41.8°</b><i><u data-k="mark"></u></i><b>19.2°</b></div><div class="t-spot" data-ov="stats" data-k="spot"><i></i><span data-k="spotv"></span></div>' +
        '<div class="t-bass" data-ov="stats"><span>BASS</span><b data-k="viz">' + rep(16, '<i></i>') + '</b><span class="t-db" data-k="db"></span></div>';
      if (D) h += '<div class="t-osd" data-ov="stamp"><span>IR</span><span data-k="tc"></span><span>E 0.95</span></div>';
      if (C) h += '<div class="t-cap" data-ov="captions" data-k="fade"><span class="t-time">MAX ' + esc(time) + '</span><span class="t-text">' + esc(text) + '</span>' + (sub ? '<span class="t-sub">' + esc(sub) + '</span>' : '') + '</div>';
      else if (D) h += '<div class="t-cap t-cap--plain" data-ov="stamp"><span class="t-time">' + esc(up(stamp)) + '</span></div>';
      return h;
    }
    function uiFinale() {
      var f = F(), s = st.style, rc = receipt(), items = rc.slice(0, rc.length - 1), foot = rc[rc.length - 1], i, k;
      if (s === 'raw') return '<div class="n-fin" id="story-finale" data-ov="card"><b class="n-fintitle" data-k="vt">' + esc(f.nightLong) + '</b>' + items.map(function (l) { return '<span data-k="row">' + esc(l) + '</span>'; }).join('') + '<span class="n-finfoot" data-k="row">' + esc(foot) + '</span></div>';
      if (s === 'vhs') {
        var rows = [up(f.festival) + ' ' + f.year, foot, '', list.length + ' MOMENTS ON TAPE'].concat(items);
        return '<div class="v-rew" data-k="rew" data-ov="card">' + REW_SVG + '<span>REW</span></div>' +
          '<div class="v-end" data-k="end" id="story-finale" data-ov="card"><div class="v-endhead"><span class="v-play">' + PLAY_SVG + 'PLAY</span><span>SP</span></div><b class="v-endtitle" data-k="vt">END OF TAPE</b>' +
          '<div class="v-rows">' + rows.map(function (r) { return r ? '<span class="v-row" data-k="row">' + esc(r) + '</span>' : '<span class="v-row v-row--gap" data-k="row"></span>'; }).join('') + '</div>' +
          '<span class="v-again" data-k="again">' + REW_SVG + 'REWIND AND GO AGAIN</span></div>';
      }
      if (s === 'receipt') {
        var code = '', teeth = [];
        for (i = 0; i < 46; i++) code += '<i style="flex-grow:' + (1 + Math.floor(hash(i * 3.1) * 3.4)) + (i % 2 ? ';opacity:0' : '') + '"></i>';
        for (k = 0; k <= 22; k++) teeth.push((k * 100 / 22).toFixed(2) + '% ' + (k % 2 ? '0' : '1.6%'));
        for (k = 22; k >= 0; k--) teeth.push((k * 100 / 22).toFixed(2) + '% ' + (k % 2 ? '100%' : '98.4%'));
        return '<div class="r-dim" data-ov="card"></div>' +
          '<div class="r-feed" data-ov="card"><div class="r-paper" data-k="paper" id="story-finale" style="clip-path:polygon(' + teeth.join(',') + ')">' +
            '<div class="r-head"><b>' + esc(up(f.festival)) + '</b><span>NIGHT RECEIPT</span></div>' +
            (f.printed ? '<div class="r-printed">PRINTED ' + esc(up(f.printed)) + '</div>' : '') +
            '<div class="r-meta"><span>' + esc(f.printed ? 'NIGHT OF ' + up(f.night) : dateStamp()) + '</span><span>' + esc(f.name ? up(f.name) + (f.level ? ' · LVL ' + f.level : '') : 'GUEST') + '</span></div>' +
            '<div class="r-rule"></div>' +
            items.map(function (l) { return '<div class="r-line' + (l.length > 27 ? ' r-line--2' : '') + '"><span>' + esc(l) + '</span></div>'; }).join('') +
            '<div class="r-rule"></div>' +
            '<div class="r-total"><span>TOTAL</span><b>1 LEGENDARY NIGHT</b></div>' +
            '<div class="r-code">' + code + '</div>' +
            '<div class="r-thanks">THANK YOU FOR SURVIVING</div>' +
            '<div class="r-foot">' + esc(foot) + '</div>' +
          '</div></div>' +
          '<div class="r-slot" data-ov="card"><i data-k="led"></i></div>';
      }
      if (s === 'editorial') {
        var name = up(f.festival).split(' '), facts = '<div><dt>Top stage</dt><dd>' + esc(f.stage) + '</dd></div>' + (f.group ? '<div><dt>Group</dt><dd>' + esc(f.group) + (f.groupSize ? ' · ' + f.groupSize : '') + '</dd></div>' : '<div><dt>Seen live</dt><dd>' + esc(f.artist) + '</dd></div>');
        if (st.stats) facts += '<div class="e-stat"><dt>Sets</dt><dd>' + f.sets + '</dd></div><div class="e-stat"><dt>Steps</dt><dd>' + comma(f.steps) + '</dd></div>' + (kid() ? '' : '<div class="e-stat"><dt>Sleep</dt><dd>' + f.sleepHours + ' h</dd></div>');
        return '<div class="e-poster' + (name.length === 1 ? ' e-poster--one' : '') + '" id="story-finale" data-ov="card">' +
          '<div class="e-ptitle"><span class="e-mask"><b class="e-pk" data-k="pl">My night at</b></span>' + name.map(function (wd) { return '<span class="e-mask"><b class="e-pbig" data-k="pl">' + esc(wd) + '</b></span>'; }).join('') + '<span class="e-mask"><b class="e-pyear" data-k="pl">' + esc(f.year) + '</b></span>' + (name.length === 1 ? '<span class="e-mask"><b class="e-pnight" data-k="pl">' + esc(up(f.nightLong)) + '</b></span>' : '') + '</div>' +
          '<div class="e-strip">' + list.slice(0, 6).map(function (p) { return '<span data-k="fr"><img alt="" src="' + p.src + '"></span>'; }).join('') + '</div>' +
          '<dl class="e-facts" data-k="facts">' + facts + '</dl>' +
          '<div class="e-pfoot" data-k="pfoot"><span>' + esc(f.coords) + '</span><span>' + esc(f.place) + '</span></div></div>';
      }
      if (s === 'glitch') {
        return '<div class="g-fin" id="story-finale" data-ov="card"><span class="g-kick">// TRANSMISSION ENDS</span><b class="g-title" data-k="vt" data-t="SIGNAL LOST">SIGNAL LOST</b>' +
          '<div class="g-rows">' + items.map(function (l, n) { return '<span class="g-row" data-k="row"><i>0x' + two(n + 1) + '</i>' + esc(l) + '</span>'; }).join('') + '<span class="g-row g-row--foot" data-k="row"><i>EOF</i>' + esc(foot) + '</span></div>' +
          '<span class="g-again" data-k="again">&gt; REPLAY NIGHT? Y/N<i></i></span></div>';
      }
      if (s === 'film35') {
        return '<div class="f-fin" id="story-finale" data-ov="card"><span class="f-head" data-k="vt">' + esc(f.nightLong) + ', developed</span>' +
          '<div class="f-prints">' + list.slice(0, 6).map(function (p) { return '<span data-k="pop"><img alt="" src="' + p.src + '"><i>' + esc(dateNum()) + '</i></span>'; }).join('') + '</div>' +
          '<div class="f-notes">' + items.map(function (l) { return '<span data-k="row">' + esc(l) + '</span>'; }).join('') + '</div>' +
          '<span class="f-foot" data-k="row">27 EXP · ISO 400 · FLASH ON · ' + esc(foot) + '</span></div>';
      }
      if (s === 'y2k') {
        return '<div class="y-fin" id="story-finale" data-ov="card"><b class="y-big" data-k="text">' + bubble('THE END?') + '</b>' +
          '<div class="y-win" data-k="win"><div class="y-bar"><span>Memory stick · ' + esc(dateLong()) + '</span><i></i><i></i></div><div class="y-rows">' + items.map(function (l, n) { return '<span class="y-row' + (n === 0 ? ' is-sel' : '') + '" data-k="row">' + esc(l) + '</span>'; }).join('') + '</div>' +
          '<div class="y-btns"><span class="is-sel">Replay night</span><span>Save</span></div></div><span class="y-finfoot" data-k="again">' + esc(foot) + '</span></div>';
      }
      var bars = '';
      for (i = 0; i < 28; i++) { k = 0.18 + 0.82 * Math.pow(Math.sin((i + 0.5) / 28 * Math.PI), 1.6) * (0.55 + 0.45 * hash(i * 1.9 + 3)); bars += '<i style="--h:' + r2(k) + '"></i>'; }
      return '<div class="t-fin" id="story-finale" data-ov="card"><span class="t-kick">HEAT REPORT · ' + esc(up(f.night)) + '</span><b class="t-peak"><span data-k="peak">41.8</span>°C</b><span class="t-where">PEAK · ' + esc(up(f.stage)) + ' · ' + esc(f.artistTime) + '</span>' +
        '<div class="t-graph" data-k="viz">' + bars + '</div><div class="t-axis"><span>20:00</span><span>BASS, ALL NIGHT</span><span>05:00</span></div>' +
        '<div class="t-rows">' + items.map(function (l) { return '<span data-k="row">' + esc(l) + '</span>'; }).join('') + '</div><span class="t-finfoot" data-k="again">' + esc(foot) + '</span></div>';
    }

    function build(i) {
      var fin = i >= list.length, p = fin ? null : list[i], card = hasCard(), lastP = list[list.length - 1], kids, k, all, s = st.style;
      el.player.setAttribute('data-scene', String(i));
      if (fin) el.player.setAttribute('data-finale', '1'); else el.player.removeAttribute('data-finale');
      el.player.setAttribute('data-card', fin && card ? '1' : '0');
      el.player.setAttribute('data-kind', isVid(fin ? lastP : p) ? 'video' : 'photo');
      el.player.setAttribute('aria-label', 'Your night story, ' + (fin ? 'the finale' : 'moment ' + (i + 1) + ' of ' + list.length + (sceneLines(p).length ? ': ' + sceneLines(p)[0] : '')));
      el.ui.innerHTML = fin ? (card ? uiFinale() : '') : uiMoment(i, p);
      refs = {}; all = el.ui.querySelectorAll('[data-k]');
      for (k = 0; k < all.length; k++) { var key = all[k].getAttribute('data-k'); (refs[key] || (refs[key] = [])).push(all[k]); }
      refs.chars = refs.text ? refs.text[0].querySelectorAll(s === 'y2k' ? '.w' : 'i') : []; refs.shown = -1;
      refs.vizBars = refs.viz ? refs.viz[0].children : [];
      refs.scrW = refs.scr ? refs.scr[0].querySelectorAll('.w') : [];
      kids = el.bars.children;
      for (k = 0; k < kids.length; k++) { kids[k].className = k < i ? 'is-done' : k === i ? 'is-on' : ''; if (k !== i) kids[k].style.removeProperty('--p'); }
      el.film.setAttribute('data-lay', !fin && s === 'editorial' && st.captions ? LAYS[i % 3] : '');
      el.film.setAttribute('data-fx', '');
      if (!fin) showMedia(p);
      else if (!card || CARD_BG[s]) showMedia(lastP);
      else if (s !== 'vhs') showMedia(null);                                                   /* the tape rewind picks its own frames */
      var pic = (fin ? lastP : p).src;
      if (el.styles._pic !== pic) { el.styles._pic = pic; el.styles.style.setProperty('--pic', 'url("' + pic + '")'); }      /* the eight swatches follow the moment on screen */
    }

    /* ---------- one frame: everything below is a function of t ---------- */
    function tf(x, y, sc, rot) { return 'translate3d(' + r2(x) + 'px,' + r2(y) + 'px,0) scale(' + (Math.round(sc * 1000) / 1000) + ')' + (rot ? ' rotate(' + r2(rot) + 'deg)' : ''); }
    function move(m, x, y, sc, rot) { css(m, 'transform', st.look ? tf(x, y, sc, rot) : 'none'); }      /* no look = the picture is not touched, not even moved */
    function fxAttr(v) { if (el.film._fx !== v) { el.film._fx = v; el.film.setAttribute('data-fx', v); } }
    function typeOn(count) {
      var n = refs.chars.length, c = clamp(count, 0, n), k;
      if (c === refs.shown) return;
      if (c < refs.shown || refs.shown < 0) { for (k = 0; k < n; k++) refs.chars[k].style.opacity = k < c ? '1' : '0'; }
      else for (k = refs.shown; k < c; k++) refs.chars[k].style.opacity = '1';
      refs.shown = c;
    }
    function vhsGlitch(g, px, py, sc, i, ts, fr) {
      var on = g > 0.02 && st.look && !!shown && !!pics[shown];
      css(el.fx, 'visibility', on ? 'visible' : 'hidden');
      if (!on) return;
      if (el.fx._id !== shown) { el.fx._id = shown; for (var k = 0; k < 3; k++) el.fxImgs[k].src = pics[shown].src; }
      var d = g * 5.5, y = clamp(ts / 0.3, 0, 1) * 78 + 6 + hash(fr) * 4, h = 7 + hash(i + 2) * 6;
      css(el.chC, 'transform', tf(px - d, py, sc, 0)); css(el.chR, 'transform', tf(px + d, py, sc, 0));
      css(el.tear, 'clipPath', 'inset(' + r2(y) + '% 0 ' + r2(Math.max(0, 100 - y - h)) + '% 0)');
      css(el.tear, 'transform', tf(px + (hash(i * 1.7) > 0.5 ? 1 : -1) * (10 + 22 * g), py, sc, 0));
    }
    function fade(ts, fm) { if (refs.fade) { var v = fm ? out3(prog(ts, 0.08, 0.24)) : 1; css(refs.fade[0], 'opacity', String(r2(v))); css(refs.fade[0], 'transform', 'translate3d(0,' + r2((1 - v) * 10) + 'px,0)'); } }
    function scramble(ts, fm, fr) {
      var n = refs.scrW.length, k, w, tx, outS, c, pr;
      for (k = 0; k < n; k++) {
        w = refs.scrW[k]; tx = w._x || (w._x = w.getAttribute('data-t') || ''); pr = fm ? prog(ts, 0.05 + k * 0.045, 0.2) : 1;
        if (pr >= 1) outS = tx; else { outS = ''; for (c = 0; c < tx.length; c++) outS += c < pr * tx.length ? tx.charAt(c) : GLYPHS.charAt(Math.floor(hash(fr * 1.7 + c * 7.3 + k) * GLYPHS.length)); }
        txt(w, outS); css(w, 'opacity', pr > 0 ? '1' : '0');
      }
    }
    function reveal(ts, fm, a0, step) {                                                         /* a finale card: title, rows one by one, prints that pop in */
      var k, v;
      if (refs.vt) css(refs.vt[0], 'opacity', !fm || ts > 0.1 ? '1' : '0');
      if (refs.row) for (k = 0; k < refs.row.length; k++) css(refs.row[k], 'opacity', !fm || ts > a0 + k * step ? '1' : '0');
      if (refs.pop) for (k = 0; k < refs.pop.length; k++) { v = fm ? back(prog(ts, 0.22 + k * 0.09, 0.28)) : 1; css(refs.pop[k], 'transform', 'scale(' + r2(Math.max(0, v)) + ') rotate(' + POPROT[k % 6] + 'deg)'); }
      if (refs.again) css(refs.again[0], 'opacity', !fm || ts > a0 + (refs.row ? refs.row.length : 0) * step + 0.15 ? '1' : '0');
    }
    function frame() {
      if (dead || !el.root) return;
      var i = sceneAt(t), key = i + '|' + st.style;
      if (key !== builtKey) { build(i); builtKey = key; }
      var fin = i >= list.length, ts = t - sceneStart(i), dur = sceneDur(i), p = clamp(ts / dur, 0, 1), fm = full() && !(parked && !moving()), s = st.style, B = PHOTO_LEN / 4, k, n, v, kids, card = hasCard();
      var bar = el.bars.children[i]; if (bar) { v = String(Math.round(p * 1000) / 1000); if (bar._p !== v) { bar._p = v; bar.style.setProperty('--p', v); } }
      var img = mediaEl(), beat = (ts % B) / B, env0 = Math.pow(1 - beat, 2.2), fr = Math.floor(t * 18), look = st.look, fl = fm && look;
      var g = 0, flash = 0, px = 0, py = 0, sc = look ? (fm ? BASE[s] : STILL[s] || 1) : 1, rot = 0;

      if (fin && !card) {                                                                       /* no captions, no stats: the plain last frame (still graded when the look is on) */
        if (fl) sc += 0.02 * p;
        move(img, 0, 0, sc, 0); if (s === 'vhs') vhsGlitch(0, 0, 0, 1, 0, 1, fr);
      } else if (s === 'raw') {
        move(img, 0, 0, 1, 0);
        if (!fin) fade(ts, fm); else reveal(ts, fm, 0.25, 0.12);
      } else if (s === 'vhs') {
        if (!fin) {
          var gt = 0.95 + hash(i * 7.3) * 0.5, mid = hash(i * 3.7 + 1) > 0.35 ? clamp(1 - Math.abs(ts - gt) / 0.09, 0, 1) : 0;
          g = fl ? Math.max(1 - ts / 0.3, mid * 0.7, 0) : 0;
          if (fl) { px = Math.sin(t * 2.1) * 1.6 + (g > 0 ? (hash(fr) - 0.5) * 7 * g : 0); py = Math.cos(t * 1.7) * 1.3; sc = 1.07 + 0.02 * p; }
          move(img, px, py, sc, 0);
          vhsGlitch(g, px, py, sc, i, ts, fr);
          if (refs.dot) css(refs.dot[0], 'opacity', !fm || (t % 1) < 0.55 ? '1' : '0.12');
          if (refs.tc) { var mm = clock(list[i]), sec = 7 + i * 9 + Math.floor(ts), ff = fm ? Math.floor((ts % 1) * 25) : 0; txt(refs.tc[0], two(Math.floor(mm / 60)) + ':' + two(mm % 60) + ':' + two(sec % 60) + ':' + two(ff)); }
          if (refs.beat) css(refs.beat[0], 'clipPath', 'inset(0 ' + Math.round((1 - (fm ? 0.22 + 0.78 * env0 * (0.72 + 0.28 * hash(Math.floor(t / B))) : 0.6)) * 100) + '% 0 0)');
          if (refs.time) { var p1 = fm ? prog(ts, 0.03, 0.1) : 1; css(refs.time[0], 'opacity', p1 > 0 ? '1' : '0'); css(refs.time[0], 'transform', fm ? tf((g > 0 ? (hash(fr + 3) - 0.5) * 5 * g : 0), 0, 1 + (1 - out3(p1)) * 0.8, 0) : 'none'); }
          typeOn(fm ? Math.ceil(clamp((ts - 0.1) / 0.18, 0, 1) * refs.chars.length) : 9999);                  /* type-on: the whole line in 0.18 s, whatever its length */
          if (refs.sub) css(refs.sub[0], 'opacity', !fm || ts >= 0.28 ? '1' : '0');
        } else {
          /* the finale: a fast rewind through the night, then the end-of-tape card types on */
          var RW = fm ? 0.8 : 0, rw = ts < RW;
          if (rw) { n = list.length; k = clamp(n - 1 - Math.floor(ts / RW * n), 0, n - 1); showMedia(list[k], true); img = mediaEl(); g = look ? 0.9 : 0; px = (hash(fr) - 0.5) * 10; move(img, px, 0, 1.08, 0); vhsGlitch(g, px, 0, 1.08, k, (ts * 3.1) % 0.3, fr); }
          else { showMedia(null); vhsGlitch(0, 0, 0, 1, 0, 1, fr); }
          if (refs.rew) css(refs.rew[0], 'opacity', rw ? ((ts * 6) % 1 < 0.7 ? '1' : '0.25') : '0');
          if (refs.end) css(refs.end[0], 'opacity', rw ? '0' : '1');
          var te = ts - RW;
          if (refs.vt) { css(refs.vt[0], 'opacity', !fm || te > 0.08 ? '1' : '0'); }
          if (refs.row) for (k = 0; k < refs.row.length; k++) css(refs.row[k], 'opacity', !fm || te > 0.2 + k * 0.1 ? '1' : '0');
          if (refs.again) css(refs.again[0], 'opacity', !fm ? '1' : te > 0.3 + (refs.row ? refs.row.length : 0) * 0.1 ? ((te * 1.2) % 1 < 0.7 ? '1' : '0.55') : '0');
          if (rw) g = 0.9;
        }
      } else if (s === 'receipt') {
        if (!fin) {
          var cut = fm ? 1 - out3(prog(ts, 0, 0.22)) : 0, dir = hash(i * 5.1) > 0.5 ? 1 : -1;
          if (fl) { sc = 1.06 + 0.07 * p * (PHOTO_LEN / dur) + env0 * 0.03 + cut * 0.3; px = dir * (p - 0.5) * 9; py = (hash(i * 2.3) - 0.5) * 6 * p; rot = cut * dir * 2.2; flash = Math.max(0, 1 - ts / 0.13) * 0.4; }
          move(img, px, py, sc, rot);
          if (refs.strip) { var ps = fm ? prog(ts, 0.03, 0.17) : 1; css(refs.strip[0], 'transform', 'translate3d(' + r2((1 - back(ps)) * -110) + '%,0,0) rotate(' + r2(-2.4 + env0 * (fm ? 0.5 : 0)) + 'deg)'); css(refs.strip[0], 'opacity', ps > 0 ? '1' : '0'); }
          for (k = 0; k < refs.chars.length; k++) { var pw = fm ? prog(ts, 0.12 + (refs.chars.length > 1 ? k * 0.1 / (refs.chars.length - 1) : 0), 0.08) : 1; css(refs.chars[k], 'opacity', pw > 0 ? '1' : '0'); css(refs.chars[k], 'transform', pw < 1 ? 'scale(' + r2(1 + (1 - out3(pw)) * 0.9) + ')' : 'none'); }
          for (k = 0; k < refs.vizBars.length; k++) { v = fm ? 0.1 + 0.9 * (0.25 + 0.75 * env0) * (0.3 + 0.7 * Math.abs(Math.sin(k * 1.73 + Math.floor(t / B) * 2.31))) * (0.8 + 0.2 * Math.sin(t * 11 + k)) : 0.18 + 0.5 * Math.abs(Math.sin(k * 1.73 + i)); css(refs.vizBars[k], 'transform', 'scaleY(' + r2(v) + ')'); }
        } else {
          /* the finale: the receipt feeds out of the slot in line steps, tears off, and holds for the screenshot */
          move(img, 0, 0, 1.12 + (fm ? 0.04 * p : 0), 0);
          var steps = 14, P0 = 0.15, P1 = 1.95, feed = fm ? prog(ts, P0, P1 - P0) : 1, stp = Math.floor(feed * steps), within = feed * steps - stp, rev = feed >= 1 ? 1 : (stp + out3(clamp(within / 0.55, 0, 1))) / steps;
          var lift = fm ? out3(prog(ts, P1 + 0.1, 0.36)) : 1, jit = fm && feed < 1 && within < 0.5 ? (hash(fr) - 0.5) * 0.5 : 0;
          if (refs.paper) { css(refs.paper[0], 'transform', 'translate3d(' + r2(jit) + 'px,calc(' + r2((1 - rev) * 100) + '% - var(--u) * ' + r2(lift * 8) + '),0) rotate(' + r2(-1.5 * lift) + 'deg)'); css(refs.paper[0], 'opacity', fm && ts < P0 * 0.5 ? '0' : '1'); }
          if (refs.led) css(refs.led[0], 'opacity', fm && feed < 1 ? ((ts * 5) % 1 < 0.5 ? '1' : '0.25') : '0.25');
          flash = fl ? Math.max(0, 1 - Math.abs(ts - (P1 + 0.1)) / 0.1) * 0.14 : 0;
        }
      } else if (s === 'editorial') {
        if (!fin) {
          var lay = st.captions ? i % 3 : 0;
          if (fl) { sc = (lay === 2 ? 1.22 : 1.03) + 0.05 * p; px = (lay === 1 ? -1 : 1) * (p - 0.5) * 6; flash = Math.pow(Math.max(0, 1 - ts / 0.26), 2); } else if (look) sc = lay === 2 ? 1.2 : 1;
          move(img, px, 0, sc, 0);
          if (refs.word) { v = fm ? out3(prog(ts, 0.04, 0.24)) : 1; css(refs.word[0], 'transform', 'translate3d(0,' + r2((1 - v) * 108) + '%,0)'); }
          if (refs.kick) { v = fm ? prog(ts, 0.03, 0.12) : 1; css(refs.kick[0], 'opacity', String(r2(v))); }
          if (refs.quote) { v = fm ? out3(prog(ts, 0.1, 0.2)) : 1; css(refs.quote[0], 'opacity', String(r2(v))); css(refs.quote[0], 'transform', 'translate3d(0,' + r2((1 - v) * 10) + 'px,0)'); }
          if (refs.pola) { v = fm ? out3(prog(ts, 0.02, 0.26)) : 1; css(refs.pola[0], 'opacity', v > 0 ? '1' : '0'); css(refs.pola[0], 'transform', 'translate3d(0,' + r2((1 - v) * -26) + 'px,0) rotate(' + r2(-5 - (1 - v) * 10 + (fm ? Math.sin(t * 1.3) * 0.5 : 0)) + 'deg) scale(' + r2(1 + (1 - v) * 0.28) + ')'); }
          if (refs.inset) { v = fm ? out3(prog(ts, 0.06, 0.24)) : 1; css(refs.inset[0], 'transform', 'translate3d(' + r2((1 - v) * 120) + '%,0,0) rotate(3deg)'); }
          if (refs.block) { v = fm ? out3(prog(ts, 0, 0.2)) : 1; css(refs.block[0], 'transform', 'translate3d(0,' + r2((1 - v) * 101) + '%,0)'); }
        } else {
          flash = fl ? Math.pow(Math.max(0, 1 - ts / 0.3), 2) : 0;
          if (refs.pl) for (k = 0; k < refs.pl.length; k++) { v = fm ? out3(prog(ts, 0.08 + k * 0.1, 0.36)) : 1; css(refs.pl[k], 'transform', 'translate3d(0,' + r2((1 - v) * 108) + '%,0)'); }
          if (refs.fr) for (k = 0; k < refs.fr.length; k++) { v = fm ? back(prog(ts, 0.55 + k * 0.08, 0.26)) : 1; css(refs.fr[k], 'transform', 'scale(' + r2(Math.max(0, v)) + ') rotate(' + (k % 2 ? 2 : -2) + 'deg)'); }
          if (refs.facts) { v = fm ? out3(prog(ts, 1.1, 0.32)) : 1; css(refs.facts[0], 'opacity', String(r2(v))); css(refs.facts[0], 'transform', 'translate3d(0,' + r2((1 - v) * 8) + 'px,0)'); }
          if (refs.pfoot) css(refs.pfoot[0], 'opacity', String(r2(fm ? prog(ts, 1.4, 0.26) : 1)));
        }
      } else if (s === 'glitch') {
        var g2 = 0.9 + hash(i * 4.1) * 0.7;
        g = fm ? Math.max(1 - ts / 0.26, hash(i * 9.7 + 2) > 0.3 ? clamp(1 - Math.abs(ts - g2) / 0.08, 0, 1) : 0, clamp(1 - Math.abs(ts - 3.1) / 0.09, 0, 1), 0) : 0;
        if (fl) { sc = 1.06 + 0.03 * p; px = g > 0 ? (hash(fr) - 0.5) * 9 * g : 0; }
        move(img, px, 0, sc, 0);
        fxAttr(fl && g > 0.12 ? 'tear' + (1 + fr % 3) : '');
        if (refs.blocks) { kids = refs.blocks[0].children; for (k = 0; k < kids.length; k++) { n = Math.floor(t * 9) + k * 13; v = fm && hash(n * 1.31) > 0.66 - g * 0.5; css(kids[k], 'opacity', v ? '1' : '0'); if (v) css(kids[k], 'transform', 'translate3d(calc(var(--u) * ' + Math.round(hash(n * 2.7) * 78) + '),calc(var(--u) * ' + Math.round(14 + hash(n * 3.9) * 140) + '),0)'); } }
        if (refs.sig) { kids = refs.sig[0].children; n = fm ? 3 + Math.floor(hash(Math.floor(t * 3)) * 2.99) - (g > 0.4 ? 2 : 0) : 4; for (k = 0; k < kids.length; k++) css(kids[k], 'opacity', k < n ? '1' : '0.22'); }
        if (refs.hex) txt(refs.hex[0], '0x' + ('0000' + Math.floor(hash(Math.floor(t * (fm ? 6 : 0)) + i) * 65535).toString(16).toUpperCase()).slice(-4));
        if (!fin) {
          if (refs.tc) { var gm = clock(list[i]); txt(refs.tc[0], 'T+' + two(Math.floor(gm / 60)) + ':' + two(gm % 60) + ':' + two((11 + i * 7 + Math.floor(ts)) % 60)); }
          if (refs.kick) css(refs.kick[0], 'opacity', !fm || ts > 0.04 ? '1' : '0');
          scramble(ts, fm, fr);
        } else {
          reveal(ts, fm, 0.35, 0.12);
          if (refs.vt) css(refs.vt[0], 'transform', fm && (hash(fr) > 0.82 || ts < 0.3) ? 'translate3d(' + r2((hash(fr + 1) - 0.5) * 8) + 'px,0,0) skewX(' + r2((hash(fr + 2) - 0.5) * 16) + 'deg)' : 'none');
        }
      } else if (s === 'film35') {
        if (!fin) {
          if (fl) { sc = 1.04 + 0.025 * p; px = Math.sin(t * 1.3 + i) * 1.2; py = Math.cos(t * 1.1) * 1; rot = Math.sin(t * 0.9 + i * 2) * 0.35; flash = Math.pow(Math.max(0, 1 - ts / 0.32), 1.6) * 0.9; }
          move(img, px, py, sc, rot);
          if (refs.write) { v = fm ? out3(prog(ts, 0.14, 0.42)) : 1; css(refs.write[0], 'clipPath', 'inset(-20% ' + r2((1 - v) * 100) + '% -20% -5%)'); }
          if (refs.lamp) css(refs.lamp[0], 'opacity', !fm || ts > 0.55 ? '1' : '0.2');
        } else { flash = fl ? Math.pow(Math.max(0, 1 - ts / 0.32), 1.6) * 0.9 : 0; reveal(ts, fm, 0.95, 0.13); }
      } else if (s === 'y2k') {
        if (fl) { sc = 1.05 + 0.07 * out3(p); px = Math.sin(t * 2.3) * 0.8; py = Math.cos(t * 1.9) * 0.8; flash = Math.max(0, 1 - ts / 0.1) * 0.25; }
        move(img, px, py, sc, 0);
        for (k = 0; k < refs.chars.length; k++) { var pb = fm ? prog(ts, 0.08 + k * 0.07, 0.22) : 1; css(refs.chars[k], 'opacity', pb > 0 ? '1' : '0'); css(refs.chars[k], 'transform', pb < 1 ? 'scale(' + r2(Math.max(0.01, back(pb))) + ') rotate(' + r2((k % 2 ? 1 : -1) * 8 * (1 - pb)) + 'deg)' : 'none'); }
        if (!fin) {
          if (refs.dot) css(refs.dot[0], 'opacity', !fm || (t % 1) < 0.55 ? '1' : '0.15');
          if (refs.tc) { var ym = clock(list[i]) * 60 + 7 + i * 9 + Math.floor(ts); txt(refs.tc[0], Math.floor(ym / 3600) + ':' + two(Math.floor(ym / 60) % 60) + ':' + two(ym % 60)); }
          if (refs.zoom) css(refs.zoom[0], 'transform', 'translate3d(' + r2((fm ? out3(p) : 0.4) * 520) + '%,0,0)');
          if (refs.menu) { n = fm ? Math.floor(ts / 0.55) % 4 : 0; if (refs.menu[0]._sel !== n) { refs.menu[0]._sel = n; kids = refs.menu[0].children; for (k = 1; k < kids.length; k++) kids[k].className = k - 1 === n ? 'is-sel' : ''; } }
        } else {
          if (refs.win) { v = fm ? back(prog(ts, 0.3, 0.3)) : 1; css(refs.win[0], 'transform', 'scale(' + r2(Math.max(0.01, v)) + ')'); css(refs.win[0], 'opacity', v > 0.02 ? '1' : '0'); }
          reveal(ts, fm, 0.6, 0.12);
          if (refs.row && fm) { n = Math.floor(Math.max(0, ts - 1.4) / 0.4) % refs.row.length; for (k = 0; k < refs.row.length; k++) { v = k === n ? 'y-row is-sel' : 'y-row'; if (refs.row[k]._c !== v) { refs.row[k]._c = v; refs.row[k].className = v; } } }
        }
      } else {                                                                                  /* thermal */
        if (fl) { sc = 1.03 + 0.02 * p; flash = Math.max(0, 1 - ts / 0.1); }
        move(img, 0, 0, sc, 0);
        var lvl = fm ? 0.3 + 0.7 * env0 * (0.7 + 0.3 * hash(Math.floor(t / B))) : 0.62;
        if (!fin) {
          if (refs.spot) css(refs.spot[0], 'transform', fm ? 'translate3d(' + r2(Math.sin(t * 0.9 + i) * 16) + 'px,' + r2(Math.cos(t * 0.7 + i * 2) * 20) + 'px,0)' : 'none');
          if (refs.spotv) txt(refs.spotv[0], (tempAt(i) + (fm ? Math.sin(Math.floor(t * 4) * 1.7) * 0.4 : 0)).toFixed(1) + '°C');
          if (refs.mark) css(refs.mark[0], 'top', r2(clamp(100 - (tempAt(i) - 19.2) / 22.6 * 100 + (fm ? Math.sin(t * 3) * 2 : 0), 2, 98)) + '%');
          for (k = 0; k < refs.vizBars.length; k++) css(refs.vizBars[k], 'opacity', k < Math.round(lvl * refs.vizBars.length) ? '1' : '0.2');
          if (refs.db) txt(refs.db[0], (94 + Math.round((fm ? Math.floor(lvl * 8) / 8 : 0.62) * 24)) + ' dB');
          if (refs.tc) txt(refs.tc[0], mTime(list[i]) + ':' + two((7 + i * 9 + Math.floor(ts)) % 60));
          fade(ts, fm);
        } else {
          if (refs.peak) txt(refs.peak[0], (19.2 + 22.6 * (fm ? out3(prog(ts, 0.15, 0.9)) : 1)).toFixed(1));
          for (k = 0; k < refs.vizBars.length; k++) css(refs.vizBars[k], 'transform', 'scaleY(' + r2(fm ? out3(prog(ts, 0.2 + k * 0.03, 0.4)) : 1) + ')');
          reveal(ts, fm, 1.1, 0.12);
        }
      }
      /* the grain layer's moving parts (the nodes are hidden by the layer switch; nothing is written for a look that does not use them) */
      if (st.grain && fm) {
        if (s === 'vhs') { css(el.noise, 'transform', 'translate3d(' + Math.round(hash(fr) * 96) + 'px,' + Math.round(hash(fr + 0.5) * 96) + 'px,0)'); css(el.noise, 'opacity', String(r2((fin && card && ts < 0.8 ? 0.6 : 0.3) + g * 0.35)));
          css(el.scan, 'transform', 'translate3d(0,' + r2((t * 9) % 3) + 'px,0)'); css(el.band, 'transform', 'translate3d(' + Math.round((hash(fr + 9) - 0.5) * 18) + 'px,0,0) skewX(' + Math.round((hash(fr + 2) - 0.5) * 30) + 'deg)'); }
        else if (s === 'film35' || s === 'thermal' || s === 'raw' || s === 'editorial') { n = Math.floor(t * 12); css(el.noise, 'transform', 'translate3d(' + Math.round(hash(n) * 96) + 'px,' + Math.round(hash(n + 0.5) * 96) + 'px,0)'); }
        else if (s === 'y2k') css(el.scan, 'transform', 'translate3d(0,' + (Math.floor(t * 30) % 2 ? 2 : 0) + 'px,0)');
        else if (s === 'glitch') css(el.scan, 'transform', 'translate3d(0,' + r2((t * 14) % 4) + 'px,0)');
      }
      css(el.flash, 'opacity', String(r2(look && moving() ? flash : 0)));                       /* V-01 · a cut flash belongs to a cut that is playing: never on a paused, held or stopped film */
      parkVideo(ts, dur);
    }

    /* ---------- the loop ---------- */
    function firePlayed(how) {                                                                  /* once: the finale reached by playing or by the user's own tap, never by seek / setTime / setState */
      if (played) return; played = true;
      if (typeof o.onEvent === 'function') { try { o.onEvent('played', { style: st.style, moments: list.length, by: how }); } catch (e) { /* the app's business */ } }
    }
    function tick(now) {
      raf = 0;
      if (dead || !running || !playing) return;
      var dt = Math.min(0.1, Math.max(0, (now - last) / 1000)) * speed(); last = now;
      if (hold) {                                                                               /* a finger on the film freezes it (no timer: the same loop watches the press) */
        if (!hold.held && now - hold.t0 >= HOLD_MS) { hold.held = true; el.root.setAttribute('data-held', '1'); syncVideo(); frame(); }
        raf = W.requestAnimationFrame(tick); return;
      }
      var before = sceneAt(t);
      t += dt; parked = false;
      if (t >= duration()) t = t - duration() < PHOTO_LEN ? t - duration() : 0;
      if (before === list.length - 1 && sceneAt(t) === list.length) firePlayed('play');
      frame();
      raf = W.requestAnimationFrame(tick);
    }
    function loop() { if (raf) { W.cancelAnimationFrame(raf); raf = 0; } if (running && playing && !dead) { last = W.performance.now(); raf = W.requestAnimationFrame(tick); } syncVideo(); }
    function refresh() { syncControls(); frame(); loop(); }
    function goScene(i) { t = sceneStart(clamp(Math.round(Number(i) || 0), 0, list.length)); parked = !moving(); builtKey = null; frame(); loop(); }

    /* ---------- the user ---------- */
    function nope(b) {
      b.classList.remove('is-no'); el.hint.textContent = 'Keep at least ' + MIN + ' moments'; el.root.classList.add('is-hint');
      W.requestAnimationFrame(function () { if (!dead) b.classList.add('is-no'); });
      timers.push(W.setTimeout(function () { if (dead) return; b.classList.remove('is-no'); el.root.classList.remove('is-hint'); el.hint.textContent = ''; }, 1400 / speed()));
    }
    function shuffle() {
      var ids, tries = 0, same, vids = photos.filter(isVid).map(function (p) { return p.id; });
      function one(a) { return a[Math.floor(Math.random() * a.length)]; }
      do {
        ids = [one(['artist', 'backstage']), one(['squad', 'crowd']), one(['food', 'chaos'])].filter(function (id) { return !!photo(id); });
        if (vids.length) ids.push(one(vids));                                                   /* a mix always has a clip in it */
        var rest = photos.map(function (p) { return p.id; }).filter(function (id) { return ids.indexOf(id) < 0; });
        while (ids.length < PICK && rest.length) ids.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
        same = ids.length === st.shots.length && ids.every(function (id) { return st.shots.indexOf(id) >= 0; });
      } while (same && ++tries < 12);
      st.shots = photos.map(function (p) { return p.id; }).filter(function (id) { return ids.indexOf(id) >= 0; });
    }
    function onClick(e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-story]') : null;
      if (!b || dead || !host.contains(b)) return;
      var k = b.getAttribute('data-story'), i = sceneAt(t), id, at;
      if ((k === 'prev' || k === 'next') && swallow) { swallow = false; return; }                 /* the click that ends a hold is not a tap */
      swallow = false;
      if (k === 'prev') api.prev(); else if (k === 'next') userNext(); else if (k === 'toggle') api.toggle();
      else if (k === 'credits') { var open = el.credits.hasAttribute('hidden'); if (open) el.credits.removeAttribute('hidden'); else el.credits.setAttribute('hidden', ''); el.creditsBtn.setAttribute('aria-expanded', String(open)); }
      else if (k === 'style') { id = b.getAttribute('data-style-id'); if (SK.indexOf(id) < 0) return; chooseStyle(id); retime(); settle(i); changed(); refresh(); }      /* the moment you are on, in the new look */
      else if (k === 'layer') { id = b.getAttribute('data-layer'); if (LK.indexOf(id) < 0) return; setLayer(id, !st[id]); retime(); settle(i); changed(); refresh(); }
      else if (k === 'shot') {
        id = b.getAttribute('data-shot'); at = st.shots.indexOf(id);
        if (at >= 0) { if (st.shots.length <= MIN) { nope(b); return; } st.shots.splice(at, 1); relist(); t = 0; }
        else { st.shots.push(id); relist(); t = sceneStart(Math.max(0, list.indexOf(photo(id)))); }
        parked = !moving(); changed(); refresh();
      }
      else if (k === 'shuffle') { shuffle(); relist(); t = 0; parked = !moving(); changed(); refresh(); }
    }
    function settle(i) { t = sceneStart(i) + (playing ? 0 : Math.min(1.1, sceneDur(i) * 0.6)); }
    function userNext() { var i = sceneAt(t), to = i >= list.length ? 0 : i + 1; goScene(to); if (to === list.length) firePlayed('tap'); }
    function onDown(e) {
      if (dead || !running || !playing || (e.button != null && e.button > 0)) return;
      var z = e.target && e.target.closest ? e.target.closest('.story__zone') : null; if (!z) return;
      hold = { id: e.pointerId, t0: W.performance.now(), held: false }; swallow = false;
      try { z.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer cannot be captured */ }
    }
    function onUp(e) {
      if (!hold || (e.pointerId != null && e.pointerId !== hold.id)) return;
      var h = hold; hold = null;
      if (el.root) el.root.removeAttribute('data-held');
      if (h.held) { swallow = e.type === 'pointerup'; last = W.performance.now(); syncVideo(); }
    }
    function onKey(e) {
      if (dead || !el.player || !el.player.contains(e.target)) return;
      if (e.key === 'ArrowRight') { userNext(); e.preventDefault(); } else if (e.key === 'ArrowLeft') { api.prev(); e.preventDefault(); }
    }
    function overlays() {                                                                       /* overlay nodes that are really on screen (rendered, visible, not fully transparent) */
      var all = el.film ? el.film.querySelectorAll('[data-ov]') : [], n = 0, k, cs;
      for (k = 0; k < all.length; k++) { if (!all[k].getClientRects().length) continue; cs = W.getComputedStyle(all[k]); if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue; n++; }
      return n;
    }

    var api = {
      setFestival: function (v) { env.festival = v === 'nb' ? 'nb' : 'bp'; refresh(); return api; },
      setTheme: function (v) { env.theme = v === 'light' ? 'light' : 'dark'; refresh(); return api; },
      setMotion: function (v) { env.motion = v === 'reduced' ? 'reduced' : 'full'; refresh(); return api; },
      setAge: function (v) { env.age = v === 'minor' ? 'minor' : 'adult'; refresh(); return api; },
      setFacts: function (f) { var i = sceneAt(t), cur = list[i] || null, off = t - sceneStart(i); env.facts = f || null; relist(); if (cur && list[i] !== cur) t = sceneStart(list.indexOf(cur)) + off; refresh(); return api; },      /* a new hour may move the artist moment: stay on the moment on screen */
      setState: function (p) { apply(p); relist(); t = 0; parked = !moving(); refresh(); return api; },
      start: function () { if (dead) return api; running = true; builtKey = null; refresh(); return api; },
      stop: function () {
        running = false; hold = null; swallow = false; css(el.flash, 'opacity', '0'); if (el.root) el.root.removeAttribute('data-held'); if (raf) { W.cancelAnimationFrame(raf); raf = 0; } while (timers.length) W.clearTimeout(timers.pop());
        if (shown && !shownStill) { var id = shown; shown = null; releaseVideo(); if (pics[id]) { pics[id].classList.add('is-on'); shown = id; shownStill = true; } } else releaseVideo();      /* the clip is paused and released; its poster frame stays */
        return api;
      },
      destroy: function () { if (dead) return; api.stop(); dead = true; host.removeEventListener('click', onClick); host.removeEventListener('keydown', onKey); HOLD_EV.forEach(function (n) { host.removeEventListener(n, n === 'pointerdown' ? onDown : onUp); }); host.innerHTML = ''; el = {}; refs = {}; pics = {}; vid = null; },
      play: function () { if (!playing) { playing = true; refresh(); } return api; },
      pause: function () { if (playing) { playing = false; refresh(); } return api; },
      toggle: function () { playing = !playing; refresh(); return api; },
      next: function () { var i = sceneAt(t); goScene(i >= list.length ? 0 : i + 1); return api; },
      prev: function () { var i = sceneAt(t); goScene(t - sceneStart(i) > 0.7 || i === 0 ? i : i - 1); return api; },
      seek: function (i) { goScene(i); return api; },
      setTime: function (s) { t = clamp(Number(s) || 0, 0, duration() - 0.001); parked = false; frame(); loop(); return api; },      /* an exact frame (the cut flash still needs a playing film) */
      state: function () {
        var c = copy(), i = sceneAt(t), fin = i >= list.length, n = 0, id, card = hasCard(), on = !shownStill && vid && vidId && vid.parentNode ? vid : null;
        for (id in pics) if (pics[id].complete && pics[id].naturalWidth > 0) n++;
        c.layers = { look: st.look, grain: st.grain, captions: st.captions, stats: st.stats, stamp: st.stamp, logo: st.logo };
        c.raw = !anyLayer(); c.overlays = overlays();
        c.video = on ? { id: vidId, readyState: on.readyState, currentTime: on.currentTime, paused: on.paused } : null;
        c.videos = list.filter(isVid).length; c.moments = photos.length;
        c.playing = playing; c.running = running; c.scene = i; c.scenes = nScenes(); c.time = Math.round(t * 1000) / 1000; c.duration = Math.round(duration() * 1000) / 1000; c.finale = fin; c.loaded = n;
        c.lines = fin ? (card ? receipt() : []) : sceneLines(list[i]); c.receipt = card ? receipt() : []; c.age = env.age; c.motion = env.motion; c.festival = env.festival; c.theme = env.theme;
        c.order = list.map(function (p) { return p.id; }); c.starts = starts.map(function (v) { return Math.round(v * 1000) / 1000; }); c.kind = fin ? 'finale' : isVid(list[i]) ? 'video' : 'photo';
        c.looping = !!raf; c.held = !!(hold && hold.held); c.played = played; c.stamp_text = venueStamp();
        return c;
      }
    };
    mount();
    host.addEventListener('click', onClick); host.addEventListener('keydown', onKey);
    HOLD_EV.forEach(function (n) { host.addEventListener(n, n === 'pointerdown' ? onDown : onUp); });
    syncControls(); frame();
    return api;
  }
  W.V9_STORY = { version: '10.0', styles: STYLES, layers: LAYERS, create: create };
})();
