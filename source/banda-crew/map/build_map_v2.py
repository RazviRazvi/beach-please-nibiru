# Beach, Please! (Nibiru, Costinesti) festival map, rebuilt in Blender from the official map.
# Ground = cleaned colour classes of the official site illustration (grass / paving / sand / sea / parking),
# 3D = stages, zones, booths, trees, facilities, pins (letters & numbers exactly as the official legend).
import bpy, bmesh, math, sys, json, random
import numpy as np
from mathutils import Vector

MAP_DIR = "/Users/alexmario/Downloads/crew-please/map"
sys.path.insert(0, MAP_DIR)
import importlib, trace_official as T
importlib.reload(T)
L = T.build()
SCENE = "BP_Harta_Nibiru"
FONT_LABEL = "/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf"
FONT_NUM = "/System/Library/Fonts/Supplemental/Arial Black.ttf"

# ------------------------------------------------------------------ scene (own scene only)
sc = bpy.data.scenes.get(SCENE)
if sc:
    for ob in list(sc.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    def _drop(c):
        for ch in list(c.children):
            _drop(ch); bpy.data.collections.remove(ch)
    _drop(sc.collection)
else:
    sc = bpy.data.scenes.new(SCENE)
bpy.context.window.scene = sc
for blk in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.images):
    for d in list(blk):
        if d.users == 0:
            blk.remove(d)

def coll(name, parent=None):
    c = bpy.data.collections.new(name); (parent or sc.collection).children.link(c); return c
ROOT = coll("Harta Beach Please - Nibiru")
C_GROUND = coll("01 Teren (din harta oficiala)", ROOT)
C_STAGE = coll("02 Scene", ROOT)
C_ZONE = coll("03 Zone & experiente", ROOT)
C_BOOTH = coll("04 Standuri (food, fashion, cafe)", ROOT)
C_PIN = coll("05 Pini harta", ROOT)
C_FAC = coll("06 Facilitati", ROOT)
C_TREE = coll("07 Copaci", ROOT)
C_LBL = coll("08 Etichete", ROOT)
C_CAM = coll("09 Camere & lumini", ROOT)
C_REF = coll("10 Referinta oficiala (ascuns)", ROOT)

# ------------------------------------------------------------------ helpers
def srgb(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c] + [1]
_m = {}
def M(name, hx, emit=0.0, rough=0.6, metal=0.0, alpha=1.0):
    if name in _m: return _m[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(hx); b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = srgb(hx); b.inputs["Emission Strength"].default_value = emit
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    m.diffuse_color = srgb(hx); _m[name] = m; return m

def link(ob, c, mat):
    c.objects.link(ob)
    if mat is not None:
        for mm in (mat if isinstance(mat, (list, tuple)) else [mat]):
            ob.data.materials.append(mm)
    return ob

def box(name, x, y, z0, sx, sy, sz, mat, c, yaw=0.0, bevel=0.0):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); ob.location = (x, y, z0 + sz / 2); ob.rotation_euler = (0, 0, yaw)
    if bevel:
        md = ob.modifiers.new("bevel", "BEVEL"); md.width = bevel; md.segments = 2
    return link(ob, c, mat)

def cyl(name, x, y, z0, r, h, mat, c, seg=24, r2=None, yaw=0.0):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); ob.location = (x, y, z0 + h / 2); ob.rotation_euler = (0, 0, yaw)
    return link(ob, c, mat)

def sphere(name, x, y, z, r, mat, c, ico=0, half=False):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    if ico:
        bmesh.ops.create_icosphere(bm, subdivisions=ico, radius=r)
    else:
        bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=r)
    if half:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context="VERTS")
    bm.to_mesh(me); bm.free()
    if not ico:
        for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); ob.location = (x, y, z)
    return link(ob, c, mat)

