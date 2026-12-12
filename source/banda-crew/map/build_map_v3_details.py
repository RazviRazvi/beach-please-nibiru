# Detail pass, run right after build_map_v2.py in the same namespace:
#   real booths with brand signs, partner pavilions, facility objects, crowds of people,
#   textured ground (paving bricks / grass / sand), lamps, benches, palms, nicer trees, golden-hour light.
import bpy, bmesh, math, random
import numpy as np
from mathutils import Matrix, Vector, Euler

C_PEOPLE = coll("11 Oameni", ROOT)
C_DET = coll("12 Detalii (stalpi, banci, palmieri)", ROOT)

# ------------------------------------------------------------------ merged-mesh builder
class MB:
    def __init__(self, name, mats):
        self.name, self.mats, self.bm = name, mats, bmesh.new()
    def _place(self, verts, mi, mat):
        bmesh.ops.transform(self.bm, matrix=mat, verts=verts)
        for f in {f for v in verts for f in v.link_faces}:
            f.material_index = mi
    def box(self, frame, c, s, mi, rot=(0, 0, 0)):
        r = bmesh.ops.create_cube(self.bm, size=1)
        bmesh.ops.scale(self.bm, vec=s, verts=r["verts"])
        self._place(r["verts"], mi, frame @ Matrix.Translation(c) @ Euler(rot).to_matrix().to_4x4())
    def cyl(self, frame, c, rad, h, mi, seg=12, r2=None, rot=(0, 0, 0)):
        r = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=rad, radius2=rad if r2 is None else r2, depth=h)
        self._place(r["verts"], mi, frame @ Matrix.Translation(c) @ Euler(rot).to_matrix().to_4x4())
        for f in {f for v in r["verts"] for f in v.link_faces}: f.smooth = True
    def ico(self, frame, c, rad, mi, sub=2, scale=(1, 1, 1)):
        r = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=rad)
        bmesh.ops.scale(self.bm, vec=scale, verts=r["verts"])
        self._place(r["verts"], mi, frame @ Matrix.Translation(c))
        for f in {f for v in r["verts"] for f in v.link_faces}: f.smooth = True
    def finish(self, c):
        me = bpy.data.meshes.new(self.name); self.bm.to_mesh(me); self.bm.free()
        ob = bpy.data.objects.new(self.name, me)
        for m in self.mats: me.materials.append(m)
        c.objects.link(ob); return ob

def frame(x, y, yaw, z=0.0):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, "Z")

def sign_text(name, body, x, y, z, yaw, width, mat, h=1.0, maxsize=0.85):
    """Text on both faces of a sign board centred at (x,y,z), board facing -y local."""
    size = min(maxsize, width / max(1, 0.5 * len(body)), h * 0.8)
    fx, fy = -math.sin(yaw), math.cos(yaw)  # local +y in world
    for side, off in (("f", -1), ("b", 1)):
        yy = yaw if side == "f" else yaw + math.pi
        text(f"{name}_{side}", body, x + fx * off * 0.13, y + fy * off * 0.13, z, size, mat, C_BOOTH, yaw=yy,
             upright=True, extrude=0.01)

# ------------------------------------------------------------------ brand colours (sign background, text)
def hsh(s):
    return sum(ord(c) * (i + 7) for i, c in enumerate(s))
PALETTE = ["#E63946", "#F4A261", "#2A9D8F", "#E76F51", "#264653", "#8E44AD", "#D81B60", "#1E88E5", "#43A047",
           "#FB8C00", "#6D4C41", "#00897B", "#C2185B", "#5E35B1", "#F9A825", "#3949AB"]
BRAND = {"KFC": ("#E4002B", "#FFFFFF"), "Dominos": ("#006491", "#FFFFFF"), "Taco Bell": ("#702082", "#FFFFFF"),
         "Pizza Mafia": ("#111111", "#FFFFFF"), "Burgr Factory": ("#111111", "#FFD400"), "5 To Go": ("#FFD100", "#111111"),
         "Lotto": ("#0E8BD6", "#FFFFFF"), "Sea You Noodles": ("#0EA5E9", "#FFFFFF"), "Cartofisserie": ("#FACC15", "#111111"),
         "Pick Up Coffee": ("#4B2E1E", "#FFFFFF"), "Galactic Popcorn": ("#7C3AED", "#FFFFFF"), "Gold Baklava": ("#B8860B", "#FFFFFF"),
         "Lidl": ("#0050AA", "#FFF000"), "Lidl Store": ("#0050AA", "#FFF000"), "Coca Cola": ("#F40009", "#FFFFFF"),
         "BT": ("#0A3D91", "#FFFFFF"), "eMAG": ("#005EB8", "#FFFFFF"), "Essence": ("#F7A1C4", "#111111"),
         "GLO Hilo Join the Circle": ("#1A1A1A", "#FFFFFF"), "Sprite": ("#00A651", "#FFFFFF"), "Bump App": ("#6D28D9", "#FFFFFF"),
         "Henkel": ("#E1000F", "#FFFFFF"), "Takis": ("#5B2C83", "#FFD400"), "ASAP Romania": ("#111111", "#FFFFFF"),
         "Bumbu": ("#F97316", "#FFFFFF"), "OPPO": ("#1BA784", "#FFFFFF"), "Velo": ("#0B1F44", "#FFFFFF"),
         "Head & Shoulders + Old Spice": ("#0057B8", "#FFFFFF"), "Jagermeister": ("#0B3D2E", "#F28C28"),
         "Tuborg": ("#00843D", "#FFFFFF"), "Hama": ("#E30613", "#FFFFFF"), "Red Bull": ("#0B1C3F", "#E31B23"),
         "Kent": ("#0A2240", "#FFFFFF"), "Promotors": ("#111111", "#00FF00")}
