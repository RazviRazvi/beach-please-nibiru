"""Traced data from the official Beach, Please! festival map (Nibiru, Costinesti).

Sources (in map/ref/):
  festival-map-2026.png  clean site illustration from beach-please.ro  -> frame "M" (pixels)
  ig-3.jpg               Instagram slide: FOOD / FASHION / CAFE-BAR   -> frame "S2"
  ig-4.jpg               Instagram slide: EXPERIENCES / SPORTS / FACILITIES (+ partner letters) -> frame "S3"

Marker positions were read from 2x zoomed tiles; tile (scrollX, scrollY) + screenshot (sx, sy)
converts to slide pixels as ((scrollX + 1.28*sx)/2, (scrollY + 1.28*sy)/2).
Every slide frame is mapped onto M with a homography fitted on shared landmarks, then M is
rotated/scaled to metres (x east, y north) so the 21 ha site area matches.
Run: python3 trace_official.py > layout_official.json   (pure Python, no deps)
"""
import json, math

# ----------------------------------------------------------------------------- legends
STAGES = {"A": "Beach, Please! Stage", "B": "Essence Stage", "C": "Nibiru Arena", "D": "The Fool Stand-Up Comedy"}
MUSIC = {"Q": "Eclipse Music Spot", "R": "Domeniile Mitroi", "S": "The Bus"}
EXPERIENCES = {"E": "Hype Play", "F": "Amusement Park", "G": "Dinner in the Sky", "H": "Ferris Wheel",
               "I": "Nibiru Space Theatre", "J": "Lidl Tower", "K": "Internet Cafe: Aryo Gaming",
               "L": "Soundwaves Tattoo", "M": "Afro Braids by Nazra"}
SPORTS = {"N": "Basket Court by BT", "O": "Padel Courts by Lidl", "P": "Roller Rink by Energy Games"}
PARTNERS = {"A": "Lidl", "B": "Lidl Store", "C": "Coca Cola", "D": "BT", "E": "eMAG", "F": "Essence",
            "G": "GLO Hilo Join the Circle", "H": "Sprite", "I": "Bump App", "J": "Henkel", "K": "Takis",
            "L": "ASAP Romania", "M": "Bumbu", "N": "OPPO", "O": "Velo", "P": "Head & Shoulders + Old Spice",
            "Q": "Jagermeister", "R": "Tuborg", "S": "Hama", "T": "Red Bull", "U": "Kent", "V": "Promotors",
            "W": "Taco Bell"}
FOOD = ["American Ice Cream", "Eat Here Donuts", "Famous Waffles", "Pizza Vibe", "Nikos Greek Taverna",
        "Burgr Factory", "August Rumenit", "Splendid Chicken", "Cartofisserie", "La Mici",
        "Treevi & Bao House", "The Food Story", "Sea You Noodles", "Dominos", "Trenta Pizza",
        "Shaormeria Baneasa", "Pizza Mafia", "Burgerini", "Dabo", "KFC", "Taco Bell", "Cannoleria",
        "Macaroni", "Reina", "Bulevard Doner", "Texas BBQ", "Meat Inc", "Panadrino", "Vafe Obraznice",
        "Pure Vibe", "Pokka Churros", "Buzz Over", "Ruby", "Kranz", "Lotto", "Dooz", "Vitium Burgers",
        "Boutique Sweet", "La Balci", "Galactic Popcorn", "Japanos", "Gold Baklava", "Sombrero", "Ikaria",
        "Le Jambon", "Transalpina", "Krust", "Plescavita"]
CAFE = {49: "5 To Go", 50: "Pick Up Coffee", 51: "Tanz", 52: "Kaf", 53: "Daiana Dines Store",
        54: "Book Zone + Coffee", 55: "Domeniile Ostrov", 56: "Altos Bar"}
FASHION = ["Porc", "Bogas", "Neovista", "Made by Society", "Noriel", "Young Rich White", "Ice Concept",
           "Eau Dubai", "Flash Art", "Secret Fashion Society", "Nibiru Merch Store", "Modish", "Lainer",
           "FDA", "Party Shop", "Urban Brands", "Maws Shop", "Waves", "Girl Code", "Hamza", "Kamalion",
           "Dahlia", "Art Area", "Southside", "Barner", "Grim"]
