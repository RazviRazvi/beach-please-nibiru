# NIBIRU (Costinesti) season map, built on top of the Beach, Please! night scene: same ground, sea, trees,
# lamps and permanent venue structures; the festival-only build (main stage, camping, VIP, festival booths,
# pins, facilities) is removed and every place on the official NIBIRU map (nibiru.net/harta) is built in 3D.
# Look: NIBIRU night - black, signature pink #FFA0D1, hot pink, lilac and violet light.
#
# Run:  Blender -b map/beach-please-harta-noapte.blend --python map/nibiru/build_nibiru.py -- [--render] [--export]
# Saves map/nibiru/nibiru-harta-noapte.blend (the BP files are never written).
import bpy, bmesh, math, json, random, sys, os, re, zlib
from mathutils import Vector, Matrix

MAP = "/Users/alexmario/Downloads/crew-please/map"
HERE = MAP + "/nibiru"
APP = "/Users/alexmario/Downloads/crew-please/public"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
rng = random.Random(2027)
sc = bpy.context.scene

# ------------------------------------------------------------------ palette
def srgb(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c] + [1]
def lin3(h): return tuple(srgb(h)[:3])
PINK, HOT, MAG, LILAC, VIOLET, ICE = "#FFA0D1", "#FF4FA3", "#FF2EC4", "#C79BFF", "#7B3CFF", "#9FE8FF"
CAT_ACCENT = {"food": "#FF8FB8", "coffee": "#FFC6E0", "shopping": LILAC, "beauty": "#FF6FD8", "nightlife": MAG,
              "financial": "#B8C4FF", "health": "#FF5C7A", "government": "#FFFFFF", "activities": "#8FD8FF",
              "entertainment": PINK, "transport": PINK, "events": PINK}

_m = {}
def M(name, hx, emit=0.0, rough=0.55, metal=0.0, ehx=None):
    key = f"NB {name}"
    if key in _m: return _m[key]
    m = bpy.data.materials.new(key); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(hx); b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = srgb(ehx or hx); b.inputs["Emission Strength"].default_value = emit
    _m[key] = m; return m

BLACK = M("negru lucios", "#121016", rough=0.35)
DARK = M("structura", "#1E1A26", rough=0.5)
STEEL = M("otel", "#8C8A99", rough=0.35, metal=0.8)
WHITE = M("alb", "#EDE8F2", rough=0.5)
WOOD = M("lemn", "#6B4A35", rough=0.8)
CANVAS_P = M("panza roz", "#F4B9D6", rough=0.8)
CANVAS_W = M("panza alba", "#F3EEF5", rough=0.8)
NEON_P = M("neon roz", PINK, emit=14)
NEON_H = M("neon hot", HOT, emit=16)
NEON_M = M("neon magenta", MAG, emit=18)
NEON_L = M("neon lila", LILAC, emit=12)
NEON_V = M("neon violet", VIOLET, emit=14)
NEON_W = M("neon alb", "#FFF4FA", emit=10)
NEON_I = M("neon ice", ICE, emit=10)
WARM = M("ghiseu cald", "#FFC9A8", emit=6, ehx="#FFB58A")
BULB = M("becuri", "#FFE2C8", emit=20)
def ACC(cat): return M("accent " + cat, CAT_ACCENT.get(cat, PINK), emit=9)
def ROOF(cat): return M("acoperis " + cat, CAT_ACCENT.get(cat, PINK), rough=0.6)

# ------------------------------------------------------------------ collections
ROOT = bpy.data.collections["Harta Beach Please - Nibiru"]
ROOT.name = "Harta NIBIRU"
def coll(name, parent=ROOT):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name); parent.children.link(c)
    return c
C_NB = coll("20 NIBIRU")
C_BOOTH = coll("21 Standuri NIBIRU", C_NB)
C_RIDE = coll("22 Atractii NIBIRU", C_NB)
C_LAND = coll("23 Repere NIBIRU", C_NB)
C_LIGHT = coll("24 Lumini NIBIRU", C_NB)
C_PEOPLE = coll("25 Oameni NIBIRU", C_NB)

# ------------------------------------------------------------------ 1. remove the festival-only build
def drop_collection(name):
    c = bpy.data.collections.get(name)
    if not c: return 0
    n = 0
    for ch in list(c.children): n += drop_collection(ch.name)
    for ob in list(c.objects):
        bpy.data.objects.remove(ob, do_unlink=True); n += 1
    bpy.data.collections.remove(c)
    return n

removed = 0
for cname in ("BEACH, PLEASE! STAGE", "04 Standuri (food, fashion, cafe)", "05 Pini harta", "06 Facilitati",
              "11 Oameni", "10 Referinta oficiala (ascuns)"):
    removed += drop_collection(cname)
DROP_LABELS = {"Lbl_A", "Lbl_VIP_vest", "Lbl_Hype", "Lbl_Lidl", "Lbl_CAMPING", "Lbl_H", "Lbl_Intrare_0", "Lbl_Intrare_1"}
DROP_PREFIX = ("Cort", "VIP", "Spital", "A_", "Stand_lumina", "Fac_lumina", "Partener_lumina", "Camping_lumina", "Bar_lumina",
               "Felinare_camping", "Intrare_lumina", "Hype_raza", "Hype_spot")
for ob in list(sc.objects):
    if ob.name in DROP_LABELS or ob.name.startswith(DROP_PREFIX):
        bpy.data.objects.remove(ob, do_unlink=True); removed += 1
for blk in (bpy.data.meshes, bpy.data.curves, bpy.data.lights):
    for d in list(blk):
        if d.users == 0: blk.remove(d)
print("NB removed", removed)

# ------------------------------------------------------------------ 2. NIBIRU night look on what stays
def _lum(c): return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def _tint_socket(sock, hx):
    """Recolour a colour input: a ColorRamp feeding it keeps its light/dark pattern in the new hue."""
    tgt = srgb(hx)
    if sock.is_linked and sock.links[0].from_node.bl_idname == "ShaderNodeValToRGB":
        els = sock.links[0].from_node.color_ramp.elements
        avg = sum(_lum(e.color) for e in els) / len(els) or 1e-3
        for e in els:
            k = max(0.35, min(1.6, _lum(e.color) / avg))
            e.color = (min(1, tgt[0] * k), min(1, tgt[1] * k), min(1, tgt[2] * k), 1)
    elif not sock.is_linked:
        sock.default_value = tgt
def set_emit(mname, hx, strength=None, base=True):
    m = bpy.data.materials.get(mname)
    if not m or not m.node_tree: return
    b = m.node_tree.nodes.get("Principled BSDF")
    if b:
        if base: _tint_socket(b.inputs["Base Color"], hx)
        ec = b.inputs["Emission Color"]
        if ec.is_linked or strength:
            _tint_socket(ec, hx)
        if strength is not None: b.inputs["Emission Strength"].default_value = strength
    else:
        for n in m.node_tree.nodes:
            if n.bl_idname == "ShaderNodeEmission": n.inputs["Color"].default_value = srgb(hx)
for mname, hx, s in (("LED verde", PINK, 22), ("LED magenta", MAG, 22), ("Laser verde", PINK, 45), ("Laser magenta", VIOLET, 45),
                     ("Verde BP", PINK, 12), ("Magenta BP", HOT, 2.5), ("Dom verde", PINK, 4), ("Dom teatru", VIOLET, 3.2),
                     ("Dom mic", MAG, 2.6), ("Text bar", PINK, 10), ("Raza verde", PINK, None), ("Raza magenta", VIOLET, None),
                     ("Raza alba", "#FFE6F3", None), ("Lampa", "#FFD2E4", 35), ("Galben", LILAC, 3.0)):
    set_emit(mname, hx, s)
for mname, hx in (("Acoperis verde", "#2A1C36"), ("Portocaliu", "#6B3FA0"), ("Pista roller", "#C06BD8")):
    set_emit(mname, hx, None)
# stage roofs read from above like BP's magenta / green ones: the Arena hot pink, the Central Stage lilac
for oname, hx in (("C_acoperis", "#FF5AAE"), ("B_acoperis", "#A979FF")):
    ob = bpy.data.objects.get(oname)
    if ob: ob.material_slots[0].material = M("acoperis scena " + hx, hx, rough=0.45, emit=0.6)
for lbl, body in (("Lbl_B", "CENTRAL STAGE"), ("Lbl_C", "NIBIRU ARENA")):
    ob = bpy.data.objects.get(lbl)
    if ob and ob.type == "FONT": ob.data.body = body

