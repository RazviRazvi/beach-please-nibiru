/* assets/v10_fx.js — BANDA V10 · confetti (contract V10 section 3.5). window.V10_FX = { version, confetti(o), stop(), state() }.
   One canvas.fxcanvas#fx-canvas over #phone-screen (pointer-events: none), created when a burst starts and removed when the last piece is gone.
   confetti({ power: 'big' | 'pop', x, y })  x, y = 0..1 of the phone screen (default 0.5, 0.3). big = 110 pieces for about 1.6 s, pop = 36 for about 0.9 s;
   the clock of a burst runs at the test speed (BANDA.config.speed), so every duration is divided by it. Reduced motion: nothing is drawn, false is returned.
   The file registers its own extension (id "fx"): a Battle Pass claim (S.claimed grew) fires big from the claimed tile, a finished task (S.tasksDone grew)
   fires pop from the pass card. Other modules call window.V10_FX.confetti(...) directly. */
(function () {
  'use strict';
  var W = window, doc = document;
  var COLORS = ['#00FF00', '#FFFFFF', '#FFD23F', '#52EFFF'], COLORS_NB = ['#FFA0D1', '#FFFFFF', '#FFE27A', '#C9A7FF'];
  var POWER = { big: { n: 110, ms: 1600, speed: 560, spread: 1.15, up: 0.74 }, pop: { n: 36, ms: 900, speed: 360, spread: 0.9, up: 0.66 } };
  var GRAVITY = 1150, DRAG = 1.35;      /* phone px per s², per s */

  var ctx = null;                       /* the engine's context once attached */
  var canvas = null, g = null, parts = [], raf = 0, guard = 0, lastT = 0, dpr = 1, boxW = 0, boxH = 0;
  var bursts = 0, last = { power: null };
  var seen = { claimed: -1, tasks: -1 };

  function speed() {
    var s = ctx ? Number(ctx.speed()) : W.BANDA && W.BANDA.config ? Number(W.BANDA.config.speed) : 1;
    return s > 0 && isFinite(s) ? s : 1;
  }
  function reduced() {
    if (ctx) return ctx.motion() === 'reduced';
    var app = doc.getElementById('banda-app');
    return !!app && app.getAttribute('data-motion') === 'reduced';
  }
  function now() { return W.performance && typeof W.performance.now === 'function' ? W.performance.now() : Date.now(); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function ensureCanvas() {
    var host = doc.getElementById('phone-screen');
    if (!host) return false;
    if (!canvas || canvas.parentNode !== host) {
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      canvas = doc.createElement('canvas');
      canvas.className = 'fxcanvas';
      canvas.id = 'fx-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.setAttribute('data-own', '');
      canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:65;pointer-events:none;';
      host.appendChild(canvas);
    }
    /* the backing store follows the CSS box and the device pixel ratio (the phone is drawn scaled; the canvas keeps the phone's own 393 x 852 box) */
    boxW = host.clientWidth || 393; boxH = host.clientHeight || 852;
    dpr = Math.max(1, Math.min(3, W.devicePixelRatio || 1));
    var w = Math.round(boxW * dpr), hh = Math.round(boxH * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== hh) canvas.height = hh;
    g = canvas.getContext('2d');
    return !!g;
  }
  function dropCanvas() {
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = null; g = null;
  }
  function finish() {
    if (raf && typeof W.cancelAnimationFrame === 'function') W.cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(guard); guard = 0;
    parts = [];
    dropCanvas();
  }
  function spawn(p, x, y) {
    var i, a, v, ribbon;
    for (i = 0; i < p.n; i++) {
      /* a fan that opens upward, a little wider than a half circle, with slower pieces in the middle so the burst has depth */
      a = -Math.PI / 2 + rnd(-1, 1) * Math.PI * 0.5 * p.spread;
      v = p.speed * rnd(0.35, 1.0);
      ribbon = Math.random() < 0.3;
      parts.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (0.7 + p.up * 0.6),
        w: ribbon ? rnd(3, 4.5) : rnd(6, 10), h: ribbon ? rnd(14, 22) : rnd(4, 7),
        rot: rnd(0, Math.PI * 2), vr: rnd(-9, 9), tilt: rnd(0, Math.PI * 2), vt: rnd(5, 12),
        sway: rnd(0, Math.PI * 2), drift: rnd(14, 46), color: (document.querySelector('.banda-app[data-festival="nb"]') ? COLORS_NB : COLORS)[i % COLORS.length],
        life: 0, ttl: (p.ms / 1000) * rnd(0.72, 1.0), ribbon: ribbon
      });
    }
  }
  function step(dt) {
    var i, q, alive = [];
    for (i = 0; i < parts.length; i++) {
      q = parts[i];
      q.life += dt;
      if (q.life >= q.ttl || q.y > boxH + 40) continue;
      q.vx -= q.vx * DRAG * dt; q.vy -= q.vy * DRAG * 0.55 * dt;
      q.vy += GRAVITY * dt;
      q.sway += dt * 3.2;
      q.x += (q.vx + Math.sin(q.sway) * q.drift) * dt; q.y += q.vy * dt;
      q.rot += q.vr * dt; q.tilt += q.vt * dt;
      alive.push(q);
    }
    parts = alive;
  }
  function draw() {
    if (!g || !canvas) return;
    var i, q, k, fade;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (i = 0; i < parts.length; i++) {
      q = parts[i];
      k = q.life / q.ttl; fade = k > 0.78 ? Math.max(0, 1 - (k - 0.78) / 0.22) : 1;
      g.setTransform(dpr, 0, 0, dpr, q.x * dpr, q.y * dpr);
      g.rotate(q.rot);
      g.globalAlpha = fade;
      g.fillStyle = q.color;
      /* the tumble: the piece's height is squeezed by the cosine of its tilt, so it flips like paper */
      var sy = Math.cos(q.tilt);
      g.scale(1, Math.abs(sy) < 0.12 ? 0.12 : sy);
      g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
    }
    g.globalAlpha = 1;
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  function frame() {
    raf = 0;
    if (!parts.length) { finish(); return; }
    if (reduced()) { finish(); return; }
    var t = now(), dt = Math.min(0.05, Math.max(0, (t - lastT) / 1000)) * speed();
    lastT = t;
    /* at a high test speed one frame covers a long stretch: integrate it in small steps so the arc stays an arc */
    var left = dt, h = 0;
    while (left > 0 && h < 40) { step(Math.min(left, 1 / 60)); left -= 1 / 60; h++; }
    if (!parts.length) { finish(); return; }
    draw();
    raf = W.requestAnimationFrame(frame);
  }
  function confetti(o) {
    o = o || {};
    if (reduced()) return false;
    var power = o.power === 'pop' ? 'pop' : 'big', p = POWER[power];
    if (!ensureCanvas()) return false;
    var x = typeof o.x === 'number' && isFinite(o.x) ? o.x : 0.5, y = typeof o.y === 'number' && isFinite(o.y) ? o.y : 0.3;
    x = Math.max(0, Math.min(1, x)); y = Math.max(0, Math.min(1, y));
    spawn(p, x * boxW, y * boxH);
    bursts += 1; last = { power: power };
    lastT = now();
    draw();
    if (!raf && typeof W.requestAnimationFrame === 'function') raf = W.requestAnimationFrame(frame);
    /* a timer backs the frames up: the canvas always leaves, even when the tab is not painting */
    clearTimeout(guard);
    guard = setTimeout(finish, POWER.big.ms * 2 / speed() + 700);
    return true;
  }
  function stop() { finish(); }
  function state() { return { running: !!canvas && parts.length > 0, particles: parts.length, bursts: bursts, last: { power: last.power } }; }

  /* where a node sits on the phone screen, 0..1 */
  function at(el, fy) {
    var host = doc.getElementById('phone-screen');
    if (!el || !host) return null;
    var a = el.getBoundingClientRect(), b = host.getBoundingClientRect();
    if (!b.width || !b.height || !a.width) return null;
    return { x: Math.max(0.06, Math.min(0.94, (a.left + a.width / 2 - b.left) / b.width)), y: Math.max(0.05, Math.min(0.95, (a.top + a.height * (fy == null ? 0.5 : fy) - b.top) / b.height)) };
  }
  function onScreen(el) {
    var sc = doc.getElementById('screen');
    if (!el || !sc || !sc.contains(el)) return false;
    var a = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
    return a.height > 0 && a.bottom > b.top + 8 && a.top < b.bottom - 8;
  }
  function seed(S) { seen.claimed = (S.claimed || []).length; seen.tasks = (S.tasksDone || []).length; seen.top = (S.claimed || []).slice(); }

  var ext = {
    id: 'fx',
    attach: function (c) { ctx = c; seed(c.S); },
    onReplace: function (c) { finish(); seed(c.S); },
    onSetting: function (c, name, value) { if (name === 'motion' && value === 'reduced') finish(); },
    afterPaint: function (c) {
      var S = c.S, nc = (S.claimed || []).length, nt = (S.tasksDone || []).length, o = null, tier, el;
      if (seen.claimed < 0) { seed(S); return; }
      if (nc > seen.claimed) {
        tier = (S.claimed || []).filter(function (n) { return (seen.top || []).indexOf(n) < 0; }).pop();
        el = tier != null ? doc.querySelector('#bp-track .bp-tier[data-tier="' + tier + '"]') : null;
        o = at(el, 0.35) || {};
        confetti({ power: 'big', x: o.x, y: o.y });
      } else if (nt > seen.tasks) {
        /* from the pass card when it is on screen, else from the top centre of the screen (A10) */
        o = onScreen(doc.getElementById('pass-card')) ? at(doc.getElementById('pass-card'), 0.3) : null;
        confetti({ power: 'pop', x: o ? o.x : 0.5, y: o ? o.y : 0.1 });
      }
      seed(S);
    }
  };
  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push(ext);

  W.V10_FX = { version: '10.0', confetti: confetti, stop: stop, state: state, colors: COLORS.slice() };
})();
