/* assets/app_logic.js — BANDA V10 · the shared rules as pure functions
   V10 (V10_wiring_engine): headliners(day) · useFestival(id, age) / festivalInUse() (NIBIRU mode stands on its own days and sets: D.fest) · stagesOn() ·
   S.goingBy / S.festBy (what belongs to one festival) · S.story is opaque (the studio's own fields; seeded with the six layers on) · storyFacts().group / groupSize.
   What a person reads says Group, Groups, Group Match; the identifiers below (crewMatch, myCrew, rankCrews, S.discover.crews) keep their V9 names.
   V9 · the shared rules as pure functions (V8_swipe_and_pass added: tierState, the tile fields of rewardOf, passLine, S.claimed / S.perks).
   V9 section 9 (amendments): arcadeCredit pays a game flagged `once` (Spin Chaos) its first round of the day only (A9) · storyFacts().printed (A16) · S.discover.reported (A12).
   V9 (V9_discover_gate_wire): discoverState (the consent gate: 'minor' | 'gate' | 'open') · storyFacts (what the Night Story studio is told) · arcadeCredit (a game pays
   its XP once a day) · arcadeById · S.discoverOptIn · S.discover.consent / gateHint · S.story = { shots, style, captions, stats, played } · S.games.arcade · no prefs.visible.
   V8 wave 2 (V8_apply_app_reviews): calLayout().note · meetupFor prefers the headliner · helloFor · unreadCount · radarSpots · placeLine for an Under 18 band ·
   placeLocked · topupTotal · storyDay · S.faq · S.discover.hinted.
   window.V6_LOGIC reads window.V6_DATA and nothing else: no DOM, no state, no timers. The views, the engine, the map and the director's tests
   all call these, so the Calendar layout, the Crew Match numbers, who Discover shows and what an Under 18 band may do are the same everywhere.

   TIME. A festival day runs from the afternoon into the next morning. "Festival minutes" = minutes after 00:00 of that day, where a clock time
   before noon belongs to the night before: 23:00 -> 1380 · 00:30 -> 1470 · 03:15 -> 1635.

   PROFILE. Several functions take a profile = { going: [set ids], hobbies: [hobby ids], gender: 'm' | 'f', show: 'women' | 'men' | 'both',
   age: 'adult' | 'minor' }. The engine's state object S has exactly these fields, so S itself can be passed. */