# lamps and stage lights: green leaves the palette, warm white turns pink-white
for ob in sc.objects:
    if ob.type != "LIGHT": continue
    c = tuple(ob.data.color)
    if ob.name.startswith("Felinar"):
        ob.data.color = (1.0, 0.72, 0.84) if (zlib.crc32(ob.name.encode()) % 3) else (1.0, 0.80, 0.66)
    elif c[1] > 0.8 and c[0] < 0.7:
        ob.data.color = lin3(PINK)
    elif c[0] > 0.9 and c[1] < 0.35:
        ob.data.color = lin3(VIOLET)

# sky: deep violet night
w = sc.world
bg = w.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = srgb("#140A24"); bg.inputs[1].default_value = 0.4

# the land itself in the NIBIRU palette (the BP map is green grass + beige sand; this one is a pink planet):
# raspberry lawns, blush-pink sand alleys, lilac paving, plum asphalt, cherry-blossom and wisteria trees,
# and a patchwork of lavender / rose / mauve fields around the site.
def set_ramp(node, cols):
    els = node.color_ramp.elements
    while len(els) < len(cols): els.new(0.5)
    while len(els) > len(cols): els.remove(els[-1])
    for i, c in enumerate(cols):
        if len(cols) > 1 and node.color_ramp.interpolation != "CONSTANT": els[i].position = i / (len(cols) - 1)
        elif len(cols) > 1: els[i].position = i / len(cols)
        els[i].color = srgb(c)
LAWN = ("#C23D86", "#E066A8")
SAND = ("#E9AFCB", "#F6CFE0")
ASPH = ("#3A2648", "#57406C")
FIELDS = ["#7A3478", "#96458E", "#AE5CA4", "#C277A8", "#874A96", "#663070", "#A44F86", "#BC82C0"]
HEDGE = "#3A1442"
gmat = bpy.data.materials.get("Teren harta")
if gmat:
    gn = gmat.node_tree.nodes
    t_ = gn.get("NB_tint")
    if t_:                                                   # an older build tinted the ground grey-violet: undo
        src = t_.inputs["Color"].links[0].from_socket; dst = t_.outputs["Color"].links[0].to_socket
        gn.remove(t_); gmat.node_tree.links.new(src, dst)
    if gn.get("Color Ramp"): set_ramp(gn["Color Ramp"], LAWN)
    if gn.get("Color Ramp.001"): set_ramp(gn["Color Ramp.001"], SAND)
    if gn.get("Color Ramp.002"): set_ramp(gn["Color Ramp.002"], ASPH)
    br = gn.get("Brick Texture")                             # paved alleys: rosy-lilac pavers
    if br:
        br.inputs["Color1"].default_value = srgb("#E7B6D6"); br.inputs["Color2"].default_value = srgb("#D29CC6")
        br.inputs["Mortar"].default_value = srgb("#9A6A92")
for mat in bpy.data.materials:                               # field patchwork (ground plane + exterior plane)
    if not mat.use_nodes or mat.name not in ("Teren harta", "Campuri agricole"): continue
    for n in mat.node_tree.nodes:
        if n.bl_idname == "ShaderNodeValToRGB" and n.color_ramp.interpolation == "CONSTANT" and len(n.color_ramp.elements) == 8:
            set_ramp(n, FIELDS)
        if n.bl_idname == "ShaderNodeMix" and not n.inputs[7].is_linked and n.data_type == "RGBA":
            v = n.inputs[7].default_value
            if v[1] > v[0] and v[1] > v[2]: n.inputs[7].default_value = srgb(HEDGE)   # green hedge lines
for mname, hx in (("Coroana inchisa", "#C2337F"), ("Coroana deschisa", "#FF9FCF"), ("Coroana galbuie", "#B68CF0"),
                  ("Trunchi", "#4A2A3C"), ("Tufis", "#86266A"), ("Tufis deschis", "#B8478F"), ("Balot fan", "#EFA9CB"),
                  ("Floare galbena", "#FFE3F1"), ("Floare roz", "#FF4FA3"), ("Floare mov", "#9B5CFF"),
                  ("Piatra plaza", "#D9A9CF"), ("Nisip plaza", "#F4C9DE"), ("Hype podea", "#1E0F2E"),
                  ("Teren baschet", "#E05A9C"), ("Teren padel", "#7B4BE0"), ("Gard", "#2E1A38")):
    set_emit(mname, hx, None)
for mname, hx, s in (("Floare roz", "#FF4FA3", 0.6), ("Floare mov", "#9B5CFF", 0.5), ("Floare galbena", "#FFE3F1", 0.3)):
    set_emit(mname, hx, s)
wm_ = bpy.data.materials.get("Apa")                         # the sea at night: deep indigo-violet
if wm_ and wm_.node_tree.nodes.get("Principled BSDF"):
    wm_.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = srgb("#160C33")

# fireworks: kept from the BP scene, recoloured, and moved over the NIBIRU stages
FW = {"Artificii_1": ((205.0, 160.0), PINK), "Artificii_2": ((-20.0, -175.0), MAG),
      "Artificii_3": ((60.0, -200.0), LILAC), "Artificii_4": ((330.0, 20.0), "#FFE6F3")}
for nm, ((tx, ty), hx) in FW.items():
    ob = bpy.data.objects.get(nm); lt = bpy.data.objects.get(nm + "_lumina")
    if not ob: continue
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    cx, cy = sum(v.x for v in bb) / 8, sum(v.y for v in bb) / 8
    ob.location.x += tx - cx; ob.location.y += ty - cy
    if lt:
        lt.location.x += tx - cx; lt.location.y += ty - cy; lt.data.color = lin3(hx)
    for s in ob.material_slots:
        b_ = s.material and s.material.node_tree.nodes.get("Principled BSDF")
        if b_:
            b_.inputs["Base Color"].default_value = srgb(hx); b_.inputs["Emission Color"].default_value = srgb(hx)

# ------------------------------------------------------------------ geometry helpers
def link(ob, c):
    c.objects.link(ob); return ob
def mesh_obj(name, bm, mat, c, loc=(0, 0, 0), yaw=0.0):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if isinstance(mat, (list, tuple)):
        for m in mat: me.materials.append(m)
    else:
        me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); ob.location = loc; ob.rotation_euler = (0, 0, yaw)
    return link(ob, c)
def box(name, x, y, z0, sx, sy, sz, mat, c, yaw=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, z0 + sz / 2), verts=bm.verts)
    return mesh_obj(name, bm, mat, c, (x, y, 0), yaw)
def cyl(name, x, y, z0, r, h, mat, c, seg=20, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, vec=(0, 0, z0 + h / 2), verts=bm.verts)
    return mesh_obj(name, bm, mat, c, (x, y, 0))
def sphere(name, x, y, z, r, mat, c, seg=24, rings=14):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    for f in bm.faces: f.smooth = True
    return mesh_obj(name, bm, mat, c, (x, y, z))
def torus(name, x, y, z, R, r, mat, c, seg=48, rseg=8, rot=(0, 0, 0)):
    bm = bmesh.new()
    verts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        ring = []
        for j in range(rseg):
            b = 2 * math.pi * j / rseg
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        verts.append(ring)
    for i in range(seg):
        for j in range(rseg):
            bm.faces.new((verts[i][j], verts[(i + 1) % seg][j], verts[(i + 1) % seg][(j + 1) % rseg], verts[i][(j + 1) % rseg]))
    ob = mesh_obj(name, bm, mat, c, (x, y, z)); ob.rotation_euler = rot; return ob
def beam(name, p0, p1, r, mat, c, seg=8):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=L)
    ob = mesh_obj(name, bm, mat, c, (p0 + p1) / 2)
    ob.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); return ob
def bulbs(name, pts, r, mat, c):
    """Small spheres (festoon bulbs) merged in one object."""
    bm = bmesh.new()
    for p in pts:
        g = bmesh.ops.create_icosphere(bm, subdivisions=0, radius=r)
        bmesh.ops.translate(bm, vec=p, verts=g["verts"])
    return mesh_obj(name, bm, mat, c)
def festoon(name, a, b, z, sag, n, c, mat=None):
    a, b = Vector((*a, z)), Vector((*b, z))
    pts = []
    for i in range(n + 1):
        t = i / n; p = a.lerp(b, t); p.z -= sag * 4 * t * (1 - t); pts.append(tuple(p))
    return bulbs(name, pts, 0.16, mat or BULB, c)
