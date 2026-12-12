# Texture pass, run after build_map_v2.py + build_map_v3_details.py (same namespace):
#  - procedural textures on every material (wood, planks, metal, fabric, foliage, bark, stone, LED pixels)
#  - the empty land around the festival becomes patchwork farm fields with hedges, bushes and tree clumps
#  - lawns get mowing stripes, micro grass detail, bushes and flower beds
import bpy, math, random
import numpy as np

C_SURR = coll("14 Imprejurimi (campuri, tufisuri)", ROOT)
trng5 = random.Random(55)

# ------------------------------------------------------------------ generic material texturing
def _scaled(rgba, f):
    return [min(1.0, c * f) for c in rgba[:3]] + [1]

def texturize(m, kind, scale=1.0):
    if not m.use_nodes: return
    nt = m.node_tree; b = nt.nodes.get("Principled BSDF")
    if b is None or b.inputs["Base Color"].is_linked: return
    base = list(b.inputs["Base Color"].default_value)
    N = nt.nodes.new; Lk = nt.links.new
    tc = N("ShaderNodeTexCoord"); mp = N("ShaderNodeMapping"); Lk(tc.outputs["Object"], mp.inputs["Vector"])
    mp.inputs["Scale"].default_value = (scale, scale, scale)
    ramp = N("ShaderNodeValToRGB")
    lo, hi, bump_s, bump_d = 0.75, 1.12, 0.25, 0.05
    if kind == "wood":
        t = N("ShaderNodeTexWave"); t.wave_type = "BANDS"; t.inputs["Scale"].default_value = 3.0
        t.inputs["Distortion"].default_value = 6; t.inputs["Detail"].default_value = 3; fac = t.outputs["Fac"]; lo, hi = 0.7, 1.1
    elif kind == "planks":
        t = N("ShaderNodeTexBrick"); t.inputs["Scale"].default_value = 1.0; t.inputs["Brick Width"].default_value = 2.2
        t.inputs["Row Height"].default_value = 0.22; t.inputs["Mortar Size"].default_value = 0.012
        t.inputs["Color1"].default_value = (0.92, 0.92, 0.92, 1); t.inputs["Color2"].default_value = (0.78, 0.78, 0.78, 1)
        t.inputs["Mortar"].default_value = (0.35, 0.35, 0.35, 1); fac = t.outputs["Color"]; lo, hi, bump_s = 0.72, 1.12, 0.4
    elif kind == "metal":
        t = N("ShaderNodeTexWave"); t.wave_type = "BANDS"; t.bands_direction = "X"; t.inputs["Scale"].default_value = 6.0
        t.inputs["Distortion"].default_value = 0.2; fac = t.outputs["Fac"]; lo, hi, bump_s = 0.85, 1.08, 0.35
        b.inputs["Roughness"].default_value = 0.4
    elif kind == "fabric":
        t = N("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = 60; t.inputs["Detail"].default_value = 2; fac = t.outputs["Fac"]
        lo, hi, bump_s = 0.82, 1.1, 0.15
    elif kind == "foliage":
        t = N("ShaderNodeTexVoronoi"); t.inputs["Scale"].default_value = 5.0; fac = t.outputs["Distance"]
        lo, hi, bump_s, bump_d = 0.62, 1.25, 0.6, 0.15
    elif kind == "bark":
        t = N("ShaderNodeTexWave"); t.wave_type = "RINGS"; t.inputs["Scale"].default_value = 8; t.inputs["Distortion"].default_value = 8
        fac = t.outputs["Fac"]; lo, hi, bump_s = 0.6, 1.1, 0.6
    elif kind == "stone":
        t = N("ShaderNodeTexVoronoi"); t.inputs["Scale"].default_value = 2.5; t.feature = "DISTANCE_TO_EDGE"; fac = t.outputs["Distance"]
        lo, hi, bump_s = 0.7, 1.05, 0.5
    elif kind == "led":
        t = N("ShaderNodeTexBrick"); t.inputs["Scale"].default_value = 1.0; t.inputs["Brick Width"].default_value = 0.18
        t.inputs["Row Height"].default_value = 0.18; t.inputs["Mortar Size"].default_value = 0.035; t.offset = 0
        t.inputs["Color1"].default_value = (1, 1, 1, 1); t.inputs["Color2"].default_value = (0.8, 0.8, 0.8, 1)
        t.inputs["Mortar"].default_value = (0.05, 0.05, 0.05, 1); fac = t.outputs["Color"]; lo, hi, bump_s = 0.25, 1.0, 0.1
    elif kind == "court":
        t = N("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = 25; fac = t.outputs["Fac"]; lo, hi, bump_s = 0.9, 1.05, 0.05
    else:  # plastic / paint
        t = N("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = 12; t.inputs["Detail"].default_value = 3; fac = t.outputs["Fac"]
        lo, hi, bump_s = 0.88, 1.06, 0.08
    Lk(mp.outputs["Vector"], t.inputs["Vector"])
    ramp.color_ramp.elements[0].color = _scaled(base, lo); ramp.color_ramp.elements[1].color = _scaled(base, hi)
    Lk(fac, ramp.inputs["Fac"]); Lk(ramp.outputs["Color"], b.inputs["Base Color"])
    if kind == "led":  # LED pixel grid also modulates the glow
        Lk(ramp.outputs["Color"], b.inputs["Emission Color"])
    bm_ = N("ShaderNodeBump"); bm_.inputs["Strength"].default_value = bump_s; bm_.inputs["Distance"].default_value = bump_d
    Lk(fac, bm_.inputs["Height"]); Lk(bm_.outputs["Normal"], b.inputs["Normal"])

RULES = [  # (name contains, kind, scale)
    ("LED", "led", 1.0), ("Lemn", "wood", 1.0), ("Trunchi", "bark", 1.0), ("Perete stand", "planks", 1.0),
    ("VIP", "planks", 1.0), ("Structura", "metal", 1.0), ("Otel", "metal", 2.0), ("Stalp", "metal", 2.0),
    ("Acoperis", "metal", 1.0), ("Spital", "metal", 1.0), ("Toaleta", "plastic", 1.0), ("Hype podea", "stone", 0.6),
    ("Cort", "fabric", 1.0), ("Copertina", "fabric", 1.0), ("Tricou", "fabric", 4.0), ("Pantaloni", "fabric", 4.0),
    ("Coroana", "foliage", 1.0), ("Frunze", "foliage", 2.0), ("Piatra plaza", "stone", 1.0), ("Nisip plaza", "stone", 0.5),
    ("Pista roller", "court", 1.0), ("Teren baschet", "court", 1.0), ("Teren padel", "court", 1.0), ("Heliport", "stone", 0.4),
    ("Masina", "plastic", 1.0), ("Autobuz", "plastic", 1.0), ("Tren", "metal", 1.0), ("Cabina", "plastic", 1.0),
    ("Roz pal", "fabric", 1.0), ("Dom", "plastic", 1.0), ("Gard", "metal", 3.0), ("Sina", "metal", 3.0),
    ("Verde reciclare", "plastic", 1.0), ("Picior banca", "metal", 3.0), ("Lidl", "plastic", 1.0), ("Portocaliu", "court", 1.0),
]
done = 0
for m in list(bpy.data.materials):
    nm = m.name
    if nm.startswith(("Eticheta", "Text", "Raza", "Laser", "Artificii", "Teren harta", "Apa", "Lampa", "Felinar")): continue
    kind = None
    for key, k_, s_ in RULES:
        if key in nm: kind, sc_ = k_, s_; break
    if kind is None and nm.startswith("Brand ") and nm.endswith(" 0.0"): kind, sc_ = "fabric", 1.0
    if kind is None and nm.startswith(("Magenta", "Verde BP", "Galben", "Rosu", "Alb", "Negru", "Turcoaz", "Acoperis")): kind, sc_ = "plastic", 1.0
    if kind:
        texturize(m, kind, sc_); done += 1

# ------------------------------------------------------------------ site mask (alpha): inside festival / camping / parking
yy, xx = np.mgrid[0:H, 0:W]
def raster_poly(poly):
    inside = np.zeros((H, W), bool); n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[i - 1]
        cond = (y1 > yy) != (y2 > yy)
        with np.errstate(divide="ignore", invalid="ignore"):
            xint = (x2 - x1) * (yy - y1) / (y2 - y1 + 1e-9) + x1
        inside ^= cond & (xx < xint)
    return inside
site = raster_poly(T.OUTLINE_M) | raster_poly(T.CAMPING_M) | raster_poly(T.PARKING_M)
sm = boxf(site.astype(np.float32), 4) / 81.0
mi_ = bpy.data.images.get("teren_masca")
px_ = np.array(mi_.pixels[:], np.float32).reshape(H, W, 4)
px_[..., 3] = sm[::-1]
mi_.pixels[:] = px_.ravel(); mi_.update()
mi_.filepath_raw = MAP_DIR + "/ref/teren_masca.png"; mi_.save()

# ------------------------------------------------------------------ patchwork farm fields (shared node recipe)
FIELD_COLS = ["#6FA544", "#8DB34E", "#A9B85A", "#C9B766", "#B59B5E", "#7E9A45", "#5E8E3A", "#9CC05A"]
def patchwork(nt, coord_socket):
    N = nt.nodes.new; Lk = nt.links.new
    vor = N("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 0.008; Lk(coord_socket, vor.inputs["Vector"])
    edge = N("ShaderNodeTexVoronoi"); edge.feature = "DISTANCE_TO_EDGE"; edge.inputs["Scale"].default_value = 0.008; Lk(coord_socket, edge.inputs["Vector"])
    sepc = N("ShaderNodeSeparateColor"); Lk(vor.outputs["Color"], sepc.inputs[0])
    ramp = N("ShaderNodeValToRGB"); cr = ramp.color_ramp; cr.interpolation = "CONSTANT"
    while len(cr.elements) < len(FIELD_COLS): cr.elements.new(0.5)
    for i, c in enumerate(FIELD_COLS):
        cr.elements[i].position = i / len(FIELD_COLS); cr.elements[i].color = srgb(c)
    Lk(sepc.outputs["Red"], ramp.inputs["Fac"])
    rows = N("ShaderNodeTexWave"); rows.inputs["Scale"].default_value = 0.35; rows.inputs["Distortion"].default_value = 0.5
    Lk(coord_socket, rows.inputs["Vector"])
    rmix = N("ShaderNodeMix"); rmix.data_type = "RGBA"; rmix.blend_type = "MULTIPLY"; rmix.inputs["Factor"].default_value = 0.18
    Lk(ramp.outputs["Color"], rmix.inputs[6]); Lk(rows.outputs["Color"], rmix.inputs[7])
    nz = N("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 0.6; nz.inputs["Detail"].default_value = 6; Lk(coord_socket, nz.inputs["Vector"])
    nmix = N("ShaderNodeMix"); nmix.data_type = "RGBA"; nmix.blend_type = "OVERLAY"; nmix.inputs["Factor"].default_value = 0.25
    Lk(rmix.outputs[2], nmix.inputs[6]); Lk(nz.outputs["Color"], nmix.inputs[7])
    hedge = N("ShaderNodeMapRange"); hedge.inputs["From Min"].default_value = 0.0; hedge.inputs["From Max"].default_value = 0.035
    hedge.inputs["To Min"].default_value = 1.0; hedge.inputs["To Max"].default_value = 0.0; Lk(edge.outputs["Distance"], hedge.inputs["Value"])
    hmix = N("ShaderNodeMix"); hmix.data_type = "RGBA"; Lk(hedge.outputs["Result"], hmix.inputs["Factor"])
    Lk(nmix.outputs[2], hmix.inputs[6]); hmix.inputs[7].default_value = srgb("#2F6A2C")
    return hmix.outputs[2], rows.outputs["Fac"]

# exterior plane
ext = bpy.data.objects["Teren_exterior"]; em = bpy.data.materials.new("Campuri agricole"); em.use_nodes = True
ent = em.node_tree; eb = ent.nodes["Principled BSDF"]; eb.inputs["Roughness"].default_value = 0.95
etc = ent.nodes.new("ShaderNodeTexCoord")
col_out, rows_fac = patchwork(ent, etc.outputs["Object"])
ent.links.new(col_out, eb.inputs["Base Color"])
ebump = ent.nodes.new("ShaderNodeBump"); ebump.inputs["Strength"].default_value = 0.3; ent.links.new(rows_fac, ebump.inputs["Height"])
ent.links.new(ebump.outputs[0], eb.inputs["Normal"])
ext.data.materials.clear(); ext.data.materials.append(em)

# ground plane: lawns get mowing stripes + micro detail; grass outside the site becomes patchwork fields
gnt = gm.node_tree; G = gnt.nodes.new; GL = gnt.links.new
gtc = next(n for n in gnt.nodes if n.bl_idname == "ShaderNodeTexCoord")
gimg = next(n for n in gnt.nodes if n.bl_idname == "ShaderNodeTexImage")
gm3 = next(n for n in gnt.nodes if n.bl_idname == "ShaderNodeMix" and n.inputs["Factor"].links and
           n.inputs["Factor"].links[0].from_node.bl_idname == "ShaderNodeMapRange" and n.inputs[7].links and
           n.inputs[7].links[0].from_node.bl_idname == "ShaderNodeMix" and n.inputs[7].links[0].from_node.blend_type == "MULTIPLY")
lawn_src = gm3.inputs[7].links[0].from_socket
stripes = G("ShaderNodeTexWave"); stripes.wave_type = "BANDS"; stripes.bands_direction = "X"; stripes.inputs["Scale"].default_value = 0.11
stripes.wave_profile = "SIN"; GL(gtc.outputs["Object"], stripes.inputs["Vector"])
st_mix = G("ShaderNodeMix"); st_mix.data_type = "RGBA"; st_mix.blend_type = "OVERLAY"; st_mix.inputs["Factor"].default_value = 0.09
GL(lawn_src, st_mix.inputs[6]); GL(stripes.outputs["Color"], st_mix.inputs[7])
micro = G("ShaderNodeTexNoise"); micro.inputs["Scale"].default_value = 18; micro.inputs["Detail"].default_value = 8
GL(gtc.outputs["Object"], micro.inputs["Vector"])
mc_mix = G("ShaderNodeMix"); mc_mix.data_type = "RGBA"; mc_mix.blend_type = "OVERLAY"; mc_mix.inputs["Factor"].default_value = 0.35
GL(st_mix.outputs[2], mc_mix.inputs[6]); GL(micro.outputs["Color"], mc_mix.inputs[7])
farm_col, farm_rows = patchwork(gnt, gtc.outputs["Object"])
site_mix = G("ShaderNodeMix"); site_mix.data_type = "RGBA"; GL(gimg.outputs["Alpha"], site_mix.inputs["Factor"])
GL(farm_col, site_mix.inputs[6]); GL(mc_mix.outputs[2], site_mix.inputs[7])
GL(site_mix.outputs[2], gm3.inputs[7])
gimg.image.alpha_mode = "CHANNEL_PACKED"

# ------------------------------------------------------------------ filling the surroundings: bushes, tree clumps, hay bales
def near_rail(x, y, d=14):
    r_ = L["rail"]
    for i in range(len(r_) - 1):
        (x1, y1), (x2, y2) = r_[i], r_[i + 1]
        dx, dy = x2 - x1, y2 - y1; t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
        if math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) < d: return True
    return False
sea_polys = [[mP(p) for p in T.SEA_M], ex]
def outside_ok(x, y, margin=12):
    if poly_contains((x, y), L["outline"]) or poly_contains((x, y), L["camping"]) or poly_contains((x, y), L["parking"]): return False
    if any(poly_contains((x, y), s) for s in sea_polys): return False
    if near_rail(x, y): return False
    # keep a margin around the festival fence
    o = L["outline"]
    for i in range(0, len(o)):
        if math.hypot(x - o[i][0], y - o[i][1]) < margin: return False
    return True
sb = MB("Tufisuri_si_copaci_exterior", [M("Tufis", "#3E7F36", rough=0.9), M("Tufis deschis", "#5E9B45", rough=0.9),
                                         M("Coroana inchisa", "#2F7D3B", rough=0.9), m_trunk, M("Balot fan", "#D9B25C", rough=0.95)])
R_ = 1500
n_b = n_t = n_h = 0
# tree clumps
for _ in range(260):
    cx_, cy_ = trng5.uniform(-R_, R_), trng5.uniform(-R_, R_)
    if not outside_ok(cx_, cy_, 30): continue
    for k_ in range(trng5.randint(4, 14)):
        x, y = cx_ + trng5.gauss(0, 12), cy_ + trng5.gauss(0, 12)
        if not outside_ok(x, y): continue
        s = trng5.uniform(0.9, 1.6); F = frame(x, y, 0)
        sb.cyl(F, (0, 0, 1.6 * s), 0.35 * s, 3.2 * s, 3, seg=6, r2=0.22 * s)
        sb.ico(F, (0, 0, 4.8 * s), 3.0 * s, 2, sub=1, scale=(1, 1, 0.9)); n_t += 1
# scattered bushes
for _ in range(4500):
    x, y = trng5.uniform(-R_, R_), trng5.uniform(-R_, R_)
    if not outside_ok(x, y): continue
    s = trng5.uniform(0.6, 1.5)
    sb.ico(frame(x, y, 0), (0, 0, 0.6 * s), 1.2 * s, trng5.randrange(2), sub=1, scale=(1.3, 1.0, 0.7)); n_b += 1
# hay bales in a few fields
for _ in range(60):
    cx_, cy_ = trng5.uniform(-R_, R_), trng5.uniform(-R_, R_)
    if not outside_ok(cx_, cy_, 40): continue
    for k_ in range(trng5.randint(3, 9)):
        x, y = cx_ + k_ * 9 + trng5.uniform(-2, 2), cy_ + trng5.uniform(-3, 3)
        if outside_ok(x, y): sb.cyl(frame(x, y, 0), (0, 0, 0.75), 0.75, 1.3, 4, seg=12, rot=(math.radians(90), 0, 0)); n_h += 1
sb.finish(C_SURR)

# ------------------------------------------------------------------ lawns inside the festival: bushes and flower beds
fb = MB("Tufisuri_si_flori_peluze", [M("Tufis", "#3E7F36", rough=0.9), M("Floare roz", "#FF5FC8", emit=0.2), M("Floare galbena", "#FFD23F", emit=0.2),
                                      M("Floare alba", "#FFFFFF"), M("Floare mov", "#A855F7", emit=0.2)])
ys_, xs_ = np.nonzero((ground == 2) & site)
pick = np.random.default_rng(9).choice(len(xs_), 6000, replace=False)
n_f = 0
for j in pick:
    x, y = mP((int(xs_[j]), int(ys_[j])))
    if not poly_contains((x, y), L["outline"]) or not free(x, y): continue
    if n_f % 3 == 0:
        fb.ico(frame(x, y, 0), (0, 0, 0.5), trng5.uniform(0.7, 1.3), 0, sub=1, scale=(1.3, 1.1, 0.7))
    else:  # flower bed: a cluster of tiny blossoms
        col = 1 + trng5.randrange(4)
        for k_ in range(7):
            fb.ico(frame(x + trng5.uniform(-1, 1), y + trng5.uniform(-1, 1), 0), (0, 0, 0.18), 0.17, col, sub=1)
    n_f += 1
    if n_f > 900: break
fb.finish(C_DET)

result = {"textured_materials": done, "ext_trees": n_t, "ext_bushes": n_b, "hay": n_h, "lawn_items": n_f}
