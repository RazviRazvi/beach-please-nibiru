# NIBIRU 2D app map + place data.
#  - places: public/map-nibiru/poi.json (same format as public/map/poi.json; pixel positions on the 2.5D image)
#  - tiles:  public/map-nibiru/night/{z}/{x}/{y}.webp, rendered with map/render_app_tiles.py (same camera as BP)
# Run on the built scene:  Blender -b map/nibiru/nibiru-harta-noapte.blend --python map/nibiru/export_nibiru_2d.py -- [--tiles]
import bpy, json, os, sys, math

HERE = "/Users/alexmario/Downloads/crew-please/map/nibiru"
APP = "/Users/alexmario/Downloads/crew-please/public/map-nibiru"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

ns = {"__name__": "render_app_tiles"}
exec(open("/Users/alexmario/Downloads/crew-please/map/render_app_tiles.py").read(), ns)
ns["APP_DIR"] = APP
ns["CHUNK_DIR"] = "/private/tmp/claude-501/s/901447285945/scratchpad/chunks-nibiru"
cam = ns["setup_cam"]()
from mathutils import Vector, Matrix
FULL_W, FULL_H, ORTHO = ns["FULL_W"], ns["FULL_H"], ns["ORTHO"]
inv = Matrix.LocRotScale(Vector(cam["base_loc"]), cam.rotation_euler.to_quaternion(), None).inverted()
def px(p, z=0.0):
    v = inv @ Vector((p[0], p[1], z))
    return [round((v.x / ORTHO + 0.5) * FULL_W, 1), round((0.5 - v.y / (ORTHO * FULL_H / FULL_W)) * FULL_H, 1)]