FACILITY_RO = {"bar": "Bar", "wc": "Toalete", "tickets": "Bilete", "checkin": "Check-in / Fast Lane",
               "hospital": "Spital", "sexshop": "Sex shop by Love Beach", "topup": "Top-up",
               "info": "Info", "deposit": "Sistem garantie-returnare", "atm": "ATM", "mai": "MAI (Politie)",
               "vip": "Zona VIP", "entrance": "Intrare"}

# ----------------------------------------------------------------------------- tiles
def tile(scroll, s):
    return ((scroll[0] + 1.28 * s[0]) / 2.0, (scroll[1] + 1.28 * s[1]) / 2.0)

# S3 (experiences / facilities slide) tiles
E1, E2, E3 = (0, 60), (600, 60), (1136, 60)
E4, E5, E6 = (0, 600), (600, 600), (1136, 600)
E7, E8, E9 = (0, 1130), (600, 1130), (1136, 1130)
# S2 (food slide) tiles
F1, F2 = (0, 180), (600, 180)
F4, F5, F6 = (0, 700), (600, 700), (1136, 700)
F8, F9 = (600, 1150), (1136, 1150)

S3_MARKS = [  # (kind, key, tile, sx, sy)
    ("stage", "A", E7, 250, 335), ("stage", "B", E3, 595, 495), ("stage", "C", E8, 328, 440), ("stage", "D", E8, 710, 190),
    ("music", "R", E1, 617, 322), ("music", "S", E4, 430, 238),
    ("exp", "E", E8, 768, 300), ("exp", "F", E1, 462, 235), ("exp", "G", E1, 188, 488), ("exp", "H", E1, 365, 540),
    ("exp", "I", E5, 658, 392), ("exp", "J", E4, 668, 430), ("exp", "K", E6, 395, 383), ("exp", "L", E6, 450, 428),
    ("sport", "N", E1, 648, 515), ("sport", "O", E1, 740, 532), ("sport", "P", E4, 115, 197),
    ("partner", "A", E4, 478, 197), ("partner", "B", E6, 690, 233), ("partner", "C", E4, 200, 173), ("partner", "D", E4, 338, 188),
    ("partner", "E", E1, 375, 462), ("partner", "E", E4, 640, 248), ("partner", "F", E1, 352, 497), ("partner", "G", E7, 650, 288),
    ("partner", "H", E1, 403, 493), ("partner", "I", E1, 452, 488), ("partner", "J", E1, 487, 518), ("partner", "K", E1, 420, 548),
    ("partner", "L", E1, 464, 565), ("partner", "M", E1, 512, 555), ("partner", "N", E1, 560, 565), ("partner", "O", E1, 523, 465),
    ("partner", "P", E1, 565, 497), ("partner", "Q", E4, 712, 362), ("partner", "R", E4, 668, 365), ("partner", "S", E4, 708, 405),
    ("partner", "T", E1, 430, 412), ("partner", "T", E4, 690, 493), ("partner", "T", E6, 588, 512), ("partner", "T", E9, 590, 97),
    ("partner", "U", E5, 612, 430), ("partner", "V", E5, 720, 228), ("partner", "W", E6, 630, 408),
    ("fac", "entrance", E1, 18, 65), ("fac", "checkin", E1, 165, 180), ("fac", "mai", E1, 310, 262), ("fac", "atm", E1, 380, 283),
    ("fac", "wc", E1, 35, 330), ("fac", "wc", E3, 355, 385), ("fac", "wc", E8, 530, 345),
    ("fac", "hospital", E4, 15, 125),
    ("fac", "topup", E1, 218, 150), ("fac", "topup", E1, 243, 150), ("fac", "topup", E1, 268, 150), ("fac", "topup", E1, 292, 150),
    ("fac", "topup", E3, 300, 462), ("fac", "topup", E3, 325, 462), ("fac", "topup", E3, 350, 462), ("fac", "topup", E3, 375, 462),
    ("fac", "topup", E4, 705, 528), ("fac", "topup", E4, 705, 550), ("fac", "topup", E6, 612, 330),
    ("fac", "topup", E9, 495, 288), ("fac", "topup", E9, 495, 320), ("fac", "topup", E9, 495, 368), ("fac", "topup", E9, 495, 395),
    ("fac", "deposit", E4, 700, 575), ("fac", "deposit", E6, 653, 283), ("fac", "deposit", E6, 775, 313), ("fac", "deposit", E9, 553, 320),
    ("fac", "info", E6, 601, 358), ("fac", "tickets", E6, 625, 370), ("fac", "tickets", E9, 555, 340),
    ("fac", "atm", E9, 505, 432), ("fac", "mai", E9, 530, 535), ("fac", "checkin", E9, 445, 520),
    ("fac", "sexshop", E6, 350, 540),
    ("fac", "vip", E4, 40, 420), ("fac", "vip", E7, 630, 365), ("fac", "vip", E8, 510, 400),
    ("fac", "bar", E1, 535, 245), ("fac", "bar", E1, 601, 292), ("fac", "bar", E1, 665, 322), ("fac", "bar", E3, 432, 485),
    ("fac", "bar", E4, 590, 238), ("fac", "bar", E4, 710, 328), ("fac", "bar", E4, 112, 390), ("fac", "bar", E4, 103, 452),
    ("fac", "bar", E4, 648, 530), ("fac", "bar", E6, 577, 253), ("fac", "bar", E6, 352, 290), ("fac", "bar", E6, 447, 483),
    ("fac", "bar", E6, 214, 548), ("fac", "bar", E6, 388, 560), ("fac", "bar", E7, 680, 243), ("fac", "bar", E7, 655, 400),
    ("fac", "bar", E8, 487, 437), ("fac", "bar", E8, 210, 243), ("fac", "bar", E9, 560, 215),
]