def brand(name):
    if name in BRAND: return BRAND[name]
    return PALETTE[hsh(name) % len(PALETTE)], "#FFFFFF"
_bm = {}
def BM(hexc, emit=0.0):
    k = (hexc, emit)
    if k not in _bm: _bm[k] = M(f"Brand {hexc} {emit}", hexc, emit=emit, rough=0.45)
    return _bm[k]

m_wall = M("Perete stand", "#F4F1EA", rough=0.7)
m_wood = M("Lemn", "#B9875A", rough=0.75)
m_inside = M("Interior intunecat", "#2B2730", rough=0.8)
m_awn_w = M("Copertina alba", "#FAFAFA", rough=0.6)
m_glass = M("Sticla", "#CFE8FF", rough=0.05, alpha=0.5)
m_teal = M("Toaleta ecologica", "#1FA7A0", rough=0.5)
m_teal_roof = M("Toaleta acoperis", "#E8F4F3", rough=0.5)

# ------------------------------------------------------------------ orientation helper: face the nearest open space
I_C = next(q["pos"] for q in P if q["kind"] == "exp" and q["key"] == "I")
def facing_yaw(x, y):
    """Yaw so the booth front (-y local) faces the central plaza when near it, otherwise south."""
    dx, dy = I_C[0] - x, I_C[1] - y
    if math.hypot(dx, dy) < 120:
        return math.atan2(dx, -dy)  # local -y -> (dx,dy)
    return 0.0

obstacles = []  # (x, y, r) for keeping people out

# ------------------------------------------------------------------ food / cafe / fashion booths
def booth_real(tag, name, num, x, y, kind):
    yaw = facing_yaw(x, y)
    bg, fg = brand(name)
    mats = [m_wall, BM(bg), m_awn_w, m_inside, m_wood, M("Acoperis stand", "#3A3540", rough=0.6)]
    b = MB(f"Stand_{tag}", mats); F = frame(x, y, yaw)
    b.box(F, (0, 0, 0.1), (4.8, 3.8, 0.2), 4)                       # wooden deck
    b.box(F, (0, 0.2, 1.4), (4.4, 3.2, 2.4), 0)                     # body
    b.box(F, (0, -1.42, 1.65), (3.7, 0.08, 1.1), 3)                 # serving window
    b.box(F, (0, -1.75, 0.65), (4.4, 0.6, 1.0), 1)                  # brand counter
    b.box(F, (0, 0.2, 2.75), (4.8, 3.6, 0.3), 5)                    # roof
    for k_ in range(6):                                            # striped awning
        b.box(F, (-2.0 + k_ * 0.8, -2.2, 2.35), (0.8, 1.4, 0.06), 1 if k_ % 2 == 0 else 2, rot=(math.radians(-22), 0, 0))
    b.box(F, (0, -1.3, 3.45), (4.4, 0.2, 1.05), 1)                  # sign board
    b.box(F, (2.6, -1.0, 1.1), (0.6, 0.6, 0.9), 4)                  # crates
    ob = b.finish(C_BOOTH)
    ob["poi_kind"] = kind; ob["poi_key"] = str(num); ob["poi_name"] = name
    sx, sy = x + math.sin(yaw) * 1.3, y - math.cos(yaw) * 1.3
    sign_text(f"Firma_{tag}", name.upper(), sx, sy, 3.45, yaw, 4.2, BM(fg, 0.6))
    # number badge on the roof (reads from the top view, matches the official legend)
    cyl(f"Badge_{tag}", x, y + 0.2, 2.9, 1.15, 0.12, m_mag if kind != "fashion" else m_black, C_BOOTH, seg=24)
    text(f"Badge_{tag}_nr", str(num), x, y + 0.15, 3.03, 1.1 if num < 10 else 0.9, m_label, C_BOOTH, fnt=FONT_NUM, extrude=0.02)
    obstacles.append((x, y, 3.3))
    return yaw

booth_fronts = []
for i, p in enumerate(P):
    if p["kind"] in ("food", "cafe", "fashion"):
        yaw = booth_real(f"{p['kind']}_{p['key']:02d}_{i}", p["name"], p["key"], *p["pos"], p["kind"])
        booth_fronts.append((p["pos"][0] + math.sin(yaw) * 4.2, p["pos"][1] - math.cos(yaw) * 4.2, yaw))

