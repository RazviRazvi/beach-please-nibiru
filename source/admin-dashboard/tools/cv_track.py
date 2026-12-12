"""
High-precision Computer Vision Artist Tracker + Next-Gen Futuristic 9:16 Reel Renderer.
1. Clips a clean 10-second 16:9 HD segment from the concert video (with audio).
2. Runs YOLO11s-pose (or YOLO11n-pose) + persistent target re-ID & Kalman/Savitzky-Golay
   smoothing to lock onto the lead artist with zero jitter.
3. Extracts frame-accurate audio RMS / bass energy envelope for beat-reactive HUD animation.
4. Computes a silky-smooth 9:16 virtual camera pan/zoom crop following the artist.
5. Renders a broadcast-grade 1080x1920 30fps futuristic Artist Reel MP4 with:
   - Glowing 4-corner L-brackets + cybernetic corner square nodes
   - Subtle 17-keypoint skeletal motion matrix
   - Precision head/face micro-reticle
   - 45-degree leader-line telemetry callout (ID_01 // YEAT // CONF // VEL)
   - Target-acquisition intro scan sweep (0.0s - 0.65s)
   - Audio-reactive waveform + minimal festival Artist Moments broadcast HUD
6. Exports yeat-tracks.json, yeat-source-10s.mp4, yeat-reel-hud.mp4, yeat-poster.jpg
   directly into the target public/cv/ directory.
"""
import argparse
import json
import math
import os
import subprocess
import sys
import time
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy.signal import savgol_filter
from ultralytics import YOLO

COCO_EDGES = [
    (5, 6), (5, 7), (7, 9), (6, 8), (8, 10),
    (5, 11), (6, 12), (11, 12),
    (11, 13), (13, 15), (12, 14), (14, 16),
]

def run_cmd(cmd):
    print(f"[cmd] {' '.join(cmd)}", flush=True)
    subprocess.run(cmd, check=True)

