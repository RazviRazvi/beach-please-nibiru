/* assets/v10_lineup.js — BANDA V10 · Lineup overhaul, Calendar banner, the pre-scan landing, Tickets, the Battle Pass skin (contract V10 section 3).
   Loads after app_views2.js and before the engine. Replaces templates by assignment (the seam of contract section 2) and registers one extension, id "lineup".

   V6_VIEWS.screens.lineup   the Schedule: day pills, the headliner carousel (section.hl#hl), filters, set rows with a leading time column and a photograph,
                             the 2025 strip (section.alumni#alumni); the Calendar: V9's grid over span.cal__banner#cal-banner
   V6_VIEWS.sheets.artist    V9's artist sheet with the artist's photograph on top (div.artistphoto#artist-photo)
   V6_VIEWS.screens.home     the guest landing: section.hero.lhero#hero, section.scan-card#scan-card, section.lstrip#hl-strip, section#home-tickets, V9's three lists
   V6_VIEWS.screens.tickets  (and pages.tickets) three segments, rich tier cards, sheets.tixpreview, the add-ons with sheets.extra
   V6_VIEWS.parts.tasksPane  V9's pane with the Battle Pass card skinned (span.pass__skin#pass-skin, span.pass__logo#pass-logo)
   window.V10_LINEUP         { version: '10.0', state(), extras, headliners(dayId), initials(name) }

   Pictures come from window.V10_MEDIA (artist(name) -> { thumb, hero, credit, kind, pos } or null). No photograph -> a typographic monogram, never a stand-in face.
   Templates are pure (state in, markup out). The carousel's pointer work lives in the extension at the end of the file. */
