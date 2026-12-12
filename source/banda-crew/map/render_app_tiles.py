# App map: oblique 2.5D orthographic render in overlapping chunks -> stitched 8192x5120 image ->
# WebP tile pyramid (256 px, zoom 0..5) + POI pixel positions for Leaflet (CRS.Simple).
# Usage inside Blender (scene already built, day or night):
#   exec(open(".../render_app_tiles.py").read()); setup_cam(); render_chunks("day", range(0, 8)); ...; build_tiles("day")
import bpy, os, math, json
import numpy as np
from mathutils import Vector, Euler
from bpy_extras.object_utils import world_to_camera_view

MAP_DIR = "/Users/alexmario/Downloads/crew-please/map"
APP_DIR = "/Users/alexmario/Downloads/crew-please/public/map"
CHUNK_DIR = "/private/tmp/claude-501/s/545990850522/scratchpad/chunks"
FULL_W, FULL_H = 12288, 5632
COLS, ROWS = 6, 4
MARGIN = 128
ORTHO = 780.0            # metres across the full image width
TILT = 58.0              # degrees away from looking straight down 
YAW = 180.0              # camera looks south: stage fronts and crowds face the viewer
TILE = 256
MAX_Z = 6                # level z has width FULL_W / 2^(MAX_Z - z)

def scene():
    return bpy.context.scene

def setup_cam():
    sc = scene(); L = json.loads(sc["bp_layout"])
    xs = [p[0] for p in L["outline"]]; ys = [p[1] for p in L["outline"]]
    cx, cy = (min(xs) + max(xs)) / 2 + 10, (min(ys) + max(ys)) / 2 - 20
    cam = bpy.data.objects.get("Cam_App")
    if cam is None:
        cd = bpy.data.cameras.new("Cam_App"); cd.type = "ORTHO"
        cam = bpy.data.objects.new("Cam_App", cd)
        (bpy.data.collections.get("09 Camere & lumini") or sc.collection).objects.link(cam)
    cam.data.type = "ORTHO"; cam.data.ortho_scale = ORTHO; cam.data.clip_end = 6000; cam.data.clip_start = 1
    rot = Euler((math.radians(TILT), 0, math.radians(YAW)))
    fwd = rot.to_matrix() @ Vector((0, 0, -1))
    dist = 1500
    cam.rotation_euler = rot
    cam.location = Vector((cx, cy, 0)) - fwd * dist
    cam["base_loc"] = list(cam.location)
    return cam

def hide_pins(hidden=True):
    """App draws its own interactive pins, so the baked ones are hidden from the render."""
    for ob in scene().objects:
        n = ob.name
        if n.startswith(("Pin_", "Fac_", "Badge_")):
            ob.hide_render = hidden

def render_chunks(variant, which):
    sc = scene(); cam = bpy.data.objects["Cam_App"]
    os.makedirs(CHUNK_DIR, exist_ok=True)
    base = Vector(cam["base_loc"]); R = cam.rotation_euler.to_matrix()
    tw, th = FULL_W // COLS, FULL_H // ROWS
    mpp = ORTHO / FULL_W
    old = (sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage, cam.data.ortho_scale, sc.camera)
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = tw + 2 * MARGIN, th + 2 * MARGIN, 100
    cam.data.ortho_scale = (tw + 2 * MARGIN) * mpp
    sc.camera = cam
    for k in which:
        i, j = k % COLS, k // COLS
        dx = ((i + 0.5) * tw - FULL_W / 2) * mpp
        dy = (FULL_H / 2 - (j + 0.5) * th) * mpp
        cam.location = base + R @ Vector((dx, dy, 0))
        sc.render.filepath = f"{CHUNK_DIR}/{variant}_{j}_{i}.png"
        bpy.ops.render.render(write_still=True)
    cam.location = base
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage, cam.data.ortho_scale, sc.camera = old

def _load(fn):
    im = bpy.data.images.load(fn, check_existing=False)
    w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return (a.reshape(h, w, 4)[::-1] * 255 + 0.5).astype(np.uint8)

def _save_webp(arr, fn, quality=82):
    h, w = arr.shape[:2]
    im = bpy.data.images.new("tile", w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32); rgba[..., :3] = arr[::-1] / 255.0
    im.pixels.foreach_set(rgba.ravel())
    sc = scene(); s = sc.render.image_settings
    old = (s.file_format, s.quality, s.color_mode)
    s.file_format = "WEBP"; s.quality = quality; s.color_mode = "RGB"
    im.save_render(fn, scene=sc)
    s.file_format, s.quality, s.color_mode = old
    bpy.data.images.remove(im)

