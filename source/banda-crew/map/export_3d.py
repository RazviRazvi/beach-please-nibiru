# Export the festival for the in-app third-person 3D view (three.js), built for phones:
#  - ground: top-down orthographic bake (with shadows) -> near texture (1100 m) + far texture (4000 m)
#  - geometry: few merged meshes, flat colour materials, decimated vegetation, Draco-compressed .glb
#  - people: compact binary of positions/colours, drawn on the phone with one instanced mesh
# Run inside Blender with the day scene built (and the night pass for bake_ground("night")).
import bpy, bmesh, os, json, math, struct
import numpy as np
from mathutils import Vector

OUT = "/Users/alexmario/Downloads/crew-please/public/map3d"
NEAR = {"size": 1100.0, "cx": 0.0, "cy": 40.0}
FAR = {"size": 4000.0, "cx": 0.0, "cy": 40.0}

def sc(): return bpy.context.scene

FLAT_KEEP_IN_BAKE = ("Teren", "Marea", "Plaza", "Teren_baschet", "Teren_padel", "Roller", "Hype_zona", "Heliport",
                     "Plaja", "Amusement_park_podea", "Tufisuri_si_flori", "Cale_ferata", "Lbl_", "Gard")

def is_flat(ob):
    if ob.type == "FONT": return True
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    zmin, zmax = min(v.z for v in bb), max(v.z for v in bb)
    return zmax - zmin < 0.65 and zmax < 1.0

def classify(ob):
    """'skip' | 'bake' (flat, painted into the ground texture) | 'core' | 'trees' | 'surround' | 'people'"""
    n = ob.name; cols = [c.name for c in ob.users_collection]
    if ob.type not in ("MESH", "CURVE", "FONT"): return "skip"
    if any(c.startswith(("05 Pini", "10 Referinta", "13 Lumini")) for c in cols): return "skip"
    if n.startswith(("Pin_", "Fac_", "Badge_", "Firma_", "Referinta")): return "skip"
    if n == "Oameni_festival" or any(c.startswith("11 Oameni") for c in cols): return "skip"   # no people in the app
    if n in ("Teren_harta_oficiala", "Teren_exterior", "Marea_Neagra", "Marea_larg"): return "bake"
    if n.startswith("Tufisuri_si_flori"): return "bake"
    if n.startswith("Cale_ferata") or n.startswith("Lbl_") or ob.type == "FONT": return "bake"
    if n.startswith("Copaci"): return "trees"
    if n.startswith("Tufisuri_si_copaci_exterior"): return "surround"
    if is_flat(ob): return "bake"
    return "core"

# ------------------------------------------------------------------ ground bake
def bake_ground(variant, which="near", res=4096):
    s = sc(); g = NEAR if which == "near" else FAR
    os.makedirs(OUT, exist_ok=True)
    saved = {}
    for ob in s.objects:
        k = classify(ob) if ob.type in ("MESH", "CURVE", "FONT") else "skip"
        saved[ob.name] = (ob.visible_camera, ob.hide_render)
        if ob.name.startswith(("Pin_", "Fac_", "Badge_", "Oameni")) or any(c.name.startswith(("05 Pini", "11 Oameni")) for c in ob.users_collection):
            ob.hide_render = True
        elif k in ("core", "trees", "people", "surround"):
            ob.visible_camera = False            # still casts its shadow onto the ground
        if k == "surround" and which == "far":
            ob.visible_camera = True
        if "_raza_" in ob.name or "_laser_" in ob.name or ob.name.startswith("Artificii"):
            ob.hide_render = True
    cd = bpy.data.cameras.get("Cam_Bake") or bpy.data.cameras.new("Cam_Bake")
    cd.type = "ORTHO"; cd.ortho_scale = g["size"]; cd.clip_end = 5000
    co = bpy.data.objects.get("Cam_Bake") or bpy.data.objects.new("Cam_Bake", cd)
    if co.name not in s.collection.objects: s.collection.objects.link(co)
    co.location = (g["cx"], g["cy"], 1500); co.rotation_euler = (0, 0, 0)
    old = (s.camera, s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage, s.render.image_settings.file_format,
           s.render.image_settings.quality, s.render.image_settings.color_mode, s.render.use_compositing)
    s.camera = co; s.render.resolution_x = s.render.resolution_y = res; s.render.resolution_percentage = 100
    s.render.image_settings.file_format = "WEBP"; s.render.image_settings.quality = 84; s.render.image_settings.color_mode = "RGB"
    s.render.use_compositing = variant == "night"
    fn = f"{OUT}/ground-{which}-{variant}-{res}.webp"
    s.render.filepath = fn
    bpy.ops.render.render(write_still=True)
    (s.camera, s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage, s.render.image_settings.file_format,
     s.render.image_settings.quality, s.render.image_settings.color_mode, s.render.use_compositing) = old
    for ob in s.objects:
        if ob.name in saved: ob.visible_camera, ob.hide_render = saved[ob.name]
    return fn