S2_MARKS = [  # food (pink), cafe (pink 49-56), fashion (black), plus Q / M markers
    ("music", "Q", F5, 190, 138), ("exp", "M", F5, 350, 265),
    ("food", 40, F1, 22, 20), ("food", 1, F1, 73, 210), ("food", 2, F1, 104, 215), ("food", 3, F1, 143, 212),
    ("food", 4, F1, 390, 95), ("food", 5, F1, 440, 108), ("food", 6, F1, 506, 122), ("food", 7, F1, 628, 150),
    ("food", 8, F1, 686, 163), ("food", 9, F1, 746, 180), ("food", 10, F2, 340, 195), ("food", 11, F2, 416, 212),
    ("food", 12, F2, 483, 227), ("food", 13, F2, 543, 240), ("food", 14, F1, 390, 280), ("food", 15, F1, 570, 298),
    ("food", 16, F1, 646, 333), ("food", 17, F1, 378, 457), ("food", 18, F1, 710, 480), ("food", 19, F1, 753, 477),
    ("food", 20, F5, 322, 113), ("food", 21, F5, 400, 122), ("food", 3, F5, 470, 75), ("food", 22, F5, 520, 100),
    ("food", 23, F5, 545, 130), ("food", 24, F5, 595, 153), ("food", 25, F5, 593, 205), ("food", 26, F5, 632, 222),
    ("food", 1, F5, 655, 272), ("food", 27, F5, 658, 323), ("food", 28, F5, 680, 355), ("food", 29, F5, 598, 378),
    ("food", 30, F5, 635, 377), ("food", 31, F5, 703, 393), ("food", 2, F5, 705, 438), ("food", 32, F8, 625, 130),
    ("food", 33, F8, 620, 162), ("food", 34, F8, 657, 113), ("food", 35, F8, 685, 170), ("food", 36, F8, 637, 238),
    ("food", 37, F8, 560, 230), ("food", 38, F8, 513, 243), ("food", 39, F8, 518, 278), ("food", 41, F5, 44, 210),
    ("food", 42, F5, 55, 240), ("food", 43, F5, 92, 232), ("food", 44, F5, 260, 272), ("food", 45, F5, 298, 283),
    ("food", 46, F5, 328, 290), ("food", 47, F5, 355, 310), ("food", 48, F1, 393, 337),
    ("food", 49, F1, 653, 473), ("food", 49, F5, 488, 105), ("food", 49, F4, 470, 208), ("food", 50, F5, 590, 410),
    ("food", 51, F5, 398, 170), ("food", 52, F1, 255, 255), ("food", 53, F5, 456, 110), ("food", 54, F1, 548, 357),
    ("food", 55, F5, 108, 195), ("food", 56, F1, 646, 515),
    ("fashion", 1, F1, 443, 300), ("fashion", 2, F1, 295, 442), ("fashion", 3, F5, 493, 153), ("fashion", 4, F8, 675, 258),
    ("fashion", 5, F9, 460, 348), ("fashion", 6, F5, 40, 170), ("fashion", 7, F5, 75, 178), ("fashion", 8, F5, 135, 183),
    ("fashion", 9, F5, 158, 188), ("fashion", 10, F5, 181, 195), ("fashion", 11, F5, 206, 200), ("fashion", 12, F5, 233, 233),
    ("fashion", 13, F5, 258, 208), ("fashion", 14, F5, 265, 240), ("fashion", 15, F5, 290, 215), ("fashion", 16, F5, 314, 222),
    ("fashion", 17, F5, 320, 255), ("fashion", 18, F5, 385, 263), ("fashion", 19, F5, 415, 270), ("fashion", 20, F5, 433, 180),
    ("fashion", 21, F5, 340, 163), ("fashion", 22, F5, 310, 158), ("fashion", 23, F5, 282, 150), ("fashion", 24, F5, 258, 130),
    ("fashion", 25, F5, 225, 138), ("fashion", 26, F5, 210, 158),
]