def text_mesh(name, body, x, y, z, size, mat, c, yaw=0.0, extrude=0.35, font="/System/Library/Fonts/Supplemental/Arial Black.ttf"):
    cu = bpy.data.curves.new(name, "FONT"); cu.body = body; cu.size = size; cu.extrude = extrude
    cu.align_x = "CENTER"; cu.align_y = "BOTTOM"
    try: cu.font = bpy.data.fonts.load(font, check_existing=True)
    except Exception: pass
    tmp = bpy.data.objects.new(name + "_tmp", cu); sc.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True); bpy.data.curves.remove(cu)
    me.materials.clear(); me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); ob.location = (x, y, z); ob.rotation_euler = (math.radians(90), 0, yaw)
    return link(ob, c)
lights = []
def plight(name, loc, energy, hx, dist=30, r=0.4):
    ld = bpy.data.lights.new(name, "POINT"); ld.energy = energy; ld.color = lin3(hx); ld.shadow_soft_size = r
    ld.use_shadow = False; ld.use_custom_distance = True; ld.cutoff_distance = dist
    ob = bpy.data.objects.new(name, ld); ob.location = loc; C_LIGHT.objects.link(ob); lights.append(ob); return ob
def spot(name, loc, target, energy, hx, size_deg=40, blend=0.5):
    ld = bpy.data.lights.new(name, "SPOT"); ld.energy = energy; ld.color = lin3(hx)
    ld.spot_size = math.radians(size_deg); ld.spot_blend = blend; ld.use_shadow = True; ld.shadow_soft_size = 0.6
    ob = bpy.data.objects.new(name, ld); ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); C_LIGHT.objects.link(ob); return ob
def rot2(dx, dy, a): return (dx * math.cos(a) - dy * math.sin(a), dx * math.sin(a) + dy * math.cos(a))

# ------------------------------------------------------------------ 3. the places
P = json.load(open(HERE + "/nibiru-poi-source.json", encoding="utf-8"))["points"]
BP_STAGES = json.load(open(APP + "/map3d/manifest.json"))["stages"]   # B = Nibiru Central Stage, C = Nibiru Arena
for i, p in enumerate(P): p["i"] = i

LANDMARK = {"Fly Tower", "Enterprise", "Pendul", "Roata Panoramică", "Pista cu masinute", "Rebound Island", "Colours Islands",
            "Hook a Duck", "Ring Toss", "Blockbuster Line", "Lobster Pot Line", "Muzeul Planetelor", "Nibiru", "Selly",
            "Poarta Acces", "Nibiru Central Stage", "Nibiru Arena", "Scena", "Nibiru Space Theater", "The Fool", "Hype Play",
            "Beer Garden", "Basketball", "Basketball Court", "Padel Court", "Energy Games Roller Rink", "Medical", "Help Desk",
            "LIDL", "Lidl Tower #1", "LIDL Tower #2", "Stay Fit", "The Bus", "Vending Machines", "Vending machines"}
booths = [p for p in P if p["name"] not in LANDMARK]

# relax: booths that sit on the same spot (two listings of one stand, neighbours) move apart a little
pos = {p["i"]: Vector((p["m"][0], p["m"][1])) for p in booths}
for it in range(40):
    moved = False
    for a in booths:
        for b in booths:
            if a["i"] >= b["i"]: continue
            d = pos[b["i"]] - pos[a["i"]]; L = d.length; need = 5.2
            if L < need:
                if L < 1e-3: d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1))); L = d.length
                push = d / L * (need - L) / 2; pos[a["i"]] -= push; pos[b["i"]] += push; moved = True
    if not moved: break

def facing(i, xy):
    """Face the walkway: rows of stands face across their row; a lone stand faces the site centre."""
    nb = [pos[j] for j in pos if j != i and (pos[j] - xy).length < 22]
    if len(nb) >= 2:
        mx = sum((v.x for v in nb), 0) / len(nb); my = sum((v.y for v in nb), 0) / len(nb)
        sxx = sum((v.x - mx) ** 2 for v in nb); syy = sum((v.y - my) ** 2 for v in nb); sxy = sum((v.x - mx) * (v.y - my) for v in nb)
        ang = 0.5 * math.atan2(2 * sxy, sxx - syy)             # row direction
        n = Vector((-math.sin(ang), math.cos(ang)))
        side = (xy - Vector((mx, my))).dot(n)
        if abs(side) > 1.0: n = -n if side > 0 else n          # face towards the row's own aisle
        else: n = n if (Vector((0, 0)) - xy).dot(n) > 0 else -n
    else:
        n = (Vector((0, 0)) - xy).normalized()
    return math.atan2(n.y, n.x) - math.pi / 2                    # local +y = front

# roofs are what the map shows from above: every stand gets a bright roof from the NIBIRU palette (as BP's tents
# do in theirs), food stands a striped carnival roof
ROOF_PAL = ["#FF8FC4", "#FFFFFF", "#C79BFF", "#FF4FA3", "#FFC6E0", "#9B6BFF", "#FF6FD8", "#9FE8FF", "#FFD3EA"]
def RM(hx): return M("acoperis viu " + hx, hx, rough=0.55, emit=0.35)
def striped_roof(tag, x, y, z, w, d, yaw, ca, cb, n=6):
    for s in range(n):
        dx, dy = rot2(-w / 2 + (s + 0.5) * w / n, 0, yaw)
        box(f"NB_Acoperis_dunga_{tag}_{s}", x + dx, y + dy, z, w / n + 0.01, d, 0.16, RM(ca if s % 2 else cb), C_BOOTH, yaw)

