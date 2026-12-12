/* assets/v11_glitch.js — BANDA V11 · the glitch between screens (takes the place of V10's three hard steps). window.V10_GLITCH.
   A tab, a pane or a page (never the first paint, never a sheet): the new screen comes up out of a short fade while colour streaks and a fine two-colour
   scan field drift across and melt away. Everything eases, nothing jumps: only transform and opacity move, so it stays smooth on a phone.
     page      PAGE  = 340 ms · peak 0.32 · 4 streaks · the screen drifts 5 px
     opening   OPEN  = 950 ms · peak 0.55 · 8 streaks in two soft waves · over the loading screen as it clears (splash.js),
             above the splash (160) and the onboarding (150), which used to cover it
   No new one within GAP of the last one's start: fast taps never make a flash train. Motion reduced: nothing at all.
   pointer-events none, removed when done; the screen itself is only animated with Web Animations, so no attribute or class is left behind. */
(function () {
  'use strict';
  var W = window, doc = W.document;
  var PAGE = { ms: 340, peak: 0.32, streaks: 4, shift: 10, drift: 5 }, OPEN = { ms: 950, peak: 0.55, streaks: 8, shift: 26, drift: 7 }, GAP = 420;
  var OUT = 'cubic-bezier(0.22, 0.8, 0.3, 1)', SOFT = 'cubic-bezier(0.45, 0, 0.35, 1)';
  var st = { count: 0, running: false, last: null }, live = null, lastStart = -1e9, ctxRef = null;
  function now() { return W.performance.now(); }
  function speed() { var sp = ctxRef && typeof ctxRef.speed === 'function' ? Number(ctxRef.speed()) : 1; return sp > 0 ? sp : 1; }
  function stop() {
    st.running = false; if (!live) return; var l = live; live = null; clearTimeout(l.timer);
    l.anims.forEach(function (a) { try { a.cancel(); } catch (e) { /* already gone */ } }); l.el.remove();
  }
  /* a small deterministic generator: the streaks land somewhere else on every change */
  function rnd(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = (s * 48271) % 2147483647; return (s - 1) / 2147483646; }; }

  function play(from, to, opening) {
    var host = doc.getElementById('phone-screen'), sc = doc.getElementById('screen'), T = opening ? OPEN : PAGE;
    if (!host || !sc || typeof sc.animate !== 'function' || now() - lastStart < GAP / speed()) return false;
    stop(); lastStart = now();
    var nb = !!doc.querySelector('.banda-app[data-festival="nb"]'), A = nb ? '#FFA0D1' : '#00FF00', B = nb ? '#C9A7FF' : '#52EFFF';
    var dur = Math.max(1, T.ms / speed()), r = rnd(st.count * 7919 + 13), el = doc.createElement('span'), i, html = '', S = [];
    el.className = 'glitch'; el.id = 'glitch'; el.setAttribute('data-own', ''); el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:absolute;left:0;width:100%;top:' + (opening ? 0 : sc.offsetTop) + 'px;height:' + (opening ? host.offsetHeight : sc.offsetHeight) + 'px;z-index:' + (opening ? 170 : 30) + ';pointer-events:none;overflow:hidden;opacity:0;contain:strict;';
    [A, B].forEach(function (c, k) {
      html += '<i style="position:absolute;inset:' + (k * 2) + 'px -30px 0;will-change:transform;opacity:.26;background:repeating-linear-gradient(to bottom,' + c + ' 0 1px,transparent 1px 4px)"></i>';
    });
    for (i = 0; i < T.streaks; i++) {
      var hgt = (opening ? 3 : 2) + Math.round(r() * (opening ? 20 : 12)), c = i % 2 ? B : A;
      S.push({ dir: r() > 0.5 ? 1 : -1, amp: T.shift * (0.5 + r() * 0.5), late: opening ? (i % 2) * 0.24 + r() * 0.08 : r() * 0.12 });
      html += '<i style="position:absolute;left:-30px;right:-30px;top:' + (4 + 92 * ((i + r() * 0.85) / T.streaks)).toFixed(1) + '%;height:' + hgt + 'px;will-change:transform,opacity;opacity:0;' +
        'background:linear-gradient(90deg,transparent,' + c + ' ' + Math.round(18 + r() * 30) + '%,' + c + ' ' + Math.round(56 + r() * 20) + '%,transparent)"></i>';
    }
    el.innerHTML = html; host.appendChild(el);
    var l = { el: el, timer: 0, anims: [] }, kids = el.children;
    function go(node, frames, o) { l.anims.push(node.animate(frames, Object.assign({ duration: dur, easing: 'linear', fill: 'both' }, o || {}))); }
    var P = T.peak;
    go(el, opening ? [{ opacity: 0, easing: SOFT }, { opacity: P, offset: 0.16, easing: SOFT }, { opacity: P * 0.45, offset: 0.4, easing: SOFT }, { opacity: P * 0.8, offset: 0.56, easing: OUT }, { opacity: 0 }]
                   : [{ opacity: 0, easing: OUT }, { opacity: P, offset: 0.2, easing: SOFT }, { opacity: 0 }]);
    go(kids[0], [{ transform: 'translateX(-' + T.drift + 'px)' }, { transform: 'translateX(' + T.drift * 0.6 + 'px)', offset: 0.5 }, { transform: 'none' }], { easing: SOFT });
    go(kids[1], [{ transform: 'translateX(' + T.drift + 'px)' }, { transform: 'translateX(-' + T.drift * 0.6 + 'px)', offset: 0.5 }, { transform: 'none' }], { easing: SOFT });
    S.forEach(function (s, k) {
      go(kids[2 + k], [{ opacity: 0, transform: 'translateX(' + s.amp * s.dir + 'px)' }, { opacity: 1, offset: 0.3 }, { opacity: 0, transform: 'translateX(' + -s.amp * s.dir * 0.7 + 'px)' }], { easing: SOFT, delay: dur * s.late, duration: dur * (1 - s.late) });
    });
    /* the screen comes up with it. On the opening the first screen is the onboarding, or the home page when that has been seen */
    var ob = doc.getElementById('ob'), shown = opening && ob ? [sc, ob] : [sc];
    shown.forEach(function (n) {
      go(n, opening ? [{ opacity: 0.2, transform: 'translateX(' + T.drift + 'px)' }, { opacity: 1, transform: 'translateX(-2px)', offset: 0.5 }, { opacity: 1, transform: 'none' }]
                    : [{ opacity: 0.35, transform: 'translateX(' + T.drift + 'px)' }, { opacity: 1, transform: 'none' }], { easing: OUT, fill: 'none' });
    });
    l.timer = setTimeout(function () { if (live === l) stop(); }, dur + 30);
    live = l; st.count += 1; st.running = true; st.last = { from: from, to: to, ms: dur };
    return true;
  }

  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
    id: 'glitch',
    attach: function (ctx) { ctxRef = ctx; },
    afterPaint: function (ctx, info) {
      ctxRef = ctx;
      if (live && !live.el.isConnected) { var host = doc.getElementById('phone-screen'); if (host) host.appendChild(live.el); else stop(); }      /* the whole app was painted again */
      if (!info || info.prevKey == null || info.key === info.prevKey) return;      /* the first paint, or the same screen (a sheet, a toast, a list change) */
      if (ctx.motion() === 'reduced') { stop(); return; }
      if (W.V11_SPLASH && W.V11_SPLASH.playing()) return;      /* behind the loading screen nobody sees it */
      play(info.prevKey, info.key);
    },
    onSetting: function (ctx, name, value) { if (name === 'motion' && value === 'reduced') stop(); },
    onReplace: function () { stop(); }
  });
  W.V10_GLITCH = {
    version: '11.0', ms: PAGE.ms, openMs: OPEN.ms, gap: GAP,
    state: function () { return { count: st.count, running: st.running, last: st.last }; },
    stop: stop,
    opening: function () { lastStart = -1e9; return play('splash', 'open', true); }
  };
})();
