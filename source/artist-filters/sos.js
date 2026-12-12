/* assets/v11_sos.js — BANDA V11 · "Report a problem": the safety button at the bottom of Me, above Sign out, for every signed-in user.
   Hurt, unsafe, danger, lost someone, something else. The report goes to the festival's control room (the admin dashboard, port 5180) and
   the control room's answer comes back to the phone: seen, help on the way, 112 called, closed.
   No name is sent. A short code on both screens lets the team and the person recognise each other.
   If the control room can't be reached the app says so plainly and points to 112: a report that did not arrive never looks sent.
   112 is always one tap away. This sketch does not dial; a phone app would open the dialler. */
(function () {
  'use strict';
  var W = window, doc = document, D = W.V6_DATA, L = W.V6_LOGIC, V = W.V6_VIEWS;
  if (!D || !V || !V.h) return;
  var h = V.h, esc = h.esc, icon = h.icon, POLL = 2000;
  var BASE = 'http://' + (W.location.hostname || 'localhost') + ':5180/live/reports';
  var KINDS = [
    { id: 'hurt', icon: 'medical', label: 'I’m hurt or feel ill', go: 'medical' },
    { id: 'someone', icon: 'medical', label: 'Someone else needs medical help', go: 'medical' },
    { id: 'unsafe', icon: 'shield', label: 'I feel unsafe or harassed', go: 'help' },
    { id: 'danger', icon: 'flame', label: 'Fire, crowd crush or other danger', go: 'help' },
    { id: 'lost', icon: 'users', label: 'I’ve lost my child or friend', minor: 'I’ve lost my friends or family', go: 'help' },
    { id: 'other', icon: 'info', label: 'Something else is wrong', go: 'help' }
  ];
  function kind(id) { return L.byId(KINDS, id); }
  function name(k, S) { return L.isMinor(S) && k.minor || k.label; }
  function places(S) {
    var st = D.stages.map(function (x) { return L.stageName(x.id, S.festival); });
    return st.concat(S.festival === 'nb' ? ['Promenade', 'Amusement park', 'Entrance', 'Beach'] : ['Camping', 'Food area', 'Entrance', 'Beach']);
  }
  var STATE = {
    sending: { t: 'Sending your report…', s: 'Keep this open for a moment.' },
    failed: { t: 'Your report was not sent', s: 'We couldn’t reach the control room. Call 112, or go to the nearest security guard.' },
    open: { t: 'The control room has your report', s: 'Stay where you are if it’s safe. This page shows when they answer.' },
    seen: { t: 'The control room is on it', s: 'Someone has read your report and is dealing with it now.' },
    coming: { t: 'Help is on the way', s: 'Show them this code so they know it’s you.' },
    resolved: { t: 'This report is closed', s: 'If you still need help, send a new one or call 112.' },
    safe: { t: 'We’ve told them you’re safe', s: 'Thank you. You can send a new report any time.' }
  };
  function ended(r) { return !r || r.status === 'resolved' || r.status === 'safe'; }
  function active(S) { return S.sos && S.sos.report && !ended(S.sos.report) ? S.sos.report : null; }

  function row(S) {
    var r = active(S);
    return '<button type="button" class="sosrow' + (r ? ' is-active' : '') + '" id="sos-btn" data-act="open-sos"><span class="sosrow__icon" aria-hidden="true">' + icon('shield') + '</span><span class="sosrow__text"><b>' + esc(r ? STATE[r.status].t : 'Report a problem') + '</b><span>' + esc(r ? 'Report ' + (r.code || '') + ' · tap to open' : 'Hurt, unsafe, or something’s wrong') + '</span></span>' + icon('chevron-right') + '</button>';
  }
  function call() { return '<button type="button" class="btn btn--danger btn--block sos112" data-act="sos-112"><span>Call 112</span></button>'; }

  V.sheets.sos = function (S) {
    var sh = S.sheet, r = S.sos.report, k;
    if (sh.step === '112') return '<h2 class="sheet__title">Call 112</h2><p class="sheet__line">112 reaches police, ambulance and fire, free, from any phone in Romania. Say where you are first.</p>' +
      '<p class="sosbox" id="sos-112-note">This is a demo, so it doesn’t dial. On a phone, the dialler opens with 112 ready. <b>In a real emergency, dial 112 on your phone now.</b></p><div class="sheet__actions">' + h.btn({ label: 'Back', act: 'sos-back', variant: 'secondary', block: true, elId: 'sos-back' }) + '</div>';
    if (sh.step === 'status' && r) {
      var T = STATE[r.status] || STATE.open; k = kind(r.kind);
      return '<div class="sos" id="sos-status" data-status="' + r.status + '" role="status"><h2 class="sheet__title">' + esc(T.t) + '</h2><p class="sheet__line">' + esc(T.s) + '</p>' +
        (r.status === 'coming' && r.team ? '<p class="sosbox"><b>' + esc(r.team) + '</b> ' + (r.place ? 'is coming to ' + esc(r.place) : 'is coming to you') + '.</p>' : '') +
        (r.called112 && !ended(r) ? '<p class="sosbox"><b>The control room has called 112.</b></p>' : '') +
        (r.code && !ended(r) ? '<div class="soscode"><span>Your code</span><b>' + esc(r.code) + '</b></div>' : '') +
        '<p class="sosmeta">' + esc(name(k, S) + (r.place ? ' · ' + r.place : '')) + '</p></div>' +
        '<div class="sheet__actions">' +
        (r.status === 'failed' ? call() + h.btn({ label: 'Try again', act: 'sos-send', variant: 'secondary', block: true, elId: 'sos-retry' }) + h.btn({ label: 'Find help on the map', act: 'map-focus', value: k.go, variant: 'quiet', block: true })
          : ended(r) ? h.btn({ label: 'Done', act: 'close-sheet', variant: 'primary', block: true, elId: 'sos-done' }) + h.btn({ label: 'Send a new report', act: 'sos-new', variant: 'quiet', block: true })
          : r.status === 'sending' ? call()
          : call() + h.btn({ label: k.go === 'medical' ? 'Show the Medical Point on the map' : 'Show the Help Desk on the map', act: 'map-focus', value: k.go, variant: 'secondary', block: true }) + h.btn({ label: 'I’m safe now', act: 'sos-safe', variant: 'quiet', block: true, elId: 'sos-safe' })) + '</div>';
    }
    if (sh.step === 'detail') {
      k = kind(S.sos.kind);
      return '<h2 class="sheet__title">' + esc(name(k, S)) + '</h2>' + (k.id === 'danger' ? '<p class="sheet__line">Move away first. If anyone is in danger, call 112 before you send this.</p>' + call() : '') +
        '<h3 class="sosh">Where are you?</h3><div class="chips chips--wrap sosplaces" id="sos-places">' + places(S).map(function (p) { return '<button type="button" class="chip' + (S.sos.place === p ? ' is-on' : '') + '" data-act="sos-place" data-value="' + esc(p) + '" aria-pressed="' + (S.sos.place === p) + '">' + esc(p) + '</button>'; }).join('') + '</div>' +
        '<label class="sosh" for="sos-note">Anything that helps them find you (optional)</label><textarea class="sosnote" id="sos-note" rows="2" maxlength="200" data-own placeholder="Left of the stage, red jacket">' + esc(S.sos.note) + '</textarea>' +
        '<div class="sheet__actions">' + h.btn({ label: S.sos.place ? 'Send to the control room' : 'Choose where you are', act: 'sos-send', variant: 'primary', block: true, disabled: !S.sos.place, elId: 'sos-send' }) + h.btn({ label: 'Back', act: 'sos-back', variant: 'quiet', block: true, elId: 'sos-back' }) + '</div>' +
        h.fineprint('Your name isn’t sent. The team sees what happened, where, your note' + (L.isMinor(S) ? ', and that you’re under 18.' : '.'));
    }
    return '<h2 class="sheet__title">What’s happening?</h2><p class="sheet__line">In danger right now? Call 112 first.</p>' + call() +
      '<div class="options soskinds" id="sos-kinds">' + KINDS.map(function (x) { return '<button type="button" class="soskind" data-act="sos-kind" data-value="' + x.id + '"><span aria-hidden="true">' + icon(x.icon) + '</span><b>' + esc(name(x, S)) + '</b>' + icon('chevron-right') + '</button>'; }).join('') + '</div>' +
      h.fineprint('Goes to the festival’s control room: medical, security and the help team.');
  };

  function ask(path, body) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 5000);
    return fetch(BASE + path, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, signal: c.signal, cache: 'no-store' })
      .then(function (r) { clearTimeout(t); if (!r.ok) { var e = new Error('http'); e.status = r.status; throw e; } return r.json(); }, function (e) { clearTimeout(t); throw e; });
  }
  function take(ctx, owner, x) {      /* the control room's latest word on this report */
    if (ctx.S !== owner) return; var r = owner.sos.report; if (!r || r.id !== x.id) return;
    var was = r.status, was112 = r.called112; r.status = x.status; r.team = x.team; r.called112 = x.called112;
    if (was === r.status && was112 === r.called112) return;
    if (!(owner.sheet && owner.sheet.id === 'sos')) ctx.toast(r.called112 && !was112 ? 'The control room has called 112' : STATE[r.status].t, false, 'shield');
    ctx.render();
  }
  function send(ctx) {
    var S = ctx.S, q = S.sos, again = q.report && q.report.status === 'failed' ? q.report : null;
    if (!again && !(kind(q.kind) && q.place)) return;
    if (again ? false : active(S)) return;
    var r = again || { kind: q.kind, place: q.place, note: q.note.trim(), key: Date.now().toString(36) + Math.random().toString(36).slice(2, 10) };
    r.status = 'sending'; q.report = r; S.sheet = { id: 'sos', step: 'status' };
    ask('', { key: r.key, festival: S.festival, u18: L.isMinor(S), kind: r.kind, place: r.place, note: r.note }).then(function (x) {
      r.id = x.id; r.code = x.code; r.status = x.status; q.kind = null; q.place = null; q.note = ''; if (ctx.S === S) ctx.render();
    }, function () { r.status = 'failed'; if (ctx.S === S) ctx.render(); });
  }

  var baseMe = V.pages.me;
  V.pages.me = function (S) {
    var html = baseMe(S), at = html.lastIndexOf('<button type="button" class="btn btn--quiet btn--block" id="signout-btn"');
    return at < 0 ? html + row(S) : html.slice(0, at) + row(S) + html.slice(at);
  };
  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
    id: 'sos',
    initState: function (S) { S.sos = { kind: null, place: null, note: '', report: null }; },
    attach: function (ctx) {
      ctx.root.addEventListener('input', function (e) { if (e.target && e.target.id === 'sos-note') ctx.S.sos.note = String(e.target.value).slice(0, 200); });
      setInterval(function () {
        var S = ctx.S, r = active(S); if (!r || !r.id) return;
        ask('/' + r.id).then(function (x) { take(ctx, S, x); }, function (e) { if (e && e.status === 404) take(ctx, S, { id: r.id, status: 'resolved' }); });
      }, POLL);
    },
    actions: {
      'open-sos': function (p, c) { if (c.S.mode !== 'in') return; c.S.sheet = { id: 'sos', step: active(c.S) ? 'status' : 'pick' }; },
      'sos-kind': function (p, c) { if (!kind(p.value)) return; c.S.sos.kind = p.value; c.S.sheet = { id: 'sos', step: 'detail' }; },
      'sos-place': function (p, c) { if (places(c.S).indexOf(p.value) >= 0) c.S.sos.place = p.value; },
      'sos-back': function (p, c) { var sh = c.S.sheet; if (sh && sh.id === 'sos') c.S.sheet = { id: 'sos', step: sh.step === '112' ? sh.from || 'pick' : 'pick' }; },
      'sos-112': function (p, c) { var sh = c.S.sheet; c.S.sheet = { id: 'sos', step: '112', from: sh && sh.id === 'sos' ? sh.step : 'pick' }; },
      'sos-new': function (p, c) { c.S.sos = { kind: null, place: null, note: '', report: null }; c.S.sheet = { id: 'sos', step: 'pick' }; },
      'sos-send': function (p, c) { send(c); },
      'sos-safe': function (p, c) {
        var S = c.S, r = active(S); if (!r || !r.id) return;
        ask('/' + r.id + '/safe', {}).then(function (x) { take(c, S, x); }, function () { c.toast('Not sent. Check your connection and try again'); c.render(); });
      }
    }
  });
})();