def booth(p, xy, yaw):
    cat = p["cat"]; tag = re.sub(r"[^A-Za-z0-9]+", "_", p["name"])[:24] + f"_{p['i']}"
    acc, roof = ACC(cat), ROOF(cat); fx, fy = rot2(0, 1, yaw)
    rc = ROOF_PAL[zlib.crc32(p["name"].encode()) % len(ROOF_PAL)]
    roof = RM(rc)
    if cat == "nightlife":                                       # bar: long counter, neon roof, festoon, tall tables
        w, d = 7.5, 4.2
        box(f"NB_Bar_{tag}", xy.x, xy.y, 0, w, d, 2.9, BLACK, C_BOOTH, yaw)
        box(f"NB_Bar_tejghea_{tag}", xy.x + fx * (d / 2 + 0.35), xy.y + fy * (d / 2 + 0.35), 0, w - 0.4, 0.7, 1.15, WARM, C_BOOTH, yaw)
        box(f"NB_Bar_acoperis_{tag}", xy.x, xy.y, 2.9, w + 1.6, d + 2.0, 0.28, RM([HOT, MAG, LILAC, PINK][p["i"] % 4]), C_BOOTH, yaw)
        box(f"NB_Bar_neon_{tag}", xy.x + fx * (d / 2 + 1.0), xy.y + fy * (d / 2 + 1.0), 2.95, w + 1.6, 0.14, 0.18, acc, C_BOOTH, yaw)
        box(f"NB_Bar_firma_{tag}", xy.x - fx * 0.6, xy.y - fy * 0.6, 3.18, w * 0.62, 0.25, 0.9, acc, C_BOOTH, yaw)
        for k in (-1, 1):
            tx, ty = rot2(k * 2.6, d / 2 + 3.2, yaw)
            cyl(f"NB_Bar_masa_{tag}_{k}", xy.x + tx, xy.y + ty, 0, 0.42, 1.1, WHITE, C_BOOTH, seg=10)
        plight(f"NB_L_bar_{tag}", (xy.x + fx * 3.5, xy.y + fy * 3.5, 3.2), 520, CAT_ACCENT[cat], dist=24)
    elif cat in ("shopping", "beauty"):                          # white pop-up pavilion with a neon frame
        w, d = 6.0, 4.0
        box(f"NB_Pav_{tag}", xy.x, xy.y, 0, w, d, 3.0, WHITE, C_BOOTH, yaw)
        box(f"NB_Pav_vitrina_{tag}", xy.x + fx * (d / 2 + 0.02), xy.y + fy * (d / 2 + 0.02), 0.4, w - 1.2, 0.06, 2.2, WARM, C_BOOTH, yaw)
        box(f"NB_Pav_cornisa_{tag}", xy.x, xy.y, 3.0, w + 0.4, d + 0.4, 0.22, acc, C_BOOTH, yaw)
        box(f"NB_Pav_acoperis_{tag}", xy.x, xy.y, 3.22, w + 0.2, d + 0.2, 0.12, roof, C_BOOTH, yaw)
        plight(f"NB_L_pav_{tag}", (xy.x + fx * 3.0, xy.y + fy * 3.0, 2.6), 260, CAT_ACCENT[cat], dist=18)
    elif cat == "coffee":                                        # small kiosk with a round canopy
        box(f"NB_Cafe_{tag}", xy.x, xy.y, 0, 3.2, 2.6, 2.5, DARK, C_BOOTH, yaw)
        box(f"NB_Cafe_acoperis_{tag}", xy.x, xy.y, 2.5, 3.5, 2.9, 0.14, roof, C_BOOTH, yaw)
        box(f"NB_Cafe_ghiseu_{tag}", xy.x + fx * 1.32, xy.y + fy * 1.32, 1.0, 2.6, 0.06, 1.0, WARM, C_BOOTH, yaw)
        cyl(f"NB_Cafe_umbrela_{tag}", xy.x + fx * 3.0, xy.y + fy * 3.0, 2.4, 2.1, 0.5, roof, C_BOOTH, seg=16, r2=0.15)
        cyl(f"NB_Cafe_stalp_{tag}", xy.x + fx * 3.0, xy.y + fy * 3.0, 0, 0.06, 2.5, STEEL, C_BOOTH, seg=6)
        torus(f"NB_Cafe_neon_{tag}", xy.x, xy.y, 2.55, 1.5, 0.07, acc, C_BOOTH, seg=24, rseg=6)
        plight(f"NB_L_cafe_{tag}", (xy.x + fx * 2.5, xy.y + fy * 2.5, 2.3), 160, CAT_ACCENT[cat], dist=14)
    elif cat in ("health", "government", "financial"):          # service kiosk
        col = {"health": "#FF5C7A", "government": "#FFFFFF", "financial": "#B8C4FF"}[cat]
        box(f"NB_Kiosk_{tag}", xy.x, xy.y, 0, 3.4, 2.6, 2.7, WHITE, C_BOOTH, yaw)
        box(f"NB_Kiosk_banda_{tag}", xy.x, xy.y, 2.7, 3.6, 2.8, 0.4, M("kiosk " + cat, col, emit=8), C_BOOTH, yaw)
        plight(f"NB_L_kiosk_{tag}", (xy.x + fx * 2.4, xy.y + fy * 2.4, 2.4), 160, col, dist=14)
    else:                                                        # food stand / activation: counter, striped awning, sign
        w, d = 4.6, 3.4
        box(f"NB_Food_{tag}", xy.x, xy.y, 0, w, d, 2.7, DARK, C_BOOTH, yaw)
        box(f"NB_Food_ghiseu_{tag}", xy.x + fx * (d / 2 + 0.03), xy.y + fy * (d / 2 + 0.03), 0.95, w - 0.8, 0.06, 1.15, WARM, C_BOOTH, yaw)
        aw = box(f"NB_Food_copertina_{tag}", xy.x + fx * (d / 2 + 0.8), xy.y + fy * (d / 2 + 0.8), 2.35, w + 0.3, 1.7, 0.1, roof, C_BOOTH, yaw)
        aw.rotation_euler = (math.radians(-14), 0, yaw)
        box(f"NB_Food_firma_{tag}", xy.x + fx * (d / 2 - 0.2), xy.y + fy * (d / 2 - 0.2), 2.7, w * 0.9, 0.22, 0.75, acc, C_BOOTH, yaw)
        striped_roof(tag, xy.x, xy.y, 2.7, w + 0.2, d + 0.2, yaw, rc, "#FFFFFF" if rc != "#FFFFFF" else PINK)
        plight(f"NB_L_food_{tag}", (xy.x + fx * 2.8, xy.y + fy * 2.8, 2.6), 200, "#FFC4D8", dist=16)

for p in booths:
    xy = pos[p["i"]]; booth(p, xy, facing(p["i"], xy))
print("NB booths", len(booths))
json.dump({"note": "stand positions after the overlap relaxation, map metres", "booths": {str(i): [round(v.x, 2), round(v.y, 2)] for i, v in pos.items()}},
          open(HERE + "/nibiru-layout.json", "w"), indent=0)

def m_of(name, k=0):
    hits = [p for p in P if p["name"] == name]
    return Vector(hits[k]["m"]) if len(hits) > k else None

# --- landmarks -------------------------------------------------------------------------------------------
def nibiru_planet(tag, x, y, z, R, ring=True, tilt=0.35, body=None, ringmat=None, c=C_LAND):
    sphere(f"NB_Planeta_{tag}", x, y, z, R, body or M("planeta roz", PINK, emit=2.2, ehx=HOT), c, seg=32, rings=18)
    if ring:
        torus(f"NB_Planeta_inel_{tag}", x, y, z, R * 1.65, R * 0.06, ringmat or NEON_W, c, seg=64, rseg=6, rot=(tilt, 0.2, 0))
        torus(f"NB_Planeta_inel2_{tag}", x, y, z, R * 1.9, R * 0.035, NEON_L, c, seg=64, rseg=6, rot=(tilt, 0.2, 0))

# Muzeul Planetelor: a planet walk - one big NIBIRU planet and its system on slim poles
mp = m_of("Muzeul Planetelor")
if mp:
    cyl("NB_Muzeu_soclu", mp.x, mp.y, 0, 13, 0.6, BLACK, C_LAND, seg=40)
    torus("NB_Muzeu_soclu_neon", mp.x, mp.y, 0.62, 13, 0.12, NEON_P, C_LAND, seg=64)
    cyl("NB_Muzeu_stalp", mp.x, mp.y, 0.6, 0.6, 9, STEEL, C_LAND, seg=12)
    nibiru_planet("mare", mp.x, mp.y, 16, 6.5)
    orbit = [(9.5, 0.4, 1.5, "#9FE8FF"), (12, 2.0, 2.2, "#FFD36B"), (16, 3.6, 1.2, "#FF6F61"), (19, 5.0, 2.8, LILAC)]
    for k, (rr, a, R, col) in enumerate(orbit):
        px, py = mp.x + rr * math.cos(a), mp.y + rr * math.sin(a)
        cyl(f"NB_Muzeu_tija_{k}", px, py, 0, 0.12, 7 + k * 1.5 - R, STEEL, C_LAND, seg=6)
        sphere(f"NB_Muzeu_planeta_{k}", px, py, 7 + k * 1.5, R, M(f"planeta {k}", col, emit=2.5), C_LAND)
    torus("NB_Muzeu_orbita", mp.x, mp.y, 0.7, 16, 0.08, NEON_L, C_LAND, seg=72)
    plight("NB_L_muzeu", (mp.x, mp.y, 6), 4000, PINK, dist=45, r=3)

# NIBIRU letters - the photo spot in the centre of the promenade
nc = m_of("Nibiru")
if nc:
    box("NB_Litere_soclu", nc.x, nc.y, 0, 24, 5.0, 0.8, BLACK, C_LAND, 0)
    LM = M("litere", "#FFB3DA", emit=3.2, ehx=PINK)
    # two sets back to back: readable from the north (the app's home view) and from the south
    text_mesh("NB_Litere_NIBIRU_n", "NIBIRU", nc.x, nc.y + 1.0, 0.8, 5.6, LM, C_LAND, yaw=math.pi, extrude=0.7)
    text_mesh("NB_Litere_NIBIRU_s", "NIBIRU", nc.x, nc.y - 1.0, 0.8, 5.6, LM, C_LAND, yaw=0.0, extrude=0.7)
    box("NB_Litere_perete", nc.x, nc.y, 0.8, 23.0, 0.5, 3.6, BLACK, C_LAND, 0)   # dark wall between the two sets
    for s_ in (-1, 1):
        box(f"NB_Litere_neon_{s_}", nc.x, nc.y + s_ * 2.45, 0.55, 24.2, 0.14, 0.16, NEON_H, C_LAND, 0)
    plight("NB_L_litere_a", (nc.x + 6, nc.y + 8, 3), 2200, HOT, dist=30, r=2)
    plight("NB_L_litere_b", (nc.x - 6, nc.y - 8, 3), 1600, VIOLET, dist=30, r=2)

