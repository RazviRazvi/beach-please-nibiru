# Close-up preview renders of the NIBIRU scene (run on nibiru-harta-noapte.blend).
import bpy, json, math, sys
from mathutils import Vector
sc = bpy.context.scene
P = {p["name"]: p["m"] for p in json.load(open("/Users/alexmario/Downloads/crew-please/map/nibiru/nibiru-poi-source.json"))["points"]}
OUT = "/Users/alexmario/Downloads/crew-please/map/nibiru/renders/"
def shot(tag, target, dist, height, az_deg, lens=32, res=(1280, 800)):
    t = Vector((target[0], target[1], 4))
    a = math.radians(az_deg)
    loc = t + Vector((math.cos(a) * dist, math.sin(a) * dist, height))
    cd = bpy.data.cameras.new("cc_" + tag); cd.lens = lens; cd.clip_end = 5000
    co = bpy.data.objects.new("cc_" + tag, cd); sc.collection.objects.link(co)
    co.location = loc; co.rotation_euler = (t - loc).to_track_quat("-Z", "Y").to_euler()
    sc.camera = co; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 85
    sc.render.filepath = OUT + f"close-{tag}.jpg"; bpy.ops.render.render(write_still=True)
which = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if not which or "litere" in which: shot("litere", P["Nibiru"], 45, 22, -60)
if not which or "parc" in which: shot("parc", P["Fly Tower"], 95, 55, -100)
if not which or "bg" in which: shot("bg", P["Beer Garden"], 55, 30, -40)
if not which or "muzeu" in which: shot("muzeu", P["Muzeul Planetelor"], 55, 25, -20)
