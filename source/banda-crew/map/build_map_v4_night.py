# Night pass, run after build_map_v2.py + build_map_v3_details.py in the same namespace.
# Dark sky + moonlight, glowing screens/signs/windows, street lamps, stage washes, beams, lasers,
# fireworks, lit hype zone and camping lanterns, bloom in the compositor.
import bpy, math, random
import numpy as np
from mathutils import Vector

C_NIGHT = coll("13 Lumini de noapte", ROOT)
nrng = random.Random(77)

def mat_emit(name, strength, color=None):
    m = bpy.data.materials.get(name)
    if not m: return
    b = m.node_tree.nodes.get("Principled BSDF")
    if not b: return
    if color: b.inputs["Emission Color"].default_value = srgb(color)
    elif tuple(b.inputs["Emission Color"].default_value)[:3] in ((0, 0, 0), (1, 1, 1)):
        b.inputs["Emission Color"].default_value = b.inputs["Base Color"].default_value
    b.inputs["Emission Strength"].default_value = strength

# ------------------------------------------------------------------ glowing materials
for n_, s_ in (("LED verde", 22), ("LED magenta", 22), ("LED alb", 16), ("Magenta BP", 2.5), ("Verde BP", 12),
               ("Eticheta alba", 3), ("Text bar", 10), ("Galben", 3), ("Dom verde", 4), ("Hype podea", 0)):
    mat_emit(n_, s_)
mat_emit("Lampa", 35, "#FFD9A0")
mat_emit("Interior intunecat", 5, "#FFB45E")          # serving windows / doors glow warm
mat_emit("Dom teatru", 2.2); mat_emit("Dom mic", 2.0)
mat_emit("Lidl galben", 2.0); mat_emit("Spital", 0.6)
for m in bpy.data.materials:
    if m.name.startswith("Brand ") and m.name.endswith(" 0.6"):
        mat_emit(m.name, 7)                            # sign lettering
    elif m.name.startswith("Brand ") and m.name.endswith(" 0.0"):
        mat_emit(m.name, 0.9)                          # sign boards / counters lit softly
wb = bpy.data.materials["Apa"].node_tree.nodes["Principled BSDF"]
wb.inputs["Base Color"].default_value = srgb("#0A1630"); wb.inputs["Roughness"].default_value = 0.04

# ------------------------------------------------------------------ sky & moon
sc.world.node_tree.nodes["Background"].inputs[0].default_value = srgb("#0B1030")
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.35
moon = bpy.data.objects["Soare"]; moon.data.energy = 0.12; moon.data.color = (0.62, 0.72, 1.0)
moon.rotation_euler = (math.radians(50), 0, math.radians(150))
bpy.data.objects["Lumina_cer"].data.energy = 0.04

def point(name, loc, energy, color, radius=0.3, shadow=False, dist=None):
    ld = bpy.data.lights.new(name, "POINT"); ld.energy = energy; ld.color = color; ld.shadow_soft_size = radius
    ld.use_shadow = shadow
    if dist:
        ld.use_custom_distance = True; ld.cutoff_distance = dist
    ob = bpy.data.objects.new(name, ld); ob.location = loc; C_NIGHT.objects.link(ob); return ob

def spot(name, loc, target, energy, color, size_deg=40, blend=0.4, shadow=True):
    ld = bpy.data.lights.new(name, "SPOT"); ld.energy = energy; ld.color = color
    ld.spot_size = math.radians(size_deg); ld.spot_blend = blend; ld.use_shadow = shadow; ld.shadow_soft_size = 0.5
    ob = bpy.data.objects.new(name, ld); ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); C_NIGHT.objects.link(ob); return ob

# ------------------------------------------------------------------ street lamps & booths
for k_, (x, y) in enumerate(lamps):
    point(f"Felinar_{k_:03d}", (x + 0.9, y, 5.5), 380, (1.0, 0.78, 0.5), dist=30)
for k_, (qx, qy, yaw) in enumerate(booth_fronts):
    point(f"Stand_lumina_{k_:03d}", (qx - math.sin(yaw) * 2.0, qy + math.cos(yaw) * 2.0, 2.6), 160, (1.0, 0.75, 0.45), dist=14)
for i, p in enumerate(P):
    if p["kind"] == "fac" and p["key"] == "bar":
        point(f"Bar_lumina_{i}", (p["pos"][0], p["pos"][1], 3.0), 900, (1.0, 0.3, 0.9), dist=22)
    elif p["kind"] == "partner":
        point(f"Partener_lumina_{i}", (p["pos"][0], p["pos"][1], 4.0), 700, (0.9, 0.9, 1.0), dist=20)
    elif p["kind"] == "fac" and p["key"] in ("wc", "topup", "atm", "info", "tickets", "checkin", "mai"):
        point(f"Fac_lumina_{i}", (p["pos"][0], p["pos"][1], 3.5), 300, (0.85, 0.95, 1.0), dist=15)
for i, e in enumerate(L["entrances"]):
    point(f"Intrare_lumina_{i}", (e["pos"][0], e["pos"][1], 8), 6000, (0.6, 1.0, 0.6), dist=40)

