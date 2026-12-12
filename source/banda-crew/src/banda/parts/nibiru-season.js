/* assets/v11_nibiru_season.js — BANDA V11 · NIBIRU's whole 2027 season: 74 days, 24 June to 5 September, with a day slider.
   The programme is nibiru.net/calendar, read 12 December 2026: every act, date and hour is as published there. Festival rows carry the
   hour the event opens. The sketch stands on Thursday 15 July 2027, 22:20 (day 22). V10's August 2026 nights stay as the archive the
   story's artist filters read (D.fest.nb.archive). Runs after the media files and before the views. */
(function () {
  'use strict';
  var W = window, doc = document, D = W.V6_DATA, NB = D && D.fest && D.fest.nb;
  if (!NB) return;
  var ROWS = [["0624","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0624","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0625","essence","Luis Gabriel","22:00","00:00","Manele","Romania",0],
    ["0626","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0627","essence","Tzancă Uraganu","22:00","00:00","Manele","Romania",0],
    ["0627","main","Alex Velea","22:00","23:00","Pop","Romania",1],
    ["0628","main","Smiley","22:00","23:00","Pop","Romania",1],
    ["0629","arena","Leo de la Roșiori","20:00","03:00","Balkan Fire · manele","Romania",1],
    ["0630","main","Theo Rose","22:00","23:00","Pop","Romania",1],
    ["0701","essence","Luis Gabriel","22:00","00:00","Manele","Romania",0],
    ["0701","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0702","essence","Tzancă Uraganu","22:00","00:00","Manele","Romania",0],
    ["0704","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0704","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0704","main","Alex Velea","22:00","23:00","Pop","Romania",1],
    ["0705","main","Smiley","22:00","23:00","Pop","Romania",1],
    ["0707","arena","Beach, Please!","15:00","03:00","Hip-hop and trap","Day 1 of 5",1],
    ["0708","arena","Beach, Please!","15:00","03:00","Hip-hop and trap","Day 2 of 5",1],
    ["0709","arena","Beach, Please!","15:00","03:00","Hip-hop and trap","Day 3 of 5",1],
    ["0710","arena","Beach, Please!","15:00","03:00","Hip-hop and trap","Day 4 of 5",1],
    ["0711","arena","Beach, Please!","15:00","03:00","Hip-hop and trap","Day 5 of 5",1],
    ["0714","essence","Tzancă Uraganu","22:00","00:00","Manele","Romania",0],
    ["0714","main","Theo Rose","22:00","23:00","Pop","Romania",1],
    ["0715","arena","Galaxia","16:00","03:00","Becky G, Lucenzo and more","Day 1 of 4",1],
    ["0715","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0715","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0716","arena","Galaxia","16:00","03:00","Becky G, Lucenzo and more","Day 2 of 4",1],
    ["0716","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0716","essence","Costel Biju","22:00","00:00","Manele","Romania",0],
    ["0717","arena","Galaxia","16:00","03:00","Becky G, Lucenzo and more","Day 3 of 4",1],
    ["0718","arena","Galaxia","16:00","03:00","Becky G, Lucenzo and more","Day 4 of 4",1],
    ["0718","main","Alex Velea","22:00","23:00","Pop","Romania",1],
    ["0719","essence","Alex Botea","22:00","00:00","","Romania",0],
    ["0719","main","Smiley","22:00","23:00","Pop","Romania",1],
    ["0720","essence","Luis Gabriel","22:00","00:00","Manele","Romania",0],
    ["0721","main","Theo Rose","22:00","23:00","Pop","Romania",1],
    ["0722","arena","Nebula X","16:00","23:59","EDM, techno and house","Day 1 of 4",1],
    ["0722","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0722","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0723","arena","Nebula X","16:00","23:59","EDM, techno and house","Day 2 of 4",1],
    ["0723","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0724","arena","Nebula X","16:00","23:59","EDM, techno and house","Day 3 of 4",1],
    ["0724","essence","Costel Biju","22:00","00:00","Manele","Romania",0],
    ["0725","arena","Nebula X","16:00","23:59","EDM, techno and house","Day 4 of 4",1],
    ["0725","main","Alex Velea","22:00","23:00","Pop","Romania",1],
    ["0726","essence","Tzancă Uraganu","22:00","00:00","Manele","Romania",0],
    ["0726","main","Smiley","22:00","23:00","Pop","Romania",1],
    ["0727","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0728","essence","Luis Gabriel","22:00","00:00","Manele","Romania",0],
    ["0728","main","Theo Rose","22:00","23:00","Pop","Romania",1],
    ["0729","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0730","arena","Leo de la Roșiori","20:00","03:00","Balkan Fire · manele","Romania",1],
    ["0730","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0731","arena","Rock Days","18:00","03:00","Europe, Alternosfera, Vița de Vie and more","Day 1 of 2",1],
    ["0801","arena","Rock Days","18:00","03:00","Europe, Alternosfera, Vița de Vie and more","Day 2 of 2",1],
    ["0801","essence","Tzancă Uraganu","22:00","00:00","Manele","Romania",0],
    ["0801","main","Alex Velea","22:00","23:00","Pop","Romania",1],
    ["0802","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0802","essence","Alex Botea","22:00","00:00","","Romania",0],
    ["0802","main","Smiley","22:00","23:00","Pop","Romania",1],
    ["0803","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0804","essence","Luis Gabriel","22:00","00:00","Manele","Romania",0],
    ["0804","main","Theo Rose","22:00","23:00","Pop","Romania",1],
    ["0805","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0806","arena","K-Pop Days","18:30","03:00","K-Pop","Day 1 of 3",1],
    ["0806","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0806","essence","Costel Biju","22:00","00:00","Manele","Romania",0],
    ["0807","arena","K-Pop Days","18:30","03:00","K-Pop","Day 2 of 3",1],
    ["0808","arena","K-Pop Days","18:30","03:00","K-Pop","Day 3 of 3",1],
    ["0809","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0809","main","Smiley","22:00","23:00","Pop","Romania",1],
    ["0810","essence","Luis Gabriel","22:00","00:00","Manele","Romania",0],
    ["0811","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0811","main","Theo Rose","22:00","23:00","Pop","Romania",1],
    ["0812","essence","Alex Botea","22:00","00:00","","Romania",0],
    ["0812","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0813","arena","Stardust","18:00","02:00","2 Unlimited, Haddaway, ATC and more","Day 1 of 3",1],
    ["0813","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0814","arena","Stardust","18:00","02:00","2 Unlimited, Haddaway, ATC and more","Day 2 of 3",1],
    ["0814","essence","Luis Gabriel","22:00","00:00","Manele","Romania",0],
    ["0814","essence","Costel Biju","22:00","00:00","Manele","Romania",0],
    ["0815","arena","Stardust","18:00","02:00","2 Unlimited, Haddaway, ATC and more","Day 3 of 3",1],
    ["0815","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0815","main","Alex Velea","22:00","23:00","Pop","Romania",1],
    ["0816","essence","Tzancă Uraganu","22:00","00:00","Manele","Romania",0],
    ["0816","main","Smiley","22:00","23:00","Pop","Romania",1],
    ["0818","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0818","main","Theo Rose","22:00","23:00","Pop","Romania",1],
    ["0819","arena","Leo de la Roșiori","20:00","03:00","Balkan Fire · manele","Romania",1],
    ["0819","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0820","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0821","essence","Luis Gabriel","22:00","00:00","Manele","Romania",0],
    ["0822","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0822","main","Alex Velea","22:00","23:00","Pop","Romania",1],
    ["0823","essence","Tzancă Uraganu","22:00","00:00","Manele","Romania",0],
    ["0823","main","Smiley","22:00","23:00","Pop","Romania",1],
    ["0824","arena","Alexandra Stan","18:30","03:00","Popcorn Days","Romania",1],
    ["0824","essence","Alex Botea","22:00","00:00","","Romania",0],
    ["0825","arena","INNA","18:30","03:00","Popcorn Days","Romania",1],
    ["0825","main","Theo Rose","22:00","23:00","Pop","Romania",1],
    ["0826","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0827","arena","RETROGRADE","18:00","02:00","Robin Thicke and more","Day 1 of 3",1],
    ["0827","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0828","arena","RETROGRADE","18:00","02:00","Robin Thicke and more","Day 2 of 3",1],
    ["0828","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0829","arena","RETROGRADE","18:00","02:00","Robin Thicke and more","Day 3 of 3",1],
    ["0829","essence","Costel Biju","22:00","00:00","Manele","Romania",0],
    ["0829","main","Alex Velea","22:00","23:00","Pop","Romania",1],
    ["0830","essence","Luis Gabriel","22:00","00:00","Manele","Romania",0],
    ["0830","main","Smiley","22:00","23:00","Pop","Romania",1],
    ["0901","essence","BDLP","22:00","00:00","Manele","Romania",0],
    ["0901","main","Theo Rose","22:00","23:00","Pop","Romania",1],
    ["0902","essence","Alex Botea","22:00","00:00","","Romania",0],
    ["0902","main","Irina Rimes","22:00","23:00","Pop","Moldova / Romania",1],
    ["0903","essence","Iuly Neamtu","22:00","00:00","Manele","Romania",0],
    ["0905","main","Alex Velea","22:00","23:00","Pop","Romania",1]];
  var TODAY = 'n0715', DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MON = { 5: 'June', 6: 'July', 7: 'August', 8: 'September' };
  function two(n) { return (n < 10 ? '0' : '') + n; }

  NB.archive = { sets: NB.sets, days: NB.days };
  var days = [], i, dt, big = {};
  ROWS.forEach(function (r) { if (r[1] === 'arena') big['n' + r[0]] = r[5] === 'Popcorn Days' ? 'Popcorn Days' : r[5].indexOf('Balkan') === 0 ? 'Balkan Fire' : r[2] === 'Galaxia' ? 'Galaxia Festival' : r[2]; });
  for (i = 0; i < 74; i++) {
    dt = new Date(Date.UTC(2027, 5, 24 + i));
    var id = 'n' + two(dt.getUTCMonth() + 1) + two(dt.getUTCDate());
    days.push({ id: id, n: i + 1, dow: DOW[dt.getUTCDay()], num: String(dt.getUTCDate()), mon: MON[dt.getUTCMonth()].slice(0, 3), long: LONG[dt.getUTCDay()] + ' ' + dt.getUTCDate() + ' ' + MON[dt.getUTCMonth()], event: big[id] || '' });
  }
  var count = {};
  var sets = ROWS.map(function (r) {
    var key = 'n_n' + r[0] + '_' + r[1]; count[key] = (count[key] || 0) + 1;
    var s = { id: key + (count[key] > 1 ? '_' + count[key] : ''), day: 'n' + r[0], stageId: r[1], artist: r[2], time: r[3], end: r[4], genre: r[5], from: r[6], headliner: !!r[7], timeVerified: true, official: true, art: 'fest:' + (r[1] === 'arena' ? 2 : 0) };
    if (r[1] === 'essence') s.adultVenue = true;
    return s;
  });
  NB.days = days; NB.sets = sets; NB.setsMinor = null; NB.today = TODAY; NB.now = '22:20';

  /* plans and friends: the August 2026 ids move to this season's nights */
  var MAP = { n_n1_arena_0100: 'n_n0716_arena', n_n1_arena_2200: 'n_n0715_main', n_n1_main_2045: 'n_n0715_main', n_n1_main_1930: 'n_n0719_main', n_n2_arena_2330: 'n_n0717_arena', n_n2_arena_2200: 'n_n0717_arena', n_n2_main_2145: 'n_n0718_main',
    n_n3_arena_2330: 'n_n0718_arena', n_n3_main_2145: 'n_n0718_main', n_n4_main_2115: 'n_n0719_main', n_n4_arena_2300: 'n_n0825_arena' };
  function remap(list) { var out = []; (list || []).forEach(function (x) { var y = MAP[x] || x; if (out.indexOf(y) < 0) out.push(y); }); return out; }
  Object.keys(NB.going).forEach(function (k) { NB.going[k] = remap(NB.going[k]); });
  NB.plan = { adult: ['n_n0715_main', 'n_n0716_arena', 'n_n0718_main', 'n_n0825_arena'], minor: ['n_n0715_main', 'n_n0718_main', 'n_n0719_main'] };
  NB.story = { day: 'n0714', set: 'n_n0714_main', sets: 2, steps: 14960, sleepHours: 0, facts: { night: 'WED 14 JUL', nightLong: 'Wednesday 14 July', artist: 'Theo Rose', stage: 'Center Stage', artistTime: '22:00' } };
  NB.edition = { name: 'NIBIRU 2027', dates: '24 June – 5 September 2027', place: 'NIBIRU, Costinești', source: 'nibiru.net', programme: 'nibiru.net/calendar, read 12 December 2026', countLine: 'Season day 22 of 74 · on now',
    strip: ['n_n0715_arena', 'n_n0718_main', 'n_n0719_main', 'n_n0825_arena'] };
  var F = D.festivals.nb;
  F.dates = '24 Jun – 5 Sep 2027';
  F.stageNote = F.stageNote.replace('27–30 Aug 2026 line-up as listed · most hours, people, chats illustrative', '2027 programme as listed on nibiru.net · people, chats illustrative');
  F.lineupNote = 'NIBIRU 2027 programme as listed on nibiru.net on 12 December 2026. Festival rows show when the event opens; its acts and hours come later.';
  F.news = [{ title: 'Galaxia Festival: four nights at the Arena', date: '15–18 July 2027' }, { title: 'Popcorn Days: Alexandra Stan and INNA', date: '24–25 August 2027' }];

  /* the copy that names an act or a night; every new path also gets its original in Beach, Please!'s list, so switching back restores it */
  var C = {
    'people#solo_1.hello': 'Hey! Irina Rimes tonight? I’ll be front left with a film camera.', 'people#solo_3.hello': 'You’re going to Irina Rimes too? Finally someone with taste.',
    'people#solo_8.hello': 'Galaxia tomorrow, then the sunrise swim. In?', 'people#solo_9.hello': 'Food truck first, the Arena after. That’s the plan.', 'people#solo_10.hello': 'Front rail at Galaxia, then tacos.',
    'seedChats.adult.0.messages.0.text': 'Irina Rimes at 22:00, then food?', 'seedChats.minor.0.messages.0.text': 'Irina Rimes at 22:00, we go together?',
    'games.list#bet.line': 'Guess who joins Irina Rimes on stage tonight', 'games.bet.kicker': 'Tonight · Center Stage · 22:00 · Irina Rimes', 'games.bet.rounds.0.q': 'Who joins Irina Rimes on stage tonight?',
    'games.bet.rounds.0.options.2.label': 'Her own backing singers', 'games.bet.rounds.0.options.3.label': 'Nobody: she sings it solo'
  };
  ['crew_1', 'crew_2', 'crew_3', 'crew_4', 'crew_5'].forEach(function (k) { C['crews#' + k + '.hello.0.text'] = 'Salut, {group}! Galaxia at the Arena tomorrow, are you in?'; });
  Object.keys(C).forEach(function (path) {
    NB.copy[path] = C[path];
    if (D.fest.bp.copy[path] == null) { var w = D.fest.walk(path); if (w) D.fest.bp.copy[path] = w.holder[w.key]; }
  });

  /* pictures for the festivals themselves: NIBIRU's own photographs, never a stand-in face */
  var M = W.V10_MEDIA, P = W.V6_MEDIA || {};
  if (M && M.artists) [['Galaxia', 1], ['Nebula X', 4], ['Rock Days', 2], ['K-Pop Days', 3], ['Stardust', 1], ['RETROGRADE', 4], ['Leo de la Roșiori', 2], ['Alexandra Stan', 3]].forEach(function (x) {
    var src = P['photo_nibiru_' + x[1]], k = M.slug ? M.slug(x[0]) : x[0].toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (src && !M.artists[k] && x[0] !== 'Leo de la Roșiori' && x[0] !== 'Alexandra Stan') M.artists[k] = { name: x[0], thumb: src, hero: src, credit: 'NIBIRU press image', kind: 'fest' };
  });

  /* ───────────── the day slider ───────────── */
  var lastDay = null, drag = null, lastEl = null, lastX = 0;
  function strip(S, h) {
    var days = D.days, sel = days.filter(function (d) { return d.id === S.lineup.day; })[0] || days[0], esc = h.esc, icon = h.icon, prevMon = '';
    var months = []; days.forEach(function (d, k) { if (d.mon !== prevMon) { months.push({ m: d.mon, at: k }); prevMon = d.mon; } }); prevMon = '';
    function arrow(to, dir, label) { return '<button type="button" class="season__arrow" data-act="day" data-value="' + (to ? to.id : sel.id) + '" aria-label="' + label + '"' + (to ? '' : ' disabled') + '>' + icon('chevron-' + dir) + '</button>'; }
    return '<div class="season" id="season" data-n="' + sel.n + '">' +
      '<div class="season__head">' + arrow(days[sel.n - 2], 'left', 'Previous day') +
        '<div class="season__now" aria-live="polite"><b>' + esc(sel.long) + '</b><span>' + esc('Day ' + sel.n + ' of ' + days.length + (sel.event ? ' · ' + sel.event : '')) + '</span></div>' +
        arrow(days[sel.n], 'right', 'Next day') + '</div>' +
      '<div class="season__strip" id="season-strip" role="tablist" aria-label="Day of the season">' + days.map(function (d) {
        var on = d.id === sel.id, first = d.mon !== prevMon; prevMon = d.mon;
        return '<button type="button" class="season__day' + (on ? ' is-on' : '') + (d.id === D.today ? ' is-today' : '') + (d.event ? ' has-event' : '') + '" role="tab" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-act="day" data-value="' + d.id + '" aria-label="' + esc(d.long + (d.event ? ', ' + d.event : '') + (d.id === D.today ? ', tonight' : '')) + '">' +
          '<span class="season__mon">' + (first ? d.mon : d.id === D.today ? 'Now' : '') + '</span><span class="season__dow">' + d.dow + '</span><span class="season__num">' + d.num + '</span><i aria-hidden="true"></i></button>';
      }).join('') + '</div>' +
      '<div class="season__slide"><input type="range" id="season-range" min="1" max="' + days.length + '" step="1" value="' + sel.n + '" aria-label="Slide through the season" aria-valuetext="' + esc(sel.long) + '">' +
        '<div class="season__months" aria-hidden="true">' + months.map(function (x) { return '<span style="left:' + (x.at / (days.length - 1) * 100).toFixed(2) + '%">' + x.m + '</span>'; }).join('') + '</div></div>' +
      (sel.id !== D.today ? '<button type="button" class="season__today" data-act="day" data-value="' + D.today + '">Back to tonight</button>' : '') + '</div>';
  }
  function centre(smooth) {
    var el = doc.getElementById('season-strip'), on = el && el.querySelector('.is-on'); if (!on) return;
    var x = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
    if (smooth && el.scrollTo) el.scrollTo({ left: x, behavior: 'smooth' }); else el.scrollLeft = x;
  }
  var ext = {
    id: 'season',
    attach: function (ctx) {
      ctx.root.addEventListener('input', function (e) {
        if (!e.target || e.target.id !== 'season-range') return;
        var d = D.days[Number(e.target.value) - 1]; if (d && d.id !== ctx.S.lineup.day) ctx.act('day', { value: d.id });
      });
      /* a mouse can drag the strip like a finger; a drag never picks the day under it */
      ctx.root.addEventListener('pointerdown', function (e) { var el = e.target.closest && e.target.closest('#season-strip'); drag = el && e.pointerType === 'mouse' && e.button === 0 ? { el: el, x: e.clientX, left: el.scrollLeft, moved: false } : null; });
      W.addEventListener('pointermove', function (e) { if (!drag) return; var dx = e.clientX - drag.x; if (Math.abs(dx) > 5) drag.moved = true; if (drag.moved) drag.el.scrollLeft = drag.left - dx / (ctx.phoneScale ? ctx.phoneScale() || 1 : 1); });
      W.addEventListener('pointerup', function () { if (drag && drag.moved) { W.addEventListener('click', function stop(ev) { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true }); setTimeout(function () { drag = null; }, 0); } else drag = null; });
      ctx.root.addEventListener('keydown', function (e) {
        if (!e.target.closest || !e.target.closest('#season-strip') || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
        var n = D.days.map(function (d) { return d.id; }).indexOf(ctx.S.lineup.day) + (e.key === 'ArrowRight' ? 1 : -1);
        if (D.days[n]) { e.preventDefault(); ctx.act('day', { value: D.days[n].id }); var b = doc.querySelector('#season-strip .is-on'); if (b) b.focus({ preventScroll: true }); }
      });
    },
    afterPaint: function (ctx) {
      var el = doc.getElementById('season-strip'); if (!el) { lastDay = lastEl = null; lastX = 0; return; }
      var r = doc.getElementById('season-range'), n = doc.getElementById('season').getAttribute('data-n'); if (r && r.value !== n) r.value = n;
      var day = ctx.S.lineup.day, fresh = el !== lastEl; lastEl = el;
      if (fresh) el.addEventListener('scroll', function () { lastX = el.scrollLeft; }, { passive: true });
      if (day === lastDay) { if (fresh) { if (lastX) el.scrollLeft = lastX; else centre(false); } return; }   /* a repaint (Schedule, Calendar) starts a new strip at 24 June: put it back where it was */
      if (fresh && lastX) el.scrollLeft = lastX;
      centre(lastDay != null && ctx.motion() === 'full' && doc.activeElement !== r); lastDay = day;
    }
  };
  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push(ext);

  W.V11_SEASON = { strip: strip, remap: remap, long: function () { return D.days.length > 14; } };
})();
