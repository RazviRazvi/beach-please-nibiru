/* assets/app_views.js — BANDA V10 · every screen as a pure template (this file IS the DOM contract).
   V10 fix pass (V10_fix_app_views, handoff/DIRECTOR_v10_triage.md): hdr() draws Beach, Please!'s emblem in its official inks (V-05) · an estimated hour is printed
   with a leading ~ (h.timeLabel, A19) on the Calendar block and the fallback rows, and the Calendar ends with p.fineprint#cal-foot · a pass line never says more than
   an Under 18 band may read (h.tierLine) and pass dates are Beach, Please!'s in both modes (h.passDates, A18) · on an Under 18 band the map category reads
   Food & drinks and a meeting point is named by its stage (h.minorWords, A-02).
   V10 (V10_wiring_engine): row() takes o.tag (a small label after the title: "Your group") · the stage filter lists only the stages that have sets in the festival
   on screen (L.stagesOn) · the header's hdr__brand and hdr__tap (the director's seam) are styled in v9_app.css. The V10 modules replace screens.lineup, screens.home,
   screens.tickets and sheets.artist by assignment; the templates below are what the app shows when a module is absent.
   V9 (V9_discover_gate_wire): the dock's Discover tab carries i.dock__lock while the consent gate is up (L.discoverState(S) === 'gate').
   V8 (V8_swipe_and_pass): the Map screen shows .routepill#route-pill (walk time, destination, cancel) in the normal flow above the map while S.map.route is set.
   V8 wave 2 (V8_apply_app_reviews, handoff/V8_REVIEW_ACTIONS.md section 2): .stagebar__brand#brand · the Motion button says its state · button.hero__live ·
   the guest note under the Lineup filters · p.cal__note#cal-note and the stage dot of a short Calendar card · the artist sheet's one primary per state ·
   the place sheet (one route button; #place-lineup, #place-report; Upgrade Pass on a place the pass does not open) · the Under 18 dock icon.
   window.V6_VIEWS: functions that take the state object S and return an HTML string. No DOM access, no timers, no state of their own.
   The stylesheet is written against this markup and the engine paints with it, so the two always fit.
   Part 1 of 2 (shell, stage bar, dock, guest Home, Tickets, Lineup, Calendar, Map). Part 2 is assets/app_views2.js.

   CONVENTIONS
   - Every tappable thing carries data-act="<name>" (+ data-value / data-id / data-kind). The engine handles them by delegation; the full list is in V6_CONTRACT.md.
   - State classes: .is-on (selected / pressed), .is-going, .is-done, .is-locked, .is-disabled. Selection is neutral; only "mine" and the primary button use the accent.
   - No emoji. Icons only through V6_ICONS.svg(name). Pictures only through V6_MEDIA keys.
   - Text is sentence case in the markup; the stylesheet never upper-cases body or control text.
   V7 ADDITIONS (markup only; structure, actions and copy of V6 are unchanged):
   - .live = the one LIVE mark (a pulsing dot + words). It appears on the Home hero, on a set that is playing now (row, headliner card, artist sheet) and on a live stage's sheet.
   - .stagetag[data-stage=main|essence|arena] = a stage's name with its identity dot.
   - .hero__glow / .feature__glow / .phone__haze = empty nodes for the stage-light haze. .stagebar__motion = the Motion toggle.
   - The root carries data-motion="full|reduced"; every animation in the stylesheet is keyed off it. */
