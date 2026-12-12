/* assets/app_engine.js — BANDA V10 · the app engine (V6_app_js; V8 additions by V8_swipe_and_pass, each marked "V8 ·"; V9 by V9_discover_gate_wire, marked "V9 ·";
   V10 by V10_wiring_engine, marked "V10 ·").
   V10 · NIBIRU MODE STANDS ON ITS OWN DATES: switchFestival (set-festival, BANDA.set({ festival })) calls L.useFestival, keeps the Going list per festival (S.goingBy),
   stashes the chats and the Discover marks that belong to one festival (S.festBy), opens Lineup on the new today, repaints the status-bar clock and tells the map,
   the story studio and the open game. V10 · the studio's state is opaque (S.story = what onChange reports, plus `played`). V10 · open-group and open-connect have
   quiet fallbacks, so the header's tap button and Me › My group work with no V10 module in the build. BANDA.version is 10.0.
   V9 section 9 (amendments): report-person (A12) · the map's onSlow answers with a toast that carries an action (A14) · a crew that accepts your match proposes a
   meeting point (A18) · Spin Chaos keeps its first spin of the day (A9).
   V9 · THE DISCOVER GATE: every stranger-facing path asks L.discoverState(S) === 'open' (discOpen). gate-consent ticks the box, gate-accept opts in only when it is
   ticked, gate-later leaves, discover-visible is the Me switch (off hides at once; on never opts in by itself, it leads to the gate).
   V9 · MOTION is 'full' on every boot and after Reset; the engine no longer reads the system's reduced-motion setting. The two Motion controls still switch it.
   V9 · TWO MODULE HOSTS, mounted like the map host: #story-host holds ONE persistent Night Story studio (window.V9_STORY), started while Activities › Story is on
   screen and stopped otherwise; #arcade-host holds the arcade game of the open game page (window.V9_ARCADE), destroyed when the page closes. The morph never
   looks inside either. A missing or throwing module leaves a quiet line (V.parts.storyMissing / arcadeMissing). V8's two-step story is gone.
   V8 · SWIPE: the top card of Discover › People follows the pointer (numbers in unscaled phone pixels), a release past 72 px or a flick throws it off
   and THEN runs the like / pass action; the two buttons and the arrow keys use the same commit path. BANDA.swipe.state() is the test hook.
   V8 · BATTLE PASS: claim-tier is the only source of pass lei; the rail scrolls by touch, wheel and mouse drag; a drag never fires the tile under it.
   V8 · ROUTE: route / route-clear call the map's setRoute / clearRoute when it has them, else showRoute.
   V8 wave 2 (V8_apply_app_reviews): send-suggest · faq-toggle · deck-restart · the deck's first-time nudge · arrow keys only from the page, the deck or its two buttons ·
   the rail leaves a vertical wheel to the page · no route toast (the pill says it) · an Under 18 band skips the interests sheet.
   Holds the one state object S (shape: V6_LOGIC.initialState), handles every data-act by delegation from #banda-root, runs the timers,
   mounts the persistent map host and paints the director's pure templates (V6_VIEWS). It writes no screen markup and no CSS of its own.

   PAINTING. V.app(S) is painted once. After every action render() recomputes the HTML of each region (#stagebar, #screen, #dock,
   #sheet-layer, #toast-layer); a region whose string did not change is left alone. When the screen key (or the sheet id) changed the region
   is replaced outright and starts at the top; when it is the same screen the new markup is MORPHED into the live DOM (only the nodes and
   attributes that differ are touched), so scroll positions, focus, typed text and running CSS transitions survive a repaint.

   TIMERS. Named, one per name, every delay divided by BANDA.config.speed. Most are derived from the state by syncTimers() after every
   action (scan, lyric countdown, share, guardian approval, toast): a timer whose screen or sheet is gone is
   cancelled there. Replacing the state (reset, sign in, sign out, age switch) and a festival switch cancel every timer first. */