# access gate: a portal arch, pink light through it
ga = m_of("Poarta Acces")
if ga:
    yaw = math.radians(-18.7)
    for k in (-1, 1):
        dx, dy = rot2(k * 7, 0, yaw)
        box(f"NB_Poarta_turn_{k}", ga.x + dx, ga.y + dy, 0, 1.6, 1.6, 8.5, BLACK, C_LAND, yaw)
        box(f"NB_Poarta_neon_{k}", ga.x + dx, ga.y + dy, 0.2, 1.7, 1.7, 0.2, NEON_P, C_LAND, yaw)
    box("NB_Poarta_grinda", ga.x, ga.y, 8.5, 16, 1.8, 1.6, BLACK, C_LAND, yaw)
    box("NB_Poarta_banda", ga.x, ga.y, 9.0, 15.2, 1.9, 0.6, NEON_H, C_LAND, yaw)
    torus("NB_Poarta_portal", ga.x, ga.y, 5.0, 4.2, 0.22, NEON_P, C_LAND, seg=48, rseg=8, rot=(math.radians(90), 0, yaw))
    plight("NB_L_poarta", (ga.x, ga.y, 6), 2500, PINK, dist=30, r=2)

# Fly Tower: a 52 m drop tower with neon rings and the seat ring half way up
ft = m_of("Fly Tower")
if ft:
    cyl("NB_FlyTower_baza", ft.x, ft.y, 0, 5.5, 1.2, BLACK, C_RIDE, seg=24)
    cyl("NB_FlyTower_turn", ft.x, ft.y, 1.2, 1.6, 50, DARK, C_RIDE, seg=16)
    for k in range(8):
        torus(f"NB_FlyTower_inel_{k}", ft.x, ft.y, 6 + k * 6, 1.75, 0.12, NEON_P if k % 2 else NEON_M, C_RIDE, seg=24, rseg=6)
    torus("NB_FlyTower_scaune", ft.x, ft.y, 22, 3.6, 0.55, M("scaune", "#2A1C36"), C_RIDE, seg=32, rseg=8)
    torus("NB_FlyTower_scaune_neon", ft.x, ft.y, 22.5, 3.6, 0.12, NEON_W, C_RIDE, seg=32, rseg=6)
    cyl("NB_FlyTower_varf", ft.x, ft.y, 51.2, 2.4, 1.6, NEON_H, C_RIDE, seg=16)
    sphere("NB_FlyTower_far", ft.x, ft.y, 53.5, 0.8, NEON_W, C_RIDE)
    plight("NB_L_fly", (ft.x, ft.y, 4), 1500, MAG, dist=25, r=2)

# Enterprise: tilted wheel of gondolas
en = m_of("Enterprise")
if en:
    cyl("NB_Enterprise_baza", en.x, en.y, 0, 9, 0.8, BLACK, C_RIDE, seg=32)
    cyl("NB_Enterprise_ax", en.x, en.y, 0.8, 0.8, 7, STEEL, C_RIDE, seg=12)
    tilt = (math.radians(55), 0, math.radians(30))
    torus("NB_Enterprise_roata", en.x, en.y, 9, 8, 0.35, DARK, C_RIDE, seg=48, rot=tilt)
    torus("NB_Enterprise_neon", en.x, en.y, 9, 8.6, 0.12, NEON_V, C_RIDE, seg=48, rseg=6, rot=tilt)
    R = Matrix.Rotation(tilt[2], 3, "Z") @ Matrix.Rotation(tilt[0], 3, "X")
    for k in range(16):
        a = 2 * math.pi * k / 16; v = R @ Vector((8 * math.cos(a), 8 * math.sin(a), 0))
        box(f"NB_Enterprise_gondola_{k}", en.x + v.x, en.y + v.y, 9 + v.z - 0.9, 1.4, 1.1, 1.8, NEON_P if k % 2 else NEON_W, C_RIDE)
    plight("NB_L_enterprise", (en.x, en.y, 8), 1500, VIOLET, dist=25, r=2)

# Pendul: twin A-frame and a swinging arm with a ring of seats
pe = m_of("Pendul")
if pe:
    yaw = math.radians(30); top = 20
    for k in (-1, 1):
        for s in (-1, 1):
            ax_, ay_ = rot2(k * 3.0, s * 6.0, yaw)
            bx, by = rot2(k * 3.0, 0, yaw)
            beam(f"NB_Pendul_picior_{k}_{s}", (pe.x + ax_, pe.y + ay_, 0), (pe.x + bx, pe.y + by, top), 0.35, DARK, C_RIDE)
    sw = math.radians(42); hx, hy = rot2(0, math.sin(sw) * 16, yaw)
    hub = (pe.x + hx, pe.y + hy, top - math.cos(sw) * 16)
    beam("NB_Pendul_brat", (pe.x, pe.y, top), hub, 0.55, STEEL, C_RIDE)
    beam("NB_Pendul_brat_neon", (pe.x, pe.y, top + 0.6), hub, 0.15, NEON_M, C_RIDE)
    t_ = torus("NB_Pendul_roata", *hub, 4.0, 0.7, M("scaune", "#2A1C36"), C_RIDE, seg=32, rseg=8, rot=(sw, 0, yaw))
    torus("NB_Pendul_roata_neon", *hub, 4.0, 0.16, NEON_P, C_RIDE, seg=32, rseg=6, rot=(sw, 0, yaw))
    cyl("NB_Pendul_platforma", pe.x, pe.y, 0, 7, 0.6, BLACK, C_RIDE, seg=32)
    plight("NB_L_pendul", (pe.x, pe.y, 5), 1300, PINK, dist=25, r=2)

# bumper cars: a canopy on posts, neon edge, little cars
bc = m_of("Pista cu masinute")
if bc:
    yaw = math.radians(-18.7); W, D = 20, 13
    box("NB_Masinute_podea", bc.x, bc.y, 0, W, D, 0.3, M("podea masinute", "#2A2340", rough=0.25), C_RIDE, yaw)
    for i in (-1, 1):
        for j in (-1, 1):
            dx, dy = rot2(i * (W / 2 - 0.4), j * (D / 2 - 0.4), yaw)
            cyl(f"NB_Masinute_stalp_{i}_{j}", bc.x + dx, bc.y + dy, 0, 0.25, 5.5, STEEL, C_RIDE, seg=8)
    box("NB_Masinute_acoperis", bc.x, bc.y, 5.5, W + 1, D + 1, 0.5, DARK, C_RIDE, yaw)
    box("NB_Masinute_neon", bc.x, bc.y, 5.45, W + 1.2, D + 1.2, 0.18, NEON_P, C_RIDE, yaw)
    for k in range(10):
        dx, dy = rot2(rng.uniform(-W / 2 + 2, W / 2 - 2), rng.uniform(-D / 2 + 2, D / 2 - 2), yaw)
        box(f"NB_Masinuta_{k}", bc.x + dx, bc.y + dy, 0.3, 2.0, 1.4, 0.8, M(f"masinuta {k % 4}", [PINK, ICE, "#FFD36B", LILAC][k % 4], emit=1.5),
            C_RIDE, yaw + rng.uniform(0, 6.28))
    plight("NB_L_masinute", (bc.x, bc.y, 4.5), 1400, PINK, dist=22, r=3)

# inflatables
for name, cols in (("Rebound Island", ("#FF8FB8", "#9FE8FF", "#FFD36B")), ("Colours Islands", ("#C79BFF", "#FF6FD8", "#8FFFC8"))):
    q = m_of(name)
    if not q: continue
    for k in range(5):
        a = k * 1.3; r = 0 if k == 0 else 3.6
        x, y = q.x + r * math.cos(a), q.y + r * math.sin(a)
        ob = sphere(f"NB_Gonflabil_{name[:6]}_{k}", x, y, 1.2 if k else 2.0, 2.6 if k == 0 else 1.6,
                    M(f"gonflabil {cols[k % 3]}", cols[k % 3], emit=0.8, rough=0.3), C_RIDE)
        ob.scale = (1.0, 1.0, 0.75 if k else 0.9)
    plight(f"NB_L_{name[:6]}", (q.x, q.y, 6), 700, cols[0], dist=18, r=2)

