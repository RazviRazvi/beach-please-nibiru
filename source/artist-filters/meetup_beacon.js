/* assets/v11_meetup_beacon.js — BANDA V11 · the meetup beacon. A meeting point agreed in a chat (you sent it, or tapped "I'm in") becomes:
   1 a pin on the map (src/app/FestivalMap.tsx reads V11_BEACON.list()), and 2 a light: the whole screen in the meetup's own colour, held up over the crowd,
   so the people meeting look for the same colour.
   NO TWO MEETUPS AT THE SAME TIME SHARE A LIGHT. The seven clear colours go first, then pairs of colours that swap. A light is taken from the moment the
   meeting point is sent until the people have met. On this phone that is always true; between phones the festival's computer (port 5180, /live/beacons)
   hands the lights out, and the phone's own choice stands when it can't be reached.
   The light blinks in step on every phone, because it follows the clock: once every 1.4 s, well under three flashes a second. Motion reduced = a steady light. */
(function () {
  'use strict';
  var W = window, doc = document, D = W.V6_DATA, L = W.V6_LOGIC, V = W.V6_VIEWS;
  if (!D || !V || !V.h || !V.pages.thread) return;
  var h = V.h, esc = h.esc, icon = h.icon, BEAT = 1400;
  var BASE = 'http://' + (W.location.hostname || 'localhost') + ':5180/live/beacons';
  var HUE = { cyan: ['Cyan', '#00E5FF'], yellow: ['Yellow', '#FFE600'], pink: ['Pink', '#FF2E9F'], orange: ['Orange', '#FF6A00'], green: ['Green', '#00E64D'], blue: ['Blue', '#0F3DFF'], violet: ['Violet', '#A033FF'] };      /* no white: every ordinary screen and torch is white */
  var ONE = Object.keys(HUE), CLOSE = ['yellow+orange', 'cyan+green', 'cyan+blue', 'pink+orange', 'pink+violet', 'blue+violet'], TWO = [];
  ONE.forEach(function (a, i) { ONE.slice(i + 1).forEach(function (b) { if (CLOSE.indexOf(a + '+' + b) < 0) TWO.push(a + '+' + b); }); });
  function light(id) { var k = String(id).split('+'); return { id: id, name: k.map(function (x, i) { return i ? HUE[x][0].toLowerCase() : HUE[x][0]; }).join(' and '), colors: k.map(function (x) { return HUE[x][1]; }) }; }
  function ink(hex) { var n = parseInt(hex.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255)) > 120 ? '#050505' : '#FFFFFF'; }
  function open(m) { return m.type === 'meetup' && !m.over; }
  function agreed(m) { return open(m) && (m.mine || m.joined); }
  function word(s, S) { return L.isMinor(S) ? String(s).replace(/Beer Garden/g, 'Garden Hall') : String(s); }
  function each(S, fn) { (S.chats || []).forEach(function (c) { c.messages.forEach(function (m, i) { if (m.type === 'meetup') fn(m, c, i); }); }); }
  function find(S, id) { var r = null; each(S, function (m, c, i) { if (m.mid === id) r = { m: m, chat: c, i: i }; }); return r; }

  /* ---------- which light ---------- */
  function shuffled(id, list) { var n = 0, k; for (k = 0; k < id.length; k++) n = (n * 31 + id.charCodeAt(k)) >>> 0; n = n % list.length; return list.slice(n).concat(list.slice(0, n)); }
  function free(S, m) { var used = {}; each(S, function (x) { if (x !== m && open(x) && x.light) used[x.light] = 1; }); return shuffled(m.mid, ONE).concat(shuffled(m.mid, TWO)).filter(function (x) { return !used[x]; }); }
  var held = {}, ctx = null;
  function post(path, body) {
    if (!W.fetch) return Promise.reject();
    return fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function claim(S, m) {
    held[m.mid] = 1;
    post('', { key: m.mid, festival: S.festival, place: m.marker || m.place, choices: free(S, m) }).then(function (r) {
      if (!open(m) || !r.light || r.light === m.light || free(S, m).indexOf(r.light) < 0) return;
      m.light = r.light; changed(); paintLight(); if (ctx) ctx.render();
    }, function () { /* no festival computer in reach: the phone's own choice stands */ });
  }
  /* every open meeting point has a light before it is first drawn */
  function ensure(S) {
    each(S, function (m) {
      if (!open(m) || m.light) return;
      m.mid = 'mu' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      m.light = free(S, m)[0] || ONE[0];
      claim(S, m);
    });
  }
  function drop(id) { if (!held[id]) return; delete held[id]; post('/' + id + '/end').catch(function () {}); }

  /* ---------- for the map ---------- */
  var subs = [], last = '';
  function list() {
    var S = W.BANDA && W.BANDA.state, out = []; if (!S || S.mode !== 'in') return out;
    ensure(S);
    each(S, function (m, c) {
      if (!agreed(m)) return;
      var o = V.parts.chatOther(c, S), x = light(m.light), t = /\d\d:\d\d/.exec(m.line || '');
      out.push({ id: m.mid, chat: c.id, who: o.name, place: word(m.place, S), marker: m.marker, time: t ? t[0] : '', line: word(m.line || '', S), light: x.name, colors: x.colors, ink: ink(x.colors[0]) });
    });
    return out;
  }
  function changed() { var now = JSON.stringify(list()); if (now === last) return; last = now; subs.slice().forEach(function (f) { try { f(); } catch (e) { /* the map is being rebuilt */ } }); }

  /* ---------- the chat ---------- */
  function swatch(x) { return '<i class="mlight' + (x.colors[1] ? ' mlight--two' : '') + '" style="--l1:' + x.colors[0] + ';--l2:' + (x.colors[1] || x.colors[0]) + '" aria-hidden="true"></i>'; }
  function card(chat, m, i, S) {
    if (m.over) return '<p class="meetup__state">' + esc(m.met ? 'You found each other' : 'This meetup has ended') + '</p>';
    if (!agreed(m) || !m.light) return '';
    var x = light(m.light);
    return '<div class="meetlight">' + swatch(x) + '<span><b>' + esc(x.name) + ' light</b>Only your meetup has it right now</span></div>' +
      '<div class="meetacts">' + h.btn({ label: 'On the map', act: 'map-focus', value: m.marker, kind: 'meetup:' + m.mid, variant: 'secondary', icon: 'map' }) +
      h.btn({ label: 'Light the beacon', act: 'beacon-open', id: m.mid, variant: 'primary' }) + '</div>';
  }
  var baseThread = V.pages.thread;
  V.pages.thread = function (S) { ensure(S); return baseThread(S); };

  /* ---------- the light ---------- */
  var live = null, lock = null, hideT = 0;
  function awake(on) {
    if (on) { if (W.navigator.wakeLock && !lock) W.navigator.wakeLock.request('screen').then(function (l) { if (live) lock = l; else l.release(); }, function () {}); }
    else if (lock) { lock.release().catch(function () {}); lock = null; }
  }
  doc.addEventListener('visibilitychange', function () { if (live && !doc.hidden) { lock = null; awake(true); sync(); } });
  function sync() { if (live) live.el.style.setProperty('--at', '-' + (Date.now() % (BEAT * 4)) + 'ms'); }
  function controls() { if (!live) return; live.el.classList.remove('is-bare'); clearTimeout(hideT); hideT = setTimeout(function () { if (live && !live.el.contains(doc.activeElement && doc.activeElement.matches(':focus-visible') ? doc.activeElement : null)) live.el.classList.add('is-bare'); }, 6000); }
  function paintLight() {
    if (!live) return;
    var f = find(ctx.S, live.id); if (!f || !agreed(f.m)) return close();
    var S = ctx.S, x = light(f.m.light), o = V.parts.chatOther(f.chat, S), el = live.el;
    el.className = 'beacon' + (x.colors[1] ? ' beacon--two' : '') + (ctx.motion() === 'reduced' ? ' is-still' : '');
    el.style.setProperty('--l1', x.colors[0]); el.style.setProperty('--l2', x.colors[1] || x.colors[0]); el.style.setProperty('--ink', x.colors[1] ? '#FFFFFF' : ink(x.colors[0])); sync();
    el.setAttribute('aria-label', x.name + ' beacon');
    el.innerHTML = '<span class="beacon__light" aria-hidden="true"></span><div class="beacon__ui">' +
      '<div class="beacon__top"><p class="beacon__who">' + esc('Meeting ' + o.name) + '</p><button type="button" class="beacon__x" data-beacon="close" aria-label="Turn the light off">' + icon('x') + '</button></div>' +
      '<div class="beacon__mid"><h2 class="beacon__name">' + esc(x.name) + '</h2><p class="beacon__how">Hold your phone up, screen facing out. Look for the same ' + (x.colors[1] ? 'two colors' : 'color') + '.</p></div>' +
      '<div class="beacon__foot"><p class="beacon__where">' + icon('pin') + '<span>' + esc(word(f.m.place, S) + ' · ' + word(f.m.line || '', S)) + '</span></p><p class="beacon__tip">Turn your brightness all the way up. Tap the screen to bring this back.</p>' +
      '<button type="button" class="beacon__met" data-beacon="met">We found each other</button></div></div>';
  }
  function show(id) {
    var host = doc.getElementById('phone-screen'); if (!host) return;
    close();
    var el = doc.createElement('div'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.id = 'beacon'; host.appendChild(el);
    live = { id: id, el: el, from: doc.activeElement }; paintLight(); if (!live) return;
    awake(true); controls();
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('[data-beacon]'), bare = el.classList.contains('is-bare'); controls();
      if (!b || bare) return;
      if (b.getAttribute('data-beacon') === 'met') end(id, true); else close();
    });
    el.querySelector('.beacon__x').focus({ preventScroll: true });
  }
  function close() { if (!live) return; var l = live; live = null; clearTimeout(hideT); awake(false); l.el.remove(); if (l.from && l.from.isConnected && l.from.focus) l.from.focus({ preventScroll: true }); }
  function end(id, met) {
    var f = find(ctx.S, id); if (!f) return close();
    f.m.over = true; f.m.met = !!met; close(); drop(id); changed();
    ctx.toast(met ? 'You found each other. The light is free again' : 'Meetup ended. The light is free again', false, 'check'); ctx.render();
  }
  doc.addEventListener('keydown', function (e) { if (live && e.key === 'Escape') { e.stopPropagation(); close(); } }, true);

  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
    id: 'beacon',
    attach: function (c) { ctx = c; },
    actions: {
      'beacon-open': function (p, c) { var f = find(c.S, p.id); if (!f || !agreed(f.m)) return; return function () { show(p.id); }; },
      'meetup-end': function (p) { return function () { end(p.id, false); }; }
    },
    afterPaint: function (c) {
      ctx = c; var S = c.S, now = {};
      if (S.mode === 'in') ensure(S);
      each(S, function (m) { if (open(m) && m.mid) now[m.mid] = 1; });
      Object.keys(held).forEach(function (id) { if (!now[id]) drop(id); });          /* signed out, or the demo was reset */
      if (live && (!now[live.id] || S.mode !== 'in')) close();
      changed();
    }
  });
  W.V11_BEACON = { list: list, card: card, light: light, count: ONE.length + TWO.length, on: function (f) { subs.push(f); return function () { subs = subs.filter(function (x) { return x !== f; }); }; } };
})();