# ------------------------------------------------------------------ partner pavilions
def pavilion(tag, letter, name, x, y):
    yaw = facing_yaw(x, y); bg, fg = brand(name)
    mats = [BM(bg), m_wall, m_wood, BM(fg), m_steel]
    b = MB(f"Pavilion_{tag}", mats); F = frame(x, y, yaw)
    b.box(F, (0, 0, 0.2), (9, 7, 0.4), 2)
    for sx_ in (-1, 1):
        for sy_ in (-1, 1):
            b.cyl(F, (sx_ * 4.2, sy_ * 3.2, 2.0), 0.12, 3.6, 4, seg=8)
    b.cyl(F, (0, 0, 4.6), 6.4, 2.2, 0, seg=4, r2=0.3, rot=(0, 0, math.radians(45)))   # tent roof
    b.box(F, (0, 2.5, 1.6), (8.4, 0.2, 2.6), 0)                     # back wall in brand colour
    b.box(F, (0, -1.0, 0.9), (4.5, 1.0, 1.0), 1)                    # counter
    b.box(F, (0, -4.0, 1.9), (7.5, 0.25, 1.4), 0)                   # front sign board
    b.cyl(F, (-3.6, -4.0, 0.95), 0.08, 1.9, 4, seg=6); b.cyl(F, (3.6, -4.0, 0.95), 0.08, 1.9, 4, seg=6)
    b.cyl(F, (4.6, 3.6, 4.0), 0.07, 8, 4, seg=6)                    # flag pole
    b.box(F, (5.4, 3.6, 7.2), (1.6, 0.05, 1.1), 3)                  # flag
    ob = b.finish(C_BOOTH); ob["poi_kind"] = "partner"; ob["poi_key"] = letter; ob["poi_name"] = name
    sx, sy = x + math.sin(yaw) * 4.0, y - math.cos(yaw) * 4.0
    sign_text(f"Firma_partener_{tag}", name.upper(), sx, sy, 1.9, yaw, 7.2, BM(fg, 0.6), h=1.4, maxsize=1.1)
    cyl(f"Badge_partener_{tag}", x, y, 6.85, 1.4, 0.15, m_black, C_BOOTH, seg=24)
    text(f"Badge_partener_{tag}_lit", letter, x, y - 0.05, 7.01, 1.5, m_label, C_BOOTH, fnt=FONT_NUM, extrude=0.02)
    obstacles.append((x, y, 5.8))
for i, p in enumerate(P):
    if p["kind"] == "partner":
        pavilion(f"{p['key']}_{i}", p["key"], p["name"], *p["pos"])

# ------------------------------------------------------------------ facilities as real objects
def facility(i, key, x, y):
    yaw = facing_yaw(x, y); F = frame(x, y, yaw)
    if key == "bar":
        b = MB(f"Bar_{i}", [m_mag, m_awn_w, m_steel, m_wood, m_inside])
        b.box(F, (0, 0, 0.55), (7, 2.4, 1.1), 0); b.box(F, (0, 0, 1.15), (7.2, 2.6, 0.1), 3)
        b.box(F, (0, 1.6, 1.3), (6, 0.5, 2.6), 4)
        for sx_ in (-1, 1):
            for sy_ in (-1, 1):
                b.cyl(F, (sx_ * 3.8, sy_ * 1.9, 1.6), 0.08, 3.2, 2, seg=6)
        b.box(F, (0, 0, 3.3), (8.2, 4.4, 0.25), 1)
        for k_ in range(3):
            b.cyl(F, (-3 + 3 * k_, -4.2, 0.55), 0.35, 1.1, 3, seg=10); b.cyl(F, (-3 + 3 * k_, -4.2, 1.12), 0.45, 0.05, 3, seg=12)
        b.finish(C_FAC); sign_text(f"Firma_bar_{i}", "BAR", x - math.sin(yaw) * -2.25, y + math.cos(yaw) * -2.25, 3.7, yaw, 3, M("Text bar", "#FF2DE6", emit=2), maxsize=0.9)
        obstacles.append((x, y, 4.8))
    elif key == "wc":
        b = MB(f"WC_{i}", [m_teal, m_teal_roof, m_inside])
        for k_ in range(10):
            b.box(F, (-9 + k_ * 2.0, 0, 1.15), (1.6, 1.6, 2.3), 0); b.box(F, (-9 + k_ * 2.0, 0, 2.38), (1.7, 1.7, 0.16), 1)
            b.box(F, (-9 + k_ * 2.0, -0.81, 1.0), (1.0, 0.04, 1.8), 2)
        b.finish(C_FAC); sign_text(f"Firma_wc_{i}", "WC", x, y, 3.3, yaw, 2, m_label_dk, maxsize=1.2)
        obstacles.append((x, y, 10))
    elif key in ("topup", "atm", "info"):
        col = {"topup": "#00C853", "atm": "#1E4FD8", "info": "#FFFFFF"}[key]
        b = MB(f"Chiosc_{key}_{i}", [BM(col), m_wall, m_inside])
        b.box(F, (0, 0, 1.2), (2.0, 1.8, 2.4), 0); b.box(F, (0, -0.9, 1.5), (1.4, 0.05, 0.8), 2); b.box(F, (0, 0, 2.5), (2.4, 2.2, 0.2), 1)
        b.finish(C_FAC)
        sign_text(f"Firma_{key}_{i}", {"topup": "TOP-UP", "atm": "ATM", "info": "INFO"}[key], x, y, 3.0, yaw, 2.0,
                  m_label_dk if key == "info" else m_label, maxsize=0.7)
        obstacles.append((x, y, 2))
    elif key in ("tickets", "checkin", "sexshop", "mai"):
        col = {"tickets": "#F5B8F0", "checkin": "#E040FB", "sexshop": "#FF4FA3", "mai": "#1E4FD8"}[key]
        b = MB(f"Cort_{key}_{i}", [BM(col), m_white, m_steel])
        b.box(F, (0, 0, 1.25), (6, 4, 2.5), 1); b.cyl(F, (0, 0, 3.4), 4.6, 1.8, 0, seg=4, r2=0.2, rot=(0, 0, math.radians(45)))
        if key == "mai":
            b.box(F, (6, 0, 0.8), (2, 4.6, 1.4), 1); b.box(F, (6, 0, 1.0), (2.05, 4.65, 0.35), 0)
        b.finish(C_FAC)
        sign_text(f"Firma_{key}_{i}", {"tickets": "BILETE", "checkin": "CHECK-IN", "sexshop": "LOVE BEACH", "mai": "POLIȚIA - MAI"}[key],
                  x + math.sin(yaw) * 2.05, y - math.cos(yaw) * 2.05, 1.9, yaw, 5.4, m_label_dk if key == "tickets" else m_label, maxsize=0.8)
        obstacles.append((x, y, 5))
    elif key == "deposit":
        b = MB(f"Returnare_{i}", [M("Verde reciclare", "#2E7D32", rough=0.5), m_white])
        for k_ in range(3):
            b.box(F, (-1.4 + k_ * 1.4, 0, 0.6), (1.2, 1.0, 1.2), 0); b.box(F, (-1.4 + k_ * 1.4, 0, 1.25), (1.25, 1.05, 0.1), 1)
        b.finish(C_FAC); obstacles.append((x, y, 2.5))
    elif key == "vip":
        b = MB(f"VIP_{i}", [M("VIP deck", "#9B38D9", rough=0.5), m_glass, m_wood, m_mag])
        b.box(F, (0, 0, 0.6), (12, 8, 1.2), 0)
        b.box(F, (0, 4, 1.75), (12, 0.1, 1.1), 1); b.box(F, (0, -4, 1.75), (12, 0.1, 1.1), 1)
        b.box(F, (6, 0, 1.75), (0.1, 8, 1.1), 1); b.box(F, (-6, 0, 1.75), (0.1, 8, 1.1), 1)
        for k_ in range(4):
            b.cyl(F, (-4.5 + k_ * 3, 1.5, 1.7), 0.5, 1.0, 2, seg=12)
        b.box(F, (0, 3.0, 1.8), (6, 1.0, 1.2), 3)
        b.finish(C_FAC); obstacles.append((x, y, 7))