def slab(name, pts, z0, h, mat, c):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new((p[0], p[1], z0)) for p in pts]
    f = bm.faces.new(vs); bmesh.ops.recalc_face_normals(bm, faces=[f])
    if f.normal.z < 0: f.normal_flip()
    if h > 0:
        r = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, 0, h), verts=[e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free()
    return link(bpy.data.objects.new(name, me), c, mat)

def tube(name, pts, radius, mat, c, cyclic=False, z=None):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = radius; cu.bevel_resolution = 2
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (p[0], p[1], p[2] if len(p) > 2 else (z or 0), 1)
    sp.use_cyclic_u = cyclic
    return link(bpy.data.objects.new(name, cu), c, mat)

_f = {}
def font(p):
    if p not in _f: _f[p] = bpy.data.fonts.load(p, check_existing=True)
    return _f[p]
def text(name, body, x, y, z, size, mat, c=None, yaw=0.0, fnt=FONT_LABEL, extrude=0.1, upright=False, align="CENTER"):
    cu = bpy.data.curves.new(name, "FONT"); cu.body = body; cu.font = font(fnt); cu.size = size
    cu.align_x = align; cu.align_y = "CENTER"; cu.extrude = extrude
    ob = bpy.data.objects.new(name, cu); ob.location = (x, y, z)
    ob.rotation_euler = (math.radians(90), 0, yaw) if upright else (0, 0, yaw)
    return link(ob, c or C_LBL, mat)

def rot(px, py, a):
    return px * math.cos(a) - py * math.sin(a), px * math.sin(a) + py * math.cos(a)

def mP(p):  # M pixel -> world metres
    return T.to_m(p)

# ------------------------------------------------------------------ palette
GRASS, FIELD, PAVE, SAND, SEA, ASPH = "#5DB345", "#8DC463", "#E6D2A8", "#F1E4C4", "#2EA6DE", "#9C9BA5"
m_white = M("Alb", "#FFFFFF", rough=0.4)
m_black = M("Negru", "#111015", rough=0.4)
m_dark = M("Structura", "#24202C", rough=0.5)
m_steel = M("Otel", "#9A97A6", rough=0.35, metal=0.7)
m_mag = M("Magenta BP", "#D21BE0", emit=0.35, rough=0.4)
m_mag_roof = M("Acoperis mov", "#A62BD6", rough=0.5)
m_blue_roof = M("Acoperis albastru", "#2F7FD8", rough=0.5)
m_green_roof = M("Acoperis verde", "#79C25A", rough=0.6)
m_bp_green = M("Verde BP", "#00FF00", emit=2.0)
m_led_g = M("LED verde", "#00FF00", emit=6)
m_led_m = M("LED magenta", "#FF2DE6", emit=6)
m_led_w = M("LED alb", "#FFFFFF", emit=4)
m_orange = M("Portocaliu", "#F0815A", rough=0.6)
m_court_b = M("Teren baschet", "#E8915B", rough=0.6)
m_court_p = M("Teren padel", "#2C6ED6", rough=0.6)
m_hype = M("Hype podea", "#1D1830", rough=0.6)
m_pink = M("Roz pal", "#E7B8F2", rough=0.6)
m_tree = M("Coroana", "#3E9A47", rough=0.9)
m_tree2 = M("Coroana 2", "#5DB04E", rough=0.9)
m_trunk = M("Trunchi", "#6B4B33", rough=0.9)
m_water = M("Apa", "#1E9BD7", rough=0.08)
m_rail = M("Sina", "#7C6A55", rough=0.7)
m_fence = M("Gard", "#3A3542", rough=0.5)
m_label = M("Eticheta alba", "#FFFFFF", emit=1.2)
m_label_dk = M("Eticheta inchisa", "#1C1A22")
m_yellow = M("Galben", "#FFD21F", emit=0.4)
m_red = M("Rosu", "#FF3B3B", emit=0.4)

# ------------------------------------------------------------------ ground texture from the official map classes
ref = bpy.data.images.load(MAP_DIR + "/ref/festival-map-2026.png", check_existing=True)
W, H = ref.size
a = np.array(ref.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1]
r, g, b, al = [a[..., i] * 255 for i in range(4)]
cls = np.zeros((H, W), np.uint8)
mx = np.maximum(np.maximum(r, g), b)
rules = [((al > 128) & (b > r + 40) & (b >= g - 10), 1), ((al > 128) & (g > r + 30) & (g > b + 40) & (g > 175), 2),
         ((al > 128) & (g > r + 10) & (g > b + 15) & (g <= 175), 3), ((al > 128) & (r > 200) & (g > 185) & (b > 140) & (r - b > 12), 4),
         ((al > 128) & (r > 235) & (g > 235) & (b > 220), 5), ((al > 128) & (abs(r - g) < 10) & (abs(g - b) < 12) & (r > 140) & (r < 232), 6),
         ((al > 128) & (r > g + 45) & (b > g + 45), 7), ((al > 128) & (mx < 90), 8)]
for m_, k in rules:
    cls[m_ & (cls == 0)] = k
cls[(al > 128) & (cls == 0)] = 4          # anything else inside the drawing -> paving
_sea = cls == 1
_c = np.cumsum(np.cumsum(np.pad(_sea.astype(np.float32), ((16, 15), (16, 15))), 0), 1)
_d = (_c[31:, 31:] - _c[:-31, 31:] - _c[31:, :-31] + _c[:-31, :-31]) / 961.0
cls[_sea & (_d < 0.6)] = 4                 # small blue patches are stall roofs, not sea
tree_mask = cls == 3
# ground classes: trees/structures sit on paving or grass; decide by neighbourhood
def boxf(m, k):
    c = np.cumsum(np.cumsum(np.pad(m.astype(np.float32), ((k + 1, k), (k + 1, k))), 0), 1)
    return (c[2 * k + 1:, 2 * k + 1:] - c[:-2 * k - 1, 2 * k + 1:] - c[2 * k + 1:, :-2 * k - 1] + c[:-2 * k - 1, :-2 * k - 1])
ground = cls.copy()
ground[np.isin(cls, (7, 8))] = 4
gscore = boxf(cls == 2, 4); pscore = boxf(cls == 4, 4)
ground[cls == 3] = np.where(gscore[cls == 3] >= pscore[cls == 3], 2, 4)
# majority clean-up of speckles
cands = [1, 2, 4, 5, 6]
scores = np.stack([boxf(ground == k, 2) for k in cands])
inside = al > 128
ground[inside] = np.array(cands, np.uint8)[np.argmax(scores, 0)][inside]
pal = {0: FIELD, 1: SEA, 2: GRASS, 4: PAVE, 5: SAND, 6: ASPH}
rgb = np.zeros((H, W, 3), np.float32)
def hx(h): h = h.lstrip("#"); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
for k, h in pal.items():
    rgb[ground == k] = hx(h)
rgb[~inside] = hx(FIELD)
# soft edges
for _ in range(2):
    rgb = np.stack([boxf(rgb[..., i], 1) / 9.0 for i in range(3)], -1)
gi = bpy.data.images.new("teren_clase", W, H, alpha=False)
gi.pixels[:] = np.concatenate([rgb, np.ones((H, W, 1), np.float32)], -1)[::-1].ravel()
gi.filepath_raw = MAP_DIR + "/ref/teren_clase.png"; gi.file_format = "PNG"; gi.save()

# textured ground plane in world metres
corners = [mP((0, H)), mP((W, H)), mP((W, 0)), mP((0, 0))]
me = bpy.data.meshes.new("Teren"); me.from_pydata([(p[0], p[1], 0) for p in corners], [], [(0, 1, 2, 3)])
uv = me.uv_layers.new(name="UV")
for i, (u, v) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
    uv.data[i].uv = (u, v)
gm = bpy.data.materials.new("Teren harta"); gm.use_nodes = True
nt = gm.node_tree; bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.95
tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = gi; tx.interpolation = "Linear"
nt.links.new(tx.outputs["Color"], bsdf.inputs["Base Color"])
link(bpy.data.objects.new("Teren_harta_oficiala", me), C_GROUND, gm)
big = 1600
slab("Teren_exterior", [(-big, -big), (big, -big), (big, big), (-big, big)], -0.3, 0.2, M("Camp", FIELD, rough=1), C_GROUND)
# sea (glossy water on top of the texture) + open sea beyond the drawing
sea = [mP(p) for p in T.SEA_M]
slab("Marea_Neagra", sea, 0.05, 0.05, m_water, C_GROUND)
ex = [mP(p) for p in [(1480, 740), (1700, 600), (2600, 900), (2600, 2000), (1180, 1400), (1220, 1220), (1300, 990), (1400, 840)]]
slab("Marea_larg", ex, 0.05, 0.05, m_water, C_GROUND)

# reference image plane (hidden from render) for checking alignment in the viewport
rme = bpy.data.meshes.new("Ref_oficial"); rme.from_pydata([(p[0], p[1], 0.02) for p in corners], [], [(0, 1, 2, 3)])
ruv = rme.uv_layers.new(name="UV")
for i, (u, v) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): ruv.data[i].uv = (u, v)
rm = bpy.data.materials.new("Ref oficial"); rm.use_nodes = True
rt = rm.node_tree.nodes.new("ShaderNodeTexImage"); rt.image = ref
rm.node_tree.links.new(rt.outputs["Color"], rm.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
ro = link(bpy.data.objects.new("Referinta_harta_oficiala", rme), C_REF, rm)
ro.hide_render = True; ro.hide_viewport = True

# fence, railway, train
tube("Gard_festival", [(*p, 1.0) for p in L["outline"]], 0.35, m_fence, C_GROUND, cyclic=True)
rail = L["rail"]
for off in (-1.6, 1.6, 5.6, 8.8):
    pts = []
    for i, p in enumerate(rail):
        q = rail[min(i + 1, len(rail) - 1)]; o = rail[max(i - 1, 0)]
        dx, dy = q[0] - o[0], q[1] - o[1]; n = math.hypot(dx, dy) or 1
        pts.append((p[0] - dy / n * off, p[1] + dx / n * off, 0.25))
    tube(f"Cale_ferata_{off}", pts, 0.18, m_rail, C_GROUND)
t0, t1 = L["train"]
ta = math.atan2(t1[1] - t0[1], t1[0] - t0[0])
for i in range(5):
    f = (i + 0.5) / 5
    box(f"Tren_vagon_{i}", t0[0] + (t1[0] - t0[0]) * f, t0[1] + (t1[1] - t0[1]) * f, 0.6, 22, 3.2, 3.8,
        M("Tren", "#F2F2F5", rough=0.3), C_GROUND, ta, bevel=0.5)

# ------------------------------------------------------------------ stages
def crowd_dir(c, target):
    dx, dy = target[0] - c[0], target[1] - c[1]; n = math.hypot(dx, dy); return dx / n, dy / n

def stage(key, title, roof_mat, screen_mat, crowd_pt, runway=None, scale_w=0.8):
    s = L["stages"][key]; cx, cy = s["c"]; yaw = s["yaw"]; w = s["w"] * scale_w; d = max(s["d"], 18)
    fx, fy = crowd_dir((cx, cy), crowd_pt)
    # local frame: +x along stage, +y towards crowd
    ax, ay = math.cos(yaw), math.sin(yaw)
    if ax * fy - ay * fx < 0:  # make (axis, front) right-handed
        yaw += math.pi; ax, ay = -ax, -ay
    front = (-ay, ax)
    if front[0] * fx + front[1] * fy < 0:
        yaw += math.pi; ax, ay = -ax, -ay; front = (-ay, ax)
    c = bpy.data.collections.new(title); C_STAGE.children.link(c)
    def P(u, v): return cx + ax * u + front[0] * v, cy + ay * u + front[1] * v
    core = w * 0.5
    box(f"{key}_platforma", *P(0, 0), 0, core, d, 2.5, m_dark, c, yaw, bevel=0.3)
    box(f"{key}_perete_spate", *P(0, -d / 2 + 1), 2.5, core, 2, 17, m_black, c, yaw)
    box(f"{key}_ecran", *P(0, -d / 2 + 2.1), 5, core * 0.7, 0.3, 10, screen_mat, c, yaw)
    for sgn in (-1, 1):
        box(f"{key}_aripa_{sgn}", *P(sgn * (core / 2 + (w - core) / 4), -d / 4), 0, (w - core) / 2, d / 2, 1.2, m_dark, c, yaw)
        box(f"{key}_ecran_lat_{sgn}", *P(sgn * (core / 2 + 5), -d / 2 + 3), 3, 8, 0.6, 12, m_led_m, c, yaw)
        box(f"{key}_turn_{sgn}", *P(sgn * (w / 2 - 3), -d / 4), 0, 4, 4, 14, m_steel, c, yaw)
        box(f"{key}_banda_LED_{sgn}", *P(sgn * (core / 2 + (w - core) / 4), d / 4 - d / 2 + 0.5), 1.2, (w - core) / 2 - 4, 0.5, 1.6, screen_mat, c, yaw)
    box(f"{key}_acoperis", *P(0, -1), 21, core + 4, d + 2, 1.5, roof_mat, c, yaw, bevel=0.3)
    for sx_ in (-1, 1):
        for sy_ in (-1, 1):
            box(f"{key}_stalp_{sx_}{sy_}", *P(sx_ * core / 2, sy_ * (d / 2 - 1) - 1), 2.5, 1.2, 1.2, 18.5, m_steel, c, yaw)
    if runway:
        tx, ty = runway; L_ = math.hypot(tx - cx, ty - cy) - d / 2
        box(f"{key}_catwalk", *P(0, d / 2 + L_ / 2), 0, 6, L_, 1.6, m_dark, c, yaw)
        cyl(f"{key}_catwalk_cap", tx, ty, 0, 7, 1.6, m_dark, c)
        cyl(f"{key}_catwalk_led", tx, ty, 1.6, 5.5, 0.15, m_led_g, c)
    text(f"Lbl_{key}", title, *P(0, -1), 22.6, max(4.5, min(core * 0.09, 7.5)), m_label, c, yaw, extrude=0.2)
    return c

I_M = mP((1104, 829))
stage("A", "BEACH, PLEASE! STAGE", m_mag_roof, m_led_g, L["stages"]["A"]["runway_tip"], runway=L["stages"]["A"]["runway_tip"], scale_w=0.85)
stage("B", "ESSENCE STAGE", m_green_roof, m_led_m, I_M, scale_w=1.0)
stage("C", "NIBIRU ARENA", m_green_roof, m_led_g, mP((935, 935)), scale_w=0.85)
dS = L["stages"]["D"]
cD = bpy.data.collections.new("THE FOOL STAND-UP COMEDY"); C_STAGE.children.link(cD)
for i, rr in enumerate((14, 11, 8)):
    ring = [(dS["c"][0] + rr * math.cos(t), dS["c"][1] + rr * math.sin(t), 0.6 + i * 0.6) for t in np.linspace(-0.2, math.pi + 0.2, 24)]
    tube(f"D_amfiteatru_{i}", ring, 0.9, m_dark if i % 2 else m_green_roof, cD)
box("D_scena", dS["c"][0], dS["c"][1] - 3, 0, 10, 6, 1.4, m_dark, cD)
text("Lbl_D", "THE FOOL\nSTAND-UP", dS["c"][0], dS["c"][1] + 4, 3.2, 3.2, m_label, cD)

# ------------------------------------------------------------------ zones
Z = L["zones"]
slab("Hype_zona", Z["hype"], 0, 0.4, m_hype, C_ZONE)
hc = np.mean(np.array(Z["hype"]), 0)
sphere("Hype_dom", *mP((1018, 945)), 0.4, 6.5, M("Dom verde", "#43D16A", rough=0.4), C_ZONE, ico=2, half=True).modifiers.new("w", "WIREFRAME").thickness = 0.3
box("Hype_scena", hc[0] + 6, hc[1] - 6, 0.4, 26, 10, 7, m_dark, C_ZONE, math.radians(-8), bevel=0.3)
box("Hype_ecran", hc[0] + 6, hc[1] - 0.8, 2, 22, 0.4, 5, m_led_m, C_ZONE, math.radians(-8))
for i in range(6):
    box(f"Hype_dale_{i}", hc[0] - 22 + i * 4, hc[1] - 26 + (i % 2) * 3, 0.4, 3.6, 3.6, 0.15, m_led_g if i % 2 else m_white, C_ZONE)
text("Lbl_Hype", "hype", hc[0] + 6, hc[1] + 10, 0.6, 9, m_label, C_ZONE, fnt=FONT_NUM)

slab("Amusement_park_podea", Z["amusement"], 0, 0.3, m_hype, C_ZONE)
ac = np.mean(np.array(Z["amusement"]), 0)
for i, (dx, dy, rr) in enumerate([(-14, 2, 7), (8, 6, 6), (0, -10, 5)]):
    cyl(f"Carusel_{i}", ac[0] + dx, ac[1] + dy, 0.3, rr, 1.2, m_mag, C_ZONE, seg=20)
    cyl(f"Carusel_{i}_cupola", ac[0] + dx, ac[1] + dy, 4.5, rr, 2.5, m_pink, C_ZONE, seg=20, r2=0.6)
    cyl(f"Carusel_{i}_ax", ac[0] + dx, ac[1] + dy, 1.5, 0.4, 3, m_steel, C_ZONE)

slab("VIP_vest", Z["vip_west"], 0, 2.2, M("VIP mov", "#9B38D9", rough=0.5), C_ZONE)
vc = np.mean(np.array(Z["vip_west"]), 0)
text("Lbl_VIP_vest", "VIP", vc[0], vc[1], 2.3, 9, m_label, C_ZONE, yaw=math.radians(68))
slab("Spital", Z["hospital"], 0, 5, M("Spital", "#B44BE6", rough=0.5), C_ZONE)
hpc = np.mean(np.array(Z["hospital"]), 0)
box("Spital_cruce_a", hpc[0], hpc[1], 5, 12, 3.5, 0.3, m_white, C_ZONE); box("Spital_cruce_b", hpc[0], hpc[1], 5, 3.5, 12, 0.3, m_white, C_ZONE)
slab("Lidl_cladire", Z["lidl_building"], 0, 6, m_green_roof, C_ZONE)
lc = np.mean(np.array(Z["lidl_building"]), 0)
cyl("Lidl_logo", lc[0], lc[1], 6, 9, 0.3, M("Lidl galben", "#FFE000"), C_ZONE, seg=4, yaw=math.radians(45))
text("Lbl_Lidl", "LIDL", lc[0], lc[1], 6.4, 5, M("Lidl albastru", "#0050AA"), C_ZONE, fnt=FONT_NUM)
slab("Teren_baschet", Z["courts_basket"], 0, 0.2, m_court_b, C_ZONE)
slab("Teren_padel", Z["courts_padel"], 0, 0.2, m_court_p, C_ZONE)
slab("Plaja_palmieri_plaza", Z["sand_plaza"], 0, 0.08, M("Nisip plaza", "#E9D6A6"), C_ZONE)
rc, rr = L["roller"]["c"], L["roller"]["r"]
cyl("Roller_rink", rc[0], rc[1], 0, rr, 0.4, m_orange, C_ZONE, seg=48)
cyl("Roller_rink_interior", rc[0], rc[1], 0.4, rr - 1.5, 0.05, M("Pista roller", "#F6A17E"), C_ZONE, seg=48)
for i, pz in enumerate(L["round_plazas"]):
    cyl(f"Plaza_rotunda_{i}", pz["c"][0], pz["c"][1], 0, pz["r"], 0.1, M("Piatra plaza", "#E2CFA4"), C_ZONE, seg=48)
# Nibiru Space Theatre dome (I)
sphere("Space_Theatre_dom", *mP((1072, 820)), 0, 11, M("Dom teatru", "#8E3FD9", rough=0.3), C_ZONE, ico=2, half=True)
sphere("Space_Theatre_dom_wire", *mP((1072, 820)), 0, 11.15, m_white, C_ZONE, ico=2, half=True).modifiers.new("w", "WIREFRAME").thickness = 0.18
for i, p in enumerate([(982, 785), (1039, 800)]):
    sphere(f"Dom_mic_{i}", *mP(p), 0, 5, M("Dom mic", "#7B3BC9", rough=0.3), C_ZONE, ico=2, half=True)

# ziplines (Lidl Tower and east line)
for name, a_, b_ in [("Tiroliana_Lidl_Tower", (861.5, 661.5), (925, 787.5)), ("Tiroliana_est", (1231, 646), (1295, 850))]:
    pa, pb = mP(a_), mP(b_)
    box(f"{name}_turn", pa[0], pa[1], 0, 3, 3, 24, m_steel, C_ZONE)
    box(f"{name}_platforma", pa[0], pa[1], 22, 5, 5, 0.6, m_mag, C_ZONE)
    box(f"{name}_sosire", pb[0], pb[1], 0, 3, 3, 5, m_steel, C_ZONE)
    tube(f"{name}_cablu", [(pa[0], pa[1], 23), (pb[0], pb[1], 5)], 0.12, m_black, C_ZONE)

# Ferris wheel (H) and Dinner in the Sky (G)
def ferris(x, y, R=13):
    c = bpy.data.collections.new("Ferris Wheel"); C_ZONE.children.link(c)
    hub = (x, y, R + 3); n = 40
    ring = [(x + R * math.cos(2 * math.pi * k / n), y, hub[2] + R * math.sin(2 * math.pi * k / n)) for k in range(n)]
    tube("Roata_cerc", ring, 0.35, m_mag, c, cyclic=True)
    for k in range(12):
        t = 2 * math.pi * k / 12
        tube(f"Roata_spita_{k}", [hub, (x + R * math.cos(t), y, hub[2] + R * math.sin(t))], 0.1, m_steel, c)
        box(f"Roata_cabina_{k}", x + R * math.cos(t), y, hub[2] + R * math.sin(t) - 2.2, 1.8, 1.8, 2, m_yellow if k % 2 else m_led_m, c, bevel=0.3)
    for sx_ in (-1, 1):
        tube(f"Roata_picior_{sx_}", [hub, (x + sx_ * 7, y, 0)], 0.35, m_steel, c)
ferris(*[p for p in next(q["pos"] for q in L["points"] if q["kind"] == "exp" and q["key"] == "H")])
gx, gy = next(q["pos"] for q in L["points"] if q["kind"] == "exp" and q["key"] == "G")
box("DinnerSky_macara", gx - 9, gy, 0, 2, 2, 40, m_yellow, C_ZONE)
tube("DinnerSky_brat", [(gx - 9, gy, 40), (gx, gy, 38)], 0.3, m_yellow, C_ZONE)
box("DinnerSky_masa", gx, gy, 30, 10, 5, 1.2, m_mag, C_ZONE, bevel=0.2)
for k in range(3):
    tube(f"DinnerSky_cablu_{k}", [(gx, gy, 38), (gx - 4 + 4 * k, gy, 31)], 0.06, m_black, C_ZONE)

# camping, parking, heliport, buses
camp = L["camping"]
cmin = np.min(np.array(camp), 0); cmax = np.max(np.array(camp), 0)
def inside_poly(pt, poly):
    x, y = pt; c = False
    for i in range(len(poly)):
        x1, y1 = poly[i]; x2, y2 = poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c
tent_m = [M("Cort mov", "#B04BE0"), M("Cort alb", "#F2F0F6"), M("Cort verde", "#3FB15A")]
k = 0
for yy in np.arange(cmin[1] + 8, cmax[1] - 8, 7.0):
    for xx in np.arange(cmin[0] + 8, cmax[0] - 8, 6.0):
        if inside_poly((xx, yy), camp) and random.Random(k).random() < 0.75:
            cyl(f"Cort_{k:04d}", xx, yy, 0, 2.2, 2.2, tent_m[k % 3], C_ZONE, seg=4, r2=0.1, yaw=math.radians(45 - 21.2))
        k += 1
hx_, hy_ = L["heliport"]
cyl("Heliport", hx_, hy_, 0, 14, 0.2, M("Heliport", "#5E5D66"), C_ZONE, seg=48)
text("Lbl_H", "H", hx_, hy_, 0.25, 14, m_white, C_ZONE, fnt=FONT_NUM)
bx, by = L["bus_stop"]
for i in range(4):
    box(f"Autobuz_{i}", bx + i * 5, by - i * 2, 0, 3, 12, 3.4, M("Autobuz", "#1D2A5A"), C_ZONE, math.radians(30), bevel=0.3)
rng = random.Random(3)
park = L["parking"]; pmin = np.min(np.array(park), 0); pmax = np.max(np.array(park), 0)
car_m = [M("Masina gri", "#C9CBD3"), M("Masina neagra", "#2A2D35"), M("Masina verde", "#3FA34D")]
for i in range(220):
    p = (rng.uniform(pmin[0], pmax[0]), rng.uniform(pmin[1], pmax[1]))
    if inside_poly(p, park):
        box(f"Masina_{i:03d}", p[0], p[1], 0, 2, 4.4, 1.5, car_m[i % 3], C_ZONE, math.radians(-21.2 + 90 * (i % 2 == 0)), bevel=0.4)

# ------------------------------------------------------------------ booths (food / cafe / fashion) + pins
P = L["points"]
def booth(name, x, y, roof):
    box(f"{name}_stand", x, y, 0, 4.2, 3.2, 2.6, m_white, C_BOOTH, math.radians(-21.2), bevel=0.15)
    box(f"{name}_acoperis", x, y, 2.6, 4.8, 3.8, 0.45, roof, C_BOOTH, math.radians(-21.2), bevel=0.1)

PIN_STYLE = {  # kind -> (disc material, ring material, text material, radius, height)
    "stage": (m_mag, m_white, m_label, 5.5, 26), "music": (m_mag, m_white, m_label, 3.6, 11),
    "exp": (m_mag, m_white, m_label, 3.8, 12), "sport": (m_mag, m_white, m_label, 3.8, 9),
    "partner": (m_black, m_white, m_label, 3.4, 9), "food": (m_mag, m_white, m_label, 3.1, 7),
    "cafe": (m_mag, m_white, m_label, 3.1, 7), "fashion": (m_black, m_white, m_label, 2.9, 6.5),
}
FAC_STYLE = {"bar": ("#D21BE0", "BAR"), "wc": ("#111015", "WC"), "topup": ("#FFFFFF", "$"), "atm": ("#D21BE0", "ATM"),
             "mai": ("#1E4FD8", "MAI"), "info": ("#FFFFFF", "i"), "deposit": ("#FFFFFF", "R"), "tickets": ("#FFFFFF", "BILETE"),
             "checkin": ("#D21BE0", "CHECK-IN"), "hospital": ("#D21BE0", "+"), "sexshop": ("#FF4FA3", "<3"),
             "vip": ("#111015", "VIP"), "entrance": ("#111015", "->")}

def pin(name, x, y, label, disc, ring, tmat, R, h, small_font=False):
    cyl(f"{name}_tija", x, y, 0, 0.15, h, m_white, C_PIN, seg=8)
    cyl(f"{name}_inel", x, y, h - 0.05, R + 0.45, 0.5, ring, C_PIN, seg=32)
    cyl(f"{name}_disc", x, y, h, R, 0.55, disc, C_PIN, seg=32)
    sz = R * (1.15 if len(str(label)) == 1 else 0.95 if len(str(label)) == 2 else 0.62)
    text(f"{name}_txt", str(label), x, y - 0.05, h + 0.57, sz, tmat, C_PIN, fnt=FONT_NUM, extrude=0.03)

DETAILED = globals().get("DETAILED", True)   # v3 builds real booths, partner pavilions and facility objects
for i, p in enumerate(P):
    x, y = p["pos"]; k = p["kind"]
    if DETAILED and k in ("food", "cafe", "fashion", "partner"):
        continue
    if k in ("food", "cafe"):
        booth(f"Food_{p['key']:02d}_{i}", x, y, m_mag_roof)
    elif k == "fashion":
        booth(f"Fashion_{p['key']:02d}_{i}", x, y, m_blue_roof)
    if k in PIN_STYLE:
        d_, r_, t_, R, h = PIN_STYLE[k]
        nm = {"stage": "Scena", "music": "Muzica", "exp": "Exp", "sport": "Sport", "partner": "Partener",
              "food": "Food", "cafe": "Cafe", "fashion": "Fashion"}[k]
        ob_name = f"Pin_{nm}_{p['key']}_{i}"
        pin(ob_name, x, y, p["key"], d_, r_, t_, R, h)
        disc = bpy.data.objects[f"{ob_name}_disc"]
        disc["poi_kind"] = k; disc["poi_key"] = str(p["key"]); disc["poi_name"] = p["name"] or ""
    elif k == "fac":
        col, glyph = FAC_STYLE[p["key"]]
        dm = M(f"Fac {p['key']}", col, emit=0.3 if col != "#111015" else 0, rough=0.4)
        tm = m_label_dk if col == "#FFFFFF" else m_label
        R = 1.9 if len(glyph) <= 3 else 2.6
        pin(f"Fac_{p['key']}_{i}", x, y, glyph, dm, m_white if col != "#FFFFFF" else m_black, tm, R, 7.5 if DETAILED else 5)

# entrances (gate arches)
for i, e in enumerate(L["entrances"]):
    x, y = e["pos"]
    for s_ in (-1, 1):
        box(f"Intrare_{i}_stalp_{s_}", x + s_ * 7, y, 0, 1.6, 1.6, 9, m_black, C_FAC)
    box(f"Intrare_{i}_arc", x, y, 9, 16, 2, 2.2, m_bp_green, C_FAC, bevel=0.2)
    text(f"Lbl_Intrare_{i}", "INTRARE", x, y + (9 if i == 0 else -9), 0.3, 5, m_label_dk)

# ------------------------------------------------------------------ trees from the official map's tree pixels
dens = boxf(tree_mask, 3) / 49.0
rng = random.Random(11)
tree_pts = []
step = 7
for yy in range(0, H, step):
    for xx in range(0, W, step):
        j0, i0 = min(H - 1, yy + rng.randint(0, step - 1)), min(W - 1, xx + rng.randint(0, step - 1))
        if dens[j0, i0] > 0.45 and al[j0, i0] > 128:
            tree_pts.append(mP((i0, j0)))
tm_ = bpy.data.meshes.new("Copaci"); bm = bmesh.new()
for n, (tx_, ty_) in enumerate(tree_pts):
    s = rng.uniform(0.8, 1.35)
    m1 = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=2.6 * s)
    bmesh.ops.translate(bm, vec=(tx_, ty_, 4.2 * s), verts=m1["verts"])
    for f in {f for v in m1["verts"] for f in v.link_faces}:
        f.material_index = n % 2
    m2 = bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.35 * s, radius2=0.25 * s, depth=2.6 * s)
    bmesh.ops.translate(bm, vec=(tx_, ty_, 1.3 * s), verts=m2["verts"])
    for f in {f for v in m2["verts"] for f in v.link_faces}:
        f.material_index = 2
