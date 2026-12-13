"""Builds banda_v11_festival_mockup.html = the V10 mockup + the listed patches + the V11 parts.
V10 itself is never written to. Every patch must match exactly once, or the build stops. Run: python3 build.py"""
import pathlib, hashlib, re
here = pathlib.Path(__file__).parent
mock = next(p for p in (here.parent / 'mockups', here.parent.parent / 'CTF_HACKSTAGE_FULL' / 'mockups') if (p / 'banda_v10_festival_mockup.html').exists())
out = (mock / 'banda_v10_festival_mockup.html').read_text(encoding='utf-8')

def rep(a, b, n=1):
    global out
    assert out.count(a) == n, (a[:90], out.count(a), 'expected', n)
    out = out.replace(a, b)

rep('interactive design sketch (V10)', 'interactive design sketch (V11)')

# 1 · the "Live now" card is gone from the home hero (landing and its plain fallback)
out, n = re.subn(r"\n\s*\(lead \? '<button type=\"button\" class=\"hero__live\".*?</span></button>' : ''\) \+", '', out)
assert n == 2, n

# 2 · NIBIRU has its own shop, guide, wallet, tasks and rewards (nibiru.js): hooks and wording
rep("    if (!F || !F[id]) return 'bp';\n", "    if (!F || !F[id]) return 'bp';\n    if (window.V11_FEST) window.V11_FEST.before();\n")
rep("    festNow = { id: id, age: minor ? 'minor' : 'adult' };\n    return id;", "    festNow = { id: id, age: minor ? 'minor' : 'adult' };\n    if (window.V11_FEST) window.V11_FEST.after(id, minor);\n    return id;")
rep("function eur(n) { return '€' + (Math.round(n) === n ? String(n) : n.toFixed(2)); }", "function eur(n) { var t = Math.round(n) === n ? String(n) : n.toFixed(2); return D.money === 'lei' ? t + ' lei' : '€' + t; }")
rep("function passDates() { var e =", "function passDates() { if (D.passInfo) return D.passInfo.dates; var e =")
rep("function passPlace() { return L.fest('bp').place; }", "function passPlace() { return D.passInfo ? D.passInfo.place : L.fest('bp').place; }")
rep("(S.festival === 'nb' ? 'Beach, Please! passes' : 'Tickets')", "'Tickets'")
rep("esc(daysUnit() + ' · from ' +", "esc((D.passInfo ? D.passInfo.aside : daysUnit()) + ' · from ' +")
rep("<span>See all passes and camping</span>", "<span>' + esc(D.tickets.allCta || 'See all passes and camping') + '</span>")
rep("""<span class="lpass__unit">' + esc(daysUnit()) + '</span>""", """<span class="lpass__unit">' + esc(m.unit) + '</span>""")
rep("    function days(t) { return fmt(t, { n: n }); }\n", "    if (it.full) return { tone: it.tone, badge: it.badge || (kind === 'pass' && it.price === Math.min.apply(null, D.tiers.map(function (t) { return t.price; })) ? 'Lowest price' : ''), photo: it.photo, perks: it.perks, full: it.full, line: it.line, unit: it.unit };\n    function days(t) { return fmt(t, { n: n }); }\n")
rep("esc(kind === 'camping' ? 'Camping' : 'Festival pass')", "esc(it.kindLabel || (kind === 'camping' ? 'Camping' : 'Festival pass'))")
rep("nb = S.festival === 'nb', lg = logo({ festival: 'bp' }, 'word'), body;", "nb = false, lg = logo(S, 'word'), body;")
rep("{ id: 'extras', label: 'Add-ons' }]", "{ id: 'extras', label: lab.extras || 'Add-ons' }]")
rep("""body = '<p class="lead">Small things that make the week easier. Add them to your order in one tap.</p>""", """body = '<p class="lead">' + esc(T.extrasLead || 'Small things that make the week easier. Add them to your order in one tap.') + '</p>""")
rep("""id="extras">' + EXTRAS.map(""", """id="extras">' + (D.extrasNow || EXTRAS).map(""")
rep("function extraById(id) { return L.byId(EXTRAS, id); }", "function extraById(id) { return L.byId(D.extrasNow || EXTRAS, id); }")
rep("var m = tierMeta(kind, it, S), nb = S.festival === 'nb', pic", "var m = tierMeta(kind, it, S), nb = false, pic")
rep("kind === 'camping' ? 'Camping' : 'Festival pass') + ' · ' + passDates())", "it.kindLabel || (kind === 'camping' ? 'Camping' : 'Festival pass')) + ' · ' + passDates())")
rep("sel ? 'Chosen · continue' : kind === 'camping'", "sel ? 'Chosen · continue' : it.chooseCta ? it.chooseCta : kind === 'camping'")
rep("if (S.festival === 'nb' || !E || !E.artists", "if (!E || !E.artists")
rep("h.fineprint('Beach, Please! 2025 · 9–13 July 2025 · Costinești', 'alumni-note')", "h.fineprint(E.note, 'alumni-note')")
out, n = re.subn(r"var nbNote = S\.festival === 'nb' \? note\(.*?\) : '';\n", "var nbNote = '';\n", out)
assert n == 1, n