# ----------------------------------------------------------------------------- landmarks -> M
LM_S3 = [  # (S3 px, M px)
    ((11.5, 71.6), (716, 350)), ((22.4, 241.2), (685, 472)), ((73.6, 407.5), (701, 604)),
    ((795.2, 276.4), (1195, 632.5)), ((848.3, 287.3), (1231, 646)), ((160.0, 779.4), (710, 835)),
    ((179.2, 600.8), (740, 752.5)), ((509.9, 846.6), (905, 1017.5)), ((727.5, 862.6), (1060, 1022.5)),
    ((639.2, 785.8), (1012.5, 960)), ((455.7, 586.1), (925, 787.5)), ((323.2, 434.4), (861.5, 661.5)),
    ((414.7, 360.2), (930, 627.5)), ((473.6, 370.5), (970, 637.5)), ((754.4, 686.6), (1080, 890)),
    ((120.3, 342.3), (730, 550)), ((1054.4, 453.6), (1345, 790)),
]
LM_S2 = [
    ((181.1, 314.0), (930, 627.5)), ((257.3, 333.2), (970, 637.5)), ((702.4, 253.2), (1195, 632.5)),
    ((203.5, 626.5), (925, 787.5)), ((1041.6, 529.2), (1345, 790)), ((584.8, 804.1), (1080, 890)),
    ((511.2, 642.2), (1072.5, 820)), ((785.6, 269.0), (1231, 646)), ((41.6, 404.4), (861.5, 661.5)),
]

def solve(A, b):
    n = len(A)
    M = [row[:] + [b[i]] for i, row in enumerate(A)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(M[r][c])); M[c], M[p] = M[p], M[c]
        for r in range(n):
            if r != c:
                f = M[r][c] / M[c][c]
                M[r] = [x - f * y for x, y in zip(M[r], M[c])]
    return [M[i][n] / M[i][i] for i in range(n)]

def fit_h(pairs):
    """Least-squares homography (h33 = 1) via normal equations."""
    rows, rhs = [], []
    for (x, y), (u, v) in pairs:
        rows.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); rhs.append(u)
        rows.append([0, 0, 0, x, y, 1, -v * x, -v * y]); rhs.append(v)
    AtA = [[sum(r[i] * r[j] for r in rows) for j in range(8)] for i in range(8)]
    Atb = [sum(r[i] * b for r, b in zip(rows, rhs)) for i in range(8)]
    h = solve(AtA, Atb) + [1.0]
    return h