(function () {
  'use strict';
  var W = window, doc = document;
  var D = W.V6_DATA, L = W.V6_LOGIC, V = W.V6_VIEWS;
  var root = doc.getElementById('banda-root');
  if (!D || !L || !V || !V.app || !root) return;

  var PHONE_W = 393, PHONE_H = 852;
  var CREW_MS = 1200, TOAST_MS = 2800, TOAST_UNDO_MS = 4000;
  /* V8 · swipe physics (unscaled phone px, ms) and the Battle Pass rail */
  var SW_START = 6, SW_COMMIT = 72, SW_FLY = 440, SW_FLY_MS = 220, SW_BACK_MS = 260, SW_FLICK = 0.45, SW_FLICK_MIN = 24, SW_WINDOW = 80;
  var CLAIM_FX_MS = 900, RAIL_MS = 260;
  var GUEST_TABS = ['home', 'tickets', 'lineup', 'map'], IN_TABS = ['activities', 'map', 'lineup', 'chats', 'discover'];
  var fmt = V.h.fmt, has = L.has;

  var config = { speed: 1 };
  /* V9 · MOTION. S.motion ('full' | 'reduced') is 'full' on every boot and after Reset, whatever the system reports: the engine does not read the system's
     setting any more (contract V9, rule 6). The stage bar's Motion button and Me › Animations change it; the stylesheet ([data-motion]), the map and the two
     modules (setMotion) only ever follow S.motion. */
  var MOTION_DEFAULT = 'full';
  var S = L.initialState({ motion: MOTION_DEFAULT });
  var toastQueue = [];            /* toasts waiting for the one on screen to leave */
  var replyTurn = {};             /* chat id -> how many scripted replies it has given */
  var lastRemoved = null;         /* the set id the Undo toast re-adds */
  var actEl = null;               /* the element whose tap is being handled (the fallback sheet opener) */
  var wantTop = false;            /* the next paint starts the screen at the top (a tab tap) */
  /* V10 SEAM · the registered extensions (modules load before the engine) and what the last paint showed */
  var EXT = ((W.V10_EXT = W.V10_EXT || { list: [] }).list || []).slice();
  var extSeen = { key: null, sheet: '' };
  function extCall(hook, a, b) {
    if (typeof ctx === 'undefined' || !ctx) return;
    for (var i = 0; i < EXT.length; i++) {
      var x = EXT[i];
      if (x && typeof x[hook] === 'function') { try { x[hook](ctx, a, b); } catch (e) { if (W.console && W.console.warn) W.console.warn('[BANDA] extension ' + (x.id || i) + ' failed in ' + hook + ': ' + (e && e.message)); } }
    }
  }

  function $(id) { return doc.getElementById(id); }
  function toggle(list, x) { var i = list.indexOf(x); if (i >= 0) list.splice(i, 1); else list.push(x); return i < 0; }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }

  /* =====================================================================================================
     TIMERS
     ===================================================================================================== */
  var timers = {};
  function delay(ms) { var sp = Number(config.speed); return Math.max(0, ms / (sp > 0 ? sp : 1)); }
  function cancel(name) { var t = timers[name]; if (t) { clearTimeout(t.id); delete timers[name]; } }
  function cancelAll() { Object.keys(timers).forEach(cancel); }
  function arm(name, ms, fn, repeat) {
    cancel(name);
    var t = { id: 0 };
    function tick() {
      if (timers[name] !== t) return;
      if (repeat) t.id = setTimeout(tick, delay(ms)); else delete timers[name];
      fn();
      render();
    }
    t.id = setTimeout(tick, delay(ms));
    timers[name] = t;
  }
  function ensure(name, wanted, ms, fn, repeat) { if (!wanted) cancel(name); else if (!timers[name]) arm(name, ms, fn, repeat); }

  /* Arms what the state needs and cancels what it no longer needs. Called at the start of every render. */
  function syncTimers() {
    var sh = S.sheet, pg = S.page, ly = S.games.lyric;
    var scan = sh && sh.id === 'scan' ? sh.step : null;
    ensure('scan', scan === 'scanning', D.entry.scanMs, function () { S.sheet = { id: 'scan', step: 'found' }; });
    ensure('found', scan === 'found', D.entry.foundMs, signIn);
    var lyr = !!pg && pg.id === 'game' && pg.game === 'lyric' && ly.step === 'q';
    ensure('lyric-tick', lyr && ly.picked == null, 1000, lyricTick, true);
    ensure('lyric-next', lyr && ly.picked != null, D.games.lyric.pickMs, lyricNext);
    /* V9 · only after the state was replaced under a studio that had already reported 'played': watch for the finale of the new account's first play */
    ensure('story-watch', storyShown && storyRefire && !S.story.played, STORY_WATCH_MS, storyWatch, true);
    ensure('share', !!sh && sh.id === 'share' && !!sh.busy, D.story.shareMs, shareDone);
    ensure('guardian', !!S.pending, D.guardian.ms, function () { settlePending(false); });
    ensure('toast', !!S.toast, S.toast && S.toast.ms ? S.toast.ms : S.toast && S.toast.undo ? TOAST_UNDO_MS : TOAST_MS, function () { S.toast = toastQueue.shift() || null; });
    ensure('claim-fx', !!S.claimFx, CLAIM_FX_MS, function () { S.claimFx = null; });      /* V8 · the claimed tile's small moment ends */
    extCall('syncTimers');                                  /* V10 SEAM · an extension keeps its own timers with ctx.ensure(name, wanted, ms, fn, repeat) */
    Object.keys(timers).forEach(function (n) {           /* a reply belongs to the open thread */
      var m = /^(reply|meet):(.+)$/.exec(n);
      if (m && !(pg && pg.id === 'thread' && pg.chatId === m[2])) cancel(n);
    });
  }

  /* =====================================================================================================
     TOASTS  (one at a time; a second one for the same tap waits its turn)
     ===================================================================================================== */
  function toast(text, undo, ic) {
    if (!text) return;
    toastQueue = [];
    cancel('toast');
    S.toast = undo ? { text: text, undo: true } : { text: text };
    if (ic) S.toast.icon = ic;
  }
  function toastAfter(t) { if (!t) return; if (S.toast) toastQueue.push(t); else S.toast = t; }
  /* A14 · THE MOTION GUARD. The map says once that its frames are slow (full motion only); the app offers the way out: one toast, six seconds, one action. */
  function onMapSlow() {
    if (S.motion === 'reduced') return;
    toast(D.motion.slowToast, false, 'spark');
    S.toast.action = { label: D.motion.slowCta, act: 'set-motion', value: 'reduced' };
    S.toast.ms = D.motion.slowMs || 6000;
    render();
  }

  /* =====================================================================================================
     THE MAP  (one persistent host node; the engine survives a missing or throwing module)
     ===================================================================================================== */
  var map = null, mapHost = null, mapFailed = false, mapShown = false;
  function mapCall(name) {
    if (!map || typeof map[name] !== 'function') return undefined;
    try { return map[name].apply(map, Array.prototype.slice.call(arguments, 1)); } catch (e) { return undefined; }
  }
  function goingStages() {
    var out = [];
    L.goingOfDay(S.going, D.today).forEach(function (s) { if (!has(out, s.stageId)) out.push(s.stageId); });
    return out;
  }
  function reportsCopy() { var o = {}, r = S.games.radar.reports; Object.keys(r).forEach(function (k) { o[k] = r[k]; }); return o; }
  function onMapSelect(id) {
    if (id) {
      if (!L.markerById(id)) return;
      S.map.selected = id; S.sheet = { id: 'place', markerId: id };
    } else {
      S.map.selected = null;
      if (S.sheet && S.sheet.id === 'place') S.sheet = null;
    }
    render();
  }
  function ensureMap() {
    if (map || mapFailed) return;
    var M = W.V6_MAP;
    if (!M || typeof M.create !== 'function') { mapFailed = true; return; }
    var host = doc.createElement('div');
    host.className = 'map-host';
    try {
      map = M.create(host, { data: D.map, festival: S.festival, theme: S.theme, filters: S.map.filters.slice(), motion: S.motion, live: L.liveStages(),
        onSelect: onMapSelect, onSlow: onMapSlow, reports: reportsCopy(), going: goingStages() }) || null;
    } catch (e) { map = null; }
    if (!map) { mapFailed = true; return; }
    mapHost = host;
    if (S.map.tilt === 'top') mapCall('setTilt', 'top');
    if (S.map.selected) mapCall('select', S.map.selected);
    if (S.map.route) mapRoute(S.map.route);
  }
  /* V8 · the walking route: the V8 map has setRoute / clearRoute, the V7 map only showRoute(idOrNull). */
  function mapRoute(id) {
    if (!map) return;
    if (id) { if (typeof map.setRoute === 'function') mapCall('setRoute', id); else mapCall('showRoute', id); }
    else if (typeof map.clearRoute === 'function') mapCall('clearRoute');
    else mapCall('showRoute', null);
  }
  /* After the state object was replaced: bring the map's own state in line with it. */
  function mapSync(toOpeningView) {
    if (!map) return;
    mapCall('setFestival', S.festival); mapCall('setTheme', S.theme);
    mapCall('setFilters', S.map.filters.slice()); mapCall('setTilt', S.map.tilt);
    mapCall('select', S.map.selected); mapRoute(S.map.route);
    mapCall('setReports', reportsCopy()); mapCall('setGoing', goingStages());
    mapCall('setMotion', S.motion); mapCall('setLive', L.liveStages());
    if (toOpeningView) mapCall('reset');
  }
  function mapVisible() { return !S.page && S.tab === 'map'; }
  /* Puts the persistent host in place of the freshly painted #map-host and starts or stops the loop. */
  function mountMap() {
    var show = mapVisible();
    if (show) {
      var ph = $('map-host');
      if (ph && ph !== mapHost) {
        ensureMap();
        if (mapHost && ph.parentNode) {
          mapHost.id = 'map-host';
          var label = ph.getAttribute('aria-label');
          if (label) mapHost.setAttribute('aria-label', label);
          ph.parentNode.replaceChild(mapHost, ph);
          mapShown = false;
        }
      }
      if (map && !mapShown) { mapCall('resize'); mapCall('start'); mapShown = true; }
    } else if (mapShown) {
      mapCall('stop'); mapShown = false;
    }
  }

  /* =====================================================================================================
     V9 · THE NIGHT STORY STUDIO  (window.V9_STORY; one persistent host node, mounted exactly like the map host)
     ===================================================================================================== */
  var story = null, storyHost = null, storyFailed = false, storyShown = false;
  var storyRefire = false;        /* the studio reported 'played' for an earlier state: it will not report it again, so the engine watches the finale itself */
  var STORY_WATCH_MS = 500;
  function speedNow() { var sp = Number(config.speed); return sp > 0 ? sp : 1; }
  function storyCall(name) {
    if (!story || typeof story[name] !== 'function') return undefined;
    try { return story[name].apply(story, Array.prototype.slice.call(arguments, 1)); } catch (e) { return undefined; }
  }
  /* V10 · the studio's state is OPAQUE to the app (contract V10 7.4): everything S.story holds goes back to the studio, except the app's own `played` mark. */
  function storyCopy() {
    var st = S.story || {}, o = {};
    Object.keys(st).forEach(function (k) { if (k !== 'played') o[k] = Array.isArray(st[k]) ? st[k].slice() : st[k]; });
    o.shots = (st.shots || []).slice(); o.captions = st.captions !== false; o.stats = st.stats !== false;
    return o;
  }
  /* What onChange reports becomes S.story (plus `played`). The four V9 fields keep their types; any other field the studio owns is copied as it comes. */
  function storyTake(st) {
    if (!st || typeof st !== 'object') return;
    var next = {}, cur = S.story || {};
    Object.keys(cur).forEach(function (k) { next[k] = cur[k]; });
    Object.keys(st).forEach(function (k) {
      var v = st[k];
      if (k === 'played' || typeof v === 'function' || v === undefined) return;
      if (k === 'shots') { if (Array.isArray(v)) next.shots = v.slice(); return; }
      if (k === 'style') { if (typeof v === 'string') next.style = v; return; }
      if (k === 'captions' || k === 'stats') { if (typeof v === 'boolean') next[k] = v; return; }
      next[k] = Array.isArray(v) ? v.slice() : v;
    });
    next.played = !!cur.played;
    S.story = next;
  }
  /* The story played to its finale: the 'story' task, once per account (S.story.played). */
  function storyPlayed() {
    if (S.story.played || S.mode !== 'in') return;
    S.story.played = true;
    completeTask('story');
  }
  function storyWatch() {
    var st = storyCall('state');
    if (st && st.finale && st.playing !== false) { storyRefire = false; storyPlayed(); }
  }
  function ensureStory() {
    if (story || storyFailed) return;
    var host = doc.createElement('div');
    host.className = 'story-host';
    var M = W.V9_STORY, made = null;
    if (M && typeof M.create === 'function') {
      try {
        made = M.create(host, { festival: S.festival, theme: S.theme, motion: S.motion, age: S.age, speed: speedNow, state: storyCopy(), facts: L.storyFacts(S),
          /* the user changed something in the studio (a tile, a style, a switch, Shuffle): the four fields are copied into the state; nothing is repainted */
          onChange: storyTake,
          onEvent: function (name) { if (name === 'played') { storyRefire = false; var was = S.story.played; storyPlayed(); storyFiredOnce = true; if (!was) render(); } } }) || null;
      } catch (e) { made = null; }
    }
    storyHost = host;
    if (made) story = made;
    else { storyFailed = true; host.innerHTML = V.parts.storyMissing(); host.setAttribute('data-missing', '1'); }      /* a quiet line; the app goes on */
  }
  var storyFiredOnce = false;     /* this studio instance has already fired 'played' */
  function storyVisible() { return S.mode === 'in' && !S.page && S.tab === 'activities' && S.activities.pane === 'story'; }
  /* After the state object was replaced (Reset, sign-in, sign-out, age switch) or patched by BANDA.set: the studio follows the new state. */
  function storySync() {
    if (!story) return;
    storyCall('setFestival', S.festival); storyCall('setTheme', S.theme); storyCall('setMotion', S.motion); storyCall('setAge', S.age);
    storyCall('setState', storyCopy()); storyCall('setFacts', L.storyFacts(S));
    storyRefire = storyFiredOnce && !S.story.played;
  }
  /* Puts the persistent host in place of the freshly painted #story-host; start() while the pane is on screen, stop() otherwise. */
  function mountStory() {
    var show = storyVisible();
    if (show) {
      var ph = $('story-host');
      if (ph && ph !== storyHost) {
        ensureStory();
        if (storyHost && ph.parentNode) { storyHost.id = 'story-host'; ph.parentNode.replaceChild(storyHost, ph); storyShown = false; }
      }
      if (story && !storyShown) { storyCall('setFacts', L.storyFacts(S)); storyCall('start'); storyShown = true; if (storyRefire) renderAgain = true; }      /* one more pass arms the watch */
    } else if (storyShown) {
      storyCall('stop'); storyShown = false;
    }
  }

  /* =====================================================================================================
     V9 · THE ARCADE  (window.V9_ARCADE; one game instance per open game page, in its own host node)
     ===================================================================================================== */
  var arcade = null;              /* { id, game (the instance or null), host } while an arcade game page is open */
  function arcadeCall(name) {
    var g = arcade && arcade.game;
    if (!g || typeof g[name] !== 'function') return undefined;
    try { return g[name].apply(g, Array.prototype.slice.call(arguments, 1)); } catch (e) { return undefined; }
  }
  function arcadeWanted() { return S.mode === 'in' && S.page && S.page.id === 'game' && L.arcadeById(S.page.game) ? S.page.game : null; }
  function destroyArcade() {
    if (!arcade) return;
    arcadeCall('stop'); arcadeCall('destroy');
    if (arcade.host.parentNode) arcade.host.parentNode.removeChild(arcade.host);
    arcade = null;
  }
  /* A round ended (contract V9 5.4): a game pays its XP once a day, a better round pays the difference. The Battle Pass moves at once.
     Returns what the result screen shows: { credited, total, level }. */
  function arcadeFinish(r) {
    var g = r ? L.arcadeById(r.game) : null, lvNow = L.levelOf(S.xp).level;
    if (!g || S.mode !== 'in') return { credited: 0, total: S.xp, level: lvNow };
    var all = S.games.arcade || (S.games.arcade = {}), rec = all[g.id] || (all[g.id] = { plays: 0, best: null, paid: 0, rank: '' });
    var credited = L.arcadeCredit(S, g.id, r.xp), score = num(r.score, 0);
    rec.plays += 1;
    var first = rec.plays === 1;
    if (first || (!g.once && (score > rec.best || credited > 0))) { rec.rank = String(r.rank || rec.rank || ''); }      /* A9 · a `once` game keeps its first round */
    if (first || (!g.once && score > rec.best)) rec.best = score;
    rec.paid += credited;
    S.xp += credited;
    var after = L.levelOf(S.xp).level, top = after > lvNow ? L.passLevel(after) : null;
    if (top) toast(fmt(D.tasks.levelToast, { n: top.level, reward: L.rewardOf(top, S).short }), false, 'trophy');
    else if (credited > 0) toast(fmt(D.games.arcadeToast, { xp: credited, title: g.title }));
    else toast(g.once ? D.games.arcadeOnce : D.games.arcadeBanked);
    render();
    return { credited: credited, total: S.xp, level: after };
  }
  /* After every screen paint: the game of the open arcade page lives in #arcade-host; any other screen has none. */
  function mountArcade() {
    var want = arcadeWanted();
    if (arcade && arcade.id !== want) destroyArcade();
    if (!want) return;
    var ph = $('arcade-host'); if (!ph) return;
    if (!arcade) {
      var host = doc.createElement('div'), made = null, M = W.V9_ARCADE, rec = (S.games.arcade || {})[want];
      host.className = 'arcade-host'; host.id = 'arcade-host'; host.setAttribute('data-game', want);
      arcade = { id: want, game: null, host: host };
      if (ph.parentNode) ph.parentNode.replaceChild(host, ph);
      if (M && typeof M.create === 'function') {
        try {
          made = M.create(host, { game: want, festival: S.festival, theme: S.theme, motion: S.motion, age: S.age, speed: speedNow, best: rec && rec.best != null ? rec.best : null,
            onFinish: arcadeFinish, onExit: function () { act('back'); } }) || null;
        } catch (e) { made = null; }
      }
      if (made) arcade.game = made;
      else { host.innerHTML = V.parts.arcadeMissing(); host.setAttribute('data-missing', '1'); }
      return;
    }
    if (ph !== arcade.host && ph.parentNode) ph.parentNode.replaceChild(arcade.host, ph);      /* a repaint outright: the same game goes back in */
  }
  function detachHosts() {
    if (storyHost && storyHost.parentNode) storyHost.parentNode.removeChild(storyHost);
    if (arcade && arcade.host.parentNode) arcade.host.parentNode.removeChild(arcade.host);
  }

  /* =====================================================================================================
     MORPH  (bring a live region in line with new markup, touching only what differs)
     ===================================================================================================== */
  function sameNode(a, b) {
    if (a.nodeType !== b.nodeType) return false;
    if (a.nodeType !== 1) return true;
    return a.nodeName === b.nodeName && (a.id || '') === (b.id || '') && a.getAttribute('data-id') === b.getAttribute('data-id');
  }
  function morphNode(o, n) {
    if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    if (o === mapHost) {                                    /* the map owns everything inside its host */
      var al = n.getAttribute('aria-label');
      if (al && o.getAttribute('aria-label') !== al) o.setAttribute('aria-label', al);
      return;
    }
    if (o === storyHost || (arcade && o === arcade.host)) return;      /* V9 · a module owns everything inside its host */
    if (o.hasAttribute('data-own')) return;                 /* V10 SEAM · a node marked data-own belongs to a V10 extension: the morph never looks inside or at its attributes */
    if (o.isEqualNode(n)) return;
    var i, a, name, oa = o.attributes, na = n.attributes;
    for (i = oa.length - 1; i >= 0; i--) { name = oa[i].name; if (name !== 'tabindex' && !n.hasAttribute(name)) o.removeAttribute(name); }
    for (i = 0; i < na.length; i++) {
      a = na[i];
      if (o.getAttribute(a.name) !== a.value) {
        o.setAttribute(a.name, a.value);
        if (a.name === 'value' && o.nodeName === 'INPUT') o.value = a.value;
      }
    }
    morphChildren(o, n);
  }
  function morphChildren(oldP, newP) {
    var o = oldP.firstChild, n = newP.firstChild, nNext, x, found, gone;
    while (n) {
      nNext = n.nextSibling;
      if (o && sameNode(o, n)) { morphNode(o, n); o = o.nextSibling; }
      else {
        found = null;
        if (o && n.nodeType === 1 && (n.id || n.hasAttribute('data-id'))) {
          for (x = o.nextSibling; x; x = x.nextSibling) if (sameNode(x, n)) { found = x; break; }
        }
        if (found) { oldP.insertBefore(found, o); morphNode(found, n); }
        else oldP.insertBefore(n, o);
      }
      n = nNext;
    }
    while (o) { gone = o; o = o.nextSibling; oldP.removeChild(gone); }
  }
  function morphInto(el, html) {
    var tpl = doc.createElement('template');
    tpl.innerHTML = html;
    morphChildren(el, tpl.content);
  }

  /* =====================================================================================================
     PAINT
     ===================================================================================================== */
  var painted = null;             /* what is in the DOM now: the HTML string of each region and the keys they were painted for */
  var opener = null;              /* the element that had focus when the sheet opened */
  var rendering = false, renderAgain = false;

  function setFlag(el, name, yes) { if (!el) return; if (yes) { if (el.getAttribute(name) !== '1') el.setAttribute(name, '1'); } else if (el.hasAttribute(name)) el.removeAttribute(name); }
  function setAttr(el, name, v) { if (el && el.getAttribute(name) !== v) el.setAttribute(name, v); }

  function paintApp() {
    if (mapHost && mapHost.parentNode) mapHost.parentNode.removeChild(mapHost);
    mapShown = false;
    detachHosts();                                           /* V9 · the story and arcade hosts are put back by mountStory / mountArcade */
    if (storyShown) { storyCall('stop'); storyShown = false; }
    root.innerHTML = V.app(S);
    painted = { stagebar: V.stagebar(S), statusbar: V.statusbar(S), screenKey: V.screenKey(S), screen: null, dock: V.dock(S), sheetId: S.sheet ? S.sheet.id : '', sheetStep: '', sheet: null, toast: null, thread: '', note: null };
  }
  function focusQuiet(el) { if (el && typeof el.focus === 'function') { try { el.focus({ preventScroll: true }); } catch (e) { /* a detached node */ } } }
  function scrollThreadEnd() {
    var th = $('thread'), sc = $('screen');
    if (th) th.scrollTop = th.scrollHeight;
    if (sc) sc.scrollTop = sc.scrollHeight;
  }
  function paintScreen(force) {
    var sc = $('screen'); if (!sc) return;
    var key = V.screenKey(S), html = V.screen(S), sameKey = key === painted.screenKey, fresh = force || !sameKey, top;
    if (fresh) {
      top = sameKey ? sc.scrollTop : 0;
      if (mapHost && mapHost.parentNode) mapHost.parentNode.removeChild(mapHost);
      detachHosts();
      sc.innerHTML = html;
      setAttr(sc, 'data-screen', key);
      sc.scrollTop = top;
    } else if (html !== painted.screen) {
      top = sc.scrollTop;
      morphInto(sc, html);
      if (sc.scrollTop !== top) sc.scrollTop = top;
    }
    if (wantTop) { sc.scrollTop = 0; wantTop = false; }
    painted.screenKey = key; painted.screen = html;
    mountMap();
    mountStory();                                            /* V9 · the Night Story studio follows the pane */
    mountArcade();                                           /* V9 · the arcade game follows the page */
    swAfterPaint();                                          /* V8 · a gesture in progress keeps its frame; a new card starts clean */
    swNudgeAfterPaint();                                     /* V8 wave 2 · the deck's one first-time hint */
    railAfterPaint(fresh);                                   /* V8 · the reward that matters is in view */
    var sig = '';
    if (S.page && S.page.id === 'thread') { var chat = L.byId(S.chats, S.page.chatId); sig = S.page.chatId + ':' + (chat ? chat.messages.length : 0); }
    if (sig && (fresh || sig !== painted.thread)) scrollThreadEnd();
    painted.thread = sig;
  }
  function paintSheet(force) {
    var layer = $('sheet-layer'); if (!layer) return;
    var id = S.sheet ? S.sheet.id : '', step = S.sheet && S.sheet.step ? S.sheet.step : '', html = V.sheet(S), was = painted.sheetId;
    if (id && !was) { var a = doc.activeElement; opener = a && a !== doc.body && root.contains(a) ? a : (actEl && root.contains(actEl) ? actEl : null); }
    if (force || id !== was) layer.innerHTML = html;
    else if (html !== painted.sheet) morphInto(layer, html);
    if (id && (id !== was || step !== painted.sheetStep)) {
      var inp = $('code-input'), sheetEl = $('sheet');
      if (inp) { focusQuiet(inp); try { inp.select(); } catch (e) { /* not selectable */ } }
      else if (sheetEl && id !== was) { sheetEl.setAttribute('tabindex', '-1'); focusQuiet(sheetEl); }
    }
    if (!id && was) {
      if (opener && root.contains(opener)) focusQuiet(opener);
      else if (doc.activeElement && doc.activeElement !== doc.body && !root.contains(doc.activeElement)) { /* focus is outside the app: leave it */ }
      opener = null;
    }
    painted.sheetId = id; painted.sheetStep = step; painted.sheet = html;
  }
  function paintRegion(id, key, html, force, outright) {
    var el = $(id); if (!el) return;
    if (!force && html === painted[key]) return;
    if (force || outright || painted[key] == null) el.innerHTML = html; else morphInto(el, html);
    painted[key] = html;
  }
  function paintNow(force) {
    var app = $('banda-app');
    if (!app) { paintApp(); app = $('banda-app'); force = true; }
    setAttr(app, 'data-theme', S.theme); setAttr(app, 'data-festival', S.festival); setAttr(app, 'data-mode', S.mode);
    setAttr(app, 'data-age', S.age); setAttr(app, 'data-gender', S.gender); setAttr(app, 'data-motion', S.motion === 'reduced' ? 'reduced' : 'full');
    var ps = $('phone-screen');
    setFlag(ps, 'data-has-page', !!S.page); setFlag(ps, 'data-has-sheet', !!S.sheet);
    paintRegion('stagebar', 'stagebar', V.stagebar(S), force);
    paintRegion('statusbar', 'statusbar', V.statusbar(S), force);      /* V10 · the clock follows the festival (18:40 on Beach, Please!, 22:20 on NIBIRU) */
    paintScreen(force);
    var dock = $('dock'); setAttr(dock, 'data-mode', S.mode);
    paintRegion('dock', 'dock', V.dock(S), force);
    paintSheet(force);
    paintRegion('toast-layer', 'toast', V.toast(S), force, true);
    var note = $('stage-note'), text = L.fest(S.festival).stageNote || '';
    if (note && painted.note !== text) { note.textContent = text; painted.note = text; measure(); }
    /* V10 SEAM · every extension hears the end of a paint: { key, prevKey, fresh (the screen was rebuilt outright), sheet, prevSheet, force } */
    var info = { key: painted.screenKey, prevKey: extSeen.key, fresh: painted.screenKey !== extSeen.key || !!force, sheet: painted.sheetId, prevSheet: extSeen.sheet, force: !!force };
    extSeen.key = info.key; extSeen.sheet = info.sheet;
    extCall('afterPaint', info);
  }
  /* The one entry point after any change. force = repaint every region outright (BANDA.set, reset). */
  function render(force) {
    if (rendering) { renderAgain = true; return; }
    rendering = true;
    try {
      var guard = 0;
      do { renderAgain = false; syncTimers(); paintNow(force); force = false; } while (renderAgain && ++guard < 4);
    } finally { rendering = false; }
  }

  /* =====================================================================================================
     THE PHONE SCALE  (--phone-scale = min(1, free height / 852, free width / 393); the bar and the note are measured)
     ===================================================================================================== */
  function px(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function outerH(el) {
    if (!el) return 0;
    var cs = W.getComputedStyle(el);
    if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') return 0;
    return el.offsetHeight + px(cs.marginTop) + px(cs.marginBottom);
  }
  var lastScale = null;
  function measure() {
    var app = $('banda-app'), stage = $('stage'), wrap = $('phone-wrap'), bar = $('stagebar'), note = $('stage-note');
    if (!app || !stage) return;
    var vw = doc.documentElement.clientWidth || W.innerWidth || 0, vh = W.innerHeight || doc.documentElement.clientHeight || 0;
    if (!vw || !vh) return;
    var a = W.getComputedStyle(app), s = W.getComputedStyle(stage), w = wrap ? W.getComputedStyle(wrap) : null;
    var hBar = outerH(bar), hNote = outerH(note), gap = px(s.rowGap);
    var gaps = /flex|grid/.test(s.display) ? gap * ((hBar ? 1 : 0) + (hNote ? 1 : 0)) : 0;
    var usedH = px(a.paddingTop) + px(a.paddingBottom) + px(s.paddingTop) + px(s.paddingBottom) + px(s.marginTop) + px(s.marginBottom) + hBar + hNote + gaps +
      (w ? px(w.marginTop) + px(w.marginBottom) + px(w.paddingTop) + px(w.paddingBottom) : 0);
    var usedW = px(a.paddingLeft) + px(a.paddingRight) + px(s.paddingLeft) + px(s.paddingRight) +
      (w ? px(w.marginLeft) + px(w.marginRight) + px(w.paddingLeft) + px(w.paddingRight) : 0);
    var scale = Math.min(1, (vh - usedH) / PHONE_H, (vw - usedW) / PHONE_W);
    /* CREW · on a real phone (or the iOS app) the phone IS the screen: no frame, no scaling */
    if (doc.documentElement.classList.contains('banda-device')) { app.style.setProperty('--phone-scale', '1'); if (lastScale !== 1) { lastScale = 1; if (mapShown) mapCall('resize'); } return; }
    scale = Math.max(0.25, Math.floor(scale * 1000) / 1000);
    app.style.setProperty('--phone-scale', String(scale));
    /* One correction pass against the real layout: whatever the stylesheet adds around the phone (a bezel, a shadow margin), the note must still be on the page. */
    if (note && scale > 0.25) {
      var over = note.getBoundingClientRect().bottom + px(s.paddingBottom) + px(a.paddingBottom) - vh;
      if (over > 0.5 && over < vh) {
        scale = Math.max(0.25, Math.floor((scale - over / PHONE_H) * 1000) / 1000);
        app.style.setProperty('--phone-scale', String(scale));
      }
    }
    if (scale !== lastScale) { lastScale = scale; if (mapShown) mapCall('resize'); }
  }

  /* =====================================================================================================
     STATE HELPERS
     ===================================================================================================== */
  /* Every timer dies with the state it was started for. */
  function replaceState(next) {
    cancelAll();
    toastQueue = []; replyTurn = {}; lastRemoved = null;
    swAbort(); rail = null; if (railAnim) { railAnim.stop(); railAnim = null; }      /* V8 · a gesture dies with the state it started in */
    if (nudge) { nudge.stop(); nudge = null; dropStyle(swTop()); }
    destroyArcade();                                         /* V9 · a game dies with the state it was started in */
    next.motion = S.motion;                                  /* the Motion choice outlives a sign-in, a sign-out and an age switch */
    S = next;
    extCall('onReplace');                                    /* V10 SEAM · an extension drops what belonged to the old state */
  }
  function closeSheet() {
    var sh = S.sheet; if (!sh) return;
    S.sheet = null;
    if (sh.id === 'place' && S.map.selected === sh.markerId && S.map.route !== sh.markerId) { S.map.selected = null; mapCall('select', null); }
  }
  function openPage(p) {
    var cur = S.page;
    if (cur) p.from = cur;
    S.page = p;
  }
  function samePage(a, b) { return !!a && !!b && a.id === b.id && a.chatId === b.chatId && a.crewId === b.crewId && a.game === b.game && a.pageId === b.pageId; }

  function entryToast() { toast(fmt(D.entry.toast, { n: S.going.length })); }
  function signIn() {
    if (S.pending) settlePending(true);
    var orders = S.orders.slice(), best = null;
    orders.forEach(function (o) { if (o.kind === 'pass') { var t = L.tierById(o.id); if (!best || t.rank > best.rank) best = t; } });
    replaceState(L.initialState({ festival: S.festival, theme: S.theme, gender: S.gender, age: S.age, mode: 'in' }));
    S.orders = orders;
    if (best && best.rank > L.tierById(S.tier).rank) S.tier = best.id;
    if (L.isMinor(S)) entryToast(); else S.sheet = { id: 'interests', first: true };      /* an Under 18 band goes straight in (My interests stays in Me) */
    mapSync(false); storySync();
  }

  /* The guardian said yes (or the request is overtaken): apply what was waiting. */
  function settlePending(silent) {
    var p = S.pending; if (!p) return;
    S.pending = null;
    cancel('guardian');
    if (p.kind === 'order') S.orders.forEach(function (o) { if (o.pending) delete o.pending; });
    else if (p.kind === 'upgrade' && p.tier) S.tier = p.tier;
    else if (p.kind === 'topup' && p.amount) S.balance += p.amount;
    if (silent) return;
    if (S.sheet && (S.sheet.id === 'asked' || (S.sheet.id === 'checkout' && S.sheet.step === 'done'))) closeSheet();
    toast(D.guardian.approvedToast);
  }
  function askGuardian(pending) {
    if (S.pending) settlePending(true);
    S.pending = pending;
  }

  /* Completing a task: once only; XP and one toast. V8: a level reached credits nothing by itself, it makes that level's tile ready
     (the toast names the reward that now waits for a tap); lei arrive only through claim-tier. Returns true when it was newly completed. */
  function completeTask(id) {
    var task = L.byId(D.tasks.list, id);
    if (!task || S.mode !== 'in' || has(S.tasksDone, id)) return false;
    var before = L.levelOf(S.xp).level;
    S.tasksDone.push(id);
    S.xp += task.xp;
    var after = L.levelOf(S.xp).level, top = after > before ? L.passLevel(after) : null;
    if (top) toast(fmt(D.tasks.levelToast, { n: top.level, reward: L.rewardOf(top, S).short }), false, 'trophy');
    else toast(fmt(D.tasks.doneToast, { xp: task.xp, task: task.title }));
    return true;
  }

  /* =====================================================================================================
     V8 · TWEEN  (one eased run; the duration is divided by BANDA.config.speed and is zero in reduced motion, where it ends at once)
     ===================================================================================================== */
  function nowMs() { return W.performance && typeof W.performance.now === 'function' ? W.performance.now() : Date.now(); }
  function nextFrame(fn) { if (typeof W.requestAnimationFrame === 'function') W.requestAnimationFrame(fn); else setTimeout(fn, 16); }
  /* onFrame(k) gets 0..1 and always a last call with 1; then onDone runs once. A timer backs the frames up, so the end never depends on them. */
  function tween(ms, onFrame, onDone) {
    var dur = S.motion === 'reduced' ? 0 : delay(ms), t0 = nowMs(), guard = 0;
    var h = { over: false, stop: function () { h.over = true; clearTimeout(guard); } };
    function finish() { if (h.over) return; h.over = true; clearTimeout(guard); onFrame(1); if (onDone) onDone(); }
    function frame() { if (h.over) return; var k = (nowMs() - t0) / dur; if (k >= 1) finish(); else { onFrame(k); nextFrame(frame); } }
    if (dur <= 0) { finish(); return h; }
    guard = setTimeout(finish, dur + 40);
    nextFrame(frame);
    return h;
  }
  /* Screen pixels per phone pixel (the phone is drawn at --phone-scale). */
  function phoneScale() {
    var el = $('phone-screen'), w = el ? el.offsetWidth : 0, r = el ? el.getBoundingClientRect().width : 0;
    return w > 0 && r > 0 ? r / w : 1;
  }
  /* The one click that follows a real drag is swallowed (it would open the person sheet or claim the tile under the pointer). */
  var eatNext = false;
  function eatClick() { eatNext = true; setTimeout(function () { eatNext = false; }, 0); }

  /* =====================================================================================================
     V8 · SOLO SWIPE  (contract section 3). sw = the gesture: the card's id, the pointer, the current offsets in phone px.
     ===================================================================================================== */
  var sw = { id: null, pointer: null, dragging: false, busy: false, dx: 0, dy: 0, x0: 0, y0: 0, scale: 1, samples: [], anim: null };
  function r2(n) { return Math.round(n * 100) / 100; }
  function swTop() { var el = $('person'); return el && el.hasAttribute('data-swipe-card') ? el : null; }
  function swEl() { var el = swTop(); return el && sw.id != null && el.getAttribute('data-id') === sw.id ? el : null; }
  /* Is the People deck the thing on screen (no page, no sheet, an adult band with two saved sets)? */
  function swReady() { return S.mode === 'in' && !S.page && !S.sheet && S.tab === 'discover' && S.discover.pane !== 'crews' && discOpen() && L.discoverReady(S); }
  /* V9 · THE GATE'S ONE QUESTION. Everything stranger-facing (the deck, its swipe and keys, like, pass, a person, the Crews list, a crew, a member, a match)
     runs only for an 18+ band that has opted in. */
  function discOpen() { return S.mode === 'in' && L.discoverState(S) === 'open'; }
  function gateClear() { S.discover.consent = false; S.discover.gateHint = false; }      /* the tick never outlives the visit that made it */
  function swValues(dx) {
    var k = Math.min(1, Math.abs(dx) / SW_COMMIT);
    return { rot: dx / 22, like: dx > 0 ? k : 0, pass: dx < 0 ? k : 0, peek: 0.95 + 0.05 * k };
  }
  /* Writes one frame onto the live nodes: the card, its two stamps, the peek card. Called per pointer move, per animation frame and after a repaint. */
  function swApply(dx, dy) {
    sw.dx = dx; sw.dy = dy;
    var el = swEl(); if (!el) return;
    var v = swValues(dx), like = el.querySelector('[data-swipe-stamp="like"]'), pass = el.querySelector('[data-swipe-stamp="pass"]'), peek = $('person-peek');
    el.style.transform = 'translate3d(' + r2(dx) + 'px, ' + r2(dy * 0.18) + 'px, 0) rotate(' + r2(v.rot) + 'deg)';
    if (dx > 0) setAttr(el, 'data-swipe-dir', 'like'); else if (dx < 0) setAttr(el, 'data-swipe-dir', 'pass'); else if (el.hasAttribute('data-swipe-dir')) el.removeAttribute('data-swipe-dir');
    if (el.classList.contains('is-dragging') !== sw.dragging) el.classList.toggle('is-dragging', sw.dragging);
    if (like) like.style.opacity = String(r2(v.like));
    if (pass) pass.style.opacity = String(r2(v.pass));
    if (peek) peek.style.transform = 'scale(' + Math.round(v.peek * 1000) / 1000 + ')';
  }
  /* Removes an inline style completely. Reading the attribute first matters: Chromium keeps a style written through .style lazy, and removing
     an attribute it has not serialised yet leaves style="" behind. */
  function dropStyle(el) { if (el && el.getAttribute('style') != null) el.removeAttribute('style'); }
  /* Back to the markup's own rest state: no inline style, no direction, no dragging class. */
  function swClear() {
    var el = swTop();
    if (el) {
      dropStyle(el); el.removeAttribute('data-swipe-dir');
      if (el.classList.contains('is-dragging')) el.classList.remove('is-dragging');
      Array.prototype.forEach.call(el.querySelectorAll('[data-swipe-stamp]'), dropStyle);
    }
    dropStyle($('person-peek'));
  }
  function swForget() {
    if (sw.anim) sw.anim.stop();
    sw.anim = null; sw.busy = false; sw.dragging = false; sw.pointer = null; sw.id = null; sw.samples = []; sw.dx = 0; sw.dy = 0;
  }
  function swAbort() { var live = sw.dragging || sw.busy; swForget(); if (live) swClear(); }
  function backOut(k) { var c = 1.4, q = k - 1; return 1 + (c + 1) * q * q * q + c * q * q; }      /* a small overshoot: the card springs */
  /* THE ONE COMMIT PATH (a released drag, the two buttons, the arrow keys): the card flies off, then the existing action runs.
     Returns false when it cannot start (a card is already in flight, or that person is not the top card). */
  function swCommit(dir, id) {
    var el = swTop();
    if (sw.busy || !el || el.getAttribute('data-id') !== id) return false;
    swNudgeStop();
    var fromX = sw.id === id ? sw.dx : 0, fromY = sw.id === id ? sw.dy : 0, to = dir === 'like' ? SW_FLY : -SW_FLY, rest = !fromX;
    sw.id = id; sw.dragging = false; sw.pointer = null; sw.busy = true;
    var h = tween(SW_FLY_MS, function (k) { var e = rest ? k * k : k * (2 - k); swApply(fromX + (to - fromX) * e, fromY); }, function () {
      swForget();
      if (dir === 'like') likeNow({ id: id }); else passNow({ id: id });
      render();
      var top = swTop(); if (top && (top.hasAttribute('style') || top.hasAttribute('data-swipe-dir'))) swClear();      /* the action changed nothing: the card comes home */
    });
    sw.anim = h.over ? null : h;
    return true;
  }
  function swBack() {
    var fromX = sw.dx, fromY = sw.dy;
    sw.dragging = false; sw.pointer = null; sw.busy = true;
    var h = tween(SW_BACK_MS, function (k) { var e = backOut(k); swApply(fromX * (1 - e), fromY * (1 - e)); }, function () { swForget(); swClear(); });
    sw.anim = h.over ? null : h;
  }
  /* After every screen paint: the morph removes what the markup does not carry, so a live gesture writes its frame again. */
  function swAfterPaint() {
    if (!sw.dragging && !sw.anim) return;
    if (sw.dragging && (!swEl() || !swReady())) { swAbort(); return; }      /* the card left the screen under the finger */
    swApply(sw.dx, sw.dy);
  }
  /* V8 wave 2 · THE FIRST-TIME NUDGE. The first time the People deck is on screen after sign-in (full motion only) the top card leans about 14 px to the
     right and comes back, once. It is not a gesture: sw stays idle (busy false), a press cancels it at once and the drag starts normally, and no inline
     style is left behind. S.discover.hinted remembers it. */
  var NUDGE_PX = 14, NUDGE_MS = 450, NUDGE_WAIT_MS = 400, nudge = null;
  function swNudgeStop() {
    cancel('sw-nudge');
    if (!nudge) return;
    nudge.stop(); nudge = null;
    if (!sw.dragging && !sw.busy) dropStyle(swTop());
  }
  function swNudge() {
    if (S.discover.hinted || nudge) return;
    if (S.motion === 'reduced') { S.discover.hinted = true; return; }
    var el = swTop();
    if (!el || !swReady()) return;                           /* not on screen now: the next time the deck is painted it is armed again */
    S.discover.hinted = true;
    if (sw.pointer != null || sw.dragging || sw.busy) return;      /* a finger is already on the card: it needs no hint */
    var id = el.getAttribute('data-id');
    var h = tween(NUDGE_MS, function (k) {
      var top = swTop(); if (!top || top.getAttribute('data-id') !== id || sw.dragging || sw.busy) return;
      var x = NUDGE_PX * Math.sin(Math.PI * k);
      top.style.transform = 'translate3d(' + r2(x) + 'px, 0, 0) rotate(' + r2(x / 22) + 'deg)';
    }, function () { nudge = null; if (!sw.dragging && !sw.busy) dropStyle(swTop()); });
    nudge = h.over ? null : h;
  }
  /* After a paint: arm the nudge once the deck is really on screen (a short wait, so it is seen after the screen has settled). */
  function swNudgeAfterPaint() {
    if (S.discover.hinted || nudge || timers['sw-nudge'] || !swReady() || !swTop()) return;
    if (S.motion === 'reduced') { S.discover.hinted = true; return; }
    arm('sw-nudge', NUDGE_WAIT_MS, swNudge);
  }
  function swState() {
    var el = swTop(), v = swValues(sw.dx);
    return { id: el ? el.getAttribute('data-id') : null, dragging: !!sw.dragging, dx: r2(sw.dx), dy: r2(sw.dy), rot: r2(v.rot), like: r2(v.like), pass: r2(v.pass),
             peek: Math.round(v.peek * 1000) / 1000, busy: !!sw.busy };
  }

  /* =====================================================================================================
     V8 · THE BATTLE PASS RAIL  (#bp-track: mouse drag and wheel scroll it sideways; after a change the tile that matters is in view)
     ===================================================================================================== */
  var rail = null, railAnim = null;
  function railMove(e) {
    var tr = $('bp-track'); if (!tr) { rail = null; return; }
    if (e.pointerType === 'mouse' && e.buttons === 0) { railEnd(false); return; }
    var dx = (e.clientX - rail.x0) / rail.scale;
    if (!rail.moved) {
      if (Math.abs(dx) < SW_START) return;
      rail.moved = true;
      tr.classList.add('is-dragging');
      try { tr.setPointerCapture(e.pointerId); } catch (err) { /* the document still hears the pointer */ }
    }
    tr.scrollLeft = rail.left0 - dx;
    if (e.cancelable) e.preventDefault();
  }
  function railEnd(click) {
    var tr = $('bp-track'), moved = !!rail && rail.moved;
    rail = null;
    if (tr) tr.classList.remove('is-dragging');
    if (moved && click) eatClick();
  }
  /* On entering the pane and whenever the level or the claimed set changed (never on an unrelated repaint, never while the user drags the rail):
     the first ready tile, else the next one, becomes the second tile in view, so what was earned sits beside what comes next. */
  function railAfterPaint(fresh) {
    var tr = $('bp-track');
    if (!tr) { painted.rail = null; return; }
    var sig = L.levelOf(S.xp).level + '|' + S.claimed.join(',') + '|' + S.age;
    if (!fresh && sig === painted.rail) return;
    var first = fresh || painted.rail == null;
    painted.rail = sig;
    if (rail && rail.moved) return;
    var target = tr.querySelector('.bp-tier.is-ready') || tr.querySelector('.bp-tier.is-next'); if (!target) return;
    var sc = phoneScale(), box = tr.getBoundingClientRect(), b = target.getBoundingClientRect(), cs = W.getComputedStyle(tr);
    var cur = tr.scrollLeft, x = (b.left - box.left) / sc + cur, step = b.width / sc + px(cs.columnGap);
    var want = Math.max(0, Math.min(tr.scrollWidth - tr.clientWidth, Math.round(x - px(cs.paddingLeft) - step)));
    if (railAnim) { railAnim.stop(); railAnim = null; }
    if (Math.abs(want - cur) < 2) return;
    if (first) { tr.scrollLeft = want; return; }
    var h = tween(RAIL_MS, function (k) { var el = $('bp-track'); if (el) el.scrollLeft = cur + (want - cur) * k * (2 - k); }, function () { railAnim = null; });
    railAnim = h.over ? null : h;
  }

  /* ---------- timed steps ---------- */
  function lyricTick() {
    var ly = S.games.lyric;
    ly.left = Math.max(0, (ly.left == null ? D.games.lyric.seconds : ly.left) - 1);
    if (ly.left <= 0) ly.picked = -1;                     /* time is up: counts as a wrong pick */
  }
  function lyricNext() {
    var ly = S.games.lyric, Y = D.games.lyric;
    if (ly.q + 1 < Y.questions.length) { ly.q += 1; ly.picked = null; ly.left = Y.seconds; }
    else { ly.step = 'result'; ly.picked = null; ly.left = null; ly.last = ly.score; completeTask('lyric'); }
  }
  function shareDone() {
    var sh = S.sheet, t = sh ? L.byId(D.story.targets, sh.busy) : null;
    closeSheet();
    if (t) toast(t.done);
  }

  /* ---------- chats ---------- */
  function chatById(id) { return L.byId(S.chats, id); }
  /* V10 fix S-3b · the members of a group who are part of a Group Match chat: the ones who did not keep Discover off (amendments A6, A17). */
  function visibleOf(crew) { return ((crew && crew.members) || []).filter(function (m) { return m && m.discover !== false; }); }
  function otherMembers(chat) {
    if (chat.kind === 'crew') { return visibleOf(L.crewById(chat.withId)); }
    if (chat.kind === 'person') return [{ id: chat.withId }];
    return L.myCrew(S).members.filter(function (m) { return m.id !== 'me'; });
  }
  /* The other side's next scripted line: a crew's replies in turn, a person's replies, or the generic ones. */
  function nextReply(chat, short) {
    var i = replyTurn[chat.id] || 0, who = otherMembers(chat), from = who.length ? who[i % who.length].id : undefined, list, r;
    replyTurn[chat.id] = i + 1;
    if (!short && chat.kind === 'crew') {
      var c = L.crewById(chat.withId); list = c && c.replies;
      if (list && list.length) { r = list[i % list.length]; return { type: 'in', from: r.from, text: r.text }; }
    }
    if (!short && chat.kind === 'person') {
      var p = L.personById(chat.withId); list = p && p.replies;
      if (list && list.length) return { type: 'in', from: p.id, text: list[i % list.length] };
    }
    list = D.chats.replies;
    return { type: 'in', from: from, text: list[i % list.length] };
  }
  function addChat(chat) { if (!chatById(chat.id)) S.chats.unshift(chat); }

  /* =====================================================================================================
     ACTIONS  (contract section 5). Each gets { value, id, kind, el }; a returned function runs after the repaint.
     ===================================================================================================== */
  /* V10 fix Z-1 · the table inherits nothing: a name like 'hasOwnProperty', 'toString' or 'constructor' is not an action (act() answers false, as for any unknown name). */
  var A = Object.create(null);

  /* ---------- stage bar ---------- */
  /* V10 · THE FESTIVAL SWITCH (contract V10 7.2). The account survives; what belongs to ONE festival is put away and the other festival's comes out:
     the Going list (S.goingBy), the chats and the Discover marks (S.festBy: a chat names that festival's acts). L.useFestival repoints the data, Lineup opens on
     the new today with no filter, and anything on screen that points at the other festival's sets or chats is closed. */
  function seedChats() { return S.mode === 'in' ? JSON.parse(JSON.stringify(L.isMinor(S) ? D.seedChats.minor : D.seedChats.adult)) : []; }
  function prunePages(drop) {
    var keep = [], pg = S.page, i;
    while (pg) { if (!drop(pg)) keep.push(pg); pg = pg.from; }
    for (i = keep.length - 1, pg = null; i >= 0; i--) { keep[i].from = pg; if (!pg) delete keep[i].from; pg = keep[i]; }
    S.page = pg;
  }
  /* The map reads a marker's NIBIRU name when the festival is set: after an age switch inside NIBIRU mode the names are read again. */
  function mapNames() { if (map && S.festival === 'nb') { mapCall('setFestival', 'bp'); mapCall('setFestival', 'nb'); } }
  function switchFestival(v) {
    v = v === 'nb' ? 'nb' : 'bp';
    var old = S.festival; if (v === old) return false;
    if (!S.goingBy) S.goingBy = {};
    if (!S.festBy) S.festBy = {};
    S.goingBy[old] = S.going;
    Object.keys(S.discover.crews).forEach(function (id) { if (S.discover.crews[id] === 'sent') delete S.discover.crews[id]; });      /* a request still in the air is withdrawn (its timer dies below) */
    S.festBy[old] = { chats: S.chats, seen: S.discover.seen, liked: S.discover.liked, crews: S.discover.crews, reported: S.discover.reported || [] };
    cancelAll();                                           /* the state survives; syncTimers re-arms what it still needs */
    swAbort(); replyTurn = {}; lastRemoved = null;
    if (S.toast && S.toast.undo) { S.toast = null; toastQueue = []; }      /* an Undo of the other festival's set has nothing to undo here */
    S.festival = v;
    L.useFestival(v, S.age);
    S.going = S.goingBy[v] || (S.goingBy[v] = S.mode === 'in' ? L.defaultPlan(S.age) : []);
    var b = S.festBy[v] || { chats: seedChats(), seen: [], liked: [], crews: {}, reported: [] };
    delete S.festBy[v];
    S.chats = b.chats; S.discover.seen = b.seen; S.discover.liked = b.liked; S.discover.crews = b.crews; S.discover.reported = b.reported;
    S.lineup.day = D.today; S.lineup.stage = 'all'; S.lineup.hour = 'all';
    if (S.sheet && (S.sheet.id === 'artist' || S.sheet.id === 'filter' || S.sheet.id === 'matched' || S.sheet.id === 'mutual')) closeSheet();
    prunePages(function (pg) { return pg.id === 'thread' && !chatById(pg.chatId); });
    mapCall('setFestival', v); mapCall('setLive', L.liveStages()); mapCall('setGoing', goingStages());
    storyCall('setFestival', v); storyCall('setFacts', L.storyFacts(S)); arcadeCall('setFestival', v);
    return true;
  }
  A['set-festival'] = function (p) { switchFestival(p.value === 'nb' ? 'nb' : 'bp'); };
  A['set-theme'] = function (p) {
    var v = p.value === 'light' ? 'light' : 'dark'; if (v === S.theme) return;
    S.theme = v; mapCall('setTheme', v); storyCall('setTheme', v); arcadeCall('setTheme', v);
  };
  A['set-gender'] = function (p) {
    var v = p.value === 'f' ? 'f' : 'm'; if (v === S.gender) return;
    S.gender = v;
    if (S.show !== 'both') S.show = L.showDefault(v);
    seenReset();
  };
  A['set-age'] = function (p) {
    var v = p.value === 'minor' ? 'minor' : 'adult'; if (v === S.age) return;
    if (S.mode !== 'in') {                                    /* a guest: the band only; V10 · the sets an Under 18 band may see follow at once */
      S.age = v; cancelAll(); L.useFestival(S.festival, v);
      if (S.lineup.stage !== 'all' && !L.byId(L.stagesOn(), S.lineup.stage)) S.lineup.stage = 'all';
      if (S.sheet && S.sheet.id === 'artist' && !L.setById(S.sheet.setId)) closeSheet();
      mapCall('setLive', L.liveStages()); mapNames();
      return;
    }
    var tab = S.tab, view = S.lineup.view, day = S.lineup.day;
    closeSheet();
    replaceState(L.initialState({ festival: S.festival, theme: S.theme, gender: S.gender, age: v, mode: 'in' }));
    S.tab = tab; S.lineup.view = view; S.lineup.day = L.dayById(day) ? day : D.today;
    mapSync(false); mapNames(); storySync();
    var who = L.me(S);
    toast(fmt(v === 'minor' ? D.entry.minorToast : D.entry.adultToast, { name: who.name, age: who.age }));
  };
  A['set-motion'] = function (p) {
    var v = p.value === 'reduced' ? 'reduced' : p.value === 'full' ? 'full' : (S.motion === 'reduced' ? 'full' : 'reduced');
    if (v === S.motion) return;
    S.motion = v; mapCall('setMotion', v); storyCall('setMotion', v); arcadeCall('setMotion', v);
  };
  A.reset = function () {
    replaceState(L.initialState());
    S.motion = MOTION_DEFAULT;                               /* V9 · Reset returns to motion on */
    mapSync(true); storySync();
    wantTop = true;
    return function () { render(true); measure(); };
  };

  /* ---------- navigation ---------- */
  A.tab = function (p) {
    var v = String(p.value || '');
    if (!has(S.mode === 'in' ? IN_TABS : GUEST_TABS, v)) return;
    closeSheet();
    gateClear();                                             /* V9 · leaving (or re-entering) the gate unticks its box */
    S.page = null; S.tab = v; wantTop = true;
  };
  A.back = function () { if (!S.page) return; closeSheet(); S.page = S.page.from || null; };
  A['open-me'] = function () { if (S.mode !== 'in') return; closeSheet(); gateClear(); S.page = { id: 'me' }; };
  A['open-tickets'] = function (p) {
    var seg = p.value === 'camping' || p.value === 'pass' ? p.value : null;
    closeSheet();
    if (seg && S.tickets.seg !== seg) { S.tickets.seg = seg; S.cart = null; }
    if (S.mode !== 'in') { S.page = null; S.tab = 'tickets'; wantTop = true; return; }
    if (!(S.page && S.page.id === 'tickets')) openPage({ id: 'tickets' });
  };
  A['open-page'] = function (p) {
    if (!L.byId(D.pages, p.value)) return;
    closeSheet();
    var pg = { id: 'info', pageId: p.value };
    if (!samePage(S.page, pg)) openPage(pg);
  };
  A['open-game'] = function (p) {
    if (S.mode !== 'in' || !(L.byId(D.games.list, p.value) || L.arcadeById(p.value))) return;      /* V9 · the four arcade ids open the arcade page */
    closeSheet();
    if (p.value === 'lyric') { S.games.lyric = { step: 'start', q: 0, score: 0, picked: null, left: null, last: S.games.lyric.last }; cancel('lyric-tick'); cancel('lyric-next'); }
    var pg = { id: 'game', game: p.value };
    if (!samePage(S.page, pg)) openPage(pg);
  };
  A['open-chat'] = function (p) {
    var chat = chatById(p.id); if (!chat) return;
    if (chat.kind !== 'mine' && !L.can(S, 'strangers')) return;
    closeSheet();
    chat.unread = false;
    var pg = { id: 'thread', chatId: chat.id };
    if (!samePage(S.page, pg)) openPage(pg);
  };
  A['open-crew'] = function (p) {
    if (!L.crewById(p.id) || !discOpen()) return;
    closeSheet();
    var pg = { id: 'crew', crewId: p.id };
    if (!samePage(S.page, pg)) openPage(pg);
  };
  A['sign-out'] = function () {
    replaceState(L.initialState({ festival: S.festival, theme: S.theme, gender: S.gender, age: S.age }));
    mapSync(false); storySync();
    toast(D.meCopy.signedOutToast);
    wantTop = true;
  };
  A['close-sheet'] = function () { closeSheet(); };

  /* ---------- scan ---------- */
  A.scan = function () { if (S.mode === 'in') return; closeSheet(); cancel('scan'); cancel('found'); S.sheet = { id: 'scan', step: 'scanning' }; };
  A['scan-code'] = function () { if (S.mode === 'in') return; closeSheet(); cancel('scan'); cancel('found'); S.sheet = { id: 'scan', step: 'code' }; };
  A['code-submit'] = function (p) {
    if (S.mode === 'in' || !S.sheet || S.sheet.id !== 'scan' || S.sheet.step !== 'code') return;
    var inp = $('code-input'), typed = p.text != null ? String(p.text) : inp ? inp.value : '', code = typed.trim().toUpperCase();
    var ok = false;
    try { ok = new RegExp(D.entry.pattern).test(code); } catch (e) { ok = false; }
    if (!ok) { S.sheet.error = true; S.sheet.code = typed; return; }
    S.age = code.indexOf('U18') >= 0 ? 'minor' : 'adult';
    S.sheet = { id: 'scan', step: 'found' };
  };
  A.hobby = function (p) { if (L.byId(D.hobbies, p.value)) toggle(S.hobbies, p.value); };
  A['interests-done'] = function () {
    var first = !!(S.sheet && S.sheet.id === 'interests' && S.sheet.first);
    closeSheet();
    if (first) entryToast();
  };

  /* ---------- lineup and calendar ---------- */
  A['lineup-view'] = function (p) { S.lineup.view = p.value === 'calendar' && S.mode === 'in' ? 'calendar' : 'schedule'; };
  A.day = function (p) { if (L.dayById(p.value)) S.lineup.day = p.value; };
  A['open-filter'] = function (p) { S.sheet = { id: 'filter', kind: p.value === 'hour' ? 'hour' : 'stage' }; };
  A['set-filter'] = function (p) {
    var kind = p.kind === 'hour' ? 'hour' : 'stage', v = p.value;
    if (v !== 'all' && !(kind === 'stage' ? L.stageById(v) : L.byId(D.hours, v))) return;
    S.lineup[kind] = v; closeSheet();
  };
  A['clear-filters'] = function () { S.lineup.stage = 'all'; S.lineup.hour = 'all'; };
  A.going = function (p) {
    if (S.mode !== 'in' || !L.setById(p.id)) return;
    var added = toggle(S.going, p.id);
    if (S.sheet && S.sheet.id === 'artist') closeSheet();
    if (added) { toast(D.lineup.addedToast); }
    else { lastRemoved = p.id; toast(D.lineup.removedToast, true); }
    mapCall('setGoing', goingStages());
  };
  A.undo = function () {
    if (lastRemoved && L.setById(lastRemoved) && !has(S.going, lastRemoved)) {
      S.going.push(lastRemoved);
      mapCall('setGoing', goingStages());
      toast(D.lineup.addedToast);
    } else { toastQueue = []; cancel('toast'); S.toast = null; }
    lastRemoved = null;
  };
  A['open-artist'] = function (p) { if (L.setById(p.id)) S.sheet = { id: 'artist', setId: p.id }; };
  A['show-stage'] = function (p) {
    var st = L.stageById(p.id), m = st ? L.markerById(st.marker) : null; if (!m) return;
    closeSheet();
    S.page = null; S.tab = 'map';
    S.map.selected = m.id; S.sheet = { id: 'place', markerId: m.id };
    return function () { mapCall('focus', m.id, { silent: true }); };
  };
  A['stage-lineup'] = function (p) {
    if (!L.stageById(p.id)) return;
    closeSheet();
    S.page = null; S.tab = 'lineup'; wantTop = true;
    S.lineup.view = 'schedule'; S.lineup.day = D.today; S.lineup.stage = p.id; S.lineup.hour = 'all';      /* V10 · changed in place: a module keeps its own fields on S.lineup */
  };

  /* ---------- map ---------- */
  A['map-filter'] = function (p) {
    if (!L.catOf(p.value)) return;
    toggle(S.map.filters, p.value);
    mapCall('setFilters', S.map.filters.slice());
  };
  A['open-mapmore'] = function () { closeSheet(); S.sheet = { id: 'mapmore' }; };
  A['map-zoom'] = function (p) { mapCall('zoomBy', p.value === 'out' ? 1 / 1.5 : 1.5); };
  A['map-rotate'] = function () { mapCall('rotateBy', 45); };
  A['map-tilt'] = function () { S.map.tilt = S.map.tilt === 'top' ? '3d' : 'top'; mapCall('setTilt', S.map.tilt); };
  A['map-locate'] = function () { mapCall('locate'); };
  A.route = function (p) {
    var m = L.markerById(p.id); if (!m) return;
    S.map.route = m.id; S.map.selected = m.id;
    mapRoute(m.id);                                        /* V8 · setRoute when the map has it, else showRoute */
    S.sheet = null;                                        /* the destination stays selected, so its pin stays on the map; the pill says the rest (no toast) */
  };
  /* V8 · the pill's cancel button: no route, the destination is deselected. */
  A['route-clear'] = function () {
    var id = S.map.route;
    S.map.route = null;
    mapRoute(null);
    if (S.sheet && S.sheet.id === 'place' && (S.sheet.markerId === id || S.sheet.markerId === S.map.selected)) S.sheet = null;
    if (S.map.selected) { S.map.selected = null; mapCall('select', null); }
  };
  A['map-focus'] = function (p) {
    var m = L.markerById(p.value); if (!m) return;
    closeSheet();
    S.page = null; S.tab = 'map';
    if (!has(S.map.filters, m.cat)) { S.map.filters.push(m.cat); mapCall('setFilters', S.map.filters.slice()); }
    S.map.selected = m.id; S.sheet = { id: 'place', markerId: m.id };
    return function () { mapCall('focus', m.id, { silent: true }); };
  };

  /* ---------- tickets ---------- */
  A['tickets-seg'] = function (p) { S.tickets.seg = p.value === 'camping' ? 'camping' : 'pass'; S.cart = null; };
  A['pick-ticket'] = function (p) {
    var kind = p.kind === 'camping' ? 'camping' : 'pass', item = L.cartItem({ kind: kind, id: p.id, qty: 1 });
    if (!item || item.item.soldOut) return;
    S.cart = S.cart && S.cart.kind === kind && S.cart.id === p.id ? null : { kind: kind, id: p.id, qty: 1 };
  };
  A.checkout = function () { if (L.cartItem(S.cart)) S.sheet = { id: 'checkout' }; };
  A.qty = function (p) { if (S.cart) S.cart.qty = Math.max(1, Math.min(8, (S.cart.qty || 1) + (num(p.value, 0) < 0 ? -1 : 1))); };
  A.pay = function () {
    var c = L.cartItem(S.cart); if (!c || !S.sheet || S.sheet.id !== 'checkout') return;
    var order = { kind: S.cart.kind, id: S.cart.id, qty: c.qty };
    if (L.can(S, 'buy')) S.orders.push(order);
    else {
      askGuardian({ kind: 'order', label: c.item.name + (c.qty > 1 ? ' × ' + c.qty : '') });
      order.pending = true; S.orders.push(order);
    }
    S.sheet = { id: 'checkout', step: 'done' };
    S.cart = null;
  };

  /* ---------- activities ---------- */
  A['act-pane'] = function (p) { if (L.byId(D.activities.panes, p.value)) S.activities.pane = p.value; };
  A.task = function (p) {
    var t = L.byId(D.tasks.list, p.value); if (!t || L.taskDone(t, S)) return;
    if (t.instant) { completeTask(t.id); return; }
    var go = t.go || {};
    if (go.tab) return A.tab({ value: go.tab });
    if (go.pane) { S.activities.pane = go.pane; wantTop = true; return; }
    if (go.game) return A['open-game']({ value: go.game });
  };
  A['open-rewards'] = function () { S.sheet = { id: 'rewards' }; };
  /* V8 · an instant task is one tap: XP up, the meter moves, the level may rise (the toast then names the reward to claim). */
  A['complete-task'] = function (p) {
    var t = L.byId(D.tasks.list, p.value);
    if (t && t.instant && !L.taskDone(t, S)) completeTask(t.id);
  };
  /* V8 · the one source of pass lei. Only a ready tile can be claimed: lei go on the wristband, a perk goes into S.perks (Me lists it). */
  A['claim-tier'] = function (p) {
    var n = num(p.value, 0), x = L.passLevel(n);
    if (!x || S.mode !== 'in' || L.tierState(n, S) !== 'ready') return;
    var r = L.rewardOf(x, S);
    S.claimed.push(n);
    if (r.lei) S.balance += r.lei; else S.perks.push(n);
    cancel('claim-fx');
    S.claimFx = { tier: n, lei: r.lei || 0 };
    toast(r.lei ? fmt(D.pass.claimLeiToast, { n: r.lei, total: S.balance }) : fmt(D.pass.claimPerkToast, { reward: r.short }), false, r.lei ? 'wallet' : 'gift');
  };
  /* V8 · any other tile explains itself in one toast. Never changes the pass. */
  A['tier-info'] = function (p) {
    var n = num(p.value, 0), x = L.passLevel(n); if (!x) return;
    var st = L.tierState(n, S);
    toast(fmt(st === 'claimed' ? D.pass.infoClaimed : st === 'ready' ? D.pass.infoReady : D.pass.infoLocked, { reward: L.rewardOf(x, S).title, n: Math.max(0, x.xp - S.xp) }));
  };
  /* V9 · the studio's own Share button (#story-share) opens the app's share sheet: Post to Instagram · Post to TikTok · Save video to phone. */
  A['open-share'] = function () { if (S.mode === 'in') S.sheet = { id: 'share', busy: null }; };
  A.share = function (p) {
    if (!S.sheet || S.sheet.id !== 'share' || S.sheet.busy || !L.byId(D.story.targets, p.value)) return;
    S.sheet.busy = p.value;
  };
  A['bet-pick'] = function (p) {
    var b = S.games.bet, r = L.byId(D.games.bet.rounds, p.kind);
    if (b.locked || !r || !L.byId(r.options, p.value)) return;
    b.picks[r.id] = p.value;
  };
  A['bet-lock'] = function () {
    var b = S.games.bet;
    if (b.locked || !D.games.bet.rounds.every(function (r) { return b.picks[r.id]; })) return;
    b.locked = true; completeTask('bet');
  };
  A['lyric-start'] = function () {
    cancel('lyric-tick'); cancel('lyric-next');
    S.games.lyric = { step: 'q', q: 0, score: 0, picked: null, left: D.games.lyric.seconds, last: S.games.lyric.last };
  };
  A['lyric-pick'] = function (p) {
    var ly = S.games.lyric, q = D.games.lyric.questions[ly.q], i = num(p.value, -1);
    if (ly.step !== 'q' || ly.picked != null || !q || i < 0 || i >= q.options.length) return;
    ly.picked = i;
    if (i === q.answer) ly.score += 1;
  };
  A['bingo-tick'] = function (p) {
    if (!L.byId(D.games.bingo.squares, p.value)) return;
    toggle(S.games.bingo.ticked, p.value);
    if (L.bingoLines(S.games.bingo.ticked).length) completeTask('bingo');
  };
  A['open-report'] = function (p) { if (!L.markerById(p.value)) return; closeSheet(); S.sheet = { id: 'report', markerId: p.value }; };
  A.report = function (p) {
    var m = L.markerById(p.kind); if (!m || !D.games.radar.levels[p.value]) return;
    S.games.radar.reports[m.id] = p.value;
    closeSheet();
    mapCall('setReports', reportsCopy());
    var xp = completeTask('radar') ? S.toast : null;      /* the thanks first, the XP line right after it */
    toast(D.games.radar.thanks);
    toastAfter(xp);
  };

  /* ---------- chats ---------- */
  A.send = function (p) {
    var chat = chatById(p.id || (S.page && S.page.chatId)); if (!chat) return;
    var inp = $('composer-input'), text = (p.text != null ? String(p.text) : inp ? inp.value : '').trim();
    if (!text) return;
    chat.messages.push({ type: 'out', text: text });
    chat.time = D.now;
    if (inp) { inp.value = ''; }
    arm('reply:' + chat.id, D.chats.replyMs, function () {
      var c = chatById(chat.id); if (c) { c.messages.push(nextReply(c, false)); c.time = D.now; }
    });
    return function () { var again = $('composer-input'); if (again && p.el) focusQuiet(again); };
  };
  /* V8 wave 2 · the suggested first message of a person chat goes out through the normal send path (the chip is offered until you have sent something). */
  A['send-suggest'] = function (p) {
    var chat = chatById(p.id || (S.page && S.page.chatId));
    if (!chat || chat.kind !== 'person' || L.hasOutgoing(chat)) return;
    return A.send({ id: chat.id, text: L.helloFor(chat, S), el: null });
  };
  /* One meetup card per thread, whoever sent it. The card remembers its marker (a tap opens that place on the map) and the other side answers with one fixed line. */
  A.meetup = function (p) {
    var chat = chatById(p.id); if (!chat) return;
    if (chat.messages.some(function (m) { return m.type === 'meetup' && !m.over; })) return;
    var mu = L.meetupFor(chat, S), msg = { type: 'meetup', mine: true, place: mu.place, marker: mu.marker, line: mu.line, going: 1 };
    chat.messages.push(msg);
    chat.time = D.now;
    arm('meet:' + chat.id, D.chats.replyMs, function () {
      var c = chatById(chat.id); if (!c) return;
      var who = otherMembers(c), i = replyTurn[c.id] || 0;
      replyTurn[c.id] = i + 1;
      msg.going = 2;
      c.messages.push({ type: 'in', from: who.length ? who[i % who.length].id : undefined, text: fmt(D.chats.meetupReply, { place: msg.place }) });
      c.time = D.now;
    });
  };
  A['meetup-join'] = function (p) {
    var chat = chatById(p.id), m = chat ? chat.messages[num(p.value, -1)] : null;
    if (m && m.type === 'meetup') m.joined = true;
  };

  /* ---------- discover ---------- */
  /* Also the way in from elsewhere (Chats › Find more crews): it lands on the Discover tab with that pane. */
  A['discover-pane'] = function (p) {
    if (S.mode !== 'in') return;
    if (S.page || S.tab !== 'discover') { if (!L.can(S, 'discover')) return; closeSheet(); gateClear(); S.page = null; S.tab = 'discover'; }
    if (!discOpen()) { wantTop = true; return; }             /* V9 · not opted in: it lands on the gate and changes nothing else */
    S.discover.pane = p.value === 'crews' ? 'crews' : 'people'; wantTop = true;
  };
  /* V9 · THE GATE (contract V9 6.1). Consent is two separate taps in one place: the box, then the button. */
  A['gate-consent'] = function () {
    if (S.mode !== 'in' || L.discoverState(S) !== 'gate') return;
    S.discover.consent = !S.discover.consent; S.discover.gateHint = false;
  };
  A['gate-accept'] = function () {
    if (S.mode !== 'in' || L.discoverState(S) !== 'gate') return;
    if (S.discover.consent !== true) { S.discover.gateHint = true; return; }      /* no tick: the hint, and nothing else changes */
    S.discoverOptIn = true; gateClear();
    closeSheet();
    S.page = null; S.tab = 'discover'; S.discover.pane = 'people'; wantTop = true;
    toast(D.discover.gate.toast, false, 'unlock');
  };
  A['gate-later'] = function () {
    if (S.mode !== 'in') return;
    closeSheet(); gateClear();
    S.page = null; S.tab = 'lineup'; wantTop = true;
  };
  /* The Me switch. Off: hidden at once, the consent is cleared, Discover is the gate again; the chats you already have stay. On while not opted in: it does
     NOT opt in; it closes Me and lands on the gate (consent is given in one place only). value 'on' | 'off'; anything else toggles. */
  A['discover-visible'] = function (p) {
    if (S.mode !== 'in' || L.isMinor(S)) return;
    var open = discOpen(), want = p.value === 'on' ? true : p.value === 'off' ? false : !open;
    if (want === open) return;
    closeSheet(); gateClear();
    if (!want) {
      S.discoverOptIn = false;
      swAbort(); swNudgeStop();
      Object.keys(S.discover.crews).forEach(function (id) { if (S.discover.crews[id] === 'sent') { delete S.discover.crews[id]; cancel('crew:' + id); } });      /* a request still in the air is withdrawn */
      prunePages(function (pg) { return pg.id === 'crew'; });      /* no group page is left under Me */
      toast(D.discover.gate.hiddenToast, false, 'eye_off');
      return;
    }
    S.page = null; S.tab = 'discover'; wantTop = true;
  };
  /* V8 wave 2 · the finished deck starts over: everyone you passed or liked comes back (your likes and chats stay). */
  /* A12 · everyone comes back to the deck except the people you hid and reported */
  function seenReset() { S.discover.seen = (S.discover.reported || []).slice(); }
  A['deck-restart'] = function () { if (discOpen()) { seenReset(); wantTop = true; } };
  A['report-person'] = function (p) {
    var person = L.personById(p.id); if (!person || !discOpen()) return;
    if (!S.discover.reported) S.discover.reported = [];
    if (!has(S.discover.reported, person.id)) S.discover.reported.push(person.id);
    if (!has(S.discover.seen, person.id)) S.discover.seen.push(person.id);
    closeSheet();
    toast(D.discover.reportToast, false, 'shield');
  };
  A['open-show'] = function () { if (discOpen()) S.sheet = { id: 'show' }; };
  A['set-show'] = function (p) {
    if (!discOpen() || (p.value !== 'women' && p.value !== 'men' && p.value !== 'both')) return;
    S.show = p.value; seenReset(); closeSheet();
  };
  A['open-person'] = function (p) { if (L.personById(p.id) && discOpen()) S.sheet = { id: 'person', personId: p.id }; };
  /* V8 · a tap on #pass-btn / #like-btn (or an arrow key) for the card on top of the deck goes through the swipe's commit path: the card flies off
     and then passNow / likeNow runs. While a card is in flight a second press is dropped. Everything else (the person sheet's buttons, BANDA.act
     from a script) acts at once, as in V7. */
  function swFromControl(p) { var el = swTop(); return !!p.el && !!el && el.getAttribute('data-id') === p.id && swReady(); }
  A.pass = function (p) { if (swFromControl(p)) { swCommit('pass', p.id); return; } passNow(p); };
  A.like = function (p) { if (swFromControl(p)) { swCommit('like', p.id); return; } likeNow(p); };
  function passNow(p) {
    if (!L.personById(p.id) || !discOpen()) return;
    if (!has(S.discover.seen, p.id)) S.discover.seen.push(p.id);
    closeSheet();
  }
  function likeNow(p) {
    var person = L.personById(p.id); if (!person || !discOpen()) return;
    if (!has(S.discover.seen, person.id)) S.discover.seen.push(person.id);
    if (!has(S.discover.liked, person.id)) S.discover.liked.push(person.id);
    closeSheet();
    if (person.likesYou) {
      addChat({ id: 'chat_' + person.id, kind: 'person', withId: person.id, unread: true, time: D.now,
        messages: [{ type: 'system', text: D.chats.personSystem }, { type: 'in', from: person.id, text: person.hello }] });
      S.sheet = { id: 'mutual', personId: person.id };
    } else toast(D.discover.likedToast);
  }
  A['open-member'] = function (p) {
    var c = L.crewById(p.id); if (!c || !L.byId(c.members, p.value) || !discOpen()) return;
    S.sheet = { id: 'member', crewId: c.id, memberId: p.value };
  };
  A['crew-match'] = function (p) {
    var crew = L.crewById(p.id); if (!crew || !discOpen() || S.discover.crews[crew.id]) return;
    S.discover.crews[crew.id] = 'sent';
    arm('crew:' + crew.id, CREW_MS, function () {
      if (S.discover.crews[crew.id] !== 'sent' || !discOpen() || !L.crewAccepts(S, crew)) return;
      S.discover.crews[crew.id] = 'matched';
      /* A18 · they propose where to meet: the chat's first messages end with THEIR meeting card (incoming, at a real landmark), so the thread offers no chip */
      /* V10 fix A-11 · they greet your group by the name it has NOW ({group} in the data's hello lines; L.myCrew follows S.group, amendment A7).
         V10 fix S-3b (amendment A17) · the chat is between the people who turned Discover on: yours are L.visibleCrew(S) (the thread's head count reads the
         same list), theirs are their visible members; the meeting card comes from the first of those. */
      var mu = L.meetupFor({ kind: 'crew', withId: crew.id }, S), theirs = visibleOf(crew), host = theirs[0] ? theirs[0].id : undefined, mine = L.myCrew(S).name;
      addChat({ id: 'chat_' + crew.id, kind: 'crew', withId: crew.id, unread: true, time: D.now,
        messages: [{ type: 'system', text: fmt(D.chats.crewSystem, { crew: crew.name }) }].concat((crew.hello || []).map(function (h) { return { type: 'in', from: h.from, text: fmt(h.text, { group: mine }) }; }))
          .concat([{ type: 'meetup', from: host, place: mu.place, marker: mu.marker, line: mu.line, joined: false }]) });
      if (!S.sheet) S.sheet = { id: 'matched', crewId: crew.id };
      else toast(fmt(D.chats.crewSystem, { crew: crew.name }));
    });
  };
  A['crew-skip'] = function (p) {
    if (!L.crewById(p.id) || !discOpen()) return;
    S.discover.crews[p.id] = 'skipped';
    cancel('crew:' + p.id);
    A.back();
    toast(D.discover.skippedToast);
  };

  /* ---------- me ---------- */
  A['open-qr'] = function (p) { if (S.mode === 'in') S.sheet = p.value === 'friend' ? { id: 'qr', kind: 'friend' } : { id: 'qr' }; };      /* 'friend' = the Under 18 friend code, not the ticket */
  /* V8 wave 2 · the FAQ: one answer open at a time; a tap on the open question closes it. */
  A['faq-toggle'] = function (p) { var i = num(p.value, -1); S.faq = S.faq === i ? -1 : i; };
  A['open-upgrade'] = function () { if (S.mode === 'in') S.sheet = { id: 'upgrade', pick: null }; };
  A['open-topup'] = function () { if (S.mode === 'in') S.sheet = { id: 'topup', amount: null }; };
  A['open-interests'] = function () { S.sheet = { id: 'interests' }; };
  A['upgrade-pick'] = function (p) { if (S.sheet && S.sheet.id === 'upgrade' && L.byId(L.upgradeOptions(S.tier), p.value)) S.sheet.pick = p.value; };
  A.upgrade = function (p) {
    var t = L.byId(L.upgradeOptions(S.tier), p.value); if (!t || S.mode !== 'in') return;
    if (L.can(S, 'buy')) { S.tier = t.id; closeSheet(); toast(fmt(D.upgrade.doneToast, { tier: t.name })); return; }
    var label = 'Upgrade to ' + t.name;
    askGuardian({ kind: 'upgrade', label: label, tier: t.id });
    S.sheet = { id: 'asked', label: label };
  };
  A['topup-pick'] = function (p) { var n = num(p.value, 0); if (S.sheet && S.sheet.id === 'topup' && has(D.topup.amounts, n)) S.sheet.amount = n; };
  A.topup = function (p) {
    var n = num(p.value, 0); if (!(n > 0) || S.mode !== 'in') return;
    if (L.can(S, 'buy')) { S.balance += n; closeSheet(); toast(fmt(D.topup.doneToast, { n: n })); return; }
    var label = 'Top-up of ' + n + ' lei';
    askGuardian({ kind: 'topup', label: label, amount: n });
    S.sheet = { id: 'asked', label: label };
  };
  A.pref = function (p) { if (p.value === 'reminders') S.prefs[p.value] = !S.prefs[p.value]; };      /* V9 · visibility is discover-visible, not a preference flag */

  /* V10 · QUIET FALLBACKS (a V10 module replaces both by registering the same action names). The header's tap button and Me › My group are never dead:
     without the groups module the tap button shows your friend code (the face-to-face way that exists in V9) and My group opens your group's chat. */
  A['open-connect'] = function () { if (S.mode !== 'in') return; closeSheet(); S.sheet = V.sheets.connect ? { id: 'connect', tab: 'nfc', step: 'idle' } : { id: 'qr', kind: 'friend' }; };
  A['open-group'] = function () {
    if (S.mode !== 'in') return;
    closeSheet();
    if (V.pages.group) { var pg = { id: 'group' }; if (!samePage(S.page, pg)) openPage(pg); return; }
    return A['open-chat']({ id: 'chat_mine' });
  };

  A['submit:send'] = A.send;
  A['submit:code-submit'] = A['code-submit'];

  /* =====================================================================================================
     V10 SEAM · EXTENSIONS  (contract V10 section 2). A V10 module registers itself BEFORE this script runs:
       (window.V10_EXT = window.V10_EXT || { list: [] }).list.push({ id, initState, attach, actions, wrap, afterPaint, onReplace, onSetting, syncTimers })
     actions[name](p, ctx) is added to the action table (p = { value, id, kind, text, el }; a returned function runs after the repaint);
     wrap[name](p, ctx, base) replaces an existing action and may call base(p). ctx is the one object below. A throwing extension is caught and never breaks the app.
     ===================================================================================================== */
  /* XP from anywhere (a game, a poke streak, a solved word): the Battle Pass moves at once; a level reached shows the level toast instead. */
  function addXp(n, label, ic) {
    var lv = L.levelOf(S.xp).level; n = Math.max(0, Math.round(Number(n) || 0));
    if (!n || S.mode !== 'in') return { credited: 0, total: S.xp, level: lv };
    S.xp += n;
    var after = L.levelOf(S.xp).level, top = after > lv ? L.passLevel(after) : null;
    if (top) toast(fmt(D.tasks.levelToast, { n: top.level, reward: L.rewardOf(top, S).short }), false, 'trophy');
    else if (label) toast('+' + n + ' XP · ' + label, false, ic);
    return { credited: n, total: S.xp, level: after };
  }
  var ctx = {
    D: D, L: L, V: V, root: root, config: config, $: $,
    act: function (name, payload) { return act(String(name), payload); },
    render: function (force) { render(!!force); },
    toast: toast, toastAfter: toastAfter, closeSheet: closeSheet, openPage: openPage, samePage: samePage,
    back: function () { A.back(); },
    delay: delay, arm: arm, cancel: cancel, ensure: ensure, speed: speedNow, phoneScale: phoneScale, nowMs: nowMs, nextFrame: nextFrame, tween: tween,
    completeTask: completeTask, addXp: addXp, focusQuiet: focusQuiet, eatClick: eatClick,
    top: function () { wantTop = true; },
    motion: function () { return S.motion === 'reduced' ? 'reduced' : 'full'; }
  };
  Object.defineProperty(ctx, 'S', { enumerable: true, get: function () { return S; } });
  EXT.forEach(function (x) {
    if (!x) return;
    Object.keys(x.actions || {}).forEach(function (name) {
      var fn = x.actions[name]; if (typeof fn !== 'function') return;
      A[name] = function (p) { return fn(p, ctx); };
    });
    Object.keys(x.wrap || {}).forEach(function (name) {
      var fn = x.wrap[name], base = A[name]; if (typeof fn !== 'function') return;
      A[name] = function (p) { return fn(p, ctx, typeof base === 'function' ? base : function () {}); };
    });
  });
  extCall('attach');

  /* =====================================================================================================
     DISPATCH
     ===================================================================================================== */
  function act(name, payload) {
    var fn = A[name]; if (typeof fn !== 'function') return false;
    var p = payload || {};
    actEl = p.el || null;
    var was = { festival: S.festival, theme: S.theme, motion: S.motion, age: S.age, gender: S.gender, mode: S.mode };      /* V10 SEAM */
    var after = fn({ value: p.value == null ? undefined : String(p.value), id: p.id == null ? undefined : String(p.id), kind: p.kind == null ? undefined : String(p.kind), text: p.text, el: p.el || null });
    Object.keys(was).forEach(function (k) { if (S[k] !== was[k]) extCall('onSetting', k, S[k]); });      /* V10 SEAM · festival | theme | motion | age | gender | mode changed */
    render();
    actEl = null;
    if (typeof after === 'function') after();
    return true;
  }
  function attrOf(el, name) { var v = el.getAttribute(name); return v == null ? undefined : v; }

  root.addEventListener('click', function (e) {
    if (eatNext) { eatNext = false; e.preventDefault(); return; }      /* V8 · the click that ends a real drag does nothing */
    var t = e.target; if (!t || !t.closest) return;
    /* V8 wave 2 · a toast never swallows a tap: a tap on it (not on its Undo) goes to what lies under it. The XP toast lands exactly on the
       Done button that a locked Setlist Guess now ends with. */
    if (t.closest('#toast') && !t.closest('[data-act]') && typeof doc.elementsFromPoint === 'function') {
      var under = doc.elementsFromPoint(e.clientX, e.clientY).filter(function (x) { return !!x.closest && !x.closest('#toast-layer'); })[0];
      if (under) t = under;
    }
    var el = t.closest('[data-act]'); if (!el || !root.contains(el)) return;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true' || el.classList.contains('is-disabled')) return;
    if (S.toast && S.toast.action && el.classList.contains('toast__act')) { toastQueue = []; cancel('toast'); S.toast = null; }      /* A14 · the toast leaves with its action */
    act(el.getAttribute('data-act'), { value: attrOf(el, 'data-value'), id: attrOf(el, 'data-id'), kind: attrOf(el, 'data-kind'), el: el });
  });
  root.addEventListener('submit', function (e) {
    var t = e.target, f = t && t.closest ? t.closest('form[data-act-submit]') : null; if (!f) return;
    e.preventDefault();
    act(f.getAttribute('data-act-submit'), { value: attrOf(f, 'data-value'), id: attrOf(f, 'data-id'), kind: attrOf(f, 'data-kind'), el: f });
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {      /* V8 · Discover › People: right = like, left = pass (same fly-out, same action) */
      var t = e.target, typing = !!t && (t.nodeName === 'INPUT' || t.nodeName === 'TEXTAREA' || t.nodeName === 'SELECT' || t.isContentEditable);
      var card = swTop();
      var ae = doc.activeElement, here = !ae || ae === doc.body || ae === doc.documentElement || ae.id === 'pass-btn' || ae.id === 'like-btn' || (!!ae.closest && !!ae.closest('#deck'));
      if (typing || !here || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !card || !swReady()) return;      /* any other focused control keeps its own keys */
      e.preventDefault();
      if (!sw.busy && !sw.dragging) act(e.key === 'ArrowRight' ? 'like' : 'pass', { id: card.getAttribute('data-id'), el: card });
      return;
    }
    if (e.key !== 'Escape' && e.keyCode !== 27) return;
    if (S.sheet) { e.preventDefault(); act('close-sheet'); }
    else if (S.page) { e.preventDefault(); act('back'); }
  });

  /* V8 · POINTERS. Nothing is captured at pointerdown (a tap must stay a tap: its click opens the person sheet or claims the tile);
     the pointer is captured when a drag really starts, and the document hears the moves either way. */
  root.addEventListener('pointerdown', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (e.isPrimary === false || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var track = t.closest('#bp-track');
    if (track && root.contains(track)) {
      if (railAnim) { railAnim.stop(); railAnim = null; }
      if (e.pointerType === 'mouse') rail = { pointer: e.pointerId, x0: e.clientX, left0: track.scrollLeft, scale: phoneScale(), moved: false };      /* touch and pen scroll it natively */
      return;
    }
    var card = t.closest('[data-swipe-card]');
    if (card) swNudgeStop();                                  /* a press during the nudge cancels it; the gesture starts normally */
    if (!card || !root.contains(card) || sw.busy || sw.dragging || !swReady()) return;
    sw.id = card.getAttribute('data-id'); sw.pointer = e.pointerId; sw.dragging = false;
    sw.x0 = e.clientX; sw.y0 = e.clientY; sw.scale = phoneScale(); sw.dx = 0; sw.dy = 0;
    sw.samples = [{ t: e.timeStamp, x: 0 }];
  });
  doc.addEventListener('pointermove', function (e) {
    if (rail && e.pointerId === rail.pointer) { railMove(e); return; }
    if (sw.pointer == null || e.pointerId !== sw.pointer) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { if (sw.dragging) swBack(); else { sw.pointer = null; sw.id = null; } return; }      /* the release was never heard */
    var dx = (e.clientX - sw.x0) / sw.scale, dy = (e.clientY - sw.y0) / sw.scale, el;
    if (!sw.dragging) {
      if (dx * dx + dy * dy < SW_START * SW_START) return;
      el = swEl();
      if (Math.abs(dx) <= Math.abs(dy) || !el || !swReady()) { sw.pointer = null; sw.id = null; return; }      /* mostly vertical: not a swipe, the screen scrolls */
      sw.dragging = true;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* the document still hears the pointer */ }
    }
    sw.samples.push({ t: e.timeStamp, x: dx });
    if (sw.samples.length > 32) sw.samples.shift();
    swApply(dx, dy);
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  doc.addEventListener('pointerup', function (e) {
    if (rail && e.pointerId === rail.pointer) { railEnd(true); return; }
    if (sw.pointer == null || e.pointerId !== sw.pointer) return;
    if (!sw.dragging) { sw.pointer = null; sw.id = null; return; }      /* a tap: its click goes on to open-person */
    eatClick();
    var id = sw.id, dx = (e.clientX - sw.x0) / sw.scale, dy = (e.clientY - sw.y0) / sw.scale, el = swEl();
    sw.samples.push({ t: e.timeStamp, x: dx });
    var last = sw.samples[sw.samples.length - 1], ref = last, i;
    for (i = sw.samples.length - 1; i >= 0; i--) { if (last.t - sw.samples[i].t > SW_WINDOW) break; ref = sw.samples[i]; }
    var v = (last.x - ref.x) / Math.max(1, last.t - ref.t);      /* phone px per ms over the last ~80 ms */
    var flick = Math.abs(dx) >= SW_FLICK_MIN && Math.abs(v) > SW_FLICK && (v > 0) === (dx > 0);
    sw.dragging = false; sw.pointer = null;
    if (el) { try { el.releasePointerCapture(e.pointerId); } catch (err) { /* not captured */ } }
    swApply(dx, dy);
    if (el && (Math.abs(dx) >= SW_COMMIT || flick) && swCommit(dx > 0 ? 'like' : 'pass', id)) return;
    swBack();
  });
  function onPointerLost(e) {
    if (rail && e.pointerId === rail.pointer) { railEnd(false); return; }
    if (sw.pointer == null || e.pointerId !== sw.pointer) return;
    if (sw.dragging) swBack(); else { sw.pointer = null; sw.id = null; }      /* a cancelled gesture springs back; it never commits */
  }
  doc.addEventListener('pointercancel', onPointerLost);
  doc.addEventListener('lostpointercapture', onPointerLost);
  /* V8 wave 2 · no wheel handler: a vertical wheel over the rail always scrolls the page; the rail scrolls by touch, by mouse drag and by a horizontal
     wheel or Shift + wheel (the browser's own). */
  W.addEventListener('resize', measure);

  /* =====================================================================================================
     BOOT
     ===================================================================================================== */
  paintApp();
  render();
  measure();
  if (typeof W.ResizeObserver === 'function') {
    try { var ro = new W.ResizeObserver(function () { measure(); }); ro.observe($('stagebar')); ro.observe($('stage-note')); } catch (e) { /* measured on resize only */ }
  }
  if (doc.fonts && doc.fonts.ready && typeof doc.fonts.ready.then === 'function') doc.fonts.ready.then(measure, function () {});
  W.addEventListener('load', measure);

  var api = {
    version: '10.0', ready: true, config: config,
    ext: function (id) { for (var i = 0; i < EXT.length; i++) if (EXT[i] && EXT[i].id === id) return EXT[i]; return null; },      /* V10 SEAM · an extension by id (tests) */
    addXp: function (n, label) { var r = addXp(n, label); render(); return r; },
    swipe: { state: swState },                               /* V8 · test hook: { id, dragging, dx, dy, rot, like, pass, peek, busy } */
    act: function (name, payload) { return act(String(name), payload); },
    go: function (tab) { return act('tab', { value: tab }); },
    reset: function () { return act('reset'); },
    set: function (patch) {
      /* V10 · a festival or an age in the patch goes through the same doors as the stage bar (the data is repointed first), then the rest is applied */
      if (patch && typeof patch === 'object') {
        if (patch.festival != null && (patch.festival === 'nb' ? 'nb' : 'bp') !== S.festival) switchFestival(patch.festival);
        Object.keys(patch).forEach(function (k) { if (k !== 'festival') S[k] = patch[k]; });
        if (patch.going) { if (!S.goingBy) S.goingBy = {}; S.goingBy[S.festival] = S.going; }
        if (patch.age != null) L.useFestival(S.festival, S.age);
      }
      mapSync(false); if (patch && patch.age != null) mapNames(); storySync();
      if (arcade && arcade.id !== arcadeWanted()) destroyArcade();
      render(true);
      measure();
    }
  };
  Object.defineProperty(api, 'state', { enumerable: true, get: function () { return S; } });
  Object.defineProperty(api, 'map', { enumerable: true, get: function () { return map; } });
  Object.defineProperty(api, 'story', { enumerable: true, get: function () { return story; } });                              /* V9 · the studio, or null */
  Object.defineProperty(api, 'arcade', { enumerable: true, get: function () { return arcade ? arcade.game : null; } });      /* V9 · the game on screen, or null */
  W.BANDA = api;
})();
