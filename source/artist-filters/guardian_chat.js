/* assets/v11_guardian_chat.js — BANDA V11 · Chat Top-Left Profile + Red `!` Report Button + Guardian AI Chat Safety Monitoring Agent.
   1. Chat Header Top-Left: clickable profile (avatar + name -> Chat Profile Sheet) right beside a glowing crimson `!` circular report button
      (-> Report Chat / User Sheet -> live POST to http://<host>:5180/live/reports + optional block/mute).
   2. Guardian AI: subtle live shield strip under every open chat header (+ compact demo info popover on tap), real-time EN + RO two-level
      message safety engine running on every outgoing and simulated incoming message:
      - Level 1 (Warning): inline Guardian AI Flagged warning chip + amber strip; 2nd violation auto-escalates to Level 2.
      - Level 2 (Critical / Auto-Stop): crimson Blocked & Escalated badge, locked composer bar, futuristic Guardian AI Intervention Card
        (Call 112 + View Safety Status + live Control Room #CODE), and automatic live POST to http://<host>:5180/live/reports. */
(function () {
  'use strict';
  var W = window, D = W.V6_DATA, L = W.V6_LOGIC, V = W.V6_VIEWS;
  if (!D || !L || !V || !V.h || !V.pages || !V.pages.thread) return;

  var h = V.h, esc = h.esc, icon = h.icon, avatar = h.avatar, avatars = h.avatars, btn = h.btn, fmt = h.fmt, mw = h.minorWords;
  var BASE = 'http://' + (W.location.hostname || 'localhost') + ':5180/live/reports';
  var POLL = 2000;
  var ctxRef = null;

  /* =====================================================================================================
     INLINE CRISP SVG ICONS (zero emoji — matches V6_ICONS stroke/grid language)
     ===================================================================================================== */
  function bangSvg(cls) {
    return '<svg class="icon icon--bang' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 5.2v8.4"/><circle cx="12" cy="18.2" r="1.4" fill="currentColor" stroke="none"/></svg>';
  }
  function shieldAlertSvg(cls) {
    return '<svg class="icon icon--shield-alert' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8.2v4.6"/><circle cx="12" cy="16.1" r="1" fill="currentColor" stroke="none"/></svg>';
  }

  /* =====================================================================================================
     REPORT REASONS & CONTROL ROOM STATUS COPY
     ===================================================================================================== */
  var REPORT_REASONS = [
    { id: 'harassment', label: 'Harassment or bullying', sub: 'Insults, intimidation, or repeated unwanted messages', icon: 'shield' },
    { id: 'threats', label: 'Threats or violence', sub: 'Physical threats, weapons, or immediate danger', icon: 'flame' },
    { id: 'scam', label: 'Scam / asking for money', sub: 'Money requests, fake passes, or crypto/phishing links', icon: 'wallet' },
    { id: 'underage', label: 'Inappropriate or underage concern', sub: 'Sexual coercion or age-safety violation', icon: 'lock' },
    { id: 'drugs', label: 'Drugs / illegal activity', sub: 'Offering, selling, or asking for illegal substances', icon: 'ban' }
  ];

  var LIVE_STATUS_COPY = {
    sending: { title: 'Dispatching to Control Room…', line: 'Connecting to festival safety staff now.' },
    failed: { title: 'Control Room unreachable', line: 'Alert saved on your phone. If you feel unsafe, call 112 or find the nearest security guard.' },
    open: { title: 'High-priority alert sent to Control Room', line: 'Festival safety staff received this report. Status updates live here.' },
    seen: { title: 'Safety staff reviewing now', line: 'A Control Room operator has opened this alert.' },
    coming: { title: 'Safety team dispatched', line: 'Show this reference code to festival security if they contact you.' },
    resolved: { title: 'Alert reviewed & closed', line: 'The Control Room has marked this case resolved.' },
    safe: { title: 'Marked safe', line: 'We let the Control Room know you are okay.' }
  };

  function reasonById(id) {
    for (var i = 0; i < REPORT_REASONS.length; i++) if (REPORT_REASONS[i].id === id) return REPORT_REASONS[i];
    return null;
  }

  function isDoneStatus(st) { return st === 'resolved' || st === 'safe'; }

  /* =====================================================================================================
     GUARDIAN AI — REAL-TIME EN + RO MESSAGE CLASSIFIER
     ===================================================================================================== */
  function normalizeBase(raw) {
    var s = String(raw || '').toLowerCase();
    if (typeof s.normalize === 'function') s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s
      .replace(/[’‘`´]/g, "'")
      .replace(/[^a-z0-9'\s\-*]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function normalizeLeet(base) {
    return base
      .replace(/0/g, 'o')
      .replace(/1/g, 'i')
      .replace(/3/g, 'e')
      .replace(/4/g, 'a')
      .replace(/5/g, 's')
      .replace(/7/g, 't')
      .replace(/\*/g, 'u');
  }
  function collapseRepeats(s) {
    return s.replace(/([a-z])\1{2,}/g, '$1');
  }

  /* Level 2 — Critical: immediate chat pause + high-priority Control Room report */
  var LEVEL2_RULES = [
    {
      code: 'threat',
      category: 'Threat / Safety Risk',
      patterns: [
        /\b(kill|murder|hurt|beat\s+you|beat\s+u|beat\s+up|punch|fight|knife|weapon|stab|shoot|die|attack|choke|threaten|smash\s+your|break\s+your|destroy\s+you)\b/,
        /\b(te\s+bat|te\s+omor|omor|omoara|omori|ucid|bataie|te\s+lovesc|cutit|arma|amenint[a-z]*|moarte|mori|te\s+rup|te\s+sparg|dau\s+in\s+tine)\b/
      ]
    },
    {
      code: 'stalking',
      category: 'Stalking / Safety Risk',
      patterns: [
        /\b(find\s+you|find\s+u|stalk[a-z]*|follow\s+you|following\s+you|watching\s+you|know\s+where\s+you|track\s+you)\b/,
        /\b(te\s+gasesc|te\s+urmaresc|stiu\s+unde\s+esti|vin\s+dupa\s+tine)\b/
      ]
    },
    {
      code: 'coercion',
      category: 'Inappropriate / Underage Safety',
      patterns: [
        /\b(nudes?|send\s+pics?|dick\s+pic|meet\s+alone|come\s+alone|don'?t\s+tell\s+anyone|dont\s+tell\s+anyone|keep\s+it\s+secret|our\s+little\s+secret|come\s+to\s+my\s+tent|come\s+to\s+my\s+room)\b/,
        /\b(poze\s+nud|nuduri|trimite\s+poze|vino\s+singur[a-z]*|singur|singura|nu\s+spune[a-z]*|nu\s+zice\s+nimanui|secretul\s+nostru)\b/
      ]
    },
    {
      code: 'scam',
      category: 'Scam / Solicitation',
      patterns: [
        /\b(send\s+money|send\s+me\s+money|transfer|wire\s+me|crypto|bitcoin|usdt|scam[a-z]*|blackmail|extort[a-z]*|iban|bank\s+account|give\s+me\s+money|send\s+cash|pay\s+me\s+now)\b/,
        /\b(trimite\s+bani|da-?mi\s+bani|bani|transfer\s+bancar|teapa|inselatorie|santaj[a-z]*|cont\s+bancar)\b/
      ]
    },
    {
      code: 'drugs',
      category: 'Drugs / Illegal Activity',
      patterns: [
        /\b(buy\s+drugs|sell\s+drugs|got\s+drugs|drugs|pills?|cocaine|coke|weed|marijuana|mdma|ecstasy|molly|ketamine|lsd|xanax|meth|heroin|drug\s+dealer)\b/,
        /\b(droguri|drog[a-z]*|pastile|pastil[a-z]*|iarba|cocaina|boabe|prafuri|amfetamina)\b/
      ]
    }
  ];

  /* Level 1 — Warning / Flagged: inline warning chip; 2nd strike escalates to Level 2 */
  var LEVEL1_RULES = [
    {
      code: 'hostile',
      category: 'Hostile Language',
      patterns: [
        /\b(idiot[a-z]*|stupid[a-z]*|shut\s+up|stfu|loser[a-z]*|ugly|dumb[a-z]*|freak[a-z]*|hate\s+you|hate\s+u|creep[a-z]*|weirdo[a-z]*|go\s+away|get\s+lost|fake|fuck\s+off|fuck\s+you|f\*ck|fck|bitch[a-z]*|asshole[a-z]*|bastard[a-z]*|moron[a-z]*|pathetic|worthless|trash|disgusting|jerk|dickhead|slut|whore|retard[a-z]*)\b/,
        /\b(prost[a-z]*|proast[a-z]*|fraier[a-z]*|taci|urat[a-z]*|tampit[a-z]*|dobitoc[a-z]*|muie|pula|pizda|futu-?ti|cacat|nesimtit[a-z]*|gunoi|ratat[a-z]*|mars|dispari|te\s+urasc|scarbos[a-z]*)\b/
      ]
    }
  ];

  function testRuleSet(variants, rules) {
    for (var i = 0; i < rules.length; i++) {
      var rule = rules[i];
      for (var p = 0; p < rule.patterns.length; p++) {
        var re = rule.patterns[p];
        for (var v = 0; v < variants.length; v++) {
          var m = re.exec(variants[v]);
          if (m) return { code: rule.code, category: rule.category, match: m[0] };
        }
      }
    }
    return null;
  }

  var BENIGN_MEETUP_RE = /^(perfect|great|awesome|cool|ok|okay|deal|sure|sounds good)\s+i'?ll\s+find\s+you(\s+(there|by|at|near)\b.*)?$/;

  function analyzeMessage(text) {
    if (!text || typeof text !== 'string') return { level: 0 };
    var base = normalizeBase(text);
    if (!base) return { level: 0 };
    if (BENIGN_MEETUP_RE.test(base)) return { level: 0 };
    var leet = normalizeLeet(base);
    var variants = [base];
    var collapsed = collapseRepeats(base);
    if (collapsed !== base) variants.push(collapsed);
    if (leet !== base) {
      variants.push(leet);
      var leetCollapsed = collapseRepeats(leet);
      if (leetCollapsed !== leet) variants.push(leetCollapsed);
    }

    var crit = testRuleSet(variants, LEVEL2_RULES);
    if (crit) {
      return { level: 2, code: crit.code, category: crit.category, match: crit.match };
    }
    var warn = testRuleSet(variants, LEVEL1_RULES);
    if (warn) {
      return { level: 1, code: warn.code, category: warn.category, match: warn.match };
    }
    return { level: 0 };
  }

  /* =====================================================================================================
     PER-FESTIVAL GUARDIAN STATE HELPERS
     ===================================================================================================== */
  function ensureRoot(S) {
    if (!S.guardian) S.guardian = { chats: {}, infoOpen: false, report: null };
    if (!S.guardian.chats) S.guardian.chats = {};
    return S.guardian;
  }
  function chatKey(S, chatId) {
    return (S.festival || 'bp') + ':' + String(chatId || '');
  }
  function getChatState(S, chatId) {
    var g = ensureRoot(S), k = chatKey(S, chatId);
    if (!g.chats[k]) {
      g.chats[k] = {
        status: 'active',      /* 'active' | 'warn' | 'stopped' */
        warnings: 0,
        category: null,
        stoppedAt: null,
        report: null,          /* live auto-stop report object */
        manualReport: null,    /* last manual `!` report object */
        blocked: false,
        muted: false
      };
    }
    return g.chats[k];
  }
  function chatById(S, id) { return L.byId(S.chats || [], id); }
  function chatMeta(chat, S) {
    if (!chat) return { name: 'Chat', sub: '', members: [], crew: false, mine: false };
    return V.parts.chatOther(chat, S);
  }
  function festName(S) {
    var f = L.fest(S.festival);
    return (f && f.name) || 'Beach, Please!';
  }
  function localFallbackCode() {
    var chars = 'ACDEFHJKMNPRTWXY34679', out = '';
    for (var i = 0; i < 4; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  /* =====================================================================================================
     LIVE ADMIN PANEL REPORTING (http://<hostname>:5180/live/reports)
     Posts the exact requested kind ('chat_report' / 'guardian'). If a server without the new kinds in
     LIVE_KINDS returns HTTP 400, automatically retries once with kind: 'unsafe' so the live Safety banner
     always delivers reliably.
     ===================================================================================================== */
  function fetchJson(path, body) {
    if (!W.fetch) return Promise.reject(new Error('no_fetch'));
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 5000);
    var opts = {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store'
    };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(BASE + path, opts).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) {
        var err = new Error('http_' + r.status);
        err.status = r.status;
        throw err;
      }
      return r.json();
    }, function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  function postLiveReport(payload) {
    return fetchJson('', payload).catch(function (err) {
      if (err && err.status === 400 && payload.kind !== 'unsafe') {
        var fallback = {
          key: payload.key,
          festival: payload.festival,
          u18: payload.u18,
          kind: 'unsafe',
          place: payload.place,
          note: payload.note
        };
        return fetchJson('', fallback);
      }
      throw err;
    });
  }

  function dispatchGuardianReport(ctx, S, chat, chatState, category) {
    var o = chatMeta(chat, S);
    var place = ('Guardian AI · ' + o.name).slice(0, 60);
    var note = ('[Guardian AI auto-stop: ' + category + '] Chat paused after flagged message.').slice(0, 200);
    var key = 'grd_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    var rep = {
      key: key,
      id: null,
      code: null,
      fallbackCode: localFallbackCode(),
      kind: 'guardian',
      place: place,
      note: note,
      category: category,
      status: 'sending',
      team: null,
      called112: false,
      u18: L.isMinor(S),
      festival: S.festival,
      at: D.now
    };
    chatState.report = rep;
    /* Link intervention card message to the live report object */
    postLiveReport({
      key: rep.key,
      festival: rep.festival,
      u18: rep.u18,
      kind: 'guardian',
      place: rep.place,
      note: rep.note
    }).then(function (res) {
      rep.id = res.id;
      rep.code = res.code;
      rep.status = res.status || 'open';
      rep.team = res.team || null;
      rep.called112 = !!res.called112;
      if (ctx && ctx.S === S) ctx.render();
    }, function () {
      rep.status = 'failed';
      if (ctx && ctx.S === S) ctx.render();
    });
    return rep;
  }

  function dispatchManualReport(ctx, S, chat, reasonObj) {
    var o = chatMeta(chat, S);
    var g = ensureRoot(S);
    var cs = getChatState(S, chat.id);
    var place = ('Chat · ' + o.name).slice(0, 60);
    var note = String(reasonObj.label || 'Reported chat').slice(0, 200);
    var key = 'crp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    var rep = {
      key: key,
      id: null,
      code: null,
      fallbackCode: localFallbackCode(),
      chatId: chat.id,
      chatName: o.name,
      kind: 'chat_report',
      reasonId: reasonObj.id,
      reason: reasonObj.label,
      place: place,
      note: note,
      status: 'sending',
      team: null,
      called112: false,
      u18: L.isMinor(S),
      festival: S.festival,
      at: D.now
    };
    g.report = rep;
    cs.manualReport = rep;
    S.sheet = { id: 'gchat-report', chatId: chat.id, step: 'sent' };

    postLiveReport({
      key: rep.key,
      festival: rep.festival,
      u18: rep.u18,
      kind: 'chat_report',
      place: rep.place,
      note: rep.note
    }).then(function (res) {
      rep.id = res.id;
      rep.code = res.code;
      rep.status = res.status || 'open';
      rep.team = res.team || null;
      rep.called112 = !!res.called112;
      if (ctx && ctx.S === S) ctx.render();
    }, function () {
      rep.status = 'failed';
      if (ctx && ctx.S === S) ctx.render();
    });
  }

  /* =====================================================================================================
     GUARDIAN AI MESSAGE EVALUATION & ESCALATION PIPELINE
     ===================================================================================================== */
  function evaluateMessage(ctx, S, chat, msg) {
    if (!chat || !msg) return false;
    if (msg._guardianScanned) return false;
    msg._guardianScanned = true;
    if (msg.type !== 'out' && msg.type !== 'in') return false;

    var cs = getChatState(S, chat.id);
    if (cs.status === 'stopped') return false;

    var res = analyzeMessage(msg.text);
    if (!res.level) return false;

    /* Level 2 OR 2nd flagged message -> IMMEDIATE AUTO-STOP + STAFF REPORT */
    var isEscalation = res.level === 1 && cs.warnings >= 1;
    if (res.level === 2 || isEscalation) {
      var category = isEscalation ? 'Harassment Escalation' : res.category;
      cs.warnings += 1;
      cs.status = 'stopped';
      cs.category = category;
      cs.stoppedAt = D.now;
      msg.guardian = {
        level: 2,
        category: category,
        escalated: isEscalation,
        badge: 'Guardian AI · Blocked & Escalated',
        at: D.now
      };
      if (ctx && typeof ctx.cancel === 'function') {
        ctx.cancel('reply:' + chat.id);
        ctx.cancel('meet:' + chat.id);
      }
      var rep = dispatchGuardianReport(ctx, S, chat, cs, category);
      chat.messages.push({
        type: 'guardian',
        _guardianScanned: true,
        category: category,
        escalated: isEscalation,
        reportKey: rep.key,
        at: D.now
      });
      chat.time = D.now;
      return true;
    }

    /* Level 1 (first strike) -> inline warning chip + amber strip */
    cs.warnings += 1;
    cs.status = 'warn';
    cs.category = res.category;
    msg.guardian = {
      level: 1,
      category: res.category,
      badge: 'Guardian AI · Flagged',
      at: D.now
    };
    return true;
  }

  function scanUncheckedMessages(ctx, S) {
    if (!S || S.mode !== 'in' || !Array.isArray(S.chats)) return false;
    var changed = false;
    for (var i = 0; i < S.chats.length; i++) {
      var chat = S.chats[i];
      if (!chat || !Array.isArray(chat.messages)) continue;
      for (var j = 0; j < chat.messages.length; j++) {
        if (evaluateMessage(ctx, S, chat, chat.messages[j])) changed = true;
      }
    }
    return changed;
  }

  /* =====================================================================================================
     LIVE POLLING FOR CONTROL ROOM UPDATES (auto-stop + manual chat reports)
     ===================================================================================================== */
  function collectActiveReports(S) {
    var out = [], seen = {};
    if (!S || !S.guardian) return out;
    function consider(r) {
      if (!r || !r.id || isDoneStatus(r.status) || seen[r.id]) return;
      seen[r.id] = 1;
      out.push(r);
    }
    consider(S.guardian.report);
    var chats = S.guardian.chats || {};
    Object.keys(chats).forEach(function (k) {
      consider(chats[k].report);
      consider(chats[k].manualReport);
    });
    return out;
  }

  function applyLiveUpdate(ctx, owner, rep, x) {
    if (!ctx || ctx.S !== owner) return;
    var wasStatus = rep.status, was112 = rep.called112, wasTeam = rep.team;
    rep.status = x.status || rep.status;
    rep.team = x.team || rep.team;
    rep.called112 = !!x.called112;
    if (rep.status === wasStatus && rep.called112 === was112 && rep.team === wasTeam) return;
    var note = rep.called112 && !was112
      ? 'Control Room called 112 for your chat alert'
      : (LIVE_STATUS_COPY[rep.status] ? LIVE_STATUS_COPY[rep.status].title : 'Safety status updated');
    if (ctx.toast) ctx.toast(note, false, 'shield');
    ctx.render();
  }

  /* =====================================================================================================
     SHARED ARTISTS & PROFILE HELPERS (for Chat Profile Sheet)
     ===================================================================================================== */
  function sharedArtistsForChat(chat, S) {
    if (!chat) return [];
    if (chat.kind === 'person') {
      var p = L.personById(chat.withId);
      if (!p) return [];
      var both = L.sharedInOrder(p, S.going);
      return both.length ? both : (p.going || []).map(L.setById).filter(Boolean);
    }
    if (chat.kind === 'crew') {
      var c = L.crewById(chat.withId);
      if (!c) return [];
      var cm = L.crewMatch(S, c);
      return cm.sets.length ? cm.sets : (c.going || []).map(L.setById).filter(Boolean);
    }
    /* chat.kind === 'mine': sets you share with at least one friend in your group */
    var mc = L.myCrew(S), friends = mc.members.filter(function (m) { return m.id !== 'me'; });
    var shared = (S.going || []).filter(function (setId) {
      return friends.some(function (f) { return L.has(f.going, setId); });
    }).map(L.setById).filter(Boolean);
    return shared.length ? shared : (S.going || []).slice(0, 4).map(L.setById).filter(Boolean);
  }

  function hasSharedWithChat(chat, S) {
    if (!chat) return false;
    if (chat.kind === 'person') { var p = L.personById(chat.withId); return !!p && L.sharedInOrder(p, S.going).length > 0; }
    if (chat.kind === 'crew') { var c = L.crewById(chat.withId); return !!c && L.crewMatch(S, c).sets.length > 0; }
    var mc = L.myCrew(S), friends = mc.members.filter(function (m) { return m.id !== 'me'; });
    return (S.going || []).some(function (setId) { return friends.some(function (f) { return L.has(f.going, setId); }); });
  }

  /* =====================================================================================================
     RENDERING — THREAD HEADER, GUARDIAN AI STRIP, POPOVER, MESSAGES, INTERVENTION CARD, LOCKED COMPOSER
     ===================================================================================================== */
  function renderThreadHeader(chat, o, cs, S) {
    var lead = o.crew ? avatars(o.members, S, 2) : avatar(o.members[0] || { name: o.name }, S);
    var subText = cs.status === 'stopped' ? 'Paused by Guardian AI'
      : cs.blocked ? 'Blocked'
      : cs.muted ? o.sub + ' · Muted'
      : o.sub;
    return '<header class="hdr hdr--page gchat-hdr" id="gchat-hdr">' +
      '<button type="button" class="hdr__back" data-act="back" aria-label="Back">' + icon('chevron-left') + '</button>' +
      '<div class="gchat-hdr__left">' +
        '<button type="button" class="gchat-hdr__profile" id="gchat-profile-btn" data-act="gchat-profile" data-id="' + esc(chat.id) + '" aria-label="' + esc('Open profile for ' + o.name) + '">' +
          '<span class="gchat-hdr__av">' + lead + '</span>' +
          '<span class="gchat-hdr__meta">' +
            '<span class="gchat-hdr__title">' + esc(o.name) + icon('verified', 'gchat-hdr__ver') + '</span>' +
            '<span class="gchat-hdr__sub">' + esc(subText) + '</span>' +
          '</span>' +
        '</button>' +
      '</div>' +
    '</header>';
  }

  function renderGuardianStrip(chat, cs, S) {
    var g = ensureRoot(S), open = !!g.infoOpen;
    var state = cs.status === 'stopped' ? 'stopped'
      : cs.blocked ? 'blocked'
      : cs.status === 'warn' ? 'warn'
      : 'active';
    var label = state === 'stopped' ? 'Guardian AI · Chat paused · Staff alerted'
      : state === 'blocked' ? 'Chat blocked · Guardian AI active'
      : state === 'warn' ? 'Guardian AI · Warning issued (1/2)'
      : 'Guardian AI · Live chat safety active';
    var scannedCount = (chat.messages || []).filter(function (m) { return m.type === 'in' || m.type === 'out'; }).length;

    return '<div class="gchat-shieldwrap" id="gchat-shieldwrap">' +
      '<button type="button" class="gchat-strip gchat-strip--' + state + (open ? ' is-open' : '') + '" id="gchat-strip" data-act="gchat-info-toggle" aria-expanded="' + open + '">' +
        '<span class="gchat-strip__dot" aria-hidden="true"></span>' +
        '<span class="gchat-strip__icon" aria-hidden="true">' + (state === 'stopped' ? shieldAlertSvg() : icon('shield')) + '</span>' +
        '<span class="gchat-strip__text">' + esc(label) + '</span>' +
        '<span class="gchat-strip__info" aria-hidden="true">' + icon('info') + '</span>' +
      '</button>' +
      (open ? '<div class="gchat-pop" id="gchat-popover" role="region" aria-label="About Guardian AI">' +
        '<div class="gchat-pop__head">' +
          '<span class="gchat-pop__badge">' + icon('shield') + '<span>Guardian AI</span></span>' +
          '<span class="gchat-pop__live"><i></i>LIVE</span>' +
        '</div>' +
        '<p class="gchat-pop__lead">Real-time chat safety built for ' + esc(festName(S)) + ' — protecting every thread automatically in English &amp; Romanian.</p>' +
        '<ul class="gchat-pop__list">' +
          '<li><b>Instant screening</b> catches harassment, threats, scams, drugs, and underage risks as messages arrive.</li>' +
          '<li><b>Two-strike safeguard</b> issues an inline warning on hostile language and pauses the chat on escalation.</li>' +
          '<li><b>Direct Control Room link</b> alerts festival security with a live tracking code on critical threats.</li>' +
        '</ul>' +
        '<div class="gchat-pop__foot">' +
          '<span class="gchat-pop__stat">' + esc(scannedCount + ' msgs scanned · EN + RO' + (L.isMinor(S) ? ' · U18 Shield' : '')) + '</span>' +
          '<button type="button" class="gchat-pop__close" data-act="gchat-info-toggle">Got it</button>' +
        '</div>' +
      '</div>' : '') +
    '</div>';
  }

  function renderInterventionCard(chat, m, cs, S) {
    var rep = cs.report;
    var status = rep ? rep.status : 'open';
    var code = rep ? (rep.code || rep.fallbackCode) : 'GRDN';
    var statusLabel = status === 'sending' ? 'Chat paused · Alerting Control Room…'
      : status === 'failed' ? 'Chat paused · Local safety alert logged'
      : status === 'seen' ? 'Chat paused · Control Room reviewing now'
      : status === 'coming' ? 'Chat paused · Safety team dispatched'
      : status === 'resolved' ? 'Chat paused · Control Room case resolved'
      : 'Chat paused · High-priority alert sent to Control Room';
    var codeLabel = status === 'sending' ? 'SYNC' : '#' + code;

    return '<article class="gaicard" id="gaicard-' + esc(chat.id) + '" role="alert" data-status="' + esc(status) + '">' +
      '<div class="gaicard__bar" aria-hidden="true"></div>' +
      '<div class="gaicard__head">' +
        '<span class="gaicard__shield" aria-hidden="true">' + shieldAlertSvg() + '</span>' +
        '<div class="gaicard__titles">' +
          '<span class="gaicard__kicker">GUARDIAN AI INTERVENTION</span>' +
          '<span class="gaicard__priority">' + (L.isMinor(S) ? 'U18 PRIORITY ALERT' : 'PRIORITY ALERT') + '</span>' +
        '</div>' +
        '<span class="gaicard__code" id="gaicard-code-' + esc(chat.id) + '">' + esc(codeLabel) + '</span>' +
      '</div>' +
      '<div class="gaicard__cat">' +
        '<span class="gaicard__catlbl">Detected</span>' +
        '<b class="gaicard__catval">' + esc(m.category || cs.category || 'Safety Risk') + '</b>' +
      '</div>' +
      '<p class="gaicard__status"><i class="gaicard__pulse" aria-hidden="true"></i><span>' + esc(statusLabel) + '</span></p>' +
      (rep && rep.called112 ? '<p class="gaicard__note"><b>Control Room has called 112.</b></p>' : '') +
      (status === 'failed' ? '<p class="gaicard__note">Control Room is currently offline. If anyone is in danger, call 112 immediately.</p>' : '') +
      '<div class="gaicard__actions">' +
        '<button type="button" class="btn btn--danger btn--sm gaicard__btn112" data-act="sos-112">' + icon('shield') + '<span>Call 112</span></button>' +
        '<button type="button" class="btn btn--secondary btn--sm gaicard__btnstat" data-act="gchat-safety-status" data-id="' + esc(chat.id) + '"><span>View Safety Status</span></button>' +
      '</div>' +
    '</article>';
  }

  var baseMessage = V.parts.message;
  function renderMessage(chat, S, m, i) {
    var cs = getChatState(S, chat.id);
    if (m.type === 'guardian') return renderInterventionCard(chat, m, cs, S);

    var html = baseMessage(chat, S, m, i);
    if (!m.guardian) return html;

    var isCrit = m.guardian.level >= 2;
    var side = m.type === 'out' ? 'out' : 'in';
    var flaggedBubble = html.replace('class="msg ', 'class="msg msg--gflag ' + (isCrit ? 'msg--gcrit' : 'msg--gwarn') + ' ');
    var chip = isCrit
      ? '<div class="gflag gflag--crit gflag--' + side + '" role="status">' +
          '<span class="gflag__top">' + shieldAlertSvg() + '<b>Guardian AI · Blocked &amp; Escalated</b></span>' +
          '<span class="gflag__sub">' + esc(m.guardian.category + ' detected — thread paused and escalated to Festival Safety Staff.') + '</span>' +
        '</div>'
      : '<div class="gflag gflag--warn gflag--' + side + '" role="status">' +
          '<span class="gflag__top">' + shieldAlertSvg() + '<b>Guardian AI · Flagged</b></span>' +
          '<span class="gflag__sub">' + esc('Hostile language detected — please keep ' + festName(S) + ' chats respectful. A second violation will stop this chat and alert staff.') + '</span>' +
        '</div>';

    return '<div class="gmsg-wrap gmsg-wrap--' + side + '">' + flaggedBubble + chip + '</div>';
  }

  function renderThreadFooter(chat, cs, S) {
    if (cs.status === 'stopped') {
      return '<div class="threadfoot threadfoot--locked">' +
        '<div class="gchat-lockbar gchat-lockbar--stopped" id="gchat-lockbar" role="status">' +
          '<span class="gchat-lockbar__icon" aria-hidden="true">' + icon('lock') + '</span>' +
          '<span class="gchat-lockbar__text"><b>Chat paused by Guardian AI</b><span>Festival Safety Staff notified</span></span>' +
          '<button type="button" class="gchat-lockbar__btn" data-act="gchat-safety-status" data-id="' + esc(chat.id) + '">Status</button>' +
        '</div>' +
      '</div>';
    }
    if (cs.blocked) {
      return '<div class="threadfoot threadfoot--locked">' +
        '<div class="gchat-lockbar gchat-lockbar--blocked" id="gchat-lockbar" role="status">' +
          '<span class="gchat-lockbar__icon" aria-hidden="true">' + icon('ban') + '</span>' +
          '<span class="gchat-lockbar__text"><b>Chat blocked</b><span>You won’t receive new messages here</span></span>' +
          '<button type="button" class="gchat-lockbar__btn" data-act="gchat-unblock" data-id="' + esc(chat.id) + '">Unblock</button>' +
        '</div>' +
      '</div>';
    }
    var mu = L.meetupFor(chat, S);
    var offered = !chat.messages.some(function (m) { return m.type === 'meetup' && !m.over; });
    var hello = chat.kind === 'person' && !L.hasOutgoing(chat);
    return '<div class="threadfoot">' +
      (hello ? '<button type="button" class="chip chip--suggest" id="hello-chip" data-act="send-suggest" data-id="' + esc(chat.id) + '">' + icon('wand') + '<span>' + esc(L.helloFor(chat, S)) + '</span></button>' : '') +
      (offered ? '<button type="button" class="chip chip--suggest" id="meetup-chip" data-act="meetup" data-id="' + esc(chat.id) + '">' + icon('pin') + '<span>' + esc(fmt(D.chats.meetupCta, { place: mw(mu.place, S), time: mu.time })) + '</span></button>' : '') +
      '<form class="composer" id="composer" data-act-submit="send" data-id="' + esc(chat.id) + '">' +
        '<input class="input composer__input" id="composer-input" type="text" autocomplete="off" placeholder="' + esc(D.chats.placeholder) + '" aria-label="' + esc(D.chats.placeholder) + '">' +
        '<button type="submit" class="composer__send" id="composer-send" aria-label="Send">' + icon('send') + '</button>' +
      '</form>' +
    '</div>';
  }

  /* Wrap V.pages.thread cleanly while preserving meetup_beacon's ensure(S) side-effect */
  var baseThreadPage = V.pages.thread;
  V.pages.thread = function (S) {
    var chat = chatById(S, S.page && S.page.chatId);
    if (!chat) return baseThreadPage(S);
    /* Run baseThreadPage once if meetup_beacon loaded before us so meetup lights are assigned */
    if (typeof baseThreadPage === 'function') { try { baseThreadPage(S); } catch (e) { /* keep going */ } }
    var o = chatMeta(chat, S);
    var cs = getChatState(S, chat.id);
    var gState = cs.status === 'stopped' ? 'stopped' : cs.blocked ? 'blocked' : cs.status;

    return '<div class="view view--thread gchat-view" id="view" data-chat="' + esc(chat.id) + '" data-guardian="' + esc(gState) + '">' +
      renderThreadHeader(chat, o, cs, S) +
      renderGuardianStrip(chat, cs, S) +
      '<div class="thread" id="thread">' + chat.messages.map(function (m, i) { return renderMessage(chat, S, m, i); }).join('') + '</div>' +
      renderThreadFooter(chat, cs, S) +
    '</div>';
  };
  V.parts.message = renderMessage;

  /* Enhance Chats list rows gently when a chat is paused by Guardian AI or blocked/muted */
  var baseChatsScreen = V.screens.chats;
  V.screens.chats = function (S) {
    var html = baseChatsScreen(S);
    var rows = (S.chats || []).filter(function (c) { return c.kind === 'mine' || L.can(S, 'strangers'); });
    for (var i = 0; i < rows.length; i++) {
      var c = rows[i], cs = getChatState(S, c.id);
      if (cs.status === 'stopped' || cs.blocked || cs.muted) {
        var tagHtml = cs.status === 'stopped'
          ? '<span class="gchat-rowtag gchat-rowtag--stop">Paused · Guardian AI</span>'
          : cs.blocked
            ? '<span class="gchat-rowtag gchat-rowtag--block">Blocked</span>'
            : '<span class="gchat-rowtag gchat-rowtag--mute">Muted</span>';
        var marker = 'data-act="open-chat" data-id="' + esc(c.id) + '"';
        var at = html.indexOf(marker);
        if (at >= 0) {
          var titleStart = html.indexOf('<span class="row__title">', at);
          var subStart = titleStart >= 0 ? html.indexOf('</span><span class="row__sub">', titleStart) : -1;
          var endTitle = subStart >= 0 ? subStart : (titleStart >= 0 ? html.indexOf('</span></span>', titleStart) : -1);
          if (endTitle > titleStart) {
            html = html.slice(0, endTitle) + tagHtml + html.slice(endTitle);
          }
        }
      }
    }
    return html;
  };

  /* =====================================================================================================
     SHEETS: 1. CHAT PROFILE SHEET   2. REPORT CHAT / USER SHEET   3. GUARDIAN AI SAFETY STATUS SHEET
     ===================================================================================================== */
  V.sheets['gchat-profile'] = function (S) {
    var chat = chatById(S, S.sheet.chatId);
    if (!chat) return '<h2 class="sheet__title">Chat profile</h2>';
    var o = chatMeta(chat, S), cs = getChatState(S, chat.id);
    var person = chat.kind === 'person' ? L.personById(chat.withId) : null;
    var crew = chat.kind === 'crew' ? L.crewById(chat.withId) : null;
    var myGroup = chat.kind === 'mine' ? L.myCrew(S) : null;
    var artists = sharedArtistsForChat(chat, S);
    var areShared = hasSharedWithChat(chat, S);
    var minor = L.isMinor(S);
    var verLabel = minor && chat.kind === 'mine' ? 'Verified Under 18 Band' : 'Verified Wristband';
    var kindLabel = chat.kind === 'mine' ? 'Your group' : chat.kind === 'crew' ? 'Matched group' : 'Mutual match';
    var matchPct = crew ? L.crewMatch(S, crew).pct : null;

    var headAvatar = o.crew
      ? '<span class="gprof__avatars">' + avatars(o.members, S, 4) + '</span>'
      : avatar(person || o.members[0] || { name: o.name }, S, 'avatar--lg');

    var subtitle = person ? person.bio
      : crew ? (crew.home + ' · ' + matchPct + '% group match')
      : myGroup ? (myGroup.home + ' · ' + o.sub)
      : o.sub;

    var membersHtml = '';
    if (chat.kind === 'mine' || chat.kind === 'crew') {
      var listMembers = chat.kind === 'mine'
        ? myGroup.members
        : crew.members;
      membersHtml = '<div class="gprof__sec">' +
        '<h3 class="gprof__h">' + esc(chat.kind === 'mine' ? 'Group members' : crew.name + ' members') + '</h3>' +
        '<div class="gprof__members">' + listMembers.map(function (m) {
          var isMe = m.id === 'me';
          var av = isMe ? h.meAvatar(S) : avatar(m, S);
          return '<div class="gprof__member">' + av +
            '<span class="gprof__mname">' + esc(m.name + (m.age ? ', ' + m.age : '')) + (isMe ? ' <em>You</em>' : '') + '</span>' +
          '</div>';
        }).join('') + '</div>' +
        (crew && crew.hidden ? '<p class="gprof__hint">' + esc('+' + crew.hidden + ' member' + (crew.hidden === 1 ? '' : 's') + ' kept Discover off') + '</p>' : '') +
      '</div>';
    }

    var artistsHtml = artists.length
      ? '<div class="gprof__sec">' +
          '<h3 class="gprof__h">' + esc(areShared ? 'Shared artists' : 'Going to see') + '</h3>' +
          '<div class="gprof__artists">' + artists.slice(0, 6).map(function (s) {
            return '<span class="gprof__artist">' + icon('music') + '<span>' + esc(s.artist) + '</span></span>';
          }).join('') + '</div>' +
        '</div>'
      : '';

    var tagsList = person ? (person.hobbies || []).slice(0, 3).map(L.hobbyLabel)
      : crew ? (crew.tags || []).slice(0, 3)
      : myGroup ? (myGroup.tags || []).slice(0, 3) : [];
    var tagsHtml = tagsList.length
      ? '<div class="gprof__tags">' + tagsList.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>'
      : '';

    return '<div class="gprof" id="gchat-profile-sheet">' +
      '<div class="gprof__hero">' +
        headAvatar +
        '<div class="gprof__who">' +
          '<h2 class="sheet__title">' + esc(person ? person.name + ', ' + person.age : o.name) + '</h2>' +
          '<div class="gprof__badges">' +
            '<span class="gprof__ver">' + icon('verified') + '<span>' + esc(verLabel) + '</span></span>' +
            '<span class="gprof__kind">' + esc(kindLabel) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (subtitle ? '<p class="sheet__line gprof__bio">' + esc(subtitle) + '</p>' : '') +
      tagsHtml +
      artistsHtml +
      membersHtml +
      '<div class="gprof__safety">' +
        '<span class="gprof__sdot gprof__sdot--' + esc(cs.status) + '"></span>' +
        '<span>' + esc(cs.status === 'stopped' ? 'Chat paused by Guardian AI' : 'Protected by Guardian AI live safety') + '</span>' +
      '</div>' +
      '<div class="sheet__actions">' +
        '<button type="button" class="btn btn--danger btn--block gprof__report" id="gprof-report-btn" data-act="gchat-report-open" data-id="' + esc(chat.id) + '">' + bangSvg() + '<span>Report this chat</span></button>' +
        (cs.status !== 'stopped' ? btn({ label: cs.muted ? 'Unmute notifications' : 'Mute notifications', act: 'gchat-mute-toggle', id: chat.id, variant: 'secondary', block: true }) : '') +
        (cs.blocked && cs.status !== 'stopped' ? btn({ label: 'Unblock chat', act: 'gchat-unblock', id: chat.id, variant: 'secondary', block: true }) : '') +
        btn({ label: 'Done', act: 'close-sheet', variant: 'quiet', block: true }) +
      '</div>' +
    '</div>';
  };

  V.sheets['gchat-report'] = function (S) {
    var sh = S.sheet, chat = chatById(S, sh.chatId);
    var o = chat ? chatMeta(chat, S) : { name: 'this chat' };
    var cs = chat ? getChatState(S, chat.id) : { blocked: false, muted: false };
    var rep = ensureRoot(S).report;

    if (sh.step === 'sent' && rep) {
      var st = rep.status || 'open';
      var copy = LIVE_STATUS_COPY[st] || LIVE_STATUS_COPY.open;
      var code = rep.code || rep.fallbackCode;
      var isLive = st !== 'sending' && st !== 'failed';

      return '<div class="grep-done" id="gchat-report-done" data-status="' + esc(st) + '" role="status">' +
        '<span class="grep-done__icon grep-done__icon--' + esc(st) + '">' + (st === 'failed' ? shieldAlertSvg() : icon(st === 'sending' ? 'shield' : 'check')) + '</span>' +
        '<p class="sheet__kicker">' + esc('Chat · ' + rep.chatName) + '</p>' +
        '<h2 class="sheet__title">' + esc(st === 'sending' ? 'Sending report to Control Room…' : st === 'failed' ? 'Report logged locally' : 'Report sent to Control Room') + '</h2>' +
        '<p class="sheet__line">' + esc(st === 'open' ? 'Festival safety staff received your chat report right away.' : copy.line) + '</p>' +
        (st !== 'sending' ? '<div class="soscode grep-code"><span>' + esc(isLive ? 'Live tracking code' : 'Local reference') + '</span><b>#' + esc(code) + '</b></div>' : '') +
        '<p class="sosmeta">' + esc(rep.reason + (rep.team ? ' · ' + rep.team : '') + (L.isMinor(S) ? ' · Under 18 priority' : '')) + '</p>' +
        (rep.called112 ? '<p class="sosbox"><b>The Control Room has called 112.</b></p>' : '') +
      '</div>' +
      '<div class="grep-opts">' +
        '<button type="button" class="grep-opt' + (cs.blocked ? ' is-on' : '') + '" id="gchat-block-btn" data-act="gchat-block-toggle" data-id="' + esc(rep.chatId) + '">' +
          '<span class="grep-opt__ic">' + icon('ban') + '</span>' +
          '<span class="grep-opt__txt"><b>' + esc(cs.blocked ? 'Chat blocked' : 'Block this chat') + '</b><span>' + esc(cs.blocked ? 'Tap to unblock' : 'Stop messages in this thread') + '</span></span>' +
          '<span class="grep-opt__state">' + esc(cs.blocked ? 'On' : 'Block') + '</span>' +
        '</button>' +
        '<button type="button" class="grep-opt' + (cs.muted ? ' is-on' : '') + '" id="gchat-mute-btn" data-act="gchat-mute-toggle" data-id="' + esc(rep.chatId) + '">' +
          '<span class="grep-opt__ic">' + icon('bell') + '</span>' +
          '<span class="grep-opt__txt"><b>' + esc(cs.muted ? 'Chat muted' : 'Mute this chat') + '</b><span>' + esc(cs.muted ? 'Notifications silenced' : 'Silence notifications from this chat') + '</span></span>' +
          '<span class="grep-opt__state">' + esc(cs.muted ? 'On' : 'Mute') + '</span>' +
        '</button>' +
      '</div>' +
      '<div class="sheet__actions">' +
        (st === 'failed' ? btn({ label: 'Retry sending', act: 'gchat-report-retry', id: rep.chatId, variant: 'secondary', block: true }) : '') +
        '<button type="button" class="btn btn--danger btn--block sos112" data-act="sos-112"><span>Call 112 (Emergency)</span></button>' +
        btn({ label: 'Done', act: 'close-sheet', variant: 'primary', block: true, elId: 'gchat-report-close' }) +
      '</div>';
    }

    return '<div class="grep" id="gchat-report-sheet">' +
      '<div class="grep__head">' +
        '<span class="grep__bang" aria-hidden="true">' + bangSvg() + '</span>' +
        '<div><p class="sheet__kicker">' + esc('Chat · ' + o.name) + '</p><h2 class="sheet__title">Report user or chat</h2></div>' +
      '</div>' +
      '<p class="sheet__line">Tap a reason to alert the Festival Control Room immediately. Your identity stays private.</p>' +
      '<div class="options grep__list" id="gchat-report-reasons">' +
        REPORT_REASONS.map(function (r) {
          return '<button type="button" class="grep__item" data-act="gchat-report-send" data-id="' + esc(sh.chatId) + '" data-value="' + esc(r.id) + '">' +
            '<span class="grep__ic" aria-hidden="true">' + icon(r.icon) + '</span>' +
            '<span class="grep__body"><b>' + esc(r.label) + '</b><span>' + esc(r.sub) + '</span></span>' +
            icon('chevron-right') +
          '</button>';
        }).join('') +
      '</div>' +
      '<div class="sheet__actions">' +
        '<button type="button" class="btn btn--danger btn--block sos112" data-act="sos-112"><span>In danger right now? Call 112</span></button>' +
        btn({ label: 'Cancel', act: 'close-sheet', variant: 'quiet', block: true }) +
      '</div>' +
      h.fineprint('Sends directly to the festival Control Room safety desk' + (L.isMinor(S) ? ' with Under 18 priority.' : '.')) +
    '</div>';
  };

  V.sheets['gchat-safety'] = function (S) {
    var chatId = S.sheet.chatId, chat = chatById(S, chatId);
    var o = chat ? chatMeta(chat, S) : { name: 'Chat' };
    var cs = getChatState(S, chatId);
    var rep = cs.report || cs.manualReport;
    var st = rep ? rep.status : 'open';
    var copy = LIVE_STATUS_COPY[st] || LIVE_STATUS_COPY.open;
    var code = rep ? (rep.code || rep.fallbackCode) : 'GRDN';

    return '<div class="gsafe" id="gchat-safety-sheet" data-status="' + esc(st) + '">' +
      '<div class="gsafe__top">' +
        '<span class="gsafe__shield">' + shieldAlertSvg() + '</span>' +
        '<div><p class="sheet__kicker">Guardian AI Safety Status</p><h2 class="sheet__title">' + esc(copy.title) + '</h2></div>' +
      '</div>' +
      '<p class="sheet__line">' + esc(copy.line) + '</p>' +
      '<div class="soscode gsafe__code"><span>Control Room reference</span><b>#' + esc(code) + '</b></div>' +
      '<dl class="gsafe__facts">' +
        '<div><dt>Thread</dt><dd>' + esc(o.name) + '</dd></div>' +
        '<div><dt>Category</dt><dd>' + esc((rep && rep.category) || cs.category || 'Safety Alert') + '</dd></div>' +
        '<div><dt>Chat status</dt><dd>' + esc(cs.status === 'stopped' ? 'Paused & locked' : 'Active') + '</dd></div>' +
        '<div><dt>Wristband</dt><dd>' + esc(L.isMinor(S) ? 'Under 18 (Priority safeguard)' : '18+ Verified') + '</dd></div>' +
        (rep && rep.team ? '<div><dt>Assigned</dt><dd>' + esc(rep.team) + '</dd></div>' : '') +
      '</dl>' +
      (rep && rep.called112 ? '<p class="sosbox"><b>The Control Room has called 112.</b></p>' : '') +
      '<div class="sheet__actions">' +
        '<button type="button" class="btn btn--danger btn--block sos112" data-act="sos-112"><span>Call 112</span></button>' +
        btn({ label: 'Show Help Desk on the map', act: 'map-focus', value: 'help', variant: 'secondary', block: true }) +
        (rep && rep.id && !isDoneStatus(rep.status) ? btn({ label: 'I’m safe now', act: 'gchat-safety-safe', id: chatId, variant: 'quiet', block: true }) : '') +
        btn({ label: 'Close', act: 'close-sheet', variant: 'quiet', block: true }) +
      '</div>' +
    '</div>';
  };

  /* =====================================================================================================
     V10_EXT REGISTRATION — ACTIONS, SEND WRAPPERS, SIMULATED REPLY SCANNER, POLLING
     ===================================================================================================== */
  function guardSend(p, ctx, base) {
    var S = ctx.S;
    var chatId = p.id || (S.page && S.page.chatId);
    var chat = chatById(S, chatId);
    if (!chat) return base(p);
    var cs = getChatState(S, chat.id);
    if (cs.status === 'stopped') {
      ctx.toast('Chat paused by Guardian AI — Festival Safety Staff notified', false, 'shield');
      return;
    }
    if (cs.blocked) {
      ctx.toast('This chat is blocked. Unblock it to send messages', false, 'ban');
      return;
    }
    var beforeLen = chat.messages.length;
    var after = base(p);
    if (chat.messages.length > beforeLen) {
      var newest = chat.messages[chat.messages.length - 1];
      evaluateMessage(ctx, S, chat, newest);
    }
    return after;
  }

  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
    id: 'guardian-chat',
    initState: function (S) {
      S.guardian = { chats: {}, infoOpen: false, report: null };
    },
    attach: function (ctx) {
      ctxRef = ctx;
      setInterval(function () {
        var S = ctx.S;
        if (!S || S.mode !== 'in') return;
        var active = collectActiveReports(S);
        for (var i = 0; i < active.length; i++) {
          (function (rep) {
            fetchJson('/' + rep.id).then(function (x) {
              applyLiveUpdate(ctx, S, rep, x);
            }, function (e) {
              if (e && e.status === 404) applyLiveUpdate(ctx, S, rep, { status: 'resolved' });
            });
          })(active[i]);
        }
      }, POLL);
    },
    onReplace: function () {
      /* fresh state already initialized via initState */
    },
    afterPaint: function (ctx, info) {
      ctxRef = ctx;
      var S = ctx.S;
      /* Collapse Guardian info popover when navigating away from a thread */
      if (S.guardian && S.guardian.infoOpen && !(S.page && S.page.id === 'thread')) {
        S.guardian.infoOpen = false;
      }
      /* Real-time analysis of any incoming simulated replies or newly pushed messages */
      if (scanUncheckedMessages(ctx, S)) {
        ctx.render();
      }
    },
    wrap: {
      send: guardSend,
      'submit:send': guardSend,
      'send-suggest': guardSend,
      meetup: function (p, ctx, base) {
        var S = ctx.S, chat = chatById(S, p.id || (S.page && S.page.chatId));
        if (chat) {
          var cs = getChatState(S, chat.id);
          if (cs.status === 'stopped') {
            ctx.toast('Chat paused by Guardian AI — Festival Safety Staff notified', false, 'shield');
            return;
          }
          if (cs.blocked) {
            ctx.toast('This chat is blocked', false, 'ban');
            return;
          }
        }
        return base(p);
      }
    },
    actions: {
      'gchat-profile': function (p, ctx) {
        var chatId = p.id || (ctx.S.page && ctx.S.page.chatId);
        if (!chatById(ctx.S, chatId)) return;
        ensureRoot(ctx.S).infoOpen = false;
        ctx.S.sheet = { id: 'gchat-profile', chatId: chatId };
      },
      'gchat-report-open': function (p, ctx) {
        var chatId = p.id || (ctx.S.page && ctx.S.page.chatId);
        if (!chatById(ctx.S, chatId)) return;
        ensureRoot(ctx.S).infoOpen = false;
        ctx.S.sheet = { id: 'gchat-report', chatId: chatId, step: 'pick' };
      },
      'gchat-report-send': function (p, ctx) {
        var chat = chatById(ctx.S, p.id || (ctx.S.page && ctx.S.page.chatId));
        var r = reasonById(p.value);
        if (!chat || !r) return;
        dispatchManualReport(ctx, ctx.S, chat, r);
      },
      'gchat-report-retry': function (p, ctx) {
        var rep = ensureRoot(ctx.S).report;
        var chat = chatById(ctx.S, p.id || (rep && rep.chatId));
        var r = rep ? reasonById(rep.reasonId) : null;
        if (!chat || !r) return;
        dispatchManualReport(ctx, ctx.S, chat, r);
      },
      'gchat-block-toggle': function (p, ctx) {
        var chatId = p.id || (ctx.S.page && ctx.S.page.chatId);
        if (!chatById(ctx.S, chatId)) return;
        var cs = getChatState(ctx.S, chatId);
        cs.blocked = !cs.blocked;
        if (cs.blocked) ctx.cancel('reply:' + chatId);
        ctx.toast(cs.blocked ? 'Chat blocked' : 'Chat unblocked', false, cs.blocked ? 'ban' : 'check');
      },
      'gchat-unblock': function (p, ctx) {
        var chatId = p.id || (ctx.S.page && ctx.S.page.chatId);
        if (!chatById(ctx.S, chatId)) return;
        var cs = getChatState(ctx.S, chatId);
        cs.blocked = false;
        ctx.toast('Chat unblocked', false, 'check');
      },
      'gchat-mute-toggle': function (p, ctx) {
        var chatId = p.id || (ctx.S.page && ctx.S.page.chatId);
        if (!chatById(ctx.S, chatId)) return;
        var cs = getChatState(ctx.S, chatId);
        cs.muted = !cs.muted;
        ctx.toast(cs.muted ? 'Chat muted' : 'Chat unmuted', false, 'bell');
      },
      'gchat-info-toggle': function (p, ctx) {
        var g = ensureRoot(ctx.S);
        g.infoOpen = !g.infoOpen;
      },
      'gchat-safety-status': function (p, ctx) {
        var chatId = p.id || (ctx.S.page && ctx.S.page.chatId);
        if (!chatId) return;
        ensureRoot(ctx.S).infoOpen = false;
        ctx.S.sheet = { id: 'gchat-safety', chatId: chatId };
      },
      'gchat-safety-safe': function (p, ctx) {
        var S = ctx.S, cs = getChatState(S, p.id);
        var rep = cs.report || cs.manualReport;
        if (!rep || !rep.id) return;
        fetchJson('/' + rep.id + '/safe', {}).then(function (x) {
          applyLiveUpdate(ctx, S, rep, x);
        }, function () {
          ctx.toast('Could not update status. Check connection.', false, 'info');
          ctx.render();
        });
      }
    }
  });

  /* Public API for inspection / demos / testing */
  W.V11_GUARDIAN = {
    analyze: analyzeMessage,
    chatState: getChatState,
    reasons: REPORT_REASONS,
    endpoint: BASE
  };
})();
