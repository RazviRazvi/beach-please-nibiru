
/* assets/map_3d.js — BANDA V8 location-first festival map (Beach, Please! 2026 grounds, 1:1 in metres).
   Plain Canvas 2D, own parallel projection, two render paths (contract V7 section 4, V8 section 5):
   STATIC  the whole scene lives in FOUR merged layers (mergedGround, mergedStages, mergedHuts, mergedLandmarks), each built once at create()
           into flat typed arrays (vertex buffer, face index buffer, per-face material / normal / anchor). One projection pass per layer,
           cached cull + depth order (changes only with bearing or pitch), consecutive faces of one colour filled as one path. Lit from azimuth 315,
           elevation 42. The finished picture rests in canvas.map-canvas and is redrawn only when the camera, the theme or the festival changes.
   DYNAMIC everything that moves or glows over time is drawn into canvas.map-fx every animation frame: LED life, beams, the wheel, surf, crowd rings,
           the crowd on the stage floors, the shuttle, the walking route, the beacon's cone and rings. Every value is a pure function of the scene
           clock t (seconds), so setTime(t) reproduces any frame. No allocation per frame.
   V8      LOCATIONS FIRST. No tree inside the fence (a handful of soft silhouettes far outside), no lamp, bulb or string light on any road or walkway,
           no village light clusters; roads and walkways are quiet tints of the ground. Every structure stands exactly on its marker (audit()),
           each category has its own roof tone, and the walking route (setRoute) is the one bright line.
   window.V6_MAP = { create(hostEl, options) -> map, version: '8.0' } */