(function () {
  'use strict';
  var D = window.V6_DATA;
  if (!D) return;

  var CAL_HOUR_PX = 72;                 /* Calendar: one hour is 72 px tall (the stylesheet draws the hour lines from the inline tops) */
  var CAL_GAP_MIN = 30;                 /* a free stretch of 30 min or more gets the quiet "… free" line */

  function has(list, x) { return !!list && list.indexOf(x) >= 0; }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(n, lo, hi) { return n < lo ? lo : n > hi ? hi : n; }
  function shared(a, b) { return (a || []).filter(function (x) { return has(b, x); }); }
  function listWords(names) {           /* ['A'] -> 'A' · ['A','B'] -> 'A and B' · ['A','B','C'] -> 'A, B and C' */
    if (names.length <= 1) return names.join('');
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }

  /* ---------- time ---------- */
  function fm(t) { var p = String(t).split(':'), m = Number(p[0]) * 60 + Number(p[1]); return m < 720 ? m + 1440 : m; }
  function hhmm(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); }
  /* 45 -> "45 min" · 60 -> "1h" · 75 -> "1h 15m" */
  function dur(mins) { var h = Math.floor(mins / 60), m = mins % 60; return h ? h + 'h' + (m ? ' ' + m + 'm' : '') : m + ' min'; }
  function from(s) { return fm(s.time); }
  function to(s) { return fm(s.end); }
  function slot(s) { return s.time + '–' + s.end; }

  /* ---------- lookups ---------- */
  function setById(id) { return byId(D.sets, id); }
  function stageById(id) { return byId(D.stages, id); }
  function dayById(id) { return byId(D.days, id); }
  function markerById(id) { return byId(D.map.markers, id); }
  function tierById(id) { return byId(D.tiers, id) || D.tiers[0]; }
  function personById(id) { return byId(D.people, id); }
  function crewById(id) { return byId(D.crews, id); }
  function fest(id) { return D.festivals[id] || D.festivals.bp; }
  /* The stage's name in the current skin: NIBIRU mode shows the resort's own venue name when the stage has one. */
  function stageName(stageId, festival) {
    var s = stageById(stageId); if (!s) return '';
    return festival === 'nb' && s.nb && s.nb.name ? s.nb.name : s.name;
  }
  function setsOfDay(day) { return D.sets.filter(function (s) { return s.day === day; }); }      /* D.sets is already in time order */
  /* Lineup · Schedule. f = { day, stage: 'all' | stage id, hour: 'all' | hours[].id }. A set matches an hour bucket while it is playing inside it. */
  function filterSets(f) {
    var h = f.hour && f.hour !== 'all' ? byId(D.hours, f.hour) : null;
    return setsOfDay(f.day).filter(function (s) {
      if (f.stage && f.stage !== 'all' && s.stageId !== f.stage) return false;
      if (h && !(from(s) < h.to && to(s) > h.from)) return false;
      return true;
    });
  }
  /* V10 · the day's headliners in playing order (at most four are flagged per day); a day that flags none gets its latest set, so a day with sets always has one. */
  function headliners(day) {
    var all = setsOfDay(day), list = all.filter(function (s) { return s.headliner; });
    return list.length ? list : all.slice(-1);
  }
  /* The day's top headliner: the last of them. null only when the day has no set at all. */
  function headliner(day) {
    var list = headliners(day);
    return list.length ? list[list.length - 1] : null;
  }
  /* V10 · the stages that have at least one set in the festival on screen (the stage filter lists only these). */
  function stagesOn() { return D.stages.filter(function (st) { return D.sets.some(function (s) { return s.stageId === st.id; }); }); }

  /* V10 · NIBIRU MODE HAS ITS OWN DATES (contract V10 7.2). useFestival(id, age) repoints D.days, D.sets, D.today, D.now, D.plan, D.edition, D.story.night, the going
     list of every friend, person and group, and the copy lines that name an act or a date, to that festival's (D.fest[id], built at the end of app_data.js).
     Every rule above and below keeps reading D.sets and D.days, so it stays correct in both festivals. age 'minor' leaves out the sets of a venue flagged
     adultVenue (NIBIRU's beer garden) and gives that stage its neutral name. Idempotent. Returns the festival id in use. */
  var festNow = { id: 'bp', age: 'adult' };
  function useFestival(id, age) {
    var F = D.fest, minor = age === 'minor';
    id = id === 'nb' ? 'nb' : 'bp';
    if (!F || !F[id]) return 'bp';
    if (window.V11_FEST) window.V11_FEST.before();
    var f = F[id];
    D.days = f.days; D.today = f.today; D.now = f.now; D.plan = f.plan; D.edition = f.edition; D.story.night = f.story;
    D.sets = minor ? (f.setsMinor || (f.setsMinor = f.sets.filter(function (s) { return !s.adultVenue; }))) : f.sets;
    [D.myCrew, D.minorCrew].forEach(function (c) { c.members.forEach(function (m) { var g = f.going['friend:' + m.id]; if (g) m.going = g; }); });
    D.people.forEach(function (p) { var g = f.going['person:' + p.id]; if (g) p.going = g; });
    D.crews.forEach(function (c) { var g = f.going['group:' + c.id]; if (g) c.going = g; if (f.genres && f.genres[c.id]) c.genres = f.genres[c.id]; });
    Object.keys(f.copy || {}).forEach(function (path) { var w = F.walk(path); if (w) w.holder[w.key] = f.copy[path]; });
    /* V10 fix A-08 · the lines an Under 18 band reads without rule-11 words (pass lines, four Info pages): D.fest.ageCopy = { minor: { path: text }, adult: { … } },
       applied with the band, so every reader of tier.line / tier.short / a page block is right whatever view prints it. Not per festival: these describe Beach, Please!. */
    var AC = F.ageCopy;
    if (AC && AC.minor) Object.keys(AC.minor).forEach(function (path) { var w = F.walk(path), src = minor ? AC.minor : AC.adult; if (w && src && src[path] != null) w.holder[w.key] = src[path]; });
    D.stages.forEach(function (st) {
      if (!st.nb || !st.nb.minorName) return;
      if (!st.nb.adultName) st.nb.adultName = st.nb.name;
      st.nb.name = minor ? st.nb.minorName : st.nb.adultName;
      D.map.markers.forEach(function (m) { if (m.stageId === st.id && m.nb) m.nb.name = st.nb.name; });
    });
    festNow = { id: id, age: minor ? 'minor' : 'adult' };
    if (window.V11_FEST) window.V11_FEST.after(id, minor);
    return id;
  }
  function festivalInUse() { return { id: festNow.id, age: festNow.age }; }
  /* V10 fix pass (amendments A18, A19; items A-04b, A-06b, A-08) · four small helpers the views and the lineup module call when they exist.
     timeLabel(set): the hour as printed; an estimated hour (timeVerified === false) carries a leading "~". timeAria(set): the same for a screen reader.
     passDates() / passDays(): passes are a Beach, Please! product in BOTH modes, so their dates and day count never follow the festival on screen.
     tierLine(tier, S, key): a pass line ('line' by default, or 'short') without bar wording on an Under 18 band. */
  function timeLabel(set) { return set && set.time ? (set.timeVerified === false ? '~' : '') + set.time : ''; }
  function timeAria(set) { return set && set.time ? (set.timeVerified === false ? 'about ' + set.time + ', estimated' : set.time) : ''; }
  function passFest() { return (D.fest && D.fest.bp) || { edition: D.edition, days: D.days }; }
  function passDates() { if (D.passInfo) return D.passInfo.dates; var e = passFest().edition || {}; return e.dates || fest('bp').dates || ''; }
  function passDays() { return (passFest().days || []).length; }
  function tierLine(tier, S, key) {
    if (!tier) return '';
    key = key === 'short' ? 'short' : 'line';
    return (isMinor(S) && tier.minor && tier.minor[key]) || tier[key] || '';
  }
  function goingOfDay(going, day) { return setsOfDay(day).filter(function (s) { return has(going, s.id); }); }
  function defaultPlan(age) { return (age === 'minor' ? D.plan.minor : D.plan.adult).slice(); }

  /* ---------- age band ---------- */
  function isMinor(p) { return !!p && p.age === 'minor'; }
  /* May this band use a feature? 'discover' and 'strangers' (chats with people outside your own crew) are 18+ only; 'buy' needs a guardian's approval
     on an Under 18 band (the engine shows "Ask guardian" and approves it after a moment); everything else is open to everyone. */
  function can(p, feature) {
    if (!isMinor(p)) return true;
    return !(feature === 'discover' || feature === 'strangers' || feature === 'buy');
  }
  function me(p) { return isMinor(p) ? D.me.minor : D.me.adult; }
  /* V10 (amendment A7) · ONE SOURCE OF TRUTH FOR "MY GROUP": S.group, when the groups module keeps one ({ name, vibe, members: [ids], ready }). The answer then
     carries its name, its vibe as the first tag, and you plus each member id resolved from the seeded friends of this age band or window.V10_GROUPS.person(id)
     (an id nobody knows is skipped). Without S.group it is the seeded group, as in V9. Everything below (friends on a set row, visibleCrew, the matched
     sheet's count, the Chats card, the story's group fact, Me) reads this. */
  function seededCrew(p) { return isMinor(p) ? D.minorCrew : D.myCrew; }
  function myCrew(p) {
    var base = seededCrew(p), g = p && p.group;
    if (!g || !Array.isArray(g.members)) return base;
    var G = window.V10_GROUPS, members = [base.members[0]], seen = { me: true };
    g.members.forEach(function (id) {
      if (seen[id]) return;
      var m = byId(base.members, id);
      if (!m && G && typeof G.person === 'function') {
        try { m = G.person(id) || null; } catch (e) { m = null; }
        /* amendment A17 (item S-3b) · a friend added by wristband has NOT turned Discover on: the `discover` of the groups module's person travels with the
           member, and a pool person who says nothing counts as off. visibleCrew (the Group Match chat and its head count) then leaves them out. */
        if (m && m.kind === 'pool' && m.discover !== true && m.discover !== false) { var c = {}, k; for (k in m) if (Object.prototype.hasOwnProperty.call(m, k)) c[k] = m[k]; c.discover = false; m = c; }
      }
      if (m && m.id && m.id !== 'me') { seen[id] = true; members.push(m); }
    });
    var vibe = typeof g.vibe === 'string' && g.vibe ? g.vibe : null;
    return { id: base.id, name: g.name || base.name, home: base.home, tags: (vibe ? [vibe] : []).concat(base.tags.filter(function (t) { return t !== vibe; })), members: members };
  }
  /* V9 · consent is personal: the members of your own crew who turned Discover on (you, once you did, and every friend not marked `discover: false`).
     Only they are part of a Crew Match and of the group chat it opens. hiddenFriends = the ones who stay out. */
  function visibleCrew(p) { return myCrew(p).members.filter(function (m) { return m.id === 'me' || m.discover !== false; }); }
  function hiddenFriends(p) { return myCrew(p).members.filter(function (m) { return m.id !== 'me' && m.discover === false; }); }
  function myAvatar(p) { var m = me(p); return m.avatars ? (p && p.gender === 'f' ? m.avatars.f : m.avatars.m) : null; }

  /* ---------- CALENDAR: one day of your Going sets on an hour grid ----------
     calLayout(day, going) -> {
       day, count, overlaps (number of overlap groups), summary ("3 sets · 1 overlap" | "1 set" | ""),
       gridFrom, gridTo (festival minutes, whole hours), height (px),
       hours:  [{ label: "22:00", top }],
       blocks: [{ set, top, height, col (1-based), cols (columns in its group), overlap: true | false, with: [artist names it overlaps] }],
       gaps:   [{ top, height, minutes, label: "1h 15m free" }],
       note:   null | { a, b, minutes } (the first two sets that play at the same time and for how long they do) }
     Overlapping sets share the time row side by side: each takes one column of its group. Nothing else is ever placed in the grid. */
  function calLayout(day, going) {
    var mine = goingOfDay(going, day);
    var out = { day: day, count: mine.length, overlaps: 0, summary: '', gridFrom: 0, gridTo: 0, height: 0, hours: [], blocks: [], gaps: [], note: null };
    if (!mine.length) return out;
    var k = CAL_HOUR_PX / 60;
    var lo = Math.min.apply(null, mine.map(from)), hi = Math.max.apply(null, mine.map(to));
    out.gridFrom = Math.floor(lo / 60) * 60; out.gridTo = Math.ceil(hi / 60) * 60;
    out.height = Math.round((out.gridTo - out.gridFrom) * k);
    for (var h = out.gridFrom; h <= out.gridTo; h += 60) out.hours.push({ label: hhmm(h), top: Math.round((h - out.gridFrom) * k) });
    /* groups of sets that touch in time */
    var groups = [], cur = null;
    mine.forEach(function (s) {
      if (cur && from(s) < cur.to) { cur.sets.push(s); cur.to = Math.max(cur.to, to(s)); }
      else { cur = { sets: [s], from: from(s), to: to(s) }; groups.push(cur); }
    });
    groups.forEach(function (g, gi) {
      var colEnds = [];                                        /* greedy column packing inside the group */
      var placed = g.sets.map(function (s) {
        var c = 0; while (c < colEnds.length && colEnds[c] > from(s)) c++;
        colEnds[c] = to(s); return { set: s, col: c + 1 };
      });
      var cols = colEnds.length;
      if (cols > 1) out.overlaps += 1;
      if (cols > 1 && !out.note) {
        g.sets.some(function (a, i) {
          return g.sets.slice(i + 1).some(function (b) {
            var m = Math.min(to(a), to(b)) - Math.max(from(a), from(b));
            if (m > 0) out.note = { a: a.artist, b: b.artist, minutes: m };
            return m > 0;
          });
        });
      }
      placed.forEach(function (p) {
        var others = g.sets.filter(function (o) { return o !== p.set && from(o) < to(p.set) && to(o) > from(p.set); });
        out.blocks.push({ set: p.set, top: Math.round((from(p.set) - out.gridFrom) * k), height: Math.max(40, Math.round((to(p.set) - from(p.set)) * k) - 4),
          col: p.col, cols: cols, overlap: others.length > 0, with: others.map(function (o) { return o.artist; }) });
      });
      var next = groups[gi + 1];
      if (next && next.from - g.to >= CAL_GAP_MIN) {
        out.gaps.push({ top: Math.round((g.to - out.gridFrom) * k), height: Math.round((next.from - g.to) * k), minutes: next.from - g.to, label: dur(next.from - g.to) + ' free' });
      }
    });
    var parts = [mine.length + (mine.length === 1 ? ' set' : ' sets')];
    if (out.overlaps) parts.push(out.overlaps + (out.overlaps === 1 ? ' overlap' : ' overlaps'));
    out.summary = parts.join(' · ');
    return out;
  }
  /* The day Calendar opens on: today when today has a Going set, else the next day that has one, else today. */
  function defaultCalDay(going) {
    var ids = D.days.map(function (d) { return d.id; }), t = ids.indexOf(D.today), i;
    for (i = t; i < ids.length; i++) if (goingOfDay(going, ids[i]).length) return ids[i];
    for (i = 0; i < t; i++) if (goingOfDay(going, ids[i]).length) return ids[i];
    return D.today;
  }
  /* Friends (your crew's members, never you) who saved this set. */
  function friendsGoing(setId, p) { return myCrew(p).members.filter(function (m) { return m.id !== 'me' && has(m.going, setId); }); }
  function friendsLine(setId, p) {
    var f = friendsGoing(setId, p); if (!f.length) return '';
    var names = f.map(function (m) { return m.name; });
    return names.length > 2 ? names[0] + ' and ' + (names.length - 1) + ' friends are going' : listWords(names) + (names.length === 1 ? ' is going' : ' are going');
  }

  /* ---------- DISCOVER · PEOPLE ---------- */
  /* The opposite-sex default that follows the Male | Female toggle above the phone. */
  function showDefault(gender) { return gender === 'f' ? 'men' : 'women'; }
  function showLabel(show) { return show === 'men' ? 'Men' : show === 'both' ? 'Everyone' : 'Women'; }
  function wants(show, person) { return show === 'both' || (show === 'women' ? person.gender === 'female' : person.gender === 'male'); }
  function sharedSets(person, going) { return shared(person.going, going).map(setById).filter(Boolean); }
  /* The sets you share with a person in the order they are played (the chips on a person card, the match sheet, the suggested first message). */
  function sharedInOrder(person, going) {
    return sharedSets(person, going).slice().sort(function (a, b) { return D.sets.indexOf(a) - D.sets.indexOf(b); });
  }
  /* "Also going to Yeat and Travis Scott" · "" when nothing is shared */
  function sharedLine(person, going) {
    var s = sharedSets(person, going); if (!s.length) return '';
    return 'Also going to ' + listWords(s.slice(0, 2).map(function (x) { return x.artist; }));
  }
  /* The People deck: only the sexes `show` allows, most shared sets first (ties keep data order), people already passed or liked removed. */
  function peopleFor(p, seen) {
    return D.people.filter(function (x) { return wants(p.show, x) && !has(seen, x.id); })
      .map(function (x, i) { return { x: x, n: sharedSets(x, p.going).length, i: i }; })
      .sort(function (a, b) { return b.n - a.n || a.i - b.i; })
      .map(function (o) { return o.x; });
  }
  /* Discover opens once two sets are saved (any day). */
  function discoverReady(p) { return (p.going || []).length >= D.discover.minSets; }
  /* V9 · THE CONSENT GATE. 'minor' = an Under 18 band (friends by code; never an opt-in) · 'gate' = 18+ and not opted in: nobody can see or swipe you, and you
     see nobody · 'open' = you ticked the box and pressed the button (S.discoverOptIn). Everything stranger-facing asks this, never S.discoverOptIn alone. */
  function discoverState(S) {
    if (isMinor(S)) return 'minor';
    return S && S.discoverOptIn === true ? 'open' : 'gate';
  }

  /* ---------- CREW MATCH ---------- */
  function myGenres(going) {
    var g = [];
    (going || []).forEach(function (id) { var s = setById(id); if (s && s.genre && !has(g, s.genre)) g.push(s.genre); });
    return g;
  }
  function hobbyLabel(id) { var h = byId(D.hobbies, id); return h ? h.label : id; }
  /* -> { pct (20–98), sets [set], hobbies [ids], genres [names], tags [names], reasons [{ icon, text }] (most telling first, at most 3), line } */
  function crewMatch(p, crew) {
    var M = D.match;
    var sets = shared(crew.going, p.going).map(setById).filter(Boolean);
    var hobbies = shared(crew.hobbies, p.hobbies);
    var genres = shared(crew.genres, myGenres(p.going));
    var tags = shared(crew.tags, myCrew(p).tags);
    var pct = M.base + M.perSet * Math.min(sets.length, M.maxSets) + M.perHobby * Math.min(hobbies.length, M.maxHobbies) +
              M.perGenre * Math.min(genres.length, M.maxGenres) + M.perTag * Math.min(tags.length, M.maxTags);
    pct = clamp(Math.round(pct), M.min, M.max);
    var reasons = [];
    if (sets.length) reasons.push({ icon: 'music', text: sets.length + (sets.length === 1 ? ' set' : ' sets') + ' in common: ' + listWords(sets.slice(0, 3).map(function (s) { return s.artist; })) });
    if (hobbies.length) reasons.push({ icon: 'spark', text: 'You all like ' + listWords(hobbies.slice(0, 3).map(hobbyLabel)) });
    if (genres.length) reasons.push({ icon: 'wave', text: 'Same sound: ' + listWords(genres.slice(0, 3)) });
    if (tags.length && reasons.length < 3) reasons.push({ icon: 'users', text: 'Same style: ' + listWords(tags.slice(0, 2)) });
    if (!reasons.length) reasons.push({ icon: 'info', text: 'Nothing in common yet' });
    var bits = [];
    if (sets.length) bits.push(sets.length + (sets.length === 1 ? ' set' : ' sets') + ' in common');
    if (hobbies.length) bits.push(hobbies.slice(0, 2).map(hobbyLabel).join(', '));
    return { pct: pct, sets: sets, hobbies: hobbies, genres: genres, tags: tags, reasons: reasons.slice(0, 3),
             line: bits.length ? bits.join(' · ') : 'Different taste, new stories' };
  }
  /* The Crews list: every crew that is not seeded (a crew you matched before the demo starts), best match first (ties keep data order). -> [{ crew, match }] */
  function rankCrews(p) {
    return D.crews.filter(function (c) { return !c.seeded; }).map(function (c, i) { return { crew: c, match: crewMatch(p, c), i: i }; })
      .sort(function (a, b) { return b.match.pct - a.match.pct || a.i - b.i; });
  }
  /* Does that crew say yes when you send a match? They do from D.match.accept upward. */
  function crewAccepts(p, crew) { return crewMatch(p, crew).pct >= D.match.accept; }

  /* ---------- BATTLE PASS ---------- */
  /* -> { level (0–8), xp, next: level object | null, into (xp inside this level), need (xp of this step), left, pct (0–100) } */
  function levelOf(xp) {
    var L = D.pass.levels, level = 0, i;
    for (i = 0; i < L.length; i++) if (xp >= L[i].xp) level = L[i].level;
    var prev = level ? L[level - 1].xp : 0, next = L[level] || null;
    var need = next ? next.xp - prev : 0, into = next ? xp - prev : 0;
    return { level: level, xp: xp, next: next, into: into, need: need, left: next ? next.xp - xp : 0, pct: next ? Math.round(into / need * 100) : 100 };
  }
  /* A level's reward as this band sees it (Under 18 bands get the `minor` variant: never alcohol, never a bar).
     -> { title, line, lei, short (the tile name), icon } */
  function rewardOf(levelObj, p) {
    var m = isMinor(p) && levelObj.minor ? levelObj.minor : levelObj;
    return { title: m.title || levelObj.title, line: m.line || levelObj.line, lei: levelObj.lei || 0,
             short: m.short || levelObj.short || m.title || levelObj.title, icon: m.icon || levelObj.icon || 'gift' };
  }
  function passLevel(level) { return D.pass.levels[Number(level) - 1] || null; }
  /* V8 · one tile of the reward rail: 'claimed' · 'ready' (reached, not claimed) · 'next' (the first level not reached) · 'locked'. */
  function tierState(level, S) {
    var n = Number(level), cur = levelOf(S.xp).level;
    if (has(S.claimed, n)) return 'claimed';
    if (n <= cur) return 'ready';
    return n === cur + 1 ? 'next' : 'locked';
  }
  /* The levels whose reward waits for a tap, lowest first. */
  function readyTiers(S) { return D.pass.levels.filter(function (x) { return tierState(x.level, S) === 'ready'; }).map(function (x) { return x.level; }); }
  /* The claimed levels whose reward is a perk (not lei), in ladder order: the seed of S.perks. */
  function perksOf(claimed) { return (claimed || []).filter(function (n) { var x = passLevel(n); return !!x && !x.lei; }); }
  /* Is a task done? Tasks with `when` follow the state; the others are in S.tasksDone. */
  function taskDone(task, S) {
    if (task.when === 'going2') return (S.going || []).length >= 2 || has(S.tasksDone, task.id);
    return has(S.tasksDone, task.id);
  }

  /* ---------- MAP helpers ---------- */
  function walkMin(marker, origin) {
    var o = origin || D.map.you, dx = marker.x - o.x, dy = marker.y - o.y;
    return Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy) * 1.25 / D.map.walkSpeed));
  }
  function markerName(marker, festival) { return festival === 'nb' && marker.nb && marker.nb.name ? marker.nb.name : marker.name; }
  function catOf(id) { return byId(D.map.cats, id); }
  /* Today on one stage, relative to the status-bar clock: { now: set | null, next: set | null } */
  function stageNowNext(stageId) {
    var t = fm(D.now), list = setsOfDay(D.today).filter(function (s) { return s.stageId === stageId; });
    var now = null, rest = [];
    list.forEach(function (s) { if (from(s) <= t && to(s) > t) now = s; else if (from(s) > t) rest.push(s); });
    return { now: now, next: rest[0] || null };
  }
  /* ---------- LIVE (V7): what is playing at the status-bar clock ----------
     isLive(set) · liveSets() -> today's sets playing now, in stage order · liveStages() -> their stage ids (the map lights these) ·
     liveLead() -> the one live set a hero may name: the Main Stage's, else the first one; null when nothing plays. */
  function isLive(s) { var t = fm(D.now); return !!s && s.day === D.today && from(s) <= t && to(s) > t; }
  function liveSets() {
    var out = [];
    D.stages.forEach(function (st) { var n = stageNowNext(st.id).now; if (n) out.push(n); });
    return out;
  }
  function liveStages() { return liveSets().map(function (s) { return s.stageId; }); }
  function liveLead() { var l = liveSets(); return l.length ? l[0] : null; }
  /* A service point's queue: reports = { markerId: 'short' | 'busy' | 'long' } from Queue Radar override the starting level. null when it has none. */
  function queueOf(marker, reports) {
    var level = (reports && reports[marker.id]) || marker.queue;
    if (!level) return null;
    var Q = D.games.radar.levels[level];
    return { level: level, label: Q.label, wait: Q.wait, about: Q.about, min: Q.min, reported: !!(reports && reports[marker.id]) };
  }
  /* Queue Radar's spots for this band, shortest wait first (ties: the nearer one). An Under 18 band never gets a bar: a food spot takes its place. */
  function radarSpots(p, reports) {
    var ids = D.games.radar.spots.slice();
    if (isMinor(p)) {
      var spare = D.map.markers.filter(function (m) { return m.kind === 'food' && m.queue && !has(ids, m.id) && !/beer|bar/i.test(m.name); });
      ids = ids.map(function (id) { var m = markerById(id); if (m && m.kind !== 'bar') return id; var s = spare.shift(); return s ? s.id : null; }).filter(Boolean);
    }
    return ids.map(markerById).filter(Boolean).map(function (m, i) { return { m: m, q: queueOf(m, reports), i: i }; }).filter(function (o) { return !!o.q; })
      .sort(function (a, b) { return a.q.min - b.q.min || walkMin(a.m) - walkMin(b.m) || a.i - b.i; })
      .map(function (o) { return o.m; });
  }
  /* A place this pass does not open (VIP Platform, VIP Bar, Bathrooms · VIP Platform, Golden Circle). */
  function placeLocked(marker, S) { return !!marker && !!marker.needs && !has(tierById(S.tier).rights, marker.needs); }
  /* The one line under a place's name in its sheet. */
  function placeLine(marker, festival, reports) {
    if (marker.cat === 'stage' && marker.stageId) {
      var nn = stageNowNext(marker.stageId);
      if (nn.now) return 'Now: ' + nn.now.artist + (nn.next ? ' · Next: ' + nn.next.artist + ' ' + nn.next.time : '');
      if (nn.next) return 'Next: ' + nn.next.artist + ' at ' + nn.next.time;
      return 'Nothing more today';
    }
    var q = queueOf(marker, reports);
    return q ? q.wait : (marker.line || '');
  }

  /* ---------- CHATS: the one-tap meetup ---------- */
  /* The suggestion offered above the composer: the next set today that you saved (and, for a crew or person chat, that they saved too when there is one),
     met half an hour before at that stage's landmark. -> { setId, place, time, line, marker } */
  function meetupFor(chat, S) {
    var t = fm(D.now), other = chat && chat.withId ? (crewById(chat.withId) || personById(chat.withId)) : null;
    var mine = goingOfDay(S.going, D.today).filter(function (s) { return from(s) > t; });
    var both = other ? mine.filter(function (s) { return has(other.going, s.id); }) : [];
    var hl = headliner(D.today);
    var s = both.filter(function (x) { return !!hl && x.id === hl.id; })[0] || both[0] || mine[0] || hl || setsOfDay(D.today)[0];
    var st = stageById(s.stageId), at = Math.round((from(s) - 30) / 15) * 15;
    return { setId: s.id, place: st.meet.spot, marker: st.meet.marker, time: hhmm(at), line: 'Today ' + hhmm(at) + ' · before ' + s.artist };
  }

  /* The suggested first message of a person chat: about the first set today that you both saved; a general question when there is none. */
  function helloFor(chat, S) {
    var p = chat && chat.kind === 'person' ? personById(chat.withId) : null;
    var s = p ? sharedInOrder(p, S.going).filter(function (x) { return x.day === D.today; })[0] : null;
    return s ? D.chats.helloCta.replace('{artist}', s.artist) : D.chats.helloFallback;
  }
  /* Is there a message of yours in this thread (a text or a meeting point you sent)? */
  function hasOutgoing(chat) { return !!chat && chat.messages.some(function (m) { return m.type === 'out' || (m.type === 'meetup' && m.mine); }); }
  /* How many messages arrived after your last one (the number on an unread row). */
  function unreadCount(chat) {
    var n = 0, i, m;
    for (i = chat.messages.length - 1; i >= 0; i--) {
      m = chat.messages[i];
      if (m.type === 'out' || (m.type === 'meetup' && m.mine)) break;
      if (m.type !== 'system') n++;
    }
    return Math.max(1, n);
  }
  /* The story is of last night: the festival day before today (today itself on the first day). */
  function storyDay() {
    var i = D.days.map(function (d) { return d.id; }).indexOf(D.today);
    return D.days[i > 0 ? i - 1 : 0];
  }

  /* V9 · what the Night Story studio is told (contract V9 3.3). Last night = D.story.night.day (the festival day before today); the artist moment is that night's
     real set D.story.night.set; matches = the person and crew chats that really exist (null on an Under 18 band: no matches line, ever). */
  function storyFacts(S) {
    /* V10 fix A-07 · EXPLICIT FACTS WIN. A festival whose "last night" is not one of the demo days (NIBIRU: today is the first demo day, so last night is
       the real evening before it) states the night in D.story.night.facts = { night, nightLong, artist, stage, artistTime, headliner, headlinerTime };
       whatever it states is used as it stands, the rest is still read from `day` / `set`. */
    var N = D.story.night || {}, X = N.facts || {}, day = dayById(N.day) || storyDay(), F = fest(S.festival), set = setById(N.set) || setsOfDay(day.id)[0] || null, hl = headliner(day.id);
    var crew = myCrew(S), lv = levelOf(S.xp), words = String(day.long).split(' '), month = words[words.length - 1] || '';
    var year = /([0-9]{4})/.exec(D.edition.dates || ''), o = D.map.origin || {};
    var matches = isMinor(S) ? null : (S.chats || []).filter(function (c) { return c.kind === 'person' || c.kind === 'crew'; }).length;
    function stamp(d) { var w = String(d.long).split(' '); return (d.dow + ' ' + d.num + ' ' + String(w[w.length - 1] || '').slice(0, 3)).toUpperCase(); }
    function deg(v, pos, neg) { return Math.abs(Number(v) || 0).toFixed(3) + '°' + (Number(v) < 0 ? neg : pos); }
    return {
      festival: F.name, place: String(F.place || '').split(', ').pop(),
      night: X.night || (day.dow + ' ' + day.num + ' ' + month.slice(0, 3)).toUpperCase(), nightLong: X.nightLong || day.long, year: year ? Number(year[1]) : 2026,
      printed: stamp(dayById(D.today) || day) + ' · ' + D.now,      /* A16 · the app clock: "THU 9 JUL · 18:40" */
      artist: X.artist || (set ? set.artist : ''), stage: X.stage || (set ? stageName(set.stageId, S.festival) : ''), artistTime: X.artistTime || (set ? set.time : ''),
      headliner: X.headliner || X.artist || (hl ? hl.artist : ''), headlinerTime: X.headlinerTime || X.artistTime || (hl ? hl.time : ''),
      sets: N.sets || 0, steps: N.steps || 0, matches: matches, sleepHours: N.sleepHours || 0,
      crew: crew.name, crewSize: crew.members.length, name: me(S).name, level: lv.level, xp: S.xp,
      group: crew.name, groupSize: crew.members.length,      /* V10 · the same two facts under the word people read (myCrew follows S.group, amendment A7) */
      coords: deg(o.lat, 'N', 'S') + ' ' + deg(o.lng, 'E', 'W')
    };
  }
  /* V9 · THE ARCADE. A game pays its XP once a day; a better round pays the difference (contract V9 5.4). Pure: returns the XP to add now.
     The reported XP is held inside the game's own range, so the five games together (Festival Wordle is the fifth) can never pay more than 830 XP a day. */
  function arcadeById(id) { return byId(D.games.arcade || [], id); }
  function arcadeCredit(S, id, xp) {
    var g = arcadeById(id); if (!g) return 0;
    var rec = (S.games && S.games.arcade && S.games.arcade[id]) || null, paid = rec ? rec.paid || 0 : 0;
    var n = clamp(Math.round(Number(xp) || 0), 0, g.xpMax);
    if (g.once && rec && rec.plays > 0) return 0;            /* A9 · a game flagged `once` (Spin Chaos: chance, not skill) pays its first round of the day only */
    return Math.max(0, n - paid);
  }

  /* ---------- money ---------- */
  /* What a top-up of n lei costs with the on-site fee. */
  function topupTotal(n) { return Math.round(n * (100 + (D.topup.feePct || 0)) / 100); }
  function eur(n) { var t = Math.round(n) === n ? String(n) : n.toFixed(2); return D.money === 'lei' ? t + ' lei' : '€' + t; }
  /* The tiers you may upgrade to: dearer ones that keep every right you already hold. */
  function upgradeOptions(fromId) {
    var a = tierById(fromId);
    return D.tiers.filter(function (t) { return t.rank > a.rank && (a.rights || []).every(function (r) { return has(t.rights, r); }); });
  }
  /* What an upgrade costs, in euro: the official price where the shop publishes one (General Access or GA Plus to VIP), otherwise the difference between the
     two pass prices. null when toId is not above fromId. */
  function upgradePrice(fromId, toId) {
    var a = tierById(fromId), b = tierById(toId), off = (D.upgrade.official || {})[b.id];
    if (b.rank <= a.rank) return null;
    if (off && has(off.from, a.id)) return off.price;
    return Math.max(0, b.price - a.price);
  }
  function cartItem(cart) {
    if (!cart) return null;
    var it = cart.kind === 'camping' ? byId(D.camping.items, cart.id) : byId(D.tiers, cart.id);
    return it ? { item: it, qty: cart.qty || 1, total: it.price * (cart.qty || 1) } : null;
  }

  /* ---------- bingo ---------- */
  var BINGO_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  function bingoLines(ticked) {
    var sq = D.games.bingo.squares, out = [];
    BINGO_LINES.forEach(function (line, i) { if (line.every(function (k) { return has(ticked, sq[k].id); })) out.push(i); });
    return out;
  }


  /* ---------- the state object ----------
     initialState({ festival, theme, gender, age, mode, motion }) -> a fresh state S. The engine keeps exactly this shape (see V6_CONTRACT.md, "State").
     mode 'guest' = before the wristband (tab 'home', nothing saved) · mode 'in' = after the scan (tab 'lineup', the saved plan of that age band, your own crew's chat; V9: no stranger chat, Discover not opted in). */
  function initialState(o) {
    o = o || {};
    var age = o.age === 'minor' ? 'minor' : 'adult', gender = o.gender === 'f' ? 'f' : 'm', mode = o.mode === 'in' ? 'in' : 'guest';
    useFestival(o.festival === 'nb' ? 'nb' : 'bp', age);     /* V10 · a fresh state always stands on its own festival's days, sets and plan */
    var SM = window.V10_STORY_MEDIA || window.V9_STORY_MEDIA;
    var fresh = {
      festival: o.festival === 'nb' ? 'nb' : 'bp', theme: o.theme === 'light' ? 'light' : 'dark', gender: gender, age: age,
      motion: o.motion === 'reduced' ? 'reduced' : 'full',     /* V7: 'full' | 'reduced'; the engine seeds it from the system setting, the stage bar toggles it */
      mode: mode, tab: mode === 'in' ? 'lineup' : 'home', page: null, sheet: null, toast: null,
      lineup: { view: 'schedule', day: D.today, stage: 'all', hour: 'all' },
      going: mode === 'in' ? defaultPlan(age) : [],
      hobbies: D.defaults.hobbies.slice(), show: showDefault(gender),
      tier: D.defaults.tier, balance: D.defaults.balance, xp: D.defaults.xp, tasksDone: [], orders: [], pending: null,
      /* V8 · the Battle Pass: the levels whose reward was claimed, the claimed perks in claim order, and the tile that was claimed a moment ago
         ({ tier, lei } while its small celebration plays, else null). Lei arrive only through claim-tier. */
      claimed: (D.defaults.claimed || []).slice(), perks: perksOf(D.defaults.claimed), claimFx: null,
      prefs: { reminders: D.defaults.prefs.reminders },
      /* V9 · the Discover consent: false in EVERY fresh state (scan, Reset, sign-out and sign-in, age switch). Only gate-accept after gate-consent sets it. */
      discoverOptIn: false,
      tickets: { seg: 'pass' }, cart: null,
      map: { filters: D.map.defaultFilters.slice(), selected: null, route: null, tilt: '3d' },
      activities: { pane: 'tasks' }, faq: 0,                  /* V8 wave 2 · the open question of the FAQ page (one at a time; -1 = none) */
      /* V9 · the Night Story: what the user chose in the studio (the studio's onChange copies it in) and whether it has played to its finale once */
      /* V10 · the studio's state is opaque to the app (7.4): the seven default moments, the VHS look and the six layers on; the studio's onChange replaces all of it */
      story: { shots: ((SM && SM.defaults) || D.story.defaults || []).slice(), style: 'vhs', look: true, grain: true, captions: true, stats: true, stamp: true, logo: true, played: false },
      games: { bet: { picks: {}, locked: false }, lyric: { step: 'start', q: 0, score: 0, picked: null, left: null, last: null }, bingo: { ticked: D.defaults.bingo.slice() }, radar: { reports: {} },
               arcade: {} },                                  /* V9 · { <id>: { plays, best, paid, rank } } of today */
      /* hinted: the deck's first-time nudge has played · V9: consent = the gate's box is ticked · gateHint = the button was pressed without the tick */
      discover: { pane: 'people', seen: [], liked: [], crews: {}, hinted: false, consent: false, gateHint: false, reported: [] },      /* reported: people you hid and reported; they never come back to your deck */
      chats: mode === 'in' ? JSON.parse(JSON.stringify(age === 'minor' ? D.seedChats.minor : D.seedChats.adult)) : []
    };
    /* V10 · the Going list is kept PER FESTIVAL: goingBy[<festival>] is the very array S.going points at while that festival is on screen. festBy holds what
       else belongs to one festival's social life while the other is on screen ({ chats, seen, liked, crews, reported }); the engine swaps both on set-festival. */
    fresh.goingBy = {}; fresh.goingBy[fresh.festival] = fresh.going;
    fresh.festBy = {};
    /* V10 SEAM · every registered extension adds its own fields to the fresh state (contract V10 section 2). Pure: no DOM, no timers. */
    var ext = (window.V10_EXT && window.V10_EXT.list) || [];
    ext.forEach(function (x) { if (x && typeof x.initState === 'function') { try { x.initState(fresh, o); } catch (e) { /* an extension never breaks the state */ } } });
    return fresh;
  }

  window.V6_LOGIC = {
    initialState: initialState,
    CAL_HOUR_PX: CAL_HOUR_PX, CAL_GAP_MIN: CAL_GAP_MIN,
    has: has, byId: byId, listWords: listWords,
    fm: fm, hhmm: hhmm, dur: dur, slot: slot,
    setById: setById, stageById: stageById, dayById: dayById, markerById: markerById, tierById: tierById, personById: personById, crewById: crewById,
    fest: fest, stageName: stageName, setsOfDay: setsOfDay, filterSets: filterSets, headliner: headliner, headliners: headliners, stagesOn: stagesOn, goingOfDay: goingOfDay, defaultPlan: defaultPlan,
    useFestival: useFestival, festivalInUse: festivalInUse, timeLabel: timeLabel, timeAria: timeAria, passDates: passDates, passDays: passDays, tierLine: tierLine,
    isMinor: isMinor, can: can, me: me, myCrew: myCrew, seededCrew: seededCrew, visibleCrew: visibleCrew, hiddenFriends: hiddenFriends, myAvatar: myAvatar,
    calLayout: calLayout, defaultCalDay: defaultCalDay, friendsGoing: friendsGoing, friendsLine: friendsLine,
    showDefault: showDefault, showLabel: showLabel, wants: wants, sharedSets: sharedSets, sharedInOrder: sharedInOrder, sharedLine: sharedLine, peopleFor: peopleFor, discoverReady: discoverReady, discoverState: discoverState,
    myGenres: myGenres, hobbyLabel: hobbyLabel, crewMatch: crewMatch, rankCrews: rankCrews, crewAccepts: crewAccepts,
    levelOf: levelOf, rewardOf: rewardOf, taskDone: taskDone, passLevel: passLevel, tierState: tierState, readyTiers: readyTiers, perksOf: perksOf,
    walkMin: walkMin, markerName: markerName, catOf: catOf, stageNowNext: stageNowNext, queueOf: queueOf, placeLine: placeLine, radarSpots: radarSpots, placeLocked: placeLocked,
    isLive: isLive, liveSets: liveSets, liveStages: liveStages, liveLead: liveLead,
    meetupFor: meetupFor, helloFor: helloFor, hasOutgoing: hasOutgoing, unreadCount: unreadCount, storyDay: storyDay, storyFacts: storyFacts, arcadeById: arcadeById, arcadeCredit: arcadeCredit, topupTotal: topupTotal,
    eur: eur, upgradeOptions: upgradeOptions, upgradePrice: upgradePrice, cartItem: cartItem,
    BINGO_LINES: BINGO_LINES, bingoLines: bingoLines
  };
})();
