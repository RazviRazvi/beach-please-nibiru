/* assets/v11_leaderboard.js — BANDA V11 · the Games leaderboard: today's ranking and the whole festival's, with a prize for first place in each.
   Points = the XP a player's best round of each game paid that day (the same number the Games tiles show). Your row is computed live from
   the app's state; the other players are made-up nicknames from a fixed seed. Nicknames only, no photos, nothing to tap: nobody can be
   contacted from here, and Under 18 accounts have their own board. Prizes are proposals until the festival confirms them. */
(function () {
  'use strict';
  var W = window, D = W.V6_DATA, L = W.V6_LOGIC, V = W.V6_VIEWS;
  if (!D || !L || !V || !V.h) return;
  var h = V.h, esc = h.esc, icon = h.icon;
  var END = 30 * 60;      /* the games day ends at 06:00 */
  var NICK = { adult: ['bass.baron', 'mihai_drops', 'ana.encore', 'nofilter.ro', 'strobe_kid', 'raluca.wav', 'mockingbird.mc', 'costi.rave', 'lasthotel', 'vlad.on.decks', 'sunburnt_sef', 'ioana.loud', 'shaorma.king', 'midnight.matei', 'glitter.geo', 'kickdrum.kati', 'radu.reverb', 'frontrow.fane', 'sandals.only', 'echo.elena', 'wifi.lost', 'paul.n.bass', 'neon.nico', 'sleep.later'],
    minor: ['lemonade.lu', 'pixel.petra', 'skate.sorin', 'confetti.cata', 'bingo.bogdan', 'mango.mara', 'snack.squad', 'tic.tac.teo', 'wave.wendy', 'rocket.rux', 'disco.dani', 'cloud.clara', 'jump.jojo', 'kite.kris', 'popcorn.pati', 'level.leo', 'sunny.sia', 'turbo.tibi', 'echo.emi', 'beat.bibi', 'nacho.nelu', 'star.stef', 'zoom.zara', 'loop.luca'] };
  var PICKS = { bet: 200, lyric: 150, bingo: 200, radar: 50 };

  function hash(t) { var x = 2166136261, i; for (i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0) / 4294967296; }
  function games() { return (D.games.arcade || []).concat(D.games.list || []); }
  function nb(S) { return S.festival === 'nb'; }
  function dayIndex() { return Math.max(0, D.days.map(function (d) { return d.id; }).indexOf(D.today)); }
  function word(S) { return nb(S) ? 'season' : 'festival'; }

  /* ───────────── prizes (proposals) ───────────── */
  function prizes(S) {
    var kid = L.isMinor(S);
    return nb(S)
      ? { day: { title: 'Two Any-Day tickets', line: 'For the Promenade, any evening this season' }, all: { title: 'Every NIBIRU festival next summer, for two', line: 'One pass each to every Arena festival' } }
      : { day: { title: 'Golden Circle for tomorrow', line: 'Watch tomorrow’s Main Stage from the front zone' }, all: kid ? { title: 'Two Golden Circle passes for 2027', line: 'All five days, right at the front' } : { title: 'Two Ultra VIP + Golden Circle passes for 2027', line: 'All five days, the top pass the festival sells' } };
  }

  /* ───────────── points ───────────── */
  function mineToday(S) {
    var g = S.games || {}, a = g.arcade || {}, out = {};
    (D.games.arcade || []).forEach(function (x) { out[x.id] = a[x.id] ? a[x.id].paid || 0 : 0; });
    out.bet = g.bet && g.bet.locked ? PICKS.bet : 0;
    out.lyric = g.lyric && g.lyric.last != null ? Math.round(PICKS.lyric * g.lyric.last / D.games.lyric.questions.length) : 0;
    out.bingo = g.bingo && L.bingoLines(g.bingo.ticked).length ? PICKS.bingo : 0;
    out.radar = g.radar && Object.keys(g.radar.reports || {}).length ? PICKS.radar : 0;
    return out;
  }
  function rivalDay(S, name, day) {      /* one made-up player's points per game on one day */
    var key = S.festival + name + day, out = {}, keen = 0.2 + hash(name + 'k') * 0.35;
    games().forEach(function (g) {
      var max = PICKS[g.id] || g.xpMax, min = PICKS[g.id] || g.xpMin;
      if (hash(key + g.id) > keen) { out[g.id] = 0; return; }
      out[g.id] = g.id === 'lyric' ? 50 * (1 + Math.floor(hash(key + 'l') * 3)) : Math.round((min + (max - min) * hash(key + g.id + 's')) / 10) * 10;
    });
    return out;
  }
  function pick(o, game) { if (game !== 'all') return o[game] || 0; var t = 0; Object.keys(o).forEach(function (k) { t += o[k]; }); return t; }
  function addTo(a, b) { Object.keys(b).forEach(function (k) { a[k] = (a[k] || 0) + b[k]; }); return a; }
  var past = {};
  function rivalPast(S, name) {          /* the days before today never change: computed once */
    var key = S.festival + name; if (past[key]) return past[key];
    var o = {}, i, n = dayIndex(); for (i = 0; i < n; i++) addTo(o, rivalDay(S, name, i));
    return (past[key] = o);
  }
  function myPast(S) {                   /* your earlier days (demo history) */
    var o = {}, i, n = dayIndex(); for (i = 0; i < n; i++) addTo(o, rivalDay(S, 'me', i)); return o;
  }
  function ranking(S, tab, game) {
    var names = NICK[L.isMinor(S) ? 'minor' : 'adult'], n = dayIndex(), rows = names.map(function (name) {
      var t = rivalDay(S, name, n), o = tab === 'all' ? addTo(addTo({}, rivalPast(S, name)), t) : t;
      return { name: name, pts: pick(o, game), tie: hash(name + 't') };
    });
    if (!S.board.hidden) {
      var m = mineToday(S); rows.push({ me: true, name: L.me(S).name, pts: pick(tab === 'all' ? addTo(myPast(S), m) : m, game), tie: 2 });
    }
    rows = rows.filter(function (r) { return r.pts > 0 || r.me; }).sort(function (a, b) { return b.pts - a.pts || a.tie - b.tie; });
    rows.forEach(function (r, i) { r.rank = i + 1; });
    return rows;
  }
  function winnerOf(S, day) { return NICK[L.isMinor(S) ? 'minor' : 'adult'].map(function (x) { return { name: x, pts: pick(rivalDay(S, x, day), 'all') }; }).sort(function (a, b) { return b.pts - a.pts; })[0]; }
  function leftToday() { var m = END - L.fm(D.now), hh = Math.floor(m / 60); return (hh ? hh + ' h ' : '') + (m % 60) + ' min left'; }
  function pts(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }

  /* ───────────── the card on top of Games ───────────── */
  function card(S) {
    var r = ranking(S, 'today', 'all'), me = r.filter(function (x) { return x.me; })[0], top = r[0], P = prizes(S).day;
    var line = !me ? 'You’re hidden from the ranking' : !me.pts ? 'Play any game to get on the board' : me.rank === 1 ? 'You’re 1st. Hold it until 06:00' : 'You’re ' + ord(me.rank) + ' · ' + pts(top.pts - me.pts) + ' points behind 1st';
    return '<button type="button" class="lbcard" id="board-card" data-act="open-board"><span class="lbcard__icon" aria-hidden="true">' + icon('trophy') + '</span><span class="lbcard__text"><b>Leaderboard</b><span>' + esc(line) + '</span><span class="lbcard__prize">1st today wins: ' + esc(P.title) + '</span></span>' + icon('chevron-right') + '</button>';
  }
  function ord(n) { var t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }

  /* ───────────── the page ───────────── */
  function rowHtml(r, top) {
    return '<li class="lbrow' + (r.me ? ' is-me' : '') + (r.rank <= 3 ? ' lbrow--' + r.rank : '') + '"><span class="lbrow__rank">' + r.rank + '</span><span class="lbrow__name">' + esc(r.name) + (r.me ? '<i>You</i>' : '') + '</span>' +
      '<span class="lbrow__bar" aria-hidden="true"><i style="width:' + Math.round(r.pts / Math.max(1, top) * 100) + '%"></i></span><span class="lbrow__pts">' + pts(r.pts) + '</span></li>';
  }
  V.pages.board = function (S) {
    var B = S.board, tab = B.tab, game = B.game, list = ranking(S, tab, game), me = list.filter(function (r) { return r.me; })[0], P = prizes(S)[tab === 'all' ? 'all' : 'day'], n = dayIndex(), w = n > 0 ? winnerOf(S, n - 1) : null;
    var wholeEnd = nb(S) ? 'Ends Monday 6 September, 06:00' : 'Ends Monday 13 July, 06:00', won = B.won.filter(function (x) { return x.tab === tab && x.festival === S.festival; })[0];
    var shown = list.slice(0, 10), top = list.length ? list[0].pts : 1;
    return '<div class="view view--board" id="view" data-tab="' + tab + '">' + h.hdr(S, { title: 'Leaderboard', back: true }) +
      h.seg('board-seg', 'board-tab', [{ id: 'today', label: 'Today' }, { id: 'all', label: nb(S) ? 'Whole season' : 'Whole festival' }], tab) +
      '<section class="lbprize lbprize--' + tab + '" id="board-prize"><span class="lbprize__icon" aria-hidden="true">' + icon(tab === 'all' ? 'crown' : 'gift') + '</span><div><p class="lbprize__kick">' + (tab === 'all' ? '1st at the end of the ' + word(S) + ' wins' : '1st at the end of the day wins') + '</p><h2 class="lbprize__title">' + esc(P.title) + '</h2><p class="lbprize__line">' + esc(P.line) + '</p>' +
        '<p class="lbprize__time">' + icon('clock') + '<span>' + esc(tab === 'all' ? wholeEnd : leftToday()) + '</span></p></div></section>' +
      (won ? '<p class="lbwon" id="board-won">' + icon('check') + '<span>You won this one. Show your ticket at the ' + (nb(S) ? 'Resolution Point' : 'Help Desk') + (L.isMinor(S) ? ' with your guardian' : '') + ' to collect it.</span></p>' : '') +
      '<div class="lbgames" id="board-games" role="group" aria-label="Game">' + [{ id: 'all', title: 'All games' }].concat(games()).map(function (g) { return '<button type="button" class="chip' + (g.id === game ? ' is-on' : '') + '" data-act="board-game" data-value="' + g.id + '" aria-pressed="' + (g.id === game) + '">' + esc(g.title) + '</button>'; }).join('') + '</div>' +
      (game !== 'all' ? '<p class="lbnote">The prize goes to the best total across all games.</p>' : '') +
      (shown.length ? '<ol class="lblist" id="board-list">' + shown.map(function (r) { return rowHtml(r, top); }).join('') + '</ol>' : '') +
      (me && me.rank > 10 ? '<ol class="lblist lblist--me" id="board-me">' + rowHtml(me, top) + '</ol>' : '') +
      (tab === 'today' && w && game === 'all' ? '<p class="lbnote" id="board-last">Last night’s winner: <b>' + esc(w.name) + '</b>, ' + pts(w.pts) + ' points</p>' : '') +
      '<button type="button" class="btn btn--primary btn--block" id="board-play" data-act="board-play"><span>Play and climb</span></button>' +
      h.section('How it works', '<ul class="lbrules"><li>Your best round of each game counts, once a day.</li><li>The day ends at 06:00. The ' + word(S) + ' ranking adds up every day.</li><li>On a tie, whoever got there first is ahead.</li><li>Only names and points are shown. Nobody can message you from here.</li>' + (L.isMinor(S) ? '<li>This board is only for Under 18 accounts. A guardian collects the prize with you.</li>' : '') + '</ul>' +
        h.list('<button type="button" class="row lbhide" id="board-hide" data-act="board-hide" role="switch" aria-checked="' + !B.hidden + '"><span class="row__body"><span class="row__title">Show me on the leaderboard</span><span class="row__sub">Off: you can play, but you can’t win a prize</span></span><span class="lbsw' + (B.hidden ? '' : ' is-on') + '" aria-hidden="true"><i></i></span></button>'), 'board-rules') +
      '<button type="button" class="btn btn--quiet btn--block" id="board-end" data-act="board-end"><span>Demo: end the ' + (tab === 'all' ? word(S) : 'day') + ' now</span></button>' +
      h.fineprint('Demo players and proposed prizes. Nothing here is confirmed by the festival yet.') + '</div>';
  };
  V.sheets.boardend = function (S) {
    var tab = S.sheet.tab, list = ranking(S, tab, 'all'), first = list[0], me = list.filter(function (r) { return r.me; })[0], win = first && first.me && first.pts > 0, P = prizes(S)[tab === 'all' ? 'all' : 'day'];
    return '<div class="lbend' + (win ? ' is-win' : '') + '" id="board-result"><span class="lbend__icon" aria-hidden="true">' + icon('trophy') + '</span>' +
      '<h2 class="sheet__title">' + esc(win ? 'You won!' : first.name + ' wins the ' + (tab === 'all' ? word(S) : 'day')) + '</h2>' +
      '<p class="sheet__line">' + esc(win ? P.title + '. ' + P.line + '.' : me && me.pts ? 'You finished ' + ord(me.rank) + ' with ' + pts(me.pts) + ' points.' + (tab === 'all' ? '' : ' A new day starts at 06:00.') : 'Play a game to join the next one.') + '</p>' +
      '<ol class="lblist">' + list.slice(0, 3).map(function (r) { return rowHtml(r, first.pts); }).join('') + '</ol></div>' +
      '<div class="sheet__actions">' + h.btn({ label: win ? 'Claim my prize' : 'Close', act: win ? 'board-claim' : 'close-sheet', value: tab, variant: 'primary', block: true, elId: 'board-ok' }) + '</div>';
  };

  var base = V.parts.gamesPane;
  V.parts.gamesPane = function (S) { return card(S) + base(S); };

  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
    id: 'leaderboard',
    initState: function (S) { S.board = { tab: 'today', game: 'all', hidden: false, won: [] }; },
    actions: {
      'open-board': function (p, c) { if (c.S.mode !== 'in') return; c.closeSheet(); if (!c.samePage(c.S.page, { id: 'board' })) c.openPage({ id: 'board' }); c.top(); },
      'board-tab': function (p, c) { if (p.value === 'today' || p.value === 'all') c.S.board.tab = p.value; },
      'board-game': function (p, c) { if (p.value === 'all' || games().some(function (g) { return g.id === p.value; })) c.S.board.game = p.value; },
      'board-hide': function (p, c) { c.S.board.hidden = !c.S.board.hidden; },
      'board-play': function (p, c) { c.act('tab', { value: 'activities' }); c.act('act-pane', { value: 'games' }); },
      'board-end': function (p, c) {
        var S = c.S, tab = S.board.tab, f = ranking(S, tab, 'all')[0]; S.sheet = { id: 'boardend', tab: tab };
        if (f && f.me && f.pts > 0 && W.V10_FX) return function () { W.V10_FX.confetti({ power: 'big', x: 0.5, y: 0.4 }); };
      },
      'board-claim': function (p, c) {
        var S = c.S, tab = p.value === 'all' ? 'all' : 'today'; c.closeSheet();
        if (!S.board.won.some(function (x) { return x.tab === tab && x.festival === S.festival; })) S.board.won.push({ tab: tab, festival: S.festival });
        c.toast('Prize saved to your leaderboard', false, 'check');
      }
    }
  });
  W.V11_BOARD = { ranking: ranking, card: card, prizes: prizes };
})();