# ------------------------------------------------------------------ places -> app kinds
P = json.load(open(HERE + "/nibiru-poi-source.json", encoding="utf-8"))["points"]
LAY = json.load(open(HERE + "/nibiru-layout.json"))["booths"]
BP_ST = json.load(open("/Users/alexmario/Downloads/crew-please/public/map3d/manifest.json"))["stages"]
T = lambda ro, en: {"ro": ro, "en": en}
STAGE = {  # name: (marker, snap to stage, description)
    "Nibiru Arena": ("C", "C", T("Nibiru Arena, scena mare din sudul NIBIRU, lângă piața cu palmieri.", "Nibiru Arena, the big stage in the south of NIBIRU, next to the palm plaza.")),
    "Nibiru Central Stage": ("B", "B", T("Central Stage, scena din nord-estul NIBIRU, aproape de plajă.", "Central Stage, in the north-east of NIBIRU, close to the beach.")),
    "Scena": ("S", None, T("Scenă de concerte în NIBIRU.", "A concert stage at NIBIRU.")),
    "The Fool": ("D", None, T("The Fool: stand-up comedy în amfiteatrul de lângă Space Theater.", "The Fool: stand-up comedy in the amphitheatre next to the Space Theater.")),
}
EXP = {  # name: (marker, description)
    "Roata Panoramică": ("H", T("Roata panoramică, cu vedere peste tot NIBIRU și peste mare.", "The Ferris wheel, with views over NIBIRU and the sea.")),
    "Fly Tower": ("FT", T("Fly Tower, turnul din parcul de distracții.", "Fly Tower, the tower ride in the amusement park.")),
    "Enterprise": ("EN", T("Enterprise, atracție în parcul de distracții.", "Enterprise, a ride in the amusement park.")),
    "Pendul": ("PE", T("Pendulul din parcul de distracții.", "The pendulum ride in the amusement park.")),
    "Pista cu masinute": ("BC", T("Pista cu mașinuțe tamponabile.", "Bumper cars.")),
    "Rebound Island": ("IN", T("Rebound Island: gonflabile pentru sărit.", "Rebound Island: inflatables to bounce on.")),
    "Colours Islands": ("IN", T("Colours Islands: gonflabile colorate.", "Colours Islands: colourful inflatables.")),
    "Hook a Duck": ("GA", T("Joc de bâlci: prinde rățușca.", "Fairground game: hook a duck.")),
    "Ring Toss": ("GA", T("Joc de bâlci: aruncă inelele.", "Fairground game: ring toss.")),
    "Blockbuster Line": ("GA", T("Joc de bâlci în parcul de distracții.", "Fairground game in the amusement park.")),
    "Lobster Pot Line": ("GA", T("Joc de bâlci în parcul de distracții.", "Fairground game in the amusement park.")),
    "Basketball": ("GA", T("Aruncări la coș, în parcul de distracții.", "Basketball shooting game in the amusement park.")),
    "Muzeul Planetelor": ("MP", T("Muzeul Planetelor: planetele, în mărime de sculptură, în parcul de vest.", "Planet Museum: the planets as sculptures in the west park.")),
    "Nibiru": ("NB", T("Literele NIBIRU, locul de poze din mijlocul promenadei.", "The NIBIRU letters, the photo spot in the middle of the promenade.")),
    "Hype Play": ("E", T("Hype Play: jocuri și activări în sud-estul NIBIRU.", "Hype Play: games and activations in the south-east of NIBIRU.")),
    "Nibiru Space Theater": ("ST", T("Nibiru Space Theater: domul din centrul NIBIRU.", "Nibiru Space Theater: the dome in the centre of NIBIRU.")),
    "Beer Garden": ("BG", T("Beer Garden: mese lungi sub ghirlande de becuri, lângă scena mică.", "Beer Garden: long tables under festoon lights, next to the small stage.")),
    "Lidl Tower #1": ("J", T("Lidl Tower, turnul cu tiroliană.", "Lidl Tower, the zip line tower.")),
    "LIDL Tower #2": ("J", T("Lidl Tower, al doilea turn Lidl.", "Lidl Tower, the second Lidl tower.")),
    "Troll Escape Rooms": ("TR", T("Troll Escape Rooms: camere de evadare.", "Troll Escape Rooms: escape rooms.")),
    "Aryo Gaming / No Name Lounge": ("K", T("Aryo Gaming / No Name Lounge: zonă de gaming.", "Aryo Gaming / No Name Lounge: a gaming area.")),
    "BT X McLaren": ("MC", T("BT x McLaren: activare cu simulator.", "BT x McLaren: a simulator activation.")),
}
MUSIC = {"Eclipse Music Spot": T("Eclipse Music Spot: spot muzical între standurile din centru.", "Eclipse Music Spot: a music spot among the central stands."),
         "The Bus": T("The Bus: spot muzical în parcul de vest.", "The Bus: a music spot in the west park.")}
SPORT = {"Basketball Court": ("N", T("Teren de baschet.", "Basketball court.")), "Padel Court": ("O", T("Teren de padel.", "Padel court.")),
         "Energy Games Roller Rink": ("P", T("Roller Rink by Energy Games: patinoar cu role.", "Roller Rink by Energy Games.")),
         "Stay Fit": ("SF", T("Stay Fit: zonă de fitness în aer liber.", "Stay Fit: an outdoor fitness area."))}
FAC = {"Medical": ("hospital", T("Punct medical NIBIRU, pentru prim ajutor. În caz de urgență sună la 112.", "NIBIRU medical point, for first aid. In an emergency call 112.")),
       "Help Desk": ("info", T("Help Desk: informații și obiecte pierdute.", "Help Desk: information and lost property.")),
       "Poarta Acces": ("entrance", T("Poarta de acces în NIBIRU.", "The NIBIRU access gate."))}
PARTNERS = {"BT", "Emag", "Henkel", "Head & Shoulders + Old Spice", "Oppo", "LIDL", "ASAP Lidl", "Bump", "Velo", "Selly", "Kozel",
            "Sprite", "Takis", "Lotto", "Red Bull", "RedBull", "Jagermeister", "Tuborg", "Ursus Beer Station", "Ursus Cooler",
            "Ursus Remix", "Ursus Sports Bar", "House of Glo", "Essence"}
