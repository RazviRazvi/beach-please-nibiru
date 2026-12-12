/* assets/v10_groups.js — BANDA V10 · Groups, the member detail sheet and Poke, Tap a wristband / Connect (contract V10 section 4). window.V10_GROUPS.
   Loads after both view files and before the engine. It replaces templates by assignment and registers one extension:
     V6_VIEWS.parts.crewsPane      Discover › Groups: the builder until S.group.ready, then the ranked feed
     V6_VIEWS.parts.minorDiscover  the whole Under 18 Discover screen (friends face to face, My group; never a stranger)
     V6_VIEWS.pages.group          the builder as a page (action open-group / group-edit)
     V6_VIEWS.pages.crew           another group's page
     V6_VIEWS.sheets.member        the member detail sheet (Poke, Wave, Add friend)
     V6_VIEWS.sheets.matched       the match confirmation
     V6_VIEWS.sheets.connect       Tap a wristband: three modes (NFC radar, camera QR, code)
   Internal names stay as V9 wrote them (S.discover.crews, .crew classes, data-act="open-crew"); only what a person reads says "group".
   Everything here is simulated: nobody is contacted, no radio is used, no camera is opened.
   State (initState): S.friends [ids] · S.group { name, vibe, members [ids], ready, hint } · S.pokes { '<group id>:<member id>': { n, cool, coolUntil, back } } ·
   S.social { waved: {}, asked: {}, code: { tries, locked, until } }.
   Amendments applied: A4 (mutual connect, the note, the five-tries lock), A5 (two poke strengths), A6 (only people who agreed), A7 (S.group is the
   one source; the seeded friends are read from the data, never through L.myCrew), A8 (score parts 36 / 33 / 30, near-first feed),
   A16 (nobody's profile before they accept: idle -> searching -> asking -> found -> added), A17 (a wristband friend keeps Discover off),
   A20 (the code is BANDA's friend code; nothing is claimed about what the band carries). */
