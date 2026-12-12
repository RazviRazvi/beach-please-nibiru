/* assets/v11_splash.js — BANDA V11 · the opening screen: black, the festival's own logo, a pulsating halo behind it.
   Plays when the app opens, after Reset, and when the demo bar switches festival (the other app opens). A tap skips it.
   With Motion reduced the halo holds still. The node sits under #phone-screen, which no repaint rebuilds. */
(function () {
  'use strict';
  var W = window, doc = document, SHOW = 2700, FADE = 450;
  var el = null, t1 = 0, t2 = 0, opened = false, linked = false, quiet = false;
  function close(now) {
    clearTimeout(t1); clearTimeout(t2);
    if (!el) return; var x = el;
    if (now) { x.remove(); el = null; return; }
    /* the long glitch carries the loading screen into the app: the logo slips sideways, the black thins out under the streaks. With Motion reduced it just fades */
    if (!x.classList.contains('is-still') && W.V10_GLITCH && W.V10_GLITCH.opening) {
      el = null; doc.dispatchEvent(new Event('splash-leaves'));      /* the onboarding starts its entrance now, under the streaks */
      W.V10_GLITCH.opening(); x.removeAttribute('id'); x.style.pointerEvents = 'none'; x.style.transition = 'none';
      var lg = x.querySelector('.splash__logo');
      if (lg) lg.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-9px)', opacity: 0.95, offset: 0.28 }, { transform: 'translateX(7px) scale(1.02)', opacity: 0.6, offset: 0.62 }, { transform: 'scale(1.05)', opacity: 0 }], { duration: 430, easing: 'ease-in-out', fill: 'both' });
      x.animate([{ opacity: 1 }, { opacity: 0.92, offset: 0.35 }, { opacity: 0 }], { duration: 520, easing: 'cubic-bezier(0.45, 0, 0.35, 1)', fill: 'both' });
      setTimeout(function () { x.remove(); }, 540);      /* a timer, not the animation's end: browsers pause animations in a hidden tab */
      return;
    }
    x.classList.add('is-leaving'); t2 = setTimeout(function () { x.remove(); if (el === x) el = null; }, FADE);
  }
  function play(ctx, fest) {
    var host = doc.getElementById('phone-screen'), L = (W.V10_MEDIA || {}).logos || {}, nb = (fest || ctx.S.festival) === 'nb', logo = nb ? L.nb : (L.bpColor || L.bp), sp = Number(ctx.speed && ctx.speed()) || 1;
    if (!host || !logo) return;
    close(true);
    el = doc.createElement('div');
    el.id = 'splash'; el.className = 'splash splash--' + (nb ? 'nb' : 'bp') + (ctx.motion() === 'reduced' ? ' is-still' : '');
    el.setAttribute('data-own', ''); el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Opening ' + (nb ? 'NIBIRU' : 'Beach, Please!'));
    el.innerHTML = '<span class="splash__halo" aria-hidden="true"></span><span class="splash__core" aria-hidden="true"></span><span class="splash__logo" aria-hidden="true">' + logo + '</span>';
    el.addEventListener('click', function (e) { e.stopPropagation(); close(); });
    host.appendChild(el);
    t1 = setTimeout(function () { close(); }, SHOW / sp);
  }
  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
    id: 'splash',
    afterPaint: function (ctx) {      /* right after the first paint, before the browser shows it */
      var name = W.V6_DATA.festivals[ctx.S.festival].name, tab = doc.querySelector('link[rel="icon"]');
      if (doc.title !== name) { doc.title = name; if (tab) tab.href = tab.href.replace(/(bp|nb)-app-icon/, ctx.S.festival + '-app-icon'); }      /* the browser tab: the app's own name and icon */
      if (opened) return; opened = true;
      var nib = !linked && /[?&]app=nibiru\b/.test(W.location.search); linked = true;      /* ?app=nibiru opens straight in NIBIRU */
      play(ctx, nib ? 'nb' : null);
      if (nib) setTimeout(function () { quiet = true; ctx.act('set-festival', { value: 'nb' }); quiet = false; }, 0);
    },
    wrap: { reset: function (p, ctx, base) { opened = false; return base(p); } },      /* Reset opens the app again */
    onSetting: function (ctx, name) { if (name === 'festival' && !quiet) play(ctx); }
  });
  W.V11_SPLASH = { playing: function () { return !!el; } };
})();
