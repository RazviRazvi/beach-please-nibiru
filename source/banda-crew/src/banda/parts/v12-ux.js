/* assets/v12_ux.js — BANDA V12 · Structural UX upgrades hooked non-destructively via V6_VIEWS + V10_EXT.
   1. Activities sub-tabs: "Battle Pass · Story · Games · Deals" (replaces Info with Deals -> window.V12_DEALS.view(S)).
   2. Profile (Me) page: inserts "Festival Info & Guide" (all real D.pages guides) directly above the Preferences section.
   3. Discover page: swaps Groups & People so Groups ("crews") is LEFT (first) and the default active tab (on boot & after gate unlock).
   4. Night Story Share sheet: adds a prominent 2-option Instagram Post Mode chooser:
      - Post directly in Instagram App (Recommended · Full Organic Reach — navigator.share / instagram://story-camera + fallback toast)
      - Auto-post via Instagram API (1-Tap API · Limited Reach — instant simulated API post + toast)
   5. Top-of-page Admin Panel launcher button: prominent neon button in desktop .stagebar (#open-admin-btn) and sleek top bar in
      narrow/mobile .banda-device mode (#mobile-adminbar / #open-admin-btn-mobile) with smart URL resolution (?admin= override,
      local/LAN :5190 -> :5180, file: -> localhost:5180, single-host fallback -> /admin/) and live bp/nb festival route sync.
   Exposes window.V12_UX and registers V10_EXT id "v12-ux". */