CAT_TXT = {
    "food": T("{n}: stand de mâncare pe promenada NIBIRU.", "{n}: food stand on the NIBIRU promenade."),
    "coffee": T("{n}: cafea și gustări.", "{n}: coffee and snacks."),
    "nightlife": T("{n}: bar în NIBIRU.", "{n}: a bar at NIBIRU."),
    "shopping": T("{n}: magazin pe promenada NIBIRU.", "{n}: a shop on the NIBIRU promenade."),
    "beauty": T("{n}: beauty, pe promenada NIBIRU.", "{n}: beauty, on the NIBIRU promenade."),
    "partner": T("{n}: zona partenerului, în NIBIRU.", "{n}: partner area at NIBIRU."),
}
def fill(t, n): return {k: v.format(n=n) for k, v in t.items()}

pts = []
for idx, p in enumerate(P):
    n, cat, m = p["name"], p["cat"], list(p["m"])
    if str(idx) in LAY: m = LAY[str(idx)]          # the stand as built (moved apart from a neighbour)
    q = {"name": n, "m": m}
    if n in STAGE:
        mk, snap, d = STAGE[n]; q.update(kind="stage", marker=mk, desc=d)
        if snap: q["m"] = BP_ST[snap]["c"]
    elif n in EXP: mk, d = EXP[n]; q.update(kind="exp", marker=mk, desc=d)
    elif n in MUSIC: q.update(kind="music", marker="Q", desc=MUSIC[n])
    elif n in SPORT: mk, d = SPORT[n]; q.update(kind="sport", marker=mk, desc=d)
    elif n in FAC: f, d = FAC[n]; q.update(kind="fac", marker=f, facility=f, desc=d)
    elif n in PARTNERS: q.update(kind="partner", marker="", desc=fill(CAT_TXT["partner"], n))
    elif cat in ("food",) or n.lower() == "vending machines": q.update(kind="food", marker="", desc=fill(CAT_TXT["food"], n))
    elif cat == "coffee": q.update(kind="cafe", marker="", desc=fill(CAT_TXT["coffee"], n))
    elif cat == "nightlife": q.update(kind="cafe", marker="", desc=fill(CAT_TXT["nightlife"], n))
    elif cat in ("shopping", "beauty"): q.update(kind="fashion", marker="", desc=fill(CAT_TXT[cat], n))
    elif cat == "activities": q.update(kind="exp", marker="GA", desc=T(f"{n}: activitate în NIBIRU.", f"{n}: an activity at NIBIRU."))
    else: q.update(kind="exp", marker="", desc=T(f"{n}, în NIBIRU.", f"{n}, at NIBIRU."))
    z = 22 if q["kind"] == "stage" and q["marker"] in ("B", "C") else 0
    q["px"] = px(q["m"], z)
    pts.append(q)

L = json.loads(bpy.context.scene["bp_layout"])
data = {
    "image": {"width": FULL_W, "height": FULL_H, "tile": ns["TILE"], "maxZoom": ns["MAX_Z"], "metresPerPx": round(ORTHO / FULL_W, 4),
              "tiltDeg": ns["TILT"], "yawDeg": ns["YAW"], "variants": ["night"]},
    "outline": [px(p) for p in L["outline"]],
    "entrances": [{"name": "Poarta Acces", "px": px(next(q["m"] for q in pts if q["name"] == "Poarta Acces"))}],
    "points": pts,
    "source": "Official NIBIRU map, nibiru.net/harta (read 12 Dec 2026); positions from its GPS coordinates via public/map/gps.json",
}
os.makedirs(APP, exist_ok=True)
json.dump(data, open(APP + "/poi.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("NB2D points", len(pts), {k: sum(1 for q in pts if q["kind"] == k) for k in ("stage", "exp", "music", "sport", "fac", "partner", "food", "cafe", "fashion")})

if "--tiles" in ARGS:
    ns["hide_pins"](True)
    ns["render_chunks"]("night", range(0, ns["COLS"] * ns["ROWS"]))
    print("NB2D tiles", ns["build_tiles"]("night"))