# ------------------------------------------------------------------ stage lighting, beams, lasers
def beam_mat(name, hexc, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial"); add = nt.nodes.new("ShaderNodeAddShader")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = srgb(hexc); em.inputs["Strength"].default_value = strength
    # fade along the beam using the generated Z coordinate of the cone
    tc = nt.nodes.new("ShaderNodeTexCoord"); sepz = nt.nodes.new("ShaderNodeSeparateXYZ")
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    nt.links.new(tc.outputs["Generated"], sepz.inputs[0]); nt.links.new(sepz.outputs["Z"], inv.inputs[1])
    nt.links.new(inv.outputs[0], mul.inputs[0]); mul.inputs[1].default_value = strength
    nt.links.new(mul.outputs[0], em.inputs["Strength"])
    nt.links.new(tr.outputs[0], add.inputs[0]); nt.links.new(em.outputs[0], add.inputs[1]); nt.links.new(add.outputs[0], o.inputs[0])
    m.surface_render_method = "BLENDED"; m.use_backface_culling = False
    return m
BEAM = {"g": beam_mat("Raza verde", "#3DFF5A", 1.6), "m": beam_mat("Raza magenta", "#FF3DF0", 1.6), "w": beam_mat("Raza alba", "#DDE8FF", 1.2)}
m_laser = M("Laser verde", "#00FF3C", emit=45)
m_laser_m = M("Laser magenta", "#FF00E6", emit=45)

def beam(name, start, direction, length, r_end, mat):
    d = Vector(direction).normalized()
    me = bpy.data.meshes.new(name); import bmesh as _b; bm_ = _b.new()
    _b.ops.create_cone(bm_, cap_ends=False, segments=16, radius1=0.4, radius2=r_end, depth=length)
    _b.ops.translate(bm_, vec=(0, 0, length / 2), verts=bm_.verts); bm_.to_mesh(me); bm_.free()
    ob = bpy.data.objects.new(name, me); ob.location = start
    ob.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); me.materials.append(mat)
    ob.visible_shadow = False
    C_NIGHT.objects.link(ob); return ob

for key, n_beams in (("A", 12), ("C", 10), ("B", 8)):
    cx_, cy_, ax, ay, nx, ny, w, d = stage_info[key]
    roof_front = Vector((cx_ + nx * (d / 2), cy_ + ny * (d / 2), 22.5))
    crowd = Vector((cx_ + nx * (d / 2 + 35), cy_ + ny * (d / 2 + 35), 0))
    # washes over the crowd and onto the deck
    for k_, (u, col) in enumerate(((-0.35, (0.2, 1.0, 0.3)), (0.0, (1.0, 0.25, 0.95)), (0.35, (0.4, 0.6, 1.0)))):
        src = roof_front + Vector((ax * u * w * 0.5, ay * u * w * 0.5, 0))
        spot(f"{key}_wash_{k_}", src, crowd + Vector((ax * u * w * 0.6, ay * u * w * 0.6, 0)), 1.6e5 if key == "A" else 9e4, col, 55, 0.5)
    point(f"{key}_scena_lumina", (cx_, cy_, 9), 2.5e4, (1.0, 0.85, 0.95), radius=3, shadow=False, dist=60)
    # sky beams fanning out from the roof
    for k_ in range(n_beams):
        t = (k_ / (n_beams - 1)) - 0.5
        u = t * w * 0.8
        src = Vector((cx_ + ax * u + nx * (d / 2 - 1), cy_ + ay * u + ny * (d / 2 - 1), 23))
        dirv = Vector((ax * t * 1.2 + nx * 0.35, ay * t * 1.2 + ny * 0.35, 1.0))
        beam(f"{key}_raza_{k_}", src, dirv, 190 if key == "A" else 140, 7, BEAM["gmw"[k_ % 3]])
    # lasers over the crowd
    for k_ in range(14 if key == "A" else 8):
        t = (k_ / ((14 if key == "A" else 8) - 1)) - 0.5
        src = (cx_ + nx * (d / 2), cy_ + ny * (d / 2), 14)
        L_ = 130 if key == "A" else 90
        end = (cx_ + nx * (d / 2 + L_) + ax * t * L_ * 1.4, cy_ + ny * (d / 2 + L_) + ay * t * L_ * 1.4, 9 + 6 * abs(t))
        tube(f"{key}_laser_{k_}", [src, end], 0.07, m_laser if k_ % 2 == 0 else m_laser_m, C_NIGHT)

# The Fool & Space Theatre
dcx, dcy = L["stages"]["D"]["c"]
point("D_lumina", (dcx, dcy, 6), 4000, (1.0, 0.7, 0.4), dist=30)
ix, iy = mP((1072, 820))
point("Teatru_lumina", (ix, iy, 14), 6000, (0.6, 0.4, 1.0), dist=40)