(function () {
  'use strict';
  var RAD = Math.PI / 180, TAU = Math.PI * 2;
  var ZX = 1.5;            /* vertical exaggeration baked into the vertex buffers */
  var NSH = 4;             /* shade steps per material (57 materials x 4 = 228 colour slots, one byte per face) */
  var LIGHT_AZ = 315;      /* compass bearing the one fixed light comes from (moon in dark, sun in light), elevation 42 */
  var BUCKET = 2.5;        /* depth bucket in metres: inside one bucket faces are ordered by colour so they batch */
  var NAMES = ['mergedGround', 'mergedStages', 'mergedHuts', 'mergedLandmarks'];
  var MATS = ['land', 'sea', 'seaMid', 'shallow', 'foam', 'sand', 'road', 'railBed', 'railTie', 'camp', 'floor', 'lawn', 'arena', 'walkEdge', 'walk', 'fence', 'lot', 'shadow', 'plaza', 'apron', 'rim',
    'wallA', 'wallB', 'wallC', 'roof', 'roofB', 'scrMain', 'scrArena', 'scrEssence', 'deck', 'truss', 'canvas', 'canvasB', 'tree', 'treeB', 'steel', 'kerb', 'court', 'rink', 'stg', 'stgB', 'vip',
    'tentE', 'warm', 'arenaRig', 'tentA', 'tentB', 'lamp', 'fieldA', 'fieldB', 'roofWc', 'roofFood', 'roofBar', 'roofWater', 'roofMed', 'roofLock', 'tentC'];
  /* signature structures are drawn larger than life around their true centres (plan and height), like a visitor map */
  var SCALE = { 'stage-arena': 1.5, 'wheel': 1.6, 'gate': 1.7 };   /* the Main Stage and the Essence Stage get their own plan sizes in buildScene */
  var HSCALE = { 'stage': 1.7, 'deck': 1.6, 'foh': 1.4, 'towers': 1.35, 'wc': 1.5, 'hall': 1.2, 'hospital': 1.25, 'dome': 1.25, 'rides': 1.15 };
  var FILL = 0.94;         /* opening view: the festival floor spans this share of the host (the larger of width and height) */
  var MAXZ = 7.5;          /* closest zoom, relative to the opening view (a stage focus needs more than the data's 3.4) */
  var MI = {}; MATS.forEach(function (n, i) { MI[n] = i; });

  /* the four palettes: contract/V7_TOKENS.json > map, copied verbatim (the JSON is not loaded at runtime) */
  var PAL = {
    dark_bp: { sky: '#04070B', farGround: '#080B0A', lawn: '#0F2E1E', floor: '#131715', path: '#2C3430', pathEdge: '#4A554F', road: '#222825', sand: '#342D1E', seaDeep: '#041C33', seaShallow: '#0A3452', surf: '#8FE3F2', shimmer: '#BFF4FF', roof: '#C9D1CC', roofShade: '#7B857F', wallLit: '#98A29C', wallShade: '#464F4A', tree: '#2F7D4B', treeShade: '#174A2C', fence: '#47514B', shadow: 'rgba(0, 0, 0, 0.46)', rail: '#5F6863', railBed: '#181C1A', camp: '#10241A', lot: '#111513', apron: '#322B14', vipDeck: '#8B7A45', vipGlow: '#FFC457', towerLit: '#DDE4DF', towerShade: '#59625D', ledMain: '#00FF00', ledMainHot: '#D2FFCC', ledArena: '#3CC8FF', ledArenaHot: '#D8F4FF', ledArenaDeep: '#4B4BFF', ledEssence: '#FFAA2B', ledEssenceHot: '#FFE9B8', beamMain: '#5CFF6B', beamArena: '#6FD8FF', beamEssence: '#FFC966', ring: '#E9FFF0', sunShaft: '#FFFFFF', wheelRim: '#E8ECEA', wheelSpoke: '#8C958F', wheelCabin: '#FFD98A', wheelCabinAlt: '#FF8A3D', wheelGlow: '#FFD479', stringLight: '#FFD98A', stringPool: '#FFC56B', crowdDot: '#FFE9B8', shuttleBody: '#F2F5F1', shuttleStripe: '#00FF00', shuttleLamp: '#FFF3C4', shuttleTail: '#FF5A3C', labelBg: '#0B0E0C', labelInk: '#F4F7F2', labelEdge: 'rgba(214, 255, 224, 0.14)' },
    light_bp: { sky: '#BFE8F7', farGround: '#EADFC2', lawn: '#9BDD6E', floor: '#F3E8CD', path: '#FFFAEC', pathEdge: '#D8C9A2', road: '#FBF3DF', sand: '#F7E0A3', seaDeep: '#74CFEC', seaShallow: '#A5E2F3', surf: '#FFFFFF', shimmer: '#FFFFFF', roof: '#FFFFFF', roofShade: '#DAD2BE', wallLit: '#F5EEDD', wallShade: '#B6AC93', tree: '#4FB05A', treeShade: '#2F8443', fence: '#B8AB8A', shadow: 'rgba(84, 60, 16, 0.26)', rail: '#9A917A', railBed: '#DCD2B8', camp: '#BFE79F', lot: '#E4DAC0', apron: '#FBE7A6', vipDeck: '#E9C35A', vipGlow: '#FFD45E', towerLit: '#6E747B', towerShade: '#44494F', ledMain: '#06C219', ledMainHot: '#8CFF86', ledArena: '#1E8FE6', ledArenaHot: '#A8DDFF', ledArenaDeep: '#3A46D6', ledEssence: '#F59A0B', ledEssenceHot: '#FFD98A', beamMain: '#2FD13F', beamArena: '#3FA9F0', beamEssence: '#FFB83D', ring: '#2E7D32', sunShaft: '#FFF3C2', wheelRim: '#6E747B', wheelSpoke: '#9AA0A6', wheelCabin: '#FF9F1C', wheelCabinAlt: '#1E8FE6', wheelGlow: '#FFE7A3', stringLight: '#F5A623', stringPool: '#FFD27A', crowdDot: '#4A3B1E', shuttleBody: '#FFFFFF', shuttleStripe: '#06720F', shuttleLamp: '#FFE9A8', shuttleTail: '#D8432B', labelBg: '#FFFCF4', labelInk: '#151811', labelEdge: 'rgba(52, 40, 12, 0.14)' },
    dark_nb: { sky: '#03050C', farGround: '#070A10', lawn: '#0E2A24', floor: '#11141B', path: '#2A313B', pathEdge: '#4A5362', road: '#20252E', sand: '#2F2B24', seaDeep: '#03163A', seaShallow: '#082F5C', surf: '#8FD8FF', shimmer: '#C9EEFF', roof: '#C8CED8', roofShade: '#79808C', wallLit: '#969DA9', wallShade: '#444A56', tree: '#2B7458', treeShade: '#154436', fence: '#454C58', shadow: 'rgba(0, 0, 0, 0.46)', rail: '#5D6470', railBed: '#161920', camp: '#0E2220', lot: '#0F1218', apron: '#2B2A1C', vipDeck: '#8B7A45', vipGlow: '#FFC457', towerLit: '#DDE4DF', towerShade: '#59625D', ledMain: '#00FF00', ledMainHot: '#D2FFCC', ledArena: '#3CC8FF', ledArenaHot: '#D8F4FF', ledArenaDeep: '#4B4BFF', ledEssence: '#FFAA2B', ledEssenceHot: '#FFE9B8', beamMain: '#5CFF6B', beamArena: '#6FD8FF', beamEssence: '#FFC966', ring: '#FFE3F1', sunShaft: '#FFFFFF', wheelRim: '#E8ECEA', wheelSpoke: '#8C958F', wheelCabin: '#FFD98A', wheelCabinAlt: '#FF8A3D', wheelGlow: '#FFD479', stringLight: '#FFD98A', stringPool: '#FFC56B', crowdDot: '#FFE9B8', shuttleBody: '#F2F5F1', shuttleStripe: '#FFA0D1', shuttleLamp: '#FFF3C4', shuttleTail: '#FF5A3C', labelBg: '#0A0C12', labelInk: '#F3F6FB', labelEdge: 'rgba(206, 228, 255, 0.14)' },
    light_nb: { sky: '#C7E4F8', farGround: '#E6DFCF', lawn: '#9FDB86', floor: '#F0E9DA', path: '#FFFCF5', pathEdge: '#CFC8B8', road: '#F8F4EA', sand: '#F3E2B4', seaDeep: '#7CD0F0', seaShallow: '#A9DDF6', surf: '#FFFFFF', shimmer: '#FFFFFF', roof: '#FFFFFF', roofShade: '#D5D1C6', wallLit: '#F2EEE5', wallShade: '#AFAA9C', tree: '#4FB05A', treeShade: '#2F8443', fence: '#B3AD9C', shadow: 'rgba(84, 60, 16, 0.26)', rail: '#96917F', railBed: '#D8D2C2', camp: '#C2E6AE', lot: '#E2DCCD', apron: '#F7E6B0', vipDeck: '#E9C35A', vipGlow: '#FFD45E', towerLit: '#6E747B', towerShade: '#44494F', ledMain: '#06C219', ledMainHot: '#8CFF86', ledArena: '#1E8FE6', ledArenaHot: '#A8DDFF', ledArenaDeep: '#3A46D6', ledEssence: '#F59A0B', ledEssenceHot: '#FFD98A', beamMain: '#2FD13F', beamArena: '#3FA9F0', beamEssence: '#FFB83D', ring: '#BE185D', sunShaft: '#FFF3C2', wheelRim: '#6E747B', wheelSpoke: '#9AA0A6', wheelCabin: '#FF9F1C', wheelCabinAlt: '#1E8FE6', wheelGlow: '#FFE7A3', stringLight: '#F5A623', stringPool: '#FFD27A', crowdDot: '#4A3B1E', shuttleBody: '#FFFFFF', shuttleStripe: '#0B45D9', shuttleLamp: '#FFE9A8', shuttleTail: '#D8432B', labelBg: '#FFFDF9', labelInk: '#10131A', labelEdge: 'rgba(18, 24, 44, 0.14)' }
  };
  /* V7_TOKENS.json > mapMotion, with the director's three speed overrides (true-to-life speeds are invisible at 0.6 px per metre):
     the wheel turns once per 28 s (token 96), crowd dots move at 6 m/s (token 1.1), the shuttle laps in 64 s (token 150) */
  var MO = { wheelPeriodS: 28, beamPeriodS: { main: 17, arena: 23, essence: 29 }, beamSweepDeg: 46, beamRestDeg: 14, beamOpacity: { dark: 0.14, light: 0.05 }, beamLengthM: 150, beamWidthDeg: 9,
    ringPeriodS: 4.8, ringsPerStage: 3, ringRadiusM: [8, 46], ringOpacity: { dark: 0.3, light: 0.16 }, surfPeriodS: 9, surfLines: 3, surfDriftM: 6, shimmerCount: 14, shimmerPeriodS: 3.5,
    crowdDots: 36, crowdSpeedMps: 6, crowdDotPx: 2.2, crowdDotOpacity: { dark: 0.75, light: 0.45 }, shuttleLapS: 64, shuttleLengthM: 12, shuttleWidthM: 3, shuttleDwellS: 8,
    ledPeriodS: 6, ledBars: 12, stringPulsePeriodS: 5, stringSpacingM: 9, stringPoolRadiusM: 5, wheelCabins: 12, wheelSpokes: 12, idleLedLevel: 0.45, idleBeamOpacityScale: 0.5, idleBeamPeriodScale: 1.6,
    sunShaftCount: 3, sunShaftWidthM: 40, sunShaftOpacity: 0.1, sunShaftPeriodS: 60, stillT: 7.5 };
  /* BANDA app · on NIBIRU pink is the festival, so "you" is a map-blue beacon there */
  var BEACON_NB = { dark: { core: '#2F7BFF', ring: '#6FA3FF', cone: 'rgba(47, 123, 255, 0.3)', cone0: 'rgba(47, 123, 255, 0)' }, light: { core: '#1F5FE0', ring: '#4C82F0', cone: 'rgba(31, 95, 224, 0.24)', cone0: 'rgba(31, 95, 224, 0)' } };
  /* V7_TOKENS.json > beacon */
  var BEACON = { dark: { core: '#EE1178', ring: '#FF4DA6', cone: 'rgba(255, 77, 166, 0.3)', cone0: 'rgba(255, 77, 166, 0)' }, light: { core: '#CF0F66', ring: '#E11D74', cone: 'rgba(207, 15, 102, 0.24)', cone0: 'rgba(207, 15, 102, 0)' },
    ringFromPx: 9.5, ringToPx: 34, ringStrokeFromPx: 2.5, ringStrokeToPx: 1, ringOpacityFrom: 0.7, periodMs: 2000, staggerMs: 1000, coneLenPx: 46, coneSpreadDeg: 56, labelMs: 4000, labelZoom: 1.8 };
  /* the route and the selection ring use the festival accent; the light values are the darker reading of the same hue so they hold on sand */
  var ACCENTS = { bp: { dark: '#00FF00', light: '#06720F' }, nb: { dark: '#FFA0D1', light: '#BE185D' } };   /* BANDA app · NIBIRU in nibiru.net pink (was #52EFFF / #0B45D9) */   /* light: V7_TOKENS --accent-text (5.3:1 and 6.4:1 on the light floor) */
  var ROUTE = { periodS: 1.6, dash: [11, 7], none: [], glowPx: 11, casingPx: 6.4, linePx: 3.4, ringPx: 9 };
  var STAGE_OF = { st_main: 'main', st_arena: 'arena', st_essence: 'essence' };

  function hex(c) { var n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(c1, c2, t) { var a = hex(c1), b = hex(c2); return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')'; }
  function mixHex(c1, c2, t) { var a = hex(c1), b = hex(c2), h = function (v) { v = Math.round(v).toString(16); return v.length < 2 ? '0' + v : v; }; return '#' + h(a[0] + (b[0] - a[0]) * t) + h(a[1] + (b[1] - a[1]) * t) + h(a[2] + (b[2] - a[2]) * t); }
  function rgba(c, a) { var h = hex(c); return 'rgba(' + h[0] + ',' + h[1] + ',' + h[2] + ',' + a + ')'; }
  /* WCAG relative luminance and contrast; liftTo() finds the tint of `base` toward `toward` whose luminance contrast against `base` is `ratio` */
  function lum(c) { var h = hex(c), f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(h[0]) + 0.7152 * f(h[1]) + 0.0722 * f(h[2]); }
  function contrast(a, b) { var x = lum(a) + 0.05, y = lum(b) + 0.05; return x > y ? x / y : y / x; }
  function liftTo(base, toward, ratio) { var lo = 0, hi = 1, k, m; for (k = 0; k < 22; k++) { m = (lo + hi) / 2; if (contrast(mixHex(base, toward, m), base) < ratio) lo = m; else hi = m; } return mixHex(base, toward, hi); }
  /* every material of the merged layers from one palette. Solids: [lit / top colour, shaded colour]; ground: one colour.
     In dark the emissive faces (LED walls, the lit tent, stall fronts, lamps) keep their colour whatever the light direction. */
  function materials(P, dark) {
    var K = dark ? '#000000' : '#6B6350', W = '#FFFFFF';
    /* V8 review D-M2: in the light theme the lawn is a calm tint (a third of its saturation taken out, then a third of the way to the floor), so the stage in front of it is seen first */
    var calm = function (c, ground) { var h = hex(c); return mixHex(mixHex(c, mixHex('#000000', W, (0.299 * h[0] + 0.587 * h[1] + 0.114 * h[2]) / 255), 0.34), ground, 0.36); }, LAWN = dark ? P.lawn : calm(P.lawn, P.floor);
    /* V8 review D-M3: light walkways at a luminance contrast of 1.19 against the floor (dark stays 1.24); one flat tone, no edge */
    var WALK = dark ? liftTo(P.floor, P.pathEdge, 1.24) : liftTo(P.floor, W, 1.19);
    return {
      land: P.farGround, fieldA: mixHex(P.farGround, LAWN, dark ? 0.46 : 0.3), fieldB: mixHex(P.farGround, P.sand, dark ? 0.34 : 0.6), sea: P.seaDeep, seaMid: mixHex(P.seaDeep, P.seaShallow, 0.5), shallow: P.seaShallow, foam: mixHex(P.seaShallow, P.surf, dark ? 0.28 : 0.75), sand: P.sand,
      /* V8: roads and walkways are quiet surfaces. Dark: the ground they cross, lifted to a luminance contrast of 1.24 (walks on the floor) and 1.2 (roads on the far ground).
         Light: soft warm stone, a little lighter than the sand. No casing, no plaza discs in another tone, no sleepers. */
      road: dark ? liftTo(P.farGround, P.pathEdge, 1.2) : mixHex(P.road, P.farGround, 0.35), railBed: P.railBed, railTie: mixHex(P.railBed, P.rail, dark ? 0.3 : 0.4), camp: dark ? P.camp : calm(P.camp, P.farGround), floor: P.floor, lawn: LAWN, arena: dark ? liftTo(P.floor, P.pathEdge, 1.1) : mixHex(P.floor, P.path, 0.3),
      walkEdge: P.pathEdge, walk: WALK, fence: mixHex(P.fence, P.floor, dark ? 0.45 : 0.4), lot: P.lot, shadow: P.shadow,
      plaza: WALK, apron: mixHex(P.apron, P.vipGlow, dark ? 0.13 : 0.2), rim: mixHex(P.apron, P.vipGlow, dark ? 0.72 : 0.8),
      wallA: [P.wallLit, P.wallShade], wallB: [mixHex(P.wallLit, P.wallShade, 0.3), mixHex(P.wallShade, K, 0.2)], wallC: [mixHex(P.wallLit, P.wallShade, 0.62), mixHex(P.wallShade, K, 0.36)],
      roof: [P.roof, P.roofShade], roofB: [mixHex(P.roof, P.roofShade, 0.42), mixHex(P.roofShade, P.wallShade, 0.5)],
      scrMain: dark ? [mixHex(P.ledMain, '#061006', 0.5), mixHex(P.ledMain, '#061006', 0.72)] : [P.ledMain, mixHex(P.ledMain, '#0A3A10', 0.45)],
      scrArena: dark ? [mixHex(P.ledArena, P.ledArenaDeep, 0.35), mixHex(P.ledArenaDeep, '#05061E', 0.35)] : [P.ledArena, P.ledArenaDeep],
      scrEssence: dark ? [mixHex(P.ledEssence, P.ledEssenceHot, 0.55), P.ledEssence] : [mixHex(P.ledEssence, P.ledEssenceHot, 0.2), mixHex(P.ledEssence, '#7A4A00', 0.3)],
      deck: [mixHex(P.wallShade, P.wallLit, 0.3), mixHex(P.wallShade, K, 0.34)], truss: [mixHex(P.towerLit, P.towerShade, 0.3), P.towerShade],
      canvas: [mixHex(P.roof, W, 0.35), P.roofShade], canvasB: [mixHex(P.roof, P.roofShade, 0.28), mixHex(P.roofShade, P.wallShade, 0.4)],
      /* V8: the few trees left stand far outside the fence as soft, low-contrast silhouettes of the far ground */
      tree: [mixHex(P.farGround, P.tree, dark ? 0.3 : 0.42), mixHex(P.farGround, P.treeShade, dark ? 0.34 : 0.5)], treeB: [mixHex(P.farGround, P.tree, dark ? 0.24 : 0.34), mixHex(P.farGround, P.treeShade, dark ? 0.3 : 0.44)],
      steel: [P.towerLit, mixHex(P.towerLit, P.towerShade, 0.75)], kerb: [mixHex(P.pathEdge, P.roof, 0.3), mixHex(P.pathEdge, K, 0.25)],
      court: dark ? ['#1E6FA8', '#124469'] : ['#6FBDEB', '#4C97C7'], rink: dark ? ['#8A5A36', '#573821'] : ['#F2BE8C', '#CF9A68'],
      stg: [P.towerLit, P.towerShade], stgB: dark ? ['#323A35', '#121614'] : ['#5E646B', '#3A3E44'], vip: [P.vipDeck, mixHex(P.vipDeck, K, dark ? 0.55 : 0.3)],
      tentE: dark ? [mixHex(P.ledEssence, P.ledEssenceHot, 0.22), mixHex(P.ledEssence, '#5A2C00', 0.42)] : [mixHex(P.ledEssence, P.ledEssenceHot, 0.3), mixHex(P.ledEssence, '#8F5200', 0.32)],
      /* V8: stall fronts are a calm warm wall, not a lamp */
      warm: dark ? [mixHex(P.stringLight, P.wallShade, 0.58), mixHex(P.wallShade, '#5A2E06', 0.35)] : [mixHex(P.wallLit, P.vipGlow, 0.4), mixHex(P.wallShade, P.vipDeck, 0.4)],
      arenaRig: dark ? [P.ledArena, P.ledArenaDeep] : [mixHex(P.ledArenaHot, W, 0.35), P.ledArena],
      tentA: dark ? [mixHex(P.wheelCabin, '#4A2E0A', 0.25), mixHex(P.wheelCabinAlt, '#2A1404', 0.5)] : [mixHex(P.wheelCabin, W, 0.5), mixHex(P.wheelCabin, W, 0.12)],
      tentB: dark ? [mixHex(P.ledArena, '#0B2030', 0.55), mixHex(P.ledArenaDeep, '#060A20', 0.6)] : [mixHex(P.beamArena, W, 0.45), mixHex(P.beamArena, W, 0.08)],
      lamp: dark ? [P.ledEssenceHot, P.stringLight] : [W, P.roofShade],
      /* V8 roof tones, one per category, so a place can be told without its pin: bathrooms steel blue, food terracotta, bars violet, water aqua,
         medical coral red, lockers / top-up / help mustard, camping canvas */
      roofWc: dark ? ['#7C9CC4', '#465E80'] : ['#8FB3DC', '#6C8FB8'], roofFood: dark ? ['#C0744A', '#7A4426'] : ['#F0A066', '#CC7C46'], roofBar: dark ? ['#9A7BE0', '#5A4296'] : ['#A98DEB', '#8468C6'],
      roofWater: dark ? ['#3FC6DA', '#1D7888'] : ['#4FD0E3', '#2CA4B8'], roofMed: dark ? ['#E8685C', '#96362E'] : ['#F0776B', '#C8504A'], roofLock: dark ? ['#D9B544', '#8A7022'] : ['#EBC95A', '#C3A13C'],
      tentC: dark ? ['#A89A7C', '#655B49'] : ['#F6EDD6', '#D4C6A2'],
      compass: rgba(P.labelBg, dark ? 0.88 : 0.92), compassLine: P.labelEdge, ink: P.labelInk, inkMuted: dark ? '#5A6660' : '#A9A592', casing: dark ? 'rgba(4,7,6,0.6)' : 'rgba(255,255,255,0.8)'
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function inPoly(p, x, y) { var c = false, i, j; for (i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; } return c; }
  function distSeg(px, py, ax, ay, bx, by, out) { var dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; var qx = ax + dx * t, qy = ay + dy * t; if (out) { out.x = qx; out.y = qy; out.t = t; } return Math.sqrt((px - qx) * (px - qx) + (py - qy) * (py - qy)); }
  function distLine(pts, x, y) { var d = 1e9; for (var i = 0; i < pts.length - 1; i++) d = Math.min(d, distSeg(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; }
  function chaikin(pts, iters) {
    for (var k = 0; k < iters; k++) {
      var o = [pts[0]];
      for (var i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
      o.push(pts[pts.length - 1]); pts = o;
    }
    return pts;
  }
  function easeIO(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function frac(v) { return v - Math.floor(v); }
  function smooth(p) { return p * p * (3 - 2 * p); }
  /* cubic-bezier(0.16, 0.8, 0.3, 1), the beacon ring's easing, as a lookup table */
  var EASE = (function () {
    var N = 64, o = new Float32Array(N + 1), i, k, lo, hi, m, x;
    function bz(t, a, b) { var u = 1 - t; return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t; }
    for (i = 0; i <= N; i++) { x = i / N; lo = 0; hi = 1; for (k = 0; k < 26; k++) { m = (lo + hi) / 2; if (bz(m, 0.16, 0.3) < x) lo = m; else hi = m; } o[i] = bz((lo + hi) / 2, 0.8, 1); }
    return o;
  })();
  function ease(p) { var f = clamp(p, 0, 1) * 64, i = Math.floor(f); return i >= 64 ? EASE[64] : EASE[i] + (EASE[i + 1] - EASE[i]) * (f - i); }
  /* a polyline as flat arrays with its running length */
  function arcTable(pts) {
    var n = pts.length, p = new Float32Array(n * 2), c = new Float32Array(n), i, L = 0;
    for (i = 0; i < n; i++) { p[i * 2] = pts[i][0]; p[i * 2 + 1] = pts[i][1]; if (i) L += Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2)); c[i] = L; }
    return { p: p, c: c, n: n, L: L || 1 };
  }
  /* the one sprite, built per colour once per theme and festival: a soft round glow (stage pools, LED glow, lamps) */
  function glowSprite(color) {
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(color, 1)); gr.addColorStop(0.22, rgba(color, 0.66)); gr.addColorStop(0.5, rgba(color, 0.27)); gr.addColorStop(0.78, rgba(color, 0.07)); gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  }

  function hull(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var cr = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, lo = [], up = [], i;
    for (i = 0; i < pts.length; i++) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    lo.pop(); up.pop(); return lo.concat(up);
  }

  /* =====================================================================================================
     SCENE: built once per map into four merged layers
     ===================================================================================================== */
  function buildScene(data) {
    var O = data.outlines, RAWST = data.structures || [], mainRaw = null;
    RAWST.forEach(function (s) { if (s.kind === 'stage-main') mainRaw = s; });
    var KM = SCALE['stage-main'];
    var ST = RAWST.map(function (s) {
      var c = {}, k; for (k in s) if (s.hasOwnProperty(k)) c[k] = s[k];
      var sc = SCALE[s.kind] || 1, hs = HSCALE[s.kind] || sc;
      if (sc !== 1) { c.w = s.w * sc; c.d = s.d * sc; if (s.wings) c.wings = s.wings * sc; }
      if (c.h != null) c.h = s.h * hs;
      /* V8: every structure stands exactly on its data position, because the pins are anchored there. Where two real footprints would run into
         each other the DRAWN SIZE gives way, never the place: the Main Stage grows wide but hardly deeper (the Golden Circle apron starts at its
         front edge), the Essence Stage and the Beer Garden hall beside it are compact, the raised decks are shallower than their WC blocks need. */
      if (s.kind === 'stage-main') { c.w = s.w * 1.5; c.d = s.d * 1.15; c.wings = (s.wings || 20) * 1.5; }
      if (s.kind === 'stage') { c.w = s.w * 0.8; c.d = s.d * 0.93; }
      if (s.kind === 'deck') c.d = s.d * 0.64;
      if (s.id === 'hut_beer') { c.w = s.w * 0.46; c.d = s.d * 0.46; }
      if (s.id === 'hut_wc_vip') c.d = s.d * 0.67;
      if (s.id === 'hut_wc_arena') { c.w = s.w * 0.8; c.d = s.d * 0.7; }
      if (s.id === 'hut_wc_ne') c.d = s.d * 0.78;
      if (s.id === 'hut_topup_2') c.w = s.w * 0.76;
      return c;
    });
    /* which structure is drawn for which marker: the data structure whose centre is the marker's (within 6.5 m); else the raised decks around a
       platform marker as one platform; else a small building of the marker's own kind built right on the marker (bars, water points) */
    var LINK = {}, GROUPS = [];
    function ctrOf(s) { if (s.x != null) return [s.x, s.y]; if (s.poly) { var x = 0, y = 0; s.poly.forEach(function (p) { x += p[0] / s.poly.length; y += p[1] / s.poly.length; }); return [x, y]; } return null; }
    (data.markers || []).forEach(function (m) {
      var best = null, bd = 6.5 * 6.5, decks = [], nearS = null, nd = 30 * 30, i, wd = 1e9, wq = { x: 0, y: 0, t: 0 }, wp = null;
      RAWST.forEach(function (s) {
        var c = ctrOf(s); if (!c) return; var d = Math.pow(c[0] - m.x, 2) + Math.pow(c[1] - m.y, 2); if (s.kind === 'tent-field' && m.kind === 'tents') d = 0;
        if (d < bd) { bd = d; best = s; } if (s.kind === 'deck' && d < 45 * 45) decks.push(s.id); if (s.layer === 'huts' && s.rot != null && d < nd) { nd = d; nearS = s; }
      });
      if (best) { LINK[m.id] = best.id; return; }
      if (m.kind === 'platform' && decks.length) { LINK[m.id] = 'grp_' + m.id; GROUPS.push({ id: 'grp_' + m.id, parts: decks, x: m.x, y: m.y }); return; }
      /* a kiosk squares up with the building it belongs to, else it faces the nearest walkway */
      (O.walkways || []).forEach(function (w) { for (i = 0; i < w.length - 1; i++) { var d = distSeg(m.x, m.y, w[i][0], w[i][1], w[i + 1][0], w[i + 1][1], wq); if (d < wd) { wd = d; wp = [wq.x, wq.y]; } } });
      var kd = m.kind === 'bar' ? 'bar' : m.kind === 'water' ? 'water' : 'kiosk', rot = nearS ? nearS.rot : (wp && wd > 1 ? Math.atan2(wp[0] - m.x, wp[1] - m.y) / RAD : 20);
      ST.push({ id: 'mk_' + m.id, layer: 'huts', kind: kd, x: m.x, y: m.y, w: kd === 'water' ? 6 : 9, d: kd === 'water' ? 6 : 6.5, h: kd === 'water' ? 3 : 3.8, rot: rot, made: true });
      LINK[m.id] = 'mk_' + m.id;
    });
    var rnd = rng(20260712);
    var la = LIGHT_AZ * RAD, LXh = Math.sin(la), LYh = Math.cos(la);
    var raw = NAMES.map(function (n) { return { name: n, v: [], idx: [], fS: [], fN: [], fM: [], fSh: [], fNr: [], fA: [], fB: [], nV: 0, nF: 0 }; });
    var L = raw[0], PC = null, PA = null, PB = 0;
    var shadows = [], foot = [], tops = {}, radii = {}, widths = {}, centres = {}, FP = {}, after = [];
    /* what the dynamic layer and the baked light pools need to know about the scene (world metres) */
    var FX = { stages: {}, pools: [], lamps: [], wheel: null };

    function use(i) { L = raw[i]; PC = null; PA = null; PB = 0; }
    function prim(x, y, z0, zc, bias) { PC = [x, y, zc * ZX]; PA = [x, y, z0 * ZX]; PB = bias || 0; }
    function V(x, y, z) { L.v.push(x, y, z * ZX); return L.nV++; }
    function F(mat, ids) {
      var v = L.v, n = ids.length, nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0, i, a, b;
      for (i = 0; i < n; i++) {
        a = ids[i] * 3; b = ids[(i + 1) % n] * 3;
        nx += (v[a + 1] - v[b + 1]) * (v[a + 2] + v[b + 2]); ny += (v[a + 2] - v[b + 2]) * (v[a] + v[b]); nz += (v[a] - v[b]) * (v[a + 1] + v[b + 1]);
        cx += v[a]; cy += v[a + 1]; cz += v[a + 2];
      }
      var len = Math.sqrt(nx * nx + ny * ny + nz * nz); if (len < 1e-7) return;
      nx /= len; ny /= len; nz /= len; cx /= n; cy /= n; cz /= n;
      var flip = PC ? (nx * (cx - PC[0]) + ny * (cy - PC[1]) + nz * (cz - PC[2]) < 0) : nz < 0;
      if (flip) { nx = -nx; ny = -ny; nz = -nz; ids = ids.slice().reverse(); }
      /* flat shade from the one fixed light: tops lightest, sides by their angle to the light */
      var h = Math.sqrt(nx * nx + ny * ny), dot = h > 1e-6 ? (nx * LXh + ny * LYh) / h : 0, side = clamp(0.4 + 0.66 * dot, 0, 1), up = nz > 0 ? nz * nz : 0;
      var t = up + (1 - up) * side; if (nz > 0 && nz < 0.98) t = Math.min(t, 0.52 + 0.48 * side + 0.08);
      L.fS.push(L.idx.length); L.fN.push(n); for (i = 0; i < n; i++) L.idx.push(ids[i]);
      L.fM.push(mat); L.fSh.push(Math.round(clamp(t, 0, 1) * (NSH - 1))); L.fNr.push(nx, ny, nz);
      if (PA) L.fA.push(PA[0], PA[1], PA[2]); else L.fA.push(cx, cy, cz);
      L.fB.push(PB); L.nF++;
    }
    function frame(x, y, rot) { var a = rot * RAD, fx = Math.sin(a), fy = Math.cos(a); return { x: x, y: y, fx: fx, fy: fy, rx: fy, ry: -fx }; }
    function turned(fr) { return { x: fr.x, y: fr.y, rx: fr.fx, ry: fr.fy, fx: -fr.rx, fy: -fr.ry }; }
    function lw(fr, a, b) { return [fr.x + a * fr.rx + b * fr.fx, fr.y + a * fr.ry + b * fr.fy]; }
    function castShadow(pts, h) {
      var len = Math.min(14, h * 1.04), all = pts.slice(), i;
      for (i = 0; i < pts.length; i++) all.push([pts[i][0] - LXh * len, pts[i][1] - LYh * len]);
      shadows.push(hull(all));
    }
    function corners(fr, a, b, w, d) { var hw = w / 2, hd = d / 2; return [lw(fr, a - hw, b - hd), lw(fr, a + hw, b - hd), lw(fr, a + hw, b + hd), lw(fr, a - hw, b + hd)]; }
    /* box in a local frame; o: { bias, front, back, shadow } */
    function box(fr, a, b, w, d, z0, z1, mt, ms, o) {
      var cs = corners(fr, a, b, w, d), c = lw(fr, a, b), lo = [], hi = [], i;
      prim(c[0], c[1], z0, (z0 + z1) / 2, o && o.bias);
      for (i = 0; i < 4; i++) { lo.push(V(cs[i][0], cs[i][1], z0)); hi.push(V(cs[i][0], cs[i][1], z1)); }
      F(mt, hi);
      F((o && o.back) || ms, [lo[0], lo[1], hi[1], hi[0]]);
      F(ms, [lo[1], lo[2], hi[2], hi[1]]);
      F((o && o.front) || ms, [lo[2], lo[3], hi[3], hi[2]]);
      F(ms, [lo[3], lo[0], hi[0], hi[3]]);
      if (o && o.shadow === true) castShadow(cs, z1); else if (!(o && o.shadow === false) && z0 < 0.3 && z1 >= 1.4) castShadow(cs, z1);
    }
    /* extruded convex polygon (world points) */
    function prism(pts, z0, z1, mt, ms, o) {
      var n = pts.length, cx = 0, cy = 0, lo = [], hi = [], i;
      for (i = 0; i < n; i++) { cx += pts[i][0] / n; cy += pts[i][1] / n; }
      prim(cx, cy, z0, (z0 + z1) / 2, o && o.bias);
      for (i = 0; i < n; i++) { lo.push(V(pts[i][0], pts[i][1], z0)); hi.push(V(pts[i][0], pts[i][1], z1)); }
      F(mt, hi);
      for (i = 0; i < n; i++) F(ms, [lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]]);
      if (o && o.shadow === true) castShadow(pts, z1); else if (!(o && o.shadow === false) && z0 < 0.3 && z1 >= 1.4) castShadow(pts, z1);
    }
    function ring(x, y, r, n, ph) { var p = []; for (var i = 0; i < n; i++) { var a = (i / n) * TAU + (ph || 0); p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } return p; }
    /* frustum: ring r0 at z0 to ring r1 at z1 (r1 = 0 makes a cone); cap material optional */
    function frustum(x, y, r0, r1, z0, z1, n, ms, mt, o) {
      var lo = [], hi = [], i, p0 = ring(x, y, r0, n, o && o.ph), p1 = r1 > 0.01 ? ring(x, y, r1, n, o && o.ph) : null, apex;
      if (!(o && o.keep)) prim(x, y, z0, (z0 + z1) / 2, o && o.bias);
      for (i = 0; i < n; i++) lo.push(V(p0[i][0], p0[i][1], z0));
      if (p1) { for (i = 0; i < n; i++) hi.push(V(p1[i][0], p1[i][1], z1)); for (i = 0; i < n; i++) F(ms, [lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]]); if (mt != null) F(mt, hi); }
      else { apex = V(x, y, z1); for (i = 0; i < n; i++) F(ms, [lo[i], lo[(i + 1) % n], apex]); }
      if (o && o.shadow) castShadow(p0, z1);
    }
    /* gable-roofed house: ridge along the longer side */
    function gable(fr, a, b, w, d, z0, ze, zr, mw, mr, o) {
      if (d > w) { gable(turned(fr), b, -a, d, w, z0, ze, zr, mw, mr, o); return; }
      var cs = corners(fr, a, b, w, d), c = lw(fr, a, b), lo = [], ev = [], i, r0 = lw(fr, a + w / 2, b), r1 = lw(fr, a - w / 2, b);
      prim(c[0], c[1], z0, (z0 + zr) / 2, o && o.bias);
      for (i = 0; i < 4; i++) { lo.push(V(cs[i][0], cs[i][1], z0)); ev.push(V(cs[i][0], cs[i][1], ze)); }
      var R0 = V(r0[0], r0[1], zr), R1 = V(r1[0], r1[1], zr);
      for (i = 0; i < 4; i++) F(o && o.glow != null && i % 2 === 0 ? o.glow : mw, [lo[i], lo[(i + 1) % 4], ev[(i + 1) % 4], ev[i]]);
      F(mr, [ev[0], ev[1], R0, R1]); F(mr, [ev[2], ev[3], R1, R0]);
      F(mw, [ev[1], ev[2], R0]); F(mw, [ev[3], ev[0], R1]);
      if (!(o && o.shadow === false)) castShadow(cs, zr);
    }
    /* hip / pyramid roof on a box body */
    function hipped(fr, a, b, w, d, z0, ze, zr, mw, mr, o) {
      var cs = corners(fr, a, b, w, d), c = lw(fr, a, b), lo = [], ev = [], i;
      prim(c[0], c[1], z0, (z0 + zr) / 2, o && o.bias);
      for (i = 0; i < 4; i++) { lo.push(V(cs[i][0], cs[i][1], z0)); ev.push(V(cs[i][0], cs[i][1], ze)); }
      var ap = V(c[0], c[1], zr);
      if (ze > z0 + 0.01) for (i = 0; i < 4; i++) F(mw, [lo[i], lo[(i + 1) % 4], ev[(i + 1) % 4], ev[i]]);
      for (i = 0; i < 4; i++) F(mr, [ev[i], ev[(i + 1) % 4], ap]);
      if (!(o && o.shadow === false)) castShadow(cs, zr);
    }
    /* square beam between two 3D points (metres) */
    function beam(p, q, t, m, o) {
      var ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], l = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= l; uy /= l; uz /= l;
      var ax = uy, ay = -ux, az = 0, al = Math.sqrt(ax * ax + ay * ay);
      if (al < 1e-4) { ax = 1; ay = 0; al = 1; } ax /= al; ay /= al;
      var bx = uy * az - uz * ay, by = uz * ax - ux * az, bz = ux * ay - uy * ax, h = t / 2, A = [], B = [], i, s = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
      prim((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.min(p[2], q[2]), (p[2] + q[2]) / 2, o && o.bias);
      for (i = 0; i < 4; i++) {
        var ox = (ax * s[i][0] + bx * s[i][1]) * h, oy = (ay * s[i][0] + by * s[i][1]) * h, oz = (az * s[i][0] + bz * s[i][1]) * h;
        A.push(V(p[0] + ox, p[1] + oy, p[2] + oz)); B.push(V(q[0] + ox, q[1] + oy, q[2] + oz));
      }
      for (i = 0; i < 4; i++) F(m, [A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]]);
    }
    function post(fr, a, b, t, z0, z1, m) { box(fr, a, b, t, t, z0, z1, m, m, { shadow: false }); }
    function addFoot(fr, w, d, pad) { foot.push({ fr: fr, hw: w / 2 + (pad || 0), hd: d / 2 + (pad || 0) }); }
    function inFoot(x, y, pad) { pad = pad || 0; for (var i = 0; i < foot.length; i++) { var f = foot[i], dx = x - f.fr.x, dy = y - f.fr.y, a = dx * f.fr.rx + dy * f.fr.ry, b = dx * f.fr.fx + dy * f.fr.fy; if (Math.abs(a) < f.hw + pad && Math.abs(b) < f.hd + pad) return true; } return false; }

    /* ---------- footprints (V8): which vertices of the merged buffers were emitted for which structure. audit() measures them. ---------- */
    function fpMark() { return [raw[0].nV, raw[1].nV, raw[2].nV, raw[3].nV]; }
    function fpEnd(id, mk, rot) { var r = [], i; for (i = 0; i < 4; i++) if (raw[i].nV > mk[i]) r.push([i, mk[i], raw[i].nV]); FP[id] = { ranges: r, rot: rot || 0 }; return FP[id]; }

    /* ---------- ground helpers ---------- */
    function gpoly(mat, pts) { var ids = [], i; PC = null; PA = null; PB = 0; for (i = 0; i < pts.length; i++) ids.push(V(pts[i][0], pts[i][1], 0)); F(mat, ids); }
    function strip(mat, pts, hw, closed) {
      var n = pts.length, Lp = [], Rp = [], i;
      for (i = 0; i < n; i++) {
        var p = pts[i], a = pts[i > 0 ? i - 1 : (closed ? n - 1 : i)], b = pts[i < n - 1 ? i + 1 : (closed ? 0 : i)];
        var d1x = p[0] - a[0], d1y = p[1] - a[1], d2x = b[0] - p[0], d2y = b[1] - p[1], l1 = Math.sqrt(d1x * d1x + d1y * d1y), l2 = Math.sqrt(d2x * d2x + d2y * d2y);
        if (l1 < 1e-6) { d1x = d2x; d1y = d2y; l1 = l2; } if (l2 < 1e-6) { d2x = d1x; d2y = d1y; l2 = l1; }
        var n1x = -d1y / l1, n1y = d1x / l1, n2x = -d2y / l2, n2y = d2x / l2, mx = n1x + n2x, my = n1y + n2y, ml = Math.sqrt(mx * mx + my * my);
        if (ml < 1e-6) { mx = n1x; my = n1y; ml = 1; } mx /= ml; my /= ml;
        var k = hw / Math.max(0.45, mx * n1x + my * n1y);
        Lp.push(V(p[0] + mx * k, p[1] + my * k, 0)); Rp.push(V(p[0] - mx * k, p[1] - my * k, 0));
      }
      PC = null; PA = null; PB = 0;
      for (i = 0; i < n - 1; i++) F(mat, [Lp[i], Lp[i + 1], Rp[i + 1], Rp[i]]);
      if (closed) F(mat, [Lp[n - 1], Lp[0], Rp[0], Rp[n - 1]]);
    }
    function disc(mat, x, y, r, n) { gpoly(mat, ring(x, y, r, n || 12)); }
    function resample(pts, step) {
      var out = [], i, acc = 0;
      for (i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1], l = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), s = step - acc;
        while (s <= l) { out.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l, Math.atan2(b[1] - a[1], b[0] - a[0])]); s += step; }
        acc = (acc + l) % step;
      }
      return out;
    }

    /* the fence as drawn: the traced polygon without its deep inward notches (a concave vertex more than 60 m inside the line of its neighbours) */
    var PER = (function (P) {
      P = P.slice(); var ar = 0, i, ch = true;
      for (i = 0; i < P.length; i++) { var u = P[i], v = P[(i + 1) % P.length]; ar += u[0] * v[1] - v[0] * u[1]; }
      while (ch && P.length > 8) {
        ch = false;
        for (i = 0; i < P.length; i++) {
          var a = P[(i + P.length - 1) % P.length], p = P[i], b = P[(i + 1) % P.length], cr = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
          if (cr * ar < 0 && distSeg(p[0], p[1], a[0], a[1], b[0], b[1]) > 60) { P.splice(i, 1); ch = true; break; }
        }
      }
      return P;
    })(O.perimeter);
    /* =========================== mergedGround =========================== */
    use(0);
    var B = data.bounds, BIG = 6000, shore = O.shoreline.slice(), s0 = shore[0], s1 = shore[1], e0 = shore[shore.length - 2], e1 = shore[shore.length - 1];
    var sA = [s0[0] + (s0[0] - s1[0]) * 40, s0[1] + (s0[1] - s1[1]) * 40], sB = [e1[0] + (e1[0] - e0[0]) * 40, e1[1] + (e1[1] - e0[1]) * 40];
    var shoreX = [sA].concat(chaikin(shore, 2)).concat([sB]);
    gpoly(MI.land, [[-BIG, -BIG], [BIG, -BIG], [BIG, BIG], [-BIG, BIG]]);
    /* the land beyond the fence: a loose patchwork of fields, so the far ground reads as land and not as a void */
    (function () {
      var rq = rng(51077), step = 180, ix, iy, perF = O.perimeter.concat([O.perimeter[0]]), campF = O.camping.concat([O.camping[0]]);
      for (ix = 0; ix < 17; ix++) for (iy = 0; iy < 17; iy++) {
        var fa = (ix - 8 + (rq() - 0.5) * 0.25) * step, fb = (iy - 8 + (rq() - 0.5) * 0.25) * step, pick = rq(), fw = step * (0.74 + rq() * 0.2), fd = step * (0.62 + rq() * 0.3);
        var c = lw(frame(0, 0, 24), fa, fb);
        if (pick < 0.26 || inPoly(O.perimeter, c[0], c[1]) || distLine(perF, c[0], c[1]) < 135 || distLine(campF, c[0], c[1]) < 110) continue;
        gpoly(pick < 0.64 ? MI.fieldA : MI.fieldB, corners(frame(c[0], c[1], 24), 0, 0, fw, fd));
      }
    })();
    strip(MI.sand, shoreX, 26);
    gpoly(MI.sand, O.beach);
    gpoly(MI.sea, shoreX.concat([[BIG, sB[1]], [BIG, -BIG], [sA[0], -BIG]]));
    var offShore = function (dist) { return shoreX.map(function (p, i) { var q = shoreX[Math.min(i + 1, shoreX.length - 1)], r = shoreX[Math.max(i - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.sqrt(dx * dx + dy * dy) || 1; return [p[0] + dy / l * dist, p[1] - dx / l * dist]; }); };
    strip(MI.seaMid, offShore(52), 30);
    strip(MI.shallow, offShore(17), 17);
    strip(MI.foam, offShore(2.4), 2.4);
    /* the car park and bus bay across the railway */
    var busS = null; ST.forEach(function (s) { if (s.kind === 'bus') busS = s; });
    var lotPoly = null;
    if (busS) { var lf = frame(busS.x - 30, busS.y + 8, busS.rot); lotPoly = corners(lf, 0, 0, 150, 96); gpoly(MI.lot, lotPoly); gpoly(MI.road, corners(frame(busS.x, busS.y, busS.rot), 0, 0, busS.d + 10, busS.w + 10)); }
    var roadsL = [[chaikin(O.road, 1), 6.5], [chaikin(O.roadSouth, 1), 5.5], [chaikin(O.seafrontStreet, 2), 5.5], [chaikin(O.serviceRoad, 1), 4], [chaikin(O.pathToParking, 1), 4]];
    roadsL.forEach(function (r) { strip(MI.road, r[0], r[1]); });
    gpoly(MI.camp, O.camping); strip(MI.fence, O.camping, 1.1, true);
    gpoly(MI.floor, PER);
    gpoly(MI.lawn, chaikin(O.lawn.concat([O.lawn[0]]), 1).slice(0, -1));
    gpoly(MI.arena, O.arenaFloor);
    /* railway: bed, sleepers as the map symbol, two rails */
    var railP = O.railway.slice(), r0p = railP[0], r1p = railP[1], rn = railP.length;
    railP[0] = [r0p[0] + (r0p[0] - r1p[0]) * 6, r0p[1] + (r0p[1] - r1p[1]) * 6];
    railP[rn - 1] = [railP[rn - 1][0] + (railP[rn - 1][0] - railP[rn - 2][0]) * 12, railP[rn - 1][1] + (railP[rn - 1][1] - railP[rn - 2][1]) * 12];
    strip(MI.railBed, railP, 6.5);
    [-2.2, 2.2].forEach(function (off) { strip(MI.railTie, railP.map(function (p, i) { var q = railP[Math.min(i + 1, rn - 1)], r = railP[Math.max(i - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.sqrt(dx * dx + dy * dy) || 1; return [p[0] - dy / l * off, p[1] + dx / l * off]; }), 0.7); });
    /* walkways as widened strips with round ends and junction plazas */
    var walks = O.walkways.map(function (w) { return chaikin(w, 2); });
    var junc = {}; O.walkways.forEach(function (w) { w.forEach(function (p) { var k = Math.round(p[0] / 6) + ':' + Math.round(p[1] / 6); junc[k] = junc[k] || { p: p, n: 0 }; junc[k].n++; }); });
    var WALK_HW = [6.0, 4.8, 5.6, 4.8, 4.8, 4.4, 4.4, 3.8, 3.8, 3.8, 3.8, 5.0];
    walks.forEach(function (w, i) { var hw = WALK_HW[i] || 3.8; strip(MI.walk, w, hw); disc(MI.walk, w[0][0], w[0][1], hw, 10); disc(MI.walk, w[w.length - 1][0], w[w.length - 1][1], hw, 10); });
    Object.keys(junc).forEach(function (k) { if (junc[k].n >= 2) disc(MI.plaza, junc[k].p[0], junc[k].p[1], 7.4, 14); });
    strip(MI.fence, PER, 1.3, true);
    var groundFacesBeforeShadows = L.nF;

    /* =========================== mergedStages =========================== */
    function stageRig(s, o) {
      var fr = frame(s.x, s.y, s.rot), core = o.core, d = s.d, h = s.h, dk = o.deck, hw = core / 2, i, scr = o.scr || MI.scrMain, rg = o.rig || MI.stg, sid = STAGE_OF[s.id] || null;
      addFoot(fr, s.w + 6, d + 8, 2);
      /* deck in tiles so its depth order stays local */
      var tiles = Math.max(1, Math.round(core / 24));
      for (i = 0; i < tiles; i++) box(fr, -hw + (i + 0.5) * core / tiles, 0, core / tiles, d, 0, dk, MI.deck, MI.stgB, { shadow: i === 0 ? undefined : false });
      castShadow(corners(fr, 0, 0, core, d), h * 0.7);
      /* backstage wall with the big LED wall on its front */
      var bw = Math.max(3, d * 0.13), sw = core * (o.screenW || 0.66), sb = -d / 2 + bw + 0.5, sz0 = dk + h * 0.07, sz1 = h * 0.8;
      box(fr, 0, -d / 2 + bw / 2, core - 2, bw, dk, h * 0.86, MI.stgB, MI.stgB, { shadow: false });
      box(fr, 0, sb, sw, 0.9, sz0, sz1, MI.stgB, MI.stgB, { front: scr, bias: -3, shadow: false });
      /* the roof. V8: the Main Stage carries a wide truss ARCH (a bold front arch and a lighter back arch joined by purlins, springing from the deck);
         the small stage keeps four towers and an open gantry */
      var tt = Math.max(2.4, core * 0.05), tx = hw - tt / 2, ty = d / 2 - tt / 2, gz1 = h, gz0 = h - Math.max(3, h * 0.11);
      var gw = core + (o.over || 0) * 2, gb = tt + 1.4;
      if (o.arch) {
        var NA = 12, at = Math.max(3.4, core * 0.044), ap = [[], []];
        [ty, -ty].forEach(function (bb, bi) {
          for (i = 0; i <= NA; i++) { var th = Math.PI * i / NA, q = lw(fr, -hw * Math.cos(th), bb); ap[bi].push([q[0], q[1], dk + (h - dk) * Math.sin(th)]); }
          for (i = 0; i < NA; i++) beam(ap[bi][i], ap[bi][i + 1], bi ? at * 0.6 : at, bi ? MI.truss : rg, { bias: bi ? 0 : -3 });
        });
        for (i = 2; i <= NA - 2; i += 2) beam(ap[0][i], ap[1][i], at * 0.42, MI.truss);
      } else {
        [[-tx, -ty], [tx, -ty], [-tx, ty], [tx, ty]].forEach(function (c) { post(fr, c[0], c[1], tt, dk, gz0, MI.stg); });
        box(fr, 0, ty, gw, gb, gz0, gz1, rg, rg, { shadow: false });
        box(fr, 0, -ty, gw, gb, gz0, gz1, rg, rg, { shadow: false });
        box(fr, -tx, 0, gb, ty * 2 - gb, gz0, gz1, rg, rg, { shadow: false });
        box(fr, tx, 0, gb, ty * 2 - gb, gz0, gz1, rg, rg, { shadow: false });
        if (o.ribs) for (i = 1; i <= o.ribs; i++) box(fr, -tx + i * (tx * 2) / (o.ribs + 1), 0, Math.max(1.4, tt * 0.45), ty * 2 - gb, gz1 - (gz1 - gz0) * 0.6, gz1 - 0.2, MI.truss, MI.truss, { shadow: false });
        if (o.halfRoof) box(fr, 0, -ty / 2 - 0.4, core - gb, ty - 0.5, gz1 - 1.0, gz1 + 0.4, MI.roof, MI.wallB, { shadow: false });
      }
      /* a peaked canvas tent over the rig, lit from inside (Essence) */
      var top = h;
      if (o.tent) { top = gz1 + h * 0.5; hipped(fr, 0, 0, gw + 3, d + 5, gz1, gz1 + 0.6, top, MI.tentE, MI.tentE, { shadow: false, bias: -1 }); }
      /* PA hangs under the gantry ends */
      if (o.pa) [-1, 1].forEach(function (sd) { box(fr, sd * hw * 0.72, ty + 0.2, tt, tt, h * 0.36, dk + (h - dk) * 0.66, MI.stgB, MI.stgB, { shadow: false }); });
      /* wings: a low deck each side and a side screen turned in toward the crowd */
      if (o.wings) [-1, 1].forEach(function (sd) {
        var ww = o.wings, wa = sd * (hw + ww / 2 + 2), wc = lw(fr, wa, d * 0.08), wf = frame(wc[0], wc[1], s.rot - sd * 16);
        box(fr, wa, -d * 0.08, ww, d * 0.66, 0, dk * 0.7, MI.deck, MI.stgB);
        box(wf, 0, -1.6, ww * 0.92, 2.6, dk * 0.7, h * 0.74, MI.stg, MI.stgB, { shadow: false });
        box(wf, 0, 0.2, ww * 0.78, 0.9, dk * 0.7 + h * 0.1, h * 0.68, MI.stgB, MI.stgB, { front: scr, bias: -3, shadow: false });
      });
      /* twin side towers with a lamp on top (Main Stage) */
      var lamps = [];
      if (o.towers) [-1, 1].forEach(function (sd) {
        var ta = sd * (s.w / 2 + 7), tb = d * 0.3, th = h * 0.8, tc = lw(fr, ta, tb), tf = frame(tc[0], tc[1], s.rot);
        addFoot(tf, 9, 9, 2);
        box(fr, ta, tb, 6.4, 6.4, 0, th, MI.stg, MI.stg);
        box(fr, ta, tb, 8.4, 8.4, th * 0.62, th * 0.62 + 1.6, MI.truss, MI.truss, { shadow: false });
        box(fr, ta, tb, 3.6, 3.6, th, th + 2.6, MI.lamp, MI.lamp, { shadow: false });
        lamps.push([tc[0], tc[1], (th + 1.6) * ZX]);
      });
      tops[s.id] = top; radii[s.id] = s.w / 2; widths[s.id] = s.w; centres[s.id] = [s.x, s.y];
      if (sid) {
        var wA = lw(fr, -sw / 2, sb + 0.5), wB = lw(fr, sw / 2, sb + 0.5), rz = gz1 * ZX, ry = ty + gb / 2, fc = lw(fr, 0, d / 2);
        FX.stages[sid] = { id: sid, x: s.x, y: s.y, fx: fr.fx, fy: fr.fy, rx: fr.rx, ry: fr.ry, rot: s.rot, h: h * ZX, front: d / 2, fcx: fc[0], fcy: fc[1], width: core,
          wall: [wA[0], wA[1], wB[0], wB[1], sz0 * ZX, sz1 * ZX],
          rim: [lw(fr, -gw / 2, ry), lw(fr, gw / 2, ry), lw(fr, gw / 2, -ry), lw(fr, -gw / 2, -ry)], rimZ: rz + 0.4, lamps: lamps, top: top * ZX, k: o.k || 1 };
      }
    }
    function deckOnLegs(s) {
      var fr = frame(s.x, s.y, s.rot), w = s.w, d = s.d, h = s.h, nx = Math.max(2, Math.round(w / 12)), ny = Math.max(2, Math.round(d / 12)), i, j;
      addFoot(fr, w, d, 3);
      for (i = 0; i <= nx; i++) for (j = 0; j <= ny; j++) if (i === 0 || j === 0 || i === nx || j === ny) post(fr, -w / 2 + 1 + i * (w - 2) / nx, -d / 2 + 1 + j * (d - 2) / ny, 1.5, 0, h - 1.3, MI.truss);
      for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) box(fr, (i - 0.5) * w / 2, (j - 0.5) * d / 2, w / 2, d / 2, h - 1.3, h, MI.vip, MI.wallB, { shadow: false });
      castShadow(corners(fr, 0, 0, w, d), h + 4);
      /* railings */
      var rt = 0.7, rz = h + 1.6;
      box(fr, 0, d / 2 - rt / 2, w, rt, h, rz, MI.steel, MI.steel, { shadow: false }); box(fr, 0, -d / 2 + rt / 2, w, rt, h, rz, MI.steel, MI.steel, { shadow: false });
      box(fr, w / 2 - rt / 2, 0, rt, d - rt * 2, h, rz, MI.steel, MI.steel, { shadow: false }); box(fr, -w / 2 + rt / 2, 0, rt, d - rt * 2, h, rz, MI.steel, MI.steel, { shadow: false });
      /* a lounge canopy and the stairs at the back */
      if (w >= 30) { hipped(fr, 0, 0, w * 0.5, d * 0.4, h, h + 2.6, h + 4.6, MI.canvasB, MI.canvas, { shadow: false }); }

      tops[s.id] = h + (w >= 30 ? 4.6 : 1.5); radii[s.id] = Math.max(w, d) / 2;
      FX.pools.push({ x: s.x, y: s.y, r: Math.max(w, d) / 2 + 12, c: 'vip', a: 0.3, al: 0.12 });
    }
    /* V8 · Nibiru Arena: a cyan band shell (half an ellipsoid, open toward the audience) over a low deck, the LED wall inside, a bright arch on its
       mouth, and a small portal where the audience walks onto the arena floor */
    function arenaShell(s) {
      var fr = frame(s.x, s.y, s.rot), w = s.w, d = s.d, H = s.h * 1.16, Ra = w / 2, mb = d * 0.25, Rb = d * 0.75, dk = 3, K = 3, N = 8, i, j, grid = [], c0 = lw(fr, 0, mb), sid = STAGE_OF[s.id] || null;
      addFoot(fr, w + 6, d + 8, 2);
      function sp(el, ph) { var ce = Math.cos(el), p = lw(fr, Ra * ce * Math.cos(ph), mb - Rb * ce * Math.sin(ph)); return [p[0], p[1], H * Math.sin(el)]; }
      for (i = 0; i <= K; i++) { grid.push([]); for (j = 0; j <= N; j++) grid[i].push(sp(i / K * Math.PI / 2, j / N * Math.PI)); }
      /* one skin of the shell; the inner one is oriented inward and pushed back in the draw order, the outer one forward, so deck and wall sit between them */
      function skin(inner, mat) {
        var ids = [], a, b, c, e, mx, my, mz, apex = -1;
        for (i = 0; i <= K; i++) { ids.push([]); for (j = 0; j <= N; j++) { if (i === K) { if (apex < 0) apex = V(grid[i][0][0], grid[i][0][1], grid[i][0][2]); ids[i].push(apex); } else ids[i].push(V(grid[i][j][0], grid[i][j][1], grid[i][j][2])); } }
        for (i = 0; i < K; i++) for (j = 0; j < N; j++) {
          a = grid[i][j]; b = grid[i][j + 1]; c = grid[i + 1][j + 1]; e = grid[i + 1][j]; mx = (a[0] + b[0] + c[0] + e[0]) / 4; my = (a[1] + b[1] + c[1] + e[1]) / 4; mz = (a[2] + b[2] + c[2] + e[2]) / 4 * ZX;
          PC = inner ? [c0[0] + (mx - c0[0]) * 3, c0[1] + (my - c0[1]) * 3, mz * 3] : [c0[0], c0[1], 0]; PA = [s.x, s.y, 0]; PB = inner ? 16 : -16;
          F(mat, i === K - 1 ? [ids[i][j], ids[i][j + 1], apex] : [ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]]);
        }
      }
      skin(true, MI.scrArena);
      box(fr, 0, d * 0.2, w * 0.8, d * 0.6, 0, dk, MI.deck, MI.stgB, { shadow: false });
      var sw = w * 0.44, wb = -d * 0.12, sz0 = dk + 1.2, sz1 = H * 0.62;
      box(fr, 0, wb, sw, 0.9, dk, sz1, MI.stgB, MI.stgB, { front: MI.scrArena, bias: -3, shadow: false });
      skin(false, MI.arenaRig);
      var NR = 12, rim = [], rp = new Float32Array((NR + 1) * 3);
      for (i = 0; i <= NR; i++) { var th = Math.PI * i / NR, q = lw(fr, -Ra * Math.cos(th), mb + 0.4); rim.push([q[0], q[1], H * Math.sin(th)]); rp[i * 3] = q[0]; rp[i * 3 + 1] = q[1]; rp[i * 3 + 2] = (H * Math.sin(th) + 0.8) * ZX; }
      for (i = 0; i < NR; i++) beam(rim[i], rim[i + 1], 2.4, MI.stg, { bias: -22 });
      castShadow(corners(fr, 0, -d * 0.1, w * 0.92, d * 0.7), H * 0.6);
      tops[s.id] = H * 0.94; radii[s.id] = w / 2; widths[s.id] = w; centres[s.id] = [s.x, s.y];
      if (sid) {
        var wA = lw(fr, -sw / 2, wb + 0.5), wB = lw(fr, sw / 2, wb + 0.5), fc = lw(fr, 0, d / 2);
        FX.stages[sid] = { id: sid, x: s.x, y: s.y, fx: fr.fx, fy: fr.fy, rx: fr.rx, ry: fr.ry, rot: s.rot, h: H * ZX, front: d / 2, fcx: fc[0], fcy: fc[1], width: w * 0.8,
          wall: [wA[0], wA[1], wB[0], wB[1], sz0 * ZX, sz1 * ZX], rim: null, rimPts: rp, rimZ: H * ZX, lamps: [], top: H * ZX, k: 1.1 };
      }
      after.push(function () {
        /* the portal stands on the edge of the arena floor opposite the stage (the two floor corners farthest along the stage's axis), 5 m inside it */
        var af = (O.arenaFloor || []).map(function (p) { return [p[0], p[1], (p[0] - s.x) * fr.fx + (p[1] - s.y) * fr.fy]; }).sort(function (u, v) { return v[2] - u[2]; });
        var pf = af.length >= 2 ? [(af[0][0] + af[1][0]) / 2 - fr.fx * 5, (af[0][1] + af[1][1]) / 2 - fr.fy * 5] : lw(fr, 0, d / 2 + 44), ef = frame(pf[0], pf[1], s.rot), pw = 15, ph2 = 6.4;
        if (!inPoly(PER, pf[0], pf[1])) return;
        box(ef, -pw / 2, 0, 2.2, 2.2, 0, ph2, MI.arenaRig, MI.arenaRig, { shadow: false }); box(ef, pw / 2, 0, 2.2, 2.2, 0, ph2, MI.arenaRig, MI.arenaRig, { shadow: false });
        box(ef, 0, 0, pw + 3.4, 2.6, ph2, ph2 + 1.8, MI.arenaRig, MI.arenaRig, { shadow: true });
      });
    }
    /* V8 · Essence Stage: a warm amber canopy floating over a deck, an LED fascia on its front eave */
    function canopyStage(s) {
      var fr = frame(s.x, s.y, s.rot), w = s.w, d = s.d, h = s.h, dk = 2, zc = h * 0.58, sid = STAGE_OF[s.id] || null;
      addFoot(fr, w + 4, d + 4, 2);
      box(fr, 0, 0, w - 2, d - 1.4, 0, dk, MI.deck, MI.stgB, { shadow: false });
      box(fr, 0, -d / 2 + 1.8, w - 7, 1.2, dk, zc - 0.8, MI.stgB, MI.stgB, { shadow: false });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { post(fr, c[0] * (w / 2 - 1.8), c[1] * (d / 2 - 1.6), 1.3, dk, zc, MI.stg); });
      hipped(fr, 0, 0, w, d, zc, zc + 0.9, h, MI.tentE, MI.tentE, { shadow: false, bias: -2 });
      var sw = w * 0.78, fb = d / 2 - 0.1, fz0 = zc - 2.8, fz1 = zc + 0.9;
      box(fr, 0, fb, sw, 0.7, fz0, fz1, MI.stgB, MI.stgB, { front: MI.scrEssence, bias: -5, shadow: false });
      castShadow(corners(fr, 0, 0, w, d), h * 0.7);
      tops[s.id] = h + 5; radii[s.id] = w / 2; widths[s.id] = w; centres[s.id] = [s.x, s.y];
      if (sid) {
        var wA = lw(fr, -sw / 2, fb + 0.4), wB = lw(fr, sw / 2, fb + 0.4), fc = lw(fr, 0, d / 2);
        FX.stages[sid] = { id: sid, x: s.x, y: s.y, fx: fr.fx, fy: fr.fy, rx: fr.rx, ry: fr.ry, rot: s.rot, h: h * ZX, front: d / 2, fcx: fc[0], fcy: fc[1], width: w,
          wall: [wA[0], wA[1], wB[0], wB[1], fz0 * ZX, fz1 * ZX], rim: null, rimPts: null, rimZ: h * ZX, lamps: [], top: h * ZX, k: 0.8 };
      }
    }
    use(1);
    ST.forEach(function (s) {
      if (s.layer !== 'stages') return;
      var fr, i, mk = fpMark();
      if (s.kind === 'stage-main') stageRig(s, { core: s.w - (s.wings || 30) * 2 - 12, deck: 4.2, over: 5, arch: true, pa: true, wings: s.wings || 30, screenW: 0.74, scr: MI.scrMain, towers: true, k: 1.5 });
      else if (s.kind === 'stage-arena') arenaShell(s);
      else if (s.kind === 'stage') canopyStage(s);
      else if (s.kind === 'stage-small') stageRig(s, { core: s.w - 4, deck: 2, over: 1.5, ribs: 1, halfRoof: true });
      else if (s.kind === 'golden') {
        fr = frame(s.x, s.y, s.rot);
        var wb = s.w / 2, wf = wb * (s.taper || 0.6), hd = s.d / 2, tp = [lw(fr, -wb, -hd), lw(fr, wb, -hd), lw(fr, wf, hd), lw(fr, -wf, hd)];
        use(0); gpoly(MI.apron, tp); strip(MI.rim, tp, 1.7, true); use(1);
        for (i = 0; i < 4; i++) { var p = tp[i], q = tp[(i + 1) % 4]; if (i !== 0) beam([p[0], p[1], 1.3], [q[0], q[1], 1.3], 1.5, MI.steel); }
        tops[s.id] = 1.2; radii[s.id] = s.w / 2;
        /* the catwalk from the stage into the Golden Circle belongs to neither footprint: it is drawn after both */
        after.push(function () {
          var cl = s.catwalk || 0, ms = null; ST.forEach(function (t) { if (t.kind === 'stage-main') ms = t; });
          if (cl && ms) { var mf = frame(ms.x, ms.y, ms.rot), b0 = ms.d / 2, cwz = 3.6; box(mf, 0, b0 + cl / 4, 7, cl / 2, 0, cwz, MI.stg, MI.stgB); box(mf, 0, b0 + cl * 0.75, 7, cl / 2, 0, cwz, MI.stg, MI.stgB); var e = lw(mf, 0, b0 + cl); prism(ring(e[0], e[1], 7.5, 12), 0, cwz, MI.stg, MI.stgB); }
        });
      }
      else if (s.kind === 'foh') {
        fr = frame(s.x, s.y, s.rot); addFoot(fr, s.w, s.d, 2);
        box(fr, 0, 0, s.w, s.d, 0, s.h * 0.55, MI.wallB, MI.wallC);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { post(fr, c[0] * (s.w / 2 - 1), c[1] * (s.d / 2 - 1), 1.4, s.h * 0.55, s.h - 1.4, MI.truss); });
        box(fr, 0, 0, s.w + 2, s.d + 2, s.h - 1.4, s.h, MI.stg, MI.wallB, { shadow: false });
        tops[s.id] = s.h; radii[s.id] = s.w / 2;
      }
      else if (s.kind === 'deck') deckOnLegs(s);
      fpEnd(s.id, mk, s.rot || 0);
    });
    after.forEach(function (fn) { fn(); }); after = [];
    /* a platform marker between two raised decks: the decks and the bridge that joins them are one platform, and the pin stands on the bridge */
    GROUPS.forEach(function (g) {
      var r = [], top = 1e9, rot = 0, cs = [], mk;
      g.parts.forEach(function (id) { var st = null; ST.forEach(function (t) { if (t.id === id) st = t; }); if (FP[id] && st) { r = r.concat(FP[id].ranges); rot = st.rot || 0; top = Math.min(top, st.h); cs.push(st); } });
      if (cs.length === 2) {
        var mx = (cs[0].x + cs[1].x) / 2, my = (cs[0].y + cs[1].y) / 2, bf = frame(mx, my, rot), a0 = (cs[0].x - mx) * bf.rx + (cs[0].y - my) * bf.ry, gap = Math.abs(a0) * 2 - (cs[0].w + cs[1].w) / 2;
        if (gap > 0.5 && gap < 40) { mk = fpMark(); box(bf, 0, 0, gap + 1.2, Math.min(cs[0].d, cs[1].d) * 0.5, top - 1.3, top, MI.vip, MI.wallB, { shadow: true }); r = r.concat(fpEnd(g.id + '_bridge', mk, rot).ranges); }
      }
      FP[g.id] = { ranges: r, rot: rot }; tops[g.id] = top < 1e8 ? top : 0; radii[g.id] = 30;
    });

    /* =========================== mergedHuts =========================== */
    use(2);
    var per = PER;
    function hut(fr, a, b, w, d, h, alt, rf) { gable(fr, a, b, w, d, 0, h * 0.66, h * 1.12, alt ? MI.wallB : MI.wallA, rf == null ? MI.roofFood : rf, { glow: MI.warm }); }
    function kiosk(fr, a, b, w, d, h, rf) { box(fr, a, b, w, d, 0, h * 0.78, MI.wallB, MI.warm); box(fr, a, b, w + 1.2, d + 1.6, h * 0.78, h, rf == null ? MI.roofLock : rf, MI.wallA, { shadow: false }); }
    ST.forEach(function (s) {
      if (s.layer !== 'huts') return;
      var fr, i, j, n, k, mk = fpMark();
      if (s.kind === 'tent-field') {
        /* the camping field: tents in tidy rows inside the field polygon, centred in it, two canvas tones, an aisle every 13th column */
        var P = s.poly, a0 = P[1], a1 = P[2], b0 = P[0], lx = a1[0] - a0[0], ly = a1[1] - a0[1], ll = Math.sqrt(lx * lx + ly * ly), sx = b0[0] - a0[0], sy = b0[1] - a0[1], sl = Math.sqrt(sx * sx + sy * sy);
        var ux = lx / ll, uy = ly / ll, vx = sx / sl, vy = sy / sl, rows = 4, step = 15, cols = Math.floor((ll - 14) / step), rot = Math.atan2(ux, uy) / RAD, mats = [MI.tentC, MI.tentC, MI.canvasB, MI.tentC, MI.roofB], t0 = (ll - (cols - 1) * step) / 2;
        for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
          if (i % 13 === 12) continue;
          var t = t0 + i * step + (rnd() - 0.5) * 1.2, u = (j + 0.5) * sl / rows + (rnd() - 0.5) * 1.2, x = a0[0] + ux * t + vx * u, y = a0[1] + uy * t + vy * u;
          var tf = frame(x, y, rot + (j % 2 ? 90 : 0)), tw = 9.4, m = mats[Math.floor(rnd() * mats.length)];
          gable(tf, 0, 0, tw, tw * 0.72, 0, 0.05, 4.4, m, m, { shadow: false });
        }
        tops[s.id] = 4.5; radii[s.id] = 40; fpEnd(s.id, mk, rot); return;
      }
      var rot = s.rot || 0, w = s.w, d = s.d;
      /* rows are authored with their long side along rot; if a footprint leaves the grounds, try the other reading */
      if (s.kind === 'hut-row' || s.kind === 'kiosk-row') rot += 90;
      fr = frame(s.x, s.y, rot);
      if ((s.kind === 'hut-row' || s.kind === 'hut-block') && inPoly(per, s.x, s.y)) {
        var cnt = function (f) { return corners(f, 0, 0, w - 4, d - 4).filter(function (p) { return inPoly(per, p[0], p[1]); }).length; }, alt = frame(s.x, s.y, rot + 90);
        if (cnt(alt) > cnt(fr)) { fr = alt; rot += 90; }
      }
      addFoot(fr, w, d, 3);
      tops[s.id] = s.h; radii[s.id] = Math.max(w, d) / 2;
      if (s.kind === 'gate') {
        /* V8: arches standing exactly on the gate. Two arches cross over its centre on the diagonals of a square, so the gate reads as an arch from
           every side (the Main Entrance's passage runs across the opening camera's view: a single flat arch would be seen end-on). Lane rails beneath. */
        var gR = Math.max(15, w * 0.43), gh = s.h * 1.25, sp0 = 2.4, NG = 10, at = 2.6, gk = 0.7071 * gR;
        [[1, 1], [1, -1]].forEach(function (dg) {
          var gp = [];
          for (i = 0; i <= NG; i++) { var th = Math.PI * i / NG, c = -Math.cos(th) * gk, q = lw(fr, c * dg[0], c * dg[1]); gp.push([q[0], q[1], sp0 + (gh - sp0) * Math.sin(th)]); }
          for (i = 0; i < NG; i++) beam(gp[i], gp[i + 1], at, MI.stg, { bias: -2 });
          box(fr, -gk * dg[0], -gk * dg[1], at * 1.6, at * 1.6, 0, sp0, MI.stg, MI.wallB, { shadow: false }); box(fr, gk * dg[0], gk * dg[1], at * 1.6, at * 1.6, 0, sp0, MI.stg, MI.wallB, { shadow: false });
        });
        for (i = -1; i <= 1; i++) box(fr, i * 5.5, 0, 1.1, 9, 0, 1.7, MI.steel, MI.truss, { shadow: false });
        castShadow(ring(s.x, s.y, gR * 0.75, 8), gh * 0.45);
        tops[s.id] = gh + at / 2; widths[s.id] = gR * 1.42;
      } else if (s.kind === 'wc') {
        n = Math.max(1, Math.round(d / 7));
        for (i = 0; i < n; i++) { box(fr, 0, -d / 2 + (i + 0.5) * d / n, w, d / n - (n > 1 ? 2.2 : 0), 0, s.h, MI.roofWc, MI.wallA); }
      } else if (s.kind === 'hut-row' || s.kind === 'kiosk-row') {
        n = s.count || 4;
        for (i = 0; i < n; i++) { if (s.kind === 'hut-row') hut(fr, -w / 2 + (i + 0.5) * w / n, 0, w / n - 1.4, d * 0.9, s.h * 1.35, i % 3 === 1); else kiosk(fr, -w / 2 + (i + 0.5) * w / n, 0, w / n - 1.8, d * 0.8, s.h); }
      } else if (s.kind === 'hut-block') {
        var cnt2 = s.count || 8, rws = Math.max(1, Math.round(Math.sqrt(cnt2 * d / w))), cls = Math.ceil(cnt2 / rws), bq = 1e9;
        /* a full grid, so the block's footprint is centred on its marker: rows x columns = count where the count divides well, else every cell is built */
        for (k = 1; k <= cnt2; k++) if (cnt2 % k === 0) { var qq = Math.abs(Math.log((k / (cnt2 / k)) / (d / w))); if (qq < bq && qq < 0.7) { bq = qq; rws = k; cls = cnt2 / k; } }
        for (j = 0; j < rws; j++) for (i = 0; i < cls; i++) hut(fr, -w / 2 + (i + 0.5) * w / cls, -d / 2 + (j + 0.5) * d / rws, Math.min(w / cls - 2.2, 14), Math.min(d / rws - 3.6, 10.5), s.h * 1.35, (i + j) % 3 === 1);
      } else if (s.kind === 'hall') {
        gable(fr, 0, 0, w, d, 0, s.h * 0.55, s.h, MI.wallA, MI.roof);
      } else if (s.kind === 'hospital') {
        hipped(fr, -w / 4, 0, w / 2 - 1.5, d - 4, 0, s.h * 0.55, s.h, MI.canvas, MI.roofMed); hipped(fr, w / 4, 0, w / 2 - 1.5, d - 4, 0, s.h * 0.55, s.h, MI.canvas, MI.roofMed);
      } else if (s.kind === 'medical') {
        hipped(fr, 0, 0, w, d, 0, s.h * 0.55, s.h * 1.15, MI.canvas, MI.roofMed);
      } else if (s.kind === 'lockers') {
        box(fr, 0, 0, w, d, 0, s.h, MI.roofLock, MI.wallB);
      } else if (s.kind === 'kiosk') {
        kiosk(fr, 0, 0, w, d, s.h);
      } else if (s.kind === 'bar') {
        kiosk(fr, 0, 0, w, d, s.h, MI.roofBar);
      } else if (s.kind === 'water') {
        frustum(s.x, s.y, w * 0.4, w * 0.4, 0, s.h * 0.7, 10, MI.wallB, null, { shadow: true }); frustum(s.x, s.y, w * 0.5, 0, s.h * 0.7, s.h * 1.3, 10, MI.roofWater, null, { keep: true });
        tops[s.id] = s.h * 1.3;
      } else if (s.kind === 'compound') {
        var ft = 0.7;
        box(fr, 0, d / 2, w, ft, 0, 1.6, MI.steel, MI.truss, { shadow: false }); box(fr, 0, -d / 2, w, ft, 0, 1.6, MI.steel, MI.truss, { shadow: false });
        box(fr, w / 2, 0, ft, d, 0, 1.6, MI.steel, MI.truss, { shadow: false }); box(fr, -w / 2, 0, ft, d, 0, 1.6, MI.steel, MI.truss, { shadow: false });
        box(fr, -w * 0.18, d * 0.26, w * 0.42, d * 0.22, 0, s.h, MI.wallB, MI.wallC); box(fr, w * 0.22, d * 0.3, w * 0.24, d * 0.16, 0, s.h * 0.7, MI.roofB, MI.wallB);
        box(fr, w * 0.2, -d * 0.05, w * 0.34, d * 0.2, 0, s.h * 0.8, MI.wallA, MI.wallB); box(fr, -w * 0.22, -d * 0.08, w * 0.3, d * 0.18, 0, 0.5, MI.court, MI.court, { bias: 300, shadow: false });
        box(fr, -w * 0.1, -d * 0.33, w * 0.5, d * 0.14, 0, s.h * 0.6, MI.roof, MI.wallA); hipped(fr, w * 0.28, -d * 0.34, 9, 9, 0, 2.4, 5, MI.canvasB, MI.canvas);
      } else if (s.kind === 'bus') {
        box(fr, 0, -d / 2 + 2, w, 4, s.h - 0.5, s.h, MI.roof, MI.wallA, { shadow: true });
        for (i = 0; i <= 4; i++) post(fr, -w / 2 + 2 + i * (w - 4) / 4, -d / 2 + 2, 0.8, 0, s.h - 0.5, MI.truss);
        for (i = 0; i < 4; i++) box(fr, -w / 2 + 9 + i * 14, 5, 3, 12, 0, 3.3, MI.wallA, MI.wallB);
      }
      fpEnd(s.id, mk, rot);
    });

    /* =========================== mergedLandmarks =========================== */
    use(3);
    function wheel(s) {
      /* the wheel stands in the vertical plane along its w axis (bearing rot); it faces the Main Stage */
      var fr = frame(s.x, s.y, s.rot + 90), R = s.w / 2, hz = s.h - R - 0.5, N = 24, G = 12, i, a, a2, hd = (s.d || 8) / 2;
      addFoot(fr, s.w + 6, s.d + 8, 2);
      var pt = function (ang, r, off) { var p = lw(fr, Math.cos(ang) * r, off || 0); return [p[0], p[1], hz + Math.sin(ang) * r]; };
      box(fr, 0, 0, s.w * 0.8, s.d + 3, 0, 1.3, MI.wallB, MI.wallC);
      [-1, 1].forEach(function (sd) { [-1, 1].forEach(function (lr) { var f = lw(fr, lr * R * 0.5, sd * hd), t = lw(fr, 0, sd * hd * 0.6); beam([f[0], f[1], 1.3], [t[0], t[1], hz], 2.4, MI.truss); }); });
      var ax0 = lw(fr, 0, -hd * 0.7), ax1 = lw(fr, 0, hd * 0.7); beam([ax0[0], ax0[1], hz], [ax1[0], ax1[1], hz], 4.4, MI.truss, { bias: -2 });
      void N; void G; void a; void a2; void pt; void i;
      FX.wheel = { x: s.x, y: s.y, rx: fr.rx, ry: fr.ry, R: R, hz: hz * ZX };
      FX.pools.push({ x: s.x, y: s.y, r: 34, c: 'vip', a: 0.2, al: 0 });
      castShadow(corners(fr, 0, 0, s.w, 5), 16);
      tops[s.id] = s.h; radii[s.id] = R; widths[s.id] = s.w;
    }
    function dome(s) {
      var R = s.w / 2, H = s.h, n = 16, k = 5, i;
      addFoot(frame(s.x, s.y, 0), s.w + 4, s.w + 4, 0);
      prim(s.x, s.y, 0, H / 2, 0);
      for (i = 0; i < k; i++) { var t0 = (i / k) * Math.PI / 2, t1 = ((i + 1) / k) * Math.PI / 2; frustum(s.x, s.y, R * Math.cos(t0), i === k - 1 ? R * 0.16 : R * Math.cos(t1), H * Math.sin(t0), i === k - 1 ? H * 0.985 : H * Math.sin(t1), n, MI.canvas, i === k - 1 ? MI.canvas : null, { keep: true }); }
      castShadow(ring(s.x, s.y, R, 12), H * 0.8);
      tops[s.id] = H; radii[s.id] = R;
    }
    function tree(x, y, sz, alt) {
      var m = alt ? MI.treeB : MI.tree, r = 5.2 * sz, h = 6.4 * sz, ph = rnd() * 1;
      prim(x, y, 0, h / 2, 0);
      frustum(x, y, r * 0.7, r, 1.2, h * 0.5, 6, m, null, { keep: true, ph: ph });
      frustum(x, y, r, r * 0.45, h * 0.5, h, 6, m, m, { keep: true, ph: ph });
    }
    ST.forEach(function (s) {
      if (s.layer !== 'landmarks') return;
      var fr, i, mk = fpMark();
      if (s.kind === 'wheel') wheel(s);
      else if (s.kind === 'dome') dome(s);
      else if (s.kind === 'rides') {
        fr = frame(s.x, s.y, s.rot); addFoot(fr, s.w, s.d, 2);
        /* drop tower in the middle */
        box(fr, 0, 0, 8, 8, 0, 1.2, MI.wallB, MI.wallC); post(fr, 0, 0, 2.6, 1.2, s.h, MI.truss); box(fr, 0, 0, 6.5, 6.5, s.h * 0.55, s.h * 0.55 + 2.4, MI.tentA, MI.warm, { shadow: false }); box(fr, 0, 0, 4, 4, s.h - 1.2, s.h, MI.lamp, MI.lamp, { shadow: false });
        /* carousel */
        var c1 = lw(fr, -s.w * 0.3, -s.d * 0.22); frustum(c1[0], c1[1], 8.5, 8.5, 0, 1, 14, MI.wallB, MI.deck, { shadow: true }); frustum(c1[0], c1[1], 1, 1, 1, 5, 6, MI.truss, null); frustum(c1[0], c1[1], 9, 0, 5, 8.6, 14, MI.tentA, null);
        /* swing ride */
        var c2 = lw(fr, s.w * 0.3, s.d * 0.2); frustum(c2[0], c2[1], 1.4, 1, 0, 13, 6, MI.truss, null, { shadow: true }); frustum(c2[0], c2[1], 3, 8, 13, 14.6, 12, MI.warm, MI.tentB); frustum(c2[0], c2[1], 8, 0, 14.6, 17, 12, MI.tentB, null);
        /* a small wheel-less row of booths and a slide tower */
        for (i = 0; i < 4; i++) hut(fr, -s.w * 0.36 + i * 9, s.d * 0.36, 7, 5, 3.4, i % 2 === 1, MI.tentA);
        box(fr, s.w * 0.33, -s.d * 0.3, 6, 6, 0, 11, MI.wallA, MI.wallB); hipped(fr, s.w * 0.33, -s.d * 0.3, 7.5, 7.5, 11, 11, 14.5, MI.tentA, MI.tentA, { shadow: false });
        var sl0 = lw(fr, s.w * 0.33, -s.d * 0.3 + 3), sl1 = lw(fr, s.w * 0.33, -s.d * 0.3 + 19); beam([sl0[0], sl0[1], 9], [sl1[0], sl1[1], 0.6], 2.6, MI.roofB);
        tops[s.id] = s.h; radii[s.id] = s.w / 2; FX.pools.push({ x: s.x, y: s.y, r: 44, c: 'vip', a: 0.14, al: 0 });
      }
      else if (s.kind === 'rink') { prism(ring(s.x, s.y, s.w / 2, 22), 0, s.h, MI.rink, MI.kerb, { bias: 300, shadow: false }); addFoot(frame(s.x, s.y, 0), s.w, s.w, 2); tops[s.id] = s.h; radii[s.id] = s.w / 2; }
      else if (s.kind === 'courts') { fr = frame(s.x, s.y, s.rot); addFoot(fr, s.w, s.d, 2); box(fr, -s.w / 4, 0, s.w / 2 - 2, s.d, 0, 0.4, MI.court, MI.kerb, { bias: 300, shadow: false }); box(fr, s.w / 4, 0, s.w / 2 - 2, s.d, 0, 0.4, MI.rink, MI.kerb, { bias: 300, shadow: false }); tops[s.id] = 0.4; radii[s.id] = s.w / 2; }
      else if (s.kind === 'towers') {
        fr = frame(s.x, s.y, s.rot + 90);
        for (i = 0; i < (s.count || 4); i++) { var a = -s.w / 2 + (i + 0.5) * s.w / (s.count || 4); box(fr, a, 0, 3.4, 3.4, 0, 0.8, MI.wallB, MI.wallC, { shadow: false }); post(fr, a, 0, 1.6, 0.8, s.h, MI.truss); box(fr, a, 0, 3.4, 2.6, s.h * 0.6, s.h, MI.wallC, MI.wallC, { shadow: false }); castShadow(corners(fr, a, 0, 2, 2), s.h); }
        tops[s.id] = s.h; radii[s.id] = s.w / 2;
      }
      else if (s.kind === 'zipline') {
        var p = s.line[0], q = s.line[1], rot = Math.atan2(q[0] - p[0], q[1] - p[1]) / RAD, f0 = frame(p[0], p[1], rot), f1 = frame(q[0], q[1], rot);
        addFoot(f0, 6, 6, 2); addFoot(f1, 6, 6, 2);
        post(f0, 0, 0, 2.4, 0, s.h, MI.truss); box(f0, 0, 0, 5, 5, s.h, s.h + 0.7, MI.roof, MI.wallB, { shadow: false }); castShadow(corners(f0, 0, 0, 3, 3), s.h);
        post(f1, 0, 0, 1.8, 0, s.h * 0.3, MI.truss); box(f1, 0, 0, 4, 4, s.h * 0.3, s.h * 0.3 + 0.6, MI.roof, MI.wallB, { shadow: false });
        beam([p[0], p[1], s.h + 0.7], [q[0], q[1], s.h * 0.3 + 0.6], 0.55, MI.steel);
        tops[s.id] = s.h; radii[s.id] = 6;
      }
      fpEnd(s.id, mk, s.rot || 0);
    });
    /* V8 trees: NONE inside the fence. Outside it a handful (18 at most) of soft, low silhouettes in small groups, far from everything:
       60 m or more from the fence, 45 m from any marker, off the roads, the railway, the car park, the camping field and the beach,
       and never between the opening camera and a structure. No shadow, two tiers, the far-ground tone. Seeded: the same on every load. */
    var trees = [], TREE_MAX = 18, extraLines = [O.road, O.roadSouth, O.seafrontStreet, O.serviceRoad, O.pathToParking, O.railway], perC0 = per.concat([per[0]]), campC0 = O.camping.concat([O.camping[0]]);
    var seaPoly = shoreX.concat([[BIG, sB[1]], [BIG, -BIG], [sA[0], -BIG]]);
    var vA = ((data.camera && data.camera.bearing) || 200) * RAD, vdx = Math.sin(vA), vdy = Math.cos(vA);   /* the opening camera looks along (vdx, vdy) */
    function hidesSomething(x, y) {
      var i, fo, dx, dy, dep, lat, r, q = { x: 0, y: 0, t: 0 }, cp = O.camping;
      for (i = 0; i < foot.length; i++) { fo = foot[i]; dx = fo.fr.x - x; dy = fo.fr.y - y; dep = dx * vdx + dy * vdy; lat = Math.abs(dx * vdy - dy * vdx); r = Math.max(fo.hw, fo.hd); if (dep > -r && dep < r + 80 && lat < r + 18) return true; }
      distSeg(x, y, (cp[0][0] + cp[1][0]) / 2, (cp[0][1] + cp[1][1]) / 2, (cp[2][0] + cp[3][0]) / 2, (cp[2][1] + cp[3][1]) / 2, q);
      dx = q.x - x; dy = q.y - y; dep = dx * vdx + dy * vdy; lat = Math.abs(dx * vdy - dy * vdx);
      return dep > -40 && dep < 150 && lat < 60;
    }
    function okTree(x, y, minD) {
      var i;
      if (inPoly(per, x, y) || distLine(perC0, x, y) < 60) return false;
      if (inPoly(seaPoly, x, y) || inPoly(O.beach, x, y) || distLine(O.shoreline, x, y) < 70) return false;
      if (inPoly(O.camping, x, y) || distLine(campC0, x, y) < 45) return false;
      if (lotPoly && (inPoly(lotPoly, x, y) || distLine(lotPoly.concat([lotPoly[0]]), x, y) < 22)) return false;
      for (i = 0; i < extraLines.length; i++) if (distLine(extraLines[i], x, y) < 20) return false;
      for (i = 0; i < data.markers.length; i++) if (Math.pow(x - data.markers[i].x, 2) + Math.pow(y - data.markers[i].y, 2) < 45 * 45) return false;
      if (Math.pow(x - data.you.x, 2) + Math.pow(y - data.you.y, 2) < 60 * 60) return false;
      if (hidesSomething(x, y)) return false;
      for (i = 0; i < trees.length; i++) if (Math.pow(x - trees[i][0], 2) + Math.pow(y - trees[i][1], 2) < minD * minD) return false;
      return true;
    }
    function tryTree(x, y, minD) { if (trees.length < TREE_MAX && okTree(x, y, minD)) { trees.push([x, y, 0.8 + rnd() * 0.3, rnd() < 0.45]); return true; } return false; }
    for (var pi = 0; pi < 260 && trees.length < TREE_MAX - 2; pi++) {
      var gx = B.minX - 60 + rnd() * (B.maxX - B.minX + 120), gy = B.minY - 60 + rnd() * (B.maxY - B.minY + 120);
      if (!tryTree(gx, gy, 120)) continue;
      tryTree(gx + 12 + rnd() * 4, gy + (rnd() - 0.5) * 10, 11); if (rnd() < 0.6) tryTree(gx - 7 + rnd() * 4, gy + 12 + rnd() * 4, 11);
    }
    trees.forEach(function (t) { tree(t[0], t[1], t[2], t[3]); });
    var treesInside = trees.filter(function (t) { return inPoly(per, t[0], t[1]) || inPoly(O.perimeter, t[0], t[1]); }).length;

    /* ---------- precomputed paths and points for the dynamic layer and the baked lights (seeded: the same on every load) ---------- */
    var rf = rng(770712), gi, gk;
    /* V8: no string lights and no lamp on any road or walkway. The array stays (empty) because the renderer and state().scene read it. */
    FX.bulbs = new Float32Array(0);
    /* the real shoreline with its seaward normals, for the surf lines; glints on the shallows */
    var shoreR = chaikin([[s0[0] + (s0[0] - s1[0]) * 6, s0[1] + (s0[1] - s1[1]) * 6]].concat(shore).concat([[e1[0] + (e1[0] - e0[0]) * 4, e1[1] + (e1[1] - e0[1]) * 4]]), 2), shoreFx = [], glints = [];
    shoreR.forEach(function (p, i) { var q = shoreR[Math.min(i + 1, shoreR.length - 1)], r = shoreR[Math.max(i - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.sqrt(dx * dx + dy * dy) || 1; shoreFx.push(p[0], p[1], dy / l, -dx / l); });
    for (gi = 0; gi < MO.shimmerCount; gi++) { gk = 4 * Math.floor(rf() * (shoreFx.length / 4)); var go = 10 + rf() * 62; glints.push(shoreFx[gk] + shoreFx[gk + 2] * go + (rf() - 0.5) * 16, shoreFx[gk + 1] + shoreFx[gk + 3] * go + (rf() - 0.5) * 16, rf()); }
    FX.shore = new Float32Array(shoreFx); FX.glints = new Float32Array(glints);
    /* V8: no village light clusters beyond the fence and no road lamps (empty arrays: the renderer and state().scene read them) */
    FX.far = new Float32Array(0);
    FX.roadLamps = new Float32Array(0);
    /* the shuttle's run: the west access road from its south end to the stop beside the main gate */
    var gateS = null, sr = O.serviceRoad, shPts = [sr[0]], bq = { x: 0, y: 0, t: 0 }, bestD = 1e9, bestI = 0, bestP = null;
    ST.forEach(function (s) { if (s.kind === 'gate' && (!gateS || distLine(sr, s.x, s.y) < distLine(sr, gateS.x, gateS.y))) gateS = s; });
    if (gateS) { for (gi = 0; gi < sr.length - 1; gi++) { var dd = distSeg(gateS.x, gateS.y, sr[gi][0], sr[gi][1], sr[gi + 1][0], sr[gi + 1][1], bq); if (dd < bestD) { bestD = dd; bestI = gi; bestP = [bq.x, bq.y]; } } }
    else { bestI = sr.length - 2; bestP = sr[sr.length - 1]; }
    for (gi = 1; gi <= bestI; gi++) shPts.push(sr[gi]); shPts.push(bestP);
    FX.shuttle = chaikin(shPts, 2);
    /* light pools in front of the three stages and under the light towers */
    Object.keys(FX.stages).forEach(function (id) { var st = FX.stages[id], R = id === 'main' ? 116 : id === 'arena' ? 74 : 54; st.poolR = R; st.px = st.fcx + st.fx * R * 0.42; st.py = st.fcy + st.fy * R * 0.42; FX.pools.push({ x: st.px, y: st.py, r: R, c: id, a: id === 'main' ? 0.36 : 0.34, al: 0.1, soft: true }); });


    /* contact shadows close the ground layer (one colour, so they fill as one path and never double up) */
    use(0); groundFacesBeforeShadows = L.nF;
    shadows.forEach(function (p) { gpoly(MI.shadow, p); });

    /* ---------- freeze into typed arrays ---------- */
    var layers = raw.map(function (r, li) {
      var i, j, nF = r.nF, o = {
        name: r.name, nV: r.nV, nF: nF,
        vx: new Float32Array(r.v), idx: r.nV > 65535 ? new Uint32Array(r.idx) : new Uint16Array(r.idx),
        fStart: new Uint32Array(r.fS), fCount: new Uint16Array(r.fN), fMat: new Uint8Array(r.fM), fCol: new Uint8Array(nF),
        fNrm: new Float32Array(r.fNr), fAnc: new Float32Array(r.fA), fBias: new Float32Array(r.fB), fRad: new Float32Array(nF),
        px: new Float32Array(r.nV), py: new Float32Array(r.nV), drawCalls: 0
      };
      for (i = 0; i < nF; i++) {
        o.fCol[i] = r.fM[i] * NSH + (li === 0 ? NSH - 1 : r.fSh[i]);
        var s = r.fS[i], a = r.idx[s] * 3, rad = 0;
        for (j = 1; j < r.fN[i]; j++) { var b = r.idx[s + j] * 3, dx = r.v[b] - r.v[a], dy = r.v[b + 1] - r.v[a + 1], dz = r.v[b + 2] - r.v[a + 2], dd = Math.sqrt(dx * dx + dy * dy + dz * dz); if (dd > rad) rad = dd; }
        o.fRad[i] = rad;
      }
      return o;
    });
    return { layers: layers, tops: tops, radii: radii, widths: widths, trees: trees.length, treesInside: treesInside, treeList: trees, fp: FP, link: LINK, per: PER, lights: FX.lamps.length / 2, shadowFaces: shadows.length, groundFaces: groundFacesBeforeShadows, fx: FX };
  }

  /* =====================================================================================================
     THE MAP INSTANCE
     ===================================================================================================== */
  function create(hostEl, options) {
    options = options || {};
    var data = options.data || (window.V6_DATA && window.V6_DATA.map);
    var LOGIC = window.V6_LOGIC || null, ICONS = window.V6_ICONS || null;
    var B = data.bounds, CAMD = data.camera, FOCUS = data.focus || B;
    var festival = options.festival === 'nb' ? 'nb' : 'bp', theme = options.theme === 'light' ? 'light' : 'dark';
    var motion = options.motion === 'reduced' ? 'reduced' : 'full';
    var onSelect = typeof options.onSelect === 'function' ? options.onSelect : null;
    var reports = options.reports || {}, going = options.going || [];
    var DEFAULT_F = data.defaultFilters || ['stage', 'exit', 'wc'];
    var filters = (options.filters || DEFAULT_F).slice();
    var OPEN_BEARING = typeof options.bearing === 'number' ? options.bearing : CAMD.bearing;
    var ZMAX = Math.max(CAMD.maxZoom || 3.4, MAXZ), ZSMALL = 2.4 * (CAMD.zoom || 1);

    var scene = buildScene(data), LAY = scene.layers, FX = scene.fx;
    var STAGE_IDS = ['main', 'arena', 'essence'].filter(function (id) { return !!FX.stages[id]; });
    var live = (options.live || []).filter(function (id) { return STAGE_IDS.indexOf(id) >= 0; });
    /* host children, in this order: the static scene, the dynamic layer, the pins (always last, above every canvas) */
    var canvas = document.createElement('canvas'); canvas.className = 'map-canvas';
    var fxCan = document.createElement('canvas'); fxCan.className = 'map-fx';
    var pinsEl = document.createElement('div'); pinsEl.className = 'map-pins';
    fxCan.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none';
    hostEl.appendChild(canvas); hostEl.appendChild(fxCan); hostEl.appendChild(pinsEl);
    var ctx = canvas.getContext('2d'), fctx = fxCan.getContext('2d');

    var W = 0, H = 0, DPR = 1, s0 = 0.4;
    var cam = { bearing: OPEN_BEARING, pitch: CAMD.pitch, zoom: CAMD.zoom || 1, cx: 0, cy: 0 };
    var goal = { bearing: cam.bearing, pitch: cam.pitch, zoom: cam.zoom, cx: 0, cy: 0 }, home = null, anim = null, inertia = null;
    var selected = null, routeId = null, RT = null, routeM = 0, pendingFocus = null;
    var running = false, rafId = 0, lastT = 0, destroyed = false, hidden = !!document.hidden;
    var camDirty = true, staticDirty = true, pinsDirty = true, overDirty = true, flushPending = false;
    var PF = { fastSum: 0, fastN: 0, last: 0, sum: 0, n: 0, max: 0, over: 0, overSum: 0, overN: 0, sort: 0, sorts: 0, frames: 0, visible: 0, drawn: 0, fxLast: 0, fxSum: 0, fxN: 0, moveSum: 0, moveN: 0, fps: 0, fpsN: 0, fpsT: 0 };
    var COL = [], P = PAL.dark_bp, T = null, ACC = ACCENTS.bp.dark, DARK = true, BC = BEACON.dark, SPR = {}, FXC = {}, coneGrad = null;
    /* the scene clock: seconds. It runs only while motion is full, the map is started and the document is visible; reduced motion freezes it at the still time. */
    var tBase = motion === 'reduced' ? MO.stillT : 0, tBaseMs = 0, clockOn = false;
    var youUntil = 0, youTimer = 0, youLab = null;

    /* the horizon and the vignette: screen-space gradients painted by the compositor under the dynamic layer's pixels (no cost in the frame).
       The haze toward the far edge fades out as the camera tilts to the top view. */
    var hazeK = -1;
    function setHaze() {
      var k = Math.round(clamp((82 - cam.pitch) / 20, 0, 1) * 20) / 20, a, b, c, vig; if (k === hazeK) return; hazeK = k;
      vig = DARK ? 'radial-gradient(125% 100% at 50% 54%, rgba(0,0,0,0) 56%, rgba(0,0,0,0.4) 100%)' : 'radial-gradient(125% 100% at 50% 54%, rgba(255,255,255,0) 60%, rgba(120,88,24,0.12) 100%)';
      if (k < 0.03) { fxCan.style.background = vig; return; }
      if (DARK) { a = rgba(mixHex(P.seaShallow, P.surf, 0.22), Math.round(0.6 * k * 100) / 100); b = rgba(mixHex(P.seaDeep, P.seaShallow, 0.6), Math.round(0.3 * k * 100) / 100); c = rgba(P.seaDeep, 0); }
      else { a = 'rgba(255,255,255,' + Math.round(0.8 * k * 100) / 100 + ')'; b = rgba(P.sky, Math.round(0.42 * k * 100) / 100); c = rgba(P.sky, 0); }
      fxCan.style.background = 'linear-gradient(to bottom, ' + a + ' 0%, ' + b + ' 12%, ' + c + ' 40%), ' + vig;
    }
    function buildColors() {
      DARK = theme === 'dark'; P = PAL[theme + '_' + festival]; T = materials(P, DARK); ACC = ACCENTS[festival][theme]; BC = festival === 'nb' ? BEACON_NB[theme] : BEACON[theme]; COL = [];
      MATS.forEach(function (name) { var c = T[name], k; for (k = 0; k < NSH; k++) COL.push(typeof c === 'string' ? c : mix(c[1], c[0], k / (NSH - 1))); });
      SPR = { main: glowSprite(P.ledMain), arena: glowSprite(P.ledArena), essence: glowSprite(P.ledEssence), wheel: glowSprite(P.wheelGlow), string: glowSprite(P.stringPool), lamp: glowSprite(P.shuttleLamp), hot: glowSprite(P.ledMainHot) };
      var SL = { main: '#06720F', essence: '#8F5200', arena: '#0B55D9' };
      FXC = { surf: P.surf, shimmer: P.shimmer, bulb: P.stringLight, pool: P.stringPool, poolVip: P.vipGlow, poolLamp: P.shuttleLamp, shaft: P.sunShaft, beam: {}, crowd: P.crowdDot, wheelRim: P.wheelRim, wheelSpoke: P.wheelSpoke, cabin: P.wheelCabin, cabinAlt: P.wheelCabinAlt,
        ring: { main: DARK ? P.ledMain : SL.main, arena: DARK ? P.ledArena : SL.arena, essence: DARK ? P.ledEssence : SL.essence },
        led: { main: P.ledMain, arena: P.ledArena, essence: P.ledEssence }, hot: { main: P.ledMainHot, arena: P.ledArenaHot, essence: P.ledEssenceHot },
        shBody: mixHex(P.shuttleBody, T.road, DARK ? 0.62 : 0.3), shShade: mixHex(mixHex(P.shuttleBody, DARK ? '#3A423D' : '#8E8A7C', 0.55), T.road, DARK ? 0.55 : 0.2), shStripe: P.shuttleStripe, shTail: P.shuttleTail,
        farWarm: DARK ? '#FFD08A' : mixHex(P.roof, P.farGround, 0.25), farCool: DARK ? '#BFD4FF' : mixHex(P.wallShade, P.farGround, 0.35), lampDot: DARK ? P.shuttleLamp : P.towerLit };
      FXC.route = ACC; FXC.routeSoft = rgba(ACC, DARK ? 0.2 : 0.16);
      FXC.beam = { main: mixHex(P.beamMain, '#FFFFFF', DARK ? 0.28 : 0), arena: mixHex(P.beamArena, '#FFFFFF', DARK ? 0.25 : 0), essence: mixHex(P.beamEssence, '#FFFFFF', DARK ? 0.25 : 0), lamp: P.shuttleLamp };
      coneGrad = fctx.createRadialGradient(0, 0, 0, 0, 0, BEACON.coneLenPx); coneGrad.addColorStop(0, BC.cone); coneGrad.addColorStop(0.55, BC.cone.replace(/[\d.]+\)$/, (DARK ? '0.16' : '0.13') + ')')); coneGrad.addColorStop(1, BC.cone0);
      /* a soft vignette frames the scene (the compositor paints it under the dynamic layer's pixels, above the static scene) */
      hazeK = -1; setHaze();
      pinsEl.setAttribute('data-theme', theme); pinsEl.setAttribute('data-festival', festival);
    }
    buildColors();

    /* ---------- projection (parallel): rotate the ground by the bearing, squash by the pitch, lift by height ---------- */
    var pc = 1, ps = 0, sinP = 1, cosP = 0, S = 1, ox = 0, oy = 0, pcx = 0, pcy = 0, PX = 0, PY = 0, UX = 0, UY = 0;
    function setupProj(c) {
      var a = c.bearing * RAD; pc = Math.cos(a); ps = Math.sin(a); sinP = Math.sin(c.pitch * RAD); cosP = Math.cos(c.pitch * RAD);
      S = s0 * c.zoom; ox = W / 2; oy = H / 2; pcx = c.cx; pcy = c.cy;
    }
    /* z here is already exaggerated (metres x ZX) */
    function pj(x, y, z) { var dx = x - pcx, dy = y - pcy; PX = ox + (dx * pc - dy * ps) * S; PY = oy - ((dx * ps + dy * pc) * sinP + z * cosP) * S; }
    function unpj(sx, sy) { var rx = (sx - ox) / S, ry = (oy - sy) / (S * sinP); UX = pcx + rx * pc + ry * ps; UY = pcy - rx * ps + ry * pc; }
    function placeAt(c, wx, wy, sx, sy) { setupProj(c); var rx = (sx - ox) / S, ry = (oy - sy) / (S * sinP); c.cx = wx - (rx * pc + ry * ps); c.cy = wy - (-rx * ps + ry * pc); }
    function copyCam(c) { return { bearing: c.bearing, pitch: c.pitch, zoom: c.zoom, cx: c.cx, cy: c.cy }; }
    function clampCam(c, loose) {
      c.zoom = clamp(c.zoom, CAMD.minZoom, ZMAX); c.pitch = clamp(c.pitch, 25, 89);
      var m = loose ? 260 : 0; c.cx = clamp(c.cx, B.minX - m, B.maxX + m); c.cy = clamp(c.cy, B.minY - m, B.maxY + m); return c;
    }

    /* ---------- the cached cull + depth order of the three solid layers ---------- */
    var nSolid = LAY[1].nF + LAY[2].nF + LAY[3].nF;
    var ord = new Uint32Array(nSolid), tmpCode = new Uint32Array(nSolid), tmpKey = new Uint16Array(nSolid), tmpCol = new Uint8Array(nSolid), tmpIdx = new Uint32Array(nSolid), nOrd = 0;
    var cntA = new Uint32Array(257), cntB = new Uint32Array(4097), ordB = 1e9, ordP = 1e9, depthF = new Float32Array(nSolid);
    function buildOrder() {
      var t0 = nowMs(), tx = -ps * cosP, ty = -pc * cosP, tz = sinP, n = 0, li, f, Lr, nr, an, d, dmin = 1e9, dmax = -1e9, i;
      for (li = 1; li < 4; li++) {
        Lr = LAY[li]; nr = Lr.fNrm; an = Lr.fAnc;
        for (f = 0; f < Lr.nF; f++) {
          if (nr[f * 3] * tx + nr[f * 3 + 1] * ty + nr[f * 3 + 2] * tz <= 0.0005) continue;      /* back face */
          d = (an[f * 3] * ps + an[f * 3 + 1] * pc) * cosP - an[f * 3 + 2] * sinP + Lr.fBias[f];
          depthF[n] = d; d = depthF[n]; tmpCode[n] = (li << 24) | f; tmpCol[n] = Lr.fCol[f]; if (d < dmin) dmin = d; if (d > dmax) dmax = d; n++;
        }
      }
      var scale = Math.min(1 / BUCKET, 4095 / Math.max(1, dmax - dmin));
      for (i = 0; i < 257; i++) cntA[i] = 0; for (i = 0; i < 4097; i++) cntB[i] = 0;
      var key;
      for (i = 0; i < n; i++) { key = Math.floor((dmax - depthF[i]) * scale); key = key < 0 ? 0 : key > 4095 ? 4095 : key; tmpKey[i] = key; cntA[tmpCol[i] + 1]++; cntB[key + 1]++; }
      for (i = 0; i < 256; i++) cntA[i + 1] += cntA[i]; for (i = 0; i < 4096; i++) cntB[i + 1] += cntB[i];
      for (i = 0; i < n; i++) tmpIdx[cntA[tmpCol[i]]++] = i;                                        /* pass 1: by colour */
      for (i = 0; i < n; i++) { var k = tmpIdx[i]; ord[cntB[tmpKey[k]]++] = tmpCode[k]; }           /* pass 2: far to near, stable */
      nOrd = n; ordB = cam.bearing; ordP = cam.pitch; PF.sort = nowMs() - t0; PF.sorts++; PF.visible = n;
    }

    /* ---------- drawing ---------- */
    function projectLayer(Lr) {
      var v = Lr.vx, px = Lr.px, py = Lr.py, n = Lr.nV, i, j, dx, dy, a = pc * S, b = ps * S, c = sinP * S, e = cosP * S;
      for (i = 0, j = 0; i < n; i++, j += 3) { dx = v[j] - pcx; dy = v[j + 1] - pcy; px[i] = ox + dx * a - dy * b; py[i] = oy - (dx * ps + dy * pc) * c - v[j + 2] * e; }
    }
    function drawGround(g, f0, f1) {
      var Lr = LAY[0], ids = Lr.idx, px = Lr.px, py = Lr.py, fs = Lr.fStart, fc = Lr.fCount, col = Lr.fCol, cur = -1, calls = 0, f, s, n, j, i0;
      for (f = f0; f < f1; f++) {
        if (col[f] !== cur) { if (cur >= 0) g.fill(); g.beginPath(); cur = col[f]; g.fillStyle = COL[cur]; calls++; }
        s = fs[f]; n = fc[f]; i0 = ids[s]; g.moveTo(px[i0], py[i0]);
        for (j = 1; j < n; j++) { i0 = ids[s + j]; g.lineTo(px[i0], py[i0]); }
        g.closePath();
      }
      if (cur >= 0) g.fill();
      Lr.drawCalls = (f0 ? Lr.drawCalls : 0) + calls;
    }
    function drawSolids(g, fast) {
      var cur = -1, calls = [0, 0, 0, 0], k, code, li, f, Lr, s, n, j, i0, x, y, m, c, ids, px, py, drawn = 0, seam = !fast;
      g.lineWidth = 0.7; g.lineJoin = 'bevel';
      for (k = 0; k < nOrd; k++) {
        code = ord[k]; li = code >>> 24; f = code & 16777215; Lr = LAY[li];
        ids = Lr.idx; px = Lr.px; py = Lr.py; s = Lr.fStart[f]; i0 = ids[s]; x = px[i0]; y = py[i0]; m = Lr.fRad[f] * S + 2;
        if (x < -m || x > W + m || y < -m || y > H + m) continue;
        c = Lr.fCol[f];
        if (c !== cur) { if (cur >= 0) { g.fill(); if (seam) g.stroke(); } g.beginPath(); cur = c; g.fillStyle = COL[c]; if (seam) g.strokeStyle = COL[c]; calls[li]++; }
        g.moveTo(x, y); n = Lr.fCount[f];
        for (j = 1; j < n; j++) { i0 = ids[s + j]; g.lineTo(px[i0], py[i0]); }
        g.closePath(); drawn++;
      }
      if (cur >= 0) { g.fill(); if (seam) g.stroke(); }
      LAY[1].drawCalls = calls[1]; LAY[2].drawCalls = calls[2]; LAY[3].drawCalls = calls[3]; PF.drawn = drawn;
    }
    function drawCompass(g) {
      var x = W - 26, y = 26, r = 14, nx = -ps, ny = -pc, qx = -ny, qy = nx;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = T.compass; g.fill(); g.lineWidth = 1; g.strokeStyle = T.compassLine; g.stroke();
      g.beginPath(); g.moveTo(x + nx * 9.5, y + ny * 9.5); g.lineTo(x + qx * 3.6, y + qy * 3.6); g.lineTo(x - qx * 3.6, y - qy * 3.6); g.closePath(); g.fillStyle = T.ink; g.fill();
      g.beginPath(); g.moveTo(x - nx * 9.5, y - ny * 9.5); g.lineTo(x + qx * 3.6, y + qy * 3.6); g.lineTo(x - qx * 3.6, y - qy * 3.6); g.closePath(); g.fillStyle = T.inkMuted; g.fill();
    }
    var needQ = false, qTimer = 0, lastWheel = -1e9;
    function isMoving() { return !!(anim || inertia || pinch || (drag && drag.moved)) || nowMs() - lastWheel < 130; }
    function qualityLater() { if (qTimer) clearTimeout(qTimer); qTimer = setTimeout(function () { qTimer = 0; if (destroyed || !needQ) return; if (isMoving()) { qualityLater(); return; } staticDirty = true; overDirty = true; kick(); }, 150); }
    function zoomRel() { return cam.zoom / (CAMD.zoom || 1); }

    /* ---------- baked light: pools on the ground (under the shadows and the geometry), the far lights, the horizon haze ---------- */
    function pool(g, spr, x, y, r, a) {
      pj(x, y, 0); var rx = r * S, ry = rx * sinP;
      if (PX + rx < 0 || PX - rx > W || PY + ry < 0 || PY - ry > H) return;
      g.globalAlpha = a; g.drawImage(spr, PX - rx, PY - ry, rx * 2, ry * 2);
    }
    function discs(g, c, k, a) {
      var pools = FX.pools, i, q, rx, ry, any = false;
      g.beginPath();
      for (i = 0; i < pools.length; i++) {
        q = pools[i]; if (q.c !== c || (DARK ? q.a : q.al) <= 0) continue;
        pj(q.x, q.y, 0); rx = q.r * k * S; ry = rx * sinP; if (PX + rx < 0 || PX - rx > W || PY + ry < 0 || PY - ry > H) continue;
        g.moveTo(PX + rx, PY); g.ellipse(PX, PY, rx, ry, 0, 0, TAU); any = true;
      }
      if (any) { g.globalAlpha = a; g.fill(); }
    }
    function drawLights(g, fast) {
      var i, q, bl = FX.bulbs, rl = FX.roadLamps, far = FX.far, pools = FX.pools, sz;
      /* the three stage pools: soft, additive at night */
      g.globalCompositeOperation = DARK ? 'lighter' : 'source-over';
      for (i = 0; i < pools.length; i++) { q = pools[i]; if (q.soft) pool(g, SPR[q.c], q.x, q.y, q.r, DARK ? q.a : q.al); }
      g.globalCompositeOperation = 'source-over';
      /* V8: deck and wheel glows only (two flat discs each). No stall-row, lamp or lantern pools, no specks along roads, no village lights. */
      g.fillStyle = FXC.poolVip; discs(g, 'vip', 0.9, DARK ? 0.045 : 0.03); discs(g, 'vip', 0.55, DARK ? 0.055 : 0.035);
      /* the three arrays below are empty in V8; the loops stay so that what state().scene counts is exactly what would be drawn */
      if (!fast && (bl.length || rl.length || far.length)) {
        sz = clamp(1 + 0.45 * zoomRel(), 1.3, 3); g.fillStyle = FXC.pool; g.globalAlpha = DARK ? 0.5 : 0.3; g.beginPath();
        for (i = 0; i < bl.length; i += 3) { pj(bl[i], bl[i + 1], 0); g.rect(PX, PY, sz, sz); }
        for (i = 0; i < rl.length; i += 2) { pj(rl[i], rl[i + 1], 0); g.rect(PX, PY, sz, sz); }
        for (i = 0; i < far.length; i += 3) { pj(far[i], far[i + 1], 0); g.rect(PX, PY, sz, sz); }
        g.fill();
      }
      g.globalAlpha = 1;
    }
    function renderStatic(fast) {
      var t0 = nowMs(), g = ctx, i;
      if (fast === undefined) fast = isMoving();
      needQ = fast; if (fast) qualityLater();
      setupProj(cam);
      if (Math.abs(cam.bearing - ordB) > 0.01 || Math.abs(cam.pitch - ordP) > 0.01) buildOrder();
      for (i = 0; i < 4; i++) projectLayer(LAY[i]);
      g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.fillStyle = COL[MI.land * NSH]; g.fillRect(0, 0, W, H);
      drawGround(g, 0, scene.groundFaces); drawLights(g, fast); drawGround(g, scene.groundFaces, LAY[0].nF);
      drawSolids(g, fast); setHaze(); drawCompass(g);
      var dt = nowMs() - t0; PF.last = dt; PF.sum += dt; PF.n++; if (dt > PF.max) PF.max = dt; PF.frames++; if (fast) { PF.fastSum += dt; PF.fastN++; }
    }
    function ellipse(g, x, y, r) { g.beginPath(); g.ellipse(x, y, r, Math.max(1, r * sinP), 0, 0, TAU); }

    /* ---------- the scene clock and the pure functions of it ---------- */
    function animating() { return motion === 'full' && running && !hidden; }
    function sceneT() { return clockOn ? tBase + (nowMs() - tBaseMs) / 1000 : tBase; }
    function syncClock() { var on = animating(); if (on === clockOn) return; if (on) tBaseMs = nowMs(); else tBase = sceneT(); clockOn = on; }
    function isLive(id) { return live.indexOf(id) >= 0; }
    function wheelAng(t) { return TAU * (t - MO.stillT) / MO.wheelPeriodS + Math.PI / 2; }
    function beamDeg(id, t) { return MO.beamRestDeg + MO.beamSweepDeg / 2 * Math.sin(TAU * (t - MO.stillT) / (MO.beamPeriodS[id] * (isLive(id) ? 1 : MO.idleBeamPeriodScale))); }
    function ringP(t, k) { return frac(t * 1000 / BEACON.periodMs + k * BEACON.staggerMs / BEACON.periodMs); }
    function ringR(p) { return BEACON.ringFromPx + (BEACON.ringToPx - BEACON.ringFromPx) * ease(p); }
    function ringA(p) { var q; if (p < 0.6) return BEACON.ringOpacityFrom * (1 - p); q = 1 - (p - 0.6) / 0.4; return 0.28 * q * q; }
    /* the shuttle: parked at the gate stop for 8 s (from 0.5 s before the still time), down the access road, a short wait, and back. Returns 0 (south end) to 1 (gate stop). */
    var SH = arcTable(FX.shuttle), SHL = Math.max(10, arcTable(FX.shuttle).L - 30) /* V8: the stop is 30 m short of the gate, clear of its arches */, shDir = 1, shLamp = 1, AX = 0, AY = 0, ATX = 1, ATY = 0;
    function shuttleU(t) {
      var lap = MO.shuttleLapS, dw = MO.shuttleDwellS, dw2 = 4, run = (lap - dw - dw2) / 2, u = (((t - MO.stillT + 0.5) % lap) + lap) % lap, p;
      if (u < dw) { shDir = 1; shLamp = clamp((dw - u) / 1.5, 0, 1); return 1; }
      if (u < dw + run) { p = (u - dw) / run; shDir = -1; shLamp = clamp((u - dw) / 1.5, 0, 1); return 1 - smooth(p); }
      if (u < dw + run + dw2) { shDir = -1; shLamp = clamp((dw + run + dw2 - u) / 1.5, 0, 1); return 0; }
      p = (u - dw - run - dw2) / run; shDir = 1; shLamp = clamp((u - dw - run - dw2) / 1.5, 0, 1); return smooth(p);
    }
    function along(tb, d) {
      var c = tb.c, nn = tb.n, i = 1, l, f, a, b; d = clamp(d, 0, tb.L); while (i < nn - 1 && c[i] < d) i++;
      l = (c[i] - c[i - 1]) || 1; f = (d - c[i - 1]) / l; a = (i - 1) * 2; b = i * 2;
      AX = tb.p[a] + (tb.p[b] - tb.p[a]) * f; AY = tb.p[a + 1] + (tb.p[b + 1] - tb.p[a + 1]) * f; ATX = (tb.p[b] - tb.p[a]) / l; ATY = (tb.p[b + 1] - tb.p[a + 1]) / l;
    }
    var DOTS = [], nCrowd = 0, QB = new Float32Array(16), BARH = new Float32Array(16);
    var BEAM_TAN = Math.tan(MO.beamWidthDeg * 0.9 * RAD), SCX = (FOCUS.minX + FOCUS.maxX) / 2, SCY = (FOCUS.minY + FOCUS.maxY) / 2;
    var SURF_D = [0.55, 0.38, 0.22], SURF_L = [0.9, 0.7, 0.5], LED_BARS = { main: MO.ledBars, arena: 8, essence: 5 }, GLOW_A = { main: 0.2, arena: 0.3, essence: 0.34 };

    /* ---------- the dynamic layer: everything that moves or glows over time, drawn into canvas.map-fx ---------- */
    function ledWall(g, st, id, lv, t) {
      var w = st.wall, nb = LED_BARS[id], gap = 0.09, i, f0, f1, hf, x0, y0, x1, y1, ux, uy, ax, ay, bx, by, c0;
      pj(w[0], w[1], w[4]); x0 = PX; y0 = PY; pj(w[2], w[3], w[4]); x1 = PX; y1 = PY; pj(w[0], w[1], w[5]); ux = PX - x0; uy = PY - y0;
      if (Math.max(x0, x1) < -20 || Math.min(x0, x1) > W + 20 || Math.abs(ux * (y1 - y0) - uy * (x1 - x0)) < 6) return;
      g.beginPath();
      for (i = 0; i < nb; i++) {
        f0 = (i + gap) / nb; f1 = (i + 1 - gap) / nb; hf = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(TAU * (t / MO.ledPeriodS - i / nb))); BARH[i] = hf;
        ax = x0 + (x1 - x0) * f0; ay = y0 + (y1 - y0) * f0; bx = x0 + (x1 - x0) * f1; by = y0 + (y1 - y0) * f1;
        g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(bx + ux * hf, by + uy * hf); g.lineTo(ax + ux * hf, ay + uy * hf); g.closePath();
      }
      g.globalAlpha = lv * (0.86 + 0.14 * Math.sin(TAU * t / MO.ledPeriodS)); g.fillStyle = FXC.led[id]; g.fill();
      g.beginPath();
      for (i = 0; i < nb; i++) {
        f0 = (i + gap) / nb; f1 = (i + 1 - gap) / nb; hf = BARH[i]; c0 = hf * 0.8;
        ax = x0 + (x1 - x0) * f0; ay = y0 + (y1 - y0) * f0; bx = x0 + (x1 - x0) * f1; by = y0 + (y1 - y0) * f1;
        g.moveTo(ax + ux * c0, ay + uy * c0); g.lineTo(bx + ux * c0, by + uy * c0); g.lineTo(bx + ux * hf, by + uy * hf); g.lineTo(ax + ux * hf, ay + uy * hf); g.closePath();
      }
      g.globalAlpha = lv * 0.9; g.fillStyle = FXC.hot[id]; g.fill();
    }
    function drawShuttle(g, t) {
      var u = shuttleU(t), K = 1.3, hl = MO.shuttleLengthM / 2 * K, hw = MO.shuttleWidthM / 2 * K, zt = 3.1 * K * ZX, i, j, x, y, tx, ty, nx, ny, sx, sy, fxp, fyp;
      along(SH, u * SHL); x = AX; y = AY; tx = ATX * shDir; ty = ATY * shDir; nx = -ty; ny = tx;
      pj(x, y, 0); sx = PX; sy = PY; if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) return;
      for (i = 0; i < 4; i++) { var a = i === 0 || i === 3 ? -1 : 1, b = i < 2 ? -1 : 1; pj(x + tx * hl * a + nx * hw * b, y + ty * hl * a + ny * hw * b, 0.5); QB[i * 2] = PX; QB[i * 2 + 1] = PY; pj(x + tx * hl * a + nx * hw * b, y + ty * hl * a + ny * hw * b, zt); QB[8 + i * 2] = PX; QB[9 + i * 2] = PY; }
      g.globalAlpha = 1; g.fillStyle = FXC.shShade; g.beginPath();
      for (i = 0; i < 4; i++) { j = (i + 1) % 4; g.moveTo(QB[i * 2], QB[i * 2 + 1]); g.lineTo(QB[j * 2], QB[j * 2 + 1]); g.lineTo(QB[8 + j * 2], QB[9 + j * 2]); g.lineTo(QB[8 + i * 2], QB[9 + i * 2]); g.closePath(); }
      g.fill();
      g.fillStyle = FXC.shBody; g.beginPath(); g.moveTo(QB[8], QB[9]); g.lineTo(QB[10], QB[11]); g.lineTo(QB[12], QB[13]); g.lineTo(QB[14], QB[15]); g.closePath(); g.fill();
    }
    /* a cone as a triangle from its apex (ax, ay) toward the far centre (bx, by) with the far half-width vector (wx, wy), cut at the share f of its length */
    function coneTo(g, ax, ay, bx, by, wx, wy, f) {
      var ex = ax + (bx - ax) * f, ey = ay + (by - ay) * f; g.moveTo(ax, ay); g.lineTo(ex + wx * f, ey + wy * f); g.lineTo(ex - wx * f, ey - wy * f); g.closePath();
    }
    var CONE_F = [1, 0.64, 0.34], BM = new Float32Array(24);
    function drawFx(tAt) {
      var t0 = nowMs(), g = fctx, t = tAt === undefined ? sceneT() : tAt, i, k, a, p, r, e, q, st, id, lv, x, y, zr = zoomRel(), zs = Math.sqrt(zr);
      var ax, ay, bx, by, ang, dx, dy, len, hwb, tb, d, cs, sn;
      g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
      setupProj(cam);

      /* 1 · day only: slow sun shafts drifting from the north-west to the south-east (a wide band and a narrower core, flat fills) */
      if (!DARK) {
        g.fillStyle = FXC.shaft;
        for (k = 0; k < MO.sunShaftCount; k++) {
          p = frac(t / MO.sunShaftPeriodS + k / MO.sunShaftCount); d = (p - 0.5) * 1500; x = SCX + 0.7071 * d; y = SCY - 0.7071 * d;
          pj(x - 778, y - 778, 0); ax = PX; ay = PY; pj(x + 778, y + 778, 0); bx = PX; by = PY; pj(x, y, 0); dx = PX; dy = PY; pj(x + 0.7071 * MO.sunShaftWidthM, y - 0.7071 * MO.sunShaftWidthM, 0); dx = PX - dx; dy = PY - dy;
          g.globalAlpha = MO.sunShaftOpacity * 0.9 * Math.sin(Math.PI * p);
          g.beginPath(); g.moveTo(ax - dx, ay - dy); g.lineTo(bx - dx, by - dy); g.lineTo(bx + dx, by + dy); g.lineTo(ax + dx, ay + dy); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(ax - dx * 0.5, ay - dy * 0.5); g.lineTo(bx - dx * 0.5, by - dy * 0.5); g.lineTo(bx + dx * 0.5, by + dy * 0.5); g.lineTo(ax + dx * 0.5, ay + dy * 0.5); g.closePath(); g.fill();
        }
      }

      /* 2 · each stage: two beams sweeping over the audience and (night, 3D tilt) two rising into the sky; three nested flat cones each */
      for (k = 0; k < STAGE_IDS.length; k++) {
        id = STAGE_IDS[k]; st = FX.stages[id];
        d = beamDeg(id, t); a = (DARK ? 0.26 : 0.09) * (isLive(id) ? 1 : MO.idleBeamOpacityScale); len = MO.beamLengthM * (0.4 + 0.8 * st.k); hwb = len * BEAM_TAN; q = 0;
        pj(st.fcx, st.fcy, st.h); ax = PX; ay = PY;
        for (i = 0; i < 2; i++) {
          ang = (st.rot + (i ? -d : d)) * RAD; dx = Math.sin(ang); dy = Math.cos(ang);
          pj(st.fcx + dx * len, st.fcy + dy * len, 0); bx = PX; by = PY; pj(st.fcx + dx * len + dy * hwb, st.fcy + dy * len - dx * hwb, 0);
          BM[q++] = ax; BM[q++] = ay; BM[q++] = bx; BM[q++] = by; BM[q++] = PX - bx; BM[q++] = PY - by;
        }
        if (DARK && cosP > 0.24) {
          e = st.h + 6; pj(st.x, st.y, e); ax = PX; ay = PY; len = 150 * (0.55 + 0.75 * st.k) * ZX;
          for (i = 0; i < 2; i++) {
            ang = (i ? -1 : 1) * (d * 0.9 + 4) * RAD; cs = Math.cos(ang); sn = Math.sin(ang); hwb = len * 0.048;
            pj(st.x + st.rx * sn * len / ZX, st.y + st.ry * sn * len / ZX, e + cs * len); bx = PX; by = PY;
            pj(st.x + st.rx * (sn * len + cs * hwb) / ZX, st.y + st.ry * (sn * len + cs * hwb) / ZX, e + cs * len - sn * hwb);
            BM[q++] = ax; BM[q++] = ay; BM[q++] = bx; BM[q++] = by; BM[q++] = PX - bx; BM[q++] = PY - by;
          }
        }
        g.fillStyle = FXC.beam[id];
        for (e = 0; e < 3; e++) {
          g.globalAlpha = a * 0.36; g.beginPath();
          for (i = 0; i < q; i += 6) coneTo(g, BM[i], BM[i + 1], BM[i + 2], BM[i + 3], BM[i + 4], BM[i + 5], CONE_F[e]);
          g.fill();
        }
      }

      /* 3 · surf drifting onto the beach along the real shoreline, glints on the shallows */
      var sh = FX.shore, ns = sh.length / 4, sa = DARK ? SURF_D : SURF_L;
      g.strokeStyle = FXC.surf; g.lineWidth = clamp(1.2 * zs, 1.3, 2.8); g.lineJoin = 'round'; g.lineCap = 'round';
      for (k = 0; k < MO.surfLines; k++) {
        p = frac(t / MO.surfPeriodS + k / MO.surfLines); a = sa[k] * Math.pow(Math.sin(Math.PI * p), 0.8); if (a < 0.02) continue;
        d = 3.5 + k * 4 + MO.surfDriftM * (1 - p); g.globalAlpha = a; g.beginPath();
        for (i = 0; i < ns; i++) { q = i * 4; e = d + 1.4 * Math.sin(i * 1.7 + k * 2.3 + t * 0.6); pj(sh[q] + sh[q + 2] * e, sh[q + 1] + sh[q + 3] * e, 0); if (i) g.lineTo(PX, PY); else g.moveTo(PX, PY); }
        g.stroke();
      }
      var gl = FX.glints, gmax = DARK ? 0.55 : 0.85, gw = clamp(5 * zs, 5, 13);
      g.fillStyle = FXC.shimmer;
      for (i = 0; i < gl.length; i += 3) {
        p = frac(t / MO.shimmerPeriodS + gl[i + 2]); a = Math.sin(Math.PI * p); a = a * a * gmax; if (a < 0.05) continue;
        pj(gl[i], gl[i + 1], 0); if (PX < -8 || PX > W + 8 || PY < -4 || PY > H + 4) continue;
        g.globalAlpha = a; g.fillRect(PX - gw / 2, PY - 0.6, gw, 1.2);
      }

      /* 4 · crowd energy rings on the floor in front of every live stage */
      a = DARK ? MO.ringOpacity.dark : MO.ringOpacity.light; g.lineWidth = clamp(1.5 * zs, 1.5, 3);
      for (k = 0; k < STAGE_IDS.length; k++) {
        id = STAGE_IDS[k]; if (!isLive(id)) continue; st = FX.stages[id];
        pj(st.fcx + st.fx * 5, st.fcy + st.fy * 5, 0); x = PX; y = PY; ang = Math.atan2(-(st.fx * ps + st.fy * pc), st.fx * pc - st.fy * ps); g.strokeStyle = FXC.ring[id];
        for (i = 0; i < MO.ringsPerStage; i++) {
          p = frac(t / MO.ringPeriodS + i / MO.ringsPerStage); e = 1 - (1 - p) * (1 - p); r = (MO.ringRadiusM[0] + (MO.ringRadiusM[1] - MO.ringRadiusM[0]) * e) * st.k * S;
          g.globalAlpha = a * (1 - p) * Math.min(1, p * 9); g.beginPath(); g.ellipse(x, y, r, Math.max(0.5, r * sinP), 0, ang - 1.75, ang + 1.75); g.stroke();
        }
      }

      /* 5 · (V8) no string lights: FX.bulbs is empty. The loop stays for the count's sake. */
      var bl = FX.bulbs;
      if (bl.length) { g.fillStyle = FXC.bulb; g.globalAlpha = 0.6; g.beginPath(); for (i = 0; i < bl.length; i += 3) { pj(bl[i], bl[i + 1], 3.2 * ZX); g.rect(PX - 1, PY - 1, 2, 2); } g.fill(); }

      /* 6 · the crowd: small phone lights swaying on the floor in front of each LIVE stage only (never on a road or a walkway); the quiet shuttle */
      r = clamp(1.15 * zs, 1.2, 3); g.fillStyle = FXC.crowd; g.globalAlpha = DARK ? 0.8 : 0.5; g.beginPath(); nCrowd = 0;
      for (i = 0; i < DOTS.length; i++) {
        q = DOTS[i]; if (!isLive(q.id)) continue; st = FX.stages[q.id];
        a = q.a + 1.6 * Math.sin(t * 0.7 + q.ph); d = q.b + 1.1 * Math.sin(t * 0.9 + q.ph * 1.7);
        pj(st.fcx + st.rx * a + st.fx * d, st.fcy + st.ry * a + st.fy * d, 0); nCrowd++;
        if (PX < -4 || PX > W + 4 || PY < -4 || PY > H + 4) continue;
        g.moveTo(PX + r, PY); g.arc(PX, PY, r, 0, TAU);
      }
      g.fill();
      drawShuttle(g, t);

      /* 7 · LED life: the Main Stage wall's bars as a slow wave, tower lamps, the Arena's travelling rim band, the Essence tent breathing */
      for (k = 0; k < STAGE_IDS.length; k++) {
        id = STAGE_IDS[k]; st = FX.stages[id]; lv = isLive(id) ? 1 : MO.idleLedLevel;
        pj(st.x, st.y, st.h * 0.62); r = clamp(st.width * 0.62 * S, 12, 420);
        a = (DARK ? GLOW_A[id] : 0.06) * (0.4 + 0.6 * lv) * (id === 'essence' ? 0.875 + 0.125 * Math.sin(TAU * t / 7) : 0.9 + 0.1 * Math.sin(TAU * t / MO.ledPeriodS + k));
        g.globalAlpha = a; g.drawImage(SPR[id], PX - r, PY - r * 0.78, r * 2, r * 1.56);
        if (-(st.fx * ps + st.fy * pc) > 0.12) ledWall(g, st, id, lv, t);
        for (i = 0; i < st.lamps.length; i++) {
          q = st.lamps[i]; pj(q[0], q[1], q[2]); r = clamp(11 * S, 5, 46);
          g.globalAlpha = lv * (0.5 + 0.5 * (0.5 + 0.5 * Math.sin(TAU * t / MO.ledPeriodS + i * Math.PI))) * (DARK ? 0.95 : 0.5); g.drawImage(SPR.hot, PX - r, PY - r, r * 2, r * 2);
        }
        if (st.rimPts) {
          /* the mouth of the Arena's shell: a steady line in the stage colour and a hot band that travels along it and back every 12 s */
          var rp = st.rimPts, rn2 = rp.length / 3;
          g.lineWidth = clamp(1.3 * zs, 1.4, 4); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = FXC.led[id]; g.globalAlpha = (DARK ? 0.8 : 0.55) * (0.5 + 0.5 * lv); g.beginPath();
          for (i = 0; i < rn2; i++) { pj(rp[i * 3], rp[i * 3 + 1], rp[i * 3 + 2]); if (i) g.lineTo(PX, PY); else g.moveTo(PX, PY); }
          g.stroke();
          p = frac((t - MO.stillT) / 12 + 0.25); p = p < 0.5 ? p * 2 : 2 - p * 2; e = p * (rn2 - 3);
          g.strokeStyle = FXC.hot[id]; g.globalAlpha = 0.9 * lv; g.lineWidth = clamp(2.1 * zs, 2.2, 6); g.beginPath();
          for (i = 0; i <= 4; i++) { d = e + i * 0.5; q = Math.min(rn2 - 2, Math.floor(d)); d -= q; q *= 3; pj(rp[q] + (rp[q + 3] - rp[q]) * d, rp[q + 1] + (rp[q + 4] - rp[q + 1]) * d, rp[q + 2] + (rp[q + 5] - rp[q + 2]) * d); if (i) g.lineTo(PX, PY); else g.moveTo(PX, PY); }
          g.stroke();
        }
      }

      /* 8 · the Ferris wheel: rim, spokes and lit cabins turning once every 28 s around a warm hub */
      var wh = FX.wheel;
      if (wh) {
        var th = wheelAng(t), R = wh.R, hz = wh.hz, wl = clamp(1.3 * zs, 1.5, 5.5), cr = clamp(1.5 * zs, 1.7, 6.5);
        pj(wh.x, wh.y, hz); x = PX; y = PY;
        if (x > -200 && x < W + 200 && y > -200 && y < H + 200) {
          if (DARK) { r = clamp(34 * S, 16, 320); g.globalAlpha = 0.26; g.drawImage(SPR.wheel, x - r, y - r, r * 2, r * 2); }
          g.globalAlpha = 1; g.lineJoin = 'round'; g.lineCap = 'round';
          g.beginPath();
          for (i = 0; i <= 30; i++) { a = th + i / 30 * TAU; cs = Math.cos(a) * R * 0.58; sn = Math.sin(a) * R * 0.58; pj(wh.x + wh.rx * cs, wh.y + wh.ry * cs, hz + sn * ZX); if (i) g.lineTo(PX, PY); else g.moveTo(PX, PY); }
          for (i = 0; i < MO.wheelSpokes; i++) { a = th + i / MO.wheelSpokes * TAU; cs = Math.cos(a) * R; sn = Math.sin(a) * R; pj(wh.x + wh.rx * cs, wh.y + wh.ry * cs, hz + sn * ZX); g.moveTo(x, y); g.lineTo(PX, PY); }
          g.strokeStyle = FXC.wheelSpoke; g.lineWidth = Math.max(0.9, wl * 0.5); g.stroke();
          g.beginPath();
          for (i = 0; i <= 36; i++) { a = th + i / 36 * TAU; cs = Math.cos(a) * R; sn = Math.sin(a) * R; pj(wh.x + wh.rx * cs, wh.y + wh.ry * cs, hz + sn * ZX); if (i) g.lineTo(PX, PY); else g.moveTo(PX, PY); }
          g.strokeStyle = FXC.wheelRim; g.lineWidth = wl; g.stroke();
          /* cabins: alternate colours; at night each carries a soft halo (the halo pass first, then the lights) */
          for (k = DARK ? 0 : 2; k < 4; k++) {
            e = k < 2 ? cr * 1.9 : cr; g.beginPath();
            for (i = k % 2; i < MO.wheelCabins; i += 2) { a = th + i / MO.wheelCabins * TAU; cs = Math.cos(a) * R; sn = Math.sin(a) * R; pj(wh.x + wh.rx * cs, wh.y + wh.ry * cs, hz + sn * ZX - 2.4 * ZX); g.moveTo(PX + e, PY); g.arc(PX, PY, e, 0, TAU); }
            g.fillStyle = k % 2 ? FXC.cabinAlt : FXC.cabin; g.globalAlpha = k < 2 ? 0.28 : 1; g.fill();
          }
          g.globalAlpha = 1;
          g.beginPath(); g.arc(x, y, wl * 1.25, 0, TAU); g.fillStyle = FXC.wheelRim; g.fill();
        }
      }

      /* 9 · the walking route (V8): a soft glow, a thin casing and a crisp dashed line in the festival accent whose dashes travel toward the destination
         (a pure function of t; reduced motion freezes t, so they stand still), and a small ring on the ground at the destination. Then the selection ring. */
      if (RT) {
        k = RT.length / 2; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
        for (i = 0; i < k; i++) { pj(RT[i * 2], RT[i * 2 + 1], 0); if (i) g.lineTo(PX, PY); else g.moveTo(PX, PY); }
        x = PX; y = PY;
        g.strokeStyle = FXC.route; g.globalAlpha = DARK ? 0.24 : 0.2; g.lineWidth = ROUTE.glowPx; g.stroke();
        g.globalAlpha = 1; g.strokeStyle = T.casing; g.lineWidth = ROUTE.casingPx; g.stroke();
        g.lineCap = 'butt'; g.setLineDash(ROUTE.dash); g.lineDashOffset = -frac(t / ROUTE.periodS) * (ROUTE.dash[0] + ROUTE.dash[1]);
        g.strokeStyle = FXC.route; g.lineWidth = ROUTE.linePx; g.stroke(); g.setLineDash(ROUTE.none); g.lineDashOffset = 0;
        ellipse(g, x, y, ROUTE.ringPx); g.fillStyle = FXC.routeSoft; g.fill(); g.strokeStyle = T.casing; g.lineWidth = 4.6; g.stroke(); g.strokeStyle = FXC.route; g.lineWidth = 2.4; g.stroke();
        g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fillStyle = FXC.route; g.fill();
      }
      if (selected && markerOf[selected] && markerOf[selected]._h < 3) {
        q = markerOf[selected]; pj(q.x, q.y, 0); r = clamp((q._r || 8) * S * 0.62 + 7, 13, 44);
        g.globalAlpha = 1; ellipse(g, PX, PY, r); g.fillStyle = rgba(ACC, 0.09); g.fill(); g.strokeStyle = ACC; g.lineWidth = 2; g.stroke();
      }

      /* 10 · the beacon, on the ground plane above everything: the heading cone and two staggered radar rings */
      pj(data.you.x, data.you.y, 0); x = PX; y = PY;
      if (x > -60 && x < W + 60 && y > -60 && y < H + 60) {
        g.setTransform(DPR, 0, 0, DPR * sinP, DPR * x, DPR * y);
        if (typeof data.you.heading === 'number') {
          dx = Math.sin(data.you.heading * RAD); dy = Math.cos(data.you.heading * RAD); ang = Math.atan2(-(dx * ps + dy * pc), dx * pc - dy * ps); e = BEACON.coneSpreadDeg / 2 * RAD;
          g.globalAlpha = 1; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, BEACON.coneLenPx, ang - e, ang + e); g.closePath(); g.fillStyle = coneGrad; g.fill();
        }
        g.strokeStyle = BC.ring;
        for (k = 0; k < 2; k++) { p = ringP(t, k); g.globalAlpha = ringA(p); g.lineWidth = BEACON.ringStrokeFromPx + (BEACON.ringStrokeToPx - BEACON.ringStrokeFromPx) * p; g.beginPath(); g.arc(0, 0, ringR(p), 0, TAU); g.stroke(); }
        g.setTransform(DPR, 0, 0, DPR, 0, 0);
      }
      g.globalAlpha = 1;
      var dt = nowMs() - t0; PF.fxLast = dt; PF.over = dt; PF.overSum += dt; PF.overN++;
    }

    /* ---------- pins ---------- */
    var pins = [], markerOf = {}, youEl = null, youT = '', youHid = null, measured = false;
    function nameOf(m) { return LOGIC && LOGIC.markerName ? LOGIC.markerName(m, festival) : (festival === 'nb' && m.nb && m.nb.name ? m.nb.name : m.name); }
    function structOf(m) { var id = scene.link[m.id]; return id ? { id: id } : null; }
    function buildPins() {
      data.markers.forEach(function (m) {
        markerOf[m.id] = m;
        var st = structOf(m); m._h = st && scene.tops[st.id] != null ? scene.tops[st.id] : 0; m._r = st && scene.radii[st.id] != null ? scene.radii[st.id] : 7; m._w = st && scene.widths[st.id] ? scene.widths[st.id] : 0;
        var el = document.createElement('button'); el.type = 'button'; el.className = 'map-pin';
        el.setAttribute('data-id', m.id); el.setAttribute('data-cat', m.cat); el.setAttribute('data-kind', m.kind);
        var dot = document.createElement('span'); dot.className = 'map-pin__dot';
        if (ICONS && ICONS.svg) dot.innerHTML = ICONS.svg(data.kindIcons[m.kind] || 'pin');
        var lab = document.createElement('span'); lab.className = 'map-pin__label';
        if (m.needs) el.setAttribute('data-locked', '1');
        el.appendChild(dot); el.appendChild(lab); pinsEl.appendChild(el);
        pins.push({ m: m, el: el, lab: lab, dot: dot, t: '', z: -1, hid: null, labd: null, sel: null, sx: 0, sy: 0, gy: 0, name: '', show: false, want: false, lb: [-40, 4, 80, 18], db: [-14, -32, 28, 28], lx: -40, ly: 4, lt: '' });
      });
      /* the beacon: halo, pink core with its white collar, the label chip; above every pin */
      youEl = document.createElement('span'); youEl.className = 'map-you'; youEl.style.zIndex = '9000';
      ['map-you__halo', 'map-you__dot', 'map-you__label'].forEach(function (c) { var s = document.createElement('span'); s.className = c; if (c === 'map-you__label') s.textContent = (data.you && data.you.label) || 'You'; youEl.appendChild(s); });
      pinsEl.appendChild(youEl);
      nameQueue();
    }
    function nameQueue() {
      pins.forEach(function (p) {
        var m = p.m, n = nameOf(m);
        if (n !== p.name) { p.name = n; var sn = n.split(' · ')[0]; p.lab.textContent = sn; p.el.setAttribute('aria-label', n); var w = Math.min(150, sn.length * 6.4 + 16); p.lb = [-w / 2, 4, w, 18]; measured = false; }
        var q = (reports && reports[m.id]) || m.queue || null;
        if (q) { if (p.el.getAttribute('data-queue') !== q) p.el.setAttribute('data-queue', q); } else if (p.el.hasAttribute('data-queue')) p.el.removeAttribute('data-queue');
        var go = going && m.stageId != null && going.indexOf(m.stageId) >= 0;
        if (go) { if (p.el.getAttribute('data-going') !== '1') p.el.setAttribute('data-going', '1'); } else if (p.el.hasAttribute('data-going')) p.el.removeAttribute('data-going');
        var lv = m.cat === 'stage' && m.stageId != null && live.indexOf(m.stageId) >= 0;
        if (lv !== p.live) { p.live = lv; p.el.classList.toggle('is-live', lv); }
      });
      pinsDirty = true;
    }
    function scaleK() { var r = hostEl.getBoundingClientRect(); return (r.width / (hostEl.offsetWidth || r.width || 1)) || 1; }
    /* read the real boxes of the dot and the label (whatever stylesheet is in charge), in unscaled host pixels relative to the pin origin */
    function measurePins() {
      if (!W || !pinsEl.isConnected) return;
      var k = scaleK(), i, p, any = false;
      for (i = 0; i < pins.length; i++) { p = pins[i]; p.el.classList.remove('is-hidden'); p.el.classList.add('is-labelled'); p.el.classList.remove('is-selected'); if (p.lt) { p.lt = ''; p.lab.style.transform = ''; } }
      for (i = 0; i < pins.length; i++) {
        p = pins[i]; var r0 = p.el.getBoundingClientRect(), rl = p.lab.getBoundingClientRect(), rd = p.dot.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top;
        if (r0.width > 2 || r0.height > 2) { cx = r0.left; cy = r0.top; }
        if (rl.width > 6 && rl.height > 4) { p.lb = [(rl.left - r0.left) / k, (rl.top - r0.top) / k, rl.width / k, rl.height / k]; any = true; }
        if (rd.width > 6 && rd.height > 6) p.db = [(rd.left - r0.left) / k, (rd.top - r0.top) / k, rd.width / k, rd.height / k];
      }
      for (i = 0; i < pins.length; i++) { p = pins[i]; p.hid = null; p.labd = null; p.sel = null; p.el.classList.remove('is-labelled'); }
      measured = any;
    }
    function catRank(m) { return m.cat === 'stage' ? 0 : m.cat === 'exit' ? 1 : 2; }
    function updatePins() {
      pinsDirty = false; if (!W) return;
      if (!measured) measurePins();
      setupProj(cam);
      var z = zoomRel(), i, k, p, m, q, shown = [], cand = [];
      for (i = 0; i < pins.length; i++) {
        p = pins[i]; m = p.m; pj(m.x, m.y, 0); p.gy = PY; pj(m.x, m.y, m._h * ZX); p.sx = PX; p.sy = PY;
        var isSel = selected === m.id, inF = filters.indexOf(m.cat) >= 0, prio = m.prio || 2, main = m.cat === 'stage' || m.cat === 'exit';
        var on = PX >= 0 && PX <= W && PY >= 0 && PY <= H;
        p.show = on && (isSel || inF);
        p.want = p.show && (isSel || main || (m.cat !== 'wc' && prio === 1) || (prio === 2 && z >= 1.8) || z >= 2.4);
        p.rank = (isSel ? -1 : catRank(m)) * 100000 + prio * 10000 - p.gy;
        if (p.show) shown.push(p);
      }
      /* two dots on top of each other: the less important one waits for a closer zoom */
      shown.sort(function (a, b) { return a.rank - b.rank; });
      var kept = [];
      for (i = 0; i < shown.length; i++) {
        p = shown[i]; var hit = false;
        if (selected !== p.m.id) for (k = 0; k < kept.length; k++) { q = kept[k]; var dx = p.sx - q.sx, dy = p.sy - q.sy, lim = Math.min(p.db[2], q.db[2]) * 0.62; if (dx * dx + dy * dy < lim * lim) { hit = true; break; } }
        if (hit) { p.show = false; p.want = false; } else { kept.push(p); if (p.want) cand.push(p); }
      }
      /* labels, most important first (stages, exits, the rest). A label is MOVED before it is hidden: beside its dot, on the other side, above it, under it.
         A stage label is never dropped; an exit label only when every place would cross another label or leave the host. */
      pj(data.you.x, data.you.y, 0); var yx = PX, yy = PY;
      var youOn = zoomRel() >= BEACON.labelZoom - 1e-6 || nowMs() < youUntil;
      var boxes = [[W - 46, 6, W - 6, 46]], land = [];
      if (youOn) boxes.push([yx - 22, yy + 12, yx + 22, yy + 32]);
      for (k = 0; k < pins.length; k++) { q = pins[k]; if (q.m._h >= 18 && q.m.kind !== 'rides') { var hwq = (q.m._w || q.m._r * 2) * S * 0.42; land.push([q.sx - hwq, q.sy + 2, q.sx + hwq, q.gy]); } }
      for (i = 0; i < cand.length; i++) {
        p = cand[i];
        var lwd = p.lb[2], lht = p.lb[3], ddx = p.db[0], ddy = p.db[1], ddw = p.db[2], ddh = p.db[3], isS = selected === p.m.id, cat = p.m.cat;
        var R_ = [ddx + ddw + 4, ddy + (ddh - lht) / 2], L_ = [ddx - 4 - lwd, ddy + (ddh - lht) / 2], A_ = [-lwd / 2, ddy - 3 - lht], B_ = [p.lb[0], p.lb[1]];
        var AL_ = [ddx + ddw - lwd, A_[1]], AR_ = [ddx, A_[1]], BL_ = [ddx + ddw - lwd, B_[1]], BR_ = [ddx, B_[1]];
        var opts = (cat === 'stage' || cat === 'exit' || p.m._h > 6) ? [R_, L_, A_, AL_, AR_, B_, BL_, BR_] : [B_, R_, L_, A_, BL_, BR_, AL_, AR_], best = 0, bestSc = 1e9, o2, sc;
        for (o2 = 0; o2 < opts.length; o2++) {
          var x0 = p.sx + opts[o2][0], y0 = p.sy + opts[o2][1], x1 = x0 + lwd, y1 = y0 + lht; sc = o2 * 0.01;
          if (x0 < 3 || x1 > W - 3 || y0 < 3 || y1 > H - 3) sc += 1000;
          for (k = 0; k < boxes.length; k++) { q = boxes[k]; if (x0 < q[2] + 3 && x1 > q[0] - 3 && y0 < q[3] + 2 && y1 > q[1] - 2) sc += 100; }
          for (k = 0; k < kept.length; k++) { q = kept[k]; if (q === p) continue; var qx0 = q.sx + q.db[0] + 2, qy0 = q.sy + q.db[1] + 2, qx1 = qx0 + q.db[2] - 4, qy1 = qy0 + q.db[3] - 4; if (x0 < qx1 && x1 > qx0 && y0 < qy1 && y1 > qy0) sc += 10; }
          if (x0 < yx + 12 && x1 > yx - 12 && y0 < yy + 12 && y1 > yy - 12) sc += 5;
          for (k = 0; k < land.length; k++) { q = land[k]; if (x0 < q[2] && x1 > q[0] && y0 < q[3] && y1 > q[1]) { sc += 2; break; } }
          if (sc < bestSc) { bestSc = sc; best = o2; }
        }
        var ok = isS || cat === 'stage' || (cat === 'exit' ? bestSc < 100 : bestSc < 2);
        p.want = ok;
        if (ok) { p.lx = opts[best][0]; p.ly = opts[best][1]; boxes.push([p.sx + p.lx, p.sy + p.ly, p.sx + p.lx + lwd, p.sy + p.ly + lht]); }
      }
      for (i = 0; i < pins.length; i++) {
        p = pins[i];
        var hid = !p.show, labd = p.show && p.want, sel = selected === p.m.id;
        if (hid !== p.hid) { p.hid = hid; p.el.classList.toggle('is-hidden', hid); }
        if (labd !== p.labd) { p.labd = labd; p.el.classList.toggle('is-labelled', labd); }
        var lt = labd && (Math.abs(p.lx - p.lb[0]) > 0.3 || Math.abs(p.ly - p.lb[1]) > 0.3) ? 'translateX(-50%) translate(' + (Math.round((p.lx - p.lb[0]) * 10) / 10) + 'px,' + (Math.round((p.ly - p.lb[1]) * 10) / 10) + 'px)' : '';
        if (lt !== p.lt) { p.lt = lt; p.lab.style.transform = lt; }
        if (sel !== p.sel) { p.sel = sel; p.el.classList.toggle('is-selected', sel); }
        var t = 'translate3d(' + (Math.round(p.sx * 10) / 10) + 'px,' + (Math.round(p.sy * 10) / 10) + 'px,0)';
        if (t !== p.t) { p.t = t; p.el.style.transform = t; }
        var zi = sel ? 5000 : Math.max(1, Math.round(p.gy) + (labd ? 2400 : 1000));
        if (zi !== p.z) { p.z = zi; p.el.style.zIndex = String(zi); }
      }
      pj(data.you.x, data.you.y, 0);
      var yh = !(PX >= 0 && PX <= W && PY >= 0 && PY <= H), yt = 'translate3d(' + (Math.round(PX * 10) / 10) + 'px,' + (Math.round(PY * 10) / 10) + 'px,0)';
      if (yh !== youHid) { youHid = yh; youEl.classList.toggle('is-hidden', yh); }
      if (yt !== youT) { youT = yt; youEl.style.transform = yt; }
      if (youOn !== youLab) { youLab = youOn; youEl.classList.toggle('is-labelled', youOn); }
    }
    /* the You chip shows for about 4 s after Find me or a tap on the beacon (and always from 1.8 x the opening zoom) */
    function showYouLabel() {
      youUntil = nowMs() + BEACON.labelMs; if (youTimer) clearTimeout(youTimer);
      youTimer = setTimeout(function () { youTimer = 0; if (destroyed) return; pinsDirty = true; kick(); }, BEACON.labelMs + 40);
      pinsDirty = true; kick();
    }

    /* ---------- the opening view: the festival floor (the perimeter polygon) fills the host: the larger of its projected width / height
       shares is FILL (0.94), centred; then every default pin's dot is checked to be inside (pan first, shrink only if both sides spill, never under 0.90) ---------- */
    function floorBox(c) {
      var per = data.outlines.perimeter, i, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; setupProj(c);
      for (i = 0; i < per.length; i++) { pj(per[i][0], per[i][1], 0); if (PX < x0) x0 = PX; if (PX > x1) x1 = PX; if (PY < y0) y0 = PY; if (PY > y1) y1 = PY; }
      return [x0, y0, x1, y1];
    }
    function fitHome() {
      var w = W || 393, h = H || 540, it, i, p, m;
      var c = { bearing: OPEN_BEARING, pitch: CAMD.pitch, zoom: CAMD.zoom || 1, cx: (FOCUS.minX + FOCUS.maxX) / 2, cy: (FOCUS.minY + FOCUS.maxY) / 2 };
      s0 = 0.4 / c.zoom;
      var b = floorBox(c), fill = FILL;
      s0 *= Math.min(fill * w / (b[2] - b[0]), fill * h / (b[3] - b[1]));
      b = floorBox(c); unpj((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); c.cx = UX; c.cy = UY;
      for (it = 0; it < 6; it++) {
        setupProj(c);
        var ol = 0, or = 0, ot = 0, ob = 0;
        for (i = 0; i < pins.length; i++) {
          p = pins[i]; m = p.m; if (DEFAULT_F.indexOf(m.cat) < 0) continue;
          pj(m.x, m.y, m._h * ZX);
          ol = Math.max(ol, 5 - (PX + p.db[0])); or = Math.max(or, PX + p.db[0] + p.db[2] + 5 - w); ot = Math.max(ot, 5 - (PY + p.db[1])); ob = Math.max(ob, PY + 8 - h);
        }
        if (ol <= 0 && or <= 0 && ot <= 0 && ob <= 0) break;
        if (((ol > 0 && or > 0) || (ot > 0 && ob > 0)) && fill > 0.9) { var nf = Math.max(0.9, fill - 0.01); s0 *= nf / fill; fill = nf; continue; }
        unpj(w / 2 - (ol - or), h / 2 - (ot - ob)); c.cx = UX; c.cy = UY;
      }
      home = c;
    }

    /* ---------- camera moves ---------- */
    function flyTo(to, dur, loose) {
      var b = copyCam(goal), k; for (k in to) if (to.hasOwnProperty(k)) b[k] = to[k];
      clampCam(b, loose); goal = b; inertia = null;
      if (!running || motion === 'reduced' || !dur) { cam = copyCam(b); anim = null; camDirty = true; kick(); return; }
      anim = { t0: nowMs(), dur: dur, a: copyCam(cam), b: b };
    }
    function stepCamera(now, dt) {
      if (anim) {
        var p = clamp((now - anim.t0) / anim.dur, 0, 1), e = easeIO(p), a = anim.a, b = anim.b;
        cam.bearing = a.bearing + (b.bearing - a.bearing) * e; cam.pitch = a.pitch + (b.pitch - a.pitch) * e; cam.zoom = a.zoom * Math.pow(b.zoom / a.zoom, e);
        cam.cx = a.cx + (b.cx - a.cx) * e; cam.cy = a.cy + (b.cy - a.cy) * e; camDirty = true;
        if (p >= 1) { anim = null; cam = copyCam(b); }
      } else if (inertia) {
        cam.cx += inertia.vx * dt; cam.cy += inertia.vy * dt; var f = Math.exp(-dt / 220); inertia.vx *= f; inertia.vy *= f; clampCam(cam); goal = copyCam(cam); camDirty = true;
        if (Math.abs(inertia.vx) + Math.abs(inertia.vy) < 0.004) inertia = null;
      }
    }
    function tiltName(p) { return p > (CAMD.pitch + CAMD.topPitch) / 2 ? 'top' : '3d'; }
    function tick(now) {
      if (!running || hidden) { rafId = 0; return; }
      rafId = requestAnimationFrame(tick);
      if (!W) return;
      var dt = Math.min(64, now - lastT); lastT = now;
      stepCamera(now, dt);
      var need = camDirty || staticDirty, fast = false;
      if (need) { camDirty = false; staticDirty = false; renderStatic(); fast = needQ; updatePins(); } else if (pinsDirty) updatePins();
      /* at rest a frame is only the dynamic layer over the cached scene; reduced motion redraws only when something changed */
      if (need || overDirty || motion === 'full') {
        overDirty = false; drawFx();
        if (!need) { PF.fxSum += PF.fxLast; PF.fxN++; } else if (fast) { PF.moveSum += PF.last + PF.fxLast; PF.moveN++; }
        PF.fpsN++;
      }
      if (now - PF.fpsT >= 1000) { PF.fps = Math.round(PF.fpsN * 1000 / (now - PF.fpsT)); PF.fpsN = 0; PF.fpsT = now; }
    }
    function flush() {
      flushPending = false; if (destroyed || !W) return;
      if (camDirty || staticDirty) { camDirty = false; staticDirty = false; renderStatic(); pinsDirty = true; }
      if (pinsDirty) updatePins();
      overDirty = false; drawFx();
    }
    function kick() { if ((running && !hidden) || flushPending || destroyed) return; flushPending = true; setTimeout(flush, 0); }
    function onVisibility() { hidden = !!document.hidden; syncClock(); if (!hidden && running && !rafId) { lastT = nowMs(); rafId = requestAnimationFrame(tick); } }
    document.addEventListener('visibilitychange', onVisibility);
    function dirty(stat) { if (stat) staticDirty = true; overDirty = true; pinsDirty = true; kick(); }

    /* ---------- route along the walkway polylines ---------- */
    var graph = (function () {
      var nodes = [], segs = [], W0 = data.outlines.walkways || [], q = { x: 0, y: 0, t: 0 };
      function node(p) { for (var i = 0; i < nodes.length; i++) if (Math.abs(nodes[i].x - p[0]) + Math.abs(nodes[i].y - p[1]) < 7) return i; nodes.push({ x: p[0], y: p[1], e: [] }); return nodes.length - 1; }
      function link(a, b) { if (a === b) return; var l = Math.sqrt(Math.pow(nodes[a].x - nodes[b].x, 2) + Math.pow(nodes[a].y - nodes[b].y, 2)); nodes[a].e.push([b, l]); nodes[b].e.push([a, l]); segs.push([a, b, l]); }
      W0.forEach(function (w, wi) {
        for (var i = 0; i < w.length - 1; i++) {
          /* V8: where another walkway's vertex lies on the middle of this segment (a T-junction) the segment is split there, so a route can turn onto it */
          var a = w[i], b = w[i + 1], l = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), cuts = [];
          W0.forEach(function (w2, wj) { if (wj === wi) return; w2.forEach(function (p) { var d = distSeg(p[0], p[1], a[0], a[1], b[0], b[1], q); if (d < 6 && q.t * l > 7 && (1 - q.t) * l > 7) cuts.push([q.t, p]); }); });
          cuts.sort(function (u, v) { return u[0] - v[0]; });
          var last = node(a); cuts.forEach(function (c) { var k = node(c[1]); link(last, k); last = k; }); link(last, node(b));
        }
      });
      /* V8: a walkway that stops a few metres short of the next one (the Seafront Entrance path ends 22 m from the east walk) is bridged: a dead end
         joins the nearest node within 30 m that is not its own neighbour, so no destination is cut off from the network */
      nodes.forEach(function (nd, i) {
        if (nd.e.length !== 1) return; var best = -1, bd = 30, k, d;
        for (k = 0; k < nodes.length; k++) { if (k === i || k === nd.e[0][0]) continue; d = Math.sqrt(Math.pow(nodes[k].x - nd.x, 2) + Math.pow(nodes[k].y - nd.y, 2)); if (d < bd) { bd = d; best = k; } }
        if (best >= 0) link(i, best);
      });
      return { nodes: nodes, segs: segs };
    })();
    /* V8: the walking route. It leaves the beacon, joins the walkway network, follows it and leaves it for the marker. The points where it joins and
       leaves are chosen by the search itself (every walkway segment within reach is a candidate; a metre off the walkways costs 1.35 m), so the line
       never doubles back along a path. Corners are rounded once the path is fixed. Returns [[x, y], ...] in ground metres. */
    function routePath(x0, y0, x1, y1) {
      var N = graph.nodes.length, OFF = 1.35, straight = Math.sqrt(Math.pow(x0 - x1, 2) + Math.pow(y0 - y1, 2)), q = { x: 0, y: 0, t: 0 }, i, path = null;
      function cands(x, y) {
        var out = [], dmin = 1e9;
        graph.segs.forEach(function (sg) { var a = graph.nodes[sg[0]], b = graph.nodes[sg[1]], d = distSeg(x, y, a.x, a.y, b.x, b.y, q); out.push({ d: d, a: sg[0], b: sg[1], l: sg[2], t: q.t, x: q.x, y: q.y }); if (d < dmin) dmin = d; });
        return out.filter(function (c) { return c.d <= dmin + 40; });
      }
      var A = cands(x0, y0), Z = cands(x1, y1);
      if (A.length && Z.length && straight > 24) {
        var dist = [], prev = [], via = [], done = [], best = 1e9, bz = null, bn = -1, same = null;
        for (i = 0; i < N; i++) { dist.push(1e9); prev.push(-1); via.push(-1); done.push(false); }
        A.forEach(function (c, ci) { var da = c.d * OFF + c.t * c.l, db = c.d * OFF + (1 - c.t) * c.l; if (da < dist[c.a]) { dist[c.a] = da; via[c.a] = ci; } if (db < dist[c.b]) { dist[c.b] = db; via[c.b] = ci; } });
        for (;;) {
          var u = -1, bd = 1e9; for (i = 0; i < N; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
          if (u < 0) break; done[u] = true;
          graph.nodes[u].e.forEach(function (e) { if (dist[u] + e[1] < dist[e[0]]) { dist[e[0]] = dist[u] + e[1]; prev[e[0]] = u; } });
        }
        Z.forEach(function (c) {
          var ca = dist[c.a] + c.t * c.l + c.d * OFF, cb = dist[c.b] + (1 - c.t) * c.l + c.d * OFF;
          if (ca < best) { best = ca; bz = c; bn = c.a; same = null; } if (cb < best) { best = cb; bz = c; bn = c.b; same = null; }
          A.forEach(function (c2) { if ((c2.a === c.a && c2.b === c.b) || (c2.a === c.b && c2.b === c.a)) { var cs = (c2.d + c.d) * OFF + Math.sqrt(Math.pow(c2.x - c.x, 2) + Math.pow(c2.y - c.y, 2)); if (cs < best) { best = cs; bz = c; bn = -1; same = c2; } } });
        });
        if (bz && best < straight * 3 + 120) {
          if (same) path = [[x0, y0], [same.x, same.y], [bz.x, bz.y], [x1, y1]];
          else { var mid = [], c3 = bn, first = bn; while (c3 >= 0) { mid.unshift([graph.nodes[c3].x, graph.nodes[c3].y]); first = c3; c3 = prev[c3]; } var en = A[via[first]]; path = [[x0, y0], [en.x, en.y]].concat(mid).concat([[bz.x, bz.y], [x1, y1]]); }
        }
      }
      if (!path) path = [[x0, y0], [x1, y1]];
      /* tidy: drop points that sit on top of each other and any spur that turns back on itself, then round the corners */
      var out = [path[0]], k, a, b, c, ux, uy, vx, vy, lu, lv2;
      for (k = 1; k < path.length; k++) { a = out[out.length - 1]; if (k === path.length - 1 || Math.abs(path[k][0] - a[0]) + Math.abs(path[k][1] - a[1]) > 3) out.push(path[k]); }
      for (k = 1; k < out.length - 1; k++) {
        a = out[k - 1]; b = out[k]; c = out[k + 1]; ux = b[0] - a[0]; uy = b[1] - a[1]; vx = c[0] - b[0]; vy = c[1] - b[1]; lu = Math.sqrt(ux * ux + uy * uy) || 1; lv2 = Math.sqrt(vx * vx + vy * vy) || 1;
        if ((ux * vx + uy * vy) / (lu * lv2) < -0.82) { out.splice(k, 1); k = Math.max(0, k - 2); }
      }
      return out.length > 2 ? chaikin(out, 2) : out;
    }
    function setRouteTo(id) {
      var m = id ? markerOf[id] : null, p, i, L = 0;
      if (!m) { if (routeId !== null || RT) { routeId = null; RT = null; routeM = 0; dirty(false); } return null; }
      if (routeId === id && RT) return { id: id, meters: routeM, points: RT.length / 2 };
      p = routePath(data.you.x, data.you.y, m.x, m.y);
      RT = new Float32Array(p.length * 2);
      for (i = 0; i < p.length; i++) { RT[i * 2] = p[i][0]; RT[i * 2 + 1] = p[i][1]; if (i) L += Math.sqrt(Math.pow(p[i][0] - p[i - 1][0], 2) + Math.pow(p[i][1] - p[i - 1][1], 2)); }
      routeId = id; routeM = Math.round(L); dirty(false);
      return { id: id, meters: routeM, points: p.length };
    }
    /* V8 crowd: a few phone lights on the floor in front of each stage (drawn only while that stage is live), in a fan that widens away from the stage */
    (function () {
      var r = rng(4242), N = { main: 14, arena: 9, essence: 6 };
      STAGE_IDS.forEach(function (id) { var st = FX.stages[id], k, b, hw; for (k = 0; k < N[id]; k++) { b = 7 + r() * 30 * st.k; hw = st.width * 0.32 + b * 0.25; DOTS.push({ id: id, a: (r() * 2 - 1) * hw, b: b, ph: r() * TAU }); } });
    })();

    /* ---------- input (the scale trap: every pointer position is divided by k = rect.width / offsetWidth) ---------- */
    var pts = {}, nPts = 0, drag = null, pinch = null, lastPointerUp = -1e9, kScale = 1, rectL = 0, rectT = 0;
    function readRect() { var r = hostEl.getBoundingClientRect(); kScale = (r.width / (hostEl.offsetWidth || r.width || 1)) || 1; rectL = r.left; rectT = r.top; }
    function sxOf(e) { return (e.clientX - rectL) / kScale; }
    function syOf(e) { return (e.clientY - rectT) / kScale; }
    function pinIdOf(t) { while (t && t !== hostEl) { if (t.classList && t.classList.contains('map-pin')) return t.getAttribute('data-id'); t = t.parentNode; } return null; }
    function startPinch() {
      var ids = Object.keys(pts), a = pts[ids[0]], b = pts[ids[1]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      setupProj(cam); unpj(mx, my);
      pinch = { d: Math.max(10, Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2))), a: Math.atan2(b.y - a.y, b.x - a.x), zoom: cam.zoom, bearing: cam.bearing, wx: UX, wy: UY, twist: false };
    }
    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      readRect(); var x = sxOf(e), y = syOf(e);
      if (!pts[e.pointerId]) nPts++; pts[e.pointerId] = { x: x, y: y };
      try { hostEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      inertia = null;
      if (nPts === 1) { setupProj(cam); unpj(x, y); drag = { id: e.pointerId, x0: x, y0: y, moved: false, wx: UX, wy: UY, pin: pinIdOf(e.target), hist: [] }; }
      else if (nPts === 2) { if (drag) drag.moved = true; anim = null; goal = copyCam(cam); startPinch(); }
    }
    function onMove(e) {
      var p = pts[e.pointerId]; if (!p) return;
      var x = sxOf(e), y = syOf(e); p.x = x; p.y = y;
      if (pinch && nPts >= 2) {
        var ids = Object.keys(pts), a = pts[ids[0]], b = pts[ids[1]], d = Math.max(10, Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2))), ang = Math.atan2(b.y - a.y, b.x - a.x);
        var da = ang - pinch.a; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        if (!pinch.twist && Math.abs(da) > 0.2) { pinch.twist = true; pinch.a = ang; pinch.bearing = cam.bearing; da = 0; }
        cam.zoom = clamp(pinch.zoom * d / pinch.d, CAMD.minZoom, ZMAX); if (pinch.twist) cam.bearing = pinch.bearing + da / RAD;
        placeAt(cam, pinch.wx, pinch.wy, (a.x + b.x) / 2, (a.y + b.y) / 2); clampCam(cam); goal = copyCam(cam); camDirty = true; kick(); e.preventDefault(); return;
      }
      if (!drag || drag.id !== e.pointerId) return;
      if (!drag.moved) {
        if (Math.sqrt(Math.pow(x - drag.x0, 2) + Math.pow(y - drag.y0, 2)) < 8) return;
        drag.moved = true;
        /* the ground point taken at press stays under the finger; only a move that interrupts a flight re-anchors */
        if (anim) { anim = null; setupProj(cam); unpj(x, y); drag.wx = UX; drag.wy = UY; }
      }
      placeAt(cam, drag.wx, drag.wy, x, y); clampCam(cam); goal = copyCam(cam); camDirty = true;
      var n = nowMs(); drag.hist.push([n, cam.cx, cam.cy]); if (drag.hist.length > 6) drag.hist.shift();
      kick(); e.preventDefault();
    }
    function onUp(e) {
      var p = pts[e.pointerId]; if (!p) return;
      delete pts[e.pointerId]; nPts--; try { hostEl.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (pinch) { pinch = null; if (nPts === 1) { var id = Object.keys(pts)[0], q = pts[id]; setupProj(cam); unpj(q.x, q.y); drag = { id: Number(id), x0: q.x, y0: q.y, moved: true, wx: UX, wy: UY, pin: null, hist: [] }; } return; }
      if (!drag || drag.id !== e.pointerId) return;
      var d = drag; drag = null; lastPointerUp = nowMs(); if (needQ) qualityLater();
      if (e.type === 'pointercancel') return;
      if (!d.moved) {
        setupProj(cam); pj(data.you.x, data.you.y, 0);
        if (Math.abs(d.x0 - PX) <= 15 && Math.abs(d.y0 - PY) <= 15) { showYouLabel(); return; }     /* the beacon is above every pin; it never calls onSelect */
        var id2 = d.pin || api.hitTest(d.x0, d.y0);
        if (id2) api.focus(id2); else { if (selected !== null) { selected = null; dirty(false); } if (onSelect) onSelect(null); }
        return;
      }
      if (motion === 'full' && running && d.hist.length >= 2) {
        var h0 = d.hist[0], h1 = d.hist[d.hist.length - 1], dt = h1[0] - h0[0];
        if (dt > 8 && lastPointerUp - h1[0] < 80) { var vx = (h1[1] - h0[1]) / dt, vy = (h1[2] - h0[2]) / dt, sp = Math.sqrt(vx * vx + vy * vy), mxs = 1.6 / cam.zoom; if (sp > mxs) { vx *= mxs / sp; vy *= mxs / sp; } if (sp > 0.02) inertia = { vx: vx, vy: vy }; }
      }
    }
    function onWheel(e) {
      e.preventDefault(); readRect(); var x = sxOf(e), y = syOf(e), dy = e.deltaY * (e.deltaMode === 1 ? 32 : 1);
      var f = clamp(Math.exp(-dy * 0.0016), 0.6, 1.6); anim = null; inertia = null; lastWheel = nowMs();
      setupProj(cam); unpj(x, y); var wx = UX, wy = UY;
      cam.zoom = clamp(cam.zoom * f, CAMD.minZoom, ZMAX); placeAt(cam, wx, wy, x, y); clampCam(cam); goal = copyCam(cam); camDirty = true; kick();
    }
    function onClick(e) {
      var id = pinIdOf(e.target); if (!id) return;
      if (nowMs() - lastPointerUp < 450) return;       /* the pointer path already handled this tap */
      if (e.clientX || e.clientY) { readRect(); setupProj(cam); pj(data.you.x, data.you.y, 0); if (Math.abs(sxOf(e) - PX) <= 15 && Math.abs(syOf(e) - PY) <= 15) { showYouLabel(); return; } }
      api.focus(id);
    }
    function onCtx(e) { e.preventDefault(); }
    function onTouch(e) { if (e.cancelable) e.preventDefault(); }
    hostEl.addEventListener('pointerdown', onDown);
    hostEl.addEventListener('pointermove', onMove);
    hostEl.addEventListener('pointerup', onUp);
    hostEl.addEventListener('pointercancel', onUp);
    hostEl.addEventListener('wheel', onWheel, { passive: false });
    hostEl.addEventListener('touchmove', onTouch, { passive: false });
    hostEl.addEventListener('click', onClick);
    hostEl.addEventListener('contextmenu', onCtx);

    /* ---------- the instance ---------- */
    function norm360(a) { return ((a % 360) + 360) % 360; }
    function r2(v) { return Math.round(v * 100) / 100; }
    function fxState() {
      var t = sceneT(), beams = {}, i, rings = 0, u;
      for (i = 0; i < STAGE_IDS.length; i++) { beams[STAGE_IDS[i]] = r2(beamDeg(STAGE_IDS[i], t)); if (isLive(STAGE_IDS[i])) rings += MO.ringsPerStage; }
      setupProj(cam); pj(data.you.x, data.you.y, 0); var bx = PX, by = PY;
      u = shuttleU(t); along(SH, u * SHL);
      return { t: Math.round(t * 1000) / 1000, animating: animating(), wheel: r2(norm360(wheelAng(t) / RAD)), beams: beams,
        beacon: { x: Math.round(bx * 10) / 10, y: Math.round(by * 10) / 10, r1: r2(ringR(ringP(t, 0))), r2: r2(ringR(ringP(t, 1))), labelled: zoomRel() >= BEACON.labelZoom - 1e-6 || nowMs() < youUntil },
        surf: Math.round(frac(t / MO.surfPeriodS) * 1000) / 1000, shuttle: { x: Math.round(AX * 10) / 10, y: Math.round(AY * 10) / 10 }, crowd: DOTS.filter(function (q) { return isLive(q.id); }).length, rings: rings, route: RT ? Math.round(frac(t / ROUTE.periodS) * 1000) / 1000 : 0 };
    }
    /* V8 audit hooks. sceneCount() counts what the scene really holds: the tree list the landmark layer was built from, and the three light arrays
       the renderers loop over. measure() reads a structure's footprint back out of the merged vertex buffers that are drawn. */
    function sceneCount() {
      var tl = scene.treeList, per = data.outlines.perimeter, inside = 0, i;
      for (i = 0; i < tl.length; i++) if (inPoly(per, tl[i][0], tl[i][1]) || inPoly(scene.per, tl[i][0], tl[i][1])) inside++;
      return { trees: tl.length, treesInside: inside, roadLights: FX.roadLamps.length / 2 + FX.lamps.length / 2, stringLights: FX.bulbs.length / 3, villageLights: FX.far.length / 3 };
    }
    function measure(fp) {
      var a = fp.rot * RAD, fx = Math.sin(a), fy = Math.cos(a), rx = fy, ry = -fx, a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, nV = 0, k, i, v, pa, pb;
      for (k = 0; k < fp.ranges.length; k++) { v = LAY[fp.ranges[k][0]].vx; for (i = fp.ranges[k][1]; i < fp.ranges[k][2]; i++) { pa = v[i * 3] * rx + v[i * 3 + 1] * ry; pb = v[i * 3] * fx + v[i * 3 + 1] * fy; if (pa < a0) a0 = pa; if (pa > a1) a1 = pa; if (pb < b0) b0 = pb; if (pb > b1) b1 = pb; nV++; } }
      if (!nV) return null;
      pa = (a0 + a1) / 2; pb = (b0 + b1) / 2;
      return { x: pa * rx + pb * fx, y: pa * ry + pb * fy, w: a1 - a0, d: b1 - b0, rot: fp.rot, vertices: nV };
    }
    function corn(f) { var a = f.rot * RAD, fx = Math.sin(a), fy = Math.cos(a), rx = fy, ry = -fx, hw = f.w / 2, hd = f.d / 2; return [[f.x - rx * hw - fx * hd, f.y - ry * hw - fy * hd], [f.x + rx * hw - fx * hd, f.y + ry * hw - fy * hd], [f.x + rx * hw + fx * hd, f.y + ry * hw + fy * hd], [f.x - rx * hw + fx * hd, f.y - ry * hw + fy * hd]]; }
    function overlapM(A, B) {
      var ca = corn(A), cb = corn(B), min = 1e9, k, i, ax, ay, l, lo1, hi1, lo2, hi2, p, o;
      for (k = 0; k < 4; k++) {
        var src = k < 2 ? ca : cb; ax = src[1 + (k % 2)][0] - src[k % 2][0]; ay = src[1 + (k % 2)][1] - src[k % 2][1]; l = Math.sqrt(ax * ax + ay * ay) || 1; ax /= l; ay /= l; lo1 = lo2 = 1e9; hi1 = hi2 = -1e9;
        for (i = 0; i < 4; i++) { p = ca[i][0] * ax + ca[i][1] * ay; if (p < lo1) lo1 = p; if (p > hi1) hi1 = p; p = cb[i][0] * ax + cb[i][1] * ay; if (p < lo2) lo2 = p; if (p > hi2) hi2 = p; }
        o = Math.min(hi1, hi2) - Math.max(lo1, lo2); if (o <= 0) return 0; if (o < min) min = o;
      }
      return min;
    }
    var api = {
      setFestival: function (id) { id = id === 'nb' ? 'nb' : 'bp'; if (id === festival) return api; festival = id; buildColors(); nameQueue(); dirty(true); return api; },
      setTheme: function (t) { t = t === 'light' ? 'light' : 'dark'; if (t === theme) return api; theme = t; buildColors(); dirty(true); return api; },
      setFilters: function (cats) { filters = (cats || []).slice(); dirty(false); return api; },
      zoomBy: function (f) { flyTo({ zoom: goal.zoom * (f || 1) }, 380); return api; },
      rotateBy: function (deg) { flyTo({ bearing: goal.bearing + (deg || 0) }, 480); return api; },
      setTilt: function (t) { flyTo({ pitch: t === 'top' ? CAMD.topPitch : CAMD.pitch }, 480); return api; },
      toggleTilt: function () { var t = tiltName(goal.pitch) === 'top' ? '3d' : 'top'; api.setTilt(t); return t; },
      locate: function () { var c = copyCam(goal); c.zoom = Math.max(c.zoom, ZSMALL); placeAt(c, data.you.x, data.you.y, W / 2, H * 0.5); flyTo({ zoom: c.zoom, cx: c.cx, cy: c.cy }, 600, true); showYouLabel(); dirty(false); return api; },
      reset: function () {
        selected = null; if (!home) return api;
        var b = home.bearing + Math.round((goal.bearing - home.bearing) / 360) * 360;
        flyTo({ bearing: b, pitch: home.pitch, zoom: home.zoom, cx: home.cx, cy: home.cy }, 520, true); dirty(false); return api;
      },
      focus: function (id, opts) {
        var m = markerOf[id]; if (!m) return api;
        selected = id; if (!W) pendingFocus = id;
        else {
          var zt = m.cat === 'stage' && m._w ? 0.46 * W / (m._w * s0) : (m._w > 30 ? 0.3 * W / (m._w * s0) : ZSMALL);
          var c = copyCam(goal); c.zoom = clamp(Math.max(c.zoom, zt), CAMD.minZoom, ZMAX); setupProj(c);
          placeAt(c, m.x, m.y, W / 2, H * 0.36 + m._h * ZX * cosP * S);
          flyTo({ zoom: c.zoom, cx: c.cx, cy: c.cy }, 600, true);
        }
        dirty(false);
        if (onSelect && !(opts && opts.silent)) onSelect(id);
        return api;
      },
      select: function (id) { selected = id && markerOf[id] ? id : null; dirty(false); return api; },
      /* V8 route API: setRoute(markerId) -> { id, meters, points } or null; clearRoute(); showRoute(idOrNull) is the V6 / V7 name for both */
      setRoute: function (id) { return setRouteTo(id); },
      clearRoute: function () { setRouteTo(null); return api; },
      showRoute: function (id) { setRouteTo(id || null); return api; },
      setReports: function (r) { reports = r || {}; nameQueue(); kick(); return api; },
      setGoing: function (ids) { going = ids || []; nameQueue(); kick(); return api; },
      setLive: function (ids) { live = (ids || []).filter(function (id) { return STAGE_IDS.indexOf(id) >= 0; }); nameQueue(); overDirty = true; kick(); return api; },
      setMotion: function (mo) {
        mo = mo === 'reduced' ? 'reduced' : 'full'; if (mo === motion) return api;
        motion = mo;
        if (mo === 'reduced') { clockOn = false; tBase = MO.stillT; inertia = null; if (anim) { cam = copyCam(anim.b); anim = null; camDirty = true; } }
        else syncClock();
        overDirty = true; kick(); return api;
      },
      setTime: function (sec) {
        tBase = typeof sec === 'number' && isFinite(sec) ? sec : 0; tBaseMs = nowMs();
        if (W && !destroyed) { if (camDirty || staticDirty) { camDirty = false; staticDirty = false; renderStatic(); pinsDirty = true; } if (pinsDirty) updatePins(); overDirty = false; drawFx(); }
        return api;
      },
      resize: function () {
        var w = hostEl.offsetWidth, h = hostEl.offsetHeight, d = Math.min(window.devicePixelRatio || 1, 2);
        if (!w || !h) return api;
        if (w === W && h === H && d === DPR) { dirty(true); return api; }
        var first = !W, atHome = !first && home && Math.abs(goal.cx - home.cx) + Math.abs(goal.cy - home.cy) < 0.5 && goal.zoom === home.zoom && goal.bearing === home.bearing && goal.pitch === home.pitch;
        var oldS0 = s0;
        W = w; H = h; DPR = d;
        canvas.width = fxCan.width = Math.round(W * DPR); canvas.height = fxCan.height = Math.round(H * DPR);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        measured = false; measurePins(); fitHome();
        if (first || atHome) { cam = copyCam(home); goal = copyCam(home); anim = null; }
        if (first && pendingFocus && selected === pendingFocus) { var pf = pendingFocus; pendingFocus = null; api.focus(pf, { silent: true }); if (anim) { cam = copyCam(anim.b); anim = null; } }
        void oldS0;
        camDirty = true; staticDirty = true; pinsDirty = true; overDirty = true;
        if (!running) { flushPending = false; flush(); }
        return api;
      },
      start: function () { if (running || destroyed) return api; if (!W) api.resize(); running = true; lastT = nowMs(); camDirty = true; syncClock(); if (!hidden) rafId = requestAnimationFrame(tick); return api; },
      stop: function () { running = false; syncClock(); if (rafId) cancelAnimationFrame(rafId); rafId = 0; if (anim) { cam = copyCam(anim.b); anim = null; camDirty = true; } inertia = null; overDirty = true; kick(); return api; },
      destroy: function () {
        api.stop(); destroyed = true; if (qTimer) clearTimeout(qTimer); if (youTimer) clearTimeout(youTimer); document.removeEventListener('visibilitychange', onVisibility);
        hostEl.removeEventListener('pointerdown', onDown); hostEl.removeEventListener('pointermove', onMove); hostEl.removeEventListener('pointerup', onUp); hostEl.removeEventListener('pointercancel', onUp);
        hostEl.removeEventListener('wheel', onWheel); hostEl.removeEventListener('touchmove', onTouch); hostEl.removeEventListener('click', onClick); hostEl.removeEventListener('contextmenu', onCtx);
        if (ro) { try { ro.disconnect(); } catch (e) { /* ignore */ } }
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas); if (fxCan.parentNode) fxCan.parentNode.removeChild(fxCan); if (pinsEl.parentNode) pinsEl.parentNode.removeChild(pinsEl);
        return api;
      },
      /* V8: for every marker, how far its position is from the centre of the footprint really drawn for it (read from the merged vertex buffers) */
      audit: function () {
        var list = [], off = [], max = 0, anchored = 0, boxes = [], over = [], r = function (v) { return Math.round(v * 100) / 100; }, i, j;
        data.markers.forEach(function (m) {
          var id = scene.link[m.id], fp = id ? scene.fp[id] : null, f = fp ? measure(fp) : null, d = f ? Math.sqrt(Math.pow(f.x - m.x, 2) + Math.pow(f.y - m.y, 2)) : null;
          var row = { id: m.id, structure: id || null, offsetM: f ? r(d) : null, cx: f ? r(f.x) : null, cy: f ? r(f.y) : null, w: f ? r(f.w) : null, d: f ? r(f.d) : null, vertices: f ? f.vertices : 0 };
          if (f) { anchored++; if (d > max) max = d; f.id = id; if (id.indexOf('grp_') !== 0 && m.kind !== 'zone' && m.kind !== 'tents' && m.kind !== 'play') boxes.push(f); }
          list.push(row); if (!f || d > 2) off.push(row);
        });
        /* extra: drawn footprints of marker structures that run into each other by more than a metre (the Golden Circle, the camping field and the
           fenced compound are areas, not buildings, and are left out) */
        for (i = 0; i < boxes.length; i++) for (j = i + 1; j < boxes.length; j++) { var o = boxes[i].id === boxes[j].id ? 0 : overlapM(boxes[i], boxes[j]); if (o > 1) over.push({ a: boxes[i].id, b: boxes[j].id, m: r(o) }); }
        return { markers: data.markers.length, anchored: anchored, maxOffsetM: r(max), offenders: off, overlaps: over, list: list,
          ground: { beacon: BC.core, floor: T.floor, walk: T.walk, road: T.road, lawn: T.lawn, arena: T.arena, apron: T.apron, sand: T.sand, camp: T.camp, land: T.land } };
      },
      state: function () {
        var layers = {}; LAY.forEach(function (l) { layers[l.name] = { vertices: l.nV, faces: l.nF, drawCalls: l.drawCalls }; });
        return { festival: festival, theme: theme, filters: filters.slice(), tilt: tiltName(goal.pitch), bearing: Math.round(norm360(cam.bearing) * 100) / 100, pitch: Math.round(cam.pitch * 100) / 100,
          zoom: Math.round(cam.zoom * 1000) / 1000, cx: Math.round(cam.cx * 10) / 10, cy: Math.round(cam.cy * 10) / 10, selected: selected, running: running, layers: layers,
          route: routeId && RT && markerOf[routeId] ? { id: routeId, meters: routeM, points: RT.length / 2, from: { x: data.you.x, y: data.you.y }, to: { x: markerOf[routeId].x, y: markerOf[routeId].y } } : null,
          scene: sceneCount(), motion: motion, live: live.slice(), fx: fxState() };
      },
      screenOf: function (id) {
        var m = markerOf[id]; if (!m || !W) return { x: 0, y: 0, visible: false };
        if (pinsDirty || camDirty) updatePins();
        setupProj(cam); pj(m.x, m.y, m._h * ZX); var x = PX, y = PY, p = null; for (var i = 0; i < pins.length; i++) if (pins[i].m === m) p = pins[i];
        return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, visible: !!(p && p.show && x >= 0 && x <= W && y >= 0 && y <= H) };
      },
      hitTest: function (x, y) {
        if (!W) return null; if (pinsDirty || camDirty) updatePins();
        var best = null, bd = 1e9;
        for (var i = 0; i < pins.length; i++) {
          var p = pins[i]; if (!p.show) continue;
          var dx0 = p.sx + p.db[0] - 5, dy0 = p.sy + p.db[1] - 5, inDot = x >= dx0 && x <= dx0 + p.db[2] + 10 && y >= dy0 && y <= dy0 + p.db[3] + 10;
          var lx0 = p.sx + p.lx, ly0 = p.sy + p.ly, inLab = p.want && x >= lx0 && x <= lx0 + p.lb[2] && y >= ly0 && y <= ly0 + p.lb[3];
          if (!inDot && !inLab) continue;
          var cx = p.sx + p.db[0] + p.db[2] / 2, cy = p.sy + p.db[1] + p.db[3] / 2, d = (x - cx) * (x - cx) + (y - cy) * (y - cy) + (selected === p.m.id ? -400 : 0);
          if (d < bd) { bd = d; best = p.m.id; }
        }
        return best;
      },
      perf: function () {
        var r = function (v) { return Math.round(v * 100) / 100; };
        var px = { fxMs: r(PF.fxLast), fxAvgMs: r(PF.fxN ? PF.fxSum / PF.fxN : PF.fxLast), fps: animating() ? PF.fps : 0, fxFrames: PF.fxN, staticMovingAvgMs: r(PF.fastN ? PF.fastSum / PF.fastN : 0) }, k;
        var out =
        { frameMs: r(PF.last), frameAvgMs: r(PF.n ? PF.sum / PF.n : 0), frameMaxMs: r(PF.max), overlayMs: r(PF.over), overlayAvgMs: r(PF.overN ? PF.overSum / PF.overN : 0), sortMs: r(PF.sort), sorts: PF.sorts,
          movingAvgMs: r(PF.moveN ? PF.moveSum / PF.moveN : 0), frames: PF.frames, dpr: DPR, facesVisible: PF.visible, facesDrawn: PF.drawn, drawCalls: LAY[0].drawCalls + LAY[1].drawCalls + LAY[2].drawCalls + LAY[3].drawCalls, trees: scene.trees,
          pxPerMetre: r(s0 * cam.zoom), floor: (function () { var b = floorBox(cam); return { w: r((b[2] - b[0]) / W), h: r((b[3] - b[1]) / H), dx: r(((b[0] + b[2]) / 2 - W / 2) / W), dy: r(((b[1] + b[3]) / 2 - H / 2) / H) }; })() };
        for (k in px) if (px.hasOwnProperty(k)) out[k] = px[k];
        return out;
      },
      /* QA helper: n full frames (project + draw all four layers) and n overlay-only frames, synchronously; average ms each */
      bench: function (n) {
        n = n || 30; var a = 0, b = 0, c = 0, q = 0, m = 0, t, i, t0 = sceneT(), r = function (v) { return Math.round(v / n * 100) / 100; };
        for (i = 0; i < n; i++) { t = nowMs(); renderStatic(true); ctx.getImageData(1, 1, 1, 1); a += nowMs() - t; }
        for (i = 0; i < n; i++) { t = nowMs(); drawFx(t0 + i / 30); fctx.getImageData(1, 1, 1, 1); b += nowMs() - t; }
        for (i = 0; i < n; i++) { t = nowMs(); renderStatic(true); drawFx(t0 + i / 30); ctx.getImageData(1, 1, 1, 1); fctx.getImageData(1, 1, 1, 1); m += nowMs() - t; }
        for (i = 0; i < n; i++) { t = nowMs(); renderStatic(false); ctx.getImageData(1, 1, 1, 1); q += nowMs() - t; }
        if (qTimer) { clearTimeout(qTimer); qTimer = 0; }
        for (i = 0; i < n; i++) { t = nowMs(); setupProj(cam); buildOrder(); c += nowMs() - t; }
        var parts = {}, part = function (name, fn) { var k, s2 = 0, t2; for (k = 0; k < n; k++) { t2 = nowMs(); fn(); ctx.getImageData(1, 1, 1, 1); s2 += nowMs() - t2; } parts[name] = r(s2); };
        setupProj(cam); for (i = 0; i < 4; i++) projectLayer(LAY[i]); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        part('ground', function () { ctx.fillStyle = COL[MI.land * NSH]; ctx.fillRect(0, 0, W, H); drawGround(ctx, 0, scene.groundFaces); });
        part('lights', function () { drawLights(ctx, true); });
        part('shadows', function () { drawGround(ctx, scene.groundFaces, LAY[0].nF); });
        part('solids', function () { drawSolids(ctx, true); });
        part('compass', function () { drawCompass(ctx); });
        renderStatic(false); drawFx();
        return { fullMs: r(a), fullQualityMs: r(q), overlayMs: r(b), fxMs: r(b), movingMs: r(m), sortMs: r(c), dpr: DPR, parts: parts };
      }
    };

    buildPins();
    var ro = null;
    if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(function () { if (!destroyed && (hostEl.offsetWidth !== W || hostEl.offsetHeight !== H)) api.resize(); }); ro.observe(hostEl); }
    if (hostEl.offsetWidth && hostEl.offsetHeight) api.resize();
    return api;
  }

  window.V6_MAP = { create: create, version: '8.0' };
})();