# carnival games: striped roofs, festoon bulbs
for name in ("Hook a Duck", "Ring Toss", "Blockbuster Line", "Lobster Pot Line", "Basketball"):
    for k, q in enumerate([Vector(p["m"]) for p in P if p["name"] == name]):
        tag = name.replace(" ", "_") + f"_{k}"
        yaw = math.radians(-18.7)
        box(f"NB_Joc_{tag}", q.x, q.y, 0, 6, 3.6, 2.6, DARK, C_RIDE, yaw)
        box(f"NB_Joc_ghiseu_{tag}", q.x, q.y, 0.9, 6.06, 3.66, 1.2, WARM, C_RIDE, yaw)
        for s in range(6):
            dx, dy = rot2(-2.5 + s, 0, yaw)
            box(f"NB_Joc_dunga_{tag}_{s}", q.x + dx, q.y + dy, 2.6, 1.0, 4.2, 0.5, CANVAS_P if s % 2 else CANVAS_W, C_RIDE, yaw)
        a = rot2(-3.2, 2.2, yaw); b = rot2(3.2, 2.2, yaw)
        festoon(f"NB_Joc_becuri_{tag}", (q.x + a[0], q.y + a[1]), (q.x + b[0], q.y + b[1]), 3.0, 0.5, 10, C_RIDE)
        plight(f"NB_L_joc_{tag}", (q.x, q.y, 3.5), 300, "#FFD9E8", dist=14)

# Beer Garden: long tables, benches, festoon canopy, a bar
bg_ = m_of("Beer Garden")
if bg_:
    yaw = math.radians(-18.7)
    for r_ in range(4):
        for c_ in range(3):
            dx, dy = rot2(-9 + c_ * 9, -6 + r_ * 4, yaw)
            box(f"NB_BG_masa_{r_}_{c_}", bg_.x + dx, bg_.y + dy, 0, 6, 0.9, 0.78, WOOD, C_LAND, yaw)
            for s in (-1, 1):
                ex, ey = rot2(0, s * 0.85, yaw)
                box(f"NB_BG_banca_{r_}_{c_}_{s}", bg_.x + dx + ex, bg_.y + dy + ey, 0, 6, 0.35, 0.45, WOOD, C_LAND, yaw)
    for s in range(5):
        a = rot2(-14, -8 + s * 4, yaw); b = rot2(14, -8 + s * 4, yaw)
        festoon(f"NB_BG_becuri_{s}", (bg_.x + a[0], bg_.y + a[1]), (bg_.x + b[0], bg_.y + b[1]), 4.5, 0.9, 22, C_LAND)
    for i in (-1, 1):
        for j in (-1, 1):
            dx, dy = rot2(i * 14, j * 8, yaw)
            cyl(f"NB_BG_stalp_{i}_{j}", bg_.x + dx, bg_.y + dy, 0, 0.12, 4.8, STEEL, C_LAND, seg=6)
    plight("NB_L_bg_a", (bg_.x, bg_.y, 4), 1400, "#FFD2B8", dist=26, r=4)
    plight("NB_L_bg_b", (bg_.x + 6, bg_.y, 4), 700, PINK, dist=20, r=4)

# small stage by the beer garden
ss = m_of("Scena", 1)
small_stage = None
if ss:
    yaw = math.radians(-18.7 + 90); W, D = 14, 8
    box("NB_ScenaMica_platforma", ss.x, ss.y, 0, W, D, 1.2, BLACK, C_LAND, yaw)
    for i in (-1, 1):
        dx, dy = rot2(i * W / 2, 0, yaw)
        box(f"NB_ScenaMica_truss_{i}", ss.x + dx, ss.y + dy, 1.2, 0.5, 0.5, 7, STEEL, C_LAND, yaw)
    box("NB_ScenaMica_acoperis", ss.x, ss.y, 8.2, W + 1, D + 1, 0.5, DARK, C_LAND, yaw)
    bx, by = rot2(0, -D / 2 + 0.3, yaw)
    box("NB_ScenaMica_ecran", ss.x + bx, ss.y + by, 2.4, W - 3, 0.2, 4.5, NEON_V, C_LAND, yaw)
    fx, fy = rot2(0, D / 2, yaw)
    box("NB_ScenaMica_led", ss.x + fx, ss.y + fy, 8.0, W + 1, 0.15, 0.2, NEON_P, C_LAND, yaw)
    spot("NB_S_scena_mica", (ss.x + fx * 3, ss.y + fy * 3, 9), (ss.x, ss.y, 1), 2500, PINK, 50)
    small_stage = {"c": [ss.x, ss.y], "axis": list(rot2(1, 0, yaw)), "front": list(rot2(0, 1, yaw)), "w": W, "d": D, "roof": 8.5}

# Medical (south-east) and the info point
md = m_of("Medical")
if md:
    box("NB_Medical_cort", md.x, md.y, 0, 9, 6, 3.4, WHITE, C_LAND, math.radians(-18.7))
    box("NB_Medical_cruce_a", md.x, md.y, 3.4, 5, 1.4, 0.3, M("cruce", "#FF3B5C", emit=10), C_LAND, math.radians(-18.7))
    box("NB_Medical_cruce_b", md.x, md.y, 3.4, 1.4, 5, 0.3, M("cruce", "#FF3B5C", emit=10), C_LAND, math.radians(-18.7))
    plight("NB_L_medical", (md.x, md.y, 4), 500, "#FF8FA0", dist=16)
hd = m_of("Help Desk")
if hd:
    cyl("NB_Info", hd.x, hd.y, 0, 1.8, 2.6, WHITE, C_LAND, seg=20)
    text_mesh("NB_Info_i", "i", hd.x, hd.y, 2.7, 2.2, NEON_P, C_LAND, yaw=0)
    plight("NB_L_info", (hd.x, hd.y, 3), 300, PINK, dist=12)

# Lidl towers: two branded towers with an observation box
for name in ("Lidl Tower #1", "LIDL Tower #2"):
    q = m_of(name)
    if not q: continue
    tag = "1" if "#1" in name else "2"
    cyl(f"NB_LidlTower_{tag}", q.x, q.y, 0, 1.8, 18, M("lidl albastru", "#0050AA"), C_LAND, seg=12)
    box(f"NB_LidlTower_cutie_{tag}", q.x, q.y, 18, 6, 6, 3.2, M("lidl galben", "#FFF000", emit=0.5), C_LAND)
    box(f"NB_LidlTower_neon_{tag}", q.x, q.y, 21.2, 6.4, 6.4, 0.25, NEON_P, C_LAND)
    plight(f"NB_L_lidl_{tag}", (q.x, q.y, 16), 500, "#FFF6B0", dist=18)

# outdoor gym, vending, the bus
sf = m_of("Stay Fit")
if sf:
    for k in range(6):
        dx, dy = rot2(-5 + k * 2, 0, math.radians(-18.7))
        beam(f"NB_StayFit_bara_{k}", (sf.x + dx, sf.y + dy - 1, 0), (sf.x + dx, sf.y + dy - 1, 2.4), 0.08, NEON_I, C_LAND)
for k, q in enumerate([Vector(p["m"]) for p in P if p["name"].lower() == "vending machines"]):
    box(f"NB_Vending_{k}", q.x, q.y, 0, 2.6, 0.9, 2.0, M("vending", "#2B1F3A", emit=0.0), C_LAND)
    box(f"NB_Vending_ecran_{k}", q.x, q.y - 0.47, 0.6, 2.2, 0.05, 1.2, NEON_I, C_LAND)
tb = m_of("The Bus")
if tb:
    box("NB_Bus", tb.x, tb.y, 0.4, 11, 2.6, 2.8, M("autobuz roz", PINK, rough=0.4), C_LAND, math.radians(-18.7 + 25))
    box("NB_Bus_geamuri", tb.x, tb.y, 1.9, 11.05, 2.65, 0.9, WARM, C_LAND, math.radians(-18.7 + 25))

# Hype Play keeps the BP hype dome; the Space Theater and the two stages keep their builds (recoloured above).
# street-level glow on the promenade: pink festoons between neighbouring stands
pairs = 0
blist = list(pos.items())
for a, va in blist:
    best = None
    for b, vb in blist:
        if b <= a: continue
        d = (vb - va).length
        if 9 < d < 16 and (best is None or d < best[0]): best = (d, b, vb)
    if best and pairs < 60 and rng.random() < 0.55:
        festoon(f"NB_Ghirlanda_{a}_{best[1]}", tuple(va), tuple(best[2]), 4.2, 0.6, 8, C_LAND, NEON_P if pairs % 2 else BULB); pairs += 1