# hype zone: colourful club lights
hx_, hy_ = np.mean(np.array(Z["hype"]), 0)
for k_, col in enumerate([(1, 0.1, 0.9), (0.1, 1, 0.3), (0.2, 0.5, 1), (1, 0.9, 0.1), (1, 0.1, 0.9), (0.1, 1, 0.3), (0.2, 0.5, 1), (1, 0.3, 0.2)]):
    a_ = k_ / 8 * 2 * math.pi
    point(f"Hype_lumina_{k_}", (hx_ + 30 * math.cos(a_), hy_ + 40 * math.sin(a_), 9), 9000, col, radius=1, dist=45)
spot("Hype_spot", (hx_ + 6, hy_ - 2, 25), (hx_, hy_ - 25, 0), 6e4, (1, 0.3, 1), 60)
for k_ in range(6):
    beam(f"Hype_raza_{k_}", (hx_ + 6 + (k_ - 2.5) * 4, hy_ - 4, 8), (math.sin(k_) * 0.4, 0.3, 1), 120, 5, BEAM["mg"[k_ % 2]])

# ferris wheel, carousels
hxw, hyw = next(q["pos"] for q in P if q["kind"] == "exp" and q["key"] == "H")
point("Roata_lumina", (hxw, hyw, 16), 5000, (1, 0.3, 0.9), radius=2, dist=40)
ax_, ay_ = np.mean(np.array(Z["amusement"]), 0)
point("Amusement_lumina", (ax_, ay_, 8), 8000, (1.0, 0.6, 0.9), radius=2, dist=45)

# camping lanterns
camp = L["camping"]; cmn = np.min(np.array(camp), 0); cmx = np.max(np.array(camp), 0)
lan = MB("Felinare_camping", [M("Felinar camping", "#FFC870", emit=25)])
for k_ in range(160):
    x, y = nrng.uniform(cmn[0], cmx[0]), nrng.uniform(cmn[1], cmx[1])
    if poly_contains((x, y), camp):
        lan.ico(frame(x, y, 0), (0, 0, 1.0), 0.25, 0, sub=1)
        if k_ % 6 == 0: point(f"Camping_lumina_{k_}", (x, y, 1.5), 120, (1, 0.75, 0.45), dist=10)
lan.finish(C_NIGHT)

# fireworks above the main stages
def firework(name, c, R, hexc, n=110):
    fb = MB(name, [M(f"Artificii {hexc}", hexc, emit=40)])
    for k_ in range(n):
        z_ = nrng.uniform(-1, 1); t_ = nrng.uniform(0, 2 * math.pi); rr = math.sqrt(1 - z_ * z_)
        d_ = Vector((rr * math.cos(t_), rr * math.sin(t_), z_))
        p_ = Vector(c) + d_ * R * nrng.uniform(0.85, 1.0)
        fb.ico(frame(0, 0, 0), tuple(p_), 0.55, 0, sub=1)
        tail = Vector(c) + d_ * R * 0.55
        mid = (p_ + tail) / 2; L_ = (p_ - tail).length
        fb.cyl(frame(0, 0, 0) @ __import__("mathutils").Matrix.Translation(mid) @ d_.to_track_quat("Z", "Y").to_matrix().to_4x4(),
               (0, 0, 0), 0.12, L_, 0, seg=5, r2=0.02)
    ob = fb.finish(C_NIGHT); ob.visible_shadow = False
    point(f"{name}_lumina", c, 2.5e5, tuple(srgb(hexc)[:3]), radius=R * 0.5, dist=300)
cxA, cyA = L["stages"]["A"]["c"]; cxC, cyC = L["stages"]["C"]["c"]
firework("Artificii_1", (cxA - 20, cyA + 10, 115), 22, "#FFD36B")
firework("Artificii_2", (cxA + 35, cyA + 30, 95), 16, "#FF3DF0")
firework("Artificii_3", (cxC + 10, cyC + 20, 105), 18, "#3DFF5A")
firework("Artificii_4", (cxA + 5, cyA - 25, 135), 14, "#FFFFFF")

# ------------------------------------------------------------------ render settings + bloom
e = sc.eevee; e.use_raytracing = True; e.use_fast_gi = True; e.use_shadows = True; e.taa_render_samples = 64
sc.view_settings.view_transform = "Standard"; sc.view_settings.exposure = 0.4
ng = bpy.data.node_groups.get("Bloom noapte") or bpy.data.node_groups.new("Bloom noapte", "CompositorNodeTree")
ng.nodes.clear()
if not any(s.name == "Image" for s in ng.interface.items_tree):
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
rl = ng.nodes.new("CompositorNodeRLayers"); gl = ng.nodes.new("CompositorNodeGlare"); go = ng.nodes.new("NodeGroupOutput")
gl.inputs["Type"].default_value = "Bloom"; gl.inputs["Quality"].default_value = "High"
gl.inputs["Threshold"].default_value = 1.0; gl.inputs["Strength"].default_value = 0.9; gl.inputs["Size"].default_value = 0.6
ng.links.new(rl.outputs["Image"], gl.inputs["Image"]); ng.links.new(gl.outputs["Image"], go.inputs[0])
sc.compositing_node_group = ng
sc.render.use_compositing = True
result = {"lights": sum(1 for o in sc.objects if o.type == "LIGHT"), "objects": len(sc.objects)}