(function () {
  'use strict';
  var W = window, doc = document;
  var D = W.V6_DATA, L = W.V6_LOGIC, V = W.V6_VIEWS;
  if (!D || !L || !V || !V.h) return;
  var h = V.h, esc = h.esc, icon = h.icon, fmt = h.fmt, on = h.on;

  var HL_MS = 4200;                 /* the carousel advances every 4.2 s (divided by the test speed through ctx.ensure) */
  var HL_MAX = 4;                   /* at most four headliners a day */
  var HL_HOLD_MS = 6000;            /* it waits this long after the last touch, tap or drag on it */
  var HL_START = 6, HL_COMMIT = 48, HL_FLICK = 0.45, HL_FLICK_MIN = 16, HL_WINDOW = 80, HL_RUBBER = 0.32;      /* phone px, px per ms, ms */

  var ctx = null;                   /* the engine's context, kept from attach */
  var drag = null;                  /* { pointer, x0, y0, scale, on, dx, samples, index, count } while a pointer is down on the carousel */
  var hover = false, pressed = false, focusIn = false, held = false;
  var seen = { mode: null, extras: [], asked: [] };

  function media() { return W.V10_MEDIA || null; }
  function art(name) {
    var M = media();
    if (!M || typeof M.artist !== 'function') return null;
    try { return M.artist(name) || null; } catch (e) { return null; }
  }
  /* kind: 'word' = the lettering alone · 'mark' = the compact mark · 'color' = the emblem in its official inks (its triangle takes currentColor) */
  function logo(S, kind) {
    var M = media(), lg = M && M.logos ? M.logos : null;
    if (!lg) return '';
    if (S.festival === 'nb') return (kind === 'mark' ? lg.nbMark : lg.nb) || '';
    return (kind === 'mark' ? lg.bpMark : kind === 'color' ? (lg.bpColor || lg.bp) : lg.bp) || '';
  }
  function banner(S, key) {
    var M = media(), b = M && M.banners ? M.banners : null;
    if (!b) return null;
    var x = S.festival === 'nb' ? (b[key + 'Nb'] || b[key]) : b[key];
    return x && x.src ? x : null;
  }
  /* One or two initials for the monogram tile: "Playboi Carti" -> PC · "Yeat" -> Y · "B.U.G. Mafia" -> BM */
  function initials(name) {
    var words = String(name || '').replace(/[.'’]/g, '').split(/[^0-9A-Za-zÀ-ɏ]+/).filter(function (w) { return w && !/^(x|and|the|feat|ft)$/i.test(w); });
    if (!words.length) return '?';
    return (words[0].charAt(0) + (words.length > 1 ? words[words.length - 1].charAt(0) : '')).toUpperCase();
  }
  function mono(name, cls) { return '<span class="set__mono' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + esc(initials(name)) + '</span>'; }
  function clampN(n, lo, hi) { return n < lo ? lo : n > hi ? hi : n; }
  /* V-04 · NIBIRU mode: an act that only has Beach, Please! line-up artwork (kind "press") is shown without that festival's colour and site name */
  function pressNb(S, a) { return !!a && a.kind === 'press' && S.festival === 'nb'; }
  function creditOf(S, a) { return !a || !a.credit ? '' : pressNb(S, a) ? 'Festival press image' : a.credit; }
  /* A19 · an estimated hour carries a leading ~ wherever it is printed */
  function isEst(s) { return !!s && s.timeVerified === false; }
  function timeText(s) { var t = typeof L.timeLabel === 'function' ? L.timeLabel(s) : null; return t || (isEst(s) ? '~' + s.time : String(s.time)); }
  function timeHtml(s) {
    var t = timeText(s);
    return t.charAt(0) === '~' ? '<span class="est" aria-hidden="true">~</span>' + esc(t.slice(1)) : esc(t);
  }
  function estLabel(s) { return isEst(s) ? ' aria-label="' + esc('about ' + s.time + ', estimated') + '"' : ''; }
  /* A18 · a pass is a Beach, Please! product in both modes: its dates, its day count and its stage names never follow the festival on screen */
  function passDays() {
    var n = typeof L.passDays === 'function' ? Number(L.passDays()) : 0, bp = D.fest && D.fest.bp;
    return n > 0 ? n : bp && bp.days && bp.days.length ? bp.days.length : D.days.length;
  }
  function passDates() {
    var t = typeof L.passDates === 'function' ? L.passDates() : '';
    return t || L.fest('bp').dates;
  }
  function passPlace() { return D.passInfo ? D.passInfo.place : L.fest('bp').place; }
  function passStages() { return L.listWords(D.stages.map(function (st) { return st.name; })); }

  /* =====================================================================================================
     LINEUP · the headliners of a day and the carousel
     ===================================================================================================== */
  function headliners(dayId) {
    var list;
    if (typeof L.headliners === 'function') list = L.headliners(dayId) || [];
    else list = L.setsOfDay(dayId).filter(function (s) { return s.headliner || s.big; });
    if (!list.length) { var hd = L.headliner(dayId); if (hd) list = [hd]; }
    return list.length > HL_MAX ? list.slice(list.length - HL_MAX) : list.slice();
  }
  function hlOn(S) { return S.lineup.stage === 'all' && S.lineup.hour === 'all'; }
  function hlList(S) { return hlOn(S) ? headliners(S.lineup.day) : []; }
  function hlIndex(S, n) {
    var i = S.lineup.hlDay == null || S.lineup.hlDay === S.lineup.day ? Number(S.lineup.hl) || 0 : 0;
    return n > 0 ? clampN(Math.round(i), 0, n - 1) : 0;
  }
  function scheduleShown(S) { return S.tab === 'lineup' && !S.page && !(S.mode === 'in' && S.lineup.view === 'calendar'); }
  /* 'on' = the timer runs · 'paused' = it would, but the user is on it · 'off' = it cannot (reduced motion, one slide, something over the Schedule) */
  function autoState(S, n) {
    if (S.motion === 'reduced' || n < 2 || !scheduleShown(S) || S.sheet) return 'off';
    return hover || pressed || held || focusIn || (drag && drag.on) ? 'paused' : 'on';
  }
  function trackStyle(index, dx) {
    return 'transform:translate3d(calc(' + (-index * 100) + '% + ' + (Math.round((dx || 0) * 10) / 10) + 'px),0,0)';
  }
  function slide(S, s, i, n, idx) {
    var a = art(s.artist), live = L.isLive(s), d = L.dayById(s.day), cur = i === idx;
    var src = a && a.hero ? a.hero : a && a.thumb && !h.src(s.art || 'fest:0', S) ? a.thumb : h.src(s.art || 'fest:0', S);
    var pos = a && a.hero && a.pos ? ' style="object-position:' + esc(a.pos) + '"' : '';
    var kick = s.day === D.today ? 'Tonight’s headliners' : (d ? d.dow + ' ' : '') + 'headliners';
    var len = String(s.artist).length;
    return '<article class="hl__slide' + (cur ? ' is-on' : '') + (live ? ' is-live' : '') + (len > 18 ? ' hl__slide--xlong' : len > 11 ? ' hl__slide--long' : '') + (a && a.hero ? '' : ' hl__slide--fest') +
      '" data-id="' + s.id + '" data-stage="' + s.stageId + '"' + (cur ? '' : ' inert') + '>' +
      '<img class="hl__img' + (pressNb(S, a) ? ' set__img--press' : '') + '" src="' + src + '" alt="" draggable="false"' + pos + '>' +
      '<span class="hl__scrim" aria-hidden="true"></span>' +
      '<button type="button" class="hl__main" data-act="open-artist" data-id="' + s.id + '">' +
        '<span class="hl__kicker">' + (live ? h.liveMark() : '') + '<span class="hl__kick">' + esc(kick) + '</span>' + (n > 1 ? '<span class="hl__count">' + (i + 1) + ' / ' + n + '</span>' : '') + '</span>' +
        '<span class="hl__name t-display">' + esc(s.artist) + '</span>' +
        '<span class="hl__meta">' + h.stageTag(s.stageId, S) + esc(' · ') + '<span class="hl__time"' + estLabel(s) + '>' + timeHtml(s) + '</span></span></button>' +
      (S.mode === 'in' ? h.goingBtn(S, s) : '') + '</article>';
  }
  function carousel(S) {
    var list = hlList(S), n = list.length;
    if (!n) return '';
    var idx = hlIndex(S, n), dragging = !!(drag && drag.on);
    return '<section class="hl' + (dragging ? ' is-dragging' : '') + '" id="hl" data-count="' + n + '" data-index="' + idx + '" data-auto="' + autoState(S, n) + '" data-day="' + esc(S.lineup.day) + '" aria-roledescription="carousel" aria-label="Headliners">' +
      '<div class="hl__track" id="hl-track" style="' + trackStyle(idx, dragging ? drag.dx : 0) + '">' + list.map(function (s, i) { return slide(S, s, i, n, idx); }).join('') + '</div>' +
      (n > 1 ? '<button type="button" class="hl__nav hl__nav--prev" id="hl-prev" data-act="hl-prev" aria-label="Previous headliner">' + icon('chevron-left') + '</button>' +
               '<button type="button" class="hl__nav hl__nav--next" id="hl-next" data-act="hl-next" aria-label="Next headliner">' + icon('chevron-right') + '</button>' : '') +
      '<div class="hl__dots" id="hl-dots">' + list.map(function (s, i) {
        return '<button type="button" class="hl__dot' + on(i === idx) + '" data-act="hl-go" data-value="' + i + '" aria-label="' + esc('Headliner ' + (i + 1) + ' of ' + n + ': ' + s.artist) + '"' + (i === idx ? ' aria-current="true"' : '') + '><i aria-hidden="true"></i></button>';
      }).join('') + '</div></section>';
  }

  /* ---------- day pills, filters, rows ---------- */
  function dayPills(S) {
    if (window.V11_SEASON && window.V11_SEASON.long()) return window.V11_SEASON.strip(S, window.V6_VIEWS.h);
    return '<div class="daypills" id="daypills" role="tablist" aria-label="Festival day" data-count="' + D.days.length + '">' + D.days.map(function (d) {
      var sel = d.id === S.lineup.day;
      return '<button type="button" class="daypill' + on(sel) + (d.id === D.today ? ' is-today' : '') + '" role="tab" aria-selected="' + sel + '" data-act="day" data-value="' + d.id + '" aria-label="' + esc(d.long) + '">' +
        '<span class="daypill__dow">' + esc(d.dow) + '</span><span class="daypill__num">' + esc(d.num) + '</span></button>';
    }).join('') + '</div>';
  }
  function filterChip(S, kind) {
    var v = S.lineup[kind], label, hr;
    if (kind === 'stage') label = v === 'all' ? D.lineup.allStages : L.stageName(v, S.festival);
    else { hr = L.byId(D.hours, v); label = v === 'all' || !hr ? D.lineup.anyTime : hr.label; }
    return '<button type="button" class="chip chip--select' + on(v !== 'all') + '" id="filter-' + kind + '" data-act="open-filter" data-value="' + kind + '" aria-haspopup="dialog"><span>' + esc(label) + '</span>' + icon('chevron-down') + '</button>';
  }
  function setPhoto(name, S) {
    var a = art(name);
    return '<span class="set__photo">' + (a && a.thumb ? '<img class="set__img' + (pressNb(S, a) ? ' set__img--press' : '') + '" src="' + a.thumb + '" alt="" width="44" height="44" draggable="false">' : mono(name)) + '</span>';
  }
  /* A row, left to right: the time (or the LIVE pill) · the photograph · the name and one line · Going. */
  function setRow(S, s) {
    var g = L.has(S.going, s.id), friends = S.mode === 'in' ? L.friendsLine(s.id, S) : '', live = L.isLive(s);
    return '<article class="set' + (g ? ' is-going' : '') + (live ? ' is-live' : '') + '" data-id="' + s.id + '" data-stage="' + s.stageId + '">' +
      '<button type="button" class="set__main" data-act="open-artist" data-id="' + s.id + '"><span class="set__time' + (live ? ' set__time--live' : '') + (isEst(s) ? ' set__time--est' : '') + '"' + (live ? '' : estLabel(s)) + '>' + (live ? h.liveMark(true) + '<span class="set__start"' + estLabel(s) + '>' + timeHtml(s) + '</span>' : timeHtml(s)) + '</span>' + setPhoto(s.artist, S) +
      '<span class="set__body"><span class="set__name">' + esc(s.artist) + '</span><span class="set__meta">' + h.stageTag(s.stageId, S) + (friends ? '<span class="set__friends">' + esc(' · ' + friends) + '</span>' : '') + '</span></span></button>' +
      (S.mode === 'in' ? h.goingBtn(S, s) : '') + '</article>';
  }
  /* The 2025 strip: who played here last year (Beach, Please! only). */
  function alumni(S) {
    var E = D.editions && D.editions.y2025;
    if (!E || !E.artists || !E.artists.length) return '';
    return '<section class="alumni" id="alumni"><div class="section__head"><h2 class="section__title">' + esc(E.title || '2025 edition') + '</h2><span class="section__aside">' + esc(E.aside || 'They played here') + '</span></div>' +
      '<div class="alumni__grid">' + E.artists.slice(0, 6).map(function (x) {
        var a = art(x.name), src = a ? (a.hero || a.thumb) : null;
        return '<article class="alumni__card"><span class="alumni__photo">' + (src ? '<img class="alumni__img" src="' + src + '" alt="" draggable="false"' + (a.hero && a.pos ? ' style="object-position:' + esc(a.pos) + '"' : '') + '>' : mono(x.name)) + '</span>' +
          '<span class="alumni__name">' + esc(x.name) + '</span>' + (x.blurb ? '<span class="alumni__fact">' + esc(x.blurb) + '</span>' : '') + '</article>';
      }).join('') + '</div>' + h.fineprint(E.note, 'alumni-note') + alumniCredit(E.artists.slice(0, 6)) + '</section>';
  }
  /* A-05 · three of the six photographs are under licences that require credit: one readable line names every picture shown */
  function alumniCredit(list) {
    var open = [], press = [];
    list.forEach(function (x) {
      var a = art(x.name);
      if (!a || !(a.hero || a.thumb)) return;
      if (a.kind === 'open' && a.credit) open.push(x.name + ': ' + a.credit); else press.push(x.name);
    });
    if (!open.length && !press.length) return '';
    var txt = 'Photographs. ' + open.join('; ') + (open.length ? '. ' : '') + (press.length ? L.listWords(press) + ': festival press ' + (press.length === 1 ? 'image' : 'images') + ', not cleared.' : '');
    return '<p class="alumni__credit" id="alumni-credit">' + esc(txt) + '</p>';
  }
  function schedule(S) {
    var f = S.lineup, sets = L.filterSets(f), now = L.fm(D.now), today = f.day === D.today, guest = S.mode === 'guest';
    var ahead = today ? sets.filter(function (s) { return L.fm(s.end) > now; }) : sets, earlier = today ? sets.filter(function (s) { return L.fm(s.end) <= now; }) : [];
    return carousel(S) +
      '<div class="filters" id="lineup-filters">' + filterChip(S, 'stage') + filterChip(S, 'hour') + '</div>' +
      (guest ? h.fineprint(D.lineup.guestNote, 'lineup-note') : '') +
      (sets.length ? (ahead.length ? '<div class="sets" id="sets">' + ahead.map(function (s) { return setRow(S, s); }).join('') + '</div>' : '') +
          (earlier.length ? '<p class="sets__label" id="earlier-label">' + esc(D.lineup.earlier) + '</p><div class="sets sets--past" id="sets-earlier">' + earlier.map(function (s) { return setRow(S, s); }).join('') + '</div>' : '')
        : W.V11_SEASON && W.V11_SEASON.long() && !L.setsOfDay(f.day).length ? h.empty({ id: 'sets-none', icon: 'calendar', title: 'No concert listed yet', line: 'The Promenade is open from 17:00 to 03:00, with street shows until 21:00.' })
        : h.empty({ id: 'sets-empty', title: D.lineup.emptyTitle, action: h.btn({ label: D.lineup.clearCta, act: 'clear-filters' }) })) +
      (guest ? '' : h.fineprint(L.fest(S.festival).lineupNote, 'lineup-note')) +
      alumni(S);
  }
  function calBanner(S) {
    var b = banner(S, 'calendar');
    return '<span class="cal__banner' + (b ? '' : ' cal__banner--none') + '" id="cal-banner" aria-hidden="true"' + (b ? ' style="background-image:url(' + b.src + ')"' : '') + '></span>';
  }
  function lineup(S) {
    var inMode = S.mode === 'in', view = inMode && S.lineup.view === 'calendar' ? 'calendar' : 'schedule';
    var cal = V.parts && typeof V.parts.calendar === 'function' ? V.parts.calendar : null;
    return '<div class="view view--lineup lx" id="view" data-lineup="' + view + '">' +
      (view === 'calendar' ? calBanner(S) : '') +
      h.hdr(S, { title: D.lineup.title, me: true }) +
      (inMode ? h.seg('lineup-seg', 'lineup-view', D.lineup.views, view) : '') + dayPills(S) +
      (view === 'calendar' && cal ? cal(S) : schedule(S)) + '</div>';
  }

  /* ---------- the artist sheet: V9's, with the photograph on top ---------- */
  function artistPhoto(s, S) {
    var a = art(s.artist), px = pressNb(S, a) ? ' artistphoto--press' : '', cr = creditOf(S, a);
    if (a && a.hero) {
      return '<div class="artistphoto artistphoto--hero' + px + '" id="artist-photo"><img class="artistphoto__img" src="' + a.hero + '" alt="' + esc(s.artist) + '" draggable="false"' + (a.pos ? ' style="object-position:' + esc(a.pos) + '"' : '') + '>' +
        '<span class="artistphoto__scrim" aria-hidden="true"></span>' + (cr ? '<span class="artistphoto__credit">' + esc(cr) + '</span>' : '') + '</div>';
    }
    if (a && a.thumb) {
      return '<div class="artistphoto artistphoto--thumb' + px + '" id="artist-photo"><img class="artistphoto__img" src="' + a.thumb + '" alt="' + esc(s.artist) + '" width="96" height="96" draggable="false">' +
        (cr ? '<span class="artistphoto__credit">' + esc(cr) + '</span>' : '') + '</div>';
    }
    return '<div class="artistphoto artistphoto--mono" id="artist-photo">' + mono(s.artist) + '</div>';
  }
  function artistSheet(S) {
    var s = L.setById(S.sheet.setId);
    if (!s) return '';
    var d = L.dayById(s.day), g = L.has(S.going, s.id), friends = S.mode === 'in' ? L.friendsGoing(s.id, S) : [];
    var bits = [s.genre, s.from].filter(Boolean), live = L.isLive(s), btn = h.btn;
    var est = isEst(s), slot = String(L.slot(s));
    if (est && slot.charAt(0) !== '~') slot = '~' + slot;
    return artistPhoto(s, S) +
      '<p class="sheet__kicker">' + (live ? h.liveMark(true) + esc(' · ') : '') + esc((L.fm(s.time) >= 1440 ? fmt(D.lineup.nightOf, { day: d.long }) : d.long) + ' · ') + '<span class="artist__slot" id="artist-slot"' + estLabel(s) + '>' + esc(slot) + '</span></p><h2 class="sheet__title artistname" id="artist-name">' + esc(s.artist) + '</h2><p class="sheet__line">' + h.stageTag(s.stageId, S) + esc(bits.length ? ' · ' + bits.join(' · ') : '') + '</p>' +
      (est ? '<p class="artist__est" id="artist-est">Estimated time: the evening was published, not the hour.</p>' : '') +
      (friends.length ? '<div class="who" id="artist-who">' + h.avatars(friends, S, 3) + '<span>' + esc(L.friendsLine(s.id, S)) + '</span></div>' : '') +
      '<div class="sheet__actions">' +
      (S.mode !== 'in' ? btn({ label: D.lineup.guestCta, act: 'scan', variant: 'primary', block: true, icon: 'scan', elId: 'artist-scan' }) +
                         btn({ label: D.lineup.stageCta, act: 'show-stage', id: s.stageId, variant: 'quiet', block: true, elId: 'artist-stage' })
        : g ? btn({ label: D.lineup.stageCta, act: 'show-stage', id: s.stageId, variant: 'primary', block: true, elId: 'artist-stage' }) +
              btn({ label: D.lineup.removeCta, act: 'going', id: s.id, variant: 'quiet', block: true, elId: 'artist-going' })
            : btn({ label: D.lineup.addCta, act: 'going', id: s.id, variant: 'primary', block: true, elId: 'artist-going' }) +
              btn({ label: D.lineup.stageCta, act: 'show-stage', id: s.stageId, variant: 'quiet', block: true, elId: 'artist-stage' })) + '</div>';
  }

  /* =====================================================================================================
     THE PRE-SCAN LANDING (guest Home)
     ===================================================================================================== */
  function dayCount() {
    if (D.edition && D.edition.countLine) return String(D.edition.countLine);
    var ids = D.days.map(function (d) { return d.id; }), i = ids.indexOf(D.today);
    return i >= 0 ? 'Day ' + (i + 1) + ' of ' + ids.length + ' · on now' : ids.length + ' days';
  }
  /* The landing strip: of each day the last headliner that has a hero picture; the last four days (A10). With no hero at all (a festival without artwork)
     the last headliner of each day stands in with its small picture or its monogram, so the strip never vanishes. */
  function editionHeadliners() {
    if (D.edition && D.edition.strip) return D.edition.strip.map(function (id) { return L.setById(id); }).filter(Boolean);
    var out = [], plain = [];
    D.days.forEach(function (d) {
      var list = headliners(d.id), i, a;
      if (list.length) plain.push(list[list.length - 1]);
      for (i = list.length - 1; i >= 0; i--) { a = art(list[i].artist); if (a && a.hero) { out.push(list[i]); break; } }
    });
    return (out.length ? out : plain).slice(-4);
  }
  function stripCard(S, s) {
    var a = art(s.artist), src = a ? (a.hero || a.thumb) : null, d = L.dayById(s.day);
    return '<button type="button" class="lstrip__card" data-act="open-artist" data-id="' + s.id + '">' +
      '<span class="lstrip__photo">' + (src ? '<img class="lstrip__img' + (pressNb(S, a) ? ' set__img--press' : '') + '" src="' + src + '" alt="" draggable="false"' + (a.hero && a.pos ? ' style="object-position:' + esc(a.pos) + '"' : '') + '>' : mono(s.artist)) + '</span>' +
      '<span class="lstrip__text"><span class="lstrip__name">' + esc(s.artist) + '</span><span class="lstrip__day">' + esc((d ? d.dow + ' ' + d.num + (d.mon ? ' ' + d.mon : '') : '') + ' · ') + '<span class="lstrip__time"' + estLabel(s) + '>' + esc(timeText(s)) + '</span></span></span></button>';
  }
  function featuredPass(S, t) {
    var m = tierMeta('pass', t, S);
    return '<button type="button" class="lpass" data-act="tix-preview" data-kind="pass" data-id="' + t.id + '" data-tone="' + m.tone + '">' +
      (m.badge ? '<span class="tier__badge">' + esc(m.badge) + '</span>' : '') +
      '<span class="lpass__name">' + esc(t.name) + '</span><span class="lpass__line">' + esc(m.line) + '</span>' +
      '<span class="lpass__foot"><span class="lpass__price">' + L.eur(t.price) + '</span><span class="lpass__unit">' + esc(m.unit) + '</span></span></button>';
  }
  function landing(S) {
    var F = L.fest(S.festival), G = D.guest, lead = L.liveLead(), ban = banner(S, 'tickets'), lg = logo(S, 'color');
    var strip = editionHeadliners(), feat = ['ga', 'gc'].map(function (id) { return L.byId(D.tiers, id); }).filter(Boolean);
    if (feat.length < 2) feat = D.tiers.slice(0, 2);
    return '<div class="view view--home landing" id="view">' +
      '<section class="hero lhero' + (lg ? ' lhero--logo' : '') + '" id="hero">' +
        (ban ? '<img class="hero__img" src="' + ban.src + '" alt="" draggable="false">' : h.img(F.hero, S, 'hero__img', '')) + '<span class="hero__scrim"></span>' +
        '<div class="hero__text lhero__text">' +
          (lg ? '<span class="lhero__logo" id="hero-logo">' + lg + '</span>' : '') +
          '<h1 class="hero__title t-display" id="hero-title">' + esc(F.wordmark) + '</h1>' +
          '<p class="hero__kicker" id="hero-kicker">' + esc(F.dates + ' · ' + F.place) + '</p>' +
          '<p class="lhero__count" id="hero-count">' + esc(dayCount()) + '</p></div></section>' +
      '<section class="scan-card" id="scan-card">' +
        '<h2 class="scan-card__title">' + esc(G.scan.title) + '</h2>' +
        '<button type="button" class="btn btn--primary btn--block scanbtn" id="scan-btn" data-act="scan">' + icon('scan') + '<span>Scan wristband to unlock festival mode</span></button>' +
        '<button type="button" class="btn btn--secondary btn--block" id="home-buy-tickets" data-act="open-tickets" data-value="pass">' + icon('ticket') + '<span>Buy tickets</span></button>' +
      '</section>' +
      (strip.length ? '<section class="section lstrip" id="hl-strip" data-count="' + strip.length + '"><div class="section__head"><h2 class="section__title">Headliners</h2><span class="section__aside">' + esc(F.dates) + '</span></div>' +
        '<div class="lstrip__grid">' + strip.map(function (s) { return stripCard(S, s); }).join('') + '</div></section>' : '') +
      '<section class="section" id="home-tickets"><div class="section__head"><h2 class="section__title">' + 'Tickets' + '</h2><span class="section__aside">' + esc((D.passInfo ? D.passInfo.aside : daysUnit()) + ' · from ' + L.eur(Math.min.apply(null, D.tiers.map(function (t) { return t.price; })))) + '</span></div>' +
        '<div class="lpasses">' + feat.map(function (t) { return featuredPass(S, t); }).join('') + '</div>' +
        '<button type="button" class="btn btn--secondary btn--block lall" id="home-tickets-all" data-act="tab" data-value="tickets"><span>' + esc(D.tickets.allCta || 'See all passes and camping') + '</span>' + icon('arrow-right') + '</button></section>' +
      h.section(G.planTitle, h.list(G.plan.map(function (r) { return h.row({ act: r.act, value: r.value, icon: r.icon, title: r.title, sub: r.sub, chevron: true }); }).join('')), 'home-plan') +
      h.section(G.infoTitle, h.list(G.info.map(function (id) { var p = L.byId(D.pages, id); return p ? h.row({ act: 'open-page', value: p.id, icon: p.icon, title: p.title, chevron: true }) : ''; }).join('')), 'home-info') +
      h.section(G.newsTitle, h.list(F.news.map(function (n) { return h.row({ title: n.title, sub: n.date, cls: 'row--news' }); }).join('')), 'home-news') +
      '</div>';
  }

  /* =====================================================================================================
     TICKETS · Passes | Camping | Add-ons
     ===================================================================================================== */
  var TIER_META = {
    ga:      { tone: 'steel',  badge: '',               photo: 'fest:0', perks: ['Entry on all {n} days', 'All three stages', 'Cashless wristband'] },
    gaplus:  { tone: 'sky',    badge: '',               photo: 'fest:1', perks: ['Fast Lane at the gates', 'Entry on all {n} days', 'All three stages'] },
    gc:      { tone: 'gold',   badge: 'Front of stage', photo: 'fest:2', perks: ['Golden Circle at the Main Stage', 'Fast Lane at the gates', 'Entry on all {n} days'] },
    vip:     { tone: 'violet', badge: 'Raised platform', photo: 'fest:3', perks: ['Raised VIP platform', 'Fast Lane at the gates', 'Entry on all {n} days'] },
    ultra:   { tone: 'ember',  badge: '',               photo: 'fest:1', perks: ['Ultra VIP platform', 'VIP platform included', 'Fast Lane at the gates'] },
    ultragc: { tone: 'ember',  badge: '',               photo: 'fest:2', perks: ['Ultra VIP platform', 'Golden Circle at the Main Stage', 'Fast Lane at the gates'] },
    camp_pass: { tone: 'moss', photo: 'fest:3' }, camp_pre: { tone: 'moss', photo: 'fest:0' },
    glamp_2: { tone: 'sand', photo: 'fest:1' }, glamp_4: { tone: 'sand', photo: 'fest:2' }, camp_van: { tone: 'sky', photo: 'fest:3' }
  };
  function daysUnit() { var n = passDays(); return n + (n === 1 ? ' day' : ' days'); }
  /* What a card and the preview sheet say about one item. Everything comes from the item's own line and rights; an Under 18 band never reads about a bar. */
  function tierMeta(kind, it, S) {
    var m = TIER_META[it.id] || {}, n = passDays(), minor = L.isMinor(S), rights = it.rights || [], perks, full = [];
    if (it.full) return { tone: it.tone, badge: it.badge || (kind === 'pass' && it.price === Math.min.apply(null, D.tiers.map(function (t) { return t.price; })) ? 'Lowest price' : ''), photo: it.photo, perks: it.perks, full: it.full, line: it.line, unit: it.unit };
    function days(t) { return fmt(t, { n: n }); }
    function clean(t) { return minor ? String(t).replace(/ with its own bars/i, '').replace(/ and private bar/i, '').replace(/\bprivate bar\b/i, 'private lounge') : t; }
    if (kind === 'camping') {
      perks = [it.line, 'About 200 m from the entrance', 'Needs a ' + n + '-day pass for each person'].filter(Boolean);
      full = perks.concat(['Open from the first day to the morning after the last']);
    } else {
      perks = (m.perks || [it.line, 'Entry on all {n} days']).map(days);
      full.push('Entry on all ' + n + ' days, ' + passDates());
      full.push('All three stages: ' + passStages());
      full.push('Cashless payments on your wristband');
      if (L.has(rights, 'fast')) full.push('Fast Lane at the entrance gates');
      if (L.has(rights, 'golden')) full.push('Golden Circle: the zone in front of the Main Stage');
      if (L.has(rights, 'vip')) full.push(clean('Raised VIP platform with its own bars') + ', and its own bathrooms');
      if (L.has(rights, 'ultra')) full.push(clean('Ultra VIP platform and private bar'));
    }
    var low = kind === 'pass' && it.price === Math.min.apply(null, D.tiers.map(function (t) { return t.price; }));      /* A10 · a badge states a fact */
    return { tone: m.tone || (kind === 'camping' ? 'moss' : 'steel'), badge: it.soldOut ? D.tickets.soldOut : low ? 'Lowest price' : (m.badge || ''), photo: m.photo || 'fest:0',
             perks: perks.slice(0, 3), full: full, line: (typeof L.tierLine === 'function' && L.tierLine(it, S)) || clean(it.line || ''), unit: kind === 'camping' ? 'whole festival' : daysUnit() };
  }
  function tierCard(S, kind, it) {
    var sel = !!S.cart && S.cart.kind === kind && S.cart.id === it.id, m = tierMeta(kind, it, S);
    return '<button type="button" class="tier card tier--rich' + on(sel) + (it.soldOut ? ' is-disabled' : '') + '" data-act="pick-ticket" data-kind="' + kind + '" data-id="' + it.id + '" data-tone="' + m.tone + '" aria-pressed="' + sel + '"' + (it.soldOut ? ' disabled' : '') + '>' +
      '<span class="tier__top">' + (m.badge ? '<span class="tier__badge' + (it.soldOut ? ' tier__badge--out' : '') + '">' + esc(m.badge) + '</span>' : '<span class="tier__kind">' + esc(it.kindLabel || (kind === 'camping' ? 'Camping' : 'Festival pass')) + '</span>') +
        '<span class="tier__check" aria-hidden="true">' + icon('check') + '</span></span>' +
      '<span class="tier__head"><span class="tier__name">' + esc(it.name) + '</span>' +
        '<span class="tier__cost"><span class="tier__price">' + L.eur(it.price) + '</span><span class="tier__unit">' + esc(m.unit) + '</span></span></span>' +
      '<span class="tier__perks">' + m.perks.map(function (p) { return '<span class="tier__perk">' + icon('check') + '<span>' + esc(p) + '</span></span>'; }).join('') + '</span></button>' +
      '<button type="button" class="tier__more" data-act="tix-preview" data-kind="' + kind + '" data-id="' + it.id + '" aria-label="' + esc('What’s included in ' + it.name) + '"><span>What’s included</span>' + icon('chevron-right') + '</button>';
  }
  /* The add-ons: real festival services, honest labels. No price here is published by the festival, so each card says "Example price". */
  var EXTRAS = [
    { id: 'bus', icon: 'bus', name: 'Festival bus Constanța ↔ Costinești', line: 'One return trip on any festival day', price: 9, unit: 'return', example: true },
    { id: 'airport', icon: 'van', name: 'Airport shuttle', line: 'One seat, one way, airport to the festival gates', price: 29, unit: 'one way', example: true },
    { id: 'locker', icon: 'box', name: 'Locker', line: 'One locker for one night, at either entrance', price: 7, unit: 'a night', example: true },
    { id: 'fastlane', icon: 'fastlane', name: 'Fast Lane day pass', line: 'The short line at the gates, for one day', price: 12, unit: 'a day', example: true },
    { id: 'power', icon: 'bolt', name: 'Power bank swap', line: 'Swap an empty power bank for a full one, all festival', price: 10, unit: 'festival', example: true }
  ];
  function extraById(id) { return L.byId(D.extrasNow || EXTRAS, id); }
  function extraCard(S, x) {
    var added = L.has(S.extras, x.id), asked = !added && L.has(S.extrasAsked, x.id);
    return '<button type="button" class="extra card' + (added ? ' is-added' : asked ? ' is-asked' : '') + '" data-act="open-extra" data-id="' + x.id + '" aria-label="' + esc(x.name + ', ' + L.eur(x.price) + (added ? ', added' : asked ? ', sent to your guardian' : '')) + '">' +
      '<span class="extra__icon">' + icon(x.icon) + '</span>' +
      '<span class="extra__body"><span class="extra__name">' + esc(x.name) + '</span><span class="extra__line">' + esc(x.line) + '</span></span>' +
      '<span class="extra__cost"><span class="extra__price">' + L.eur(x.price) + '</span><span class="extra__unit">' + esc(x.unit) + '</span>' +
        (x.example ? '<span class="extra__flag">example price</span>' : '') +
        (added ? '<span class="extra__state">' + icon('check') + '<span>Added</span></span>' : asked ? '<span class="extra__state extra__state--asked"><span>Asked</span></span>' : '') + '</span></button>';
  }
  function tickets(S) {
    var T = D.tickets, raw = S.tickets ? S.tickets.seg : 'pass', segv = raw === 'camping' || raw === 'extras' ? raw : 'pass', nb = false, lg = logo(S, 'word'), body;
    var lab = {}; (T.segments || []).forEach(function (s) { lab[s.id] = s.label; });
    var segs = [{ id: 'pass', label: lab.pass || 'Passes' }, { id: 'camping', label: lab.camping || 'Camping' }, { id: 'extras', label: lab.extras || 'Add-ons' }];
    if (segv === 'camping') body = '<p class="lead">' + esc(D.camping.rule) + '</p><div class="tiers" id="tiers">' + D.camping.items.map(function (it) { return tierCard(S, 'camping', it); }).join('') + '</div>';
    else if (segv === 'extras') body = '<p class="lead">' + esc(T.extrasLead || 'Small things that make the week easier. Add them to your order in one tap.') + '</p><div class="extras" id="extras">' + (D.extrasNow || EXTRAS).map(function (x) { return extraCard(S, x); }).join('') + '</div>';
    else body = '<div class="tiers" id="tiers">' + D.tiers.map(function (t) { return tierCard(S, 'pass', t); }).join('') + '</div>';
    return '<div class="view view--tickets tx" id="view" data-seg="' + segv + '">' + h.hdr(S, { title: T.title, back: S.mode === 'in' }) +
      '<div class="tixhead' + (nb ? ' tixhead--bp' : '') + '" id="tix-head">' + (lg ? '<span class="tixhead__logo" aria-hidden="true">' + lg + '</span>' : '<span class="tixhead__word t-display">' + esc(L.fest('bp').wordmark) + '</span>') +
        '<span class="tixhead__text">' + (nb ? '<span class="tixhead__title" id="tix-title">Beach, Please! passes</span>' : '') + '<span class="tixhead__dates">' + esc(passDates()) + '</span><span class="tixhead__place">' + esc(passPlace()) + '</span></span></div>' +
      (nb ? '<p class="tix__nbnote" id="tix-nb-note">NIBIRU sells tickets per event; the passes below are Beach, Please! passes.</p>' : '') +
      h.seg('tickets-seg', 'tickets-seg', segs, segv, 'seg--3') + body + h.fineprint(T.note, 'tickets-note') + (segv === 'extras' ? '' : V.parts.paybar(S)) + '</div>';
  }
  function tixPreview(S) {
    var st = S.sheet, kind = st.kind === 'camping' ? 'camping' : 'pass', it = L.byId(kind === 'camping' ? D.camping.items : D.tiers, st.itemId);
    if (!it) return '';
    var m = tierMeta(kind, it, S), nb = false, pic = h.src(m.photo, S), sel = !!S.cart && S.cart.kind === kind && S.cart.id === it.id;
    return '<div class="tixphoto" id="tix-photo" data-tone="' + m.tone + '">' + (pic ? '<img class="tixphoto__img" src="' + pic + '" alt="" draggable="false">' : '') + '<span class="tixphoto__scrim" aria-hidden="true"></span>' +
        (m.badge ? '<span class="tier__badge' + (it.soldOut ? ' tier__badge--out' : '') + '">' + esc(m.badge) + '</span>' : '') + '</div>' +
      '<p class="sheet__kicker" id="tix-kicker">' + esc((nb ? (kind === 'camping' ? 'Beach, Please! camping' : 'Beach, Please! pass') : it.kindLabel || (kind === 'camping' ? 'Camping' : 'Festival pass')) + ' · ' + passDates()) + '</p>' +
      '<h2 class="sheet__title tix__name" id="tix-name">' + esc(it.name) + '</h2>' +
      '<ul class="tix__perks" id="tix-perks">' + m.full.map(function (p) { return '<li class="tix__perk">' + icon('check') + '<span>' + esc(p) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="tix__cost"><span class="tix__price" id="tix-price">' + L.eur(it.price) + '</span><span class="tix__unit">' + esc(m.unit + ' · 2027 shop price') + '</span></div>' +
      '<div class="sheet__actions">' + h.btn({ label: it.soldOut ? D.tickets.soldOut : sel ? 'Chosen · continue' : it.chooseCta ? it.chooseCta : kind === 'camping' ? 'Choose this stay' : 'Choose this pass', act: 'tix-choose', kind: kind, id: it.id, variant: 'primary', block: true, elId: 'tix-choose', disabled: !!it.soldOut }) + '</div>' +
      h.fineprint(D.tickets.simulated);
  }
  function extraSheet(S) {
    var x = extraById(S.sheet.extraId);
    if (!x) return '';
    var added = L.has(S.extras, x.id), minor = !L.can(S, 'buy'), asked = !added && L.has(S.extrasAsked, x.id);
    return '<div class="extrahead"><span class="extra__icon">' + icon(x.icon) + '</span><p class="sheet__kicker">Add-on</p></div>' +
      '<h2 class="sheet__title" id="extra-name">' + esc(x.name) + '</h2><p class="sheet__line" id="extra-line">' + esc(x.line) + '</p>' +
      '<div class="tix__cost"><span class="tix__price" id="extra-price">' + L.eur(x.price) + '</span><span class="tix__unit">' + esc(x.unit) + (x.example ? ' · <span class="extra__flag">example price</span>' : '') + '</span></div>' +
      (asked ? '<p class="sheet__line" id="extra-asked">Sent to your guardian. It joins your order when they approve.</p>' : '') +
      '<div class="sheet__actions">' +
        (added ? h.btn({ label: 'Remove from my order', act: 'extra-remove', id: x.id, variant: 'secondary', block: true, elId: 'extra-remove' })
         : asked ? h.btn({ label: 'Withdraw the request', act: 'extra-remove', id: x.id, variant: 'secondary', block: true, elId: 'extra-remove' })
               : h.btn({ label: minor ? 'Ask guardian to approve' : 'Add to my order', act: 'extra-add', id: x.id, variant: 'primary', block: true, elId: 'extra-add' })) +
        h.btn({ label: added || asked ? D.tickets.doneCta : 'Not now', act: 'close-sheet', variant: 'quiet', block: true, elId: 'extra-close' }) + '</div>' +
      h.fineprint(D.tickets.simulated);
  }

  /* =====================================================================================================
     ACTIVITIES · Tasks: V9's pane, the Battle Pass card skinned (the task list is untouched)
     ===================================================================================================== */
  function meter(pct, id, cls) {
    return '<div class="meter' + (cls ? ' ' + cls : '') + '"' + h.attr('id', id) + ' role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '"><span class="meter__fill" style="width:' + Math.max(0, Math.min(100, pct)) + '%"></span></div>';
  }
  function tierTile(S, x) {
    var P = D.pass, r = L.rewardOf(x, S), st = L.tierState(x.level, S), left = Math.max(0, x.xp - S.xp), just = !!S.claimFx && S.claimFx.tier === x.level;
    var stateWord = st === 'claimed' ? P.stateClaimed : st === 'ready' ? P.stateReady : fmt(P.stateLocked, { n: left });
    var state = st === 'claimed' ? icon('check') + '<span>' + esc(P.claimed) + '</span>'
      : st === 'ready' ? '<span>' + esc(P.claimCta) + '</span>'
      : (st === 'locked' ? icon('lock') : '') + '<span>' + esc(fmt(P.xpLeft, { n: left })) + '</span>';
    return '<button type="button" class="bp-tier is-' + st + (just ? ' is-just' : '') + '" data-tier="' + x.level + '" data-state="' + st + '" data-act="' + (st === 'ready' ? 'claim-tier' : 'tier-info') + '" data-value="' + x.level + '"' +
      ' aria-label="' + esc(fmt(P.tierLabel, { n: x.level, reward: r.title, state: stateWord })) + '">' +
      '<span class="bp-tier__badge">' + esc(fmt(P.badge, { n: x.level })) + '</span>' +
      '<span class="bp-tier__icon">' + icon(r.icon) + '</span>' +
      '<span class="bp-tier__name">' + esc(r.short) + '</span>' +
      '<span class="bp-tier__state">' + state + '</span></button>';
  }
  function passLine(S, lv) {
    var P = D.pass, ready = L.readyTiers(S);
    if (ready.length > 1) return fmt(P.readyLineMany, { n: ready.length });
    if (ready.length === 1) return fmt(P.readyLine, { n: ready[0] });
    return lv.next ? fmt(P.nextLine, { n: lv.left, reward: L.rewardOf(lv.next, S).short }) : P.maxLine;
  }
  function tasksPane(S) {
    var P = D.pass, lv = L.levelOf(S.xp), fx = S.claimFx, skin = banner(S, 'pass'), lg = logo(S, 'color');
    var done = D.tasks.list.filter(function (t) { return L.taskDone(t, S); }).length;
    return '<article class="pass card pass--skin" id="pass-card" data-level="' + lv.level + '" data-xp="' + S.xp + '">' +
      '<span class="pass__skin" id="pass-skin" aria-hidden="true"' + (skin ? ' style="background-image:url(' + skin.src + ')"' : '') + '></span>' +
      '<span class="pass__logo" id="pass-logo" aria-hidden="true">' + lg + '</span>' +
      '<div class="bp__head"><span class="bp__title"><span class="pass__kicker">' + esc(P.title) + '</span><span class="bp__level t-display" id="pass-level">' + esc(fmt(P.level, { n: lv.level })) + '</span></span>' +
      '<span class="bp__xp" id="pass-xp">' + esc(lv.next ? fmt(P.xpLine, { xp: S.xp, next: lv.next.xp }) : fmt(P.xpMax, { xp: S.xp })) + '</span>' +
      '<span class="bp__wallet' + (fx && fx.lei ? ' is-bump' : '') + '" id="pass-wallet" role="img" aria-label="' + esc(fmt(P.walletLabel, { n: S.balance })) + '">' + icon('wallet') + '<b class="bp__walletn" id="pass-balance">' + S.balance + '</b> ' + esc(P.walletUnit) + '</span>' +
      (fx && fx.lei ? '<span class="bp__gain" id="pass-gain" aria-hidden="true">+' + fx.lei + '</span>' : '') + '</div>' +
      meter(lv.pct, 'pass-meter') +
      '<div class="bp-track" id="bp-track" role="list" aria-label="' + esc(P.railLabel) + '">' + P.levels.map(function (x) { return tierTile(S, x); }).join('') + '</div>' +
      '<p class="bp__line" id="pass-next">' + esc(passLine(S, lv)) + '</p></article>' +
      h.section(D.tasks.title, h.list(D.tasks.list.map(function (t) {
        var d = L.taskDone(t, S);
        return h.row({ act: d ? null : t.instant ? 'complete-task' : 'task', value: t.id, icon: t.icon, title: t.title, sub: '+' + t.xp + ' XP',
          end: d ? '<span class="row__done">' + icon('check') + '</span>' : t.instant ? '<span class="task__go">' + esc(t.cta || D.pass.claimCta) + '</span>' : '',
          chevron: !d && !t.instant, cls: 'task' + (t.instant ? ' task--instant' : '') + (d ? ' is-done' : '') });
      }).join(''), 'tasks'), 'tasks-section', fmt(D.tasks.count, { n: done, of: D.tasks.list.length }));
  }

  /* =====================================================================================================
     IMAGE CREDITS (A-05) · a page opened from Me: the logos, the six banners, every open-licence photograph with its author and licence,
     and the festival artwork by name. Only pictures of acts the app can show: the sets of both festivals and the 2025 strip.
     ===================================================================================================== */
  function creditsData(S) {
    var M = media(), out = { logos: [], banners: [], open: [], press: [] };
    if (!M) return out;
    var src = M.logos && M.logos.source ? String(M.logos.source) : '', cut = src.split(/\s*NIBIRU:\s*/);
    function first(t) { t = String(t || '').replace(/^Beach, Please!:\s*/, '').split(';')[0].replace(/\.\s*$/, '').trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; }
    out.logos.push({ name: 'Beach, Please!', credit: first(cut[0]) || 'The festival’s official logo' });
    out.logos.push({ name: 'NIBIRU', credit: first(cut[1]) || 'The venue’s official logo' });
    var B = M.banners || {}, bn = [['tickets', 'Home hero · Beach, Please!'], ['ticketsNb', 'Home hero · NIBIRU'], ['calendar', 'Calendar · Beach, Please!'], ['calendarNb', 'Calendar · NIBIRU'], ['pass', 'Battle Pass · Beach, Please!'], ['passNb', 'Battle Pass · NIBIRU']];
    bn.forEach(function (b) { if (B[b[0]]) out.banners.push({ name: b[1], credit: B[b[0]].credit || 'Festival press image' }); });
    var names = [], seenName = {};
    function add(n) { var k = String(n || '').toLowerCase(); if (!k || seenName[k]) return; seenName[k] = 1; names.push(n); }
    var F = D.fest || {};
    var minor = !!S && L.isMinor(S);      /* an Under 18 band never sees the sets of an adult venue, so their pictures are not listed for it either */
    [F.bp && F.bp.sets, F.nb && F.nb.sets, D.fest ? null : D.sets].forEach(function (list) { (list || []).forEach(function (s) { if (!(minor && s.adultVenue)) add(s.artist); }); });
    var E = D.editions && D.editions.y2025;
    if (E && E.artists) E.artists.slice(0, 6).forEach(function (x) { add(x.name); });
    var shown = {};
    names.forEach(function (n) {
      var a = art(n);
      if (!a || !(a.thumb || a.hero)) return;
      var key = a.name || n;
      if (shown[key]) return;
      shown[key] = 1;
      if (a.kind === 'open') out.open.push({ name: n, credit: a.credit || '' }); else out.press.push(n);
    });
    function byName(x, y) { return String(x.name || x).localeCompare(String(y.name || y)); }
    out.open.sort(byName); out.press.sort(byName);
    return out;
  }
  function creditRow(r, status) {
    return '<div class="crow"><span class="crow__name">' + esc(r.name) + '</span><span class="crow__credit">' + esc(r.credit) + (status ? '<span class="crow__status">' + esc(' · ' + status) + '</span>' : '') + '</span></div>';
  }
  function creditsPage(S) {
    var c = creditsData(S);
    return '<div class="view view--credits" id="view">' + h.hdr(S, { title: 'Image credits', back: true }) +
      '<p class="lead" id="credits-lead">Every picture in this sketch, and where it stands. The logos are used with the festivals’ approval; the other pictures are not cleared for publication yet.</p>' +
      '<section class="section credits__sec" id="credits-logos"><div class="section__head"><h2 class="section__title">Logos</h2><span class="section__aside">' + c.logos.length + '</span></div><div class="credits__list">' +
        c.logos.map(function (r) { return creditRow(r, 'approved'); }).join('') + '</div></section>' +
      '<section class="section credits__sec" id="credits-banners"><div class="section__head"><h2 class="section__title">Banners</h2><span class="section__aside">' + c.banners.length + '</span></div><div class="credits__list">' +
        c.banners.map(function (r) { return creditRow(r, 'not cleared'); }).join('') + '</div></section>' +
      '<section class="section credits__sec" id="credits-open"><div class="section__head"><h2 class="section__title">Open licences</h2><span class="section__aside">' + c.open.length + ' photographs</span></div><div class="credits__list">' +
        c.open.map(function (r) { return creditRow(r, ''); }).join('') + '</div></section>' +
      '<section class="section credits__sec" id="credits-press"><div class="section__head"><h2 class="section__title">Festival artwork · not cleared · internal sketch</h2></div>' +
        '<p class="credits__flow" id="credits-press-list">' + esc(c.press.join(' · ')) + '</p>' +
        h.fineprint('The festivals’ own line-up artwork, ' + c.press.length + ' pictures. Shown in an internal design sketch only.', 'credits-note') + '</section>' +
      '</div>';
  }

  /* ---------- plug the templates in (looked up when a screen is built) ---------- */
  V.screens.lineup = lineup;
  V.screens.home = landing;
  V.screens.tickets = tickets;
  V.pages.tickets = tickets;
  V.sheets.artist = artistSheet;
  V.sheets.tixpreview = tixPreview;
  V.sheets.extra = extraSheet;
  V.parts.tasksPane = tasksPane;
  V.pages.credits = creditsPage;

  /* =====================================================================================================
     THE EXTENSION: state, actions, the carousel's timer and its pointer work
     ===================================================================================================== */
  function hlEl() { return doc.getElementById('hl'); }
  function hlCount(S) { return hlList(S).length; }
  function setIndex(S, i) {
    var n = hlCount(S);
    if (!n) return;
    S.lineup.hl = ((Math.round(i) % n) + n) % n;
    S.lineup.hlDay = S.lineup.day;
    if (ctx) ctx.cancel('hl-auto');                         /* the next advance is a full 4.2 s after any change made by hand */
  }
  function rerender() { if (ctx) ctx.render(); }
  function setFlagAndRender(name, v) {
    if (name === 'hover') { if (hover === v) return; hover = v; }
    else if (name === 'pressed') { if (pressed === v) return; pressed = v; }
    else { if (focusIn === v) return; focusIn = v; }
    if (ctx && scheduleShown(ctx.S)) rerender();
  }
  function inHl(node) { return !!node && !!node.closest && !!node.closest('#hl'); }

  function onPointerDown(e) {
    var t = e.target;
    if (!inHl(t)) return;
    held = true;
    if (ctx) ctx.cancel('hl-hold');
    setFlagAndRender('pressed', true);
    if (e.isPrimary === false || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (t.closest('.hl__nav') || t.closest('.hl__dot')) return;
    var S = ctx.S, n = hlCount(S);
    if (n < 2) return;
    drag = { pointer: e.pointerId, x0: e.clientX, y0: e.clientY, scale: ctx.phoneScale() || 1, on: false, dx: 0, index: hlIndex(S, n), count: n, samples: [{ t: e.timeStamp, x: 0 }] };
  }
  function applyDrag() {
    var track = doc.getElementById('hl-track'), box = hlEl();
    if (!track || !drag) return;
    if (box && !box.classList.contains('is-dragging')) box.classList.add('is-dragging');
    if (box && box.getAttribute('data-auto') === 'on') box.setAttribute('data-auto', 'paused');
    track.setAttribute('style', trackStyle(drag.index, drag.dx));
  }
  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointer) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { endDrag(e, false); return; }      /* the release was never heard */
    var dx = (e.clientX - drag.x0) / drag.scale, dy = (e.clientY - drag.y0) / drag.scale;
    if (!drag.on) {
      if (dx * dx + dy * dy < HL_START * HL_START) return;
      if (Math.abs(dx) <= Math.abs(dy)) { drag = null; return; }      /* mostly vertical: the page scrolls */
      drag.on = true;
      var track = doc.getElementById('hl-track');
      if (track) { try { track.setPointerCapture(e.pointerId); } catch (err) { /* the document still hears the pointer */ } }
    }
    /* at either end there is no neighbour that way: the track resists */
    if ((drag.index === 0 && dx > 0) || (drag.index === drag.count - 1 && dx < 0)) dx = dx * HL_RUBBER;
    drag.dx = dx;
    drag.samples.push({ t: e.timeStamp, x: dx });
    if (drag.samples.length > 32) drag.samples.shift();
    applyDrag();
    if (e.cancelable) e.preventDefault();
  }
  function endDrag(e, commit) {
    var d = drag;
    drag = null;
    if (!d) return;
    if (!d.on) return;                                      /* a tap: its click goes on to open-artist */
    var track = doc.getElementById('hl-track');
    if (track && e) { try { track.releasePointerCapture(e.pointerId); } catch (err) { /* not captured */ } }
    if (ctx) ctx.eatClick();
    var S = ctx.S, target = d.index;
    if (commit) {
      var last = d.samples[d.samples.length - 1], ref = last, i;
      for (i = d.samples.length - 1; i >= 0; i--) { if (last.t - d.samples[i].t > HL_WINDOW) break; ref = d.samples[i]; }
      var v = (last.x - ref.x) / Math.max(1, last.t - ref.t);
      var flick = Math.abs(d.dx) >= HL_FLICK_MIN && Math.abs(v) > HL_FLICK && (v > 0) === (d.dx > 0);
      if (d.dx <= -HL_COMMIT || (flick && d.dx < 0)) target = Math.min(d.count - 1, d.index + 1);
      else if (d.dx >= HL_COMMIT || (flick && d.dx > 0)) target = Math.max(0, d.index - 1);
    }
    if (hlCount(S) === d.count) setIndex(S, target);
    rerender();
  }
  /* the hold after a touch, a tap or a drag: one engine timer (divided by the test speed, repaints when it fires, dies with the state) */
  function hold() {
    if (!ctx) return;
    held = true;
    ctx.arm('hl-hold', HL_HOLD_MS, function () { held = false; });
  }
  function onPointerUp(e) {
    if (drag && e.pointerId === drag.pointer) endDrag(e, true);
    if (pressed) { hold(); setFlagAndRender('pressed', false); }
  }
  function onPointerCancel(e) {
    if (drag && e.pointerId === drag.pointer) endDrag(e, false);
    if (pressed) { hold(); setFlagAndRender('pressed', false); }
  }
  function focusVisible(el) {
    if (!inHl(el)) return false;
    try { return el.matches(':focus-visible'); } catch (e) { return true; }
  }
  function onOver(e) { if (e.pointerType === 'mouse' && inHl(e.target)) setFlagAndRender('hover', true); }
  function onOut(e) {
    if (e.pointerType !== 'mouse' || !inHl(e.target) || inHl(e.relatedTarget)) return;
    setFlagAndRender('hover', false);
  }
  /* only keyboard focus pauses it (a tap leaves an invisible focus on what it pressed: that is the 6 s hold's job) */
  function onFocusIn(e) { if (inHl(e.target)) setFlagAndRender('focus', focusVisible(e.target)); }
  function onFocusOut(e) { if (inHl(e.target) && !inHl(e.relatedTarget)) setFlagAndRender('focus', false); }
  function onKey(e) {
    if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.altKey || e.ctrlKey || e.metaKey || !ctx) return;
    if (!inHl(doc.activeElement) || ctx.S.sheet) return;
    e.preventDefault();
    ctx.act(e.key === 'ArrowRight' ? 'hl-next' : 'hl-prev');
  }

  var ext = {
    id: 'lineup',
    initState: function (S) {
      if (S.lineup) { S.lineup.hl = 0; S.lineup.hlDay = S.lineup.day; }
      S.extras = [];
      S.extrasAsked = [];      /* A-18 · what an Under 18 band asked its guardian for: never "added" before an approval */
    },
    attach: function (c) {
      ctx = c;
      var root = c.root;
      root.addEventListener('pointerdown', onPointerDown);
      doc.addEventListener('pointermove', onPointerMove, { passive: false });
      doc.addEventListener('pointerup', onPointerUp);
      doc.addEventListener('pointercancel', onPointerCancel);
      root.addEventListener('pointerover', onOver);
      root.addEventListener('pointerout', onOut);
      root.addEventListener('focusin', onFocusIn);
      root.addEventListener('focusout', onFocusOut);
      root.addEventListener('keydown', onKey);
    },
    actions: {
      'hl-next': function (p, c) { setIndex(c.S, hlIndex(c.S, hlCount(c.S)) + 1); },
      'hl-prev': function (p, c) { setIndex(c.S, hlIndex(c.S, hlCount(c.S)) - 1); },
      'hl-go': function (p, c) { var i = Number(p.value); if (isFinite(i)) setIndex(c.S, clampN(i, 0, Math.max(0, hlCount(c.S) - 1))); },
      'tix-preview': function (p, c) {
        var kind = p.kind === 'camping' ? 'camping' : 'pass';
        if (L.byId(kind === 'camping' ? D.camping.items : D.tiers, p.id)) c.S.sheet = { id: 'tixpreview', kind: kind, itemId: p.id };
      },
      'tix-choose': function (p, c) {
        var S = c.S, kind = p.kind === 'camping' ? 'camping' : 'pass', item = L.cartItem({ kind: kind, id: p.id, qty: 1 });
        if (!item || item.item.soldOut) return;
        if (!S.tickets) S.tickets = { seg: kind };
        S.tickets.seg = kind;
        S.cart = { kind: kind, id: p.id, qty: 1 };
        c.closeSheet();
        if (S.mode === 'guest' && !S.page && S.tab !== 'tickets') { S.tab = 'tickets'; c.top(); }
      },
      'open-extra': function (p, c) { if (extraById(p.id)) c.S.sheet = { id: 'extra', extraId: p.id }; },
      'extra-add': function (p, c) {
        var S = c.S, x = extraById(p.id);
        if (!x) return;
        if (!S.extras) S.extras = [];
        if (!S.extrasAsked) S.extrasAsked = [];
        c.closeSheet();
        if (!L.can(S, 'buy')) {      /* an Under 18 band asks the ticket holder, as for every purchase: the ask is kept apart from the order */
          if (!L.has(S.extrasAsked, x.id) && !L.has(S.extras, x.id)) S.extrasAsked.push(x.id);
          c.toast('Sent to your guardian · simulated', false, 'shield');
          return;
        }
        if (!L.has(S.extras, x.id)) S.extras.push(x.id);
        c.toast('Added · simulated checkout', false, 'check');
      },
      'extra-remove': function (p, c) {
        var S = c.S, i = (S.extras || []).indexOf(p.id), j = (S.extrasAsked || []).indexOf(p.id);
        if (i < 0 && j < 0) return;
        if (i >= 0) S.extras.splice(i, 1);
        if (j >= 0) S.extrasAsked.splice(j, 1);
        c.closeSheet();
        c.toast(i >= 0 ? 'Removed from your order' : 'Request withdrawn');
      },
      /* A-05 · Me > Image credits (the APP worker's row calls this) */
      'open-credits': function (p, c) {
        var pg = { id: 'credits' };
        if (!c.samePage(c.S.page, pg)) { c.S.sheet = null; c.openPage(pg); c.top(); }
      }
    },
    wrap: {
      /* the engine knows two segments; the third (the add-ons) is ours */
      'tickets-seg': function (p, c, base) { base(p); if (p.value === 'extras' && c.S.tickets) c.S.tickets.seg = 'extras'; },
      day: function (p, c, base) {
        var was = c.S.lineup.day;
        base(p);
        if (c.S.lineup.day !== was) { c.S.lineup.hl = 0; c.S.lineup.hlDay = c.S.lineup.day; c.cancel('hl-auto'); }
      }
    },
    syncTimers: function (c) {
      var S = c.S, n;
      if (!S.lineup) return;
      if (S.lineup.hlDay !== S.lineup.day) { S.lineup.hl = 0; S.lineup.hlDay = S.lineup.day; c.cancel('hl-auto'); }      /* any other way the day changed (a festival switch, a stage's lineup) */
      n = hlCount(S);
      S.lineup.hl = n ? clampN(Math.round(Number(S.lineup.hl) || 0), 0, n - 1) : 0;      /* A10 · the day or the festival may have changed under us */
      c.ensure('hl-auto', autoState(S, n) === 'on', HL_MS, function () {
        var s = c.S, m = hlCount(s);
        if (m > 1 && autoState(s, m) === 'on') { s.lineup.hl = (hlIndex(s, m) + 1) % m; s.lineup.hlDay = s.lineup.day; }
      }, true);
    },
    afterPaint: function (c, info) {
      var S = c.S;
      if (info.fresh && !hlEl()) { hover = false; pressed = false; focusIn = false; drag = null; if (held) { held = false; c.cancel('hl-hold'); } }
      else if (focusIn && !focusVisible(doc.activeElement)) { focusIn = false; }
      seen.mode = S.mode; seen.extras = (S.extras || []).slice(); seen.asked = (S.extrasAsked || []).slice();
    },
    onReplace: function (c) {
      var S = c.S;
      drag = null; pressed = false; held = false;      /* the state's timers died with it */
      /* a sign-in keeps what the guest put in the order, exactly as the engine keeps the guest's passes */
      if (seen.mode === 'guest' && S.mode === 'in' && seen.extras.length) S.extras = seen.extras.slice();
      if (seen.mode === 'guest' && S.mode === 'in' && seen.asked && seen.asked.length && !L.can(S, 'buy')) S.extrasAsked = seen.asked.slice();
      seen.mode = S.mode; seen.extras = (S.extras || []).slice(); seen.asked = (S.extrasAsked || []).slice();
    },
    onSetting: function (c, name) { if (name === 'motion' || name === 'festival') c.cancel('hl-auto'); }
  };
  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push(ext);

  W.V10_LINEUP = {
    version: '10.0',
    extras: EXTRAS,
    headliners: headliners,
    initials: initials,
    tierMeta: tierMeta,
    credits: function () { return creditsData(ctx ? ctx.S : null); },
    state: function () {
      var S = ctx ? ctx.S : null;
      if (!S || !S.lineup) return { hl: { index: 0, count: 0, auto: 'off', dragging: false, day: null }, view: null, extras: [], media: media() ? media().version : null };
      var n = hlCount(S), shown = scheduleShown(S);
      return {
        hl: { index: hlIndex(S, n), count: n, auto: shown ? autoState(S, n) : 'off', dragging: !!(drag && drag.on), day: S.lineup.day, dx: drag && drag.on ? drag.dx : 0, hover: hover, pressed: pressed, held: held, focus: focusIn },
        view: S.tab === 'lineup' && !S.page ? (S.mode === 'in' && S.lineup.view === 'calendar' ? 'calendar' : 'schedule') : null,
        seg: S.tickets ? S.tickets.seg : null,
        extras: (S.extras || []).slice(),
        extrasAsked: (S.extrasAsked || []).slice(),
        media: media() ? media().version : null
      };
    }
  };
})();