# V10 bug: an info page's `steps` block was never drawn (both check-in pages lost their steps)
rep("      /* wave 2 · questions are rows, one answer open at a time", "      if (b.t === 'steps') return '<ol class=\"doc__list doc__steps\">' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';\n      /* wave 2 · questions are rows, one answer open at a time")

# Me: the image credits sat under "My group"; they go last, after the preferences
i = out.index("      /* A-05 · the way to the image credits (the page is the lineup module's"); j = out.index("      section(C.ticketsTitle, list(row({ act: 'open-qr'", i)
credits = out[i:j]; out = out[:i] + out[j:]
rep("      btn({ label: C.signOut, act: 'sign-out'", credits + "      btn({ label: C.signOut, act: 'sign-out'")

# Queue Radar: a top-up point showed the padlock of the lockers category
rep("icon: c ? c.icon : 'pin', title: L.markerName(m, S.festival),", "icon: m.kind === 'topup' ? 'wallet' : c ? c.icon : 'pin', title: L.markerName(m, S.festival),")

# Cashless copy: physical wristband top-up happens only at on-site booths (app shows Battle Pass reward balance)
rep("The festival is cashless. Top up your wristband online or at the Top-Up Points, then tap it at any bar or stand.", "The festival is cashless. Wristbands are topped up in person at on-site Top-Up Booths — exchange your Battle Pass reward balance or load credit at any booth, then tap your wristband to pay.")
rep("3% of each top-up, online or on site", "3% of each top-up at on-site booths")
rep("The festival is cashless: top up your wristband online or on site and tap it to pay. What you do not spend can be refunded.", "The festival is cashless: top up your wristband or exchange your Battle Pass reward balance in person at any on-site Top-Up Booth, then tap it to pay. What you do not spend can be refunded.")
rep("The festival is cashless. Top up your wristband online or at the Top-Up Points, then tap it at any stand.", "The festival is cashless. Wristbands are topped up in person at on-site Top-Up Booths — exchange your Battle Pass reward balance or load credit at any booth, then tap to pay.")

# Guest entry hygiene: remove "Enter the code instead" everywhere & skip post-scan interests popup
rep("btn({ label: G.scan.codeCta, act: 'scan-code', variant: 'quiet', block: true, elId: 'code-btn' }) +", "btn({ label: 'Buy tickets', act: 'open-tickets', value: 'pass', variant: 'secondary', block: true, icon: 'ticket', elId: 'home-buy-tickets' }) +")
rep("'<button type=\"button\" class=\"btn btn--quiet btn--block\" id=\"code-btn\" data-act=\"scan-code\"><span>Enter the code instead</span></button>' +", "'<button type=\"button\" class=\"btn btn--secondary btn--block\" id=\"home-buy-tickets\" data-act=\"open-tickets\" data-value=\"pass\">' + icon('ticket') + '<span>Buy tickets</span></button>' +")
rep("if (L.isMinor(S)) entryToast(); else S.sheet = { id: 'interests', first: true };", "entryToast();")

# 3a · NIBIRU's 74-day season: the day slider, month names where a day stands alone, and a line for evenings with no concert listed
rep("  function dayPills(S) {\n", "  function dayPills(S) {\n    if (window.V11_SEASON && window.V11_SEASON.long()) return window.V11_SEASON.strip(S, window.V6_VIEWS.h);\n", 2)
rep("esc((d ? d.dow + ' ' + d.num : '') + ' · ')", "esc((d ? d.dow + ' ' + d.num + (d.mon ? ' ' + d.mon : '') : '') + ' · ')")
rep("{ day: day.dow + ' ' + day.num }", "{ day: day.dow + ' ' + day.num + (day.mon ? ' ' + day.mon : '') }")
rep("  function editionHeadliners() {\n", "  function editionHeadliners() {\n    if (D.edition && D.edition.strip) return D.edition.strip.map(function (id) { return L.setById(id); }).filter(Boolean);\n")
rep("        : h.empty({ id: 'sets-empty',", "        : W.V11_SEASON && W.V11_SEASON.long() && !L.setsOfDay(f.day).length ? h.empty({ id: 'sets-none', icon: 'calendar', title: 'No concert listed yet', line: 'The Promenade is open from 17:00 to 03:00, with street shows until 21:00.' })\n        : h.empty({ id: 'sets-empty',")
out, n = re.subn(r"going: goingOf\(p\.id, S\.festival === 'nb' \? p\.goingNb : p\.going\)", "going: goingOf(p.id, S.festival === 'nb' ? (W.V11_SEASON ? W.V11_SEASON.remap(p.goingNb) : p.goingNb) : p.going)", out)
assert n == 1, n

