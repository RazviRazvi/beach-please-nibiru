"""Brings a rebuilt BANDA V11 file into this app: splits it into src/banda/parts (one file per data-part, V11's own
"map" part left out: the app's 3D map replaces it) and makes the three CREW changes again. Every change must match once.

  python3 scripts/import-v11.py ../mockups/banda_v11_festival_mockup.html

Run it after source/artist-filters/build.py, then `npm run build:banda`. src/banda/legacy.ts lists the scripts in
V11's order: if V11 gains or loses a script part, update that list too (this prints the order it found)."""
import pathlib, re, sys

src = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
parts = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'banda' / 'parts'
for old in parts.glob('*'):
    old.unlink()
order = []
for m in re.finditer(r'<(script|style) data-part="([^"]+)">\n?(.*?)</\1>', src, re.S):
    kind, name, body = m.groups()
    if kind == 'script' and name == 'map':
        continue
    (parts / f"{name}.{'js' if kind == 'script' else 'css'}").write_text(body, encoding='utf-8')
    order.append(f'{kind}:{name}')

def rep(f, a, b):
    p = parts / f
    s = p.read_text(encoding='utf-8')
    assert s.count(a) == 1, (f, a[:80], s.count(a))
    p.write_text(s.replace(a, b), encoding='utf-8')

# CREW 1 · the Map screen is only the host of the app's 3D map
s = (parts / 'views.js').read_text(encoding='utf-8')
i = s.index('  function map(S) {'); j = s.index('\n  }\n', i) + 5
(parts / 'views.js').write_text(s[:i] + """  /* CREW · the Map screen is the app's own 3D festival map (src/app/FestivalMap.tsx, mounted by src/banda/mapAdapter.tsx into #map-host):
     it brings its own search, filters, locate and place sheet, so the screen is only the host, edge to edge. */
  function map(S) {
    return '<div class="view view--map view--crewmap" id="view">' + hdr(S, { title: D.map.title, me: true }) +
      '<div class="map-host map-host--crew" id="map-host" aria-label="' + esc(L.fest(S.festival).mapLabel) + '"></div></div>';
  }
""" + s[j:], encoding='utf-8')

# CREW 2 · on a phone the phone is the screen
a = "    var scale = Math.min(1, (vh - usedH) / PHONE_H, (vw - usedW) / PHONE_W);\n"
rep('engine.js', a, a + "    /* CREW · on a real phone (or the iOS app) the phone IS the screen: no frame, no scaling */\n"
    "    if (doc.documentElement.classList.contains('banda-device')) { app.style.setProperty('--phone-scale', '1'); if (lastScale !== 1) { lastScale = 1; if (mapShown) mapCall('resize'); } return; }\n")

# CREW 3 · the design system's element resets leave the 3D map alone
f = 'design-system.css'
s = (parts / f).read_text(encoding='utf-8')
i = s.index('.banda-app :where(h1, h2, h3, p, ul, ol, dl, dt, dd, figure)'); j = s.index('.banda-app :where(i) { font-style: normal; }')
blk = s[i:j]
for sel in ['(h1, h2, h3, p, ul, ol, dl, dt, dd, figure) {', '(ul, ol) {', '(button, input) {', '(button) {', '(button[disabled]) {', '(img) {']:
    assert blk.count(':where' + sel) == 1, sel
    blk = blk.replace(':where' + sel, ':where' + sel[:-2] + ':where(:not(.crew-map *)) {')
(parts / f).write_text(s[:i] + "/* CREW · the element resets skip the 3D map (.crew-map), which brings its own; :where() keeps their specificity */\n" + blk + s[j:], encoding='utf-8')

print('parts in V11 order:', ', '.join(order))