(function () {
  'use strict';
  var W = window, D = W.V6_DATA, L = W.V6_LOGIC, V = W.V6_VIEWS;
  if (!D || !L || !V || !V.h) return;
  var h = V.h, esc = h.esc, icon = h.icon, fmt = h.fmt, btn = h.btn, hdr = h.hdr, on = h.on, has = L.has;
  var ctxRef = null;

  /* =====================================================================================================
     COPY (every word this module shows; nothing here is read from the app's copy that could still say the old word)
     ===================================================================================================== */
  var C = {
    matchLabel: 'Group Match', score: 'Score {n}', meta: '{n} friends · {home}',
    buildKicker: 'Step 1 · before you browse', buildKickerEdit: 'My group', buildTitle: 'Build your group',
    nameLabel: 'Group name', namePh: 'Name your group', vibeLabel: 'Vibe',
    scoreLabel: 'Group score', scoreOf: 'of 99',
    scoreLine: 'You’ll be matched with groups around your score — highest-scoring matches sit at the top.',
    partMembers: 'People', partSets: 'Shared sets', partEnergy: 'Energy',
    membersLabel: 'In the group', you: 'You', removeAria: 'Remove {name}',
    addTitle: 'Add friends', addEmpty: 'Tap a friend’s wristband to add them.', addTap: 'Tap a wristband', addCode: 'Add by code', addAria: 'Add {name} to my group',
    find: 'Find matching groups', browse: 'Browse groups', done: 'Done', hint: 'Add at least one friend first.',
    lockedGate: 'Group Match opens when you unlock Discover.', lockedMinor: 'Group Match with new groups opens at 18.',
    capNote: ' · max {n}', setsLineTheirs: '{sets} saved together · {n} each',
    chip: 'My group · {n}', feedSort: 'Around your score first · highest Group Match on top', feedFar: 'Further from your score',
    scoreLineSolo: 'Your score grows with friends, shared sets and tasks.',
    emptyTitle: 'No more groups for now', emptyLine: 'New groups appear as they save sets.',
    matched: 'Matched', sent: 'Request sent',
    whyTitle: 'Why you match', membersTitle: 'Members', matchCta: 'Match with this group', skipCta: 'Not for us',
    sentLine: 'Request sent. Most groups answer within the hour. We’ll notify you.', chatCta: 'Open group chat',
    seeGroup: 'See the group',
    matchedTitle: 'It’s a match', matchedLine: 'All {n} of you are now in one group chat with {group}.', openChat: 'Open chat', keep: 'Keep browsing',
    sharedTitle: 'Shared sets', sharedTitleTheirs: 'Sets their group shares with you', sharedNone: 'No shared sets yet',
    poke: 'Poke', poked: 'Poked!', pokedOnce: 'Poked', pokeBadge: 'You poked {name}', pokeToast: 'You poked {name}', pokeBack: '{name} poked you back', pokedBack: '{name} poked back',
    wave: 'Wave', waved: 'Waved', waveToast: 'You waved at {name}',
    addFriend: 'Add friend', requestSent: 'Request sent', requestToast: 'Friend request sent to {name}',
    removeMine: 'Remove from my group', addMine: 'Add to my group', removedToast: '{name} is out of your group', addedToast: '{name} is in your group · score {n}',
    myGroupKicker: 'Your group', friendKicker: 'Your friend',
    minorKicker: 'Under 18 pass', minorTitle: 'Add friends face to face',
    minorLine: 'You add people in person: tap wristbands or scan each other’s code. No swiping, no strangers.', minorCode: 'Show my friend code',
    cKicker: 'Add friends face to face', cTitle: 'Tap a wristband', cClose: 'Close',
    tabs: [{ id: 'nfc', label: 'Tap' }, { id: 'qr', label: 'Scan QR' }, { id: 'code', label: 'Code' }],
    nfcLine: 'Hold wristband close to the top of your phone — looking for a bracelet nearby...', nfcSearching: 'Bracelet found…', nfcNone: 'No new bracelet nearby',
    nfcFound: 'Bracelet read', nfcSim: 'Simulate bracelet tap',
    qrLine: 'Point the camera at a friend’s code', qrNone: 'No new code in view. Everyone nearby is already your friend.', qrFound: 'Code read', qrScan: 'Scan a demo code', qrMine: 'Show my code',
    codeLabel: 'Friend code', codeHelp: 'Type the code your friend shows you. Both of you confirm.', codeGo: 'Add friend', demoLabel: 'Demo codes',
    errEmpty: 'Enter your friend’s code.', errShape: 'That doesn’t look like a wristband code. Example: {ex}',
    errOwn: 'That’s your own wristband.', errLocked: 'Too many tries. Ask your friend to show their code.', errUnknown: 'No wristband with that code is checked in.', errAlready: 'You’re already connected with {name}.',
    askTitle: 'Request sent', askLine: 'Waiting for the wristband’s owner to accept…',
    foundHead: '{name} accepted', foundKicker: 'Friend code {code}', foundAdd: 'Add friend', foundGroup: 'Add to my group', addedWhere: 'Find {name} under My group',
    addedFriend: '{name} is now your friend', addedGroup: '{name} is now your friend and in your group', addedScore: 'Group score {n}', again: 'Connect another',
    friendToast: '{name} is now your friend', groupToast: '{name} joined your group · score {n}',
    note: 'Demo. A native app can read an NFC wristband on iPhone and Android; a web page cannot on iPhone. QR and a typed friend code work everywhere. Both people confirm.',
    noteMinor: 'Friends are added face to face only.'
  };
  var VIBES = ['Front row', 'Camping', 'Dancefloor', 'Chill', 'Foodies', 'Sunrise'];
  var NAME_MAX = 28;
  var POKE_MS = 5000, POKE_BACK_MS = 1200, SEARCH_MS = 900, ASK_MS = 900, CODE_TRIES = 5, CODE_LOCK_MS = 30000;

  /* =====================================================================================================
     PEOPLE  (the connectable pool, the roles, and one lookup for anyone)
     ===================================================================================================== */
  /* Six festivalgoers you can meet face to face. `n` is the four digits of the wristband code: BP26-4412 at Beach, Please!, NB26-4412 at NIBIRU. */
  var POOL = [
    { id: 'fr_irina', n: '4412', name: 'Irina', age: 22, gender: 'female', avatar: 'photo_avatar_irina', mono: 'I', tint: 1, bio: 'Glitter in one pocket, earplugs in the other.', role: 'Hype captain', hobbies: ['dancing', 'concerts'], going: ['s_d2_main_2320', 's_d3_main_0100'], goingNb: ['n_n1_arena_0100', 'n_n2_arena_2330'], discover: false },
    { id: 'fr_sara', n: '9081', name: 'Sara', age: 21, gender: 'female', avatar: 'photo_avatar_sara', mono: 'S', tint: 2, bio: 'Shoots the whole weekend on one roll of film.', role: 'Photographer', hobbies: ['photo', 'beach'], going: ['s_d2_main_2030', 's_d4_main_0120'], goingNb: ['n_n1_arena_2200', 'n_n3_arena_2330'], discover: false },
    { id: 'fr_toma', n: '2207', name: 'Toma', age: 24, gender: 'male', avatar: 'photo_avatar_toma', mono: 'T', tint: 3, bio: 'Knows which gate has no queue. Every time.', role: 'Navigator', hobbies: ['travel', 'concerts'], going: ['s_d2_essence_2305', 's_d2_main_2320'], goingNb: ['n_n1_main_2045', 'n_n1_arena_0100'], discover: false },
    { id: 'fr_iulia', n: '7733', name: 'Iulia', age: 23, gender: 'female', avatar: 'photo_avatar_iulia', mono: 'I', tint: 4, bio: 'First in the sea at sunrise, last off the sand.', role: 'Early bird', hobbies: ['beach', 'foodie'], going: ['s_d3_main_0100', 's_d5_main_2305'], goingNb: ['n_n2_arena_2330', 'n_n4_main_2115'], discover: false },
    { id: 'fr_dragos', n: '5150', name: 'Dragoș', age: 25, gender: 'male', avatar: 'photo_avatar_dragos', mono: 'D', tint: 1, bio: 'Carries the speaker, the charger and the plan.', role: 'Set planner', hobbies: ['gaming', 'concerts'], going: ['s_d2_main_2320', 's_d4_main_2325'], goingNb: ['n_n1_arena_0100', 'n_n4_arena_2300'], discover: false },
    { id: 'fr_andrei', n: '3046', name: 'Andrei', age: 22, gender: 'male', mono: 'A', tint: 2, bio: 'Found the best fries on site. Will share the pin.', role: 'Snack scout', hobbies: ['foodie', 'skate'], going: ['s_d2_main_2030'], goingNb: ['n_n1_arena_2200'], discover: false }
  ];
  /* The Under 18 pool: no photographs (a letter on a tint, as V9 does for minors). They answer to the same codes. */
  var POOL_MINOR = [
    { id: 'u_alex', n: '4412', name: 'Alex', age: 16, gender: 'male', mono: 'A', tint: 1, bio: 'Front row or nothing. Brings the flag.', role: 'Flag carrier', hobbies: ['concerts', 'gaming'], going: ['s_d2_main_1930', 's_d2_main_2225'], goingNb: ['n_n1_main_1930', 'n_n1_arena_2200'], discover: false },
    { id: 'u_maia', n: '9081', name: 'Maia', age: 17, gender: 'female', mono: 'M', tint: 2, bio: 'Takes the photos everyone asks for on Monday.', role: 'Photographer', hobbies: ['photo', 'dancing'], going: ['s_d2_main_2225', 's_d3_main_2225'], goingNb: ['n_n1_arena_2200', 'n_n1_arena_0100'], discover: false },
    { id: 'u_rares', n: '2207', name: 'Rareș', age: 16, gender: 'male', mono: 'R', tint: 3, bio: 'Knows the map by heart after one lap.', role: 'Navigator', hobbies: ['skate', 'travel'], going: ['s_d2_essence_2215'], goingNb: ['n_n1_main_2045'], discover: false },
    { id: 'u_karina', n: '7733', name: 'Karina', age: 17, gender: 'female', mono: 'K', tint: 4, bio: 'Lemonade first, then the dance floor.', role: 'Hype captain', hobbies: ['dancing', 'foodie'], going: ['s_d2_main_1930'], goingNb: ['n_n1_main_1930'], discover: false },
    { id: 'u_filip', n: '5150', name: 'Filip', age: 16, gender: 'male', mono: 'F', tint: 1, bio: 'Always has a spare power bank.', role: 'Set planner', hobbies: ['gaming', 'movies'], going: ['s_d3_main_2225'], goingNb: ['n_n1_arena_0100'], discover: false },
    { id: 'u_natalia', n: '3046', name: 'Natalia', age: 17, gender: 'female', mono: 'N', tint: 2, bio: 'Up for the sunrise swim, every day.', role: 'Early bird', hobbies: ['beach', 'photo'], going: ['s_d2_main_2225'], goingNb: ['n_n1_arena_2200'], discover: false }
  ];
  /* What V9's data does not say about your own friends (role, a line, interests). */
  var EXTRA = {
    teo: { role: 'Navigator', bio: 'Knows every shortcut between the stages.', hobbies: ['concerts', 'travel'] },
    daria: { role: 'Hype captain', bio: 'Will get all of you to the barrier. Politely.', hobbies: ['dancing', 'photo'] },
    luca: { role: 'Snack scout', bio: 'Remembers where the good coffee is.', hobbies: ['foodie', 'gaming'] },
    emma: { role: 'Photographer', bio: 'Films every drop, sends it the same night.', hobbies: ['photo', 'concerts'] },
    david: { role: 'Flag carrier', bio: 'Tall enough to be the meeting point.', hobbies: ['gaming', 'concerts'] },
    iris: { role: 'Early bird', bio: 'At the gate before the doors open.', hobbies: ['beach', 'dancing'] }
  };
  var ROLE_BY_ID = { radu: 'Flag carrier', mara: 'Photographer', vlad: 'Early bird', ana: 'Set planner', denis: 'Early bird', alina: 'Hype captain', paul: 'Flag carrier',
    cezar: 'Playlist keeper', ioana: 'Hype captain', matei: 'Snack scout', sonia: 'Navigator', elena: 'Tent boss', sofia: 'Photographer', robert: 'Navigator', petru: 'Playlist keeper',
    larisa: 'Navigator', bogdan: 'Snack scout', miruna: 'Photographer' };
  var ROLES = ['Flag carrier', 'Navigator', 'Hype captain', 'Snack scout', 'Photographer', 'Early bird', 'Set planner', 'Playlist keeper'];

  function hash(s) { var x = 7, i; s = String(s); for (i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) % 2147483647; return x; }
  function roleOf(id) { return (EXTRA[id] && EXTRA[id].role) || ROLE_BY_ID[id] || ROLES[hash(id) % ROLES.length]; }
  function cur(S) { return S || (ctxRef ? ctxRef.S : null) || {}; }
  function minor(S) { return L.isMinor(cur(S)); }
  function prefix(S) { return cur(S).festival === 'nb' ? 'NB26' : 'BP26'; }
  function codeOf(p, S) { return prefix(S) + '-' + p.n; }
  function poolFor(S) { return minor(S) ? POOL_MINOR : POOL; }
  /* a saved-sets list as today's data knows it: an id that is gone (another festival, a dropped act) is dropped, so no stale set is ever shown (A7) */
  function goingOf(id, list) { return (list || []).filter(function (s) { return !!L.setById(s); }); }
  /* A pool person as the app sees them. `going` follows the festival on screen (each has a Beach, Please! list and a NIBIRU list of real set ids).
     A17 · connecting by wristband is not turning Discover on: every pool person carries discover: false, so L.visibleCrew leaves them out of a
     Group Match chat. They still count in your own group's size and score. */
  function fromPool(p, S, kind) {
    return { id: p.id, kind: kind, name: p.name, age: p.age, gender: p.gender, avatar: p.avatar || null, photo: null, mono: p.mono, tint: p.tint, bio: p.bio, role: p.role,
      hobbies: p.hobbies.slice(), going: goingOf(p.id, S.festival === 'nb' ? (W.V11_SEASON ? W.V11_SEASON.remap(p.goingNb) : p.goingNb) : p.going), code: codeOf(p, S), groupId: 'mine', groupName: '', discover: p.discover };
  }
  /* Anyone by id: a pool person, a member of your own group (V9's data), a member of another group. null when nobody has that id.
     The two age bands never meet: only the pool of the band in use answers, and on an Under 18 band nobody outside the minor's own group and
     pool exists (no action reaches a stranger there, and this lookup does not hand one out either). */
  function person(id, S) {
    S = cur(S);
    var i, c, m, x, pool = poolFor(S);
    for (i = 0; i < pool.length; i++) if (pool[i].id === id) return fromPool(pool[i], S, 'pool');
    c = L.isMinor(S) ? D.minorCrew : D.myCrew; m = id !== 'me' ? L.byId(c.members, id) : null;      /* an id of the other age band's own group is nobody here */
    if (m) {
      x = EXTRA[m.id] || {};
      return { id: m.id, kind: 'mine', name: m.name, age: m.age, gender: m.gender || '', avatar: m.avatar || null, photo: m.photo || null, mono: m.mono || String(m.name).charAt(0), tint: m.tint || 0,
        bio: m.prompt || x.bio || '', role: roleOf(m.id), hobbies: (m.hobbies || x.hobbies || []).slice(), going: goingOf(m.id, m.going), code: '', groupId: 'mine', groupName: '', discover: m.discover };
    }
    if (L.isMinor(S)) return null;
    for (i = 0; i < D.crews.length; i++) {
      c = D.crews[i]; m = L.byId(c.members, id);
      if (m && m.discover === false) return null;      /* A6 · a member of another group who keeps Discover off is nobody to you */
      if (m) return { id: m.id, kind: 'member', name: m.name, age: m.age, gender: m.gender || '', avatar: m.avatar || null, photo: m.photo || null, mono: m.mono || String(m.name).charAt(0), tint: m.tint || (hash(m.id) % 4) + 1,
        bio: m.prompt || '', role: roleOf(m.id), hobbies: (m.hobbies || []).slice(), going: goingOf(c.id, c.going), code: '', groupId: c.id, groupName: c.name };
    }
    return null;
  }
  function seedCrew(S) { return L.isMinor(cur(S)) ? D.minorCrew : D.myCrew; }
  function baseIds(S) { return seedCrew(S).members.filter(function (m) { return m.id !== 'me'; }).map(function (m) { return m.id; }); }
  function members(S) { S = cur(S); return ((S.group && S.group.members) || []).map(function (id) { return person(id, S); }).filter(Boolean); }
  /* the friends you may put in the group: the ones you connected with and the ones V9 gave you, minus who is already in */
  function addable(S) {
    S = cur(S);
    var ids = baseIds(S).concat(S.friends || []), seen = {}, inGroup = (S.group && S.group.members) || [];
    return ids.filter(function (id) { if (seen[id] || has(inGroup, id)) return false; seen[id] = 1; return true; }).map(function (id) { return person(id, S); }).filter(Boolean);
  }
  function known(S, id) { S = cur(S); return has((S.group && S.group.members) || [], id) || has(S.friends || [], id) || has(baseIds(S), id); }

  /* =====================================================================================================
     THE GROUP SCORE  (transparent, deterministic, 0–99; amendment A8)
       People       6 points for every person in the group, you included            (0–36: six people fill it)
       Shared sets  3 points for every saved set at least two of you are going to    (0–33: eleven sets fill it)
       Energy       3 points per Battle Pass level + 1 per task done today           (0–30)
     Another group is scored by the same sum from its own data: the members it shows (a member with Discover off is not counted, A6),
     the sets it saved together, and an energy figure that is seeded per group here. That last figure is ILLUSTRATIVE: no group shares its pass.
     ===================================================================================================== */
  var PTS = { person: 6, maxPeople: 36, set: 3, maxSets: 33, level: 3, task: 1, maxEnergy: 30 };
  var NEAR = 15;              /* a group within this many points of your score is "around your score" */
  var ENERGY = { crew_1: 14, crew_2: 20, crew_3: 28, crew_4: 9, crew_5: 17 };
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  /* a part that hit its ceiling says so (" · max 36"), so the line and the points beside it always add up.
     theirs = another group's sum: its sets part counts the sets it lists as saved together, which is worded as exactly that. */
  function scoreParts(people, sets, energy, energyLine, theirs) {
    var a = Math.min(PTS.maxPeople, PTS.person * people), b = Math.min(PTS.maxSets, PTS.set * sets), c = Math.max(0, Math.min(PTS.maxEnergy, energy));
    function cap(raw, max) { return raw > max ? fmt(C.capNote, { n: max }) : ''; }
    return {
      score: Math.max(0, Math.min(99, a + b + c)),
      parts: [
        { id: 'members', label: C.partMembers, value: a, max: PTS.maxPeople, line: plural(people, 'person', 'people') + ' · ' + PTS.person + ' each' + cap(PTS.person * people, PTS.maxPeople) },
        { id: 'sets', label: C.partSets, value: b, max: PTS.maxSets, line: (theirs ? fmt(C.setsLineTheirs, { sets: plural(sets, 'set', 'sets'), n: PTS.set })
          : plural(sets, 'set', 'sets') + ' two of you saved · ' + PTS.set + ' each') + cap(PTS.set * sets, PTS.maxSets) },
        { id: 'energy', label: C.partEnergy, value: c, max: PTS.maxEnergy, line: energyLine + cap(energy, PTS.maxEnergy) }
      ]
    };
  }
  function sharedCount(lists) {
    var n = {}, k = 0;
    lists.forEach(function (list) { var seen = {}; (list || []).forEach(function (id) { if (!seen[id]) { seen[id] = 1; n[id] = (n[id] || 0) + 1; } }); });
    Object.keys(n).forEach(function (id) { if (n[id] >= 2) k += 1; });
    return k;
  }
  function tasksToday(S) { return ((D.tasks && D.tasks.list) || []).filter(function (t) { return L.taskDone(t, S); }).length; }
  function score(S) {
    S = cur(S);
    var ms = members(S), lists = [(S.going || []).filter(function (id) { return !!L.setById(id); })].concat(ms.map(function (m) { return m.going; }));
    var level = L.levelOf(S.xp || 0).level, tasks = tasksToday(S);
    return scoreParts(ms.length + 1, sharedCount(lists), PTS.level * level + PTS.task * tasks, 'Pass level ' + level + ' · ' + plural(tasks, 'task', 'tasks') + ' today');
  }
  function scoreOfGroup(c) {
    var shown = c.members.filter(function (m) { return m.discover !== false; }).length;
    var energy = ENERGY[c.id] != null ? ENERGY[c.id] : hash(c.id) % (PTS.maxEnergy + 1);
    return scoreParts(shown, (c.going || []).filter(function (s) { return !!L.setById(s); }).length, energy, 'Illustrative', true);
  }
  function crewState(S, id) { return (S.discover.crews || {})[id] || null; }
  /* The feed (A8): every group that is not seeded and not skipped. The groups within 15 points of your score come first (near: true), highest
     Group Match first among them; then the others, highest Group Match first. A tie keeps the group whose score is nearer yours, then data order. */
  function rank(S) {
    S = cur(S);
    if (L.isMinor(S)) return [];      /* an Under 18 band has no feed: no stranger group is handed out, not even to a caller that never shows it */
    var mine = score(S).score;
    return D.crews.filter(function (c) { return !c.seeded && crewState(S, c.id) !== 'skipped'; })
      .map(function (c, i) { var sc = scoreOfGroup(c).score; return { crew: c, match: L.crewMatch(S, c), score: sc, near: Math.abs(sc - mine) <= NEAR, gap: Math.abs(sc - mine), i: i }; })
      .sort(function (a, b) { return (b.near ? 1 : 0) - (a.near ? 1 : 0) || b.match.pct - a.match.pct || a.gap - b.gap || a.i - b.i; })
      .map(function (o) { return { crew: o.crew, match: o.match, score: o.score, near: o.near }; });
  }

  /* =====================================================================================================
     SMALL DRAWING HELPERS
     ===================================================================================================== */
  /* an icon this module draws itself (the app's set has no finger and no open hand); same box and stroke as V6_ICONS */
  function draw(name, inner) {
    return '<svg class="icon icon--' + name + '" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }
  var IC_POKE = '<path d="M10 9.5V4a2 2 0 0 0-4 0v10"/><path d="M14 10V9a2 2 0 0 0-4 0v1"/><path d="M18 11v-1a2 2 0 0 0-4 0"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>';
  var IC_WAVE = '<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>';
  var IC_KEYS = '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M7.5 14h9"/>';
  function regroup(t) {      /* a line that still comes from the app's copy never shows the old word */
    return String(t == null ? '' : t).replace(/Crews/g, 'Groups').replace(/Crew/g, 'Group').replace(/crews/g, 'groups').replace(/crew/g, 'group');
  }
  function face(p, S, cls) { return h.avatar(p, S, cls); }
  function first(name) { return String(name || '').split(' ')[0]; }
  function tagList(ids, elId) { return '<div class="tags"' + h.attr('id', elId) + '>' + ids.map(function (id) { return '<span class="tag">' + esc(L.hobbyLabel(id)) + '</span>'; }).join('') + '</div>'; }
  function feedOpen(S) { return S.mode === 'in' && L.discoverState(S) === 'open'; }

  /* =====================================================================================================
     THE BUILDER  (where = 'pane' in Discover › Groups · 'page' as the page "group" · 'minor' on the Under 18 Discover screen)
     ===================================================================================================== */
  function scoreBlock(S) {
    var sc = score(S);
    return '<div class="gscore" id="group-score" data-score="' + sc.score + '">' +
      '<div class="gscore__top"><b class="gscore__n t-display" id="group-score-n">' + sc.score + '</b>' +
      '<span class="gscore__cap"><span class="gscore__label">' + esc(C.scoreLabel) + '</span><span class="gscore__of">' + esc(C.scoreOf) + '</span></span></div>' +
      '<span class="gscore__meter" role="img" aria-label="' + esc(C.scoreLabel + ' ' + sc.score + ' ' + C.scoreOf) + '"><i style="width:' + Math.round(sc.score / 99 * 100) + '%"></i></span>' +
      '<div class="gscore__parts">' + sc.parts.map(function (p) {
        return '<span class="gscore__part" data-part="' + p.id + '" data-value="' + p.value + '"><span class="gscore__partlabel">' + esc(p.label) + '</span><span class="gscore__partline">' + esc(p.line) + '</span><b class="gscore__pts">+' + p.value + '</b></span>';
      }).join('') + '</div>' +
      /* A8 · the matching sentence only where somebody is being matched (18+, Discover on); otherwise what makes the score grow */
      '<p class="gscore__line" id="group-score-line">' + esc(feedOpen(S) ? C.scoreLine : C.scoreLineSolo) + '</p></div>';
  }
  function builder(S, where) {
    S = cur(S); where = where || 'pane';
    var G = S.group || { name: '', vibe: VIBES[0], members: [], ready: false }, ms = members(S), friends = addable(S), alone = !ms.length;
    var vibes = VIBES.slice(); if (G.vibe && !has(vibes, G.vibe)) vibes.unshift(G.vibe);
    var canFeed = feedOpen(S), foot = '';
    if (where === 'pane' || (where === 'page' && canFeed)) {
      foot = '<button type="button" class="btn btn--primary btn--block' + (alone ? ' is-waiting' : '') + '" id="group-find" data-act="group-find"><span>' + esc(G.ready ? C.browse : C.find) + '</span></button>' +
        (alone && G.hint ? '<p class="gbuild__hint" id="group-hint" role="status">' + esc(C.hint) + '</p>' : '');
    } else if (where === 'page') {
      foot = '<p class="gbuild__locked" id="group-locked-line">' + icon('lock') + '<span>' + esc(L.isMinor(S) ? C.lockedMinor : C.lockedGate) + '</span></p>' +
        '<button type="button" class="btn btn--primary btn--block" id="group-done" data-act="back"><span>' + esc(C.done) + '</span></button>';
    }
    return '<div class="gbuild gbuild--' + where + '" id="group-builder" data-ready="' + !!G.ready + '" data-count="' + (ms.length + 1) + '" data-where="' + where + '">' +
      '<div class="gbuild__head"><p class="gbuild__kicker">' + esc(where === 'pane' && !G.ready ? C.buildKicker : C.buildKickerEdit) + '</p><h2 class="gbuild__title t-display" id="group-title">' + esc(C.buildTitle) + '</h2></div>' +
      '<label class="gfield" for="group-name"><span class="gfield__label">' + esc(C.nameLabel) + '</span>' +
      '<input class="input" id="group-name" type="text" autocomplete="off" spellcheck="false" maxlength="' + NAME_MAX + '" placeholder="' + esc(C.namePh) + '" value="' + esc(G.name) + '"></label>' +
      '<div class="gfield"><span class="gfield__label" id="group-vibes-label">' + esc(C.vibeLabel) + '</span><div class="chips chips--wrap" id="group-vibes" role="radiogroup" aria-labelledby="group-vibes-label">' + vibes.map(function (v) {
        return '<button type="button" class="chip' + on(v === G.vibe) + '" role="radio" aria-checked="' + (v === G.vibe) + '" data-act="group-vibe" data-value="' + esc(v) + '">' + esc(v) + '</button>';
      }).join('') + '</div></div>' +
      scoreBlock(S) +
      '<div class="gfield"><span class="gfield__label">' + esc(C.membersLabel) + '<span class="gfield__count">' + (ms.length + 1) + '</span></span>' +
      '<div class="gmembers" id="group-members"><span class="gmember gmember--me">' + h.meAvatar(S) + '<span class="gmember__name">' + esc(C.you) + '</span></span>' + ms.map(function (m) {
        return '<span class="gmember__slot" data-id="' + esc(m.id) + '"><button type="button" class="gmember" data-act="open-member" data-id="mine" data-value="' + esc(m.id) + '" aria-label="' + esc(m.name + ', ' + m.role) + '">' + face(m, S) + '<span class="gmember__name">' + esc(first(m.name)) + '</span></button>' +
          '<button type="button" class="gmember__x" data-act="group-remove" data-value="' + esc(m.id) + '" aria-label="' + esc(fmt(C.removeAria, { name: m.name })) + '">' + icon('x') + '</button></span>';
      }).join('') + '</div></div>' +
      '<div class="gadd" id="group-add"><span class="gfield__label">' + esc(C.addTitle) + '</span>' +
      (friends.length ? '<div class="gadd__friends" id="group-friends">' + friends.map(function (f) {
        return '<button type="button" class="gfriend" data-act="group-add" data-value="' + esc(f.id) + '" aria-label="' + esc(fmt(C.addAria, { name: f.name })) + '">' + face(f, S) + '<span class="gfriend__name">' + esc(first(f.name)) + '</span>' + icon('plus') + '</button>';
      }).join('') + '</div>' : '<p class="gadd__empty" id="group-add-empty">' + esc(C.addEmpty) + '</p>') +
      '<div class="gadd__ways"><button type="button" class="gway" id="group-add-tap" data-act="open-connect" data-value="nfc">' + icon('connect') + '<span>' + esc(C.addTap) + '</span></button>' +
      '<button type="button" class="gway" id="group-add-code" data-act="open-connect" data-value="code">' + draw('keys', IC_KEYS) + '<span>' + esc(C.addCode) + '</span></button></div></div>' +
      (foot ? '<div class="gbuild__foot">' + foot + '</div>' : '') + '</div>';
  }

  /* =====================================================================================================
     DISCOVER › GROUPS  (the builder first, then the ranked feed)
     ===================================================================================================== */
  function hiddenMore(c) {
    var n = Number(c.hidden) || 0, X = D.discover;
    return n > 0 ? '<span class="crew__hidden" role="img" aria-label="' + esc(regroup(fmt(X.hiddenLabel, { n: n }))) + '">' + esc(regroup(fmt(X.hiddenMore, { n: n }))) + '</span>' : '';
  }
  function groupCard(S, o, i) {
    var c = o.crew, st = crewState(S, c.id);
    return '<article class="crew card gcard' + (st ? ' is-' + st : '') + (i === 0 ? ' gcard--top' : '') + '" data-id="' + c.id + '" data-pct="' + o.match.pct + '" data-score="' + o.score + '" data-near="' + !!o.near + '" data-rank="' + (i + 1) + '">' +
      '<button type="button" class="crew__main" data-act="open-crew" data-id="' + c.id + '">' + h.img(c.photo, S, 'crew__img', '') +
      '<span class="crew__body"><span class="crew__name">' + esc(c.name) + '</span><span class="crew__meta">' + esc(fmt(C.meta, { n: c.members.length, home: c.home })) + '</span>' +
      '<span class="crew__score">' + esc(fmt(C.score, { n: o.score })) + '</span></span>' +
      '<span class="crew__match"><span class="crew__pct">' + o.match.pct + '%</span><span class="crew__pctlabel">' + esc(C.matchLabel) + '</span></span></button>' +
      '<div class="crew__members">' + c.members.map(function (m) {
        return '<button type="button" class="crew__member" data-act="open-member" data-id="' + c.id + '" data-value="' + m.id + '" aria-label="' + esc(m.name + ', ' + m.age) + '">' + h.avatar(m, S) + '</button>';
      }).join('') + hiddenMore(c) +
      (st === 'matched' ? '<span class="crew__state">' + icon('check') + esc(C.matched) + '</span>' : st === 'sent' ? '<span class="crew__state">' + esc(C.sent) + '</span>'
        : '<span class="crew__why">' + esc(regroup(o.match.reasons[0].text.split(':')[0])) + '</span>') + '</div></article>';
  }
  function crewsPane(S) {
    if (!S.group || !S.group.ready) return builder(S, 'pane');
    var ranked = rank(S), sc = score(S).score, far = false;
    return '<div class="groups" id="groups" data-count="' + ranked.length + '" data-score="' + sc + '">' +
      '<button type="button" class="chip gchip" id="my-group-chip" data-act="group-edit" data-score="' + sc + '">' + h.meAvatar(S) + '<span>' + esc(fmt(C.chip, { n: sc })) + '</span>' + icon('chevron-right') + '</button>' +
      '<p class="groups__sort" id="groups-sort">' + esc(C.feedSort) + '</p>' +
      (ranked.length ? '<div class="crews" id="crews">' + ranked.map(function (o, i) {
        var label = !o.near && !far && i > 0 ? '<p class="groups__far" id="groups-far">' + esc(C.feedFar) + '</p>' : '';      /* the quiet label before the first group that is further from your score */
        if (!o.near) far = true;
        return label + groupCard(S, o, i);
      }).join('') + '</div>'
        : h.empty({ id: 'crews-empty', title: C.emptyTitle, line: C.emptyLine })) + '</div>';
  }
  V.parts.crewsPane = crewsPane;

  /* Under 18: the whole Discover screen. Friends face to face and My group; no stranger, no match percentage, no feed. */
  V.parts.minorDiscover = function (S) {
    return '<div class="view view--discover" id="view" data-pane="locked">' + hdr(S, { title: D.discover.title, me: true }) +
      '<section class="glocked" id="discover-locked"><p class="glocked__kicker">' + esc(C.minorKicker) + '</p><h2 class="glocked__title t-display">' + esc(C.minorTitle) + '</h2>' +
      '<p class="glocked__line">' + esc(C.minorLine) + '</p>' +
      '<div class="glocked__actions"><button type="button" class="btn btn--primary btn--block" id="locked-tap" data-act="open-connect">' + icon('connect') + '<span>' + esc(C.addTap) + '</span></button>' +
      '<button type="button" class="btn btn--quiet btn--block" id="locked-btn" data-act="open-qr" data-value="friend">' + icon('qr') + '<span>' + esc(C.minorCode) + '</span></button></div></section>' +
      builder(S, 'minor') + h.fineprint(C.lockedMinor, 'group-minor-note') + '</div>';
  };

  /* The builder as a page (Me › My group, the My group chip, Chats). */
  V.pages.group = function (S) {
    var G = S.group || {}, n = ((G.members || []).length + 1);
    return '<div class="view view--group" id="view" data-page="group">' + hdr(S, { title: G.name || C.buildKickerEdit, sub: plural(n, 'person', 'people') + ' · ' + fmt(C.score, { n: score(S).score }), back: true }) +
      builder(S, 'page') + '</div>';
  };

  /* Another group's page (V9's ids; the words and the score are V10's). */
  V.pages.crew = function (S) {
    var c = L.crewById(S.page.crewId), m = L.crewMatch(S, c), st = crewState(S, c.id), X = D.discover, sc = scoreOfGroup(c).score;
    return '<div class="view view--crew" id="view" data-crew="' + c.id + '">' + hdr(S, { title: c.name, sub: fmt(C.meta, { n: c.members.length, home: c.home }), back: true }) +
      '<section class="crewhero" id="crewhero">' + h.img(c.photo, S, 'crewhero__img', '') + '<span class="crewhero__scrim"></span>' +
      '<div class="crewhero__text"><span class="crewhero__pct t-display" id="crew-pct">' + m.pct + '%</span><span class="crewhero__label">' + esc(C.matchLabel) + '</span>' +
      '<span class="crewhero__score" id="crew-score" data-score="' + sc + '">' + esc(fmt(C.score, { n: sc })) + '</span></div></section>' +
      h.section(C.whyTitle, h.list(m.reasons.map(function (r) { return h.row({ icon: r.icon, title: regroup(r.text) }); }).join(''), 'crew-reasons')) +
      h.section(C.membersTitle, '<div class="members" id="members">' + c.members.map(function (mm) {
        return '<button type="button" class="member" data-act="open-member" data-id="' + c.id + '" data-value="' + mm.id + '">' + h.img(mm.photo, S, 'member__img', '') +
          '<span class="member__name">' + esc(mm.name + ', ' + mm.age) + '</span><span class="member__role">' + esc(roleOf(mm.id)) + '</span></button>';
      }).join('') + (c.hidden ? '<span class="member member--hidden">' + hiddenMore(c) + '</span>' : '') + '</div>' + (c.hidden ? h.fineprint(regroup(X.hiddenNote), 'crew-hidden-note') : '')) +
      '<div class="page__actions" id="crew-actions">' +
      (st === 'matched' ? btn({ label: C.chatCta, act: 'open-chat', id: 'chat_' + c.id, variant: 'primary', block: true, elId: 'crew-chat' })
        : st === 'sent' ? '<p class="note" id="crew-sent">' + icon('clock') + '<span>' + esc(C.sentLine) + '</span></p>'
        : btn({ label: C.matchCta, act: 'crew-match', id: c.id, variant: 'primary', block: true, elId: 'crew-match' }) + btn({ label: C.skipCta, act: 'crew-skip', id: c.id, variant: 'quiet', block: true })) + '</div></div>';
  };

  /* The match confirmation: only the friends of your group who turned Discover on are counted and added (V9's rule). */
  V.sheets.matched = function (S) {
    var c = L.crewById(S.sheet.crewId), X = D.discover, ms = members(S), inside = ms.filter(function (m) { return m.discover !== false; }), out = ms.filter(function (m) { return m.discover === false; }).map(function (m) { return m.name; });
    var n = inside.length + 1 + c.members.length;
    return '<div class="done" id="matched"><span class="pair"><span class="avatars">' + h.meAvatar(S) + (inside[0] ? face(inside[0], S) : '') + '</span>' + h.avatars(c.members, S, 2) + '</span>' +
      '<h2 class="sheet__title">' + esc(C.matchedTitle) + '</h2><p class="sheet__line">' + esc(fmt(C.matchedLine, { n: n, group: c.name })) + '</p></div>' +
      '<div class="sheet__actions">' + btn({ label: C.openChat, act: 'open-chat', id: 'chat_' + c.id, variant: 'primary', block: true, elId: 'matched-chat' }) + btn({ label: C.keep, act: 'close-sheet', variant: 'quiet', block: true }) + '</div>' +
      h.fineprint(regroup(X.matchedNote + (out.length ? ' ' + fmt(out.length === 1 ? X.matchedOut : X.matchedOutMany, { names: L.listWords(out) }) : '')), 'matched-note');
  };

  /* =====================================================================================================
     THE MEMBER DETAIL SHEET AND POKE
     ===================================================================================================== */
  function pokeKey(groupId, memberId) { return groupId + ':' + memberId; }
  /* A5 · Poke has two strengths. 'full' (ripple, badge with the count, a 5 s cooldown, one poke back, and Wave) for the people you already know:
     your own group, your friends, and the members of a group you matched with. 'light' for a member of a group that has not matched with yours:
     one poke, the button then reads Poked and stays disabled; no counter, no cooldown, no poke back, no Wave. */
  function pokeMode(S, groupId) { return groupId === 'mine' || crewState(S, groupId) === 'matched' ? 'full' : 'light'; }
  V.sheets.member = function (S) {
    var sh = S.sheet, mine = sh.crewId === 'mine', c = mine ? null : L.crewById(sh.crewId), m = person(sh.memberId, S);
    if (!m || (!mine && !c)) return '<h2 class="sheet__title" id="member-name"></h2>';
    var key = pokeKey(sh.crewId, m.id), pk = (S.pokes || {})[key] || { n: 0 }, soc = S.social || { waved: {}, asked: {} };
    var mode = pokeMode(S, sh.crewId), light = mode === 'light';
    if (!light && pk.light) pk = { n: 0 };      /* the one light poke from before the match is not a full poke: the count starts again */
    var spent = light && pk.n > 0, cooling = !light && !!pk.cool, off = spent || cooling;
    var inGroup = mine && has(S.group.members, m.id), groupName = mine ? (inGroup ? (S.group.name || C.myGroupKicker) : C.friendKicker) : c.name;
    var pic = m.photo || m.avatar, hasPic = !!pic && !!h.src(pic, S), small = !m.photo, full = S.motion !== 'reduced', fx = full && !light && sh.fx ? sh.fx : 0;
    var shared = L.sharedInOrder({ going: m.going }, S.going || []).slice(0, 3);
    var waved = !!soc.waved[key], asked = !!soc.asked[key];
    return '<div class="mhead' + (small ? ' mhead--sm' : '') + '">' +
      '<div class="memberphoto' + (hasPic ? '' : ' memberphoto--mono') + '" id="member-photo" data-poked="' + (pk.n || 0) + '"' + (fx ? ' data-fx="' + (fx % 2 ? 'a' : 'b') + '"' : '') + (hasPic ? '' : ' data-tint="' + (m.tint || 0) + '"') + '>' +
      (hasPic ? h.img(pic, S, 'memberphoto__img', '') : '<span class="memberphoto__letter t-display">' + esc(m.mono) + '</span>') +
      (fx ? '<span class="memberphoto__tap" id="poke-tap-' + fx + '" aria-hidden="true">' + draw('poke', IC_POKE) + '</span>' : '') + '</div>' +
      '<div class="mhead__text"><p class="sheet__kicker" id="member-group">' + esc(groupName) + '</p><h2 class="sheet__title" id="member-name">' + esc(m.name + ', ' + m.age) + '</h2>' +
      '<span class="mrole" id="member-role">' + esc(m.role) + '</span></div></div>' +
      '<p class="sheet__line" id="member-bio">' + esc(m.bio) + '</p>' +
      /* a member of another group carries the GROUP's saved sets (V9's data has no list per stranger), and the title says so */
      '<div class="mshared" id="member-shared" data-count="' + shared.length + '"><span class="mshared__label">' + esc(m.kind === 'member' ? C.sharedTitleTheirs : C.sharedTitle) + '</span>' +
      (shared.length ? '<span class="mshared__sets">' + shared.map(function (s) { return '<span class="mshared__set" data-id="' + s.id + '">' + icon('music') + '<span>' + esc(s.artist) + '</span></span>'; }).join('') + '</span>'
        : '<span class="mshared__none">' + esc(C.sharedNone) + '</span>') + '</div>' +
      (m.hobbies.length ? tagList(m.hobbies.slice(0, 3), 'member-tags') : '<div class="tags" id="member-tags"></div>') +
      /* full poke: the badge on its own line, then Poke and Wave side by side at equal width, then (when there is one) the friend / group button.
         light poke (a stranger): Poke and Add friend side by side, as before. */
      '<div class="mactions" data-poke="' + mode + '">' +
      (!light && pk.n ? '<span class="poke__badge" id="poke-badge" data-n="' + pk.n + '" role="status"><span>' + esc(fmt(C.pokeBadge, { name: m.name })) + '</span>' + (pk.n > 1 ? '<b class="poke__count">×' + pk.n + '</b>' : '') +
        (pk.back ? '<span class="poke__back" id="poke-back">' + esc(fmt(C.pokedBack, { name: m.name })) + '</span>' : '') + '</span>' : '') +
      '<div class="poke__row"><button type="button" class="btn btn--primary poke' + (cooling ? ' is-cooling' : '') + (spent ? ' is-spent' : '') + '" id="poke-btn" data-act="poke" data-id="' + esc(sh.crewId) + '" data-value="' + esc(m.id) + '" data-mode="' + mode + '" aria-disabled="' + off + '">' +
      (fx ? '<i class="poke__ripple" id="poke-ripple-' + fx + '" aria-hidden="true"></i><i class="poke__ripple poke__ripple--2" id="poke-ripple2-' + fx + '" aria-hidden="true"></i>' : '') +
      (spent ? icon('check') : draw('poke', IC_POKE)) + '<span id="poke-label">' + esc(spent ? C.pokedOnce : cooling ? C.poked : C.poke) + '</span>' + (cooling ? '<i class="poke__cool" aria-hidden="true"></i>' : '') + '</button>' +
      (light ? '' : '<button type="button" class="btn btn--secondary' + (waved ? ' is-done' : '') + '" id="wave-btn" data-act="wave" data-id="' + esc(sh.crewId) + '" data-value="' + esc(m.id) + '" aria-disabled="' + waved + '">' + (waved ? icon('check') : draw('wave', IC_WAVE)) + '<span>' + esc(waved ? C.waved : C.wave) + '</span></button>') + '</div>' +
      (mine && inGroup ? '' : '<div class="mactions__row">' +
      (mine ? '' : '<button type="button" class="btn btn--secondary' + (asked ? ' is-done' : '') + '" id="friend-btn" data-act="add-friend" data-id="' + esc(sh.crewId) + '" data-value="' + esc(m.id) + '" aria-disabled="' + asked + '">' + icon(asked ? 'check' : 'plus') + '<span>' + esc(asked ? C.requestSent : C.addFriend) + '</span></button>') +
      (mine && !inGroup ? '<button type="button" class="btn btn--secondary" id="member-add" data-act="group-add" data-value="' + esc(m.id) + '">' + icon('plus') + '<span>' + esc(C.addMine) + '</span></button>' : '') +
      '</div>') +
      (mine ? (inGroup ? '<button type="button" class="btn btn--quiet btn--block mquiet" id="member-remove" data-act="group-remove" data-value="' + esc(m.id) + '"><span>' + esc(C.removeMine) + '</span></button>' : '')
        : '<button type="button" class="btn btn--quiet btn--block mquiet" id="member-crew" data-act="open-crew" data-id="' + esc(c.id) + '"><span>' + esc(C.seeGroup) + '</span>' + icon('chevron-right') + '</button>') +
      '</div>';
  };

  /* =====================================================================================================
     TAP A WRISTBAND / CONNECT  (amendment A4: connecting is mutual; nothing here claims what the festival's real wristband contains)
     ===================================================================================================== */
  function ownCode(S) { var F = L.fest(S.festival); return String((L.isMinor(S) ? F.bandCodeMinor : F.bandCode) || ''); }
  function nextCandidate(S) { var pool = poolFor(S), i; for (i = 0; i < pool.length; i++) if (!has(S.friends || [], pool[i].id)) return pool[i]; return null; }
  function codeGuard(S) { var soc = S.social || (S.social = { waved: {}, asked: {} }); return soc.code || (soc.code = { tries: 0, locked: false, until: 0 }); }
  /* -> { person } or { error, wrong }. Trimmed, upper-cased, the dash optional; both festivals' prefixes name the same people.
     wrong = a real miss (it counts towards the five tries); an empty field, your own code and "already connected" do not. */
  function checkCode(raw, S) {
    var t = String(raw == null ? '' : raw).trim().toUpperCase().replace(/\s+/g, '');
    if (!t) return { error: C.errEmpty };
    var flat = t.replace(/-/g, ''), own = ownCode(S).toUpperCase().replace(/-/g, '');
    if (own && (flat === own || flat === own.replace(/^(BP|NB)/, function (x) { return x === 'BP' ? 'NB' : 'BP'; }))) return { error: C.errOwn };
    var m = /^(BP|NB)26-?(\d{4})$/.exec(t);
    if (!m) return { error: fmt(C.errShape, { ex: prefix(S) + '-4412' }), wrong: true };
    var pool = poolFor(S), p = null, i;
    for (i = 0; i < pool.length; i++) if (pool[i].n === m[2]) p = pool[i];
    if (!p) return { error: C.errUnknown, wrong: true };
    if (has(S.friends || [], p.id)) return { error: fmt(C.errAlready, { name: p.name }) };
    return { person: p };
  }
  /* The radar: three rings from the top edge of a drawn phone, and a drawn festival wristband coming down to it.
     The band is fabric: a woven strap (a two-stop fill under a fine weave, stitched at both edges, the far side of the loop in shade), a grey
     plastic clasp with the loose end behind it, a small dark tag, and one soft shadow under it. The festival's colour is in the cloth
     (the stops are set per festival in the stylesheet); the pure accent is left to the three rings. */
  function radarArt() {
    var front = 'M92 78a68 27 0 0 0 136 0';
    return '<svg class="radar__art" viewBox="0 0 320 300" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="v10-rb-fab" x1="0" y1="0" x2="0" y2="1"><stop class="rb-s1" offset="0"/><stop class="rb-s2" offset="1"/></linearGradient>' +
      '<pattern id="v10-rb-weave" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="rb-w1" d="M0 0h2v2H0zM2 2h2v2H2z"/><path class="rb-w2" d="M2 0h2v2H2zM0 2h2v2H0z"/></pattern>' +
      '<radialGradient id="v10-rb-shade"><stop class="rb-sh1" offset="0"/><stop class="rb-sh2" offset="1"/></radialGradient>' +
      '<linearGradient id="v10-rb-clasp" x1="0" y1="0" x2="1" y2="1"><stop class="rb-c1" offset="0"/><stop class="rb-c2" offset="1"/></linearGradient></defs>' +
      '<g class="radar__phone"><rect class="rp-body" x="88" y="176" width="144" height="240" rx="28"/><rect class="rp-screen" x="96" y="184" width="128" height="224" rx="21"/>' +
      '<rect class="rp-island" x="141" y="193" width="38" height="11" rx="5.5"/>' +
      '<g class="rp-nfc"><path d="M142 236a26 26 0 0 1 36 0"/><path d="M149 245a16 16 0 0 1 22 0"/><circle cx="160" cy="254" r="2.6"/></g>' +
      '<rect class="rp-line" x="118" y="272" width="84" height="6" rx="3"/><rect class="rp-line rp-line--2" x="134" y="286" width="52" height="6" rx="3"/></g>' +
      '<g class="radar__band"><ellipse class="rb-shadow" cx="160" cy="121" rx="78" ry="10" fill="url(#v10-rb-shade)"/>' +
      '<path class="rb-back" d="M92 78a68 27 0 0 1 136 0"/><path class="rb-backedge" d="M99.5 78a60.5 19.5 0 0 1 121 0"/>' +
      '<path class="rb-tail" d="M229 72l17-9M231 80l19-1"/>' +
      '<path class="rb-front" d="' + front + '" stroke="url(#v10-rb-fab)"/><path class="rb-weave" d="' + front + '" stroke="url(#v10-rb-weave)"/>' +
      '<path class="rb-stitch" d="M85.5 78a74.5 33.5 0 0 0 149 0M98.5 78a61.5 20.5 0 0 0 123 0"/>' +
      '<path class="rb-edge" d="M100 78.5a60 19 0 0 0 120 0"/>' +
      '<rect class="rb-clasp" x="218.5" y="64" width="16" height="25" rx="4.5" fill="url(#v10-rb-clasp)"/><path class="rb-claspslot" d="M224 70.5v12"/><path class="rb-clasplight" d="M221.5 68.5v9"/>' +
      '<rect class="rb-tag" x="143" y="91" width="34" height="23" rx="5"/>' +
      '<g class="rb-mark"><path d="M153 102a10 10 0 0 1 14 0"/><path d="M156.5 106a5.4 5.4 0 0 1 7 0"/><circle cx="160" cy="109.6" r="1.3"/></g></g></svg>';
  }
  /* a small neutral wristband (a loop with its tag) for the step where nobody may be shown yet */
  var IC_BAND = '<ellipse cx="12" cy="9.3" rx="9" ry="4.8"/><ellipse cx="12" cy="9.6" rx="6" ry="2.3"/><path d="M3 9.3v4.4c0 2.7 4 4.8 9 4.8s9-2.1 9-4.8V9.3"/><rect x="10" y="15.1" width="4" height="2.5" rx="0.7"/>';
  /* A16 · the request is out and nobody has agreed to anything: no name, no age, no picture, no code. Only a wristband and the two sentences. */
  function askCard() {
    return '<div class="cask" id="connect-asking" role="status"><span class="cask__glyph" aria-hidden="true">' + draw('band', IC_BAND) + '</span>' +
      '<div class="cask__text"><h3 class="cask__title" id="connect-asking-title">' + esc(C.askTitle) + '</h3>' +
      '<p class="cask__line" id="connect-wait"><span>' + esc(C.askLine) + '</span></p>' +
      '<i class="cwait__dots" aria-hidden="true"><i></i><i></i><i></i></i></div></div>';
  }
  /* they accepted: only now is the person on screen */
  function foundCard(S, sh) {
    var p = person(sh.foundId, S); if (!p) return '';
    return '<div class="cfound" id="connect-found" data-id="' + esc(p.id) + '">' +
      '<p class="cfound__head" id="connect-accepted">' + icon('check') + '<span>' + esc(fmt(C.foundHead, { name: p.name })) + '</span></p>' +
      '<div class="cfound__who">' + face(p, S, 'avatar--lg') +
      '<div class="cfound__text"><h3 class="cfound__name" id="connect-found-name">' + esc(p.name + ', ' + p.age) + '</h3>' +
      '<p class="cfound__kicker">' + esc(fmt(C.foundKicker, { code: p.code })) + '</p>' +
      '<p class="cfound__line">' + esc(p.role + ' · ' + p.bio) + '</p></div></div>' +
      '<div class="cfound__actions"><button type="button" class="btn btn--primary btn--block" id="connect-add" data-act="connect-add">' + icon('plus') + '<span>' + esc(C.foundAdd) + '</span></button>' +
      '<button type="button" class="btn btn--secondary btn--block" id="connect-add-group" data-act="connect-add" data-value="group">' + icon('users') + '<span>' + esc(C.foundGroup) + '</span></button></div></div>';
  }
  function addedCard(S, sh) {
    var a = sh.added || {}, p = person(a.id, S); if (!p) return '';
    return '<div class="cadded" id="connect-added" data-id="' + esc(p.id) + '" data-group="' + !!a.group + '"><span class="cadded__ok">' + icon('check') + '</span>' +
      '<div class="cadded__text"><h3 class="cadded__title" id="connect-added-title">' + esc(fmt(a.group ? C.addedGroup : C.addedFriend, { name: p.name })) + '</h3>' +
      (a.group ? '<p class="cadded__line" id="connect-added-score">' + esc(fmt(C.addedScore, { n: score(S).score })) + '</p>' : '') + '</div>' +
      '<button type="button" class="cadded__where" id="connect-where" data-act="open-group"><span>' + esc(fmt(C.addedWhere, { name: p.name })) + '</span>' + icon('chevron-right') + '</button>' +
      '<div class="cfound__actions"><button type="button" class="btn btn--secondary btn--block" id="connect-again" data-act="connect-tab"><span>' + esc(C.again) + '</span></button>' +
      '<button type="button" class="btn btn--primary btn--block" id="connect-done" data-act="close-sheet"><span>' + esc(C.done) + '</span></button></div></div>';
  }
  V.sheets.connect = function (S) {
    var sh = S.sheet, tab = sh.tab === 'qr' || sh.tab === 'code' ? sh.tab : 'nfc', step = sh.step || 'idle', settled = step === 'found' || step === 'asking' || step === 'added', body = '', line;
    var after = step === 'asking' ? askCard() : step === 'found' ? foundCard(S, sh) : step === 'added' ? addedCard(S, sh) : '';
    var guard = codeGuard(S), locked = !!guard.locked, err = locked ? C.errLocked : sh.error;
    if (tab === 'nfc') {
      line = step === 'searching' ? C.nfcSearching : settled ? C.nfcFound : sh.none ? C.nfcNone : C.nfcLine;
      body = '<div class="radar' + (sh.none ? ' is-none' : '') + '" id="connect-radar" data-step="' + step + '"><div class="radar__stage"><i class="radar__ring"></i><i class="radar__ring"></i><i class="radar__ring"></i>' + radarArt() + '</div>' +
        '<p class="cline" id="connect-line" role="status">' + esc(line) + '</p>' +
        (settled ? '' : '<button type="button" class="btn btn--primary btn--block" id="connect-sim" data-act="connect-sim" aria-disabled="' + (step === 'searching') + '">' + icon('connect') + '<span>' + esc(C.nfcSim) + '</span></button>') + '</div>';
    } else if (tab === 'qr') {
      line = settled ? C.qrFound : sh.none ? C.qrNone : C.qrLine;
      body = '<div class="qrscan' + (sh.none ? ' is-none' : '') + '" id="connect-qr" data-step="' + step + '"><div class="qrscan__field">' + h.img('fest:1', S, 'qrscan__photo', '') +
        '<span class="qrscan__shade" aria-hidden="true"></span><span class="qrscan__code" aria-hidden="true">' + (V.parts.qrSvg ? V.parts.qrSvg('FRIEND-' + prefix(S) + '-DEMO', 'A friend’s code in the viewfinder') : '') + '</span>' +
        '<span class="qrscan__frame" aria-hidden="true"><i class="qrscan__corner" data-c="tl"></i><i class="qrscan__corner" data-c="tr"></i><i class="qrscan__corner" data-c="bl"></i><i class="qrscan__corner" data-c="br"></i><i class="qrscan__beam"></i></span>' +
        '<span class="qrscan__hud" aria-hidden="true"><i class="qrscan__dot"></i>1×</span></div>' +
        '<p class="cline" id="connect-line" role="status">' + esc(line) + '</p>' +
        (settled ? '' : '<button type="button" class="btn btn--primary btn--block" id="connect-scan" data-act="connect-scan">' + icon('scan') + '<span>' + esc(C.qrScan) + '</span></button>' +
          '<button type="button" class="btn btn--quiet btn--block" id="connect-mine" data-act="open-qr" data-value="friend">' + icon('qr') + '<span>' + esc(C.qrMine) + '</span></button>') + '</div>';
    } else if (step === 'idle' || step === 'asking') {
      /* while the request is out the field rests (what you typed stays in it); the help line and the demo codes come back with the next try */
      var waiting = step === 'asking', shut = locked || waiting;
      if (waiting) err = '';
      body = '<form class="cform' + (err ? ' is-error' : '') + (locked ? ' is-locked' : '') + (waiting ? ' is-waiting' : '') + '" id="connect-form" data-act-submit="connect-code" data-locked="' + locked + '" data-tries="' + guard.tries + '" novalidate><label class="gfield__label" for="connect-input">' + esc(C.codeLabel) + '</label>' +
        '<div class="cform__row"><input class="input" id="connect-input" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="' + esc(prefix(S) + '-4412') + '" value="' + esc(sh.code || '') + '"' + (err ? ' aria-invalid="true" aria-describedby="connect-error"' : '') + (shut ? ' disabled' : '') + '>' +
        '<button type="submit" class="btn btn--primary' + (shut ? ' is-disabled' : '') + '" id="connect-go" aria-disabled="' + shut + '"' + (shut ? ' disabled' : '') + '><span>' + esc(C.codeGo) + '</span></button></div>' +
        (waiting ? '' : (err ? '<p class="cform__error" id="connect-error" role="alert">' + esc(err) + '</p>' : '<p class="cform__help" id="connect-help">' + esc(C.codeHelp) + '</p>') +
        '<div class="cform__demos"><span class="gfield__label">' + esc(C.demoLabel) + '</span><div class="chips chips--wrap" id="connect-demos">' + poolFor(S).slice(0, 4).map(function (p) {
          return '<button type="button" class="chip' + (has(S.friends || [], p.id) ? ' is-used' : '') + '" data-act="connect-demo" data-value="' + esc(codeOf(p, S)) + '">' + esc(codeOf(p, S)) + '</button>';
        }).join('') + '</div></div>') + '</form>';
    }
    return '<div class="chead"><div class="chead__text"><p class="chead__kicker">' + esc(C.cKicker) + '</p><h2 class="sheet__title t-display" id="connect-title">' + esc(C.cTitle) + '</h2></div>' +
      '<button type="button" class="chead__close" id="connect-close" data-act="close-sheet" aria-label="' + esc(C.cClose) + '">' + icon('x') + '</button></div>' +
      '<div class="seg" id="connect-tabs" role="tablist">' + C.tabs.map(function (t) {
        return '<button type="button" class="seg__opt' + on(t.id === tab) + '" role="tab" aria-selected="' + (t.id === tab) + '" data-act="connect-tab" data-value="' + t.id + '">' + esc(t.label) + '</button>';
      }).join('') + '</div>' +
      '<div class="cbody" id="connect-body" data-tab="' + tab + '" data-step="' + step + '">' + body + after + '</div>' +
      '<p class="fineprint" id="connect-note">' + esc(C.note + (L.isMinor(S) ? ' ' + C.noteMinor : '')) + '</p>';
  };

  /* =====================================================================================================
     THE EXTENSION  (state, actions, timers)
     ===================================================================================================== */
  function connectSheet(S) { return S.sheet && S.sheet.id === 'connect' ? S.sheet : null; }
  function resetConnect(sh, tab) { sh.tab = tab; sh.step = 'idle'; sh.foundId = null; sh.error = ''; sh.added = null; sh.none = false; sh.toGroup = false; }
  /* A16 · a wristband, a code or a typed code was read: the request goes out and the sheet shows nobody (step asking). The id is kept in the
     state only; nothing of the person is rendered until they accept (step found). */
  function found(S, sh, p) {
    if (!p) { sh.step = 'idle'; sh.foundId = null; sh.none = true; return; }
    sh.none = false; sh.error = ''; sh.foundId = p.id; sh.step = 'asking';
  }
  /* they accepted: now the person is shown, with the two ways to add them */
  function accept(ctx) {
    var S = ctx.S, sh = connectSheet(S); if (!sh || sh.step !== 'asking' || !sh.foundId) return;
    if (!person(sh.foundId, S)) { resetConnect(sh, sh.tab); return; }
    sh.step = 'found';
  }
  /* both agreed: they are your friend at once (and in your group when you asked for that); no second wait */
  function addNow(ctx, toGroup) {
    var S = ctx.S, sh = connectSheet(S); if (!sh || sh.step !== 'found' || !sh.foundId) return;
    var who = person(sh.foundId, S); if (!who) { resetConnect(sh, sh.tab); return; }
    sh.toGroup = !!toGroup;
    if (!has(S.friends, who.id)) S.friends.push(who.id);
    if (toGroup && !has(S.group.members, who.id)) S.group.members.push(who.id);
    if (toGroup) S.group.hint = false;
    sh.step = 'added'; sh.added = { id: who.id, group: toGroup };
    ctx.toast(toGroup ? fmt(C.groupToast, { name: who.name, n: score(S).score }) : fmt(C.friendToast, { name: who.name }), false, 'check');
  }
  var actions = {
    'open-connect': function (p, ctx) {
      var S = ctx.S; if (S.mode !== 'in') return;
      var tab = p.value === 'qr' || p.value === 'code' ? p.value : 'nfc';
      S.sheet = { id: 'connect', tab: tab, step: 'idle', foundId: null, code: '', error: '', added: null, none: false, toGroup: false };
      if (tab === 'code') return function () { ctx.focusQuiet(ctx.$('connect-input')); };
    },
    'connect-tab': function (p, ctx) {
      var sh = connectSheet(ctx.S); if (!sh) return;
      var tab = p.value === 'qr' || p.value === 'code' || p.value === 'nfc' ? p.value : sh.tab;
      resetConnect(sh, tab);
      if (tab === 'code') return function () { ctx.focusQuiet(ctx.$('connect-input')); };
    },
    'connect-sim': function (p, ctx) {
      var S = ctx.S, sh = connectSheet(S); if (!sh || sh.tab !== 'nfc' || sh.step !== 'idle') return;
      if (!nextCandidate(S)) { sh.none = true; return; }
      sh.none = false; sh.step = 'searching';
    },
    'connect-scan': function (p, ctx) {
      var S = ctx.S, sh = connectSheet(S); if (!sh || sh.tab !== 'qr' || sh.step !== 'idle') return;
      found(S, sh, nextCandidate(S));
    },
    'connect-demo': function (p, ctx) {
      var S = ctx.S, sh = connectSheet(S); if (!sh || sh.tab !== 'code' || sh.step !== 'idle' || codeGuard(S).locked) return;
      sh.code = String(p.value || ''); sh.error = '';
      return function () { var inp = ctx.$('connect-input'); if (inp) { inp.value = sh.code; ctx.focusQuiet(inp); } };
    },
    'connect-code': function (p, ctx) {
      var S = ctx.S, sh = connectSheet(S); if (!sh || sh.tab !== 'code' || sh.step !== 'idle') return;
      var guard = codeGuard(S); if (guard.locked) return;      /* five wrong codes in a row: the form rests for 30 s */
      var inp = ctx.$('connect-input'), raw = inp ? inp.value : sh.code, r = checkCode(raw, S);
      sh.code = String(raw || '').trim().toUpperCase().slice(0, 14);
      if (r.error) {
        sh.error = r.error;
        if (r.wrong) { guard.tries += 1; if (guard.tries >= CODE_TRIES) { guard.locked = true; guard.until = Date.now() + ctx.delay(CODE_LOCK_MS); sh.error = C.errLocked; } }
        return function () { ctx.focusQuiet(ctx.$('connect-input')); };
      }
      guard.tries = 0;
      found(S, sh, r.person);
    },
    /* A16 · connecting is mutual and the asking comes first: (searching ->) asking -> found (they accepted) -> added at once */
    'connect-add': function (p, ctx) { addNow(ctx, p.value === 'group'); },
    'open-group': function (p, ctx) {
      var S = ctx.S; if (S.mode !== 'in') return;
      ctx.closeSheet();
      var pg = { id: 'group' };
      if (!ctx.samePage(S.page, pg)) ctx.openPage(pg);
      ctx.top();
    },
    'group-edit': function (p, ctx) { return actions['open-group'](p, ctx); },
    'group-vibe': function (p, ctx) { var S = ctx.S; if (S.group && p.value) S.group.vibe = String(p.value).slice(0, 24); },
    'group-add': function (p, ctx) {
      var S = ctx.S, who = person(p.value, S); if (!who || !S.group || has(S.group.members, who.id) || !known(S, who.id)) return;
      S.group.members.push(who.id); S.group.hint = false;
      ctx.toast(fmt(C.addedToast, { name: who.name, n: score(S).score }), false, 'check');
    },
    'group-remove': function (p, ctx) {
      var S = ctx.S, i = S.group ? S.group.members.indexOf(p.value) : -1; if (i < 0) return;
      var who = person(p.value, S);
      S.group.members.splice(i, 1);
      if (S.sheet && S.sheet.id === 'member' && S.sheet.crewId === 'mine' && S.sheet.memberId === p.value) ctx.closeSheet();
      ctx.toast(fmt(C.removedToast, { name: who ? who.name : '' }));
    },
    'group-find': function (p, ctx) {
      var S = ctx.S; if (S.mode !== 'in' || !S.group) return;
      if (!S.group.members.length) { S.group.hint = true; return; }
      S.group.hint = false;
      if (!feedOpen(S)) { if (S.page && S.page.id === 'group') ctx.back(); return; }      /* Under 18 or Discover still off: there is no feed to go to */
      S.group.ready = true;
      ctx.closeSheet();
      S.page = null; S.tab = 'discover'; S.discover.pane = 'crews';
      ctx.top();
    },
    poke: function (p, ctx) {
      var S = ctx.S, sh = S.sheet; if (!sh || sh.id !== 'member' || sh.crewId !== p.id || sh.memberId !== p.value) return;
      var who = person(p.value, S); if (!who) return;
      var key = pokeKey(p.id, p.value), pk = S.pokes[key] || (S.pokes[key] = { n: 0, cool: false, coolUntil: 0, back: 0 });
      if (pokeMode(S, p.id) === 'light') {                    /* a stranger: one poke, and that is all */
        if (pk.n) return;
        pk.n = 1; pk.light = true;
        ctx.toast(fmt(C.pokeToast, { name: who.name }), false, 'spark');
        return;
      }
      if (pk.cool) return;                                    /* the cooldown: a tap does nothing */
      if (pk.light) { pk.n = 0; pk.light = false; pk.back = 0; }      /* poked once as a stranger, matched since: the full poke starts at one, and they can poke back */
      pk.n += 1; pk.cool = true; pk.coolUntil = Date.now() + ctx.delay(POKE_MS);
      sh.fx = pk.n;
      ctx.toast(fmt(C.pokeToast, { name: who.name }), false, 'spark');
      ctx.arm('poke:' + key, POKE_MS, function () { var x = ctx.S.pokes && ctx.S.pokes[key]; if (x) { x.cool = false; x.coolUntil = 0; } });
      if (pk.n === 1 && !pk.back) {                           /* they answer your first poke, once */
        ctx.arm('pokeback:' + key, POKE_BACK_MS, function () {
          var x = ctx.S.pokes && ctx.S.pokes[key]; if (!x || x.back) return;
          x.back = 1;
          ctx.toast(fmt(C.pokeBack, { name: who.name }), false, 'spark');
        });
      }
    },
    wave: function (p, ctx) {
      var S = ctx.S, sh = S.sheet; if (!sh || sh.id !== 'member' || sh.crewId !== p.id || sh.memberId !== p.value || pokeMode(S, p.id) !== 'full') return;
      var who = person(p.value, S), key = pokeKey(p.id, p.value); if (!who || S.social.waved[key]) return;
      S.social.waved[key] = true;
      ctx.toast(fmt(C.waveToast, { name: who.name }));
    },
    'add-friend': function (p, ctx) {
      var S = ctx.S, sh = S.sheet; if (!sh || sh.id !== 'member' || sh.crewId === 'mine' || sh.crewId !== p.id || sh.memberId !== p.value) return;
      var who = person(p.value, S), key = pokeKey(p.id, p.value); if (!who || S.social.asked[key]) return;
      S.social.asked[key] = true;
      ctx.toast(fmt(C.requestToast, { name: who.name }), false, 'check');
    }
  };
  var ext = {
    id: 'groups',
    initState: function (S) {
      var c = L.isMinor(S) ? D.minorCrew : D.myCrew;
      S.friends = [];
      S.group = { name: String(c.name || '').slice(0, NAME_MAX), vibe: (c.tags && c.tags[0]) || VIBES[0], members: c.members.filter(function (m) { return m.id !== 'me'; }).map(function (m) { return m.id; }), ready: false, hint: false };
      S.pokes = {};
      S.social = { waved: {}, asked: {}, code: { tries: 0, locked: false, until: 0 } };
    },
    attach: function (ctx) {
      ctxRef = ctx;
      /* typing never repaints: the name goes straight into the state, the code into the open sheet */
      ctx.root.addEventListener('input', function (e) {
        var t = e.target, S = ctx.S; if (!t || !t.id) return;
        if (t.id === 'group-name' && S.group) { S.group.name = String(t.value || '').slice(0, NAME_MAX); return; }
        if (t.id === 'connect-input') {
          var sh = connectSheet(S); if (!sh) return;
          var up = String(t.value || '').toUpperCase().slice(0, 14);
          if (up !== t.value) { var a = t.selectionStart, b = t.selectionEnd; t.value = up; try { t.setSelectionRange(a, b); } catch (err) { /* not selectable */ } }
          sh.code = up;
          if (sh.error && !codeGuard(S).locked) { sh.error = ''; ctx.render(); }
        }
      });
    },
    actions: actions,
    wrap: {
      /* 'mine' = a member of your own group or one of your friends: always allowed, also Under 18. Anything else is V9's rule (Discover must be
         open), and a member who keeps Discover off is nobody (A6): the tap does nothing. */
      'open-member': function (p, ctx, base) {
        var S = ctx.S, who;
        if (p.id !== 'mine') { who = person(p.value, S); if (!who || who.groupId !== p.id) return; return base(p); }
        if (S.mode !== 'in') return;
        who = person(p.value, S); if (!who || who.kind === 'member' || !known(S, who.id)) return;
        S.sheet = { id: 'member', crewId: 'mine', memberId: who.id };
      }
    },
    syncTimers: function (ctx) {
      ctxRef = ctx;
      var S = ctx.S, sh = connectSheet(S), guard = S.social && S.social.code;
      ctx.ensure('connect-search', !!sh && sh.step === 'searching', SEARCH_MS, function () {
        var S2 = ctx.S, s = connectSheet(S2); if (!s || s.step !== 'searching') return;
        found(S2, s, nextCandidate(S2));
      });
      ctx.ensure('connect-ask', !!sh && sh.step === 'asking', ASK_MS, function () { accept(ctx); });
      ctx.ensure('connect-lock', !!guard && !!guard.locked, CODE_LOCK_MS, function () {
        var g = ctx.S.social && ctx.S.social.code, s = connectSheet(ctx.S); if (!g) return;
        g.locked = false; g.tries = 0; g.until = 0;
        if (s) s.error = '';
      });
    }
  };
  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push(ext);

  W.V10_GROUPS = {
    version: '10.0',
    pool: POOL, minorPool: POOL_MINOR, vibes: VIBES, points: PTS, near: NEAR, copy: C,
    poolFor: function (S) { return poolFor(S).map(function (p) { return fromPool(p, cur(S), 'pool'); }); },
    person: person, role: roleOf, score: score, scoreOf: scoreOfGroup, rank: rank, builder: builder, addable: addable, pokeMode: function (groupId, S) { return pokeMode(cur(S), groupId); },
    checkCode: function (raw, S) { return checkCode(raw, cur(S)); },
    state: function () {
      var S = cur(), sh = connectSheet(S), pokes = {}, g = (S.social && S.social.code) || { tries: 0, locked: false };
      Object.keys(S.pokes || {}).forEach(function (k) { var x = S.pokes[k]; pokes[k] = { n: x.n, cool: !!x.cool, coolUntil: x.coolUntil || 0, back: x.back || 0 }; });
      return { score: S.group ? score(S).score : 0, ready: !!(S.group && S.group.ready), members: S.group ? S.group.members.slice() : [], friends: (S.friends || []).slice(), pokes: pokes,
        connect: sh ? { tab: sh.tab, step: sh.step, foundId: sh.foundId, code: sh.code, error: sh.error, added: sh.added ? { id: sh.added.id, group: !!sh.added.group } : null, tries: g.tries, locked: !!g.locked } : null };
    }
  };
})();