# 3 · NIBIRU is pink (nibiru.net): the theme blocks and the few hard-coded cyans. The map's own drawing code is left alone.
PINK_D = [('#52EFFF', '#FFA0D1'), ('#2FD9EC', '#FF7FC0'), ('#2FD6E8', '#FF7FC0'), ('#B1F8FF', '#FFD3EA'), ('#03141A', '#1A0412'), ('#0A2630', '#35152A'), ('#3CC8FF', '#C9A7FF'),
          ('34, 227, 255', '255, 120, 190'), ('82, 239, 255', '255, 160, 209'), ('61, 91, 255', '150, 90, 255'), ('206, 228, 255', '255, 214, 236'),
          ('--stage-main: #00FF00', '--stage-main: #FFA0D1'),
          ('#03040A', '#07040A'), ('#06080D', '#0B0710'), ('#0D1018', '#150E1C'), ('#151925', '#1E1528'), ('#1D2231', '#291D36'), ('#10131C', '#180F20'), ('#090C12', '#0E0914')]
PINK_L = [('#1FDCFA', '#FF93D9'), ('#12C4E0', '#FF78CC'), ('#0B45D9', '#BE185D'), ('#0B55D9', '#BE185D'), ('#D8E6FB', '#FBDCEB'), ('#03141A', '#1A0412'), ('#52EFFF', '#FFA0D1'),
          ('--stage-arena: #BE185D', '--stage-arena: #7A3FC2'), ('--stage-main: #06720F', '--stage-main: #BE185D'),
          ('11, 111, 224', '219, 60, 140'), ('11, 85, 217', '190, 24, 93'), ('34, 227, 255', '255, 120, 190'),
          ('#DDD8CC', '#EBDDE4'), ('#F3EFE7', '#FAF2F5'), ('#E9E5DC', '#F2E4EB'), ('#DFDAD0', '#E9D7E0')]
def recolour(block, table):
    for a, b in table: block = block.replace(a, b)
    return block
i = out.index('/* NIBIRU: electric cyan night'); j = out.index('.banda-app[data-theme="light"][data-festival="nb"] {', i); k = out.index('\n}\n', j) + 3
out = out[:i] + recolour(out[i:j], PINK_D).replace('electric cyan night, solar cobalt day', 'pink on violet night, pale pink day') + recolour(out[j:k], PINK_L) + out[k:]
css_end = out.index('<script data-part="icons">')
lines = out[:css_end].split('\n')
for x, l in enumerate(lines):
    if 'data-festival="nb"' in l and 'map-pin' not in l: lines[x] = recolour(l, PINK_D)
out = '\n'.join(lines) + out[css_end:]
NB = "document.querySelector('.banda-app[data-festival=\"nb\"]')"
rep("color: COLORS[i % COLORS.length],", "color: (" + NB + " ? COLORS_NB : COLORS)[i % COLORS.length],")
rep("var COLORS = ['#00FF00', '#FFFFFF', '#FFD23F', '#52EFFF'];", "var COLORS = ['#00FF00', '#FFFFFF', '#FFD23F', '#52EFFF'], COLORS_NB = ['#FFA0D1', '#FFFFFF', '#FFE27A', '#C9A7FF'];")

# the glitch between screens: eased instead of stepped, with a longer one after the loading screen (glitch.js; splash.js starts that one)
out, n = re.subn(r'(<script data-part="glitch">\n).*?(</script>)', lambda m: m.group(1) + (here / 'glitch.js').read_text(encoding='utf-8') + m.group(2), out, flags=re.S)
assert n == 1, n
# the festivals approved their logos (12 December 2026); the other pictures are still not cleared
rep("Every picture in this sketch, and where it stands. Nothing here is cleared for publication yet.", "Every picture in this sketch, and where it stands. The logos are used with the festivals’ approval; the other pictures are not cleared for publication yet.")
rep("c.logos.map(function (r) { return creditRow(r, 'not cleared'); })", "c.logos.map(function (r) { return creditRow(r, 'approved'); })")
out = out.replace('banners and logos: not cleared for publication', 'banners: not cleared for publication')