# ------------------------------------------------------------------ flat export materials
def flat_color(m):
    """Representative colour of a (possibly procedural) material."""
    if not m or not m.use_nodes: return (0.8, 0.8, 0.8, 1), (0, 0, 0), 0.0, 0.6, 1.0
    b = m.node_tree.nodes.get("Principled BSDF")
    if not b: return (0.8, 0.8, 0.8, 1), (0, 0, 0), 0.0, 0.6, 1.0
    bc = b.inputs["Base Color"]
    if bc.is_linked and bc.links[0].from_node.bl_idname == "ShaderNodeValToRGB":
        els = bc.links[0].from_node.color_ramp.elements
        col = tuple(sum(e.color[i] for e in els) / len(els) for i in range(4))
    else:
        col = tuple(bc.default_value)
    ec = b.inputs["Emission Color"]
    if ec.is_linked and ec.links[0].from_node.bl_idname == "ShaderNodeValToRGB":
        els = ec.links[0].from_node.color_ramp.elements
        emc = tuple(sum(e.color[i] for e in els) / len(els) for i in range(3))
    else:
        emc = tuple(ec.default_value)[:3]
    es = b.inputs["Emission Strength"].default_value if not b.inputs["Emission Strength"].is_linked else 1.0
    return col, emc, es, b.inputs["Roughness"].default_value, b.inputs["Alpha"].default_value

_flat = {}
def export_mat(m):
    key = m.name if m else "_none"
    if key in _flat: return _flat[key]
    col, emc, es, rough, alpha = flat_color(m)
    nm = bpy.data.materials.new("X_" + key); nm.use_nodes = True
    b = nm.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = col; b.inputs["Roughness"].default_value = rough
    b.inputs["Emission Color"].default_value = (*emc, 1); b.inputs["Emission Strength"].default_value = min(es, 4.0) if es > 0.05 else 0.0
    if alpha < 1: b.inputs["Alpha"].default_value = alpha
    _flat[key] = nm
    return nm

# ------------------------------------------------------------------ merge + export
def merged_mesh(objs, name, decimate=None):
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new(); mats = []; mindex = {}
    for ob in objs:
        ev = ob.evaluated_get(dg)
        try:
            me = ev.to_mesh()
        except RuntimeError:
            continue
        if me is None or not len(me.polygons):
            ev.to_mesh_clear(); continue
        me.transform(ob.matrix_world)
        remap = []
        for slot in (ev.material_slots or [None]):
            m = slot.material if slot else None
            k = m.name if m else "_none"
            if k not in mindex:
                mindex[k] = len(mats); mats.append(export_mat(m))
            remap.append(mindex[k])
        tmp = bmesh.new(); tmp.from_mesh(me)
        for f in tmp.faces:
            f.material_index = remap[f.material_index] if f.material_index < len(remap) else remap[0]
        tme = bpy.data.meshes.new("tmp"); tmp.to_mesh(tme); tmp.free()
        bm.from_mesh(tme); bpy.data.meshes.remove(tme)
        ev.to_mesh_clear()
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new(name, me); sc().collection.objects.link(ob)
    if decimate:
        md = ob.modifiers.new("dec", "DECIMATE"); md.ratio = decimate
    return ob

def export_glb(name, objs, decimate=None):
    out_ob = merged_mesh(objs, name, decimate)
    for o in sc().objects: o.select_set(False)
    out_ob.select_set(True); bpy.context.view_layer.objects.active = out_ob
    fn = f"{OUT}/{name}.glb"
    bpy.ops.export_scene.gltf(filepath=fn, export_format="GLB", use_selection=True, export_apply=True,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                              export_draco_position_quantization=14, export_draco_normal_quantization=8,
                              export_materials="EXPORT", export_cameras=False, export_lights=False, export_yup=True,
                              use_active_scene=True)
    dg = bpy.context.evaluated_depsgraph_get()
    tris = sum(len(p.vertices) - 2 for p in out_ob.evaluated_get(dg).to_mesh().polygons); out_ob.evaluated_get(dg).to_mesh_clear()
    bpy.data.objects.remove(out_ob, do_unlink=True)
    return {"file": fn, "bytes": os.path.getsize(fn), "tris": tris}

def export_all():
    groups = {"core": [], "trees": [], "surround": []}
    for ob in sc().objects:
        k = classify(ob)
        if k in groups: groups[k].append(ob)
    r = {"core": export_glb("festival-core", groups["core"]),
         "trees": export_glb("festival-copaci", groups["trees"], decimate=0.35),
         "surround": export_glb("festival-imprejurimi", groups["surround"], decimate=0.3)}
    return r

def export_people(people):
    """people: (x, y, yaw, kind) in map metres. 8 bytes each: int16 x*10, int16 y*10, uint8 yaw, uint8 kind, uint8 shirt, uint8 skin."""
    import random
    rr = random.Random(9)
    with open(f"{OUT}/oameni.bin", "wb") as f:
        for (x, y, yaw, kind) in people:
            f.write(struct.pack("<hhBBBB", int(round(x * 10)), int(round(y * 10)), int((yaw % (2 * math.pi)) / (2 * math.pi) * 255),
                                {"stand": 0, "party": 1, "sit": 2}[kind], rr.randrange(12), rr.randrange(3)))
    return os.path.getsize(f"{OUT}/oameni.bin")

def write_manifest(extra=None):
    data = {"near": NEAR, "far": FAR, "up": "glTF +Y up; three (x, z) = (mapX, -mapY)",
            "people": {"file": "oameni.bin", "stride": 8}, **(extra or {})}
    json.dump(data, open(f"{OUT}/manifest.json", "w"), indent=1)