for i, p in enumerate(P):
    if p["kind"] == "fac" and p["key"] not in ("entrance", "hospital"):
        facility(i, p["key"], *p["pos"])

# keep people out of big structures
def poly_contains(pt, poly):
    x, y = pt; c = False
    for i in range(len(poly)):
        x1, y1 = poly[i]; x2, y2 = poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-9) + x1: c = not c
    return c
EXCL_POLYS = [Z["hospital"], Z["lidl_building"], Z["vip_west"]]
stage_info = {}
for key, cp in (("A", L["stages"]["A"]["runway_tip"]), ("B", I_M), ("C", mP((935, 935)))):
    s = L["stages"][key]; cx_, cy_ = s["c"]; yaw = s["yaw"]
    ax, ay = math.cos(yaw), math.sin(yaw); fx, fy = cp[0] - cx_, cp[1] - cy_; n = math.hypot(fx, fy); fx, fy = fx / n, fy / n
    nx, ny = -ay, ax
    if nx * fx + ny * fy < 0: nx, ny = -nx, -ny
    w = s["w"] * (0.85 if key != "B" else 1.0); d = max(s["d"], 18)
    corners = [(cx_ + ax * u + nx * v, cy_ + ay * u + ny * v) for u, v in ((-w / 2, -d / 2 - 2), (w / 2, -d / 2 - 2), (w / 2, d / 2 + 1), (-w / 2, d / 2 + 1))]
    EXCL_POLYS.append(corners)
    stage_info[key] = (cx_, cy_, ax, ay, nx, ny, w, d)

