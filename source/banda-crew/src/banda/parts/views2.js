/* assets/app_views2.js — BANDA V10 · pure templates, part 2 of 2 (see the header of app_views.js).
   V10 fix pass (V10_fix_app_views, handoff/DIRECTOR_v10_triage.md): Me › Image credits (button.row#me-credits, only with the lineup module, A-05) · the pass row of
   Me and the ticket code sheet carry Beach, Please!'s dates in both modes (A18) · the Info pane of NIBIRU mode starts with p.note#info-nb-note (A-06) · the header of
   your own group's chat counts your friends, and a line from someone who left says so (A-10) · the upgrade sheet reads a tier through h.tierLine and a meeting
   point through h.minorWords, so an Under 18 band reads no bar wording (A-02, A-08).
   V10 (V10_wiring_engine): what a person reads says Group / Groups / Group Match (the copy is in app_data.js; ids, classes and actions keep their V9 names) ·
   Chats: the row of your own group carries the tag "Your group" (#chat-mine) · Me › My group (button.row#me-group, data-act="open-group") ·
   the wide Festival Wordle tile of the Games pane. parts.tasksPane, crewsPane, minorDiscover, pages.crew, sheets.member / matched are replaced by V10 modules when present.
   V9 section 9 (amendments): p.gate__what#gate-what (A11) · button#person-report on the person sheet (A12) · span.crew__hidden on a crew card and page, #crew-hidden-note,
   #matched-note (A13) · a toast with any one action, S.toast.action = { label, act, value } (A14).
   V9 (V9_discover_gate_wire): gateScreen = the Discover consent gate (screen key discover-gate) · gamesPane = two grids of four picture tiles (the arcade module's SVG icons) ·
   storyPane = only div.story-host#story-host (the Night Story studio lives there) · pages.game for an arcade id = the header + div.arcade-host#arcade-host ·
   Me › Preferences starts with the Visible in Discover switch (#pref-discover) · V8's two-step story page is gone.
   V8 (V8_swipe_and_pass): tasksPane = the hybrid Battle Pass (head row, meter, the rail of eight tappable tiles, one quiet line) and one-tap tasks ·
   peoplePane = the swipe deck (peek card under the top card, two stamps) · Me lists the claimed perks (#perks).
   V8 wave 2 (V8_apply_app_reviews): the review items APP-01 to APP-48 of handoff/V8_REVIEW_ACTIONS.md (each marked "wave 2" where it changes the markup).
   Activities (Tasks · Story · Games · Info), the four games, the story page, info pages, Chats and a thread, Discover (People · Crews), a crew page, Me,
   their sheets, the toast, and the top-level app(S) / screen(S) / sheet(S) entry points. */