def build_tiles(variant):
    tw, th = FULL_W // COLS, FULL_H // ROWS
    full = np.zeros((FULL_H, FULL_W, 4), np.uint8)
    for j in range(ROWS):
        for i in range(COLS):
            c = _load(f"{CHUNK_DIR}/{variant}_{j}_{i}.png")
            full[j * th:(j + 1) * th, i * tw:(i + 1) * tw] = c[MARGIN:MARGIN + th, MARGIN:MARGIN + tw]
    full = full[..., :3]
    out = f"{APP_DIR}/{variant}"
    level = full; n = 0
    for z in range(MAX_Z, -1, -1):
        h, w = level.shape[:2]
        for ty in range(math.ceil(h / TILE)):
            for tx in range(math.ceil(w / TILE)):
                t = level[ty * TILE:(ty + 1) * TILE, tx * TILE:(tx + 1) * TILE]
                if t.shape[0] < TILE or t.shape[1] < TILE:
                    pad = np.zeros((TILE, TILE, 3), np.uint8); pad[:] = t.reshape(-1, 3).mean(0) if t.size else 0
                    pad[:t.shape[0], :t.shape[1]] = t; t = pad
                os.makedirs(f"{out}/{z}/{tx}", exist_ok=True)
                _save_webp(t, f"{out}/{z}/{tx}/{ty}.webp"); n += 1
        if z > 0:  # next level: 2x2 box downsample
            hh, ww = (h + 1) // 2 * 2, (w + 1) // 2 * 2
            p = np.zeros((hh, ww, 3), np.float32); p[:h, :w] = level
            level = ((p[0::2, 0::2] + p[1::2, 0::2] + p[0::2, 1::2] + p[1::2, 1::2]) / 4 + 0.5).astype(np.uint8)
    # small preview for instant first paint / very low-end phones
    prev = level if level.shape[1] <= 256 else level
    return n

def export_pois():
    """Project every POI onto the full app image (pixel coordinates at max zoom)."""
    sc = scene(); cam = bpy.data.objects["Cam_App"]; L = json.loads(sc["bp_layout"])
    old = (sc.render.resolution_x, sc.render.resolution_y)
    sc.render.resolution_x, sc.render.resolution_y = FULL_W, FULL_H
    cam.location = Vector(cam["base_loc"]); cam.data.ortho_scale = ORTHO
    # project with the camera's own transform (matrix_world can still hold the last chunk's position)
    from mathutils import Matrix
    inv = Matrix.LocRotScale(Vector(cam["base_loc"]), cam.rotation_euler.to_quaternion(), None).inverted()
    def px(p, z=0.0):
        v = inv @ Vector((p[0], p[1], z))
        return [round((v.x / ORTHO + 0.5) * FULL_W, 1), round((0.5 - v.y / (ORTHO * FULL_H / FULL_W)) * FULL_H, 1)]
    KIND_RO = {"stage": "Scenă", "music": "Music spot", "exp": "Experiență", "sport": "Sport", "partner": "Partener",
               "food": "Mâncare", "cafe": "Cafe / Bar", "fashion": "Fashion", "fac": "Facilitate"}
    pts = []
    for p in L["points"]:
        q = {"kind": p["kind"], "marker": str(p["key"]), "name": p["name"], "m": p["pos"], "px": px(p["pos"])}
        if p["kind"] == "fac": q["facility"] = p["key"]
        pts.append(q)
    for k, s in L["stages"].items():
        for q in pts:
            if q["kind"] == "stage" and q["marker"] == k:
                q["px"] = px(s["c"], 22)  # stage pin sits on the roof
    data = {
        "image": {"width": FULL_W, "height": FULL_H, "tile": TILE, "maxZoom": MAX_Z, "metresPerPx": round(ORTHO / FULL_W, 4),
                  "tiltDeg": TILT, "yawDeg": YAW, "variants": ["night"]},
        "outline": [px(p) for p in L["outline"]],
        "entrances": [{"name": e["name"], "px": px(e["pos"])} for e in L["entrances"]],
        "points": pts, "legend": L["legend"],
        "source": L["source"],
    }
    sc.render.resolution_x, sc.render.resolution_y = old
    os.makedirs(APP_DIR, exist_ok=True)
    json.dump(data, open(f"{APP_DIR}/poi.json", "w"), ensure_ascii=False, separators=(",", ":"))
    return len(pts)
