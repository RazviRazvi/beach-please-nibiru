"""GPS calibration: fit our map's site outline (metres) onto the real 'Nibiru' venue outline from
OpenStreetMap with a similarity transform (rotation + uniform scale + translation, ICP / Umeyama).
Writes public/map/gps.json with the affine GPS -> map-pixel transform used by the app.
Run inside Blender (needs numpy) after the scene is built: exec(open(".../gps_calibrate.py").read()); calibrate()
"""
import json, math
import numpy as np

OSM = "/private/tmp/claude-501/s/545990850522/scratchpad/osm/ref.json"
LAT0, LON0 = 43.9650, 28.6450
KX = math.cos(math.radians(LAT0)) * 111320.0   # metres per degree of longitude here
KY = 110574.0                                   # metres per degree of latitude

def ll2m(lat, lon):
    return np.array([(lon - LON0) * KX, (lat - LAT0) * KY])

def m2ll(x, y):
    return LAT0 + y / KY, LON0 + x / KX

def densify(poly, step=3.0):
    out = []
    for i in range(len(poly)):
        a, b = np.array(poly[i - 1], float), np.array(poly[i], float)
        n = max(1, int(np.linalg.norm(b - a) / step))
        for k in range(n):
            out.append(a + (b - a) * k / n)
    return np.array(out)

def umeyama(src, dst):
    mu_s, mu_d = src.mean(0), dst.mean(0)
    s, d = src - mu_s, dst - mu_d
    U, S, Vt = np.linalg.svd(d.T @ s / len(src))
    D = np.eye(2)
    if np.linalg.det(U @ Vt) < 0: D[1, 1] = -1
    R = U @ D @ Vt
    c = np.trace(np.diag(S) @ D) / ((s ** 2).sum() / len(src))
    t = mu_d - c * R @ mu_s
    return c, R, t

def poly_area(p):
    p = np.array(p); return 0.5 * abs(np.dot(p[:, 0], np.roll(p[:, 1], 1)) - np.dot(p[:, 1], np.roll(p[:, 0], 1)))

def nearest(a, b):
    d = ((a[:, None, :] - b[None, :, :]) ** 2).sum(-1)
    j = d.argmin(1); return b[j], np.sqrt(d[np.arange(len(a)), j])

def fit(ours, real):
    A, B = densify(ours), densify(real)
    best = None
    s0 = math.sqrt(poly_area(real) / poly_area(ours))
    for deg in range(0, 360, 10):
        th = math.radians(deg); R = np.array([[math.cos(th), -math.sin(th)], [math.sin(th), math.cos(th)]])
        c, t = s0, B.mean(0) - s0 * R @ A.mean(0)
        for _ in range(60):
            P = (c * (R @ A.T)).T + t
            Q, dist = nearest(P, B)
            keep = dist < np.percentile(dist, 90)
            c, R, t = umeyama(A[keep], Q[keep])
        P = (c * (R @ A.T)).T + t
        _, dist = nearest(P, B)
        # symmetric check so the fit cannot shrink into part of the real outline
        _, back = nearest(B, P)
        err = float(np.sqrt((dist ** 2).mean()) + np.sqrt((back ** 2).mean()))
        if best is None or err < best[0]:
            best = (err, c, R, t, float(np.median(dist)), float(np.percentile(dist, 90)))
    return best

def calibrate():
    import bpy
    sc = bpy.context.scene; L = json.loads(sc["bp_layout"]); ref = json.load(open(OSM))
    real = [ll2m(a, b) for a, b in ref["1366545872"]["geom"]]
    err, c, R, t, med, p90 = fit(L["outline"], real)
    rot = math.degrees(math.atan2(R[1, 0], R[0, 0]))
    # validation: camping polygon and coastline
    camp_ours = (c * (R @ np.array(L["camping"], float).T)).T + t
    camp_real = np.array([ll2m(a, b) for a, b in ref["1300278469"]["geom"]])
    cc = float(np.linalg.norm(camp_ours.mean(0) - camp_real.mean(0)))
    # map metres -> app pixel (oblique ortho camera): px = M @ [x, y, 1]
    poi = json.load(open("/Users/alexmario/Downloads/crew-please/public/map/poi.json"))
    pts = [p for p in L["points"]]
    src = np.array([p["pos"] for p in pts], float)
    dst = np.array([q["px"] for q in poi["points"] if not (q["kind"] == "stage")], float)
    srcp = np.array([p["pos"] for p in pts if p["kind"] != "stage"], float)
    X = np.c_[srcp, np.ones(len(srcp))]
    Mx, *_ = np.linalg.lstsq(X, dst, rcond=None)          # 3x2, exact for an orthographic camera at z = 0
    # GPS (local metres) -> map metres = inverse similarity
    Rinv = R.T / c; tinv = -Rinv @ t
    out = {
        "note": "lat/lon -> local metres (equirectangular at lat0/lon0) -> map metres (inverse similarity) -> app pixels (affine)",
        "lat0": LAT0, "lon0": LON0, "kx": KX, "ky": KY,
        "gpsToMap": {"a": Rinv.tolist(), "b": tinv.tolist()},
        "mapToPx": Mx.T.tolist(),
        "fit": {"scale": round(float(c), 4), "rotationDeg": round(rot, 2), "rmsErrM": round(err / 2, 1),
                "medianErrM": round(med, 1), "p90ErrM": round(p90, 1), "campingCentreOffsetM": round(cc, 1)},
        "siteBoundsLatLon": [list(m2ll(*((c * (R @ np.array(p)) + t)))) for p in L["outline"]],
    }
    json.dump(out, open("/Users/alexmario/Downloads/crew-please/public/map/gps.json", "w"), indent=1)
    return out["fit"]