parts_css = (here / 'story_artist_filters.css').read_text(encoding='utf-8') + (here / 'season_board.css').read_text(encoding='utf-8') + (here / 'splash.css').read_text(encoding='utf-8') + (here / 'sos.css').read_text(encoding='utf-8') + (here / 'meetup_beacon.css').read_text(encoding='utf-8') + (here / 'deals.css').read_text(encoding='utf-8') + (here / 'guardian_chat.css').read_text(encoding='utf-8') + '''
/* numbered steps on an info page */
.banda-app .doc__steps { counter-reset: step; list-style: none; }
.banda-app .doc__steps > li { counter-increment: step; position: relative; padding-left: 30px; }
.banda-app .doc__steps > li::before { content: counter(step); position: absolute; left: 0; top: 0; width: auto; height: auto; background: none; color: var(--accent-text); font-weight: 800; transform: none; }
/* the Season Pass card: NIBIRU's teal stage photograph, turned pink */
.banda-app[data-festival="nb"] .pass__skin { filter: hue-rotate(150deg) saturate(2.2) brightness(1.15); }
'''
rep('<script data-part="icons">', '<style data-part="story-artist-filters">\n' + parts_css + '</style>\n<script data-part="icons">')
rep('<script data-part="views">', '<script data-part="nibiru-season">\n' + (here / 'nibiru_season.js').read_text(encoding='utf-8') + '</script>\n<script data-part="views">')
rep('<script data-part="engine">', '<script data-part="sos">\n' + (here / 'sos.js').read_text(encoding='utf-8') + '</script>\n<script data-part="engine">')
# the apps are called Beach, Please! and NIBIRU: no shared product name anywhere on screen
rep("esc(D.product.name) + '</span>'", "esc(D.festivals[S.festival].name) + '</span>'")
rep("Demo lines written for BANDA, not real lyrics.", "Demo lines written for this sketch, not real lyrics.")
rep("In BANDA an Under 18 wristband", "Here an Under 18 wristband")
# the meetup beacon: a light of its own for every agreed meeting point, on the card in the chat and on the map (meetup_beacon.js)
rep("(m.mine || m.joined ? '<p class=\"meetup__state\">'", "(m.over ? '' : m.mine || m.joined ? '<p class=\"meetup__state\">'")
rep("act: 'meetup-join', id: chat.id, value: i, variant: 'primary' })) + '</article>';", "act: 'meetup-join', id: chat.id, value: i, variant: 'primary' })) + (window.V11_BEACON ? window.V11_BEACON.card(chat, m, i, S) : '') + '</article>';")
rep("(mk ? '<button type=\"button\" class=\"meetup__body\" data-act=\"map-focus\" data-value=\"' + esc(mk) + '\">'", "(mk ? '<button type=\"button\" class=\"meetup__body\" data-act=\"map-focus\" data-value=\"' + esc(mk) + '\"' + (m.mid && !m.over && (m.mine || m.joined) ? ' data-kind=\"meetup:' + m.mid + '\"' : '') + '>'")
rep("var offered = !chat.messages.some(function (m) { return m.type === 'meetup'; });", "var offered = !chat.messages.some(function (m) { return m.type === 'meetup' && !m.over; });")
rep("if (chat.messages.some(function (m) { return m.type === 'meetup'; })) return;", "if (chat.messages.some(function (m) { return m.type === 'meetup' && !m.over; })) return;")
rep('<script data-part="engine">', '<script data-part="meetup-beacon">\n' + (here / 'meetup_beacon.js').read_text(encoding='utf-8') + '</script>\n<script data-part="engine">')
rep('<script data-part="engine">', '<script data-part="splash">\n' + (here / 'splash.js').read_text(encoding='utf-8') + '</script>\n<script data-part="engine">')
rep('<script data-part="engine">', '<script data-part="leaderboard">\n' + (here / 'leaderboard.js').read_text(encoding='utf-8') + '</script>\n<script data-part="engine">')
rep('<script data-part="engine">', '<script data-part="deals">\n' + (here / 'deals.js').read_text(encoding='utf-8') + '</script>\n<script data-part="engine">')
rep('<script data-part="engine">', '<script data-part="v12-ux">\n' + (here / 'v12_ux.js').read_text(encoding='utf-8') + '</script>\n<script data-part="engine">')
rep('<script data-part="engine">', '<script data-part="guardian-chat">\n' + (here / 'guardian_chat.js').read_text(encoding='utf-8') + '</script>\n<script data-part="engine">')
rep('<script data-part="logic">', '<script data-part="nibiru">\n' + (here / 'nibiru.js').read_text(encoding='utf-8') + '</script>\n<script data-part="logic">')
rep('<script data-part="wordle">', '<script data-part="story-artist-filters">\n' + (here / 'story_artist_filters.js').read_text(encoding='utf-8') + '</script>\n<script data-part="wordle">')

dst = mock / 'banda_v11_festival_mockup.html'
dst.write_text(out, encoding='utf-8')
print(dst, len(out.encode()), hashlib.sha256(out.encode()).hexdigest()[:16])