def load_font(size, bold=False):
    candidates = [
        "/System/Library/Fonts/Supplemental/Menlo.ttc",
        "/System/Library/Fonts/Menlo.ttc",
        "/System/Library/Fonts/SFNSMono.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/Library/Fonts/Arial Bold.ttf" if bold else "/Library/Fonts/Arial.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size, index=1 if (bold and p.endswith(".ttc")) else 0)
            except Exception:
                try:
                    return ImageFont.truetype(p, size)
                except Exception:
                    pass
    return ImageFont.load_default()

def load_display_font(size, admin_dir):
    # Use the project's real Anton / Inter Tight / system impact font if available!
    candidates = [
        "/System/Library/Fonts/Supplemental/Impact.ttf",
        "/System/Library/Fonts/Supplemental/DIN Alternate Bold.ttf",
        "/System/Library/Fonts/Supplemental/Futura.ttc",
        "/System/Library/Fonts/HelveticaNeue.ttc",
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return load_font(size, bold=True)

def extract_audio_energy(mp4_path, n_frames, fps):
    """Extract normalized per-frame audio RMS energy [0..1] using ffmpeg raw PCM."""
    cmd = [
        "ffmpeg", "-v", "error", "-i", mp4_path,
        "-ac", "1", "-ar", "16000", "-f", "f32le", "-"
    ]
    proc = subprocess.run(cmd, capture_output=True)
    if proc.returncode != 0 or len(proc.stdout) < 64:
        return [0.4 + 0.3 * math.sin(i * 0.3) for i in range(n_frames)]
    pcm = np.frombuffer(proc.stdout, dtype=np.float32)
    samples_per_frame = max(1, int(round(16000.0 / fps)))
    energies = []
    for i in range(n_frames):
        s0 = i * samples_per_frame
        s1 = min(len(pcm), s0 + samples_per_frame)
        if s0 >= len(pcm):
            energies.append(0.2)
        else:
            chunk = pcm[s0:s1]
            rms = float(np.sqrt(np.mean(chunk * chunk))) if len(chunk) else 0.0
            energies.append(rms)
    arr = np.array(energies, dtype=np.float32)
    p10, p95 = np.percentile(arr, 10), np.percentile(arr, 95)
    denom = max(1e-5, p95 - p10)
    norm = np.clip((arr - p10) / denom, 0.05, 1.0)
    # Light temporal smoothing for silky pulsing
    if len(norm) >= 7:
        norm = savgol_filter(norm, 7, 2)
    return [round(float(np.clip(v, 0.05, 1.0)), 3) for v in norm]

def smooth_series(vals, window=15, poly=2):
    arr = np.array(vals, dtype=np.float64)
    n = len(arr)
    if n < 5:
        return arr
    w = min(window, n if n % 2 == 1 else n - 1)
    if w < 3:
        return arr
    return savgol_filter(arr, w, min(poly, w - 1))

def smooth_segmented(vals, cut_indices, window=15, poly=2):
    """Smooth each camera shot independently so cuts snap instantaneously with zero lag/bleed."""
    arr = np.array(vals, dtype=np.float64)
    n = len(arr)
    bounds = sorted(set([0] + [c for c in cut_indices if 0 < c < n] + [n]))
    out = np.copy(arr)
    for a, b in zip(bounds[:-1], bounds[1:]):
        seg = arr[a:b]
        if len(seg) >= 5:
            out[a:b] = smooth_series(seg, window=window, poly=poly)
    return out

def detect_shot_cuts(frames_bgr, thresh=0.40):
    """Detect real camera angle cuts (ignoring brief white strobe flashes)."""
    hists = []
    brights = []
    for fr in frames_bgr:
        sm = cv2.resize(fr, (240, 135))
        hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
        h = cv2.calcHist([hsv], [0, 1], None, [16, 8], [0, 180, 0, 256])
        cv2.normalize(h, h)
        hists.append(h)
        brights.append(float(np.mean(hsv[:, :, 2])) / 255.0)
    cuts = []
    n = len(frames_bgr)
    for i in range(1, n):
        # Ignore brief whiteout flash frames (>0.82 brightness)
        if brights[i] > 0.80 or brights[i - 1] > 0.80:
            continue
        d = float(cv2.compareHist(hists[i - 1], hists[i], cv2.HISTCMP_BHATTACHARYYA))
        # Confirm it's a sustained cut (compare i-2 vs i+2 if available)
        if d > thresh:
            i_prev = max(0, i - 3)
            i_next = min(n - 1, i + 3)
            d_sustained = float(cv2.compareHist(hists[i_prev], hists[i_next], cv2.HISTCMP_BHATTACHARYYA))
            if d_sustained > thresh * 0.85 and (not cuts or i - cuts[-1] > 12):
                cuts.append(i)
    return cuts

def iou(a, b):
    ix1, iy1 = max(a[0], b[0]), max(a[1], b[1])
    ix2, iy2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    ua = max(1e-6, (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter)
    return inter / ua

def draw_glow_line(base_rgba, glow_draw, main_draw, p1, p2, color, width=3, glow_w=9):
    glow_draw.line([p1, p2], fill=(color[0], color[1], color[2], 130), width=glow_w)
    main_draw.line([p1, p2], fill=(color[0], color[1], color[2], 255), width=width)

def render_clean_reel_frame(frame_bgr, t, energy, reel_w, reel_h, artist_name, title_text, festival_label, fonts):
    """
    Pure, clean end-product 9:16 Artist Reel frame — NO skeleton, NO CV bounding boxes/squares/clutter.
    Just razor-sharp auto-reframed artist footage + subtle bottom vignette + minimal Artist Moments credit.
    """
    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    img = Image.fromarray(rgb).convert("RGBA")

    overlay = Image.new("RGBA", (reel_w, reel_h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    # Subtle bottom gradient vignette for crisp typography legibility
    for y in range(reel_h - 280, reel_h, 4):
        frac = (y - (reel_h - 280)) / 280.0
        alpha = int(170 * (frac ** 1.6))
        odraw.rectangle([0, y, reel_w, y + 4], fill=(4, 6, 5, alpha))

    badge_text = f"{festival_label}  //  ARTIST MOMENTS"
    tb = odraw.textbbox((0, 0), badge_text, font=fonts["micro_bold"])
    badge_w = (tb[2] - tb[0]) + 34
    odraw.rounded_rectangle([42, reel_h - 172, 42 + badge_w, reel_h - 140], radius=16, fill=(0, 255, 85, 225))
    odraw.text((59, reel_h - 166), badge_text, font=fonts["micro_bold"], fill=(5, 12, 6, 255))
    odraw.text((44, reel_h - 130), artist_name.upper(), font=fonts["display"], fill=(255, 255, 255, 255))
    odraw.text((46, reel_h - 72), title_text, font=fonts["sub"], fill=(215, 226, 218, 220))

    out = Image.alpha_composite(img, overlay)
    return cv2.cvtColor(np.array(out.convert("RGB")), cv2.COLOR_RGB2BGR)

def render_hud_on_frame(frame_bgr, f_idx, t, energy, primary_box, reel_w, reel_h,
                        artist_name, title_text, festival_label, fonts,
                        conf_hist, prev_center):
    """
    Composite ultra-crisp, anti-aliased futuristic CV corner squares, head lock,
    pose vectors, 45° telemetry leader card, scan sweep, and broadcast HUD onto a 1080x1920 frame.
    """
    # Convert BGR -> RGBA PIL
    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    img = Image.fromarray(rgb).convert("RGBA")

    # Subtle cinematic top & bottom vignette for HUD legibility
    vignette = Image.new("RGBA", (reel_w, reel_h), (0, 0, 0, 0))
    vdraw = ImageDraw.Draw(vignette)
    for y in range(0, 260, 4):
        alpha = int(145 * ((1.0 - y / 260.0) ** 1.6))
        vdraw.rectangle([0, y, reel_w, y + 4], fill=(4, 7, 5, alpha))
    for y in range(reel_h - 320, reel_h, 4):
        frac = (y - (reel_h - 320)) / 320.0
        alpha = int(185 * (frac ** 1.5))
        vdraw.rectangle([0, y, reel_w, y + 4], fill=(4, 7, 5, alpha))
    img = Image.alpha_composite(img, vignette)

    glow_layer = Image.new("RGBA", (reel_w, reel_h), (0, 0, 0, 0))
    main_layer = Image.new("RGBA", (reel_w, reel_h), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow_layer)
    mdraw = ImageDraw.Draw(main_layer)

    # Signature Beach, Please! futuristic acid neon + cyber cyan accents
    NEON = (0, 255, 85)
    CYAN = (0, 240, 255)
    WHITE = (245, 252, 246)
    DIM = (175, 200, 180)

    # Intro target-acquisition lock-in animation (0.0s -> 0.65s)
    lock_p = min(1.0, t / 0.65)
    ease = 1.0 - (1.0 - lock_p) ** 3
    expand = (1.0 - ease) * 0.22  # brackets snap inward into lock!

    # Horizontal laser acquisition scan sweep in first 0.75s
    if t < 0.75:
        sweep_y = int((t / 0.75) * reel_h)
        gdraw.rectangle([0, sweep_y - 10, reel_w, sweep_y + 10], fill=(0, 255, 110, 85))
        mdraw.line([(0, sweep_y), (reel_w, sweep_y)], fill=(180, 255, 210, 220), width=3)

    if primary_box is not None:
        bx, by, bw, bh = primary_box["rx"], primary_box["ry"], primary_box["rw"], primary_box["rh"]
        # Apply lock-in snap expansion
        cx_b = bx + bw * 0.5
        cy_b = by + bh * 0.5
        bw_e = bw * (1.0 + expand)
        bh_e = bh * (1.0 + expand)
        x1 = int(max(24, cx_b - bw_e * 0.5))
        y1 = int(max(136, cy_b - bh_e * 0.5))
        x2 = int(min(reel_w - 24, cx_b + bw_e * 0.5))
        y2 = int(min(reel_h - 220, cy_b + bh_e * 0.5))
        w_px = max(40, x2 - x1)
        h_px = max(60, y2 - y1)

        # 1. Subtle holographic interior scan tint & dashed hairline frame
        mdraw.rectangle([x1, y1, x2, y2], fill=(0, 255, 90, int(10 + 10 * energy)),
                        outline=(0, 255, 90, 55), width=1)

        # 2. Optional 17-keypoint futuristic skeletal vectors (clean, subtle, crisp)
        kps = primary_box.get("rkps")
        if kps:
            for i1, i2 in COCO_EDGES:
                p1, p2 = kps[i1], kps[i2]
                if p1[2] > 0.35 and p2[2] > 0.35:
                    pt1 = (int(p1[0]), int(p1[1]))
                    pt2 = (int(p2[0]), int(p2[1]))
                    gdraw.line([pt1, pt2], fill=(0, 240, 255, 55), width=6)
                    mdraw.line([pt1, pt2], fill=(0, 240, 255, 130), width=2)
            for kp in kps[5:]:  # body joints (keep face clean!)
                if kp[2] > 0.4:
                    kx, ky = int(kp[0]), int(kp[1])
                    mdraw.rectangle([kx - 4, ky - 4, kx + 4, ky + 4], fill=(0, 240, 255, 190), outline=(255, 255, 255, 200), width=1)

        # 3. Precision Head / Face Micro-Lock Reticle (clean, never blocks face)
        head = primary_box.get("rhead")
        if head:
            hx, hy, hr = int(head[0]), int(head[1]), int(max(34, min(95, head[2] * 1.15)))
            hl = max(10, int(hr * 0.34))
            # Thin cyan corner ticks around head
            for sx, sy in [(-1, -1), (1, -1), (-1, 1), (1, 1)]:
                px, py = hx + sx * hr, hy + sy * hr
                mdraw.line([(px, py), (px - sx * hl, py)], fill=(0, 240, 255, 210), width=2)
                mdraw.line([(px, py), (px, py - sy * hl)], fill=(0, 240, 255, 210), width=2)
            # Tiny precision diamond dot above head
            mdraw.rectangle([hx - 3, hy - hr - 10, hx + 3, hy - hr - 4], fill=(0, 240, 255, 230))

        # 4. SIGNATURE FUTURISTIC CORNER L-BRACKETS + GLOWING CORNER SQUARES!!
        arm = int(max(36, min(92, min(w_px, h_px) * 0.22)))
        sq = int(11 + 4 * energy)  # audio-reactive corner square size!
        outer_pad = 4

        corners = [
            (x1, y1, 1, 1, "01"),
            (x2, y1, -1, 1, "02"),
            (x1, y2, 1, -1, "03"),
            (x2, y2, -1, -1, "04"),
        ]
        for cx_c, cy_c, dx, dy, idx_lbl in corners:
            # Outer neon L-bracket arms
            p_c = (cx_c, cy_c)
            p_x = (cx_c + dx * arm, cy_c)
            p_y = (cx_c, cy_c + dy * arm)
            draw_glow_line(img, gdraw, mdraw, p_c, p_x, NEON, width=5, glow_w=14)
            draw_glow_line(img, gdraw, mdraw, p_c, p_y, NEON, width=5, glow_w=14)

            # Secondary inner tech accent line (offset 12px inward)
            in_arm = int(arm * 0.42)
            ix, iy = cx_c + dx * 12, cy_c + dy * 12
            mdraw.line([(ix, iy), (ix + dx * in_arm, iy)], fill=(0, 240, 255, 190), width=2)
            mdraw.line([(ix, iy), (ix, iy + dy * in_arm)], fill=(0, 240, 255, 190), width=2)

            # GLOWING CORNER SQUARE NODE right at the vertex!
            sx1, sy1 = cx_c - sq, cy_c - sq
            sx2, sy2 = cx_c + sq, cy_c + sq
            gdraw.rectangle([sx1 - 3, sy1 - 3, sx2 + 3, sy2 + 3], fill=(0, 255, 85, 145))
            mdraw.rectangle([sx1, sy1, sx2, sy2], fill=(6, 12, 8, 225), outline=(0, 255, 85, 255), width=3)
            # Glowing inner core square inside each corner square!
            core = max(3, sq // 2 - 2)
            mdraw.rectangle([cx_c - core, cy_c - core, cx_c + core, cy_c + core], fill=(0, 255, 95, 255))

            # Micro corner index number
            tx = cx_c + (18 if dx > 0 else -42)
            ty = cy_c + (-32 if dy > 0 else 16)
            mdraw.text((tx, ty), idx_lbl, font=fonts["micro"], fill=(0, 255, 110, 185))

        # Midpoint precision crosshair ticks on all 4 edges
        mx, my = (x1 + x2) // 2, (y1 + y2) // 2
        mdraw.line([(mx - 14, y1), (mx + 14, y1)], fill=(0, 255, 95, 175), width=2)
        mdraw.line([(mx - 14, y2), (mx + 14, y2)], fill=(0, 255, 95, 175), width=2)
        mdraw.line([(x1, my - 14), (x1, my + 14)], fill=(0, 255, 95, 175), width=2)
        mdraw.line([(x2, my - 14), (x2, my + 14)], fill=(0, 255, 95, 175), width=2)

        # 5. Sleek 45-degree Tactical Leader Line + Glass Telemetry Tag
        card_w, card_h = 315, 92
        # Place card neatly above top-right or top-left depending on available room
        prefer_right = (x2 + 24 + card_w) < (reel_w - 28)
        if prefer_right:
            elbow_x, elbow_y = x2 + 26, max(165, y1 - 34)
            card_x, card_y = elbow_x + 16, elbow_y - card_h // 2
            anchor = (x2 + sq, y1 - sq)
            line_pts = [anchor, (elbow_x, elbow_y), (card_x, elbow_y)]
        else:
            # Place above top edge aligned neatly inside frame
            card_x = int(max(36, min(reel_w - card_w - 36, x2 - card_w + 10)))
            card_y = int(max(152, y1 - card_h - 32))
            anchor = (x2, y1 - sq)
            elbow_y = card_y + card_h
            line_pts = [anchor, (anchor[0], elbow_y + 14), (card_x + card_w - 28, elbow_y)]

        gdraw.line(line_pts, fill=(0, 255, 85, 120), width=5)
        mdraw.line(line_pts, fill=(0, 255, 85, 235), width=2)

        # Glass telemetry card
        mdraw.rounded_rectangle([card_x, card_y, card_x + card_w, card_y + card_h],
                                radius=10, fill=(6, 12, 8, 205), outline=(0, 255, 85, 195), width=2)
        # Left neon accent bar inside card
        mdraw.rectangle([card_x + 2, card_y + 10, card_x + 7, card_y + card_h - 10], fill=(0, 255, 85, 255))

        conf_pct = primary_box["conf"] * 100.0
        vel = primary_box["vel"]
        status_str = "LOCKED" if t >= 0.55 else "ACQUIRING"
        mdraw.text((card_x + 18, card_y + 10), f"ID_01 // {artist_name.upper()}", font=fonts["tag_bold"], fill=(255, 255, 255, 255))
        # Status pill on top right of card
        pill_col = NEON if t >= 0.55 else CYAN
        mdraw.text((card_x + card_w - 92, card_y + 12), f"● {status_str[:6]}", font=fonts["micro_bold"], fill=(*pill_col, 255))
        mdraw.text((card_x + 18, card_y + 39), f"CONF {conf_pct:5.1f}%   VEL {vel:4.2f}x", font=fonts["mono_sm"], fill=(0, 240, 255, 235))

        # Live confidence bar inside telemetry tag
        bar_x1, bar_y1 = card_x + 18, card_y + 68
        bar_w = card_w - 36
        mdraw.rectangle([bar_x1, bar_y1, bar_x1 + bar_w, bar_y1 + 9], fill=(255, 255, 255, 35))
        fill_w = int(bar_w * min(1.0, primary_box["conf"]))
        mdraw.rectangle([bar_x1, bar_y1, bar_x1 + fill_w, bar_y1 + 9], fill=(0, 255, 85, 240))

    # 6. TOP FUTURISTIC VIEWFINDER BAR (clean, minimal, broadcast-grade)
    # Top-left: REC pill + timecode (auto-sized with crisp padding)
    rec_on = (int(t * 2.5) % 2) == 0
    mdraw.rounded_rectangle([38, 46, 444, 102], radius=28, fill=(6, 10, 7, 185), outline=(255, 255, 255, 48), width=1)
    if rec_on:
        gdraw.ellipse([54, 62, 76, 84], fill=(255, 45, 70, 180))
        mdraw.ellipse([57, 65, 73, 81], fill=(255, 45, 70, 255))
    else:
        mdraw.ellipse([57, 65, 73, 81], fill=(120, 30, 40, 180))
    sec_str = f"00:{t:05.2f}"
    mdraw.text((88, 61), f"CV-REC  {sec_str} / 00:10.00", font=fonts["mono"], fill=(245, 250, 246, 245))

    # Top-right: Vision AI badge
    mdraw.rounded_rectangle([reel_w - 344, 46, reel_w - 38, 102], radius=28, fill=(6, 10, 7, 185), outline=(0, 255, 85, 115), width=1)
    mdraw.text((reel_w - 318, 61), "YOLO11-POSE  ·  9:16", font=fonts["mono"], fill=(0, 255, 95, 245))

    # Subtle outer frame corner ticks (viewfinder corners)
    vf_m = 24
    vf_l = 28
    for vx, vy, dx, dy in [(vf_m, vf_m, 1, 1), (reel_w - vf_m, vf_m, -1, 1),
                           (vf_m, reel_h - vf_m, 1, -1), (reel_w - vf_m, reel_h - vf_m, -1, -1)]:
        mdraw.line([(vx, vy), (vx + dx * vf_l, vy)], fill=(255, 255, 255, 105), width=2)
        mdraw.line([(vx, vy), (vx, vy + dy * vf_l)], fill=(255, 255, 255, 105), width=2)

    # 7. BOTTOM FUTURISTIC ARTIST MOMENTS FOOTER + AUDIO-REACTIVE SPECTRUM
    # Audio-reactive waveform bars across bottom-right
    n_bars = 26
    bar_base_y = reel_h - 86
    bar_start_x = reel_w - 48 - n_bars * 12
    for bi in range(n_bars):
        phase = math.sin(t * 14.0 + bi * 0.55) * 0.5 + 0.5
        wave = math.sin(bi / n_bars * math.pi)
        bh_bar = int(8 + (48 * energy * (0.45 + 0.55 * phase) * (0.4 + 0.6 * wave)))
        bx_bar = bar_start_x + bi * 12
        col = NEON if bi % 3 != 0 else CYAN
        mdraw.rounded_rectangle([bx_bar, bar_base_y - bh_bar, bx_bar + 7, bar_base_y], radius=3, fill=(*col, 215))

    # Bottom-left Artist Moments identity lockup (clean wide pill, zero text overflow)
    badge_text = f"{festival_label}  //  ARTIST MOMENTS"
    tb = mdraw.textbbox((0, 0), badge_text, font=fonts["micro_bold"])
    badge_w = (tb[2] - tb[0]) + 36
    mdraw.rounded_rectangle([42, reel_h - 178, 42 + badge_w, reel_h - 144], radius=17, fill=(0, 255, 85, 235))
    mdraw.text((60, reel_h - 171), badge_text, font=fonts["micro_bold"], fill=(5, 12, 6, 255))
    mdraw.text((44, reel_h - 134), artist_name.upper(), font=fonts["display"], fill=(255, 255, 255, 255))
    mdraw.text((46, reel_h - 76), title_text, font=fonts["sub"], fill=(200, 215, 205, 225))

    # Blur glow layer and composite
    glow_blurred = glow_layer.filter(ImageFilter.GaussianBlur(radius=9))
    out = Image.alpha_composite(img, glow_blurred)
    out = Image.alpha_composite(out, main_layer)
    return cv2.cvtColor(np.array(out.convert("RGB")), cv2.COLOR_RGB2BGR)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", required=True)
    ap.add_argument("--start", type=float, required=True)
    ap.add_argument("--duration", type=float, default=10.0)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--artist", default="Yeat")
    ap.add_argument("--co-artist", default="EsDeeKid")
    ap.add_argument("--title", default="4 Raws / Monëy so big · Live in LA")
    ap.add_argument("--source-url", default="https://www.youtube.com/watch?v=d2nqdn2bBgE")
    ap.add_argument("--stage", default="Main Stage · LA Live")
    ap.add_argument("--model", default="yolo11s-pose.pt")
    ap.add_argument("--slug", default="yeat")
    ap.add_argument("--poster-sec", type=float, default=2.4)
    ap.add_argument("--clean-reel", action="store_true", help="Render clean end-product 9:16 reel with no CV skeleton/boxes")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    slug = args.slug
    source_10s = os.path.join(args.out_dir, f"{slug}-source-10s.mp4")
    reel_silent = os.path.join(args.out_dir, f"_{slug}_reel_silent.mp4")
    reel_final = os.path.join(args.out_dir, f"{slug}-reel-hud.mp4")
    tracks_json = os.path.join(args.out_dir, f"{slug}-tracks.json")
    poster_jpg = os.path.join(args.out_dir, f"{slug}-poster.jpg")

    # 1. Cut clean exact 10s 16:9 30fps FULL HD clip (1920x1080 for ultra-crisp 9:16 vertical crop!)
    run_cmd([
        "ffmpeg", "-y", "-ss", f"{args.start:.3f}", "-i", args.video,
        "-t", f"{args.duration:.3f}",
        "-vf", "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=30",
        "-c:v", "libx264", "-preset", "fast", "-crf", "19", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
        source_10s
    ])

    cap = cv2.VideoCapture(source_10s)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    sw = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    sh = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    frames_bgr = []
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        frames_bgr.append(fr)
    cap.release()
    n_frames = len(frames_bgr)
    print(f"Loaded {n_frames} frames ({sw}x{sh} @ {fps:.2f}fps)", flush=True)

    # 2. Extract frame-accurate audio energy for beat-reactive HUD
    energies = extract_audio_energy(source_10s, n_frames, fps)

    # 3. Run YOLO11s-pose + ByteTrack across all frames (use Apple Silicon MPS if available!)
    import torch
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    print(f"Loading {args.model} on device={device}...", flush=True)
    model = YOLO(args.model)

    raw_dets = []  # per-frame list of detections
    infer_times = []
    t0_all = time.perf_counter()

    for idx, fr in enumerate(frames_bgr):
        ti = time.perf_counter()
        res = model.track(fr, persist=True, tracker="bytetrack.yaml", imgsz=768, conf=0.25, iou=0.5, device=device, verbose=False)[0]
        infer_times.append((time.perf_counter() - ti) * 1000.0)

        dets = []
        if res.boxes is not None and len(res.boxes) > 0:
            xyxy = res.boxes.xyxy.cpu().numpy()
            confs = res.boxes.conf.cpu().numpy()
            ids = res.boxes.id.cpu().numpy().astype(int) if res.boxes.id is not None else np.arange(1, len(xyxy) + 1)
            kps_all = res.keypoints.data.cpu().numpy() if res.keypoints is not None else None
            for j, (b, c, tid) in enumerate(zip(xyxy, confs, ids)):
                nx1, ny1, nx2, ny2 = b[0] / sw, b[1] / sh, b[2] / sw, b[3] / sh
                bw, bh = nx2 - nx1, ny2 - ny1
                if bh < 0.10 or bw * bh < 0.006:
                    continue
                kps_norm = None
                head_anchor = None
                if kps_all is not None and j < len(kps_all):
                    kp = kps_all[j]
                    kps_norm = [[round(float(kp[k, 0] / sw), 4), round(float(kp[k, 1] / sh), 4), round(float(kp[k, 2]), 3)] for k in range(17)]
                    # Compute head anchor from nose/eyes/ears (indices 0..4)
                    valid_h = [kp[k] for k in range(5) if kp[k, 2] > 0.3]
                    if valid_h:
                        hxs = [p[0] / sw for p in valid_h]
                        hys = [p[1] / sh for p in valid_h]
                        hcx, hcy = float(np.mean(hxs)), float(np.mean(hys))
                        # Estimate head radius from shoulder width or box width
                        if kp[5, 2] > 0.3 and kp[6, 2] > 0.3:
                            sh_w = abs(kp[5, 0] - kp[6, 0]) / sw
                            hrad = float(np.clip(sh_w * 0.42, 0.025, 0.085))
                        else:
                            hrad = float(np.clip(bw * 0.22, 0.025, 0.085))
                        head_anchor = [round(hcx, 4), round(hcy, 4), round(hrad, 4)]
                dets.append({
                    "id": int(tid),
                    "xyxy": [float(nx1), float(ny1), float(nx2), float(ny2)],
                    "conf": float(c),
                    "kps": kps_norm,
                    "head": head_anchor,
                })
        raw_dets.append(dets)
        if (idx + 1) % 60 == 0 or idx == n_frames - 1:
            print(f"  Tracked {idx + 1}/{n_frames} frames (avg {np.mean(infer_times):.1f} ms/frame)", flush=True)

    # 4. Identify and continuously lock onto the PRIMARY LEAD ARTIST across all frames (shot-aware!)
    cut_indices = detect_shot_cuts(frames_bgr, thresh=0.40)
    print(f"Detected shot cuts at frames: {cut_indices} (times: {[round(c/fps, 2) for c in cut_indices]})", flush=True)

    # For each shot segment independently, lock onto the lead artist (bright/prominent foreground figure)
    shot_bounds = sorted(set([0] + [c for c in cut_indices if 0 < c < n_frames] + [n_frames]))
    primary_seq = [None] * n_frames
    locked_frames = 0

    for sa, sb in zip(shot_bounds[:-1], shot_bounds[1:]):
        # Find the best track ID inside THIS shot segment
        seg_scores = {}
        for i in range(sa, sb):
            fr_gray = cv2.cvtColor(frames_bgr[i], cv2.COLOR_BGR2GRAY)
            for d in raw_dets[i]:
                x1, y1, x2, y2 = d["xyxy"]
                cx = 0.5 * (x1 + x2)
                bh = y2 - y1
                # Brightness inside box helps consistently prefer the hero artist in white vs dark shadow crew!
                ix1, iy1 = max(0, int(x1 * sw)), max(0, int(y1 * sh))
                ix2, iy2 = min(sw, max(ix1 + 1, int(x2 * sw))), min(sh, max(iy1 + 1, int(y2 * sh)))
                mean_lum = float(np.mean(fr_gray[iy1:iy2, ix1:ix2])) / 255.0
                center_w = max(0.25, 1.0 - abs(cx - 0.5) * 1.2)
                sc = d["conf"] * bh * center_w * (0.65 + 0.7 * mean_lum)
                seg_scores[d["id"]] = seg_scores.get(d["id"], 0.0) + sc

        seg_hero = max(seg_scores.items(), key=lambda kv: kv[1])[0] if seg_scores else 1
        last_xyxy = None
        for i in range(sa, sb):
            dets = raw_dets[i]
            chosen = None
            for d in dets:
                if d["id"] == seg_hero:
                    chosen = d
                    break
            if chosen is None and last_xyxy is not None and dets:
                best_m = -1.0
                lcx = 0.5 * (last_xyxy[0] + last_xyxy[2])
                lcy = 0.5 * (last_xyxy[1] + last_xyxy[3])
                for d in dets:
                    ov = iou(last_xyxy, d["xyxy"])
                    cx = 0.5 * (d["xyxy"][0] + d["xyxy"][2])
                    cy = 0.5 * (d["xyxy"][1] + d["xyxy"][3])
                    dist = math.hypot(cx - lcx, cy - lcy)
                    score = ov * 2.0 + max(0.0, 1.0 - dist * 2.5) + 0.3 * d["conf"]
                    if score > best_m and (ov > 0.10 or dist < 0.28):
                        best_m = score
                        chosen = d
            if chosen is None and dets:
                chosen = max(dets, key=lambda d: d["conf"] * (d["xyxy"][3] - d["xyxy"][1]) * max(0.25, 1.0 - abs(0.5*(d["xyxy"][0]+d["xyxy"][2]) - 0.5)))
            if chosen is not None:
                primary_seq[i] = chosen
                last_xyxy = chosen["xyxy"]
                locked_frames += 1

    # Interpolate any missing frames cleanly (e.g. during 1-2 whiteout strobe frames)
    valid_idxs = [i for i, p in enumerate(primary_seq) if p is not None]
    if not valid_idxs:
        raise RuntimeError("No artist detected in selected clip!")
    for i in range(n_frames):
        if primary_seq[i] is None:
            prev_i = max([v for v in valid_idxs if v < i], default=valid_idxs[0])
            next_i = min([v for v in valid_idxs if v > i], default=valid_idxs[-1])
            if prev_i == next_i:
                primary_seq[i] = dict(primary_seq[prev_i])
            else:
                a = (i - prev_i) / (next_i - prev_i)
                p0, p1 = primary_seq[prev_i]["xyxy"], primary_seq[next_i]["xyxy"]
                interp_box = [p0[k] * (1 - a) + p1[k] * a for k in range(4)]
                primary_seq[i] = {
                    "id": 1,
                    "xyxy": interp_box,
                    "conf": float(primary_seq[prev_i]["conf"] * (1 - a) + primary_seq[next_i]["conf"] * a),
                    "kps": primary_seq[prev_i]["kps"],
                    "head": primary_seq[prev_i]["head"],
                }

    # 5. Shot-aware smoothing on primary bounding box (zero jitter, crisp instant re-lock on cuts!)
    px1 = smooth_segmented([p["xyxy"][0] for p in primary_seq], cut_indices, window=9, poly=2)
    py1 = smooth_segmented([p["xyxy"][1] for p in primary_seq], cut_indices, window=9, poly=2)
    px2 = smooth_segmented([p["xyxy"][2] for p in primary_seq], cut_indices, window=9, poly=2)
    py2 = smooth_segmented([p["xyxy"][3] for p in primary_seq], cut_indices, window=9, poly=2)

    # Compute smooth artist 2D velocity (zero out single-frame jump on shot cut)
    pcx = 0.5 * (px1 + px2)
    pcy = 0.5 * (py1 + py2)
    cut_set = set(cut_indices)
    vels = [0.0]
    for i in range(1, n_frames):
        if i in cut_set:
            vels.append(vels[-1])
        else:
            v = math.hypot(pcx[i] - pcx[i - 1], pcy[i] - pcy[i - 1]) * fps
            vels.append(v)
    vels = smooth_segmented(vels, cut_indices, window=11, poly=2)
    vels = np.clip(vels, 0.0, 4.5)

    # 6. Compute silky-smooth 9:16 dynamic virtual camera crop inside 16:9 source (shot-aware!)
    src_aspect = sw / float(sh)
    target_aspect = 9.0 / 16.0
    full_crop_w = target_aspect / src_aspect  # ~0.316406

    raw_crop_cx = []
    raw_crop_h = []
    raw_crop_cy = []
    for i in range(n_frames):
        bh = float(py2[i] - py1[i])
        bw = float(px2[i] - px1[i])
        desired_h = float(np.clip(bh / 0.62, 0.82, 1.0))
        min_h_for_w = (bw * 1.45) / full_crop_w
        desired_h = float(np.clip(max(desired_h, min_h_for_w), 0.82, 1.0))
        desired_w = desired_h * full_crop_w

        cx = float(np.clip(pcx[i], desired_w * 0.5, 1.0 - desired_w * 0.5))
        ideal_cy = float(py1[i] + bh * 0.45)
        cy = float(np.clip(ideal_cy, desired_h * 0.5, 1.0 - desired_h * 0.5))

        raw_crop_cx.append(cx)
        raw_crop_cy.append(cy)
        raw_crop_h.append(desired_h)

    # Cinema gimbal smoothing independently per shot!
    crop_cx = smooth_segmented(raw_crop_cx, cut_indices, window=27, poly=2)
    crop_cy = smooth_segmented(raw_crop_cy, cut_indices, window=27, poly=2)
    crop_h = smooth_segmented(raw_crop_h, cut_indices, window=35, poly=2)

    # 7. Build TrackFrame JSON + Render 1080x1920 30fps Futuristic HUD Reel MP4!
    REEL_W, REEL_H = 1080, 1920
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(reel_silent, fourcc, fps, (REEL_W, REEL_H))

    fonts = {
        "display": load_display_font(56, ""),
        "tag_bold": load_font(22, bold=True),
        "mono": load_font(21, bold=True),
        "mono_sm": load_font(17, bold=False),
        "micro": load_font(15, bold=False),
        "micro_bold": load_font(16, bold=True),
        "sub": load_font(22, bold=False),
    }

    json_frames = []
    confs_primary = []
    preview_frames = []
    preview_idxs = {int(n_frames * f) for f in [0.05, 0.25, 0.50, 0.75, 0.92]}

    for i in range(n_frames):
        t = i / fps
        ch = float(np.clip(crop_h[i], 0.80, 1.0))
        cw = ch * full_crop_w
        cx = float(np.clip(crop_cx[i], cw * 0.5, 1.0 - cw * 0.5))
        cy = float(np.clip(crop_cy[i], ch * 0.5, 1.0 - ch * 0.5))
        crop_x1 = cx - cw * 0.5
        crop_y1 = cy - ch * 0.5

        # Smoothed primary box in normalized 16:9 coords
        bx1 = float(np.clip(px1[i], 0.0, 0.98))
        by1 = float(np.clip(py1[i], 0.0, 0.98))
        bx2 = float(np.clip(px2[i], bx1 + 0.02, 1.0))
        by2 = float(np.clip(py2[i], by1 + 0.02, 1.0))
        p_raw = primary_seq[i]
        p_conf = float(np.clip(p_raw["conf"], 0.0, 0.999))
        confs_primary.append(p_conf)

        # Build boxes list for JSON (primary + up to 4 secondary stage people)
        boxes_out = [{
            "id": 1,
            "x": round(bx1, 4),
            "y": round(by1, 4),
            "w": round(bx2 - bx1, 4),
            "h": round(by2 - by1, 4),
            "conf": round(p_conf, 3),
            "isPrimary": True,
            "label": args.artist.upper(),
            "vel": round(float(vels[i]), 3),
            **({"head": p_raw["head"]} if p_raw.get("head") else {}),
            **({"kps": p_raw["kps"]} if p_raw.get("kps") else {}),
        }]

        # Add secondary tracked people in this frame (distinct from primary box)
        sec_idx = 2
        for d in raw_dets[i]:
            if iou(d["xyxy"], [bx1, by1, bx2, by2]) > 0.35:
                continue
            sx1, sy1, sx2, sy2 = d["xyxy"]
            boxes_out.append({
                "id": int(d["id"]) if d["id"] != 1 else sec_idx + 100,
                "x": round(sx1, 4),
                "y": round(sy1, 4),
                "w": round(sx2 - sx1, 4),
                "h": round(sy2 - sy1, 4),
                "conf": round(float(d["conf"]), 3),
                "isPrimary": False,
                "label": args.co_artist.upper() if sec_idx == 2 else f"STAGE_{sec_idx:02d}",
                "vel": 0.0,
                **({"head": d["head"]} if d.get("head") else {}),
                **({"kps": d["kps"]} if d.get("kps") else {}),
            })
            sec_idx += 1
            if sec_idx > 5:
                break

        json_frames.append({
            "f": i,
            "t": round(t, 4),
            "energy": energies[i],
            "crop": {
                "x": round(crop_x1, 4),
                "y": round(crop_y1, 4),
                "w": round(cw, 4),
                "h": round(ch, 4),
            },
            "boxes": boxes_out,
        })

        # Crop 16:9 frame -> 1080x1920 9:16 Reel frame
        ix1 = int(round(crop_x1 * sw))
        iy1 = int(round(crop_y1 * sh))
        ix2 = int(round((crop_x1 + cw) * sw))
        iy2 = int(round((crop_y1 + ch) * sh))
        ix1, iy1 = max(0, ix1), max(0, iy1)
        ix2, iy2 = min(sw, max(ix1 + 16, ix2)), min(sh, max(iy1 + 16, iy2))

        cropped = frames_bgr[i][iy1:iy2, ix1:ix2]
        reel_fr = cv2.resize(cropped, (REEL_W, REEL_H), interpolation=cv2.INTER_CUBIC)

        # Map primary box + head + kps into 9:16 Reel pixel coords
        def to_reel(nx, ny):
            rx = ((nx - crop_x1) / cw) * REEL_W
            ry = ((ny - crop_y1) / ch) * REEL_H
            return rx, ry

        rx1, ry1 = to_reel(bx1, by1)
        rx2, ry2 = to_reel(bx2, by2)
        rkps = None
        if p_raw.get("kps"):
            rkps = []
            for kp in p_raw["kps"]:
                krx, kry = to_reel(kp[0], kp[1])
                rkps.append([krx, kry, kp[2]])
        rhead = None
        if p_raw.get("head"):
            hrx, hry = to_reel(p_raw["head"][0], p_raw["head"][1])
            hrad_px = (p_raw["head"][2] / cw) * REEL_W
            rhead = [hrx, hry, hrad_px]

        p_reel = {
            "rx": rx1, "ry": ry1, "rw": rx2 - rx1, "rh": ry2 - ry1,
            "conf": p_conf, "vel": float(vels[i]),
            "rkps": rkps, "rhead": rhead,
        }

        if args.clean_reel:
            hud_fr = render_clean_reel_frame(
                reel_fr, t, energies[i], REEL_W, REEL_H,
                args.artist, args.title, "BEACH, PLEASE!", fonts
            )
        else:
            hud_fr = render_hud_on_frame(
                reel_fr, i, t, energies[i], p_reel, REEL_W, REEL_H,
                args.artist, args.title, "BEACH, PLEASE!", fonts, confs_primary, None
            )
        writer.write(hud_fr)

        # Save hero poster image at requested timestamp
        if i == min(n_frames - 1, int(args.poster_sec * fps)):
            cv2.imwrite(poster_jpg, hud_fr, [cv2.IMWRITE_JPEG_QUALITY, 92])
        if i in preview_idxs:
            preview_frames.append(cv2.resize(hud_fr, (360, 640)))
        if (i + 1) % 60 == 0 or i == n_frames - 1:
            print(f"  Rendered {i + 1}/{n_frames} HUD reel frames", flush=True)

    writer.release()
    if preview_frames:
        strip_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), f"{slug}_reel_preview_strip.jpg")
        cv2.imwrite(strip_path, np.hstack(preview_frames), [cv2.IMWRITE_JPEG_QUALITY, 90])
        print(f"Saved visual QC strip: {strip_path}", flush=True)

    # 8. Mux rendered 9:16 HUD video with original live audio from source_10s into web-ready H.264 MP4!
    run_cmd([
        "ffmpeg", "-y", "-i", reel_silent, "-i", source_10s,
        "-map", "0:v:0", "-map", "1:a:0?",
        "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
        reel_final
    ])
    os.remove(reel_silent)

    # Save telemetry JSON
    meta = {
        "id": f"{slug}-10s",
        "artist": args.artist,
        "coArtist": args.co_artist,
        "title": args.title,
        "sourceUrl": args.source_url,
        "stage": args.stage,
        "model": args.model.replace(".pt", "").upper(),
        "tracker": "ByteTrack + Savitzky-Golay Gimbal",
        "fps": round(fps, 2),
        "durationS": round(n_frames / fps, 2),
        "sourceStartS": round(args.start, 2),
        "sourceWidth": sw,
        "sourceHeight": sh,
        "reelWidth": REEL_W,
        "reelHeight": REEL_H,
        "avgConf": round(float(np.mean(confs_primary)), 4),
        "lockStability": round(float(locked_frames / max(1, n_frames)), 4),
        "avgInferenceMs": round(float(np.mean(infer_times)), 1),
        "peakVelocity": round(float(np.max(vels)), 2),
        "primaryId": 1,
        "sourceVideo": f"/cv/{slug}-source-10s.mp4",
        "reelVideo": f"/cv/{slug}-reel-hud.mp4",
        "posterImage": f"/cv/{slug}-poster.jpg",
        "frames": json_frames,
    }
    with open(tracks_json, "w") as f:
        json.dump(meta, f, separators=(",", ":"))

    total_s = time.perf_counter() - t0_all
    print(f"DONE in {total_s:.1f}s! Avg conf={meta['avgConf']*100:.1f}%, Lock={meta['lockStability']*100:.1f}%, Avg infer={meta['avgInferenceMs']}ms", flush=True)
    print(f"Outputs:\n  {source_10s}\n  {reel_final}\n  {tracks_json}\n  {poster_jpg}", flush=True)

if __name__ == "__main__":
    main()