# ------------------------------------------------------------------ 3b. the lawns: NIBIRU chill gardens
# BP fills its lawns with the main stage, VIP and camping; NIBIRU is an open seaside park, so its empty lawns become
# chill gardens: pink parasols with bean bags, picnic blankets, hammocks, giant glowing flowers and planet lamps.
import numpy as np
_g = bpy.data.objects.get("Teren_harta_oficiala"); _mi = bpy.data.images.get("teren_masca")
_lawn = None
if _g and _mi:
    vs = [_g.matrix_world @ v.co for v in _g.data.vertices]
    _o, _eu, _ev = vs[0], vs[1] - vs[0], vs[3] - vs[0]
    _det = _eu.x * _ev.y - _eu.y * _ev.x
    _W, _H = _mi.size
    _px = np.array(_mi.pixels[:], np.float32).reshape(_H, _W, 4)
    def _lawn(x, y):
        dx, dy = x - _o.x, y - _o.y
        u = (dx * _ev.y - dy * _ev.x) / _det; v = (_eu.x * dy - _eu.y * dx) / _det
        if not (0 <= u < 1 and 0 <= v < 1): return False
        r, g, b, a = _px[int(v * _H), int(u * _W)]
        return r > 0.9 and a > 0.95                          # pure lawn, inside the site
    def _sand(x, y):
        dx, dy = x - _o.x, y - _o.y
        u = (dx * _ev.y - dy * _ev.x) / _det; v = (_eu.x * dy - _eu.y * dx) / _det
        if not (0 <= u < 1 and 0 <= v < 1): return False
        r, g, b, a = _px[int(v * _H), int(u * _W)]
        return r < 0.1 and a > 0.95                          # open sand / paving inside the site
def lawn_ok(x, y, r=3.0):
    if _lawn is None: return False
    return all(_lawn(x + dx, y + dy) for dx, dy in ((0, 0), (r, 0), (-r, 0), (0, r), (0, -r)))
busy = [(Vector(v), 0.0) for v in pos.values()]
for nm in LANDMARK:
    for p_ in P:
        if p_["name"] == nm: busy.append((Vector(p_["m"]), 6.0))
_hp = m_of("Hype Play")
if _hp: busy.append((_hp, 80.0))
def in_crowd(x, y):                                          # the stage fields stay clear for the crowds
    for key in ("B", "C"):
        st_ = BP_STAGES[key]; f_ = Vector(st_["front"]); a_ = Vector((f_.y, -f_.x)); c_ = Vector(st_["c"])
        q = Vector((x, y)) - c_; d = q.dot(f_); s_ = abs(q.dot(a_))
        if -st_["d"] < d < 85 and s_ < st_["w"] / 2 + 45: return True
    return False
def far_from_busy(x, y, d):
    q = Vector((x, y)); return not in_crowd(x, y) and all((q - b).length > d + r for b, r in busy)

C_GARD = coll("26 Gradini NIBIRU", C_NB)
PARASOL = [M(f"umbrela {h}", h, rough=0.6, emit=0.3) for h in ("#FF8FC4", "#FFFFFF", "#C79BFF", "#FF4FA3", "#FFC6E0")]
BEAN = [M(f"fotoliu {h}", h, rough=0.7, emit=0.15) for h in ("#FF4FA3", "#FFC6E0", "#9B6BFF", "#FFFFFF", "#FF8FC4", "#9FE8FF")]
BLANKET = [M(f"patura {h}", h, rough=0.9, emit=0.12) for h in ("#FFC6E0", "#FF8FC4", "#C79BFF", "#FFFFFF", "#FF6FD8")]
PETAL = [M(f"petala {h}", h, emit=6, ehx=h) for h in (PINK, HOT, LILAC, "#FF6FD8", ICE)]
STEM = M("tulpina", "#3A1B3E", rough=0.6)
garden_people = []
def parasol_set(x, y, tag):
    pm = PARASOL[rng.randrange(len(PARASOL))]
    cyl(f"NB_Umbrela_stalp_{tag}", x, y, 0, 0.07, 2.6, STEEL, C_GARD, seg=6)
    cyl(f"NB_Umbrela_{tag}", x, y, 2.3, 2.3, 0.55, pm, C_GARD, seg=8, r2=0.12)
    for k in range(rng.randint(2, 4)):
        a = rng.uniform(0, 6.28); r_ = rng.uniform(1.4, 2.2)
        ob = sphere(f"NB_Fotoliu_{tag}_{k}", x + r_ * math.cos(a), y + r_ * math.sin(a), 0.35, 0.65, BEAN[rng.randrange(len(BEAN))], C_GARD, seg=6, rings=4)
        ob.scale = (1.15, 1.0, 0.55)
        if rng.random() < 0.6: garden_people.append((x + r_ * math.cos(a), y + r_ * math.sin(a), a + math.pi, "sit"))
def blanket(x, y, tag):
    yaw = rng.uniform(0, 3.14)
    box(f"NB_Patura_{tag}", x, y, 0.02, 3.0, 2.2, 0.05, BLANKET[rng.randrange(len(BLANKET))], C_GARD, yaw)
    for k in range(rng.randint(1, 3)):
        garden_people.append((x + rng.uniform(-1, 1), y + rng.uniform(-0.8, 0.8), rng.uniform(0, 6.28), "sit"))
def glow_flower(x, y, tag, h):
    cyl(f"NB_Floare_tija_{tag}", x, y, 0, 0.14, h, STEM, C_GARD, seg=6)
    pm = PETAL[rng.randrange(len(PETAL))]
    for k in range(6):
        a = k * math.pi / 3
        ob = sphere(f"NB_Floare_petala_{tag}_{k}", x + 0.9 * math.cos(a), y + 0.9 * math.sin(a), h, 0.75, pm, C_GARD, seg=6, rings=3)
        ob.scale = (1.0, 0.55, 0.22); ob.rotation_euler = (0, 0, a)
    sphere(f"NB_Floare_mijloc_{tag}", x, y, h + 0.1, 0.45, NEON_W, C_GARD, seg=6, rings=4)
def hammocks(x, y, tag):
    yaw = rng.uniform(0, 3.14)
    for k in range(3):
        dx, dy = rot2(0, (k - 1) * 2.4, yaw)
        for s in (-1, 1):
            ex, ey = rot2(s * 2.2, 0, yaw)
            cyl(f"NB_Hamac_stalp_{tag}_{k}_{s}", x + dx + ex, y + dy + ey, 0, 0.09, 1.9, WOOD, C_GARD, seg=6)
        box(f"NB_Hamac_{tag}_{k}", x + dx, y + dy, 0.75, 4.0, 1.0, 0.12, BLANKET[(k + len(tag)) % len(BLANKET)], C_GARD, yaw)
        if rng.random() < 0.5: garden_people.append((x + dx, y + dy, yaw, "sit"))
def planet_lamp(x, y, tag):
    cyl(f"NB_Lampa_planeta_stalp_{tag}", x, y, 0, 0.1, 3.4, DARK, C_GARD, seg=6)
    sphere(f"NB_Lampa_planeta_{tag}", x, y, 3.9, 0.55, M("planeta lampa", PINK, emit=8, ehx=PINK), C_GARD, seg=8, rings=5)
    torus(f"NB_Lampa_planeta_inel_{tag}", x, y, 3.9, 0.95, 0.05, NEON_W, C_GARD, seg=16, rseg=3, rot=(0.4, 0.2, 0))