def apply_h(h, p):
    x, y = p
    w = h[6] * x + h[7] * y + 1
    return ((h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w)

def make_map(h, pairs, power=2.0, radius=180.0):
    """Homography + inverse-distance correction so every landmark lands exactly on its M position."""
    res = [((a), (b[0] - apply_h(h, a)[0], b[1] - apply_h(h, a)[1])) for a, b in pairs]
    def f(p):
        q = apply_h(h, p)
        wsum = dx = dy = 0.0
        for a, (rx, ry) in res:
            d = math.dist(p, a)
            if d < 1e-6:
                return (q[0] + rx, q[1] + ry)
            w = (1.0 / d ** power) * max(0.0, 1 - d / radius) ** 2
            wsum += w; dx += w * rx; dy += w * ry
        if wsum == 0:
            return q
        k = min(1.0, wsum * 400.0)  # fade correction out far from landmarks
        return (q[0] + k * dx / wsum, q[1] + k * dy / wsum)
    return f

def residuals(h, pairs):
    return [round(math.dist(apply_h(h, a), b), 1) for a, b in pairs]

H3 = fit_h(LM_S3)
H2 = fit_h(LM_S2)
MAP3 = make_map(H3, LM_S3)
MAP2 = make_map(H2, LM_S2)

# ----------------------------------------------------------------------------- M frame geometry (traced)
OUTLINE_M = [(716, 352), (780, 385), (845, 410), (905, 405), (960, 470), (1000, 510), (1100, 580), (1200, 612),
             (1290, 632), (1380, 668), (1415, 705), (1405, 760), (1380, 795), (1330, 850), (1300, 862), (1265, 900),
             (1240, 960), (1215, 1030), (1200, 1120), (1192, 1162), (1090, 1162), (1000, 1105), (950, 1060),
             (805, 1000), (750, 998), (580, 975), (525, 955), (522, 840), (525, 820), (545, 750), (580, 680),
             (615, 595), (660, 500), (690, 430)]
RAIL_M = [(745, 60), (700, 150), (650, 330), (620, 470), (545, 660), (470, 850), (420, 970), (380, 1080)]
TRAIN_M = [(485, 840), (435, 965)]
SEA_M = [(1520, 700), (1480, 740), (1425, 820), (1400, 840), (1300, 990), (1220, 1220), (1180, 1400), (1700, 1400), (1700, 700)]
CAMPING_M = [(760, 150), (880, 170), (1000, 215), (1100, 260), (1115, 470), (1020, 440), (905, 380), (800, 355), (745, 330)]
PARKING_M = [(380, 100), (650, 100), (650, 345), (560, 330), (380, 255)]
HELIPORT_M = (427, 200)
BUS_STOP_M = (470, 285)
ENTRANCES_M = [("Intrare principala (Fast Lane)", (716, 350)), ("Intrare sud-est (Fast Lane)", (1190, 1168))]

STAGE_GEOM_M = {  # centre, long-axis angle in image (deg, y down), width px, depth px, facing normal (image)
    "A": {"c": (683, 915), "ang": 26.6, "w": 230, "d": 45, "runway_tip": (710, 835)},
    "B": {"c": (1325, 700), "ang": 53.0, "w": 95, "d": 35},
    "C": {"c": (905, 1017), "ang": 23.0, "w": 180, "d": 40},
    "D": {"c": (1080, 890), "ang": 15.0, "w": 50, "d": 30},
}
ZONES_M = {
    "hype": [(1020, 930), (1110, 925), (1135, 980), (1135, 1050), (1107, 1105), (1000, 1100), (1000, 1050), (1020, 1005)],
    "amusement": [(842, 418), (905, 405), (942, 448), (930, 482), (860, 478)],
    "vip_west": [(625, 617), (688, 647), (638, 790), (572, 765)],
    "hospital": [(650, 530), (700, 550), (675, 615), (622, 595)],
    "lidl_building": [(1310, 760), (1385, 775), (1375, 820), (1300, 805)],
    "courts_basket": [(912, 612), (948, 618), (946, 642), (910, 636)],
    "courts_padel": [(952, 618), (990, 625), (988, 652), (950, 646)],
    "sand_plaza": [(880, 905), (990, 905), (995, 975), (880, 970)],
}
ROUND_PLAZAS_M = [((740, 752), 14), ((1104, 829), 24), ((1072, 820), 16), ((982, 785), 10), ((1039, 800), 10)]
ROLLER_M = ((701, 604), 17)

# ----------------------------------------------------------------------------- M -> metres
def area(poly):
    return abs(sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1]
                   for i in range(len(poly)))) / 2

