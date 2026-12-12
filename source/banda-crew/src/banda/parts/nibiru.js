/* assets/v11_nibiru.js — BANDA V11 · NIBIRU's own shop, guide, wallet, tasks and rewards (V10 showed Beach, Please!'s in NIBIRU mode).
   Prices and facts: nibiru.net, read 12 December 2026 (home, /promenada, /event/*, /intrebari-frecvente, /cum-ajungi, /legal/regulament).
   L.useFestival calls before() first (Beach, Please!'s objects back in place, so V10's own copy overrides land where they always did)
   and after(id, minor) last (NIBIRU's objects on top). Every view reads D.* when it draws, so nothing else has to know. */
(function () {
  'use strict';
  var W = window, D = W.V6_DATA;
  if (!D) return;
  var KEYS = ['tickets', 'tiers', 'camping', 'upgrade', 'topup', 'pages', 'pagesSource', 'guest', 'pass', 'tasks', 'editions', 'meCopy', 'entry'];
  var BP = {}; KEYS.forEach(function (k) { BP[k] = D[k]; });
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function mix(o, p) { var c = clone(o); Object.keys(p).forEach(function (k) { c[k] = p[k]; }); return c; }

  var PROM = ['Entry to the Promenade, every evening from 17:00 to 03:00', 'Concerts on the Center Stage from 21:00', 'Street shows, acrobats and fire acts', 'Museum of Planets and the MINA immersive projections', 'Under 5s go in free'];
  function fest(id, name, price, dates, who, rate, tone, photo, extra) {
    return { id: id, name: name, price: price, line: who, short: who, unit: 'full pass', tone: tone, photo: photo, badge: '', kindLabel: 'Festival', chooseCta: 'Choose this festival',
      perks: [dates + ' 2027', who, 'Promenade included'],
      full: [dates + ' 2027, NIBIRU Arena', who, 'General Access for every day of the festival', 'Promenade entry included'].concat(rate ? ['Or pay in instalments: ' + rate] : []).concat(extra || []).concat(['Non-refundable']) };
  }
  var NAMED = 'Named ticket: add the full name within 7 days (75 lei after that)';

  function build(minor) {
    var garden = minor ? 'Garden Hall' : 'Beer Garden', N = {};
    N.tickets = mix(BP.tickets, {
      segments: [{ id: 'pass', label: 'Promenade' }, { id: 'camping', label: 'Festivals' }, { id: 'extras', label: 'Extras' }],
      allCta: 'See Promenade, festivals and extras',
      extrasLead: 'Nights out, the bus and your drinks. Add them in one tap.',
      note: 'Prices from nibiru.net, read 12 Dec 2026, for the 2027 season. Online prices rise in steps. Purchases here are simulated.',
      doneLineGuest: 'Show the ticket at the gate. Arena and ' + garden + ' tickets are swapped for a wristband there.'
    });
    N.tiers = [
      { id: 'prom_day', rank: 0, name: 'Promenade day ticket', price: 10, line: 'Pick your evening in advance', short: 'Pick your evening in advance', rights: [], unit: 'a day', tone: 'ember', photo: 'fest:0', kindLabel: 'Promenade', chooseCta: 'Choose this ticket',
        perks: ['Center Stage concerts included', 'Open 17:00 to 03:00', 'Rises to 35 lei from 24 July'], full: PROM.concat(['Price now, online. It goes up in steps, to 35 lei from 24 July 2027', 'Not a named ticket']) },
      { id: 'prom_any', rank: 1, name: 'Promenade Any-Day', price: 15, line: 'Come on any evening of the season', short: 'Come on any evening of the season', rights: [], unit: 'a day', tone: 'violet', photo: 'fest:1', badge: 'No date needed', kindLabel: 'Promenade', chooseCta: 'Choose this ticket',
        perks: ['Use it any evening you like', 'Center Stage concerts included', 'Open 17:00 to 03:00'], full: ['Valid on any one evening, 24 June to 5 September 2027'].concat(PROM, ['Not a named ticket']) }
    ];
    N.camping = { rule: 'Every festival ticket also opens the Promenade. Prices are for the full pass.', items: [
      fest('f_galaxia', 'Galaxia Festival', 539, '15–18 July', 'Becky G, Lucenzo', '10 lei now, then 9 × 64.77 lei', 'ember', 'fest:2'),
      fest('f_nebula', 'Nebula X', 199, '22–25 July', 'EDM, techno and house, four nights', '10 lei now, then 9 × 23.21 lei', 'violet', 'fest:3'),
      fest('f_rock', 'Rock Days', 239, '31 July – 1 August', 'Europe, Alternosfera, Vița de Vie', '10 lei now, then 9 × 28.10 lei', 'steel', 'fest:1', [NAMED]),
      fest('f_kpop', 'K-Pop Days', 439, '6–8 August', 'Three days of K-Pop', '10 lei now, then 9 × 52.54 lei', 'sky', 'fest:0', [NAMED]),
      fest('f_stardust', 'Stardust', 239, '13–15 August', '2 Unlimited, Haddaway, ATC', '9.90 lei now, then 10 × 25.30 lei', 'gold', 'fest:2', [NAMED]),
      fest('f_popcorn', 'Popcorn Days', 119, '24–25 August', 'Alexandra Stan, INNA', '', 'ember', 'fest:3', [NAMED]),
      fest('f_retro', 'RETROGRADE', 469, '27–29 August', 'Robin Thicke and the hits of the 2000s', '10 lei now, then 9 × 56.21 lei', 'violet', 'fest:1', [NAMED])
    ] };
    N.extras = [
      { id: 'nb_garden', icon: 'mic', name: garden + ' concert', line: 'BDLP, Luis Gabriel, Tzancă Uraganu and more. Promenade included', price: 79, unit: 'from, a night' },
      { id: 'nb_balkan', icon: 'ticket', name: 'Balkan Fire at the Arena', line: 'Leo de la Roșiori · 29 June, 30 July, 19 August 2027', price: 99, unit: 'from, a night' },
      { id: 'nb_bus', icon: 'bus', name: 'NIBIRU bus', line: 'One ride from Constanța, Mangalia or the resorts. Under 6s free', price: 20, unit: 'a ride' },
      { id: 'nb_drinks', icon: 'coin', name: minor ? 'Soft drinks voucher' : 'Drinks voucher', line: minor ? 'Spend it on the Promenade' : 'Spend it at the bars on the Promenade', price: 25, unit: 'voucher' }
    ];
    N.upgrade = mix(BP.upgrade, { title: 'Upgrade ticket', line: 'You have the {tier}. You pay only the difference.', top: 'You already have the Any-Day ticket.', note: 'The difference between the two online prices. Simulated: nothing is charged.', minorNote: 'Purchases for an under-18 are approved by their guardian.', official: {} });
    N.topup = mix(BP.topup, { title: 'Top up NIBIRU card', feePct: 0, cta: 'Top up {n} lei', askCta: 'Ask guardian for {n} lei', note: 'The card is for people who pay with cash; bank cards work everywhere inside. Simulated: nothing is charged.', minorNote: 'Your guardian approves top-ups on an Under 18 account.', doneToast: '+{n} lei on your NIBIRU card' });
    N.meCopy = mix(BP.meCopy, { balance: 'NIBIRU card balance', bought: 'On your account', onBand: 'on your account', buyCta: 'Buy NIBIRU tickets', upgradeCta: 'Upgrade ticket' });
    N.entry = clone(BP.entry);
    N.guest = mix(BP.guest, {
      plan: [{ act: 'open-page', value: 'travel', icon: 'bus', title: 'Getting there', sub: 'NIBIRU bus, train, car' }, { act: 'open-page', value: 'stay', icon: 'tent', title: 'Where to stay', sub: 'Costinești and nearby' }, { act: 'open-page', value: 'checkin', icon: 'qr', title: 'Tickets and entry', sub: 'What opens what' }],
      infoTitle: 'Resort info', info: ['cashless', 'age', 'rules', 'faq', 'help'] });
    N.pagesSource = BP.pagesSource;
    N.pages = [
      { id: 'travel', group: 'plan', icon: 'bus', title: 'Getting here', line: 'Bus, train, car, plane', src: 'nibiru.net/cum-ajungi', blocks: [
        { t: 'lead', text: 'NIBIRU is between Costinești and Tuzla, about 3 hours from Bucharest.' },
        { t: 'facts', items: [{ k: 'From Costinești', v: 'About 5 minutes' }, { k: 'From Tuzla', v: 'About 5 minutes' }, { k: 'From Eforie', v: 'About 15 minutes' }, { k: 'From Constanța', v: 'About 25 minutes' }, { k: 'From Mamaia', v: 'About 35 minutes' }] },
        { t: 'list', title: 'The NIBIRU bus · 20 lei a ride', items: ['Constanța', 'Eforie Nord and Eforie Sud', 'Olimp and Neptun', 'Jupiter, Venus and Saturn', 'Mangalia', 'Children under 6 ride free'] },
        { t: 'list', title: 'Other ways', items: ['Train: the best choice on busy days, then a local transfer', 'Car: A2 to Constanța, then the DN39 south. Parking areas are limited on big nights', 'Plane: Constanța (CND) is the closest airport, Bucharest (OTP) has the most flights'] },
        { t: 'note', icon: 'bus', text: 'On a big Arena night, avoid driving late. The train and the bus move better.' }] },
      { id: 'stay', group: 'plan', icon: 'tent', title: 'Where to stay', line: 'Costinești and the resorts nearby', src: 'nibiru.net/intrebari-frecvente', blocks: [
        { t: 'lead', text: 'Costinești is about 5 minutes away and has rooms for every budget. Nearby resorts are on the NIBIRU bus route.' },
        { t: 'note', icon: 'info', text: 'NIBIRU suggests valiza.ro for places to stay in Costinești.' },
        { t: 'cta', label: 'How to get here', act: 'open-page', value: 'travel' }] },
      { id: 'checkin', group: 'plan', icon: 'qr', title: 'Tickets and entry', line: 'What each ticket opens', src: 'nibiru.net', blocks: [
        { t: 'steps', items: ['Promenade ticket: the Promenade and the Center Stage concerts.', 'Arena or ' + garden + ' ticket: that event, with the Promenade included. You swap it for a wristband at the entrance.', 'Some festivals use named tickets. Add the name within 7 days, or it costs 75 lei.', 'Upgrade a ticket any time from your NIBIRU account.'] },
        { t: 'note', icon: 'info', text: 'Bring a damaged wristband and its ticket to a Resolution Point to get a new one.' },
        { t: 'cta', label: 'See tickets', act: 'open-tickets', value: 'pass' }] },
      { id: 'cashless', group: 'site', icon: 'wallet', title: 'Paying inside', line: 'Bank card or NIBIRU card, no cash', src: 'nibiru.net/legal/regulament', blocks: [
        { t: 'lead', text: 'NIBIRU takes no cash. Pay with your bank card, or load cash onto a NIBIRU card.' },
        { t: 'facts', items: [{ k: 'Card deposit', v: '5 lei, returned when you hand the card back' }, { k: 'Highest top-up', v: '5,000 lei' }, { k: 'Where', v: 'Card points at NIBIRU Arena' }, { k: 'Money left over', v: 'Ask for it back at the card points the same day, before closing. It isn’t refunded later' }] },
        { t: 'note', icon: 'coin', text: 'Keep the card safe. A lost card can’t be refunded.' }] },
      { id: 'vip', group: 'site', icon: 'crown', title: 'What’s inside', line: 'Promenade, Arena, ' + garden + ', The Fool', src: 'nibiru.net/locations', blocks: [
        { t: 'lead', text: 'The Promenade is the heart of the resort. The venues around it have their own tickets.' },
        { t: 'list', title: 'On the Promenade', items: ['Center Stage concerts every evening', '40 m Ferris Wheel, zip line and Roller Ring', 'Museum of Planets and MINA projections', 'Hype Play, for families with children', 'Basketball court and two padel courts', 'More than 30 restaurants and cafés'] },
        { t: 'list', title: 'With their own ticket', items: ['NIBIRU Arena: the festivals and the big nights', garden + ': 1,000 seats and live music every evening', 'The Fool: open-air stand-up comedy'] }] },
      { id: 'age', group: 'rules', icon: 'shield', title: 'Age and documents', line: 'All ages · what minors need', src: 'nibiru.net/intrebari-frecvente', blocks: [
        { t: 'facts', items: [{ k: 'Under 5', v: 'Free on the Promenade' }, { k: 'Under 15 at events', v: 'Only with a parent, or an adult with a notarised authorisation, who also holds a ticket' }, { k: 'Aged 15–17', v: 'On your own, with the signed Parental Consent form, in original' }, { k: '18 or over', v: 'Your ID and your ticket' }] },
        { t: 'note', icon: 'shield', text: minor ? 'Some areas are closed to under-18s.' : 'Alcohol and tobacco are not sold to anyone under 18. Some areas are closed to minors.' },
        { t: 'note', icon: 'info', text: 'Each event can set its own age rule. Check its page before you buy.' }] },
      { id: 'rules', group: 'rules', icon: 'ban', title: 'Rules', line: 'What stays outside', src: 'nibiru.net/legal/regulament', blocks: [
        { t: 'list', title: 'Not allowed inside', items: ['Dangerous objects', 'Fireworks and anything flammable', 'Drugs of any kind'] },
        { t: 'list', title: 'Good to know', items: ['Everyone goes through a security check', 'No entry by car without a permit', 'Keep your wristband on all night', 'Tickets are non-refundable'] }] },
      { id: 'faq', group: 'rules', icon: 'info', title: 'FAQ', line: 'The six questions everyone asks', src: 'nibiru.net/intrebari-frecvente', blocks: [{ t: 'qa', items: [
        { q: 'When is NIBIRU open?', a: 'The 2027 season runs from 24 June to 5 September, 74 days, every evening from 17:00. This sketch stands on Thursday 15 July, day 22.' },
        { q: 'What does the Promenade cost?', a: 'For 2027, online now: 10 lei for a chosen day or 15 lei Any-Day. The price rises in steps to 35 lei from 24 July.' },
        { q: 'I have a festival ticket. Do I also pay for the Promenade?', a: 'No. Every NIBIRU festival or event ticket includes it.' },
        { q: 'Can I buy on the day?', a: 'Yes, while there is room. Buying online before the day is cheaper and faster.' },
        { q: 'Can I get a refund?', a: 'Tickets are non-refundable. If an event is cancelled, NIBIRU writes to you and you choose another event or your money back.' },
        { q: 'Are disabled visitors admitted free?', a: 'Yes, after a short form on nibiru.net. Tickets arrive within 7 working days.' }] }] },
      { id: 'help', group: 'rules', icon: 'medical', title: 'Help and emergency', line: '112 · first aid · Resolution Point', src: 'nibiru.net/intrebari-frecvente', blocks: [
        { t: 'facts', items: [{ k: 'Emergency', v: '112 (police, ambulance, fire)' }, { k: 'First aid', v: 'First-aid points and medical teams on site' }, { k: 'Resolution Point', v: 'Ticket, wristband or entry problems, face to face' }, { k: 'Lost a child?', v: 'Go to the nearest security guard or info point' }] }] }
    ];
    var P = clone(BP.pass), R = {
      1: { title: '+10 lei on your NIBIRU card', line: 'Spend it anywhere on the Promenade' },
      3: { title: '+20 lei on your NIBIRU card', line: 'Spend it anywhere on the Promenade' },
      4: { title: '20% off NIBIRU merch', line: 'One purchase at the merch stand' },
      5: { short: 'Ferris Wheel', icon: 'wheel', title: 'A ride on the Ferris Wheel', line: '40 metres up, sea on one side, lights on the other', go: 'wheel' },
      6: { title: '+30 lei on your NIBIRU card', line: 'Spend it anywhere on the Promenade' },
      7: { short: 'Any-Day Ticket', icon: 'ticket', title: 'A Promenade Any-Day ticket', line: 'Come back on any evening you like' },
      8: { short: '2027 First Pick', title: 'First pick for 2027', line: 'First in line when the 2027 festivals go on sale', minor: { title: 'First pick for 2027', line: 'First in line when the 2027 festivals go on sale' } } };
    P.title = 'Season Pass'; P.rewardsTitle = 'Season Pass rewards'; P.railLabel = 'Season Pass rewards';
    P.walletLabel = 'NIBIRU card balance: {n} lei'; P.claimLeiToast = '+{n} lei · NIBIRU card balance {total} lei';
    P.levels.forEach(function (x) { var r = R[x.level]; if (!r) return; if (x.level === 5 || x.level === 7) delete x.go; Object.keys(r).forEach(function (k) { x[k] = r[k]; }); });
    N.pass = P;
    var T = clone(BP.tasks), TT = { checkin: 'Check in at NIBIRU Arena', water: 'See the Planet Museum', crew: 'Find your group', bingo: 'Get a row in Bingo' };
    T.list.forEach(function (t) { if (TT[t.id]) t.title = TT[t.id]; if (t.id === 'water') { t.icon = 'star'; t.cta = 'Check in'; } });
    N.tasks = T;
    N.editions = { y2025: { title: 'Last summer', aside: 'They played the Arena', note: 'NIBIRU Arena · summer 2026 · as listed on nibiru.net', artists: [
      { name: 'Steve Aoki', blurb: 'Astral Night', day: '' }, { name: 'Timbaland', blurb: 'Retrograde', day: '' }, { name: 'Busta Rhymes', blurb: 'Retrograde', day: '' },
      { name: 'INNA', blurb: 'Galaxia Festival', day: '' }, { name: 'Fat Joe', blurb: 'Retrograde', day: '' }, { name: 'Black Coffee', blurb: 'Nebula X', day: '' }] } };
    return N;
  }

  var made = {};
  W.V11_FEST = {
    before: function () { KEYS.forEach(function (k) { D[k] = BP[k]; }); D.money = null; D.passInfo = null; D.extrasNow = null; },
    after: function (id, minor) {
      if (id !== 'nb') return;
      var key = minor ? 'minor' : 'adult', N = made[key] || (made[key] = build(minor));
      KEYS.forEach(function (k) { D[k] = N[k]; });
      D.money = 'lei'; D.extrasNow = N.extras;
      D.passInfo = { dates: '24 June – 5 September 2027', place: 'NIBIRU, Costinești', aside: '2027 season', days: 74 };
    }
  };
})();