n_gard = {"parasol": 0, "blanket": 0, "flower": 0, "hammock": 0, "lamp": 0}
centres = []
for _ in range(6000):
    x, y = rng.uniform(-320, 260), rng.uniform(-230, 200)
    if not lawn_ok(x, y, 6) or not far_from_busy(x, y, 14): continue
    if any((Vector((x, y)) - c).length < 24 for c in centres): continue
    centres.append(Vector((x, y)))
    kind = rng.choices(["parasol", "blanket", "flower", "hammock"], [5, 3, 3, 1])[0]
    tag = f"{len(centres)}"
    if kind == "parasol":
        for k in range(rng.randint(3, 6)):
            px_, py_ = x + rng.uniform(-8, 8), y + rng.uniform(-8, 8)
            if lawn_ok(px_, py_, 2.5): parasol_set(px_, py_, f"{tag}_{k}"); n_gard["parasol"] += 1
    elif kind == "blanket":
        for k in range(rng.randint(4, 9)):
            px_, py_ = x + rng.uniform(-10, 10), y + rng.uniform(-10, 10)
            if lawn_ok(px_, py_, 2): blanket(px_, py_, f"{tag}_{k}"); n_gard["blanket"] += 1
    elif kind == "flower":
        for k in range(rng.randint(3, 6)):
            px_, py_ = x + rng.uniform(-7, 7), y + rng.uniform(-7, 7)
            if lawn_ok(px_, py_, 1.5): glow_flower(px_, py_, f"{tag}_{k}", rng.uniform(2.2, 4.8)); n_gard["flower"] += 1
        plight(f"NB_L_flori_{tag}", (x, y, 4), 900, PINK, dist=20, r=3)
    else:
        hammocks(x, y, tag); n_gard["hammock"] += 1
    if rng.random() < 0.7:
        planet_lamp(x + rng.uniform(-5, 5), y + rng.uniform(-5, 5), tag); n_gard["lamp"] += 1
        plight(f"NB_L_gradina_{tag}", (x, y, 4.5), 650, rng.choice([PINK, LILAC, "#FFD2E4"]), dist=18, r=2)
print("NB gardens", len(centres), n_gard)

# open sand squares (the old VIP field, the wide plazas): a pink beach lounge - sunbeds in rows under parasols
def sand_ok(x, y, r):
    if _lawn is None: return False
    return all(_sand(x + dx, y + dy) for dx, dy in ((0, 0), (r, 0), (-r, 0), (0, r), (0, -r), (r * .7, r * .7), (-r * .7, -r * .7)))
SUNBED = [M(f"sezlong {h}", h, rough=0.6, emit=0.2) for h in ("#FFFFFF", "#FFC6E0", "#FF8FC4")]
lounges = []
for _ in range(5000):
    x, y = rng.uniform(-320, 260), rng.uniform(-230, 200)
    if len(lounges) >= 16 or not sand_ok(x, y, 16) or not far_from_busy(x, y, 18): continue
    if any((Vector((x, y)) - c).length < 40 for c in lounges + centres): continue
    lounges.append(Vector((x, y))); tag = f"L{len(lounges)}"; yaw = math.radians(-18.7 + 90 * rng.randrange(2))
    for i in range(-1, 2):
        for j in range(-2, 2):
            dx, dy = rot2(j * 5.0 + 2.5, i * 6.0, yaw); px_, py_ = x + dx, y + dy
            if not sand_ok(px_, py_, 3): continue
            pm = PARASOL[(i + j) % len(PARASOL)]
            cyl(f"NB_Plaja_stalp_{tag}_{i}_{j}", px_, py_, 0, 0.06, 2.5, STEEL, C_GARD, seg=6)
            cyl(f"NB_Plaja_umbrela_{tag}_{i}_{j}", px_, py_, 2.25, 2.1, 0.5, pm, C_GARD, seg=8, r2=0.1)
            for s_ in (-1, 1):
                ex, ey = rot2(s_ * 1.3, 0.6, yaw)
                box(f"NB_Sezlong_{tag}_{i}_{j}_{s_}", px_ + ex, py_ + ey, 0, 0.75, 2.0, 0.38, SUNBED[(i * 3 + j + s_) % 3], C_GARD, yaw)
                if rng.random() < 0.45: garden_people.append((px_ + ex, py_ + ey, yaw, "sit"))
    plight(f"NB_L_plaja_{tag}", (x, y, 5), 900, "#FFD2E4", dist=24, r=3)
print("NB lounges", len(lounges))

# ------------------------------------------------------------------ 4. people
def free_spot(x, y):
    for v in pos.values():
        if (v - Vector((x, y))).length < 3.2: return False
    return True
people = []
def crowd(c, front, n, depth, width, kind="party"):
    ax = Vector((front[1], -front[0]))
    for _ in range(n):
        d = rng.uniform(4, depth); s = rng.uniform(-width / 2, width / 2) * (0.6 + d / depth * 0.6)
        x = c[0] + front[0] * d + ax.x * s; y = c[1] + front[1] * d + ax.y * s
        people.append((x, y, math.atan2(-front[1], -front[0]) + rng.uniform(-0.4, 0.4), kind))
for key in ("B", "C"):
    st_ = BP_STAGES[key]; x, y = st_["c"]; f = Vector(st_["front"])
    crowd((x + f.x * st_["d"] / 2, y + f.y * st_["d"] / 2), (f.x, f.y), 3200 if key == "C" else 2000, 70 if key == "C" else 50, 80 if key == "C" else 60)
if small_stage:
    crowd(small_stage["c"], small_stage["front"], 260, 20, 20)
for v in pos.values():                                       # queues and browsers at the stands
    for _ in range(rng.randint(4, 10)):
        x, y = v.x + rng.uniform(-6, 6), v.y + rng.uniform(-6, 6)
        if free_spot(x, y): people.append((x, y, rng.uniform(0, 6.28), "stand"))
if bg_:
    for _ in range(110):
        x, y = bg_.x + rng.uniform(-13, 13), bg_.y + rng.uniform(-8, 8); people.append((x, y, rng.uniform(0, 6.28), "sit"))
for name in ("Nibiru", "Muzeul Planetelor", "Poarta Acces", "Fly Tower", "Enterprise", "Pendul", "Pista cu masinute"):
    q = m_of(name)
    if q:
        for _ in range(45):
            a = rng.uniform(0, 6.28); r = rng.uniform(6, 20); people.append((q.x + r * math.cos(a), q.y + r * math.sin(a), rng.uniform(0, 6.28), "stand"))
for ob in sc.objects:                                         # people strolling the lit alleys
    if ob.type == "LIGHT" and ob.name.startswith("Felinar"):
        for _ in range(rng.randint(2, 7)):
            x, y = ob.location.x + rng.uniform(-9, 9), ob.location.y + rng.uniform(-9, 9)
            if free_spot(x, y): people.append((x, y, rng.uniform(0, 6.28), "stand"))
people += garden_people
print("NB people", len(people))

# ------------------------------------------------------------------ 5. save, preview renders, export
sc["nb_built"] = True
out_blend = HERE + "/nibiru-harta-noapte.blend"
bpy.ops.wm.save_as_mainfile(filepath=out_blend, copy=True)
print("NB saved", out_blend)

def render_view(cam_name, fn, res=(1600, 1000), samples=24):
    cam = bpy.data.objects.get(cam_name)
    if not cam: print("no camera", cam_name); return
    sc.camera = cam; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 88
    try: sc.eevee.taa_render_samples = samples
    except Exception: pass
    sc.render.filepath = fn; bpy.ops.render.render(write_still=True); print("NB render", fn)

if "--render" in ARGS:
    os.makedirs(HERE + "/renders", exist_ok=True)
    render_view("Cam_3D", HERE + "/renders/nibiru-noapte-3d.jpg")
    render_view("Cam_Food", HERE + "/renders/nibiru-noapte-promenada.jpg")
    render_view("Cam_Sus", HERE + "/renders/nibiru-noapte-sus.jpg", res=(1600, 1280))

if "--export" in ARGS:
    sys.path.insert(0, MAP)
    import importlib, export_3d as E
    importlib.reload(E)
    E.OUT = APP + "/map3d-nibiru"
    os.makedirs(E.OUT, exist_ok=True)
    print("NB ground near", E.bake_ground("night", "near", 4096))
    print("NB ground near 2048", E.bake_ground("night", "near", 2048))
    print("NB ground far", E.bake_ground("night", "far", 1024))
    print("NB glb", E.export_all())
    print("NB people bytes", E.export_people(people))
    st = {k: BP_STAGES[k] for k in ("B", "C")}
    if small_stage:
        st["S"] = {k: ([round(v, 4) for v in val] if isinstance(val, list) else val) for k, val in small_stage.items()}
    hp = m_of("Hype Play")
    E.write_manifest({"variant": "night", "festival": "nibiru", "home": [60.0, 25.0],
                      "ground": {"near": {"4096": "ground-near-night-4096.webp", "2048": "ground-near-night-2048.webp"}, "far": "ground-far-night-1024.webp"},
                      "models": {"core": "festival-core.glb", "trees": "festival-copaci.glb", "surround": "festival-imprejurimi.glb"},
                      "stages": st, "hype": [[round(hp.x + 12 * math.cos(a), 1), round(hp.y + 12 * math.sin(a), 1)] for a in (0, 1.6, 3.2, 4.8)] if hp else []})
    print("NB export done")
