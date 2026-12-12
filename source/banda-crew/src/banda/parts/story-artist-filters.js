/* assets/story_artist_filters.js — BANDA V11 · Main-stage artist filters for the Night Story (adds to V10; removes nothing).
   The idea: the phone already knows two things about every photo and video in the gallery: WHEN it was taken (EXIF DateTimeOriginal,
   or a video's creation date) and WHERE (EXIF GPS, or a video's ISO 6709 location). The app knows the timetable. So:
     time inside a Main Stage set's window  +  location inside the Main Stage geofence  =  "you were at that set"
   and the Story suggests that artist's own filter. Time alone is not enough (you may have been at the Food Row while INNA played),
   and a file with no location never counts: no guessing.
   Everything runs on the phone. Nothing is uploaded; only the time and the place are read, and only after the user picks files.
   Three demo galleries (Yeat · the night of Friday 10 July 2026, INNA · Saturday 11 July 2026, Travis Scott · Beach, Please! 2024)
   show the three outcomes side by side; "Import from my gallery" runs the same matcher on real files.
   Hooks into the V10 studio without touching it: a card is placed above the player, an overlay inside the frame (.sf), and the base
   look is switched with the studio's own Raw / look buttons, so the studio's state and the app's state stay the studio's. */
(function () {
  'use strict';
  var W = window, doc = document;

  /* ───────────── the places: Main Stage geofences per edition (2026 and NIBIRU from the 3D map's own GPS calibration, about 7 m; 2024 is a demo value) ───────────── */
  var FENCES = {
    2026: { main: { lat: 43.96449, lng: 28.64142, r: 115, name: 'Main Stage' },
      zones: [{ lat: 43.96564, lng: 28.64429, name: 'Food Row' }, { lat: 43.96488, lng: 28.64603, name: 'Essence Stage' }, { lat: 43.96354, lng: 28.64321, name: 'Nibiru Arena' }, { lat: 43.96628, lng: 28.64249, name: 'Amusement Park' }, { lat: 43.96690, lng: 28.64673, name: 'Camping' }, { lat: 43.96359, lng: 28.64715, name: 'Beach' }] },
    'nb-arena': { main: { lat: 43.96362, lng: 28.64325, r: 100, name: 'NIBIRU Arena' },
      zones: [{ lat: 43.96486, lng: 28.64610, name: 'Center Stage' }, { lat: 43.96480, lng: 28.64428, name: 'Promenade' }, { lat: 43.96554, lng: 28.64206, name: 'Ferris Wheel' }, { lat: 43.96606, lng: 28.64154, name: 'Beer Garden' }, { lat: 43.96359, lng: 28.64715, name: 'Beach' }] },
    2024: { main: { lat: 43.9476, lng: 28.6386, r: 160, name: 'Main Stage, Costinești' },
      zones: [{ lat: 43.9497, lng: 28.6421, name: 'Gates' }, { lat: 43.9459, lng: 28.6440, name: 'Beach' }] }
  };

  /* ───────────── the timetable: the app's own Main Stage sets (V6_DATA) plus one archived set ───────────── */
  var DAY = { d1: '2026-07-08', d2: '2026-07-09', d3: '2026-07-10', d4: '2026-07-11', d5: '2026-07-12' };
  var ARCHIVE = [   /* Travis Scott closed Beach, Please! 2024 on Sunday 14 July, about three hours late (press reports); the hour is approximate */
    { id: 'a24_travis', artist: 'Travis Scott', date: '2024-07-14', time: '23:30', end: '02:00', approx: true, edition: 2024, dayLabel: 'Sun 14 Jul 2024' }
  ];
  function mins(date, hhmm) { var d = date.split('-'), t = hhmm.split(':'); return Date.UTC(+d[0], +d[1] - 1, +d[2], +t[0], +t[1]) / 60000; }
  function nightStart(date, hhmm) { var m = mins(date, hhmm); return Number(hhmm.split(':')[0]) < 12 ? m + 1440 : m; }   /* 01:00 on "Friday" is Saturday's 01:00 */
  /* NIBIRU's big stage is the Arena; its demo nights are 27 to 30 August 2026 (most hours are estimates, shown with ~) */
  var NB_DAY = { n1: '2026-08-27', n2: '2026-08-28', n3: '2026-08-29', n4: '2026-08-30' };
  function inNb() { try { return W.BANDA.state.festival === 'nb'; } catch (e) { return false; } }
  function nbSchedule() {
    var F = ((W.V6_DATA || {}).fest || {}).nb || {}, out = [];
    F = F.archive || F;      /* last summer's nights; the 2027 festivals have no act hours yet */
    (F.sets || []).forEach(function (s) {
      if (s.stageId !== 'arena' || !NB_DAY[s.day]) return;
      var a = nightStart(NB_DAY[s.day], s.time), b = nightStart(NB_DAY[s.day], s.end || s.time), day = (F.days || []).filter(function (d) { return d.id === s.day; })[0];
      if (b <= a) b += 1440;
      out.push({ id: s.id, artist: s.artist, a: a, b: b, time: s.time, end: s.end, approx: s.timeVerified === false, edition: 'nb-arena', dayLabel: day.dow + ' ' + day.num + ' Aug 2026' });
    });
    return out;
  }
  function schedule() {
    if (inNb()) return nbSchedule();
    var D = { sets: (((W.V6_DATA || {}).fest || {}).bp || W.V6_DATA || {}).sets, days: (((W.V6_DATA || {}).fest || {}).bp || W.V6_DATA || {}).days }, out = [];
    (D.sets || []).forEach(function (s) {
      if (s.stageId !== 'main' || !DAY[s.day]) return;
      var a = nightStart(DAY[s.day], s.time), b = nightStart(DAY[s.day], s.end || s.time);
      if (b <= a) b += 1440;
      var day = (D.days || []).filter(function (d) { return d.id === s.day; })[0];
      out.push({ id: s.id, artist: s.artist, a: a, b: b, time: s.time, end: s.end, approx: s.timeVerified === false, edition: 2026, dayLabel: day ? day.dow + ' ' + day.num + ' Jul 2026' : s.day });
    });
    ARCHIVE.forEach(function (s) { var a = nightStart(s.date, s.time), b = nightStart(s.date, s.end); if (Number(s.time.split(':')[0]) >= 12) a = mins(s.date, s.time); if (b <= a) b += 1440; out.push({ id: s.id, artist: s.artist, a: a, b: b, time: s.time, end: s.end, approx: s.approx, edition: s.edition, dayLabel: s.dayLabel }); });
    return out;
  }

  /* ───────────── the matcher (pure) ───────────── */
  var GRACE = 5;   /* minutes either side of a set: walk-ons and encores */
  function dist(a, b) {
    var R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function where(edition, p) {
    var f = FENCES[edition] || FENCES[2026], d = dist(f.main, p);
    if (d <= f.main.r) return { inside: true, name: f.main.name, m: Math.round(d) };
    var best = null;
    f.zones.forEach(function (z) { var dz = dist(z, p); if (!best || dz < best.m) best = { name: z.name, m: Math.round(dz) }; });
    if (!best || best.m > 1500) best = { name: 'away from the festival', m: Math.round(d) };
    return { inside: false, name: best.name, m: best.m, fromMain: Math.round(d) };
  }
  /* item: { id, takenAt: 'YYYY-MM-DDTHH:MM' (festival local time) | null, lat, lng (or null), kind, src, label } */
  function match(items) {
    var sch = schedule(), byArtist = {}, rows = items.map(function (it) {
      if (!it.takenAt) return { it: it, verdict: 'notime' };
      var m = mins(it.takenAt.slice(0, 10), it.takenAt.slice(11, 16));
      var set = sch.filter(function (s) { return m >= s.a - GRACE && m < s.b + GRACE; }).sort(function (x, y) { return Math.abs(m - (x.a + x.b) / 2) - Math.abs(m - (y.a + y.b) / 2); })[0] || null;
      if (it.lat == null || it.lng == null) return { it: it, set: set, verdict: 'noplace' };
      var w = where(set ? set.edition : inNb() ? 'nb-arena' : Number(it.takenAt.slice(0, 4)) <= 2024 ? 2024 : 2026, it);
      if (!set) return { it: it, place: w, verdict: 'noset' };
      if (!w.inside) return { it: it, set: set, place: w, verdict: 'elsewhere' };
      (byArtist[set.id] = byArtist[set.id] || { set: set, n: 0 }).n++;
      return { it: it, set: set, place: w, verdict: 'main' };
    });
    var top = Object.keys(byArtist).map(function (k) { return byArtist[k]; }).sort(function (a, b) { return b.n - a.n; })[0] || null;
    return { rows: rows, best: top ? top.set : null, count: top ? top.n : 0, total: items.length };
  }

  /* ───────────── reading the metadata of real files, on the phone ───────────── */
  function exifJpeg(buf) {
    var v = new DataView(buf), off = 2, out = {};
    if (v.getUint16(0) !== 0xFFD8) return out;
    while (off + 4 < v.byteLength) {
      var mk = v.getUint16(off), len = v.getUint16(off + 2);
      if (mk === 0xFFE1 && v.getUint32(off + 4) === 0x45786966) { tiff(v, off + 10, out); break; }
      if ((mk & 0xFF00) !== 0xFF00) break;
      off += 2 + len;
    }
    return out;
  }
  function tiff(v, base, out) {
    var le = v.getUint16(base) === 0x4949;
    var u16 = function (o) { return v.getUint16(base + o, le); }, u32 = function (o) { return v.getUint32(base + o, le); };
    var str = function (o, n) { var s = ''; for (var i = 0; i < n; i++) { var c = v.getUint8(base + o + i); if (!c) break; s += String.fromCharCode(c); } return s; };
    var rat = function (o, k) { var a = []; for (var i = 0; i < k; i++) a.push(u32(o + i * 8) / (u32(o + i * 8 + 4) || 1)); return a; };
    function ifd(o, fn) { var n = u16(o); for (var i = 0; i < n; i++) { var e = o + 2 + i * 12; fn(u16(e), u16(e + 2), u32(e + 4), e + 8); } }
    var exifAt = 0, gpsAt = 0;
    ifd(u32(4), function (tag, type, count, vo) { if (tag === 0x8769) exifAt = u32(vo); if (tag === 0x8825) gpsAt = u32(vo); if (tag === 0x0132 && !out.dt) out.dt = str(u32(vo), 19); });
    if (exifAt) ifd(exifAt, function (tag, type, count, vo) { if (tag === 0x9003) out.dt = str(u32(vo), 19); if (tag === 0x9011) out.tz = str(count > 4 ? u32(vo) : vo - 0, 6); });
    if (gpsAt) {
      var g = {};
      ifd(gpsAt, function (tag, type, count, vo) { if (tag === 1 || tag === 3) g[tag] = String.fromCharCode(v.getUint8(base + vo)); if (tag === 2 || tag === 4) g[tag] = rat(u32(vo), 3); });
      var dms = function (a) { return a ? a[0] + a[1] / 60 + a[2] / 3600 : null; };
      if (g[2] && g[4]) { out.lat = dms(g[2]) * (g[1] === 'S' ? -1 : 1); out.lng = dms(g[4]) * (g[3] === 'W' ? -1 : 1); }
    }
    return out;
  }
  /* a video: the ISO 6709 location string and the creation date are plain text in the moov box (QuickTime keys or ©xyz) */
  function videoMeta(buf) {
    var bytes = new Uint8Array(buf), s = '', i, out = {};
    for (i = 0; i < bytes.length; i++) { var c = bytes[i]; s += c >= 32 && c < 127 ? String.fromCharCode(c) : ' '; }
    var loc = /([+-]\d{1,2}\.\d{2,})([+-]\d{1,3}\.\d{2,})/.exec(s);
    if (loc) { out.lat = Number(loc[1]); out.lng = Number(loc[2]); }
    var dt = /(20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d)([+-]\d{2}:?\d{2}|Z)?/.exec(s);
    if (dt) out.iso = dt[1] + (dt[2] || '');
    return out;
  }
  function bucharest(date) {   /* festival local time, whatever the phone's zone */
    try {
      var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date), o = {};
      p.forEach(function (x) { o[x.type] = x.value; });
      return o.year + '-' + o.month + '-' + o.day + 'T' + o.hour + ':' + o.minute;
    } catch (e) { return null; }
  }
  function readFile(f) {
    var isVid = /^video\//.test(f.type), slice = isVid ? Promise.all([f.slice(0, 4 << 20).arrayBuffer(), f.size > 4 << 20 ? f.slice(f.size - (4 << 20)).arrayBuffer() : Promise.resolve(new ArrayBuffer(0))]) : f.slice(0, 256 << 10).arrayBuffer().then(function (b) { return [b]; });
    return slice.then(function (parts) {
      var m = {}, takenAt = null;
      if (isVid) { parts.forEach(function (b) { var x = videoMeta(b); if (x.lat != null && m.lat == null) { m.lat = x.lat; m.lng = x.lng; } if (x.iso && !m.iso) m.iso = x.iso; }); if (m.iso) takenAt = /[+-Z]/.test(m.iso.slice(19)) ? bucharest(new Date(m.iso.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'))) : m.iso.slice(0, 16); }
      else { try { m = exifJpeg(parts[0]); } catch (e) { m = {}; } if (m.dt && /^\d{4}:\d\d:\d\d \d\d:\d\d/.test(m.dt)) takenAt = m.dt.slice(0, 10).replace(/:/g, '-') + 'T' + m.dt.slice(11, 16); }
      return { id: 'f' + Math.random().toString(36).slice(2, 8), kind: isVid ? 'video' : 'photo', src: URL.createObjectURL(f), label: f.name, takenAt: takenAt, lat: m.lat != null ? m.lat : null, lng: m.lng != null ? m.lng : null, real: true };
    }, function () { return { id: 'f' + Math.random().toString(36).slice(2, 8), kind: 'photo', src: '', label: f.name, takenAt: null, lat: null, lng: null, real: true }; });
  }

  /* ───────────── the three demo galleries (the pictures are the story's own camera roll; the metadata is what a phone would write) ───────────── */
  function at(base, dm) { return { lat: base.lat + dm[0] / 111320, lng: base.lng + dm[1] / (111320 * Math.cos(base.lat * Math.PI / 180)) }; }
  var M26 = FENCES[2026].main, M24 = FENCES[2024].main;
  function z(ed, name) { return FENCES[ed].zones.filter(function (q) { return q.name === name; })[0]; }
  function item(pic, takenAt, p) { return { pic: pic, takenAt: takenAt, lat: p ? p.lat : null, lng: p ? p.lng : null }; }
  var DEMOS = {
    yeat: { label: 'Yeat', sub: 'Fri 10 Jul, night', items: [
      item('carnival', '2026-07-11T00:12', at(z(2026, 'Amusement Park'), [10, 4])),
      item('v_crowd', '2026-07-11T01:04', at(M26, [-61, 8])),
      item('backstage', '2026-07-11T01:26', at(M26, [-44, -26])),
      item('v_fire', '2026-07-11T01:51', at(M26, [-70, 30])),
      item('chaos', '2026-07-11T02:58', at(z(2026, 'Camping'), [3, -5]))] },
    inna: { label: 'INNA', sub: 'Sat 11 Jul', items: [
      item('squad', '2026-07-11T20:41', at(z(2026, 'Food Row'), [8, -12])),
      item('artist', '2026-07-11T21:07', at(M26, [-38, 22])),
      item('v_stage', '2026-07-11T21:22', at(M26, [-52, -14])),
      item('lasers', '2026-07-11T21:48', at(M26, [-30, 41])),
      item('snack', '2026-07-11T22:31', at(z(2026, 'Food Row'), [-6, 9]))] },
    travis: { label: 'Travis Scott', sub: 'BP 2024', items: [
      item('gates', '2024-07-14T21:10', at(z(2024, 'Gates'), [2, 3])),
      item('crowd', '2024-07-15T00:18', at(M24, [-48, 10])),
      item('v_fire', '2024-07-15T00:41', at(M24, [-35, -18])),
      item('lasers', '2024-07-15T01:09', at(M24, [-58, 24])),
      item('sunrise', '2024-07-15T05:02', at(z(2024, 'Beach'), [-20, 15]))] }
  };
  var MNB = FENCES['nb-arena'].main;
  var NB_DEMOS = {
    aoki: { label: 'Steve Aoki', sub: '27 Aug 2026', items: [
      item('squad', '2026-08-27T21:30', at(z('nb-arena', 'Center Stage'), [6, -8])),
      item('v_stage', '2026-08-28T01:12', at(MNB, [-40, 18])),
      item('backstage', '2026-08-28T01:40', at(MNB, [-62, -20])),
      item('lasers', '2026-08-28T02:21', at(MNB, [-35, 30])),
      item('food', '2026-08-28T02:50', at(z('nb-arena', 'Promenade'), [4, 6]))] },
    timbaland: { label: 'Timbaland', sub: '28 Aug 2026', items: [
      item('carnival', '2026-08-28T20:40', at(z('nb-arena', 'Ferris Wheel'), [5, 5])),
      item('artist', '2026-08-28T23:41', at(MNB, [-48, 12])),
      item('v_crowd', '2026-08-29T00:05', at(MNB, [-66, -14])),
      item('crowd', '2026-08-29T00:38', at(MNB, [-52, 26])),
      item('snack', '2026-08-29T01:20', at(z('nb-arena', 'Promenade'), [-8, 2]))] },
    busta: { label: 'Busta Rhymes', sub: '30 Aug 2026', items: [
      item('gates', '2026-08-30T20:15', at(z('nb-arena', 'Promenade'), [2, 3])),
      item('v_fire', '2026-08-30T23:09', at(MNB, [-44, 20])),
      item('chaos', '2026-08-30T23:36', at(MNB, [-71, -8])),
      item('lasers', '2026-08-31T00:14', at(MNB, [-39, 15])),
      item('sunrise', '2026-08-31T05:50', at(z('nb-arena', 'Beach'), [-12, 10]))] }
  };
  var BP_DEMOS = DEMOS;
  function useDemos() { DEMOS = inNb() ? NB_DEMOS : BP_DEMOS; if (!DEMOS[S.demo] && S.demo !== 'mine') S.demo = Object.keys(DEMOS)[0]; }
  function demoItems(id) {
    var SM = W.V10_STORY_MEDIA || {}, pics = {};
    (SM.moments || []).forEach(function (m) { pics[m.id] = m; });
    return DEMOS[id].items.map(function (x, i) { var m = pics[x.pic] || {}; return { id: id + i, moment: m.id ? x.pic : null, kind: m.kind === 'video' ? 'video' : 'photo', src: m.src || '', label: (m.place || x.pic), takenAt: x.takenAt, lat: x.lat, lng: x.lng }; });
  }

  /* ───────────── the artist filters ───────────── */
  var FILTERS = {
    'Yeat': { id: 'yeat', name: 'Yeat', title: 'Rage Bell', line: 'Steel black-and-white, red rage meter, ringing bells' },
    'INNA': { id: 'inna', name: 'INNA', title: 'Mirrorball', line: 'Magenta-to-gold disco glow, sparkles, gold lettering' },
    'Steve Aoki': { id: 'aoki', name: 'Steve Aoki', title: 'Cake Drop', line: 'Pink frosting, sprinkles and a neon glow' },
    'Timbaland': { id: 'timbaland', name: 'Timbaland', title: 'Beat Machine', line: 'Lilac studio glow and a running drum grid' },
    'Busta Rhymes': { id: 'busta', name: 'Busta Rhymes', title: 'Fast Forward', line: 'Comic speed lines at double time' },
    'Travis Scott': { id: 'travis', name: 'Travis Scott', title: 'Throwback Flames', line: 'Burnt desert tones, pyro glow, strobe, 2024 date stamp' }
  };
  function filterFor(artist) {
    if (FILTERS[artist]) return FILTERS[artist];
    var slug = String(artist).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return { id: 'generic', slug: slug, name: artist, title: 'Main Stage Spotlight', line: 'Spotlight grade with the artist\'s name and set time' };
  }
  function dd(set) { var d = new Date((set.a) * 60000); return two(d.getUTCDate()) + '.' + two(d.getUTCMonth() + 1) + '.' + String(d.getUTCFullYear()).slice(2); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function icon(n) { try { return W.V6_ICONS.svg(n); } catch (e) { return ''; } }
  function picOf(artist) { var A = (W.V10_MEDIA || {}).artists || {}, k = String(artist).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return A[k] && (A[k].thumb || A[k].hero) || ''; }

  var STAR = '<svg viewBox="0 0 20 20"><path d="M10 0C10.8 6.6 13.4 9.2 20 10 13.4 10.8 10.8 13.4 10 20 9.2 13.4 6.6 10.8 0 10 6.6 9.2 9.2 6.6 10 0Z" fill="currentColor"/></svg>';
  var BELL = '<svg viewBox="0 0 24 24"><path d="M12 2.5c.8 0 1.4.6 1.4 1.4v.5a6.4 6.4 0 0 1 5 6.3v4.6l1.9 2.6c.4.5 0 1.3-.7 1.3H4.4c-.7 0-1.1-.8-.7-1.3l1.9-2.6v-4.6a6.4 6.4 0 0 1 5-6.3v-.5c0-.8.6-1.4 1.4-1.4ZM9.6 20.4h4.8a2.4 2.4 0 0 1-4.8 0Z" fill="currentColor"/></svg>';
  /* the festival's own vector mark (V10 brand media), top right on every artist filter */
  function bpLogo() {
    var L = (W.V10_MEDIA || {}).logos || {},  svg = String((inNb() ? L.nb : L.bp) || '');
    return svg ? '<span class="af__logo' + (inNb() ? ' af__logo--nb' : '') + '" aria-hidden="true">' + svg.replace(' role="img"', ' focusable="false"') + '</span>' : '';
  }
  function overlay(f, set) {
    var date = set ? dd(set) : '', t = set ? (set.approx ? '~' : '') + set.time : '';
    if (f.id === 'inna') return '<div class="af af--inna" data-af="inna">' + bpLogo() + '<i class="af__wash"></i><i class="af__leak"></i>' +
      [0, 1, 2, 3, 4, 5, 6].map(function (n) { return '<i class="af__spark af__spark--' + n + '">' + STAR + '</i>'; }).join('') +
      '<div class="af__low"><b class="af__name">INNA</b><span class="af__meta">LIVE · MAIN STAGE · ' + esc(date) + ' · ' + esc(t) + '</span></div></div>';
    if (f.id === 'yeat') return '<div class="af af--yeat" data-af="yeat">' + bpLogo() + '<i class="af__wash"></i><i class="af__bars"></i><i class="af__corner af__corner--tl"></i><i class="af__corner af__corner--br"></i>' +
      '<span class="af__meter"><b>RAGE</b><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<i class="af__bell af__bell--a">' + BELL + '</i><i class="af__bell af__bell--b">' + BELL + '</i>' +
      '<div class="af__low"><b class="af__name" data-t="YEAT">YEAT</b><span class="af__meta">' + esc(t) + ' · MAIN STAGE · ' + esc(date) + '</span></div></div>';
    if (f.id === 'travis') return '<div class="af af--travis" data-af="travis">' + bpLogo() + '<i class="af__wash"></i><i class="af__grain"></i><i class="af__fire"></i><i class="af__strobe"></i>' +
      '<span class="af__side">THROWBACK · ' + esc(date) + '</span><span class="af__ago">2 years ago</span>' +
      '<div class="af__low"><b class="af__name">TRAVIS<br>SCOTT</b><span class="af__meta">BEACH, PLEASE! 2024 · MAIN STAGE</span></div></div>';
    if (f.id === 'aoki') return '<div class="af af--aoki" data-af="aoki">' + bpLogo() + '<i class="af__wash"></i>' +
      '<svg class="af__drip" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H100V9c-3 0-3 8-6.500 8s-3-6-6.500-6-3 13-7 13-3.500-12-7.500-12-3 5-6.500 5-3.500-7-7.500-7-3 14-7 14-3.500-12-7-12-3.500 7-7.500 7-3-9-6.500-9-3.500 12-7.500 12-3.500-11-7-11-3 5-6.500 5S3 9 0 9Z" fill="currentColor"/></svg>' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<i class="af__spr" style="left:' + (6 + (n * 37) % 88) + '%;animation-delay:-' + (n * 0.47).toFixed(2) + 's;--c:' + ['#FFE27A', '#BCE7FF', '#FFFFFF', '#C9A7FF'][n % 4] + '"></i>'; }).join('') +
      '<div class="af__low"><b class="af__name">STEVE<br>AOKI</b><span class="af__meta">' + esc(t) + ' · NIBIRU ARENA · ' + esc(date) + '</span></div></div>';
    if (f.id === 'timbaland') return '<div class="af af--timbaland" data-af="timbaland">' + bpLogo() + '<i class="af__wash"></i>' +
      '<div class="af__low"><b class="af__name">TIMBALAND</b><span class="af__grid">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(function (n) { return '<i style="animation-delay:' + ((n % 8) * 0.15 - 1.2).toFixed(2) + 's"' + ([0, 3, 6, 8, 10, 13].indexOf(n) >= 0 ? ' class="is-hit"' : '') + '></i>'; }).join('') + '</span>' +
      '<span class="af__meta">' + esc(t) + ' · NIBIRU ARENA · ' + esc(date) + '</span></div></div>';
    if (f.id === 'busta') return '<div class="af af--busta" data-af="busta">' + bpLogo() + '<i class="af__wash"></i><i class="af__rays"></i><span class="af__x2">x2</span>' +
      '<div class="af__low"><b class="af__name">BUSTA<br>RHYMES</b><span class="af__meta">' + esc(t) + ' · NIBIRU ARENA · ' + esc(date) + '</span></div></div>';
    return '<div class="af af--generic" data-af="generic">' + bpLogo() + '<i class="af__wash"></i><i class="af__spot"></i><div class="af__low"><b class="af__name">' + esc(up(f.name)) + '</b><span class="af__meta">' + esc(t) + ' · ' + (inNb() ? 'NIBIRU ARENA' : 'MAIN STAGE') + ' · ' + esc(date) + '</span></div></div>';
  }
  function up(s) { return String(s).toUpperCase(); }

  /* ───────────── state and UI ───────────── */
  var S = { demo: 'yeat', items: null, result: null, open: false, on: null, dismissed: false, prevStyle: null, busy: false };
  function save() { /* kept in memory only: a reload starts the studio fresh, so the filter starts off too */ }
  function run() { if (!S.items) S.items = demoItems(S.demo); S.result = match(S.items); }

  function verdictLine(r) {
    var it = r.it, tm = it.takenAt ? it.takenAt.slice(11, 16) : '—';
    if (r.verdict === 'main') return { ok: true, t: tm, text: r.set.artist + ' was on · you were ' + r.place.m + ' m from the stage' };
    if (r.verdict === 'elsewhere') return { ok: false, t: tm, text: r.set.artist + ' was on, but you were at the ' + r.place.name };
    if (r.verdict === 'noset') return { ok: false, t: tm, text: 'No ' + (inNb() ? 'Arena' : 'Main Stage') + ' set at this hour · ' + r.place.name };
    if (r.verdict === 'noplace') return { ok: false, t: tm, text: 'No location in this file · not counted' };
    return { ok: false, t: '—', text: 'No date in this file · not counted' };
  }
  function cardHTML() {
    useDemos(); run();
    var VEN = inNb() ? 'NIBIRU Arena' : 'Main Stage', fence = inNb() ? FENCES['nb-arena'].main : FENCES[2026].main;
    var res = S.result, set = res.best, f = set ? filterFor(set.artist) : null, pic = set ? picOf(set.artist) : '';
    var hit = res.rows.filter(function (r) { return r.verdict === 'main' && r.it.src && !(r.it.real && r.it.kind === 'video'); })[0], hitSrc = hit ? hit.it.src : '';
    var demos = '<div class="afc__demos" role="group" aria-label="Demo gallery">' + Object.keys(DEMOS).map(function (k) {
      return '<button type="button" class="afc__demo' + (S.demo === k ? ' is-on' : '') + '" data-af-act="demo" data-id="' + k + '" aria-pressed="' + (S.demo === k) + '"><b>' + esc(DEMOS[k].label) + '</b><i>' + esc(DEMOS[k].sub) + '</i></button>';
    }).join('') + '<button type="button" class="afc__demo afc__demo--import' + (S.demo === 'mine' ? ' is-on' : '') + '" data-af-act="import">' + icon('plus') + '<b>My gallery</b></button><input type="file" class="afc__file" accept="image/jpeg,video/mp4,video/quicktime" multiple hidden></div>';
    if (S.on && f && S.on === f.name) {
      return '<div class="afc afc--on" data-af-card="on"><span class="afc__onpic">' + (pic ? '<img alt="" src="' + pic + '">' : '<b>' + esc(f.name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2)) + '</b>') + '</span>' +
        '<span class="afc__ontext"><b>' + esc(f.name) + ' filter is on</b><i>' + esc(f.title) + ' · from ' + res.count + (inNb() ? ' Arena' : ' main-stage') + ' moment' + (res.count === 1 ? '' : 's') + '</i></span>' +
        '<button type="button" class="afc__btn afc__btn--quiet" data-af-act="off">Remove</button></div>';
    }
    var head = set
      ? '<div class="afc__hit"><span class="afc__pic">' + (pic ? '<img alt="" src="' + pic + '">' : '<b>' + esc(set.artist.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2)) + '</b>') + '</span>' +
        '<span class="afc__copy"><span class="afc__kicker">' + icon('pin') + 'Your gallery says you were at</span><b class="afc__artist">' + esc(set.artist) + '</b>' +
        '<span class="afc__when">' + VEN + ' · ' + esc(set.dayLabel) + ' · ' + (set.approx ? '~' : '') + esc(set.time) + '–' + esc(set.end) + '</span></span></div>' +
        '<div class="afc__preview" data-af-preview="' + f.id + '">' + (hitSrc ? '<img class="afc__bg" alt="" src="' + hitSrc + '">' : '') + overlay(f, set) + '</div>' +
        '<p class="afc__why"><b>' + res.count + ' of ' + res.total + '</b> moments were taken during the set <i>and</i> inside the ' + VEN + ' area.</p>' +
        '<div class="afc__actions"><button type="button" class="afc__btn afc__btn--go" data-af-act="use">' + icon('star') + '<span>Use the ' + esc(f.name) + ' filter</span></button>' +
        '<button type="button" class="afc__btn afc__btn--quiet" data-af-act="how" aria-expanded="' + S.open + '">How we know</button></div>'
      : '<div class="afc__miss"><b>No ' + VEN + ' set found</b><span>None of these moments were taken during a ' + VEN + ' set <i>and</i> inside its area, so there is no artist filter to suggest. Your other looks still work.</span>' +
        '<button type="button" class="afc__btn afc__btn--quiet" data-af-act="how" aria-expanded="' + S.open + '">How we checked</button></div>';
    var how = S.open ? '<ul class="afc__how">' + res.rows.map(function (r) {
      var v = verdictLine(r), it = r.it;
      return '<li class="' + (v.ok ? 'is-ok' : 'is-no') + '"><span class="afc__thumb">' + (it.src ? (it.kind === 'video' && it.real ? '<video muted playsinline src="' + it.src + '"></video>' : '<img alt="" src="' + it.src + '">') : '') + (it.kind === 'video' ? '<em>VIDEO</em>' : '') + '</span>' +
        '<span class="afc__row"><b>' + esc(v.t) + (it.lat != null ? ' · ' + it.lat.toFixed(4) + '°N ' + it.lng.toFixed(4) + '°E' : '') + '</b><i>' + esc(v.text) + '</i></span><span class="afc__mark">' + icon(v.ok ? 'check' : 'x') + '</span></li>';
    }).join('') + '</ul><p class="afc__fine">Read on this phone: only the time and the place of each file, nothing else, and nothing is uploaded. A file without a location never counts. ' + VEN + ' area: a ' + fence.r + ' m circle around the crowd in front of the stage.</p>' : '';
    return '<div class="afc" data-af-card="suggest"><div class="afc__head"><span class="afc__title">' + icon('star') + (inNb() ? 'Arena filter' : 'Main-stage filter') + '</span><span class="afc__sub">from your photos\' time &amp; place</span></div>' +
      demos + (S.busy ? '<p class="afc__busy">Reading the time and place of your files…</p>' : head + how) + '</div>';
  }

  /* the studio's own buttons switch the base look, so its state (and the app's copy of it) stays the studio's */
  function story() { return doc.querySelector('#story-host .story'); }
  function clickStyle(id) { var b = doc.querySelector('#story-host .story__style[data-style-id="' + id + '"]'); if (b) b.click(); }
  function currentStyle() { var s = story(); return s ? s.getAttribute('data-style') : null; }

  function paint() {
    var s = story(); if (!s) return;
    var card = s.querySelector('.afc-host');
    if (!card) { card = doc.createElement('div'); card.className = 'afc-host'; s.insertBefore(card, s.querySelector('.story__stage')); }
    card.innerHTML = cardHTML();
    var sf = s.querySelector('.sf'), ov = sf && sf.querySelector(':scope > .af-live');
    var res = S.result, f = res && res.best ? filterFor(res.best.artist) : null;
    var live = S.on && f && S.on === f.name;
    s.setAttribute('data-artist-filter', live ? f.id : '');
    if (live && sf) {
      if (!ov) { ov = doc.createElement('div'); ov.className = 'af-live'; sf.insertBefore(ov, sf.querySelector('.story__stamp')); }
      if (ov.getAttribute('data-for') !== f.name + res.best.id) { ov.innerHTML = overlay(f, res.best); ov.setAttribute('data-for', f.name + res.best.id); }
    } else if (ov) ov.remove();
  }
  /* the story becomes the story of that set: the matched moments, picked with the studio's own tiles (it needs 3; adds first, then removes) */
  function tiles() { return Array.prototype.slice.call(doc.querySelectorAll('#story-host .story__tile')); }
  function picked() { return tiles().filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; }).map(function (b) { return b.getAttribute('data-shot'); }); }
  function pickOnly(ids) {
    if (!ids || ids.length < 3) return;
    tiles().forEach(function (b) { if (ids.indexOf(b.getAttribute('data-shot')) >= 0 && b.getAttribute('aria-pressed') !== 'true') b.click(); });
    tiles().forEach(function (b) { if (ids.indexOf(b.getAttribute('data-shot')) < 0 && b.getAttribute('aria-pressed') === 'true') b.click(); });
  }
  function use() {
    var f = filterFor(S.result.best.artist);
    var moments = S.result.rows.filter(function (r) { return r.verdict === 'main' && r.it.moment; }).map(function (r) { return r.it.moment; });
    S.prevShots = null;
    if (moments.length >= 3) { S.prevShots = picked(); pickOnly(moments); }
    S.prevStyle = currentStyle();
    if (S.prevStyle && S.prevStyle !== 'raw') clickStyle('raw');     /* the artist filter sits on the untouched picture, not on top of VHS */
    S.on = f.name; S.owner = appState(); save(); paint();
  }
  function off() {
    S.on = null; save(); paint();
    if (S.prevStyle && S.prevStyle !== 'raw') clickStyle(S.prevStyle);
    if (S.prevShots) pickOnly(S.prevShots);
    S.prevStyle = null; S.prevShots = null;
  }
  function onClick(e) {
    var b = e.target.closest('[data-af-act]'); if (!b) return;
    var a = b.getAttribute('data-af-act');
    if (a === 'demo') { if (S.on) off(); S.demo = b.getAttribute('data-id'); S.items = null; S.open = false; save(); paint(); }
    else if (a === 'import') { var inp = b.parentNode.querySelector('.afc__file'); if (inp) inp.click(); }
    else if (a === 'use') use();
    else if (a === 'off') off();
    else if (a === 'how') { S.open = !S.open; paint(); }
  }
  function onChange(e) {
    var inp = e.target; if (!inp.classList || !inp.classList.contains('afc__file') || !inp.files || !inp.files.length) return;
    var files = Array.prototype.slice.call(inp.files, 0, 24);
    if (S.on) off();
    S.busy = true; S.demo = 'mine'; paint();
    Promise.all(files.map(readFile)).then(function (items) { S.items = items; S.busy = false; S.open = true; paint(); });
  }

  /* the studio mounts once and persists; the card and overlay are (re)placed whenever its node appears */
  function appState() { try { return W.BANDA && W.BANDA.state; } catch (e) { return null; } }
  /* Reset, sign-out and the age switch replace the app's state and the studio starts over: the filter goes with it */
  function ensure() {
    var s = story();
    if (S.on && S.owner && appState() !== S.owner) { S.on = null; S.owner = null; S.prevStyle = null; S.prevShots = null; S.dirty = true; }
    if (S.fest !== inNb()) {      /* the other festival: its own galleries, and no filter carried over */
      if (S.fest != null) { if (S.on) off(); S.items = null; S.open = false; S.dirty = true; }
      S.fest = inNb();
    }
    if (s && (S.dirty || !s.querySelector('.afc-host'))) { S.dirty = false; paint(); }      /* the studio's host may be off screen at that moment */
  }
  var mo = new MutationObserver(function () { ensure(); });
  function boot() {
    var root = doc.getElementById('banda-root') || doc.body;
    mo.observe(root, { childList: true, subtree: true });
    doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.afc-host')) onClick(e); }, true);
    doc.addEventListener('change', onChange, true);
    ensure();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();

  W.V11_ARTIST_FILTERS = { version: '11.0', match: match, schedule: schedule, where: where, readFile: readFile, demoItems: demoItems, demos: Object.keys(DEMOS), state: function () { return { demo: S.demo, on: S.on, best: S.result && S.result.best ? S.result.best.artist : null, count: S.result ? S.result.count : 0, rows: S.result ? S.result.rows.map(function (r) { return r.verdict; }) : [] }; } };
})();