(function () {
  'use strict';
  var D = window.V6_DATA, L = window.V6_LOGIC, V = window.V6_VIEWS;
  if (!D || !L || !V) return;
  var h = V.h, esc = h.esc, icon = h.icon, img = h.img, on = h.on, attr = h.attr, fmt = h.fmt, seg = h.seg, row = h.row, section = h.section, list = h.list, btn = h.btn,
      avatar = h.avatar, avatars = h.avatars, empty = h.empty, hdr = h.hdr, fineprint = h.fineprint, option = h.option;
  var sheets = V.sheets, screens = V.screens, pages = V.pages;

  function note(text, id, cls, ic) { return '<p class="note' + (cls ? ' ' + cls : '') + '"' + attr('id', id) + '>' + (ic ? icon(ic) : '') + '<span>' + esc(text) + '</span></p>'; }
  function meter(pct, id, cls) {
    return '<div class="meter' + (cls ? ' ' + cls : '') + '"' + attr('id', id) + ' role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '"><span class="meter__fill" style="width:' + Math.max(0, Math.min(100, pct)) + '%"></span></div>';
  }
  function tags(ids) { return '<div class="tags">' + ids.map(function (id) { return '<span class="tag">' + esc(L.hobbyLabel(id)) + '</span>'; }).join('') + '</div>'; }

  /* =====================================================================================================
     ACTIVITIES · Tasks | Story | Games | Info   (one featured card + one compact list per pane)
     ===================================================================================================== */
  /* V8 · one tile of the reward rail. ready -> claim-tier (one tap puts the reward on the wristband); every other state -> tier-info (a toast). */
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
  /* The one quiet line under the rail: what waits for a tap, else what the bar is filling toward. */
  function passLine(S, lv) {
    var P = D.pass, ready = L.readyTiers(S);
    if (ready.length > 1) return fmt(P.readyLineMany, { n: ready.length });
    if (ready.length === 1) return fmt(P.readyLine, { n: ready[0] });
    return lv.next ? fmt(P.nextLine, { n: lv.left, reward: L.rewardOf(lv.next, S).short }) : P.maxLine;
  }
  function tasksPane(S) {
    var P = D.pass, lv = L.levelOf(S.xp), fx = S.claimFx;
    var done = D.tasks.list.filter(function (t) { return L.taskDone(t, S); }).length;
    return '<article class="pass card" id="pass-card" data-level="' + lv.level + '" data-xp="' + S.xp + '">' +
      '<div class="bp__head"><span class="bp__title"><span class="pass__kicker">' + esc(P.title) + '</span><span class="bp__level t-display" id="pass-level">' + esc(fmt(P.level, { n: lv.level })) + '</span></span>' +
      '<span class="bp__xp" id="pass-xp">' + esc(lv.next ? fmt(P.xpLine, { xp: S.xp, next: lv.next.xp }) : fmt(P.xpMax, { xp: S.xp })) + '</span>' +
      '<span class="bp__wallet' + (fx && fx.lei ? ' is-bump' : '') + '" id="pass-wallet" role="img" aria-label="' + esc(fmt(P.walletLabel, { n: S.balance })) + '">' + icon('wallet') + '<b class="bp__walletn" id="pass-balance">' + S.balance + '</b> ' + esc(P.walletUnit) + '</span>' +
      (fx && fx.lei ? '<span class="bp__gain" id="pass-gain" aria-hidden="true">+' + fx.lei + '</span>' : '') + '</div>' +
      meter(lv.pct, 'pass-meter') +
      '<div class="bp-track" id="bp-track" role="list" aria-label="' + esc(P.railLabel) + '">' + P.levels.map(function (x) { return tierTile(S, x); }).join('') + '</div>' +
      '<p class="bp__line" id="pass-next">' + esc(passLine(S, lv)) + '</p></article>' +
      section(D.tasks.title, list(D.tasks.list.map(function (t) {
        var d = L.taskDone(t, S);
        return row({ act: d ? null : t.instant ? 'complete-task' : 'task', value: t.id, icon: t.icon, title: t.title, sub: '+' + t.xp + ' XP',
          end: d ? '<span class="row__done">' + icon('check') + '</span>' : t.instant ? '<span class="task__go">' + esc(t.cta || D.pass.claimCta) + '</span>' : '',
          chevron: !d && !t.instant, cls: 'task' + (t.instant ? ' task--instant' : '') + (d ? ' is-done' : '') });
      }).join(''), 'tasks'), 'tasks-section', fmt(D.tasks.count, { n: done, of: D.tasks.list.length }));
  }
  /* V9 · the Story pane is ONE node: the host of the Night Story studio (assets/story_studio.js). The engine keeps one persistent studio in it, exactly
     like the map host; the morph never looks inside. storyMissing() is what the engine puts there when the module is absent or throws. */
  function storyPane() { return '<div class="story-host" id="story-host"></div>'; }
  function storyMissing() { return '<p class="modmissing" id="story-missing">' + icon('film') + '<span>' + esc(D.story.missing) + '</span></p>'; }
  function arcadeMissing() { return '<p class="modmissing" id="arcade-missing">' + icon('info') + '<span>' + esc(D.games.arcadeMissing) + '</span></p>'; }
  /* wave 2 · a finished game's result ("2 / 3", "Bingo", "1 report", "Locked in"); null while it is not finished. */
  function gameResult(S, id) {
    var G = D.games, R = G.results, g = S.games;
    if (id === 'bet') return g.bet.locked ? R.bet : null;
    if (id === 'lyric') return g.lyric.last != null ? fmt(R.lyric, { n: g.lyric.last, of: G.lyric.questions.length }) : null;
    if (id === 'bingo') return L.bingoLines(g.bingo.ticked).length ? R.bingo : null;
    if (id === 'radar') { var n = Object.keys(g.radar.reports).length; return n ? fmt(n === 1 ? R.radarOne : R.radarMany, { n: n }) : null; }
    return null;
  }
  /* V9 · today's result of an arcade game ("DROP MASTER · 160 XP"); null while it has not been played. */
  function arcadeResult(S, id) {
    var r = S.games.arcade ? S.games.arcade[id] : null;
    if (!r || !r.plays) return null;
    return r.rank ? fmt(D.games.arcadeResult, { rank: r.rank, xp: r.paid }) : fmt(D.games.xpOne, { xp: r.paid });
  }
  /* The same result as markup. On a played arcade tile the rank and the XP sit on two lines, so neither is ever cut; the text content is still "DROP MASTER · 160 XP". */
  function arcadeResultHtml(S, id) {
    var r = S.games.arcade[id], sep = D.games.arcadeResult.replace('{rank}', '').replace('{xp} XP', '');
    if (!r.rank) return '<span class="gametile__got">' + esc(fmt(D.games.xpOne, { xp: r.paid })) + '</span>';
    return '<span class="gametile__rank">' + esc(r.rank) + '</span><span class="gametile__got"><span class="gametile__sep">' + esc(sep) + '</span>' + esc(r.paid + ' XP') + '</span>';
  }
  /* V9 · a game's picture: the drawn SVG of the arcade module (window.V9_ARCADE.icon); the old line icon when the module is missing or has none for it. */
  function gameIcon(g) {
    var A = window.V9_ARCADE, svg = '';
    try { svg = A && typeof A.icon === 'function' ? String(A.icon(g.id) || '') : ''; } catch (e) { svg = ''; }
    return svg ? svg : icon(g.icon);
  }
  /* V9 · one picture tile. g = a row of D.games.arcade or D.games.list. */
  function gameTile(S, g, sm) {
    var res = sm ? gameResult(S, g.id) : arcadeResult(S, g.id);
    var xp = sm ? fmt(D.games.xpOne, { xp: g.xp }) : fmt(D.games.xpRange, { min: g.xpMin, max: g.xpMax });
    var svg = gameIcon(g), drawn = svg.indexOf('gicon') >= 0;
    return '<button type="button" class="gametile' + (sm ? ' gametile--sm' : '') + (res ? ' is-played' : '') + '" data-act="open-game" data-value="' + g.id + '" data-game="' + g.id + '"' +
      ' aria-label="' + esc(fmt(D.games.tileLabel, { title: g.title, xp: res || xp })) + '">' +
      '<span class="gametile__icon' + (drawn ? '' : ' gametile__icon--line') + '" aria-hidden="true">' + svg + '</span>' +
      '<span class="gametile__title">' + esc(g.title) + '</span>' +
      (res && !sm ? '<i class="gametile__done" aria-hidden="true">' + icon('check') + '</i>' : '') +
      '<span class="gametile__xp">' + (res && !sm ? arcadeResultHtml(S, g.id) : (res ? icon('check') : '') + '<span>' + esc(res || xp) + '</span>') + '</span></button>';
  }
  /* V9 · the Games pane (contract V9 5.5): eight games, eight picture tiles, nothing to read. No feature card. */
  function gamesPane(S) {
    var G = D.games;
    /* V10 SEAM · a game row flagged `wide` (Festival Wordle) is not in the 2 x 2 arcade grid: it gets its own section and one wide tile */
    var wide = G.arcade.filter(function (g) { return g.wide; });
    return section(G.arcadeTitle, '<div class="gamegrid" id="arcade-grid">' + G.arcade.filter(function (g) { return !g.wide; }).map(function (g) { return gameTile(S, g, false); }).join('') + '</div>', 'arcade', G.arcadeAside) +
      (wide.length ? section(G.wordleTitle || 'Word of the night', '<div class="gamegrid gamegrid--wide" id="wordle-grid">' + wide.map(function (g) { return gameTile(S, g, false).replace('class="gametile', 'class="gametile gametile--wide'); }).join('') + '</div>', 'wordle-section', G.wordleAside || '') : '') +
      section(G.picksTitle, '<div class="gamegrid gamegrid--picks" id="picks-grid">' + G.list.map(function (g) { return gameTile(S, g, true); }).join('') + '</div>', 'picks');
  }
  function infoPane(S) {
    /* A-06 · the pages are Beach, Please!'s own visitor guide: NIBIRU mode says so before the first row */
    var nbNote = '';
    return nbNote + D.pageGroups.map(function (g) {
      var rows = D.pages.filter(function (p) { return p.group === g.id; });
      return rows.length ? section(g.label, list(rows.map(function (p) {
        var home = D.guest.plan.filter(function (r) { return r.act === 'open-page' && r.value === p.id; })[0];      /* wave 2 · one wording for one row, word for word */
        return row({ act: 'open-page', value: p.id, icon: home ? home.icon : p.icon, title: home ? home.title : p.title, sub: home ? home.sub : p.line, chevron: true });
      }).join(''))) : '';
    }).join('');
  }
  screens.activities = function (S) {
    /* V10 SEAM · each pane is read from V.parts when the screen is built, so a V10 module may replace V.parts.tasksPane (the Battle Pass skin) or gamesPane */
    var P = V.parts, pane = S.activities.pane, body = pane === 'story' ? P.storyPane(S) : pane === 'games' ? P.gamesPane(S) : pane === 'info' ? P.infoPane(S) : P.tasksPane(S);
    return '<div class="view view--activities" id="view" data-pane="' + pane + '">' + hdr(S, { title: D.activities.title, me: true }) +
      seg('act-seg', 'act-pane', D.activities.panes, pane, 'seg--4') + '<div class="pane" id="pane">' + body + '</div></div>';
  };

  /* ---------- the share sheet (V9: opened by the studio's own button, #story-share; three targets: Instagram, TikTok, the phone) ---------- */
  sheets.share = function (S) {
    var T = D.story, busy = S.sheet.busy;
    return '<h2 class="sheet__title">' + esc(T.shareTitle) + '</h2>' +
      list(T.targets.map(function (t) { return row({ act: busy ? null : 'share', value: t.id, icon: t.icon, title: t.label, sub: busy === t.id ? T.sharing : t.line, chevron: !busy, cls: busy === t.id ? 'is-busy' : '' }); }).join(''), 'share-targets') +
      fineprint(T.privateNote);
  };
  sheets.rewards = function (S) {
    /* V8: the long-form list (no button opens it any more; the rail is the interface). A row is done once its reward is CLAIMED. */
    return '<h2 class="sheet__title">' + esc(D.pass.rewardsTitle) + '</h2>' + list(D.pass.levels.map(function (x) {
      var r = L.rewardOf(x, S), st = L.tierState(x.level, S), got = st === 'claimed';
      return row({ lead: '<span class="lvl' + (st === 'claimed' || st === 'ready' ? ' is-on' : '') + '">' + x.level + '</span>', title: r.title, sub: r.line,
        end: got ? '<span class="row__done">' + icon('check') + '</span>' : '<span class="row__value">' + (st === 'ready' ? esc(D.pass.claimCta) : x.xp + ' XP') + '</span>', cls: 'reward' + (got ? ' is-done' : '') });
    }).join(''), 'rewards');
  };

  /* ---------- the four games (pages) ---------- */
  var games = {};
  games.bet = function (S) {
    var B = D.games.bet, st = S.games.bet, ready = B.rounds.every(function (r) { return st.picks[r.id]; });
    return '<p class="lead">' + esc(B.kicker) + '</p>' + B.rounds.map(function (r) {
      return '<section class="quiz" data-round="' + r.id + '"><h2 class="quiz__q">' + esc(r.q) + '</h2><div class="options" role="radiogroup">' + r.options.map(function (o) {
        var sel = st.picks[r.id] === o.id;
        return '<button type="button" class="option' + on(sel) + (st.locked ? ' is-locked' : '') + '" role="radio" aria-checked="' + sel + '" data-act="bet-pick" data-kind="' + r.id + '" data-value="' + o.id + '"' + (st.locked ? ' disabled' : '') + '>' +
          (st.locked ? '<span class="option__bar" style="width:' + o.pct + '%"></span>' : '') +
          '<span class="option__body"><span class="option__label">' + esc(o.label) + '</span></span>' +
          (st.locked ? '<span class="option__end">' + (sel ? '<span class="option__mine">' + esc(B.mine) + '</span>' : '') + o.pct + '%</span>' : '<span class="option__mark" aria-hidden="true">' + icon('check') + '</span>') + '</button>';
      }).join('') + '</div></section>';
    }).join('') +
      '<div class="page__actions">' + (st.locked ? note(B.lockedLine, 'bet-locked', 'note--ok', 'check-circle') + btn({ label: D.games.doneCta, act: 'back', variant: 'primary', block: true, elId: 'bet-done' })
                                               : btn({ label: B.lockCta, act: 'bet-lock', variant: 'primary', block: true, disabled: !ready, elId: 'bet-lock' })) + '</div>' + fineprint(B.note);
  };
  games.lyric = function (S) {
    var Y = D.games.lyric, st = S.games.lyric;
    if (st.step === 'q') {
      var q = Y.questions[st.q], picked = st.picked != null;
      return '<section class="quiz" id="lyric-quiz"><p class="quiz__count" id="lyric-count"><span>' + esc(fmt(Y.count, { n: st.q + 1, of: Y.questions.length })) + '</span>' +
        '<span class="quiz__left" id="lyric-left">' + esc(fmt(Y.left, { n: st.left != null ? st.left : Y.seconds })) + '</span></p>' + meter((st.left != null ? st.left : Y.seconds) / Y.seconds * 100, 'lyric-timer', 'meter--timer') +
        '<h2 class="lyric__line" id="lyric-line">' + esc(q.line).replace('___', '<span class="lyric__blank">' + (picked ? esc(q.options[q.answer]) : '') + '</span>') + '</h2>' +
        '<div class="options" id="lyric-options">' + q.options.map(function (o, i) {
          var cls = picked ? (i === q.answer ? ' is-right' : i === st.picked ? ' is-wrong' : '') : '';
          return '<button type="button" class="option' + cls + '" data-act="lyric-pick" data-value="' + i + '"' + (picked ? ' disabled' : '') + '><span class="option__body"><span class="option__label">' + esc(o) + '</span></span></button>';
        }).join('') + '</div></section>' + fineprint(Y.note);
    }
    if (st.step === 'result') {
      return '<div class="gameresult" id="lyric-result"><p class="gameresult__score t-display">' + st.score + ' / ' + Y.questions.length + '</p><p class="gameresult__line">' + esc(Y.results[st.score]) + '</p></div>' +
        '<div class="page__actions">' + btn({ label: Y.doneCta, act: 'back', variant: 'primary', block: true, elId: 'lyric-done' }) + btn({ label: Y.againCta, act: 'lyric-start', variant: 'quiet', block: true }) + '</div>';
    }
    return '<div class="gamestart" id="lyric-start"><h2 class="gamestart__title">' + esc(Y.startTitle) + '</h2><p class="gamestart__line">' + esc(Y.startLine) + '</p></div>' +
      '<div class="page__actions">' + btn({ label: Y.startCta, act: 'lyric-start', variant: 'primary', block: true, icon: 'play', elId: 'lyric-go' }) + '</div>' + fineprint(Y.note);
  };
  games.bingo = function (S) {
    var Bi = D.games.bingo, st = S.games.bingo, lines = L.bingoLines(st.ticked), minor = L.isMinor(S);
    return '<p class="lead">' + esc(Bi.line) + '</p><div class="bingo" id="bingo">' + Bi.squares.map(function (sq) {
      var t = L.has(st.ticked, sq.id);
      return '<button type="button" class="bingo__cell' + on(t) + '" data-act="bingo-tick" data-value="' + sq.id + '" aria-pressed="' + t + '">' + icon(t ? 'check' : sq.icon) + '<span>' + esc(minor && sq.minorLabel ? sq.minorLabel : sq.label) + '</span></button>';
    }).join('') + '</div>' + (lines.length ? note(Bi.winLine, 'bingo-win', 'note--ok', 'trophy') + '<div class="page__actions">' + btn({ label: D.games.doneCta, act: 'back', variant: 'primary', block: true, elId: 'bingo-done' }) + '</div>'
                                           : fineprint(fmt(Bi.countLine, { n: st.ticked.length }), 'bingo-count'));
  };
  games.radar = function (S) {
    var R = D.games.radar, rep = S.games.radar.reports;
    /* wave 2 · shortest wait first, each status said once ("Short · 2 min") plus the walk; an Under 18 band gets no bar here */
    return '<p class="lead">' + esc(R.line) + '</p>' + list(L.radarSpots(S, rep).map(function (m) {
      var q = L.queueOf(m, rep), c = L.catOf(m.cat);
      return row({ act: 'open-report', value: m.id, icon: m.kind === 'topup' ? 'wallet' : c ? c.icon : 'pin', title: L.markerName(m, S.festival),
        sub: fmt(R.row, { label: q.label, n: q.min }) + ' · ' + fmt(D.map.walk, { n: L.walkMin(m) }) + (q.reported ? ' · ' + R.yours : ''), chevron: true, cls: 'queue queue--' + q.level });
    }).join(''), 'radar') + fineprint(R.note);
  };
  pages.game = function (S) {
    var id = S.page.game, a = L.arcadeById(id), g = a || L.byId(D.games.list, id);
    /* V9 · an arcade game: the page header and ONE node, the host of the game (assets/games_arcade.js). The engine creates the game in it when the page
       opens and destroys it when the page closes; the morph never looks inside. */
    if (a) return '<div class="view view--game view--arcade" id="view" data-game="' + id + '">' + hdr(S, { title: g.title, back: true }) + '<div class="arcade-host" id="arcade-host" data-game="' + id + '"></div></div>';
    return '<div class="view view--game" id="view" data-game="' + id + '">' + hdr(S, { title: g.title, back: true }) + '<div class="game" id="game">' + games[id](S) + '</div></div>';
  };
  sheets.report = function (S) {
    var m = L.markerById(S.sheet.markerId), R = D.games.radar;
    return '<p class="sheet__kicker">' + esc(L.markerName(m, S.festival)) + '</p><h2 class="sheet__title">' + esc(R.askTitle) + '</h2>' +
      '<div class="options" id="report-options">' + ['short', 'busy', 'long'].map(function (lv) { return option('report', m.id, lv, R.levels[lv].label, false, R.levels[lv].about); }).join('') + '</div>';
  };

  /* ---------- an official info page ---------- */
  pages.info = function (S) {
    var p = L.byId(D.pages, S.page.pageId) || D.pages[0];
    return '<div class="view view--info" id="view" data-info="' + p.id + '">' + hdr(S, { title: p.title, back: true }) + '<div class="doc" id="doc">' + p.blocks.map(function (b) {
      if (b.t === 'lead') return '<p class="doc__lead">' + esc(b.text) + '</p>';
      if (b.t === 'facts') return '<dl class="doc__facts">' + b.items.map(function (f) { return '<div class="doc__fact"><dt>' + esc(f.k) + '</dt><dd>' + esc(f.v) + '</dd></div>'; }).join('') + '</dl>';
      if (b.t === 'times') return '<h2 class="doc__h">' + esc(b.title) + '</h2><p class="doc__times">' + b.items.map(esc).join(' · ') + '</p>';
      if (b.t === 'list') return (b.title ? '<h2 class="doc__h">' + esc(b.title) + '</h2>' : '') + '<ul class="doc__list">' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      if (b.t === 'steps') return '<ol class="doc__list doc__steps">' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
      /* wave 2 · questions are rows, one answer open at a time (S.faq = its index, 0 at the start) */
      if (b.t === 'qa') return '<div class="faq" id="faq">' + b.items.map(function (x, i) {
        var open = S.faq === i;
        return '<div class="faq__item' + (open ? ' is-open' : '') + '"><button type="button" class="faq__q" data-act="faq-toggle" data-value="' + i + '" aria-expanded="' + open + '"><span>' + esc(x.q) + '</span>' + icon('chevron-down') + '</button>' +
          (open ? '<div class="faq__a">' + esc(x.a) + '</div>' : '') + '</div>';
      }).join('') + '</div>';
      if (b.t === 'note') return note(b.text, null, null, b.icon || 'info');
      if (b.t === 'cta') return '<div class="page__actions">' + btn({ label: b.label, act: b.act, value: b.value, variant: 'secondary', block: true }) + '</div>';
      return '';
    }).join('') + fineprint(fmt(D.pagesSource, { src: p.src })) + '</div></div>';
  };

  /* =====================================================================================================
     CHATS
     ===================================================================================================== */
  function chatOther(chat, S) {
    if (chat.kind === 'mine') { var mc = L.myCrew(S); return { name: mc.name, members: mc.members.filter(function (m) { return m.id !== 'me'; }), crew: true, mine: true, sub: friendsCount(mc.members.length - 1) }; }      /* V10 · L.myCrew follows S.group (amendment A7) */
    if (chat.kind === 'crew') { var c = L.crewById(chat.withId); return { name: c.name, members: c.members, crew: true, sub: fmt(D.chats.people, { n: c.members.length + L.visibleCrew(S).length }) }; }      /* V9 · only the friends who turned Discover on are in a matched group chat */
    var p = L.personById(chat.withId); return { name: p.name, members: [p], crew: false, sub: D.chats.mutual };
  }
  /* "3 friends" · "1 friend" (the data has one plural form) · "Just you so far" */
  function friendsCount(n) { var t = fmt(D.chats.friends, { n: n }); return n < 1 ? D.meCopy.groupSolo : n === 1 ? t.replace('friends', 'friend') : t; }
  /* A-10 · the sender of a line. Someone who is no longer in your group (removed in the builder) is found in the seeded group, or among the people the groups
     module knows, and is marked: gone = true. '' only for an id nobody knows. */
  function whoOf(chat, S, id) {
    var pool = L.myCrew(S).members.concat(chatOther(chat, S).members), m = L.byId(pool, id), G = window.V10_GROUPS;
    if (m) return { name: m.name, gone: false };
    if (chat.kind !== 'mine') return { name: '', gone: false };
    m = L.byId((L.seededCrew ? L.seededCrew(S) : (L.isMinor(S) ? D.minorCrew : D.myCrew)).members, id);
    if (!m && G && typeof G.person === 'function') { try { m = G.person(id) || null; } catch (e) { m = null; } }
    return m && m.name ? { name: m.name, gone: true } : { name: '', gone: false };
  }
  function whoName(chat, S, id) { return whoOf(chat, S, id).name; }
  function whoLabel(chat, S, id) { var w = whoOf(chat, S, id); return w.gone ? w.name + ' · ' + ((D.chats && D.chats.leftGroup) || 'left the group') : w.name; }
  var mw = h.minorWords;
  function lastLine(chat, S) {
    for (var i = chat.messages.length - 1; i >= 0; i--) {
      var m = chat.messages[i];
      if (m.type === 'meetup') return D.chats.meetupPreview + ' ' + mw(m.place, S);
      if (m.type === 'out') return D.chats.you + ' ' + mw(m.text, S);
      if (m.type === 'in') { var wn = chat.kind === 'person' ? '' : whoName(chat, S, m.from); return (wn ? wn + ': ' : '') + mw(m.text, S); }
      if (m.type === 'system') return mw(m.text, S);
    }
    return '';
  }
  screens.chats = function (S) {
    var C = D.chats, rows = (S.chats || []).filter(function (c) { return c.kind === 'mine' || L.can(S, 'strangers'); });
    return '<div class="view view--chats" id="view">' + hdr(S, { title: C.title, me: true }) +
      (rows.length ? list(rows.map(function (c) {
        var o = chatOther(c, S);
        /* V8 wave 2 · the time of the last message at the right; an unread row carries the number of new messages instead of a dot */
        var n = c.unread ? L.unreadCount(c) : 0;
        return row({ act: 'open-chat', id: c.id, elId: o.mine ? 'chat-mine' : null, tag: o.mine ? C.yourGroup : '', lead: o.crew ? avatars(o.members, S, 2) : avatar(o.members[0], S), title: o.name, sub: lastLine(c, S),
          end: '<span class="chatrow__time">' + esc(c.time || D.now) + '</span>' + (n ? '<span class="chatrow__badge" aria-label="' + esc(fmt(C.newLabel, { n: n })) + '">' + n + '</span>' : ''),
          cls: 'chatrow' + (o.mine ? ' chatrow--mine' : '') + (c.unread ? ' is-unread' : '') });
      }).join(''), 'chats') : '') +
      (L.can(S, 'strangers') && rows.length >= 2 ? list(row({ act: 'discover-pane', value: 'crews', icon: 'compass', title: C.moreCrews, chevron: true, elId: 'more-crews' }), 'chats-more') : '') +
      (L.can(S, 'strangers') ? (rows.length < 2 ? empty({ id: 'chats-empty', title: C.emptyTitle, line: C.emptyLine, action: btn({ label: C.emptyCta, act: 'tab', value: 'discover' }) }) : fineprint(C.trust, 'chats-note'))
                             : note(C.minorNote, 'chats-note', null, 'shield')) + '</div>';
  };
  function message(chat, S, m, i) {
    if (m.type === 'system') return '<p class="msg msg--system">' + esc(mw(m.text, S)) + '</p>';
    if (m.type === 'meetup') {
      /* V8 wave 2 · the card leads to the map: its body is a button that opens the place sheet of the meeting point (Show the way is one tap further);
         "I'm in" is the one primary action of the thread. */
      var mk = m.marker && L.markerById(m.marker) ? m.marker : null;
      var inner = '<p class="meetup__kicker">' + esc(D.chats.meetupLabel) + '</p><h3 class="meetup__place">' + esc(mw(m.place, S)) + '</h3><p class="meetup__line">' + esc(mw(m.line, S)) + '</p>';
      return '<article class="msg msg--' + (m.mine ? 'out' : 'in') + ' meetup" data-index="' + i + '"><span class="meetup__icon">' + icon('pin') + '</span>' +
        (mk ? '<button type="button" class="meetup__body" data-act="map-focus" data-value="' + esc(mk) + '"' + (m.mid && !m.over && (m.mine || m.joined) ? ' data-kind="meetup:' + m.mid + '"' : '') + '>' + inner + '</button>' : '<div class="meetup__body">' + inner + '</div>') +
        (m.over ? '' : m.mine || m.joined ? '<p class="meetup__state">' + esc(m.mine ? (m.going ? fmt(D.chats.meetupGoing, { n: m.going }) : D.chats.meetupSent) : D.chats.meetupIn) + '</p>'
                            : btn({ label: D.chats.meetupJoin, act: 'meetup-join', id: chat.id, value: i, variant: 'primary' })) + (window.V11_BEACON ? window.V11_BEACON.card(chat, m, i, S) : '') + '</article>';
    }
    if (m.type === 'out') return '<div class="msg msg--out"><p class="msg__text">' + esc(mw(m.text, S)) + '</p></div>';
    return '<div class="msg msg--in">' + (chat.kind !== 'person' ? '<span class="msg__from">' + esc(whoLabel(chat, S, m.from)) + '</span>' : '') + '<p class="msg__text">' + esc(mw(m.text, S)) + '</p></div>';
  }
  function thread(chat, S) { return chat.messages.map(function (m, i) { return message(chat, S, m, i); }).join(''); }
  pages.thread = function (S) {
    var chat = L.byId(S.chats, S.page.chatId), o = chatOther(chat, S), mu = L.meetupFor(chat, S);
    /* V8 wave 2 · the meetup chip goes once the thread holds a meetup card (whoever sent it); a person chat with nothing sent yet offers a first message */
    var offered = !chat.messages.some(function (m) { return m.type === 'meetup' && !m.over; });
    var hello = chat.kind === 'person' && !L.hasOutgoing(chat);
    return '<div class="view view--thread" id="view" data-chat="' + chat.id + '">' +
      hdr(S, { title: o.name, sub: o.sub, back: true, lead: o.crew ? avatars(o.members, S, 2) : avatar(o.members[0], S) }) +
      '<div class="thread" id="thread">' + thread(chat, S) + '</div>' +
      '<div class="threadfoot">' +
      (hello ? '<button type="button" class="chip chip--suggest" id="hello-chip" data-act="send-suggest" data-id="' + chat.id + '">' + icon('wand') + '<span>' + esc(L.helloFor(chat, S)) + '</span></button>' : '') +
      (offered ? '<button type="button" class="chip chip--suggest" id="meetup-chip" data-act="meetup" data-id="' + chat.id + '">' + icon('pin') + '<span>' + esc(fmt(D.chats.meetupCta, { place: mw(mu.place, S), time: mu.time })) + '</span></button>' : '') +
      '<form class="composer" id="composer" data-act-submit="send" data-id="' + chat.id + '"><input class="input composer__input" id="composer-input" type="text" autocomplete="off" placeholder="' + esc(D.chats.placeholder) + '" aria-label="' + esc(D.chats.placeholder) + '">' +
      '<button type="submit" class="composer__send" id="composer-send" aria-label="Send">' + icon('send') + '</button></form></div></div>';
  };

  /* =====================================================================================================
     DISCOVER · People | Crews
     ===================================================================================================== */
  function showWord(show) { return show === 'men' ? D.discover.showMen : show === 'both' ? D.discover.showBoth : D.discover.showWomen; }
  /* wave 2 · what makes it a festival card: the sets you share, as chips above the name (at most two). '' when nothing is shared. */
  function personSets(p, S) {
    var sets = L.sharedInOrder(p, S.going).slice(0, 2);
    return sets.length ? '<span class="person__sets">' + sets.map(function (s) { return '<span class="person__set">' + icon('music') + esc(s.artist) + '</span>'; }).join('') + '</span>' : '';
  }
  function peoplePane(S) {
    var X = D.discover;
    if (!L.discoverReady(S)) {
      return empty({ id: 'discover-prompt', cls: 'empty--prompt', icon: 'lineup', title: X.promptTitle, line: X.promptLine, action: btn({ label: X.promptCta, act: 'tab', value: 'lineup', variant: 'primary', elId: 'prompt-btn' }) });
    }
    /* V8 · the swipe deck: the NEXT person (peek, inert) lies exactly under the top card; the engine drags the top card and fades the stamps. */
    var deck = L.peopleFor(S, S.discover.seen), p = deck[0], nx = deck[1];
    return '<div class="people" id="people"><button type="button" class="chip chip--select" id="show-chip" data-act="open-show" aria-haspopup="dialog"><span>' + esc(showWord(S.show)) + '</span>' + icon('chevron-down') + '</button>' +
      (p ? '<div class="deck" id="deck" data-swipe-deck="">' +
        (nx ? '<article class="person person--peek" id="person-peek" data-swipe-peek="" data-id="' + nx.id + '" aria-hidden="true">' + img(nx.photo, S, 'person__img', '') + '<span class="person__scrim"></span>' +
          '<span class="person__text">' + personSets(nx, S) + '<span class="person__name">' + esc(nx.name + ', ' + nx.age) + '</span></span></article>' : '') +
        '<article class="person" id="person" data-swipe-card="" data-id="' + p.id + '" data-gender="' + p.gender + '"><button type="button" class="person__main" data-act="open-person" data-id="' + p.id + '">' + img(p.photo, S, 'person__img', '') + '<span class="person__scrim"></span>' +
        '<span class="person__text">' + personSets(p, S) + '<span class="person__name">' + esc(p.name + ', ' + p.age) + '</span>' + (personSets(p, S) ? '' : '<span class="person__line">' + esc(p.bio) + '</span>') + '</span></button>' +
        '<span class="person__stamp person__stamp--like" data-swipe-stamp="like" aria-hidden="true">' + esc(X.stampLike) + '</span>' +
        '<span class="person__stamp person__stamp--pass" data-swipe-stamp="pass" aria-hidden="true">' + esc(X.stampPass) + '</span></article></div>' +
        '<div class="person__actions">' + btn({ label: X.passCta, act: 'pass', id: p.id, icon: 'x', elId: 'pass-btn' }) + btn({ label: X.likeCta, act: 'like', id: p.id, variant: 'primary', icon: 'thumb-up', elId: 'like-btn' }) + '</div>'
         : empty({ id: 'people-empty', title: X.doneTitle, line: X.doneLine, action: btn({ label: X.doneCta, act: 'discover-pane', value: 'crews' }) + btn({ label: X.restartCta, act: 'deck-restart', variant: 'quiet', elId: 'deck-restart' }) })) + '</div>';
  }
  function crewState(S, id) { return (S.discover.crews || {})[id] || null; }
  /* A13 · "+2 hidden": members of that crew who have Discover off. They are counted and never shown. An empty string when nobody is hidden. */
  function hiddenMore(c) {
    var n = Number(c.hidden) || 0;
    return n > 0 ? '<span class="crew__hidden" role="img" aria-label="' + esc(fmt(D.discover.hiddenLabel, { n: n })) + '">' + esc(fmt(D.discover.hiddenMore, { n: n })) + '</span>' : '';
  }
  function crewsPane(S) {
    var X = D.discover;
    var ranked = L.rankCrews(S).filter(function (o) { return crewState(S, o.crew.id) !== 'skipped'; });
    if (!ranked.length) return empty({ id: 'crews-empty', title: X.crewsDoneTitle, line: X.crewsDoneLine });
    return '<div class="crews" id="crews">' + ranked.map(function (o) {
      var c = o.crew, st = crewState(S, c.id);
      return '<article class="crew card' + (st ? ' is-' + st : '') + '" data-id="' + c.id + '" data-pct="' + o.match.pct + '">' +
        '<button type="button" class="crew__main" data-act="open-crew" data-id="' + c.id + '">' + img(c.photo, S, 'crew__img', '') +
        '<span class="crew__body"><span class="crew__name">' + esc(c.name) + '</span><span class="crew__meta">' + esc(fmt(X.crewMeta, { n: c.members.length, home: c.home })) + '</span></span>' +
        '<span class="crew__match"><span class="crew__pct">' + o.match.pct + '%</span><span class="crew__pctlabel">' + esc(X.matchLabel) + '</span></span></button>' +
        '<div class="crew__members">' + c.members.map(function (m) { return '<button type="button" class="crew__member" data-act="open-member" data-id="' + c.id + '" data-value="' + m.id + '" aria-label="' + esc(m.name + ', ' + m.age) + '">' + avatar(m, S) + '</button>'; }).join('') + hiddenMore(c) +
        /* wave 2 · the right of the avatar row: the state when there is one, else the strongest reason of the match */
        (st === 'matched' ? '<span class="crew__state">' + icon('check') + esc(X.matched) + '</span>' : st === 'sent' ? '<span class="crew__state">' + esc(X.sent) + '</span>'
          : '<span class="crew__why">' + esc(o.match.reasons[0].text.split(':')[0]) + '</span>') + '</div></article>';
    }).join('') + '</div>';
  }
  /* V9 · THE CONSENT GATE (contract V9 6.1). One screen, read in three seconds: what is true now (hidden), what turning it on does, how to turn it off.
     Consent takes two separate taps: the box (gate-consent), then the button (gate-accept). The button without the tick changes nothing and shows the hint. */
  function gateScreen(S) {
    var X = D.discover, G = X.gate, ticked = !!S.discover.consent, hint = !ticked && !!S.discover.gateHint, stepIcons = ['eye_off', 'thumb-up', 'shield'];
    return '<div class="view view--discover" id="view" data-pane="gate">' + hdr(S, { title: X.title, me: true }) +
      '<div class="gate' + (ticked ? ' is-ticked' : '') + (hint ? ' is-hint' : '') + '" id="discover-gate">' +
      '<div class="gate__hero" aria-hidden="true"><span class="gate__ring"></span><span class="gate__ring gate__ring--2"></span><span class="gate__eye">' + icon('eye_off') + '</span><span class="gate__lock">' + icon('lock') + '</span></div>' +
      '<h2 class="gate__title" id="gate-title">' + esc(G.title) + '</h2>' +
      '<p class="gate__lead" id="gate-lead">' + esc(G.lead) + '</p>' +
      '<ol class="gate__steps" id="gate-steps">' + G.steps.map(function (s, i) {
        return '<li class="gate__step" data-step="' + (i + 1) + '"><span class="gate__num" aria-hidden="true">' + icon(stepIcons[i] || 'check') + '</span><span class="gate__steptitle">' + esc(s.title) + '</span><span class="gate__stepline">' + esc(s.line) + '</span></li>';
      }).join('') + '</ol>' +
      '<button type="button" class="gate__consent' + on(ticked) + '" id="gate-consent" role="checkbox" aria-checked="' + ticked + '" data-act="gate-consent">' +
        '<span class="gate__box" aria-hidden="true">' + (ticked ? icon('check') : '') + '</span><span class="gate__consenttext">' + esc(G.consent) + '</span></button>' +
      /* A11 · what a profile is, right under the consent sentence */
      (G.what ? '<p class="gate__what" id="gate-what">' + esc(G.what) + '</p>' : '') +
      '<button type="button" class="btn btn--primary btn--block' + (ticked ? '' : ' is-waiting') + '" id="gate-accept" data-act="gate-accept" aria-disabled="false"><span>' + esc(G.cta) + '</span></button>' +
      (hint ? '<p class="gate__hint" id="gate-hint" role="status">' + esc(G.hint) + '</p>' : '') +
      '<button type="button" class="gate__later" id="gate-later" data-act="gate-later">' + esc(G.later) + '</button>' +
      '</div></div>';
  }
  screens.discover = function (S) {
    var X = D.discover;
    /* V10 SEAM · V.parts.minorDiscover(S), when a module defines it, is the whole Under 18 Discover screen (friends face to face, My Group) */
    if (!L.can(S, 'discover') && typeof V.parts.minorDiscover === 'function') return V.parts.minorDiscover(S);
    if (!L.can(S, 'discover')) {
      return '<div class="view view--discover" id="view" data-pane="locked">' + hdr(S, { title: X.title, me: true }) +
        /* wave 2 · designed, not locked: friends are added face to face by code (the engine still keeps stranger matching closed: L.can) */
        empty({ id: 'discover-locked', cls: 'empty--locked', icon: 'qr', title: X.lockedTitle, line: X.lockedLine, action: btn({ label: X.lockedCta, act: 'open-qr', value: 'friend', variant: 'primary', icon: 'qr', elId: 'locked-btn' }) }) + '</div>';
    }
    if (L.discoverState(S) !== 'open') return V.parts.gateScreen(S);      /* V9 · 18+ and not opted in: the consent gate, never a deck */
    var pane = S.discover.pane === 'crews' ? 'crews' : 'people';
    return '<div class="view view--discover" id="view" data-pane="' + pane + '">' + hdr(S, { title: X.title, me: true }) + seg('discover-seg', 'discover-pane', X.panes, pane) +
      (pane === 'crews' ? V.parts.crewsPane(S) : V.parts.peoplePane(S)) + '</div>';      /* V10 SEAM · looked up at call time */
  };
  sheets.person = function (S) {
    var p = L.personById(S.sheet.personId), X = D.discover, line = L.sharedLine(p, S.going);
    return '<h2 class="sheet__title">' + esc(p.name + ', ' + p.age) + '</h2><p class="sheet__line">' + esc(p.bio) + '</p>' + tags(p.hobbies.slice(0, 3)) + (line ? note(line, 'person-shared', null, 'music') : '') +
      '<div class="sheet__actions">' + btn({ label: X.likeCta, act: 'like', id: p.id, variant: 'primary', block: true, icon: 'thumb-up' }) + btn({ label: X.passCta, act: 'pass', id: p.id, variant: 'quiet', block: true }) +
      /* A12 · hide and report: that person leaves your deck for good */
      '<button type="button" class="sheet__report" id="person-report" data-act="report-person" data-id="' + p.id + '">' + esc(X.reportCta) + '</button></div>';
  };
  sheets.mutual = function (S) {
    var p = L.personById(S.sheet.personId), X = D.discover, both = L.sharedInOrder(p, S.going).slice(0, 2).map(function (s) { return s.artist; });
    return '<div class="done" id="mutual"><span class="pair">' + h.meAvatar(S, 'avatar--lg') + avatar(p, S, 'avatar--lg') + '</span><h2 class="sheet__title">' + esc(X.mutualTitle) + '</h2><p class="sheet__line">' + esc(both.length ? fmt(X.mutualLine, { name: p.name, artists: L.listWords(both) }) : fmt(X.mutualLineNone, { name: p.name })) + '</p></div>' +
      '<div class="sheet__actions">' + btn({ label: X.chatCta, act: 'open-chat', id: 'chat_' + p.id, variant: 'primary', block: true, elId: 'mutual-chat' }) + btn({ label: X.keepCta, act: 'close-sheet', variant: 'quiet', block: true }) + '</div>';
  };
  sheets.show = function (S) {
    var X = D.discover;
    return '<h2 class="sheet__title">' + esc(X.showTitle) + '</h2><div class="options" id="show-options" role="radiogroup">' +
      [['women', X.optWomen], ['men', X.optMen], ['both', X.optBoth]].map(function (o) { return option('set-show', null, o[0], o[1], S.show === o[0]); }).join('') + '</div>';
  };
  pages.crew = function (S) {
    var c = L.crewById(S.page.crewId), m = L.crewMatch(S, c), st = crewState(S, c.id), X = D.discover;
    return '<div class="view view--crew" id="view" data-crew="' + c.id + '">' + hdr(S, { title: c.name, sub: fmt(X.crewMeta, { n: c.members.length, home: c.home }), back: true }) +
      '<section class="crewhero" id="crewhero">' + img(c.photo, S, 'crewhero__img', '') + '<span class="crewhero__scrim"></span>' +
      '<div class="crewhero__text"><span class="crewhero__pct t-display" id="crew-pct">' + m.pct + '%</span><span class="crewhero__label">' + esc(X.matchLabel) + '</span></div></section>' +
      section(X.whyTitle, list(m.reasons.map(function (r) { return row({ icon: r.icon, title: r.text }); }).join(''), 'crew-reasons')) +
      section(X.membersTitle, '<div class="members" id="members">' + c.members.map(function (mm) {
        return '<button type="button" class="member" data-act="open-member" data-id="' + c.id + '" data-value="' + mm.id + '">' + img(mm.photo, S, 'member__img', '') + '<span class="member__name">' + esc(mm.name + ', ' + mm.age) + '</span></button>';
      }).join('') + (c.hidden ? '<span class="member member--hidden">' + hiddenMore(c) + '</span>' : '') + '</div>' + (c.hidden ? fineprint(X.hiddenNote, 'crew-hidden-note') : '')) +
      '<div class="page__actions" id="crew-actions">' +
      (st === 'matched' ? btn({ label: X.groupCta, act: 'open-chat', id: 'chat_' + c.id, variant: 'primary', block: true, elId: 'crew-chat' })
        : st === 'sent' ? note(X.sentLine, 'crew-sent', null, 'clock')
        : btn({ label: X.matchCta, act: 'crew-match', id: c.id, variant: 'primary', block: true, elId: 'crew-match' }) + btn({ label: X.skipCta, act: 'crew-skip', id: c.id, variant: 'quiet', block: true })) + '</div></div>';
  };
  sheets.member = function (S) {
    var c = L.crewById(S.sheet.crewId), m = L.byId(c.members, S.sheet.memberId);
    return '<div class="memberphoto">' + img(m.photo, S, 'memberphoto__img', '') + '</div><p class="sheet__kicker">' + esc(c.name) + '</p><h2 class="sheet__title">' + esc(m.name + ', ' + m.age) + '</h2><p class="sheet__line">' + esc(m.prompt) + '</p>' + tags((m.hobbies || []).slice(0, 2)) +
      '<div class="sheet__actions">' + btn({ label: D.discover.crewCta, act: 'open-crew', id: c.id, variant: 'primary', block: true, elId: 'member-crew' }) + '</div>';
  };
  sheets.matched = function (S) {
    var c = L.crewById(S.sheet.crewId), X = D.discover, mine = L.visibleCrew(S), friends = mine.filter(function (m) { return m.id !== 'me'; }), out = L.hiddenFriends(S).map(function (m) { return m.name; });      /* V9 · your own crew's consent: only visible friends are counted and added */
    return '<div class="done" id="matched"><span class="pair"><span class="avatars">' + h.meAvatar(S) + avatar(friends[0], S) + '</span>' + avatars(c.members, S, 2) + '</span><h2 class="sheet__title">' + esc(X.matchedTitle) + '</h2><p class="sheet__line">' + esc(fmt(X.matchedLine, { n: mine.length + c.members.length, crew: c.name })) + '</p></div>' +
      '<div class="sheet__actions">' + btn({ label: X.chatCta, act: 'open-chat', id: 'chat_' + c.id, variant: 'primary', block: true, elId: 'matched-chat' }) + btn({ label: X.browseCta, act: 'close-sheet', variant: 'quiet', block: true }) + '</div>' + fineprint(X.matchedNote + (out.length ? ' ' + fmt(out.length === 1 ? X.matchedOut : X.matchedOutMany, { names: L.listWords(out) }) : ''), 'matched-note');
  };

  /* =====================================================================================================
     ME  (pass, Upgrade Pass, wallet and Top Up, My Tickets, preferences)
     ===================================================================================================== */
  function switchRow(S, id, label) {
    var v = !!S.prefs[id];
    return '<button type="button" class="row row--switch" role="switch" aria-checked="' + v + '" data-act="pref" data-value="' + id + '"><span class="row__body"><span class="row__title">' + esc(label) + '</span></span><span class="switch' + on(v) + '" aria-hidden="true"><i></i></span></button>';
  }
  function hobbiesValue(S) {
    var names = S.hobbies.map(L.hobbyLabel);
    return names.length ? names.slice(0, 2).join(', ') + (names.length > 2 ? ' +' + (names.length - 2) : '') : D.meCopy.none;
  }
  /* V10 · your own group as Me shows it (L.myCrew: the groups module's S.group when there is one, else the seeded group). */
  function myGroup(S) {
    var mc = L.myCrew(S), friends = mc.members.length - 1, C = D.meCopy;
    return { name: mc.name, friends: friends, line: friends > 0 ? fmt(friends === 1 ? C.groupOne : C.groupSize, { n: friends }) : C.groupSolo };
  }
  pages.me = function (S) {
    var C = D.meCopy, m = L.me(S), t = L.tierById(S.tier), F = L.fest(S.festival), minor = L.isMinor(S), visible = L.discoverState(S) === 'open';
    var orders = (S.orders || []).map(function (o) {
      var it = L.cartItem(o).item;
      return row({ act: 'open-qr', icon: o.kind === 'camping' ? 'tent' : 'ticket', title: it.name + (o.qty > 1 ? ' × ' + o.qty : ''), sub: o.pending ? C.pendingRow : C.bought, chevron: true });
    }).join('');
    return '<div class="view view--me" id="view">' + hdr(S, { title: C.title, back: true }) +
      '<article class="wristband card" id="wristband" data-tier="' + t.id + '"><div class="wristband__top">' + h.meAvatar(S, 'avatar--lg') +
      '<div class="wristband__who"><h2 class="wristband__name" id="me-name">' + esc(m.name + ', ' + m.age) + '</h2><p class="wristband__tier" id="me-tier">' + esc(t.name) + '</p></div>' +
      '<button type="button" class="wristband__qr" id="qr-btn" data-act="open-qr" aria-label="' + esc(C.qrLabel) + '">' + icon('qr') + '<span>' + esc(C.qrText) + '</span></button></div>' +
      '<p class="wristband__meta"><span class="wristband__code" id="me-code">' + esc(minor ? F.bandCodeMinor : F.bandCode) + '</span><span class="wristband__age" id="me-age">' + icon('verified') + esc(minor ? C.minor : C.adult) + '</span></p>' +
      (L.upgradeOptions(S.tier).length ? btn({ label: C.upgradeCta, act: 'open-upgrade', block: true, elId: 'upgrade-btn' }) : '') + '</article>' +
      '<article class="wallet card" id="wallet"><div class="wallet__text"><p class="wallet__label">' + esc(C.balance) + '</p><p class="wallet__amount"><span id="balance">' + S.balance + '</span> lei</p></div>' +
      btn({ label: C.topupCta, act: 'open-topup', variant: 'primary', elId: 'topup-btn' }) + '</article>' +
      (S.pending ? note(fmt(C.pending, { what: S.pending.label }), 'pending', 'note--pending', 'clock') : '') +
      /* V8 · the perks claimed on the Battle Pass rail, newest first (absent while there are none) */
      ((S.perks || []).length ? section(C.perksTitle, list(S.perks.slice().reverse().map(function (n) {
        var x = L.passLevel(n); if (!x) return '';
        var r = L.rewardOf(x, S);
        /* wave 2 · a perk is a button: the locker and the fast-lane entry lead to their place on the map, every other perk to the QR you show at the stand */
        var go = x.go && L.markerById(x.go) ? x.go : null;
        return '<button type="button" class="row perk" data-tier="' + x.level + '" data-act="' + (go ? 'map-focus' : 'open-qr') + '"' + (go ? ' data-value="' + esc(go) + '"' : '') + '><span class="row__icon">' + icon(r.icon) + '</span><span class="row__body"><span class="row__title">' + esc(r.title) + '</span><span class="row__sub">' + esc(r.line) + '</span></span>' +
          '<span class="row__chev">' + icon('chevron-right') + '</span></button>';
      }).join(''), 'perks-list'), 'perks', fmt(C.perksCount, { n: S.perks.length })) : '') +
      /* V10 · My group: its name and size; the row opens the group builder. Only when the groups module is in the build (amendment A7). */
      (window.V10_GROUPS ? section(C.groupTitle, list(row({ act: 'open-group', elId: 'me-group', icon: 'users', title: myGroup(S).name, sub: myGroup(S).line, chevron: true }), 'me-group-list'), 'me-group-section') : '') +
      section(C.ticketsTitle, list(row({ act: 'open-qr', icon: 'ticket', title: t.name, sub: h.passDates() + ' · ' + C.onBand, chevron: true }) + orders +
        row({ act: 'open-tickets', icon: 'plus', title: C.buyCta, chevron: true }), 'my-tickets')) +
      section(C.prefsTitle, list(
        /* V9 · the one visibility switch, first in the list: off = nobody can see or swipe you (the consent is cleared and Discover locks again);
           turning it on never opts in by itself, it leads to the gate. Under 18: no such row. "Show me" is a Discover setting, so it shows only while Discover is on. */
        (minor ? '' : '<button type="button" class="row row--switch row--visible" id="pref-discover" role="switch" aria-checked="' + visible + '" data-act="discover-visible" data-value="' + (visible ? 'off' : 'on') + '">' +
          '<span class="row__icon">' + icon(visible ? 'compass' : 'eye_off') + '</span><span class="row__body"><span class="row__title">' + esc(C.discoverVisible) + '</span><span class="row__sub" id="pref-discover-sub">' + esc(visible ? C.discoverOn : C.discoverOff) + '</span></span>' +
          '<span class="switch' + on(visible) + '" aria-hidden="true"><i></i></span></button>') +
        (visible ? row({ act: 'open-show', title: C.show, end: '<span class="row__value" id="show-value">' + esc(L.showLabel(S.show)) + '</span>', chevron: true }) : '') +
        row({ act: 'open-interests', title: C.interests, end: '<span class="row__value" id="hobbies-value">' + esc(hobbiesValue(S)) + '</span>', chevron: true }) +
        switchRow(S, 'reminders', C.reminders) +
        /* V7 · the app's own motion control (the stage bar's toggle is the demo frame's; both drive S.motion) */
        '<button type="button" class="row row--switch" id="pref-motion" role="switch" aria-checked="' + (S.motion !== 'reduced') + '" data-act="set-motion" data-value="' + (S.motion !== 'reduced' ? 'reduced' : 'full') + '"><span class="row__body"><span class="row__title">' + esc(C.motion) + '</span></span><span class="switch' + on(S.motion !== 'reduced') + '" aria-hidden="true"><i></i></span></button>', 'prefs')) +
      /* A-05 · the way to the image credits (the page is the lineup module's: pages.credits, action open-credits) */
      (window.V10_LINEUP ? '<div class="list list--solo" id="me-credits-list">' + row({ act: 'open-credits', elId: 'me-credits', icon: 'image', title: C.creditsTitle || 'Image credits', sub: C.creditsSub || 'Logos, banners and artist pictures', chevron: true }) + '</div>' : '') +
      btn({ label: C.signOut, act: 'sign-out', variant: 'quiet', block: true, elId: 'signout-btn' }) + '</div>';
  };
  sheets.upgrade = function (S) {
    var U = D.upgrade, opts = L.upgradeOptions(S.tier), minor = L.isMinor(S), pick = S.sheet.pick || (opts[0] && opts[0].id), t = pick ? L.tierById(pick) : null;
    if (!opts.length) return '<h2 class="sheet__title">' + esc(U.title) + '</h2><p class="sheet__line">' + esc(U.top) + '</p><div class="sheet__actions">' + btn({ label: U.done, act: 'close-sheet', variant: 'primary', block: true }) + '</div>';
    return '<h2 class="sheet__title">' + esc(U.title) + '</h2><p class="sheet__line">' + esc(fmt(U.line, { tier: L.tierById(S.tier).name })) + '</p>' +
      '<div class="options" id="upgrade-options" role="radiogroup">' + opts.map(function (o) { return option('upgrade-pick', null, o.id, o.name, o.id === pick, h.tierLine(o, S, 'short'), '+' + L.eur(L.upgradePrice(S.tier, o.id))); }).join('') + '</div>' +
      '<div class="sheet__actions">' + btn({ label: minor ? U.askCta : fmt(U.cta, { tier: t.name, price: L.eur(L.upgradePrice(S.tier, t.id)) }), act: 'upgrade', value: t.id, variant: 'primary', block: true, elId: 'upgrade-go' }) + '</div>' + fineprint(minor ? U.minorNote : U.note);
  };
  sheets.topup = function (S) {
    var T = D.topup, amount = S.sheet.amount || T.preset, minor = L.isMinor(S);
    return '<h2 class="sheet__title">' + esc(T.title) + '</h2><p class="sheet__line">' + esc(fmt(T.line, { n: S.balance })) + '</p>' +
      '<div class="amounts" id="amounts" role="radiogroup">' + T.amounts.map(function (a) {
        return '<button type="button" class="amount' + on(a === amount) + '" role="radio" aria-checked="' + (a === amount) + '" data-act="topup-pick" data-value="' + a + '"><span class="amount__n">' + a + '</span><span class="amount__u">lei</span></button>';
      }).join('') + '</div>' +
      '<div class="sheet__actions">' + btn({ label: fmt(minor ? T.askCta : T.cta, { n: amount, total: L.topupTotal(amount) }), act: 'topup', value: amount, variant: 'primary', block: true, elId: 'topup-go' }) + '</div>' + fineprint(minor ? T.minorNote : T.note);
  };
  /* A drawn stand-in for the ticket QR: fixed finder squares plus a pattern derived from the code. It is a picture, not a scannable code. */
  function qrSvg(code, label) {
    var n = 25, seed = 7, i, cells = '';
    for (i = 0; i < code.length; i++) seed = (seed * 31 + code.charCodeAt(i)) % 2147483647;
    function rnd() { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }
    function finder(x, y) { return (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7); }
    function finderOn(x, y) { var fx = x < 7 ? x : x - (n - 7), fy = y < 7 ? y : y - (n - 7); return fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4); }
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var onCell = finder(x, y) ? finderOn(x, y) : rnd() > 0.52;
      if (onCell) cells += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02"/>';
    }
    return '<svg class="qr__svg" viewBox="-1 -1 ' + (n + 2) + ' ' + (n + 2) + '" role="img" aria-label="' + esc(label || 'Ticket code picture') + '" shape-rendering="crispEdges">' + cells + '</svg>';
  }
  sheets.qr = function (S) {
    var m = L.me(S), F = L.fest(S.festival), code = L.isMinor(S) ? F.bandCodeMinor : F.bandCode, C = D.meCopy;
    /* wave 2 · the friend code (Under 18 Discover): its own title, line and picture, drawn from another string than the ticket's. It is not a ticket. */
    if (S.sheet.kind === 'friend') {
      return '<div class="qr" id="qr">' + qrSvg(C.friendPrefix + code, C.friendTitle) + '</div><h2 class="sheet__title">' + esc(C.friendTitle) + '</h2><p class="sheet__line">' + esc(C.friendLine) + '</p>' +
        '<div class="sheet__actions">' + btn({ label: C.done, act: 'close-sheet', variant: 'primary', block: true }) + '</div>';
    }
    return '<div class="qr" id="qr">' + qrSvg(code) + '</div><h2 class="sheet__title">' + esc(m.name + ' · ' + L.tierById(S.tier).name) + '</h2><p class="sheet__line">' + esc(code + ' · ' + h.passDates()) + '</p>' +
      '<div class="sheet__actions">' + btn({ label: D.meCopy.done, act: 'close-sheet', variant: 'primary', block: true }) + '</div>';
  };
  /* The Under 18 "waiting for your guardian" confirmation (after Ask guardian on an upgrade or a top-up). */
  sheets.asked = function (S) {
    return '<div class="done" id="asked"><span class="done__ok">' + icon('shield') + '</span><h2 class="sheet__title">' + esc(D.guardian.title) + '</h2><p class="sheet__line">' + esc(fmt(D.guardian.line, { what: S.sheet.label })) + '</p></div>' +
      '<div class="sheet__actions">' + btn({ label: D.meCopy.done, act: 'close-sheet', variant: 'primary', block: true, elId: 'asked-close' }) + '</div>';
  };

  /* =====================================================================================================
     ENTRY POINTS
     ===================================================================================================== */
  function screenKey(S) {
    if (S.page) return 'page-' + S.page.id + (S.page.id === 'game' ? '-' + S.page.game : '');
    if (S.mode === 'guest') return 'guest-' + S.tab;
    if (S.tab === 'lineup') return 'lineup-' + (S.lineup.view === 'calendar' ? 'calendar' : 'schedule');
    if (S.tab === 'activities') return 'activities-' + S.activities.pane;
    if (S.tab === 'discover') { var ds = L.discoverState(S); return 'discover-' + (ds === 'minor' ? 'locked' : ds === 'gate' ? 'gate' : S.discover.pane === 'crews' ? 'crews' : 'people'); }
    return S.tab;
  }
  function screen(S) {
    if (S.page && pages[S.page.id]) return pages[S.page.id](S);
    var fn = screens[S.tab] || screens[S.mode === 'guest' ? 'home' : 'lineup'];
    return fn(S);
  }
  function sheet(S) {
    if (!S.sheet || !sheets[S.sheet.id]) return '';
    return '<div class="scrim" id="scrim" data-act="close-sheet"></div><section class="sheet sheet--' + S.sheet.id + '" id="sheet" role="dialog" aria-modal="true" data-sheet="' + S.sheet.id + '"' + attr('data-step', S.sheet.step) + (S.sheet.id === 'qr' && S.sheet.kind === 'friend' ? ' data-kind="friend"' : '') + '>' +
      '<span class="sheet__grip" aria-hidden="true"></span>' + sheets[S.sheet.id](S) + '</section>';
  }
  function toast(S) {
    if (!S.toast) return '';
    return '<div class="toast' + (S.toast.action ? ' toast--action' : '') + '" id="toast" role="status">' + (S.toast.icon ? icon(S.toast.icon) : '') + '<span class="toast__text">' + esc(S.toast.text) + '</span>' +
      (S.toast.undo ? '<button type="button" class="toast__act" data-act="undo">' + esc(D.undoLabel) + '</button>'
        : S.toast.action ? '<button type="button" class="toast__act" data-act="' + esc(S.toast.action.act) + '"' + attr('data-value', S.toast.action.value) + '>' + esc(S.toast.action.label) + '</button>' : '') + '</div>';
  }
  /* The phone alone (bezel, status bar, screen, dock, sheet and toast layers). */
  function phone(S) {
    return '<div class="phone" id="phone"><div class="phone__screen" id="phone-screen"' + (S.page ? ' data-has-page="1"' : '') + (S.sheet ? ' data-has-sheet="1"' : '') + '>' +
      '<span class="phone__haze" aria-hidden="true"></span>' +
      '<div class="statusbar" id="statusbar">' + V.statusbar(S) + '</div>' +
      '<main class="screen" id="screen" data-screen="' + screenKey(S) + '">' + screen(S) + '</main>' +
      '<nav class="dock" id="dock" data-mode="' + S.mode + '" aria-label="Main">' + V.dock(S) + '</nav>' +
      '<div class="sheet-layer" id="sheet-layer">' + sheet(S) + '</div>' +
      '<div class="toast-layer" id="toast-layer" aria-live="polite">' + toast(S) + '</div>' +
      '<span class="phone__island" aria-hidden="true"></span><span class="phone__homebar" aria-hidden="true"></span>' +
      '</div></div>';
  }
  /* The whole document below #banda-root. The engine paints this once, then repaints the regions (#stagebar, #screen, #dock, #sheet-layer, #toast-layer). */
  function app(S) {
    return '<div class="banda-app" id="banda-app" data-theme="' + S.theme + '" data-festival="' + S.festival + '" data-mode="' + S.mode + '" data-age="' + S.age + '" data-gender="' + S.gender + '" data-motion="' + (S.motion === 'reduced' ? 'reduced' : 'full') + '">' +
      '<div class="stage" id="stage">' +
      '<header class="stagebar" id="stagebar" aria-label="Demo controls">' + V.stagebar(S) + '</header>' +
      '<div class="phone-wrap" id="phone-wrap">' + phone(S) + '</div>' +
      '<p class="stage__note" id="stage-note">' + esc(L.fest(S.festival).stageNote) + '</p>' +
      '</div></div>';
  }

  V.app = app; V.phone = phone; V.screen = screen; V.screenKey = screenKey; V.sheet = sheet; V.toast = toast;
  V.parts.thread = thread; V.parts.message = message; V.parts.tasksPane = tasksPane; V.parts.storyPane = storyPane; V.parts.gamesPane = gamesPane; V.parts.infoPane = infoPane;
  V.parts.storyMissing = storyMissing; V.parts.arcadeMissing = arcadeMissing; V.parts.gameTile = gameTile; V.parts.gameIcon = gameIcon; V.parts.gateScreen = gateScreen;      /* V9 */
  V.parts.myGroup = myGroup;      /* V10 */
  V.parts.tierTile = tierTile; V.parts.passLine = passLine; V.parts.peoplePane = peoplePane; V.parts.crewsPane = crewsPane; V.parts.qrSvg = qrSvg; V.parts.chatOther = chatOther;
})();
