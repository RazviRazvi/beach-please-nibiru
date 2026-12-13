/* assets/deals.js — BANDA V12 · Partner Deals Tab + Brand Product Storefront + Live Battle Pass XP.
   100% offline: every brand logo is a crisp inline SVG wordmark/monogram (zero external image URLs).
   Claiming any partner deal unlocks a one-time voucher code (e.g. BP-SEPH-4821) and adds XP directly
   to S.xp so the live Battle Pass bar and reward tiers update immediately.
   Exposes window.V12_DEALS, registers V6_VIEWS.parts.dealsPane, V6_VIEWS.sheets.dealBrand, and V10_EXT id "deals". */
(function () {
  'use strict';
  var W = window, D = W.V6_DATA, L = W.V6_LOGIC, V = W.V6_VIEWS;
  if (!D || !L || !V || !V.h) return;
  var h = V.h, esc = h.esc, icon = h.icon, fmt = h.fmt, on = h.on;

  /* ───────────── inline SVG partner brand wordmarks (100% offline, crisp at any DPI) ───────────── */
  var LOGOS = {
    sephora: '<svg class="deal-svg deal-svg--sephora" viewBox="0 0 180 56" role="img" aria-label="Sephora">' +
      '<g fill="#FFFFFF" opacity="0.16"><rect x="0" y="0" width="6" height="56"/><rect x="12" y="0" width="6" height="56"/><rect x="24" y="0" width="6" height="56"/></g>' +
      '<path d="M40 16c-2.5 5.2-6.5 9-6.5 14.2 0 4.6 3.2 8.2 7.2 9.8-1.4-2.8-1.3-6.1 1-9.6 2.1-3.2 3.1-6.5 2-10.2 1.8 2.4 2.4 5.4 1.3 8.8-.8 2.5-.2 5.4 1.5 7.4 2.4-2.5 3.6-5.7 3.2-9.5-.5-4.7-4.5-8.2-9.7-10.9Z" fill="#FFFFFF"/>' +
      '<text x="58" y="34" fill="#FFFFFF" font-family="Georgia, \'Times New Roman\', serif" font-size="18.5" font-weight="700" letter-spacing="3.2">SEPHORA</text>' +
      '</svg>',

    kfc: '<svg class="deal-svg deal-svg--kfc" viewBox="0 0 180 56" role="img" aria-label="KFC">' +
      '<rect x="14" y="0" width="9" height="56" fill="#FFFFFF" opacity="0.22"/>' +
      '<rect x="33" y="0" width="9" height="56" fill="#FFFFFF" opacity="0.22"/>' +
      '<rect x="157" y="0" width="9" height="56" fill="#FFFFFF" opacity="0.22"/>' +
      '<rect x="52" y="10" width="76" height="36" rx="8" fill="#FFFFFF"/>' +
      '<text x="90" y="36" text-anchor="middle" fill="#D50026" font-family="\'Arial Black\', Impact, sans-serif" font-size="25" font-weight="900" font-style="italic" letter-spacing="1.5">KFC</text>' +
      '</svg>',

    lidl: '<svg class="deal-svg deal-svg--lidl" viewBox="0 0 180 56" role="img" aria-label="Lidl">' +
      '<rect x="58" y="6" width="64" height="44" rx="8" fill="#0050AA" stroke="#FFF000" stroke-width="2.2"/>' +
      '<circle cx="90" cy="28" r="18.5" fill="#FFF000" stroke="#E60A14" stroke-width="2.6"/>' +
      '<text x="72" y="34" fill="#0050AA" font-family="\'Arial Black\', Impact, sans-serif" font-size="16" font-weight="900">L</text>' +
      '<g transform="rotate(-14 86 28)"><text x="83" y="34" fill="#E60A14" font-family="\'Arial Black\', Impact, sans-serif" font-size="16" font-weight="900">i</text></g>' +
      '<text x="90" y="34" fill="#0050AA" font-family="\'Arial Black\', Impact, sans-serif" font-size="16" font-weight="900">DL</text>' +
      '</svg>',

    bt: '<svg class="deal-svg deal-svg--bt" viewBox="0 0 180 56" role="img" aria-label="Banca Transilvania">' +
      '<rect x="18" y="10" width="38" height="36" rx="9" fill="#FFD100"/>' +
      '<text x="37" y="35" text-anchor="middle" fill="#0A2E73" font-family="\'Arial Black\', sans-serif" font-size="19" font-weight="900" letter-spacing="-0.5">BT</text>' +
      '<text x="66" y="26" fill="#FFD100" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="800" letter-spacing="1.3">BANCA</text>' +
      '<text x="66" y="40" fill="#FFFFFF" font-family="system-ui, -apple-system, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.8">TRANSILVANIA</text>' +
      '</svg>',

    emag: '<svg class="deal-svg deal-svg--emag" viewBox="0 0 180 56" role="img" aria-label="eMAG">' +
      '<path d="M24 41h132" stroke="url(#emag-bar)" stroke-width="3" stroke-linecap="round"/>' +
      '<defs><linearGradient id="emag-bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#EF2B2D"/><stop offset="55%" stop-color="#0076E5"/><stop offset="100%" stop-color="#38BDF8"/></linearGradient></defs>' +
      '<text x="90" y="34" text-anchor="middle" font-family="\'Arial Black\', system-ui, sans-serif" font-size="27" font-weight="900" letter-spacing="-0.8">' +
      '<tspan fill="#EF2B2D">e</tspan><tspan fill="#FFFFFF">MAG</tspan></text>' +
      '</svg>',

    redbull: '<svg class="deal-svg deal-svg--redbull" viewBox="0 0 180 56" role="img" aria-label="Red Bull">' +
      '<rect x="0" y="0" width="90" height="28" fill="#FFFFFF" opacity="0.06"/>' +
      '<rect x="90" y="28" width="90" height="28" fill="#FFFFFF" opacity="0.06"/>' +
      '<circle cx="90" cy="20" r="9.5" fill="#FFCC00"/>' +
      '<path d="M62 24c6-4 13-5 20-2l5 3-7 2-9-1-9 3Z" fill="#E31B23"/>' +
      '<path d="M118 24c-6-4-13-5-20-2l-5 3 7 2 9-1 9 3Z" fill="#E31B23"/>' +
      '<text x="90" y="45" text-anchor="middle" fill="#FFFFFF" font-family="\'Arial Black\', sans-serif" font-size="14.5" font-weight="900" letter-spacing="1.6">RED BULL</text>' +
      '</svg>',

    bershka: '<svg class="deal-svg deal-svg--bershka" viewBox="0 0 180 56" role="img" aria-label="Bershka">' +
      '<rect x="16" y="12" width="148" height="32" rx="4" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-opacity="0.72"/>' +
      '<text x="90" y="34" text-anchor="middle" fill="#FFFFFF" font-family="\'Arial Narrow\', \'Helvetica Neue\', sans-serif" font-size="18" font-weight="900" letter-spacing="4.2">BERSHKA</text>' +
      '</svg>',

    megaimage: '<svg class="deal-svg deal-svg--megaimage" viewBox="0 0 180 56" role="img" aria-label="Mega Image">' +
      '<rect x="16" y="11" width="34" height="34" rx="8" fill="#FFFFFF"/>' +
      '<path d="M23 36V20h5.2l4.8 8.2L37.8 20H43v16h-4.6V27l-5.4 8.5L27.6 27v9Z" fill="#D71920"/>' +
      '<text x="60" y="26" fill="#FFFFFF" font-family="\'Arial Black\', sans-serif" font-size="13.5" font-weight="900" letter-spacing="1.2">MEGA</text>' +
      '<text x="60" y="41" fill="#FFE066" font-family="\'Arial Black\', sans-serif" font-size="13.5" font-weight="900" letter-spacing="1.2">IMAGE</text>' +
      '</svg>'
  };

  /* ───────────── categories ───────────── */
  var CATS = [
    { id: 'all', label: 'All partners' },
    { id: 'food', label: 'Food & Drinks' },
    { id: 'style', label: 'Beauty & Style' },
    { id: 'tech', label: 'Tech & Perks' }
  ];

  /* ───────────── 8 official festival partner storefronts ───────────── */
  var BRANDS = [
    {
      id: 'sephora',
      name: 'Sephora',
      codeTag: 'SEPH',
      cat: 'style',
      xp: 150,
      deal: '-10 lei',
      sub: 'One-time voucher · Beauty Bar',
      nbSub: 'One-time voucher · Promenade Beauty Bar',
      spot: 'Beauty Bar · Main Promenade',
      nbSpot: 'Beauty Bar · NIBIRU Promenade',
      bg: 'linear-gradient(135deg, #101014 0%, #241926 100%)',
      products: [
        { id: 'seph_mist', name: 'SPF 50 Glow Mist', desc: '75 ml cooling invisible sun mist for Main Stage heat', orig: '89 lei', price: '79 lei', badge: '-10 lei', xp: 150 },
        { id: 'seph_glitter', name: 'Festival Glitter Stick', desc: 'Holographic face & collarbone shimmer balm', orig: '65 lei', price: '55 lei', badge: '-10 lei', xp: 150 },
        { id: 'seph_lip', name: 'Mini Lip Gloss Set', desc: '3 pocket high-shine shades built for festival bags', orig: '110 lei', price: '100 lei', badge: '-10 lei', xp: 150 },
        { id: 'seph_wipes', name: 'Refreshing Face Wipes', desc: '25 cooling micellar wipes · instant crowd reset', orig: '38 lei', price: '28 lei', badge: '-10 lei', xp: 150 },
        { id: 'seph_spray', name: 'Setting Spray Travel Size', desc: '16-hour sweat-proof matte finish mist', orig: '72 lei', price: '62 lei', badge: '-10 lei', xp: 150 }
      ]
    },
    {
      id: 'kfc',
      name: 'KFC',
      codeTag: 'KFC',
      cat: 'food',
      xp: 180,
      deal: '-15% off',
      sub: 'In-app Festival Bucket',
      nbSub: 'In-app Promenade Bucket',
      spot: 'KFC Express · Food Row',
      nbSpot: 'KFC Stand · NIBIRU Food Court',
      bg: 'linear-gradient(135deg, #C80D29 0%, #8A061A 100%)',
      products: [
        { id: 'kfc_wings', name: 'Festival Hot Wings Bucket', desc: '18 spicy Hot Wings + 2 garlic & BBQ dips', orig: '68 lei', price: '58 lei', badge: '-15%', xp: 180 },
        { id: 'kfc_strips', name: 'Crispy Strips Box', desc: '8 Crispy Strips, golden fries & chilled drink', orig: '46 lei', price: '39 lei', badge: '-15%', xp: 180 },
        { id: 'kfc_zinger', name: 'Zinger Meal', desc: 'Crunchy Zinger burger, fries & soft drink', orig: '40 lei', price: '34 lei', badge: '-15%', xp: 180 },
        { id: 'kfc_crew', name: 'Midnight Sharing Bucket', desc: 'For 4 · wings, strips, fries & 4 dips for your group', orig: '115 lei', price: '98 lei', badge: '-15%', xp: 180 }
      ]
    },
    {
      id: 'lidl',
      name: 'Lidl',
      codeTag: 'LIDL',
      cat: 'food',
      xp: 120,
      deal: '-10% off',
      sub: 'Lidl Tower Hydration & Snacks',
      nbSub: 'Promenade Hydration & Snacks',
      spot: 'Lidl Store · Next to Lidl Tower',
      nbSpot: 'Lidl Pop-Up · Promenade South',
      bg: 'linear-gradient(135deg, #004A9E 0%, #002F6C 100%)',
      products: [
        { id: 'lidl_hydro', name: 'Festival Hydration Pack', desc: '2× 0.75L electrolyte water + iced peach tea', orig: '20 lei', price: '18 lei', badge: '-10%', xp: 120 },
        { id: 'lidl_prot', name: 'Chilled Protein Shake', desc: '35g protein vanilla or cocoa · grab-and-go cold', orig: '15 lei', price: '13.50 lei', badge: '-10%', xp: 120 },
        { id: 'lidl_fruit', name: 'Fresh Fruit Cup', desc: 'Chilled watermelon, pineapple & blueberries', orig: '18 lei', price: '16 lei', badge: '-10%', xp: 120 },
        { id: 'lidl_bakery', name: 'Lidl Bakery Energy Pack', desc: '2 warm pretzels, butter croissant & banana', orig: '19 lei', price: '17 lei', badge: '-10%', xp: 120 },
        { id: 'lidl_sun', name: 'Sun & Sweat Care Kit', desc: 'SPF 30 travel lotion + refreshing pocket towel', orig: '42 lei', price: '38 lei', badge: '-10%', xp: 120 }
      ]
    },
    {
      id: 'bt',
      name: 'Banca Transilvania',
      codeTag: 'BT',
      cat: 'tech',
      xp: 250,
      deal: '+5% cashback',
      sub: 'BT Top-Up Booth Perks & Fast-Lane',
      nbSub: 'BT Card Point Perks & Cashback',
      spot: 'BT Pay Hub · On-Site Top-Up Booth',
      nbSpot: 'BT Pay Point · NIBIRU Arena',
      bg: 'linear-gradient(135deg, #0A3D91 0%, #072257 100%)',
      products: [
        { id: 'bt_top200', name: '200 lei Booth Top-Up Bonus', desc: 'Show voucher at any BT Top-Up Booth when loading 200 lei onto your wristband for +10 lei bonus', orig: '200 lei', price: '210 lei at booth', badge: '+5% back', xp: 250 },
        { id: 'bt_top500', name: '500 lei Weekend Booth Bonus', desc: 'Load 500 lei in person at a BT Top-Up Booth & receive +25 lei extra credit on your band', orig: '500 lei', price: '525 lei at booth', badge: '+5% back', xp: 250 },
        { id: 'bt_fast', name: 'BT Fast-Lane Booth Voucher', desc: 'Skip the line at physical wristband top-up booths & access the BT Recharge Lounge', orig: '60 lei', price: 'Free w/ BT', badge: 'BT Perk', xp: 250 },
        { id: 'bt_split', name: 'Crew Split Cashback Pack', desc: 'Split group orders in BT Pay and get 5% credited back', orig: '300 lei', price: '285 lei net', badge: '+5% back', xp: 250 }
      ]
    },
    {
      id: 'emag',
      name: 'eMAG',
      codeTag: 'EMAG',
      cat: 'tech',
      xp: 200,
      deal: '-10% off',
      sub: 'Power Banks & Festival Gear',
      nbSub: 'Power Banks & Resort Gear',
      spot: 'eMAG Easybox & Gear Point',
      nbSpot: 'eMAG Gear Hub · Promenade',
      bg: 'linear-gradient(135deg, #0E2A5C 0%, #1B1033 100%)',
      products: [
        { id: 'emag_pb', name: '20,000 mAh Fast Power Bank', desc: 'USB-C PD 30W · 4 full phone charges, ready at pickup', orig: '160 lei', price: '144 lei', badge: '-10%', xp: 200 },
        { id: 'emag_pouch', name: 'Waterproof Phone Pouch', desc: 'Touch-through clear case + neon festival lanyard', orig: '45 lei', price: '40.50 lei', badge: '-10%', xp: 200 },
        { id: 'emag_plugs', name: 'Hi-Fi Festival Earplugs', desc: '22 dB clear acoustic filter + aluminum keychain pod', orig: '95 lei', price: '85.50 lei', badge: '-10%', xp: 200 },
        { id: 'emag_fan', name: 'USB-C Pocket Mini Fan', desc: '3-speed foldable fan for afternoon sets in the sun', orig: '60 lei', price: '54 lei', badge: '-10%', xp: 200 }
      ]
    },
    {
      id: 'redbull',
      name: 'Red Bull',
      codeTag: 'RB',
      cat: 'food',
      xp: 140,
      deal: '2 for 1',
      sub: 'Energy Bar · Main Stage',
      nbSub: 'Energy Bar · NIBIRU Arena',
      spot: 'Red Bull Energy Bar · Main Stage',
      nbSpot: 'Red Bull Energy Bar · NIBIRU Arena',
      bg: 'linear-gradient(135deg, #0B1C3F 0%, #1C2E59 100%)',
      products: [
        { id: 'rb_orig', name: '2× Red Bull Energy 250 ml', desc: 'Two ice-cold original cans for the headliner drop', orig: '36 lei', price: '18 lei', badge: '2 for 1', xp: 140 },
        { id: 'rb_summer', name: '2× Red Bull Summer Edition', desc: 'Curuba & Elderflower chilled cans at Main Stage', orig: '38 lei', price: '19 lei', badge: '2 for 1', xp: 140 },
        { id: 'rb_zero', name: '2× Red Bull Sugarfree', desc: 'Zero sugar, crisp wings for sunrise sets', orig: '36 lei', price: '18 lei', badge: '2 for 1', xp: 140 },
        { id: 'rb_slush', name: 'Red Bull Tropical Slush Duo', desc: 'Two frozen energy slushies with lime zest', orig: '44 lei', price: '22 lei', badge: '2 for 1', xp: 140 }
      ]
    },
    {
      id: 'bershka',
      name: 'Bershka',
      codeTag: 'BSK',
      cat: 'style',
      xp: 220,
      deal: '-15% off',
      sub: 'Beach, Please! Capsule Drop',
      nbSub: 'NIBIRU Capsule Drop',
      spot: 'Bershka Pop-Up · Fashion Alley',
      nbSpot: 'Bershka Pop-Up · Promenade',
      bg: 'linear-gradient(135deg, #16161A 0%, #2B2B33 100%)',
      products: [
        { id: 'bsk_tee', name: 'Oversized Graphic Tee', desc: 'Limited festival capsule · washed heavyweight cotton', orig: '129 lei', price: '109 lei', badge: '-15%', xp: 220 },
        { id: 'bsk_bag', name: 'Utility Festival Crossbody', desc: 'Water-resistant ripstop pouch with carabiner clip', orig: '149 lei', price: '126 lei', badge: '-15%', xp: 220 },
        { id: 'bsk_shades', name: 'Y2K Chrome Sunglasses', desc: 'UV400 wraparound silver frame for daytime sets', orig: '99 lei', price: '84 lei', badge: '-15%', xp: 220 },
        { id: 'bsk_hat', name: 'Reversible Bucket Hat', desc: 'Matte black outside, neon festival stitch inside', orig: '89 lei', price: '75 lei', badge: '-15%', xp: 220 }
      ]
    },
    {
      id: 'megaimage',
      name: 'Mega Image',
      codeTag: 'MEGA',
      cat: 'food',
      xp: 100,
      deal: '-10 lei',
      sub: 'Orders over 50 lei · Camping',
      nbSub: 'Orders over 50 lei · Resort Gate',
      spot: 'Mega Image Shop&Go · Camping',
      nbSpot: 'Mega Image Shop&Go · Entrance',
      bg: 'linear-gradient(135deg, #C7161D 0%, #7F0B10 100%)',
      products: [
        { id: 'mega_bfast', name: 'Camping Breakfast Bundle', desc: '2 iced coffees, croissants, Greek yogurt & fruit', orig: '58 lei', price: '48 lei', badge: '-10 lei', xp: 100 },
        { id: 'mega_recov', name: 'Tent Recovery Pack', desc: '6-pack still water, electrolytes & salted nuts', orig: '64 lei', price: '54 lei', badge: '-10 lei', xp: 100 },
        { id: 'mega_snack', name: 'Late-Night Snack Box', desc: 'Tortilla chips, hummus, pretzels & chocolate', orig: '55 lei', price: '45 lei', badge: '-10 lei', xp: 100 },
        { id: 'mega_beach', name: 'Beach Day Cooler Kit', desc: 'Chilled sodas, club sandwiches & reusable ice pack', orig: '72 lei', price: '62 lei', badge: '-10 lei', xp: 100 }
      ]
    }
  ];

  /* ───────────── helpers ───────────── */
  function dealsState(S) {
    if (!S.deals) S.deals = { cat: 'all', claimed: {} };
    if (!S.deals.claimed) S.deals.claimed = {};
    return S.deals;
  }
  function brandById(id) {
    for (var i = 0; i < BRANDS.length; i++) if (BRANDS[i].id === id) return BRANDS[i];
    return null;
  }
  function productById(brand, pid) {
    if (!brand) return null;
    for (var i = 0; i < brand.products.length; i++) if (brand.products[i].id === pid) return brand.products[i];
    return null;
  }
  function hashDigits(str) {
    var x = 2166136261, i;
    for (i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
    return String(1000 + ((x >>> 0) % 9000));
  }
  function makeCode(S, brand, prod) {
    var pref = S && S.festival === 'nb' ? 'NB' : 'BP';
    return pref + '-' + brand.codeTag + '-' + hashDigits(brand.id + ':' + prod.id + ':' + pref);
  }
  function claimedForBrand(S, brandId) {
    var cl = dealsState(S).claimed, n = 0;
    Object.keys(cl).forEach(function (k) { if (cl[k] && cl[k].brandId === brandId) n += 1; });
    return n;
  }
  function claimedCount(S) {
    return Object.keys(dealsState(S).claimed).length;
  }
  function totalDealXp(S) {
    var cl = dealsState(S).claimed, sum = 0;
    Object.keys(cl).forEach(function (k) { if (cl[k]) sum += Number(cl[k].xp) || 0; });
    return sum;
  }
  function brandSub(S, b) { return S.festival === 'nb' && b.nbSub ? b.nbSub : b.sub; }
  function brandSpot(S, b) { return S.festival === 'nb' && b.nbSpot ? b.nbSpot : b.spot; }

  /* ───────────── Deals tab view (Activities › Deals) ───────────── */
  function brandCard(S, b) {
    var got = claimedForBrand(S, b.id);
    return '<button type="button" class="deal-card' + (got ? ' has-claimed' : '') + '" id="deal-' + esc(b.id) + '" data-act="open-deal" data-id="' + esc(b.id) + '" aria-label="' + esc(b.name + ', ' + b.deal + ', +' + b.xp + ' XP') + '">' +
      '<div class="deal-card__logo-wrap" style="background:' + b.bg + '">' +
        '<span class="deal-card__xp">+' + b.xp + ' XP</span>' +
        (got ? '<span class="deal-card__got">' + icon('check') + '<span>' + got + '</span></span>' : '') +
        '<div class="deal-card__logo">' + (LOGOS[b.id] || '<b>' + esc(b.name) + '</b>') + '</div>' +
      '</div>' +
      '<div class="deal-card__body">' +
        '<span class="deal-card__deal">' + esc(b.deal) + '</span>' +
        '<span class="deal-card__sub">' + esc(brandSub(S, b)) + '</span>' +
        '<span class="deal-card__foot"><b class="deal-card__name">' + esc(b.name) + '</b><span class="deal-card__more">' + b.products.length + ' offers' + icon('chevron-right') + '</span></span>' +
      '</div>' +
    '</button>';
  }

  function dealsPane(S) {
    var ds = dealsState(S), cat = ds.cat || 'all', lv = L.levelOf(S.xp || 0);
    var gotCount = claimedCount(S), earnedXp = totalDealXp(S);
    var list = cat === 'all' ? BRANDS : BRANDS.filter(function (b) { return b.cat === cat; });
    var passName = (D.pass && D.pass.title) || 'Battle Pass';
    return '<div class="deals" id="deals-pane">' +
      '<div class="deals-hero" id="deals-hero">' +
        '<div class="deals-hero__top">' +
          '<div class="deals-hero__copy">' +
            '<span class="deals-hero__kicker">' + icon('tag') + '<span>Partner Perks · Live ' + esc(passName) + ' XP</span></span>' +
            '<h2 class="deals-hero__title">Festival Deals</h2>' +
          '</div>' +
          '<button type="button" class="deals-hero__xp" id="deals-xp-pill" data-act="deals-go-pass" aria-label="Open ' + esc(passName) + '">' +
            '<b>Lv ' + lv.level + '</b><span>' + (S.xp || 0) + ' XP</span>' +
          '</button>' +
        '</div>' +
        '<div class="deals-hero__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + lv.pct + '"><i style="width:' + Math.max(0, Math.min(100, lv.pct)) + '%"></i></div>' +
        '<p class="deals-hero__meta">' +
          (gotCount ? '<b>' + gotCount + (gotCount === 1 ? ' voucher' : ' vouchers') + ' unlocked</b> · +' + earnedXp + ' XP earned from partners' : 'Tap any partner brand to unlock instant discounts &amp; boost your ' + esc(passName) + '.') +
        '</p>' +
      '</div>' +
      '<div class="deals-cats" id="deals-cats" role="tablist" aria-label="Deal categories">' +
        CATS.map(function (c) {
          var sel = c.id === cat;
          return '<button type="button" class="chip' + on(sel) + '" role="tab" aria-selected="' + sel + '" data-act="deals-cat" data-value="' + c.id + '">' + esc(c.label) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="deals-grid" id="deals-grid">' + list.map(function (b) { return brandCard(S, b); }).join('') + '</div>' +
      h.fineprint('Tap a brand to browse exclusive festival offers. Every claim unlocks a one-time code and adds live Battle Pass XP.', 'deals-note') +
    '</div>';
  }

  /* ───────────── Brand Products Storefront Sheet (V.sheets.dealBrand) ───────────── */
  function dealBrandSheet(S) {
    var sh = S.sheet || {}, b = brandById(sh.brandId) || BRANDS[0];
    var ds = dealsState(S), lv = L.levelOf(S.xp || 0), passName = (D.pass && D.pass.title) || 'Battle Pass';
    return '<div class="deal-sheet" id="deal-sheet" data-brand="' + esc(b.id) + '">' +
      '<div class="deal-sheet__head">' +
        '<div class="deal-sheet__logo" style="background:' + b.bg + '">' + (LOGOS[b.id] || '<b>' + esc(b.name) + '</b>') + '</div>' +
        '<div class="deal-sheet__meta">' +
          '<div class="deal-sheet__badges">' +
            '<span class="deal-sheet__offer">' + esc(b.deal) + '</span>' +
            '<span class="deal-sheet__xp">+' + b.xp + ' XP</span>' +
          '</div>' +
          '<h2 class="deal-sheet__title" id="deal-brand-name">' + esc(b.name) + '</h2>' +
          '<p class="deal-sheet__spot">' + icon('pin') + '<span>' + esc(brandSpot(S, b)) + '</span></p>' +
        '</div>' +
        '<button type="button" class="deal-sheet__close" data-act="close-sheet" aria-label="Close">' + icon('x') + '</button>' +
      '</div>' +
      '<div class="deal-sheet__bp" id="deal-sheet-bp">' +
        '<div class="deal-sheet__bprow">' +
          '<span>' + icon('trophy') + '<b>' + esc(passName) + ' · Lv ' + lv.level + '</b></span>' +
          '<span class="deal-sheet__bpxp" id="deal-sheet-xp">' + (S.xp || 0) + (lv.next ? ' / ' + lv.next.xp + ' XP' : ' XP · Max') + '</span>' +
        '</div>' +
        '<div class="deal-sheet__bpbar"><i style="width:' + Math.max(0, Math.min(100, lv.pct)) + '%"></i></div>' +
      '</div>' +
      '<div class="deal-prods" id="deal-prods">' +
        b.products.map(function (pr) {
          var key = b.id + ':' + pr.id, rec = ds.claimed[key], xp = pr.xp || b.xp;
          return '<article class="deal-prod' + (rec ? ' is-claimed' : '') + '" data-id="' + esc(pr.id) + '">' +
            '<div class="deal-prod__top">' +
              '<h3 class="deal-prod__name">' + esc(pr.name) + '</h3>' +
              '<span class="deal-prod__badge">' + esc(pr.badge) + '</span>' +
            '</div>' +
            '<p class="deal-prod__desc">' + esc(pr.desc) + '</p>' +
            '<div class="deal-prod__foot">' +
              '<div class="deal-prod__prices">' +
                '<s class="deal-prod__orig">' + esc(pr.orig) + '</s>' +
                '<b class="deal-prod__price">' + esc(pr.price) + '</b>' +
              '</div>' +
              (rec
                ? '<span class="deal-prod__done">' + icon('check') + '<span>Claimed</span></span>'
                : '<button type="button" class="btn btn--primary btn--sm deal-prod__cta" data-act="deal-claim" data-id="' + esc(b.id) + '" data-value="' + esc(pr.id) + '"><span>Buy / Claim (+' + xp + ' XP)</span></button>') +
            '</div>' +
            (rec
              ? '<div class="deal-voucher" id="voucher-' + esc(pr.id) + '">' +
                  '<div class="deal-voucher__copy"><span class="deal-voucher__label">One-time redemption code</span><b class="deal-voucher__code">' + esc(rec.code) + '</b></div>' +
                  '<button type="button" class="deal-voucher__btn" data-act="deal-copy" data-value="' + esc(rec.code) + '"><span>Copy</span></button>' +
                '</div>'
              : '') +
          '</article>';
        }).join('') +
      '</div>' +
      h.fineprint('One-time partner voucher · Claiming adds XP straight to your ' + passName + '.', 'deal-sheet-note') +
    '</div>';
  }

  /* ───────────── register templates + V10_EXT actions ───────────── */
  V.parts.dealsPane = dealsPane;
  V.sheets.dealBrand = dealBrandSheet;

  (W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
    id: 'deals',
    initState: function (S) {
      S.deals = { cat: 'all', claimed: {} };
    },
    actions: {
      'deals-cat': function (p, ctx) {
        var ds = dealsState(ctx.S);
        var ok = CATS.some(function (c) { return c.id === p.value; });
        ds.cat = ok ? p.value : 'all';
      },
      'open-deal': function (p, ctx) {
        var S = ctx.S;
        if (S.mode !== 'in') return;
        var b = brandById(p.id || p.value);
        if (!b) return;
        S.sheet = { id: 'dealBrand', brandId: b.id };
      },
      'deal-claim': function (p, ctx) {
        var S = ctx.S;
        if (S.mode !== 'in') return;
        var b = brandById(p.id), pr = productById(b, p.value);
        if (!b || !pr) return;
        var ds = dealsState(S), key = b.id + ':' + pr.id;
        if (ds.claimed[key]) {
          ctx.toast('Voucher already unlocked · Code ' + ds.claimed[key].code, false, 'tag');
          return;
        }
        var code = makeCode(S, b, pr), xp = pr.xp || b.xp;
        var prevLv = L.levelOf(S.xp || 0).level;
        ds.claimed[key] = { code: code, brandId: b.id, productId: pr.id, xp: xp, title: pr.name };
        S.xp = (Number(S.xp) || 0) + xp;
        var afterLv = L.levelOf(S.xp).level;
        var top = afterLv > prevLv ? L.passLevel(afterLv) : null;
        ctx.toast('+' + xp + ' XP added to your Battle Pass! Voucher unlocked', false, 'trophy');
        if (top && D.tasks && D.tasks.levelToast) {
          ctx.toastAfter({ text: fmt(D.tasks.levelToast, { n: top.level, reward: L.rewardOf(top, S).short }), icon: 'trophy' });
        }
        ctx.render();
        if (W.V10_FX && typeof W.V10_FX.confetti === 'function') {
          return function () {
            try { W.V10_FX.confetti({ power: top ? 'big' : 'pop', x: 0.5, y: 0.42 }); } catch (e) {}
          };
        }
      },
      'deal-copy': function (p, ctx) {
        var code = String(p.value || '').trim();
        if (!code) return;
        if (W.navigator && W.navigator.clipboard && typeof W.navigator.clipboard.writeText === 'function') {
          try { W.navigator.clipboard.writeText(code).catch(function () {}); } catch (e) {}
        }
        ctx.toast('Voucher code copied: ' + code, false, 'check');
      },
      'deals-go-pass': function (p, ctx) {
        var S = ctx.S;
        if (S.mode !== 'in') return;
        ctx.closeSheet();
        S.page = null;
        S.tab = 'activities';
        S.activities.pane = 'tasks';
        ctx.top();
      }
    }
  });

  W.V12_DEALS = {
    version: '12.0',
    brands: BRANDS,
    categories: CATS,
    view: dealsPane,
    sheet: dealBrandSheet,
    brandById: brandById,
    productById: productById,
    codeFor: makeCode,
    claimedCount: claimedCount
  };
})();