(function () {
  'use strict';
  var W = window, doc = document, D = W.V6_DATA, L = W.V6_LOGIC, V = W.V6_VIEWS;
  if (!D || !L || !V || !V.h) return;
  var h = V.h, esc = h.esc, icon = h.icon, seg = h.seg, row = h.row, section = h.section, list = h.list, hdr = h.hdr, fineprint = h.fineprint, on = h.on;

  /* =====================================================================================================
     1. ACTIVITIES TAB BAR · Battle Pass | Story | Games | Deals  (replaces Info with Deals)
     ===================================================================================================== */
  var ACT_PANES = [
    { id: 'tasks', label: 'Battle Pass' },
    { id: 'story', label: 'Story' },
    { id: 'games', label: 'Games' },
    { id: 'deals', label: 'Deals' }
  ];
  if (D.activities) D.activities.panes = ACT_PANES.slice();

  V.screens.activities = function (S) {
    if (D.activities) D.activities.panes = ACT_PANES.slice();
    var P = V.parts;
    var raw = S.activities && S.activities.pane ? S.activities.pane : 'tasks';
    var pane = raw === 'info' ? 'deals' : raw;
    var body = pane === 'story' ? P.storyPane(S)
      : pane === 'games' ? P.gamesPane(S)
      : pane === 'deals' ? (W.V12_DEALS && typeof W.V12_DEALS.view === 'function' ? W.V12_DEALS.view(S) : (P.dealsPane ? P.dealsPane(S) : P.infoPane(S)))
      : P.tasksPane(S);
    return '<div class="view view--activities" id="view" data-pane="' + esc(pane) + '">' +
      hdr(S, { title: D.activities.title, me: true }) +
      seg('act-seg', 'act-pane', ACT_PANES, pane, 'seg--4') +
      '<div class="pane" id="pane">' + body + '</div></div>';
  };

  /* =====================================================================================================
     2. PROFILE (ME) PAGE · Festival Info & Guide inserted directly ABOVE Preferences
     ===================================================================================================== */
  function infoRowHtml(p) {
    var plan = (D.guest && D.guest.plan) || [];
    var home = plan.filter(function (r) { return r.act === 'open-page' && r.value === p.id; })[0];
    return row({
      act: 'open-page',
      value: p.id,
      icon: home ? home.icon : p.icon,
      title: home ? home.title : p.title,
      sub: home ? home.sub : p.line,
      chevron: true
    });
  }

  function meInfoSection(S) {
    var pages = D.pages || [];
    if (!pages.length) return '';
    var groups = D.pageGroups || [], used = {}, chunks = [];
    groups.forEach(function (g) {
      var rows = pages.filter(function (p) { return p.group === g.id; });
      if (!rows.length) return;
      rows.forEach(function (p) { used[p.id] = true; });
      chunks.push('<div class="me-info-group">' + esc(g.label) + '</div>' + rows.map(infoRowHtml).join(''));
    });
    var rest = pages.filter(function (p) { return !used[p.id]; });
    if (rest.length) chunks.push(rest.map(infoRowHtml).join(''));
    var aside = (S.festival === 'nb' ? 'NIBIRU · ' : '') + pages.length + (pages.length === 1 ? ' guide' : ' guides');
    return section('Festival Info & Guide', list(chunks.join(''), 'me-info-list'), 'me-info-section', aside);
  }

  function walletBoothCard(S) {
    var nb = S.festival === 'nb';
    var label = nb ? 'Season Pass reward balance' : 'Battle Pass reward balance';
    var note = nb
      ? 'Earned from Season Pass rewards. Physical NIBIRU cards are not synced with your phone — visit a Card Point at NIBIRU Arena to exchange or load credit.'
      : 'Earned from Battle Pass rewards. Wristbands are not synced with your phone — visit any Top-Up Booth on site to exchange or load credit onto your band.';
    var boothTarget = 'topup_1';
    return '<article class="wallet wallet--booth card" id="wallet">' +
      '<div class="wallet__top">' +
        '<div class="wallet__text">' +
          '<p class="wallet__label">' + esc(label) + '</p>' +
          '<p class="wallet__amount"><span id="balance">' + S.balance + '</span> lei</p>' +
        '</div>' +
        '<button type="button" class="btn btn--secondary wallet__boothbtn" id="topup-booth-btn" data-act="map-focus" data-value="' + boothTarget + '">' +
          icon('pin') + '<span>' + (nb ? 'Card points' : 'Find booth') + '</span>' +
        '</button>' +
      '</div>' +
      '<p class="wallet__boothnote">' + esc(note) + '</p>' +
    '</article>';
  }

  /* Defensive fallback: if anything ever tries to render the old topup sheet, show on-site booth info only */
  if (V.sheets) {
    V.sheets.topup = function (S) {
      var nb = S.festival === 'nb';
      return '<h2 class="sheet__title">' + esc(nb ? 'On-site Card Points' : 'On-site Top-Up Booths') + '</h2>' +
        '<p class="sheet__line">' + esc(nb
          ? 'Your Season Pass reward balance (' + S.balance + ' lei) is kept in the app. Visit a Card Point at NIBIRU Arena to exchange it or top up your physical card.'
          : 'Your Battle Pass reward balance (' + S.balance + ' lei) is kept in the app. Physical wristbands are not synced with your phone — visit a Top-Up Booth on site to exchange credit or top up your wristband.') + '</p>' +
        '<div class="sheet__actions">' +
          '<button type="button" class="btn btn--primary btn--block" data-act="map-focus" data-value="topup_1">' + icon('pin') + '<span>Show Top-Up Booth on map</span></button>' +
          '<button type="button" class="btn btn--quiet btn--block" data-act="close-sheet">Close</button>' +
        '</div>';
    };
  }

  var baseMe = V.pages.me;
  if (typeof baseMe === 'function') {
    V.pages.me = function (S) {
      var html = baseMe(S);
      /* Replace in-app Top Up button card with Battle Pass reward balance + on-site booth finder */
      html = html.replace(/<article class="wallet card" id="wallet">[\s\S]*?<\/article>/, walletBoothCard(S));
      var infoHtml = meInfoSection(S);
      if (!infoHtml) return html;
      var prefsListAt = html.indexOf('id="prefs"');
      var at = prefsListAt > 0 ? html.lastIndexOf('<section class="section"', prefsListAt) : -1;
      if (at < 0) {
        var prefsTitle = (D.meCopy && D.meCopy.prefsTitle) || 'Preferences';
        at = html.indexOf('<section class="section"><div class="section__head"><h2 class="section__title">' + esc(prefsTitle) + '</h2>');
      }
      return at >= 0 ? html.slice(0, at) + infoHtml + html.slice(at) : html + infoHtml;
    };
  }

  /* =====================================================================================================
     3. DISCOVER PAGE · Swap Groups & People so Groups is LEFT (first) and Default
     ===================================================================================================== */
  var DISC_PANES = [
    { id: 'crews', label: 'Groups' },
    { id: 'people', label: 'People' }
  ];
  if (D.discover) D.discover.panes = DISC_PANES.slice();

  var baseDiscover = V.screens.discover;
  if (typeof baseDiscover === 'function') {
    V.screens.discover = function (S) {
      if (D.discover) D.discover.panes = DISC_PANES.slice();
      if (S.discover && !S.discover.pane) S.discover.pane = 'crews';
      return baseDiscover(S);
    };
  }

  /* =====================================================================================================
     4. NIGHT STORY SHARE · Instagram Direct-App vs Auto-post API Chooser
     ===================================================================================================== */
  function shareSheet(S) {
    var T = D.story || {}, sh = S.sheet || {};
    var busy = sh.busy, mode = sh.igMode === 'api' ? 'api' : 'direct';
    var isDirect = mode === 'direct', isApi = mode === 'api';
    var apiBusy = busy === 'instagram-api', anyBusy = !!busy;
    var others = (T.targets || []).filter(function (t) { return t.id !== 'instagram'; });

    var chooser = '<div class="ig-chooser" id="ig-chooser" data-mode="' + mode + '">' +
      '<div class="ig-chooser__head">' + icon('instagram') + '<span>Instagram Story · Choose how to post</span></div>' +
      '<div class="ig-modes" role="radiogroup" aria-label="Instagram posting mode">' +
        '<button type="button" class="ig-mode' + on(isDirect) + '" id="ig-mode-direct" role="radio" aria-checked="' + isDirect + '" data-act="ig-mode" data-value="direct"' + (anyBusy ? ' disabled' : '') + '>' +
          '<span class="ig-mode__radio" aria-hidden="true">' + (isDirect ? icon('check') : '') + '</span>' +
          '<span class="ig-mode__body">' +
            '<span class="ig-mode__title">Post directly in Instagram App</span>' +
            '<span class="ig-mode__badge ig-mode__badge--rec">Recommended · Full Organic Reach</span>' +
            '<span class="ig-mode__desc">Redirects straight to Instagram app so your story isn’t throttled by API limits</span>' +
          '</span>' +
        '</button>' +
        '<button type="button" class="ig-mode' + on(isApi) + '" id="ig-mode-api" role="radio" aria-checked="' + isApi + '" data-act="ig-mode" data-value="api"' + (anyBusy ? ' disabled' : '') + '>' +
          '<span class="ig-mode__radio" aria-hidden="true">' + (isApi ? icon('check') : '') + '</span>' +
          '<span class="ig-mode__body">' +
            '<span class="ig-mode__title">Auto-post via Instagram API</span>' +
            '<span class="ig-mode__badge ig-mode__badge--api">1-Tap API · Limited Reach</span>' +
            '<span class="ig-mode__desc">Posts automatically in the background (Instagram API may reduce organic reach)</span>' +
          '</span>' +
        '</button>' +
      '</div>' +
      '<button type="button" class="btn btn--primary btn--block' + (anyBusy ? ' is-disabled' : '') + '" id="ig-share-go" data-act="ig-share" data-value="' + mode + '"' + (anyBusy ? ' disabled' : '') + '>' +
        icon('instagram') +
        '<span>' + esc(apiBusy ? 'Auto-posting via Instagram API…' : isDirect ? 'Post directly in Instagram App' : 'Auto-post via Instagram API') + '</span>' +
      '</button>' +
    '</div>';

    var more = others.length
      ? '<p class="ig-chooser__divider">More ways to share</p>' +
        list(others.map(function (t) {
          return row({
            act: anyBusy ? null : 'share',
            value: t.id,
            icon: t.icon,
            title: t.label,
            sub: busy === t.id ? T.sharing : t.line,
            chevron: !anyBusy,
            cls: busy === t.id ? 'is-busy' : ''
          });
        }).join(''), 'share-targets')
      : '';

    return '<h2 class="sheet__title">' + esc(T.shareTitle || 'Share your story') + '</h2>' +
      chooser + more +
      fineprint(T.privateNote || 'Private until you share it.');
  }
  V.sheets.share = shareSheet;

  function openInstagramDeepLink(ctx) {
    var ua = (W.navigator && W.navigator.userAgent) || '';
    if (/iPhone|iPad|iPod|Android/i.test(ua)) {
      try {
        var a = doc.createElement('a');
        a.href = 'instagram://story-camera';
        a.style.display = 'none';
        doc.body.appendChild(a);
        a.click();
        setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 300);
      } catch (e) { /* safe fallback below */ }
    }
    ctx.toast('Opening Instagram App (instagram://story-camera) · Full organic reach!', false, 'instagram');
    ctx.render();
  }

  function runInstagramShare(mode, ctx) {
    var S = ctx.S, sh = S.sheet;
    if (!sh || sh.id !== 'share' || sh.busy) return;
    if (mode === 'api') {
      sh.igMode = 'api';
      sh.busy = 'instagram-api';
      var ms = (D.story && D.story.shareMs) || 900;
      ctx.arm('v12-ig-api', ms, function () {
        if (ctx.S.sheet && ctx.S.sheet.id === 'share') ctx.closeSheet();
        ctx.toast('Auto-posted to Instagram Stories via API (reach may be limited)', false, 'instagram');
      });
      return;
    }
    /* Direct-to-Instagram App mode: navigator.share when supported, else instagram://story-camera + clean fallback */
    var facts = typeof L.storyFacts === 'function' ? L.storyFacts(S) : null;
    var festName = facts && facts.festival ? facts.festival : (S.festival === 'nb' ? 'NIBIRU' : 'Beach, Please!');
    var shareTitle = festName + ' · Night Story';
    var shareText = facts && facts.artist
      ? 'My ' + festName + ' night story (' + facts.night + ' · ' + facts.artist + ')'
      : 'My ' + festName + ' night story';
    ctx.closeSheet();
    if (W.navigator && typeof W.navigator.share === 'function') {
      try {
        var p = W.navigator.share({ title: shareTitle, text: shareText });
        if (p && typeof p.then === 'function') {
          p.then(function () {
            ctx.toast('Shared directly via Instagram App · Full organic reach!', false, 'instagram');
            ctx.render();
          }, function (err) {
            if (err && err.name === 'AbortError') {
              ctx.toast('Instagram App share cancelled', false, 'instagram');
              ctx.render();
            } else {
              openInstagramDeepLink(ctx);
            }
          });
          return;
        }
      } catch (e) { /* fall through to deep link */ }
    }
    openInstagramDeepLink(ctx);
  }

  /* =====================================================================================================
     5. TOP-OF-PAGE ADMIN PANEL BUTTON (Desktop .stagebar + Mobile .banda-device .mobile-adminbar)
     ===================================================================================================== */
  function resolveAdminUrl(fest) {
    var f = fest === 'nb' ? 'nb' : 'bp';
    var route = '/#/' + f + '/vision';
    try {
      var params = typeof W.URLSearchParams === 'function' ? new W.URLSearchParams(W.location.search || '') : null;
      var raw = params ? (params.get('admin') || '').trim() : '';
      if (raw && (/^javascript:/i.test(raw) || /^data:/i.test(raw))) raw = '';
      if (raw) {
        if (!/^(https?:\/\/|\/)/i.test(raw)) {
          raw = (/^(localhost|127\.0\.0\.1|\[::1\]|(\d{1,3}\.){3}\d{1,3})(:\d+)?(\/|$)/i.test(raw) ? 'http://' : 'https://') + raw;
        }
        if (raw.indexOf('#') >= 0) {
          return raw.replace(/(#\/)(bp|nb)(\/|$)/, '$1' + f + '$3');
        }
        return raw.replace(/\/+$/, '') + route;
      }
    } catch (e) { /* fall back to automatic detection */ }
    var loc = W.location || {};
    var proto = loc.protocol || '';
    var host = loc.hostname || '';
    var port = String(loc.port || '');
    if (proto === 'file:') {
      return 'http://localhost:5180' + route;
    }
    var isLocalOrLan = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1' ||
      /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || /\.local$/i.test(host);
    if (isLocalOrLan && port === '5190') {
      return (proto === 'https:' ? 'https:' : 'http:') + '//' + host + ':5180' + route;
    }
    return '/admin' + route;
  }

  function adminButtonHtml(S, opts) {
    var fest = S && S.festival === 'nb' ? 'nb' : 'bp';
    var festName = fest === 'nb' ? 'NIBIRU' : 'Beach, Please!';
    var url = resolveAdminUrl(fest);
    var id = (opts && opts.id) || 'open-admin-btn';
    var cls = 'stagebar__admin' + (opts && opts.compact ? ' stagebar__admin--sm' : '');
    var label = (opts && opts.label) || 'Admin Panel';
    var tip = 'Open ' + festName + ' Admin Panel in a new tab';
    return '<a id="' + id + '" class="' + cls + '" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" data-festival="' + fest + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' +
      icon('shield', 'stagebar__admin-ic') +
      '<span class="stagebar__admin-label">' + esc(label) + '</span>' +
      '<span class="stagebar__admin-ext" aria-hidden="true">↗</span>' +
    '</a>';
  }

  function mobileAdminBarHtml(S) {
    var fest = S && S.festival === 'nb' ? 'nb' : 'bp';
    return '<div class="mobile-adminbar" id="mobile-adminbar" data-festival="' + fest + '" aria-label="Festival & Admin quick bar">' +
      '<div class="mobile-adminbar__fests" role="group" aria-label="Festival">' +
        '<button type="button" class="mobile-adminbar__fest' + on(fest === 'bp') + '" data-act="set-festival" data-value="bp" aria-pressed="' + (fest === 'bp') + '">Beach, Please!</button>' +
        '<button type="button" class="mobile-adminbar__fest' + on(fest === 'nb') + '" data-act="set-festival" data-value="nb" aria-pressed="' + (fest === 'nb') + '">NIBIRU</button>' +
      '</div>' +
      adminButtonHtml(S, { id: 'open-admin-btn-mobile', label: 'Admin', compact: true }) +
    '</div>';
  }

  function syncAdminLinks(S) {
    var fest = S && S.festival === 'nb' ? 'nb' : 'bp';
    var festName = fest === 'nb' ? 'NIBIRU' : 'Beach, Please!';
    var url = resolveAdminUrl(fest);
    var tip = 'Open ' + festName + ' Admin Panel in a new tab';
    var bar = doc.getElementById('mobile-adminbar');
    if (bar) {
      if (bar.getAttribute('data-festival') !== fest) bar.setAttribute('data-festival', fest);
      var btns = bar.querySelectorAll('.mobile-adminbar__fest');
      for (var i = 0; i < btns.length; i++) {
        var isOn = btns[i].getAttribute('data-value') === fest;
        btns[i].classList.toggle('is-on', isOn);
        btns[i].setAttribute('aria-pressed', String(isOn));
      }
    }
    ['open-admin-btn', 'open-admin-btn-mobile'].forEach(function (id) {
      var el = doc.getElementById(id);
      if (!el) return;
      if (el.getAttribute('href') !== url) el.setAttribute('href', url);
      if (el.getAttribute('data-festival') !== fest) el.setAttribute('data-festival', fest);
      if (el.getAttribute('title') !== tip) el.setAttribute('title', tip);
      if (el.getAttribute('aria-label') !== tip) el.setAttribute('aria-label', tip);
    });
  }

  var baseStagebar = V.stagebar;
  if (typeof baseStagebar === 'function') {
    V.stagebar = function (S) {
      return baseStagebar(S) + adminButtonHtml(S, { id: 'open-admin-btn', label: 'Admin Panel' });
    };
  }

  var baseApp = V.app;
  if (typeof baseApp === 'function') {
    V.app = function (S) {
      var html = baseApp(S);
      var at = html.indexOf('<div class="phone-wrap"');
      return at >= 0 ? html.slice(0, at) + mobileAdminBarHtml(S) + html.slice(at) : html;
    };
  }

  /* =====================================================================================================
     V10_EXT REGISTRATION
     ===================================================================================================== */
  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
    id: 'v12-ux',
    initState: function (S) {
      if (D.activities) D.activities.panes = ACT_PANES.slice();
      if (D.discover) D.discover.panes = DISC_PANES.slice();
      if (S.discover) S.discover.pane = 'crews';
    },
    afterPaint: function (ctx) {
      syncAdminLinks(ctx.S);
    },
    onSetting: function (ctx, name) {
      if (name === 'festival') syncAdminLinks(ctx.S);
    },
    actions: {
      'ig-mode': function (p, ctx) {
        var sh = ctx.S.sheet;
        if (!sh || sh.id !== 'share' || sh.busy) return;
        sh.igMode = p.value === 'api' ? 'api' : 'direct';
      },
      'ig-share': function (p, ctx) {
        var sh = ctx.S.sheet;
        if (!sh || sh.id !== 'share' || sh.busy) return;
        var mode = p.value === 'api' || p.value === 'direct' ? p.value : (sh.igMode || 'direct');
        runInstagramShare(mode, ctx);
      }
    },
    wrap: {
      'act-pane': function (p, ctx, base) {
        var v = p.value === 'info' ? 'deals' : p.value;
        if (v === 'tasks' || v === 'story' || v === 'games' || v === 'deals') {
          ctx.S.activities.pane = v;
          return;
        }
        return base(p);
      },
      'gate-accept': function (p, ctx, base) {
        var wasOpen = L.discoverState(ctx.S) === 'open';
        var r = base(p);
        if (!wasOpen && L.discoverState(ctx.S) === 'open' && ctx.S.discover) {
          ctx.S.discover.pane = 'crews';
        }
        return r;
      },
      'open-share': function (p, ctx, base) {
        var r = base(p);
        if (ctx.S.sheet && ctx.S.sheet.id === 'share' && !ctx.S.sheet.igMode) {
          ctx.S.sheet.igMode = 'direct';
        }
        return r;
      },
      'open-topup': function (p, ctx) {
        ctx.closeSheet();
        ctx.act('map-focus', { value: 'topup_1' });
        ctx.toast(ctx.S.festival === 'nb'
          ? 'Visit a Card Point on site to exchange or top up your physical card'
          : 'Visit a Top-Up Booth on site to exchange credit or top up your wristband', false, 'pin');
      },
      'topup': function (p, ctx) {
        ctx.closeSheet();
        ctx.act('map-focus', { value: 'topup_1' });
        ctx.toast('Wristbands are topped up at physical Top-Up Booths on site', false, 'pin');
      },
      'share': function (p, ctx, base) {
        if (p.value === 'instagram') {
          var sh = ctx.S.sheet;
          if (!sh || sh.id !== 'share' || sh.busy) return;
          return runInstagramShare(sh.igMode || 'direct', ctx);
        }
        return base(p);
      }
    },
    syncTimers: function (ctx) {
      var sh = ctx.S.sheet;
      if (!(sh && sh.id === 'share' && sh.busy === 'instagram-api')) {
        ctx.cancel('v12-ig-api');
      }
    }
  });

  W.V12_UX = {
    version: '12.1',
    activitiesPanes: ACT_PANES,
    discoverPanes: DISC_PANES,
    meInfoSection: meInfoSection,
    shareSheet: shareSheet,
    resolveAdminUrl: resolveAdminUrl
  };
})();