grid = {}
for (ox, oy, r_) in obstacles:
    grid.setdefault((int(ox // 12), int(oy // 12)), []).append((ox, oy, r_))
def free(x, y):
    gx, gy = int(x // 12), int(y // 12)
    for i_ in (-1, 0, 1):
        for j_ in (-1, 0, 1):
            for (ox, oy, r_) in grid.get((gx + i_, gy + j_), ()):
                if (x - ox) ** 2 + (y - oy) ** 2 < r_ * r_: return False
    return not any(poly_contains((x, y), pl) for pl in EXCL_POLYS)

# ------------------------------------------------------------------ people (one merged mesh, numpy instancing)
SKIN = [M("Piele 1", "#F1C9A5"), M("Piele 2", "#D9A27B"), M("Piele 3", "#8D5A3B")]
PANTS = [M("Pantaloni denim", "#2F4A7A"), M("Pantaloni negri", "#1E1E24"), M("Pantaloni bej", "#C8B48A"), M("Pantaloni scurti", "#5B6770")]
SHIRT_COLS = ["#FFFFFF", "#111111", "#00FF00", "#FF2DE6", "#FFD400", "#2E86DE", "#E74C3C", "#F39C12", "#9B59B6", "#1ABC9C", "#F5F5DC", "#FF6F91"]
SHIRTS = [M(f"Tricou {c}", c, rough=0.7) for c in SHIRT_COLS]
HAIR = [M("Par negru", "#1B1410"), M("Par saten", "#5A3A22"), M("Par blond", "#D8B26E")]
ALLM = SKIN + PANTS + SHIRTS + HAIR
def variant(kind):
    bm_ = bmesh.new(); roles = []
    def add(r, role):
        fs = {f for v in r["verts"] for f in v.link_faces}
        for f in fs: f.material_index = role
    def bx(c, s, role):
        r = bmesh.ops.create_cube(bm_, size=1); bmesh.ops.scale(bm_, vec=s, verts=r["verts"])
        bmesh.ops.translate(bm_, vec=c, verts=r["verts"]); add(r, role)
    def head(c, role):
        r = bmesh.ops.create_icosphere(bm_, subdivisions=1, radius=0.13); bmesh.ops.translate(bm_, vec=c, verts=r["verts"]); add(r, role)
    if kind == "stand":
        bx((0, 0, 0.42), (0.32, 0.2, 0.84), 1); bx((0, 0, 1.13), (0.42, 0.24, 0.6), 2)
        bx((0.27, 0, 1.1), (0.1, 0.12, 0.58), 2); bx((-0.27, 0, 1.1), (0.1, 0.12, 0.58), 2)
        head((0, 0, 1.58), 0); bx((0, 0.02, 1.68), (0.22, 0.24, 0.08), 3)
    elif kind == "party":
        bx((0, 0, 0.42), (0.32, 0.2, 0.84), 1); bx((0, 0, 1.13), (0.42, 0.24, 0.6), 2)
        bx((0.3, 0, 1.68), (0.1, 0.12, 0.6), 0); bx((-0.3, 0, 1.68), (0.1, 0.12, 0.6), 0)
        head((0, 0, 1.58), 0); bx((0, 0.02, 1.68), (0.22, 0.24, 0.08), 3)
    elif kind == "sit":
        bx((0, -0.25, 0.1), (0.32, 0.55, 0.18), 1); bx((0, 0.05, 0.5), (0.42, 0.24, 0.6), 2)
        head((0, 0.05, 0.95), 0); bx((0, 0.07, 1.05), (0.22, 0.24, 0.08), 3)
    me_ = bpy.data.meshes.new("tmp"); bm_.to_mesh(me_); bm_.free()
    v = np.array([vv.co[:] for vv in me_.vertices], np.float32)
    faces = [list(pp.vertices) for pp in me_.polygons]; roles = np.array([pp.material_index for pp in me_.polygons])
    bpy.data.meshes.remove(me_)
    return v, faces, roles
VAR = {k: variant(k) for k in ("stand", "party", "sit")}
people = []  # (x, y, yaw, kind)
prng = random.Random(2027)

def add_person(x, y, yaw, kind="stand"):
    people.append((x, y, yaw, kind))

# stage crowds, dense at the front
for key, n_ in (("A", 6500), ("C", 3600), ("B", 2400)):
    cx_, cy_, ax, ay, nx, ny, w, d = stage_info[key]
    depth = {"A": 85, "C": 55, "B": 45}[key]
    face = math.atan2(-nx, ny)  # people look at the stage
    k_ = 0
    while k_ < n_:
        v = d / 2 + 3 + depth * prng.random() ** 1.7
        u = (prng.random() - 0.5) * w * (0.55 + 0.6 * v / (depth + d))
        if key == "A" and abs(u) < 4.5 and v < math.hypot(*(np.array(L["stages"]["A"]["runway_tip"]) - (cx_, cy_))) + 7:
            continue
        x, y = cx_ + ax * u + nx * v, cy_ + ay * u + ny * v
        k_ += 1
        if not poly_contains((x, y), L["outline"]) or not free(x, y):
            continue
        add_person(x, y, face + prng.uniform(-0.5, 0.5), "party" if prng.random() < (0.45 if v < d / 2 + 25 else 0.15) else "stand")
# hype zone and The Fool
hp = Z["hype"]; hmin = np.min(np.array(hp), 0); hmax = np.max(np.array(hp), 0)
for _ in range(2600):
    x, y = prng.uniform(hmin[0], hmax[0]), prng.uniform(hmin[1], hmax[1])
    if poly_contains((x, y), hp): add_person(x, y, prng.uniform(0, 6.28), "party" if prng.random() < 0.3 else "stand")
dc = L["stages"]["D"]["c"]
for _ in range(260):
    r_, t_ = prng.uniform(4, 13), prng.uniform(0.0, math.pi)
    add_person(dc[0] + r_ * math.cos(t_), dc[1] + r_ * math.sin(t_), math.atan2(-(math.cos(t_)), math.sin(t_)) + math.pi, "sit" if prng.random() < 0.7 else "stand")
# queues at booths / bars
for (qx, qy, yaw) in booth_fronts:
    for k_ in range(prng.randint(2, 6)):
        add_person(qx + math.sin(yaw) * k_ * 0.9 + prng.uniform(-0.6, 0.6), qy - math.cos(yaw) * k_ * 0.9 + prng.uniform(-0.6, 0.6), yaw + math.pi, "stand")
# walking on paths / sitting on lawns (sampled on the official map classes)
OUT_M = T.OUTLINE_M
ys_, xs_ = np.nonzero(ground == 4)
idx = np.random.default_rng(5).choice(len(xs_), 26000, replace=False)
n_path = 0
for j in idx:
    px_, py_ = int(xs_[j]), int(ys_[j])
    if not poly_contains((px_, py_), OUT_M): continue
    x, y = mP((px_ + np.random.rand(), py_ + np.random.rand()))
    if not free(x, y): continue
    add_person(x, y, prng.uniform(0, 6.28), "stand"); n_path += 1
    if n_path > 5200: break
ys_, xs_ = np.nonzero(ground == 2)
idx = np.random.default_rng(6).choice(len(xs_), 30000, replace=False)
n_lawn = 0
for j in idx:
    px_, py_ = int(xs_[j]), int(ys_[j])
    if not poly_contains((px_, py_), OUT_M): continue
    x, y = mP((px_, py_))
    if not free(x, y): continue
    for g_ in range(prng.randint(2, 5)):  # small groups sitting together
        add_person(x + prng.uniform(-1.2, 1.2), y + prng.uniform(-1.2, 1.2), prng.uniform(0, 6.28), "sit")
    n_lawn += 1
    if n_lawn > 420: break
# camping & entrance queues
camp = L["camping"]; cmn = np.min(np.array(camp), 0); cmx = np.max(np.array(camp), 0)
for _ in range(900):
    x, y = prng.uniform(cmn[0], cmx[0]), prng.uniform(cmn[1], cmx[1])
    if poly_contains((x, y), camp): add_person(x, y, prng.uniform(0, 6.28), "sit" if prng.random() < 0.4 else "stand")
for e in L["entrances"]:
    ex_, ey_ = e["pos"]
    ox, oy = ex_ - np.mean([q[0] for q in L["outline"]]), ey_ - np.mean([q[1] for q in L["outline"]])
    n_ = math.hypot(ox, oy); ox, oy = ox / n_, oy / n_            # direction pointing away from the site
    sx_, sy_ = -oy, ox
    for lane in range(4):
        for k_ in range(30):
            d_ = 6 + k_ * 0.85
            add_person(ex_ + ox * d_ + sx_ * (lane - 1.5) * 3.2 + prng.uniform(-0.3, 0.3),
                       ey_ + oy * d_ + sy_ * (lane - 1.5) * 3.2 + prng.uniform(-0.3, 0.3), math.atan2(ox, -oy) + math.pi, "stand")

# build the crowd mesh
verts_all, faces_all, mats_all = [], [], []
off = 0
nS, nP, nSh, nH = len(SKIN), len(PANTS), len(SHIRTS), len(HAIR)
for (x, y, yaw, kind) in people:
    v, faces, roles = VAR[kind]
    s = prng.uniform(0.9, 1.08)
    c_, s_ = math.cos(yaw), math.sin(yaw)
    vv = v * s
    vx = vv[:, 0] * c_ - vv[:, 1] * s_ + x; vy = vv[:, 0] * s_ + vv[:, 1] * c_ + y
    verts_all.append(np.stack([vx, vy, vv[:, 2]], 1))
    rm = np.array([prng.randrange(nS), nS + prng.randrange(nP), nS + nP + prng.randrange(nSh), nS + nP + nSh + prng.randrange(nH)])
    mats_all.append(rm[roles])
    faces_all.extend([[i_ + off for i_ in f] for f in faces]); off += len(v)
V = np.concatenate(verts_all)
pm = bpy.data.meshes.new("Oameni"); pm.from_pydata(V.tolist(), [], faces_all)
for m_ in ALLM: pm.materials.append(m_)
pm.polygons.foreach_set("material_index", np.concatenate(mats_all).astype(np.int32))
pm.update()
link(bpy.data.objects.new("Oameni_festival", pm), C_PEOPLE, None)

# ------------------------------------------------------------------ lamps & benches along path edges
edge = (ground == 4) & (boxf(ground == 2, 2) > 0)
lamps = []
for gy in range(0, H, 30):
    for gx in range(0, W, 30):
        sub = np.argwhere(edge[gy:gy + 30, gx:gx + 30])
        if len(sub):
            yy, xx = sub[len(sub) // 2]
            if poly_contains((gx + xx, gy + yy), OUT_M): lamps.append(mP((gx + xx, gy + yy)))
lb = MB("Stalpi_iluminat", [M("Stalp", "#2B2A30", rough=0.4, metal=0.6), M("Lampa", "#FFE8B0", emit=4)])
bb = MB("Banci", [m_wood, M("Picior banca", "#3B3B42", metal=0.5)])
for k_, (x, y) in enumerate(lamps):
    F = frame(x, y, 0)
    lb.cyl(F, (0, 0, 3.0), 0.09, 6.0, 0, seg=8); lb.box(F, (0.45, 0, 6.0), (1.0, 0.12, 0.12), 0); lb.ico(F, (0.9, 0, 5.85), 0.28, 1, sub=1)
    if k_ % 2 == 0:
        F2 = frame(x + 1.6, y, prng.uniform(0, 6.28))
        bb.box(F2, (0, 0, 0.45), (1.8, 0.5, 0.08), 0); bb.box(F2, (0, 0.24, 0.75), (1.8, 0.06, 0.5), 0)
        bb.box(F2, (-0.8, 0, 0.22), (0.08, 0.5, 0.44), 1); bb.box(F2, (0.8, 0, 0.22), (0.08, 0.5, 0.44), 1)
lb.finish(C_DET); bb.finish(C_DET)

# ------------------------------------------------------------------ palms (sand plaza, VIP boxes, hype)
pb = MB("Palmieri", [M("Trunchi palmier", "#8A6A45", rough=0.9), M("Frunze palmier", "#2F8F3A", rough=0.8)])
palm_spots = []
sp = Z["sand_plaza"]; smn = np.min(np.array(sp), 0); smx = np.max(np.array(sp), 0)
for _ in range(60):
    x, y = prng.uniform(smn[0], smx[0]), prng.uniform(smn[1], smx[1])
    if poly_contains((x, y), sp) and free(x, y): palm_spots.append((x, y))
for p in P:
    if p["kind"] == "fac" and p["key"] == "vip":
        for k_ in range(4):
            palm_spots.append((p["pos"][0] + prng.uniform(-9, 9), p["pos"][1] + prng.uniform(-9, 9)))
for (x, y) in palm_spots[:70]:
    hgt = prng.uniform(6, 9); lean = prng.uniform(-0.15, 0.15); F = frame(x, y, prng.uniform(0, 6.28))
    pb.cyl(F, (0, 0, hgt / 2), 0.25, hgt, 0, seg=7, r2=0.18, rot=(lean, 0, 0))
    top = (0, -math.sin(lean) * hgt / 2 * 2 * 0.5, hgt)
    for k_ in range(8):
        a_ = k_ * math.pi / 4
        pb.box(F, (top[0] + 1.6 * math.cos(a_), top[1] + 1.6 * math.sin(a_), hgt - 0.35), (3.4, 0.7, 0.06), 1,
               rot=(0, math.radians(18), a_))

# ------------------------------------------------------------------ nicer trees (two-tone crowns) replacing the simple ones
old = bpy.data.objects.get("Copaci_din_harta")
if old: bpy.data.objects.remove(old, do_unlink=True)
tb = MB("Copaci", [M("Coroana inchisa", "#2F7D3B", rough=0.9), M("Coroana deschisa", "#4FA24A", rough=0.9),
                   M("Coroana galbuie", "#7DB84E", rough=0.9), m_trunk])
trng = random.Random(4)
for (x, y) in tree_pts:
    s = trng.uniform(0.75, 1.4); F = frame(x, y, trng.uniform(0, 6.28))
    tb.cyl(F, (0, 0, 1.5 * s), 0.3 * s, 3.0 * s, 3, seg=6, r2=0.2 * s)
    tb.ico(F, (0, 0, 4.3 * s), 2.6 * s, trng.randrange(3), sub=2, scale=(1, 1, 0.85))
    tb.ico(F, (0.9 * s, 0.6 * s, 5.2 * s), 1.7 * s, trng.randrange(3), sub=1)
tb.finish(C_TREE)

# ------------------------------------------------------------------ ground shader: bricks on paths, grass variation, sand, kerbs
mask = np.zeros((H, W, 4), np.float32)
inside_ = al > 128
mask[..., 0] = (ground == 2) | ~inside_; mask[..., 1] = (ground == 4) & inside_; mask[..., 2] = ((ground == 5) | (ground == 1)) & inside_; mask[..., 3] = 1
for c_ in range(3):
    mask[..., c_] = boxf(mask[..., c_], 1) / 9.0
mi_ = bpy.data.images.new("teren_masca", W, H, alpha=True); mi_.pixels[:] = mask[::-1].ravel()
mi_.filepath_raw = MAP_DIR + "/ref/teren_masca.png"; mi_.file_format = "PNG"; mi_.save()
mi_.colorspace_settings.name = "Non-Color"
nt = gm.node_tree; nt.nodes.clear()
N = nt.nodes.new; Lk = nt.links.new
out = N("ShaderNodeOutputMaterial"); bsdf = N("ShaderNodeBsdfPrincipled"); Lk(bsdf.outputs[0], out.inputs[0])
bsdf.inputs["Roughness"].default_value = 0.92
tc = N("ShaderNodeTexCoord")
img = N("ShaderNodeTexImage"); img.image = mi_; img.interpolation = "Linear"; Lk(tc.outputs["UV"], img.inputs[0])
sep0 = N("ShaderNodeSeparateColor"); Lk(img.outputs["Color"], sep0.inputs[0])
class _S: pass
sep = _S(); sep.outputs = {}
for ch in ("Red", "Green", "Blue"):   # sharpen the blurred class masks into crisp edges
    mr = N("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.35; mr.inputs["From Max"].default_value = 0.65
    mr.interpolation_type = "SMOOTHSTEP"; Lk(sep0.outputs[ch], mr.inputs["Value"]); sep.outputs[ch] = mr.outputs["Result"]
def noise(scale, detail=4):
    n = N("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail
    Lk(tc.outputs["Object"], n.inputs["Vector"]); return n
def ramp(inp, c1, c2):
    r = N("ShaderNodeValToRGB"); r.color_ramp.elements[0].color = srgb(c1); r.color_ramp.elements[1].color = srgb(c2)
    Lk(inp, r.inputs[0]); return r
g1 = ramp(noise(0.03).outputs["Fac"], "#4E9E39", "#73C24F")
g2 = noise(1.5, 2)
gmix = N("ShaderNodeMix"); gmix.data_type = "RGBA"; gmix.blend_type = "MULTIPLY"; gmix.inputs["Factor"].default_value = 0.25
Lk(g1.outputs["Color"], gmix.inputs[6]); Lk(g2.outputs["Color"], gmix.inputs[7])
brick = N("ShaderNodeTexBrick"); Lk(tc.outputs["Object"], brick.inputs["Vector"])
brick.inputs["Color1"].default_value = srgb("#E4CFA3"); brick.inputs["Color2"].default_value = srgb("#D6BE91")
brick.inputs["Mortar"].default_value = srgb("#BFA77C"); brick.inputs["Scale"].default_value = 1.0
brick.inputs["Mortar Size"].default_value = 0.03; brick.inputs["Brick Width"].default_value = 1.2; brick.inputs["Row Height"].default_value = 0.6
sandc = ramp(noise(0.25).outputs["Fac"], "#EBDAB2", "#F6EAD0")
asph = ramp(noise(0.8).outputs["Fac"], "#86858F", "#A3A2AB")
def mix(a_, b_, fac):
    m = N("ShaderNodeMix"); m.data_type = "RGBA"; Lk(fac, m.inputs["Factor"]); Lk(a_, m.inputs[6]); Lk(b_, m.inputs[7]); return m
m1 = mix(asph.outputs["Color"], sandc.outputs["Color"], sep.outputs["Blue"])
m2 = mix(m1.outputs[2], brick.outputs["Color"], sep.outputs["Green"])
m3 = mix(m2.outputs[2], gmix.outputs[2], sep.outputs["Red"])
Lk(m3.outputs[2], bsdf.inputs["Base Color"])
bump = N("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.6; bump.inputs["Distance"].default_value = 0.25
hadd = N("ShaderNodeMath"); hadd.operation = "ADD"; Lk(sep.outputs["Red"], hadd.inputs[0]); Lk(brick.outputs["Fac"], hadd.inputs[1])
Lk(hadd.outputs[0], bump.inputs["Height"]); Lk(bump.outputs[0], bsdf.inputs["Normal"])

# water with waves
wn = m_water.node_tree; wb = wn.nodes["Principled BSDF"]
wnoise = wn.nodes.new("ShaderNodeTexNoise"); wnoise.inputs["Scale"].default_value = 0.4; wnoise.inputs["Detail"].default_value = 6
wbump = wn.nodes.new("ShaderNodeBump"); wbump.inputs["Strength"].default_value = 0.35
wn.links.new(wnoise.outputs["Fac"], wbump.inputs["Height"]); wn.links.new(wbump.outputs[0], wb.inputs["Normal"])

# ------------------------------------------------------------------ golden-hour light, raytracing, cameras
sun = bpy.data.objects["Soare"]; sun.data.energy = 4.2; sun.data.angle = math.radians(1.5); sun.data.color = (1.0, 0.9, 0.78)
sun.rotation_euler = (math.radians(58), 0, math.radians(-38))
sky = bpy.data.lights.new("Cer", "SUN"); sky.energy = 0.6; sky.color = (0.75, 0.85, 1.0); sky.use_shadow = False
so2 = bpy.data.objects.new("Lumina_cer", sky); so2.rotation_euler = (math.radians(20), 0, math.radians(140)); C_CAM.objects.link(so2)
sc.world.node_tree.nodes["Background"].inputs[0].default_value = srgb("#BFDCF2"); sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.8
e = sc.eevee
e.use_raytracing = True; e.use_fast_gi = True; e.use_shadows = True; e.shadow_ray_count = 2; e.shadow_step_count = 8
e.taa_render_samples = 64

def look(cam_name, loc, target, lens=35):
    cd = bpy.data.cameras.new(cam_name); cd.lens = lens; cd.clip_end = 4000
    co_ = bpy.data.objects.new(cam_name, cd); co_.location = loc; C_CAM.objects.link(co_)
    co_.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return co_
cxA, cyA, axA, ayA, nxA, nyA, wA, dA = stage_info["A"]
look("Cam_Scena_A", (cxA + nxA * 125 + axA * 40, cyA + nyA * 125 + ayA * 40, 45), (cxA + nxA * 10, cyA + nyA * 10, 6), 30)
look("Cam_Food", (I_C[0] - 60, I_C[1] - 95, 55), (I_C[0] - 5, I_C[1] + 35, 0), 28)
hcx, hcy = np.mean(np.array(Z["hype"]), 0)
look("Cam_Hype", (hcx - 90, hcy - 120, 70), (hcx, hcy, 0), 32)

# viewport: show materials & lights like the render
for win in bpy.context.window_manager.windows:
    for area in win.screen.areas:
        if area.type == "VIEW_3D":
            for spc in area.spaces:
                if spc.type == "VIEW_3D":
                    spc.shading.type = "MATERIAL"; spc.shading.use_scene_lights = True; spc.shading.use_scene_world = True
                    spc.clip_end = 6000; spc.clip_start = 0.5
result = {"objects": len(sc.objects), "people": len(people), "lamps": len(lamps), "palms": min(70, len(palm_spots)),
          "booths": len(booth_fronts)}