bm.to_mesh(tm_); bm.free()
link(bpy.data.objects.new("Copaci_din_harta", tm_), C_TREE, [m_tree, m_tree2, m_trunk])

# ------------------------------------------------------------------ labels
def lbl(t, p, size, yaw_img=0.0, mat=None, z=4.0):
    x, y = mP(p); text(f"Lbl_{t[:18]}", t, x, y, z, size, mat or m_label_dk, yaw=T.ang_m(yaw_img))
lbl("CAMPING", (900, 300), 18, 21.2, mat=m_label_dk, z=6)
lbl("PARKING", (520, 160), 16, 21.2, z=5)
lbl("BUS STOP", (520, 300), 6, 21.2)
lbl("CALEA FERATĂ COSTINEȘTI – CONSTANȚA", (497, 760), 8, -68.8, z=0.5)
lbl("EMIL COSTINESCU STREET", (1282, 1010), 9, -68.8, z=0.5)
lbl("HENRI COANDĂ STREET", (1015, 1170), 9, 32, z=0.5)
lbl("MAREA NEAGRĂ", (1450, 1000), 16, -60, mat=m_label, z=0.2)

# ------------------------------------------------------------------ cameras, light, world, render
xs = [p[0] for p in L["outline"]]; ys = [p[1] for p in L["outline"]]
cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
ct = bpy.data.cameras.new("Cam_Sus"); ct.type = "ORTHO"; ct.ortho_scale = 700; ct.clip_end = 3000
co = bpy.data.objects.new("Cam_Sus", ct); co.location = (cx + 30, cy + 15, 600); C_CAM.objects.link(co)
ch = bpy.data.cameras.new("Cam_3D"); ch.lens = 32; ch.clip_end = 4000
ho = bpy.data.objects.new("Cam_3D", ch); ho.location = (cx - 30, cy - 470, 300); C_CAM.objects.link(ho)
tgt = Vector((cx + 15, cy + 25, 0))
ho.rotation_euler = (tgt - ho.location).to_track_quat("-Z", "Y").to_euler()
sc.camera = ho
sd = bpy.data.lights.new("Soare", "SUN"); sd.energy = 3.2; sd.angle = math.radians(3); sd.color = (1.0, 0.97, 0.92)
so = bpy.data.objects.new("Soare", sd); so.rotation_euler = (math.radians(38), math.radians(8), math.radians(35)); C_CAM.objects.link(so)
w = bpy.data.worlds.get("BP_Zi") or bpy.data.worlds.new("BP_Zi"); w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = srgb("#CFE6F7"); w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
sc.world = w
sc.render.engine = "BLENDER_EEVEE"
sc.render.resolution_x = 2400; sc.render.resolution_y = 1600; sc.render.resolution_percentage = 50
sc.view_settings.view_transform = "Standard"
sc.eevee.taa_render_samples = 32
sc["bp_layout"] = json.dumps(L)
result = {"objects": len(sc.objects), "points": len(P), "trees": len(tree_pts), "m_per_px": L["metres_per_px_M"]}