(function () {
  'use strict';
  var D = window.V6_DATA, L = window.V6_LOGIC, IC = window.V6_ICONS;
  if (!D || !L || !IC) return;

  /* ---------- helpers (exported as V6_VIEWS.h for part 2 and the engine) ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function icon(name, extra) { return IC.svg(name, extra); }
  function media() { return window.V6_MEDIA || {}; }
  /* A picture key -> its data URI. 'fest:N' means the Nth photo of the current festival. */
  function src(key, S) {
    if (!key) return '';
    if (key.indexOf('fest:') === 0) { var list = L.fest(S.festival).photos; key = list[Number(key.slice(5)) % list.length]; }
    return media()[key] || '';
  }
  function img(key, S, cls, alt) { return '<img class="' + cls + '" src="' + src(key, S) + '" alt="' + esc(alt || '') + '" draggable="false">'; }
  function on(c) { return c ? ' is-on' : ''; }
  function attr(name, v) { return v == null || v === '' ? '' : ' ' + name + '="' + esc(v) + '"'; }
  function fmt(text, map) { return String(text).replace(/\{(\w+)\}/g, function (m, k) { return map[k] != null ? map[k] : m; }); }

  /* V10 fix pass · A19: a set's start hour as it is printed ("~19:30" when the research could not confirm the hour) and as it is read aloud. */
  function timeLabel(s) { return typeof L.timeLabel === 'function' ? L.timeLabel(s) : (s && s.timeVerified === false ? '~' : '') + (s ? s.time : ''); }
  function slotLabel(s) { return timeLabel(s) + '–' + s.end; }
  function slotWords(s) { return s.timeVerified === false ? 'about ' + s.time + ', estimated, until ' + s.end : L.slot(s); }
  /* A18: a pass is a Beach, Please! product in both modes, so its dates are Beach, Please!'s whatever festival is on screen. */
  function passDates() { return typeof L.passDates === 'function' ? L.passDates() : L.fest('bp').dates; }
  /* A pass tier's one-line perk (key = 'line' | 'short'). An Under 18 band never reads bar wording: L.tierLine when the logic file has it, the tier's own
     minor variant when the data has one, else the sentence without its bar clause. */
  function tierLine(t, S, key) {
    var minor = L.isMinor(S), text = t[key || 'line'] || t.line || '';
    if (minor && t.minor && (t.minor[key || 'line'] || t.minor.line)) return t.minor[key || 'line'] || t.minor.line;
    if (typeof L.tierLine === 'function') { var v = null; try { v = L.tierLine(t, S); } catch (e) { v = null; } if (v) return v; }
    return minor ? text.replace(/ with its own bars?/i, '').replace(/ and (a )?private bar/i, '') : text;
  }
  /* A-02: what an Under 18 band reads. The meeting point of the Essence Stage is a beer garden: a minor gets the stage's own Under 18 name instead. */
  function minorWords(text, S) {
    if (!L.isMinor(S) || !text) return text;
    return String(text).replace(/(the )?Beer Garden/g, function (m, the) { var n = L.stageName('essence', S.festival); return the && /^The /.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : (the || '') + n; });
  }
  function catLabel(c, S) { return L.isMinor(S) && c.id === 'food' ? (c.minorLabel || 'Food & drinks') : c.label; }

  /* Segmented control. opts = [{ id, label }] */
  function seg(id, act, opts, value, cls) {
    return '<div class="seg' + (cls ? ' ' + cls : '') + '" id="' + id + '" role="tablist">' + opts.map(function (o) {
      return '<button type="button" class="seg__opt' + on(o.id === value) + '" role="tab" aria-selected="' + (o.id === value) + '" data-act="' + act + '" data-value="' + esc(o.id) + '">' + esc(o.label) + '</button>';
    }).join('') + '</div>';
  }
  /* A list row. o = { act, value, id, kind, icon, lead (html), title, sub, end (html), chevron, cls, elId (the element's id) } */
  function row(o) {
    var tag = o.act ? 'button' : 'div';
    return '<' + tag + (tag === 'button' ? ' type="button"' : '') + ' class="row' + (o.cls ? ' ' + o.cls : '') + '"' + attr('id', o.elId) + attr('data-act', o.act) + attr('data-value', o.value) + attr('data-id', o.id) + attr('data-kind', o.kind) + '>' +
      (o.lead ? o.lead : o.icon ? '<span class="row__icon">' + icon(o.icon) + '</span>' : '') +
      '<span class="row__body"><span class="row__title">' + esc(o.title) + (o.tag ? '<span class="row__tag">' + esc(o.tag) + '</span>' : '') + '</span>' + (o.sub ? '<span class="row__sub">' + esc(o.sub) + '</span>' : '') + '</span>' +
      (o.end ? '<span class="row__end">' + o.end + '</span>' : '') +
      (o.chevron ? '<span class="row__chev">' + icon('chevron-right') + '</span>' : '') +
      '</' + tag + '>';
  }
  function section(title, inner, id, aside) {
    return '<section class="section"' + attr('id', id) + '><div class="section__head"><h2 class="section__title">' + esc(title) + '</h2>' + (aside ? '<span class="section__aside">' + esc(aside) + '</span>' : '') + '</div>' + inner + '</section>';
  }
  function list(inner, id) { return '<div class="list"' + attr('id', id) + '>' + inner + '</div>'; }
  /* o = { label, act, value, id, kind, variant: 'primary' | 'secondary' | 'quiet' | 'danger', block, sm, icon, disabled, elId } */
  function btn(o) {
    return '<button type="button" class="btn btn--' + (o.variant || 'secondary') + (o.block ? ' btn--block' : '') + (o.sm ? ' btn--sm' : '') + (o.disabled ? ' is-disabled' : '') + '"' +
      attr('id', o.elId) + attr('data-act', o.act) + attr('data-value', o.value) + attr('data-id', o.id) + attr('data-kind', o.kind) + (o.disabled ? ' disabled' : '') + '>' +
      (o.icon ? icon(o.icon) : '') + '<span>' + esc(o.label) + '</span></button>';
  }
  /* A round picture of a person. m = { avatar | photo, mono, name } · Under 18 people have no photographs: a letter on a tint instead. */
  function avatar(m, S, cls) {
    var key = m.avatar || m.photo;
    if (key && src(key, S)) return '<span class="avatar' + (cls ? ' ' + cls : '') + '">' + img(key, S, 'avatar__img', '') + '</span>';
    return '<span class="avatar avatar--mono' + (cls ? ' ' + cls : '') + '" data-tint="' + (m.tint || 0) + '">' + esc(m.mono || String(m.name || '?').charAt(0)) + '</span>';
  }
  function meAvatar(S, cls) {
    var m = L.me(S), key = L.myAvatar(S);
    return avatar({ avatar: key, mono: m.mono, name: m.name, tint: 0 }, S, cls);
  }
  function avatars(members, S, max) {
    return '<span class="avatars">' + members.slice(0, max || 4).map(function (m) { return avatar(m, S); }).join('') + '</span>';
  }
  function empty(o) {
    return '<div class="empty' + (o.cls ? ' ' + o.cls : '') + '"' + attr('id', o.id) + '>' + (o.icon ? '<span class="empty__icon">' + icon(o.icon) + '</span>' : '') +
      '<h2 class="empty__title">' + esc(o.title) + '</h2>' + (o.line ? '<p class="empty__line">' + esc(o.line) + '</p>' : '') + (o.action || '') + '</div>';
  }
  /* The page header. o = { title, me, back, sub, lead (html) } */
  function hdr(S, o) {
    if (o.back) {
      return '<header class="hdr hdr--page"><button type="button" class="hdr__back" data-act="back" aria-label="Back">' + icon('chevron-left') + '</button>' + (o.lead || '') +
        '<div class="hdr__text"><h1 class="hdr__title">' + esc(o.title) + '</h1>' + (o.sub ? '<p class="hdr__sub">' + esc(o.sub) + '</p>' : '') + '</div></header>';
    }
    /* V10 SEAM · signed in: span.hdr__brand (the festival's real mark, from V10_MEDIA.logos) leads the title, and button.hdr__tap#tap-btn (Tap a wristband / Connect)
       sits immediately LEFT of the Me avatar on every main screen. Both are absent for a guest. */
    var VM = window.V10_MEDIA, mark = VM && VM.logos ? (S.festival === 'nb' ? VM.logos.nbMark : (VM.logos.bpColor || VM.logos.bpMark)) : '';      /* V-05 · the emblem in its official inks; its triangle takes the accent */
    return '<header class="hdr">' + (mark ? '<span class="hdr__brand" id="hdr-brand" aria-hidden="true">' + mark + '</span>' : '') + '<div class="hdr__text"><h1 class="hdr__title">' + esc(o.title) + '</h1></div>' +
      (o.me && S.mode === 'in' ? '<button type="button" class="hdr__tap" id="tap-btn" data-act="open-connect" aria-label="Tap a wristband to connect">' + icon('connect') + '</button>' +
        '<button type="button" class="hdr__me" id="me-btn" data-act="open-me" aria-label="Me: pass, wallet and preferences">' + meAvatar(S) + '</button>' : '') + '</header>';
  }
  function fineprint(text, id) { return '<p class="fineprint"' + attr('id', id) + '>' + esc(text) + '</p>'; }
  /* V7 · the LIVE mark. short = just "Live" (set rows). The dot pulses only while the root says data-motion="full". */
  function liveMark(short, cls) {
    return '<span class="live' + (short ? ' live--sm' : '') + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + esc(D.live.aria) + '"><i class="live__dot" aria-hidden="true"></i><span class="live__text" aria-hidden="true">' + esc(short ? D.live.short : D.live.label) + '</span></span>';
  }
  /* V7 · a stage's name with its identity dot (Main Stage green, Essence Stage amber, Nibiru Arena cyan). */
  function stageTag(stageId, S) {
    return '<span class="stagetag" data-stage="' + esc(stageId) + '"><i class="stagetag__dot" aria-hidden="true"></i>' + esc(L.stageName(stageId, S.festival)) + '</span>';
  }

  /* =====================================================================================================
     THE STAGE (outside the phone): demo controls on top of the bezel, the phone, one muted note
     ===================================================================================================== */
  function barGroup(id, label, act, opts, value) {
    return '<div class="stagebar__group" id="' + id + '" role="group" aria-label="' + esc(label) + '"><span class="stagebar__label">' + esc(label) + '</span>' +
      '<div class="seg seg--bar">' + opts.map(function (o) {
        return '<button type="button" class="seg__opt' + on(o.id === value) + '" aria-pressed="' + (o.id === value) + '" data-act="' + act + '" data-value="' + o.id + '">' + esc(o.label) + '</button>';
      }).join('') + '</div></div>';
  }
  function stagebar(S) {
    /* V8 wave 2 · the product's name is the first thing in the bar; the Motion button says its state in words */
    /* V10 (amendment A15) · the current festival's real wordmark right after the product's name (absent when the brand media is not in the build) */
    var VM = window.V10_MEDIA, logo = VM && VM.logos ? (S.festival === 'nb' ? VM.logos.nb : VM.logos.bp) : '';
    return '<span class="stagebar__brand" id="brand">' + esc(D.festivals[S.festival].name) + '</span>' + (logo ? '<span class="stagebar__logo" id="stage-logo" data-festival="' + (S.festival === 'nb' ? 'nb' : 'bp') + '">' + logo + '</span>' : '') +
      barGroup('ctl-festival', 'Festival', 'set-festival', [{ id: 'bp', label: 'Beach, Please!' }, { id: 'nb', label: 'NIBIRU' }], S.festival) +
      barGroup('ctl-gender', 'Gender', 'set-gender', [{ id: 'm', label: 'Male' }, { id: 'f', label: 'Female' }], S.gender) +
      barGroup('ctl-age', 'Age', 'set-age', [{ id: 'adult', label: '18+' }, { id: 'minor', label: 'Under 18' }], S.age) +
      barGroup('ctl-theme', 'Theme', 'set-theme', [{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }], S.theme) +
      '<button type="button" class="stagebar__motion' + on(S.motion !== 'reduced') + '" id="ctl-motion" data-act="set-motion" data-value="' + (S.motion !== 'reduced' ? 'reduced' : 'full') + '" aria-pressed="' + (S.motion !== 'reduced') + '" title="' + esc(S.motion !== 'reduced' ? D.motion.onHint : D.motion.offHint) + '">' + icon(S.motion !== 'reduced' ? 'spark' : 'pause') + '<span>' + esc(S.motion !== 'reduced' ? D.motion.on : D.motion.off) + '</span></button>' +
      '<button type="button" class="stagebar__reset" id="ctl-reset" data-act="reset">' + icon('reset') + '<span>Reset</span></button>';
  }
  function statusbar() {
    return '<span class="statusbar__time">' + esc(D.now) + '</span><span class="statusbar__icons">' + icon('signal') + icon('wifi') + icon('battery') + '</span>';
  }

  /* ---------- the dock ---------- */
  function dockItem(S, id, label, ic, extra) {
    var active = !S.page && S.tab === id;
    return '<button type="button" class="dock__item' + on(active) + (extra && extra.cls ? ' ' + extra.cls : '') + '" id="tab-' + id + '" data-act="tab" data-value="' + id + '"' + (active ? ' aria-current="page"' : '') + (extra && extra.aria ? ' aria-label="' + esc(extra.aria) + '"' : '') + '>' +
      '<span class="dock__icon">' + icon(ic) + (extra && extra.dot ? '<i class="dock__dot" aria-hidden="true"></i>' : '') +
      (extra && extra.lock ? '<i class="dock__lock" aria-hidden="true">' + icon('lock') + '</i>' : '') + '</span><span class="dock__label">' + esc(label) + '</span></button>';
  }
  function dock(S) {
    if (S.mode === 'guest') {
      return dockItem(S, 'home', 'Home', 'home') + dockItem(S, 'tickets', 'Tickets', 'ticket') + dockItem(S, 'lineup', 'Lineup', 'lineup') + dockItem(S, 'map', 'Map', 'map');
    }
    var unread = (S.chats || []).some(function (c) { return c.unread; });
    /* V9 · while the consent gate is up (18+, not opted in) the Discover tab carries a small quiet lock on its compass */
    var gate = L.discoverState(S) === 'gate';
    return dockItem(S, 'activities', 'Activities', 'activities') + dockItem(S, 'map', 'Map', 'map') +
      dockItem(S, 'lineup', 'Lineup', 'lineup', { cls: 'dock__item--center' }) +
      dockItem(S, 'chats', 'Chats', 'chat', { dot: unread }) +
      dockItem(S, 'discover', 'Discover', L.can(S, 'discover') ? 'compass' : 'qr',      /* Under 18: friends by code, so the tab is a code, never a lock */
        gate ? { lock: true, cls: 'dock__item--gate', aria: D.discover.gate.dockLabel } : null);
  }

  /* =====================================================================================================
     GUEST · HOME  (one calm scan entry; no floating pills, no chip strips)
     ===================================================================================================== */
  function guestHome(S) {
    var F = L.fest(S.festival), G = D.guest, lead = L.liveLead();
    return '<div class="view view--home" id="view">' +
      '<section class="hero" id="hero">' + img(F.hero, S, 'hero__img', '') + '<span class="hero__scrim"></span><span class="hero__glow" aria-hidden="true"></span>' +
        '<div class="hero__text"><p class="hero__kicker">' + esc(F.dates + ' · ' + F.place) + '</p><h1 class="hero__title t-display" id="hero-title">' + esc(F.wordmark) + '</h1></div></section>' +
      '<section class="scan-card card" id="scan-card">' +
        '<h2 class="scan-card__title">' + esc(G.scan.title) + '</h2><p class="scan-card__line">' + esc(G.scan.line) + '</p>' +
        btn({ label: G.scan.cta, act: 'scan', variant: 'primary', block: true, icon: 'scan', elId: 'scan-btn' }) +
        btn({ label: 'Buy tickets', act: 'open-tickets', value: 'pass', variant: 'secondary', block: true, icon: 'ticket', elId: 'home-buy-tickets' }) +
      '</section>' +
      section(G.planTitle, list(G.plan.map(function (r) { return row({ act: r.act, value: r.value, icon: r.icon, title: r.title, sub: r.sub, chevron: true }); }).join('')), 'home-plan') +
      section(G.infoTitle, list(G.info.map(function (id) { var p = L.byId(D.pages, id); return row({ act: 'open-page', value: p.id, icon: p.icon, title: p.title, chevron: true }); }).join('')), 'home-info') +
      section(G.newsTitle, list(F.news.map(function (n) { return row({ title: n.title, sub: n.date, cls: 'row--news' }); }).join('')), 'home-news') +
      '</div>';
  }

  /* =====================================================================================================
     TICKETS  (guest tab; after the scan a page opened from Me › My Tickets)
     ===================================================================================================== */
  function ticketCard(S, kind, it) {
    var sel = S.cart && S.cart.kind === kind && S.cart.id === it.id;
    return '<button type="button" class="tier card' + on(sel) + (it.soldOut ? ' is-disabled' : '') + '" data-act="pick-ticket" data-kind="' + kind + '" data-id="' + it.id + '" aria-pressed="' + !!sel + '"' + (it.soldOut ? ' disabled' : '') + '>' +
      '<span class="tier__body"><span class="tier__name">' + esc(it.name) + '</span><span class="tier__line">' + esc(it.soldOut ? D.tickets.soldOut : kind === 'pass' ? tierLine(it, S, 'line') : it.line) + '</span></span>' +
      '<span class="tier__price">' + L.eur(it.price) + '</span>' +
      '<span class="tier__check" aria-hidden="true">' + icon('check') + '</span></button>';
  }
  function paybar(S) {
    var c = L.cartItem(S.cart); if (!c) return '';
    return '<div class="paybar" id="paybar"><div class="paybar__text"><span class="paybar__name">' + esc(c.item.name) + '</span><span class="paybar__price">' + L.eur(c.total) + '</span></div>' +
      btn({ label: D.tickets.continueCta, act: 'checkout', variant: 'primary', elId: 'checkout-btn' }) + '</div>';
  }
  function tickets(S) {
    var T = D.tickets, segv = S.tickets && S.tickets.seg === 'camping' ? 'camping' : 'pass', body;
    if (segv === 'camping') body = '<p class="lead">' + esc(D.camping.rule) + '</p><div class="tiers" id="tiers">' + D.camping.items.map(function (it) { return ticketCard(S, 'camping', it); }).join('') + '</div>';
    else body = '<div class="tiers" id="tiers">' + D.tiers.map(function (t) { return ticketCard(S, 'pass', t); }).join('') + '</div>';
    return '<div class="view view--tickets" id="view">' + hdr(S, { title: T.title, back: S.mode === 'in' }) +
      seg('tickets-seg', 'tickets-seg', T.segments, segv) + body + fineprint(T.note) + paybar(S) + '</div>';
  }

  /* =====================================================================================================
     LINEUP · Schedule | Calendar
     ===================================================================================================== */
  function dayPills(S) {
    if (window.V11_SEASON && window.V11_SEASON.long()) return window.V11_SEASON.strip(S, window.V6_VIEWS.h);
    return '<div class="daypills" id="daypills" role="tablist" aria-label="Festival day">' + D.days.map(function (d) {
      var sel = d.id === S.lineup.day;
      return '<button type="button" class="daypill' + on(sel) + (d.id === D.today ? ' is-today' : '') + '" role="tab" aria-selected="' + sel + '" data-act="day" data-value="' + d.id + '" aria-label="' + esc(d.long) + '">' +
        '<span class="daypill__dow">' + esc(d.dow) + '</span><span class="daypill__num">' + esc(d.num) + '</span></button>';
    }).join('') + '</div>';
  }
  function goingBtn(S, s) {
    var g = L.has(S.going, s.id);
    return '<button type="button" class="going' + on(g) + '" data-act="going" data-id="' + s.id + '" aria-pressed="' + g + '" aria-label="' + esc((g ? 'Going to ' : 'Mark going to ') + s.artist) + '">' + icon(g ? 'check' : 'plus') + '<span>Going</span></button>';
  }
  function setRow(S, s) {
    var g = L.has(S.going, s.id), friends = S.mode === 'in' ? L.friendsLine(s.id, S) : '', live = L.isLive(s);
    return '<article class="set' + (g ? ' is-going' : '') + (live ? ' is-live' : '') + '" data-id="' + s.id + '" data-stage="' + s.stageId + '">' +
      '<button type="button" class="set__main" data-act="open-artist" data-id="' + s.id + '"><span class="set__time">' + (live ? liveMark(true) : esc(timeLabel(s))) + '</span>' +
      '<span class="set__body"><span class="set__name">' + esc(s.artist) + '</span><span class="set__meta">' + stageTag(s.stageId, S) + (friends ? '<span class="set__friends">' + esc(' · ' + friends) + '</span>' : '') + '</span></span></button>' +
      (S.mode === 'in' ? goingBtn(S, s) : '') + '</article>';
  }
  function feature(S, s) {
    var d = L.dayById(s.day), live = L.isLive(s);
    return '<article class="feature' + (live ? ' is-live' : '') + (s.artist.length > 16 ? ' feature--long' : '') + '" id="feature" data-id="' + s.id + '" data-stage="' + s.stageId + '">' + img(s.art || 'fest:0', S, 'feature__img', '') + '<span class="feature__scrim"></span><span class="feature__glow" aria-hidden="true"></span>' +
      '<button type="button" class="feature__main" data-act="open-artist" data-id="' + s.id + '"><span class="feature__kicker">' + (live ? liveMark() : esc(s.day === D.today ? D.lineup.headlinerToday : fmt(D.lineup.headlinerDay, { day: d.dow }))) + '</span>' +
      '<span class="feature__name t-display">' + esc(s.artist) + '</span><span class="feature__meta">' + stageTag(s.stageId, S) + esc(' · ' + timeLabel(s)) + '</span></button>' +
      (S.mode === 'in' ? goingBtn(S, s) : '') + '</article>';
  }
  function filterChip(S, kind) {
    var v = S.lineup[kind], label;
    if (kind === 'stage') label = v === 'all' ? D.lineup.allStages : L.stageName(v, S.festival);
    else label = v === 'all' ? D.lineup.anyTime : L.byId(D.hours, v).label;
    return '<button type="button" class="chip chip--select' + on(v !== 'all') + '" id="filter-' + kind + '" data-act="open-filter" data-value="' + kind + '" aria-haspopup="dialog"><span>' + esc(label) + '</span>' + icon('chevron-down') + '</button>';
  }
  function schedule(S) {
    var f = S.lineup, sets = L.filterSets(f), head = f.stage === 'all' && f.hour === 'all' ? L.headliner(f.day) : null;
    var rest = head ? sets.filter(function (s) { return s.id !== head.id; }) : sets;
    var now = L.fm(D.now), today = f.day === D.today;
    var ahead = today ? rest.filter(function (s) { return L.fm(s.end) > now; }) : rest, earlier = today ? rest.filter(function (s) { return L.fm(s.end) <= now; }) : [];
    var guest = S.mode === 'guest';                          /* a guest reads how to save a set before the list, not after 29 rows */
    return '<div class="filters" id="lineup-filters">' + filterChip(S, 'stage') + filterChip(S, 'hour') + '</div>' +
      (guest ? fineprint(D.lineup.guestNote, 'lineup-note') : '') +
      (head ? feature(S, head) : '') +
      (sets.length ? (ahead.length ? '<div class="sets" id="sets">' + ahead.map(function (s) { return setRow(S, s); }).join('') + '</div>' : '') +
          (earlier.length ? '<p class="sets__label" id="earlier-label">' + esc(D.lineup.earlier) + '</p><div class="sets sets--past" id="sets-earlier">' + earlier.map(function (s) { return setRow(S, s); }).join('') + '</div>' : '')
        : empty({ id: 'sets-empty', title: D.lineup.emptyTitle, action: btn({ label: D.lineup.clearCta, act: 'clear-filters' }) })) +
      (guest ? '' : fineprint(L.fest(S.festival).lineupNote, 'lineup-note'));
  }
  function calendar(S) {
    var day = L.dayById(S.lineup.day), c = L.calLayout(S.lineup.day, S.going);
    if (!c.count) {
      return empty({ id: 'cal-empty', icon: 'calendar', title: fmt(D.calendar.emptyTitle, { day: day.dow + ' ' + day.num + (day.mon ? ' ' + day.mon : '') }), line: D.calendar.emptyLine,
        action: btn({ label: fmt(D.calendar.emptyCta, { day: day.dow }), act: 'lineup-view', value: 'schedule' }) });
    }
    /* V8 wave 2 · a day with sets at the same time says so in one muted line; a card shorter than an hour has no room for its stage line, so its stage dot leads the name */
    return '<div class="cal" id="cal" data-day="' + day.id + '" data-overlaps="' + c.overlaps + '">' +
      (c.note ? '<p class="cal__note" id="cal-note">' + esc(fmt(D.calendar.overlapNote, { a: c.note.a, b: c.note.b, n: c.note.minutes })) + '</p>' : '') +
      '<div class="cal__grid" style="height:' + (c.height + 1) + 'px">' +
      c.hours.map(function (h) { return '<div class="cal__hour" style="top:' + h.top + 'px"><span class="cal__hourlabel">' + h.label + '</span></div>'; }).join('') +
      c.gaps.map(function (g) { return '<p class="cal__gap" style="top:' + g.top + 'px;height:' + g.height + 'px"><span>' + esc(g.label) + '</span></p>'; }).join('') +
      c.blocks.map(function (b) {
        return '<button type="button" class="cal__block' + (b.overlap ? ' is-overlap' : '') + (L.isLive(b.set) ? ' is-live' : '') + ' cal__block--' + b.col + 'of' + b.cols + '" data-act="open-artist" data-id="' + b.set.id + '" data-stage="' + b.set.stageId + '" style="top:' + b.top + 'px;height:' + b.height + 'px"' +
          ' aria-label="' + esc(b.set.artist + ', ' + slotWords(b.set) + ', ' + L.stageName(b.set.stageId, S.festival) + (b.overlap ? ', overlaps with ' + L.listWords(b.with) : '')) + '">' +
          '<span class="cal__name">' + (L.fm(b.set.end) - L.fm(b.set.time) < 60 ? '<span class="stagetag" data-stage="' + b.set.stageId + '"><i class="stagetag__dot" aria-hidden="true"></i></span>' : '') + esc(b.set.artist) + '</span><span class="cal__meta">' + esc(slotLabel(b.set)) + '</span><span class="cal__meta">' + stageTag(b.set.stageId, S) + '</span></button>';
      }).join('') + '</div>' +
      /* A19 · the festival's line-up note under the grid: it says what a ~ before an hour means */
      (L.fest(S.festival).lineupNote ? fineprint(L.fest(S.festival).lineupNote, 'cal-foot') : '') + '</div>';
  }
  function lineup(S) {
    var inMode = S.mode === 'in', view = inMode && S.lineup.view === 'calendar' ? 'calendar' : 'schedule';
    return '<div class="view view--lineup" id="view" data-lineup="' + view + '">' + hdr(S, { title: D.lineup.title, me: true }) +
      (inMode ? seg('lineup-seg', 'lineup-view', D.lineup.views, view) : '') + dayPills(S) +
      (view === 'calendar' ? calendar(S) : schedule(S)) + '</div>';
  }

  /* =====================================================================================================
     MAP  (the map itself is drawn by assets/map_3d.js inside #map-host; nothing here overlaps it)
     ===================================================================================================== */
  function mapFilters(S) {
    var f = S.map.filters, extra = D.map.cats.filter(function (c) { return !c.main && L.has(f, c.id); }).length;
    return D.map.cats.filter(function (c) { return c.main; }).map(function (c) {
      return '<button type="button" class="chip' + on(L.has(f, c.id)) + '" data-act="map-filter" data-value="' + c.id + '" aria-pressed="' + L.has(f, c.id) + '">' + esc(catLabel(c, S)) + '</button>';
    }).join('') + '<button type="button" class="chip chip--select' + on(extra > 0) + '" id="map-more" data-act="open-mapmore" aria-haspopup="dialog"><span>' + esc(D.map.moreLabel) + '</span>' + icon('chevron-down') + '</button>';
  }
  function mapTools(S) {
    var t3 = S.map.tilt !== 'top';
    return '<button type="button" class="map-tool" id="map-locate" data-act="map-locate">' + icon('locate') + '<span class="map-tool__label">Find me</span></button>' +
      '<button type="button" class="map-tool' + on(t3) + '" id="map-tilt" data-act="map-tilt" aria-pressed="' + t3 + '">' + icon('cube') + '<span class="map-tool__label">3D</span></button>' +
      '<button type="button" class="map-tool" id="map-rotate" data-act="map-rotate">' + icon('rotate-cw') + '<span class="map-tool__label">Rotate</span></button>' +
      '<span class="map-zoom"><button type="button" class="map-tool map-tool--zoom" id="map-zoom-out" data-act="map-zoom" data-value="out" aria-label="Zoom out">' + icon('minus') + '</button>' +
      '<button type="button" class="map-tool map-tool--zoom" id="map-zoom-in" data-act="map-zoom" data-value="in" aria-label="Zoom in">' + icon('plus') + '</button></span>';
  }
  /* V8 · the walking route's pill: in the flow between the chips and the map (never over the canvas or a pin). */
  function routePill(S) {
    var m = S.map.route ? L.markerById(S.map.route) : null; if (!m) return '';
    return '<div class="routepill" id="route-pill" data-id="' + m.id + '" role="status"><span class="routepill__icon">' + icon('walk') + '</span>' +
      '<span class="routepill__text"><b class="routepill__time" id="route-time">' + esc(fmt(D.map.routeWalk, { n: L.walkMin(m) })) + '</b><span class="routepill__sep" aria-hidden="true"> · </span><span class="routepill__name" id="route-name">' + esc(L.markerName(m, S.festival)) + '</span></span>' +
      '<button type="button" class="routepill__x" id="route-clear" data-act="route-clear" aria-label="' + esc(D.map.routeClear) + '">' + icon('x') + '</button></div>';
  }
  /* CREW · the Map screen is the app's own 3D festival map (src/app/FestivalMap.tsx, mounted by src/banda/mapAdapter.tsx into #map-host):
     it brings its own search, filters, locate and place sheet, so the screen is only the host, edge to edge. */
  function map(S) {
    return '<div class="view view--map view--crewmap" id="view">' + hdr(S, { title: D.map.title, me: true }) +
      '<div class="map-host map-host--crew" id="map-host" aria-label="' + esc(L.fest(S.festival).mapLabel) + '"></div></div>';
  }

  /* =====================================================================================================
     SHEETS of part 1 (scan, interests, artist, filters, place, map categories, checkout)
     ===================================================================================================== */
  var sheets = {};
  sheets.scan = function (S) {
    var st = S.sheet, m = L.me(S), F = L.fest(S.festival), E = D.entry;
    if (st.step === 'code') {
      return '<h2 class="sheet__title">' + esc(E.codeTitle) + '</h2><p class="sheet__line">' + esc(E.codeLine) + '</p>' +
        '<form class="codeform' + (st.error ? ' is-error' : '') + '" id="code-form" data-act-submit="code-submit" novalidate>' +
        '<input class="input" id="code-input" name="code" type="text" inputmode="text" autocomplete="off" spellcheck="false" aria-label="' + esc(E.codeTitle) + '" value="' + esc(st.code != null ? st.code : (L.isMinor(S) ? F.bandCodeMinor : F.bandCode)) + '">' +
        (st.error ? '<p class="codeform__error" id="code-error" role="alert">' + esc(E.error) + '</p>' : '') +
        '<div class="sheet__actions">' + btn({ label: E.codeCta, act: 'code-submit', variant: 'primary', block: true, elId: 'code-go' }) + btn({ label: E.cancel, act: 'close-sheet', variant: 'quiet', block: true }) + '</div></form>';
    }
    if (st.step === 'found') {
      return '<div class="scan scan--found" id="scan-found"><span class="scan__ok">' + icon('check') + '</span>' +
        '<h2 class="sheet__title">' + esc(fmt(E.foundTitle, { name: m.name })) + '</h2><p class="sheet__line">' + esc(L.tierById(S.tier).name + ' · ' + (L.isMinor(S) ? E.minorBand : E.adultBand)) + '</p></div>';
    }
    return '<div class="scan scan--scanning" id="scan-scanning"><span class="scan__band" aria-hidden="true"><i></i><i></i><i></i>' + icon('band') + '</span>' +
      '<h2 class="sheet__title">' + esc(E.scanTitle) + '</h2><p class="sheet__line">' + esc(E.scanLine) + '</p></div>' +
      '<div class="sheet__actions">' + btn({ label: E.cancel, act: 'close-sheet', variant: 'quiet', block: true }) + '</div>';
  };
  sheets.interests = function (S) {
    var first = !!S.sheet.first, I = D.interests;
    return (first ? '<button type="button" class="sheet__skip" id="skip-btn" data-act="interests-done">' + esc(I.skip) + '</button>' : '') +
      '<h2 class="sheet__title">' + esc(I.title) + '</h2><p class="sheet__line">' + esc(I.line) + '</p>' +
      '<div class="chips chips--wrap" id="hobbies">' + D.hobbies.filter(function (h) { return !(h.adultOnly && L.isMinor(S)); }).map(function (h) {
        var sel = L.has(S.hobbies, h.id);
        return '<button type="button" class="chip' + on(sel) + '" data-act="hobby" data-value="' + h.id + '" aria-pressed="' + sel + '">' + esc(h.label) + '</button>';
      }).join('') + '</div>' +
      '<div class="sheet__actions">' + btn({ label: first ? I.cta : I.done, act: 'interests-done', variant: 'primary', block: true, elId: 'interests-go' }) + '</div>';
  };
  sheets.artist = function (S) {
    var s = L.setById(S.sheet.setId), d = L.dayById(s.day), g = L.has(S.going, s.id), friends = S.mode === 'in' ? L.friendsGoing(s.id, S) : [];
    var bits = [s.genre, s.from].filter(Boolean), live = L.isLive(s);
    return '<p class="sheet__kicker">' + (live ? liveMark(true) + esc(' · ') : '') + esc((L.fm(s.time) >= 1440 ? fmt(D.lineup.nightOf, { day: d.long }) : d.long) + ' · ' + slotLabel(s)) + '</p><h2 class="sheet__title" id="artist-name">' + esc(s.artist) + '</h2><p class="sheet__line">' + stageTag(s.stageId, S) + esc(bits.length ? ' · ' + bits.join(' · ') : '') + '</p>' +
      (friends.length ? '<div class="who" id="artist-who">' + avatars(friends, S, 3) + '<span>' + esc(L.friendsLine(s.id, S)) + '</span></div>' : '') +
      /* V8 wave 2 · one primary per state: not saved -> "I'm going" · saved -> the way to the stage (leaving is the quiet one, never a red button first) ·
         guest -> the scan that lets you save it */
      '<div class="sheet__actions">' +
      (S.mode !== 'in' ? btn({ label: D.lineup.guestCta, act: 'scan', variant: 'primary', block: true, icon: 'scan', elId: 'artist-scan' }) +
                         btn({ label: D.lineup.stageCta, act: 'show-stage', id: s.stageId, variant: 'quiet', block: true, elId: 'artist-stage' })
        : g ? btn({ label: D.lineup.stageCta, act: 'show-stage', id: s.stageId, variant: 'primary', block: true, elId: 'artist-stage' }) +
              btn({ label: D.lineup.removeCta, act: 'going', id: s.id, variant: 'quiet', block: true, elId: 'artist-going' })
            : btn({ label: D.lineup.addCta, act: 'going', id: s.id, variant: 'primary', block: true, elId: 'artist-going' }) +
              btn({ label: D.lineup.stageCta, act: 'show-stage', id: s.stageId, variant: 'quiet', block: true, elId: 'artist-stage' })) + '</div>';
  };
  /* A radio row. end = optional right-hand text (a price); the check mark shows only on the selected row. */
  function option(act, kind, value, label, sel, sub, end) {
    return '<button type="button" class="option' + on(sel) + '" role="radio" aria-checked="' + !!sel + '" data-act="' + act + '"' + attr('data-kind', kind) + ' data-value="' + esc(value) + '">' +
      '<span class="option__body"><span class="option__label">' + esc(label) + '</span>' + (sub ? '<span class="option__sub">' + esc(sub) + '</span>' : '') + '</span>' +
      (end ? '<span class="option__end">' + esc(end) + '</span>' : '') +
      '<span class="option__mark" aria-hidden="true">' + icon('check') + '</span></button>';
  }
  sheets.filter = function (S) {
    var kind = S.sheet.kind, cur = S.lineup[kind], opts;
    if (kind === 'stage') opts = [{ id: 'all', label: D.lineup.allStages }].concat(L.stagesOn().map(function (st) { return { id: st.id, label: L.stageName(st.id, S.festival) }; }));      /* V10 · only the stages that play in this festival, for this band */
    else opts = D.hours.map(function (h) { return { id: h.id, label: h.id === 'all' ? D.lineup.anyTime : h.label }; });
    return '<h2 class="sheet__title">' + esc(kind === 'stage' ? D.lineup.stageTitle : D.lineup.hourTitle) + '</h2>' +
      '<div class="options" id="filter-options" role="radiogroup">' + opts.map(function (o) { return option('set-filter', kind, o.id, o.label, o.id === cur); }).join('') + '</div>';
  };
  sheets.place = function (S) {
    var m = L.markerById(S.sheet.markerId), cat = L.catOf(m.cat), isStage = m.cat === 'stage' && m.stageId;
    var locked = L.placeLocked(m, S), liveHere = isStage && !!L.stageNowNext(m.stageId).now, reports = S.games && S.games.radar ? S.games.radar.reports : null;
    var line = locked ? fmt(D.map.needs, { tier: m.needsName }) : L.placeLine(m, S.festival, reports);
    if (L.isMinor(S) && m.kind === 'bar') line = D.map.minorBar + line;      /* a bar on an Under 18 band: soft drinks only, said first */
    /* V8 wave 2 · every place sheet has exactly ONE route button (data-act="route"). It is the primary (#place-primary) on a normal place and on a stage;
       on a place this pass does not open the primary is Upgrade Pass (a guest: the ticket shop) and the route is the quiet #place-route.
       A stage adds the quiet "See who's playing"; a place with a queue adds the quiet "Report the line". */
    var route = fmt(D.map.routeCta, { n: L.walkMin(m) });
    return '<p class="sheet__kicker"' + (isStage ? ' data-stage="' + m.stageId + '"' : '') + '>' + (liveHere ? liveMark(true) + esc(' · ') : '') + esc((cat ? cat.one : '') + ' · ' + fmt(D.map.walk, { n: L.walkMin(m) })) + '</p>' +
      '<h2 class="sheet__title" id="place-name">' + esc(L.markerName(m, S.festival)) + '</h2>' +
      '<p class="sheet__line" id="place-line">' + esc(minorWords(line, S)) + '</p>' +
      '<div class="sheet__actions">' +
      (locked ? btn({ label: D.meCopy.upgradeCta, act: S.mode === 'in' ? 'open-upgrade' : 'open-tickets', variant: 'primary', block: true, elId: 'place-primary' }) +
                btn({ label: route, act: 'route', id: m.id, variant: 'quiet', block: true, elId: 'place-route' })
              : btn({ label: route, act: 'route', id: m.id, variant: 'primary', block: true, elId: 'place-primary' })) +
      (isStage ? btn({ label: D.map.lineupCta, act: 'stage-lineup', id: m.stageId, variant: 'quiet', block: true, elId: 'place-lineup' }) : '') +
      (!locked && L.queueOf(m, reports) && S.mode === 'in' ? btn({ label: D.map.reportCta, act: 'open-report', value: m.id, variant: 'quiet', block: true, elId: 'place-report' }) : '') + '</div>';
  };
  sheets.mapmore = function (S) {
    return '<h2 class="sheet__title">' + esc(D.map.moreTitle) + '</h2>' +
      '<div class="chips chips--wrap" id="map-cats">' + D.map.cats.map(function (c) {
        var sel = L.has(S.map.filters, c.id);
        return '<button type="button" class="chip' + on(sel) + '" data-act="map-filter" data-value="' + c.id + '" aria-pressed="' + sel + '">' + icon(c.icon) + '<span>' + esc(catLabel(c, S)) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="sheet__actions">' + btn({ label: D.map.doneCta, act: 'close-sheet', variant: 'primary', block: true }) + '</div>';
  };
  sheets.checkout = function (S) {
    var st = S.sheet, c = L.cartItem(S.cart), T = D.tickets, minor = L.isMinor(S);
    if (st.step === 'done' || !c) {
      return '<div class="done" id="order-done"><span class="done__ok">' + icon('check') + '</span><h2 class="sheet__title">' + esc(minor ? T.askedTitle : T.doneTitle) + '</h2>' +
        '<p class="sheet__line">' + esc(minor ? T.askedLine : S.mode === 'in' ? T.doneLineIn : T.doneLineGuest) + '</p></div>' +
        '<div class="sheet__actions">' + btn({ label: T.doneCta, act: 'close-sheet', variant: 'primary', block: true, elId: 'order-close' }) + '</div>';
    }
    return '<h2 class="sheet__title">' + esc(T.orderTitle) + '</h2>' +
      '<div class="order" id="order"><div class="order__row"><span class="order__name">' + esc(c.item.name) + '</span>' +
      '<span class="stepper"><button type="button" class="stepper__btn" data-act="qty" data-value="-1" aria-label="One less"' + (c.qty <= 1 ? ' disabled' : '') + '>' + icon('minus') + '</button><span class="stepper__n" id="qty">' + c.qty + '</span>' +
      '<button type="button" class="stepper__btn" data-act="qty" data-value="1" aria-label="One more"' + (c.qty >= 8 ? ' disabled' : '') + '>' + icon('plus') + '</button></span></div>' +
      '<div class="order__row order__row--total"><span>' + esc(T.total) + '</span><span class="order__total" id="order-total">' + L.eur(c.total) + '</span></div></div>' +
      '<div class="sheet__actions">' + btn({ label: minor ? T.askCta : fmt(T.payCta, { total: L.eur(c.total) }), act: 'pay', variant: 'primary', block: true, elId: 'pay-btn' }) + '</div>' + fineprint(T.simulated);
  };

  window.V6_VIEWS = {
    h: { esc: esc, icon: icon, src: src, img: img, on: on, attr: attr, fmt: fmt, seg: seg, row: row, section: section, list: list, btn: btn, avatar: avatar, meAvatar: meAvatar, avatars: avatars,
         empty: empty, hdr: hdr, fineprint: fineprint, option: option, goingBtn: goingBtn, liveMark: liveMark, stageTag: stageTag,
         timeLabel: timeLabel, slotLabel: slotLabel, passDates: passDates, tierLine: tierLine, minorWords: minorWords, catLabel: catLabel },
    stagebar: stagebar, statusbar: statusbar, dock: dock,
    screens: { home: guestHome, tickets: tickets, lineup: lineup, map: map },
    pages: { tickets: tickets },
    sheets: sheets,
    parts: { mapFilters: mapFilters, mapTools: mapTools, routePill: routePill, paybar: paybar, dayPills: dayPills, schedule: schedule, calendar: calendar, setRow: setRow }
  };
})();