ROT = math.radians(-21.2)          # makes the railway / Emil Costinescu side vertical
SCALE = math.sqrt(210000 / area(OUTLINE_M))  # metres per M pixel (site = 21 ha)
CX = sum(p[0] for p in OUTLINE_M) / len(OUTLINE_M)
CY = sum(p[1] for p in OUTLINE_M) / len(OUTLINE_M)

def to_m(p):
    x, y = p[0] - CX, p[1] - CY
    xr = x * math.cos(ROT) - y * math.sin(ROT)
    yr = x * math.sin(ROT) + y * math.cos(ROT)
    return [round(xr * SCALE, 1), round(-yr * SCALE, 1)]

def ang_m(deg_img):
    """Image-space angle (y down) -> world yaw (radians, y up)."""
    return -(math.radians(deg_img) + ROT)

def poly_m(poly):
    return [to_m(p) for p in poly]

def dedupe(items, d=4.0):
    out = []
    for it in items:
        if not any(o["kind"] == it["kind"] and o["key"] == it["key"] and math.dist(o["pos"], it["pos"]) < d for o in out):
            out.append(it)
    return out

def build():
    pts = []
    for kind, key, t, sx, sy in S3_MARKS:
        pts.append({"kind": kind, "key": key, "pos": to_m(MAP3(tile(t, (sx, sy))))})
    for kind, key, t, sx, sy in S2_MARKS:
        pts.append({"kind": kind, "key": key, "pos": to_m(MAP2(tile(t, (sx, sy))))})
    pts = dedupe(pts)
    for p in pts:
        k, key = p["kind"], p["key"]
        p["name"] = {"stage": STAGES, "music": MUSIC, "exp": EXPERIENCES, "sport": SPORTS, "partner": PARTNERS}.get(k, {}).get(key) \
            if k in ("stage", "music", "exp", "sport", "partner") else None
        if k == "food":
            p["name"] = CAFE[key] if key >= 49 else FOOD[key - 1]
            p["kind"] = "cafe" if key >= 49 else "food"
        elif k == "fashion":
            p["name"] = FASHION[key - 1]
        elif k == "fac":
            p["name"] = FACILITY_RO[key]
    stages = {}
    for k, g in STAGE_GEOM_M.items():
        stages[k] = {"name": STAGES[k], "c": to_m(g["c"]), "yaw": ang_m(g["ang"]),
                     "w": round(g["w"] * SCALE, 1), "d": round(g["d"] * SCALE, 1)}
        if "runway_tip" in g:
            stages[k]["runway_tip"] = to_m(g["runway_tip"])
    return {
        "source": "Official Beach, Please! festival map (Instagram @beachplease, 'Official map', + beach-please.ro site map)",
        "metres_per_px_M": round(SCALE, 4),
        "fit_residuals_px": {"S3": residuals(H3, LM_S3), "S2": residuals(H2, LM_S2)},
        "outline": poly_m(OUTLINE_M), "rail": poly_m(RAIL_M), "train": poly_m(TRAIN_M), "sea": poly_m(SEA_M),
        "camping": poly_m(CAMPING_M), "parking": poly_m(PARKING_M), "heliport": to_m(HELIPORT_M),
        "bus_stop": to_m(BUS_STOP_M), "entrances": [{"name": n, "pos": to_m(p)} for n, p in ENTRANCES_M],
        "stages": stages, "zones": {k: poly_m(v) for k, v in ZONES_M.items()},
        "round_plazas": [{"c": to_m(c), "r": round(r * SCALE, 1)} for c, r in ROUND_PLAZAS_M],
        "roller": {"c": to_m(ROLLER_M[0]), "r": round(ROLLER_M[1] * SCALE, 1)},
        "points": pts,
        "legend": {"stages": STAGES, "music": MUSIC, "experiences": EXPERIENCES, "sports": SPORTS,
                   "partners": PARTNERS, "food": FOOD, "cafe": CAFE, "fashion": FASHION},
    }

if __name__ == "__main__":
    print(json.dumps(build(), ensure_ascii=False))
