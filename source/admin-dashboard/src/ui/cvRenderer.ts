import type { CropWindow, HudLayers, HudPresetId, TrackBox, TrackFrame } from "../data/vision.ts";

export interface HudPreset {
  id: HudPresetId;
  name: string;
  subtitle: string;
  primary: string;
  secondary: string;
  glow: string;
  tagBg: string;
}

export const HUD_PRESETS: Record<HudPresetId, HudPreset> = {
  cyber: {
    id: "cyber",
    name: "Cyber Lock",
    subtitle: "Beach, Please! acid neon",
    primary: "#00ff00",
    secondary: "#00f0ff",
    glow: "rgba(0,255,0,0.45)",
    tagBg: "rgba(5,10,6,0.82)",
  },
  nibiru: {
    id: "nibiru",
    name: "NIBIRU Optic",
    subtitle: "Ultraviolet & neon rose",
    primary: "#ffa0d1",
    secondary: "#7c6cff",
    glow: "rgba(255,160,209,0.48)",
    tagBg: "rgba(14,8,20,0.84)",
  },
  thermal: {
    id: "thermal",
    name: "Thermal Pulse",
    subtitle: "Crimson lock & amber lock",
    primary: "#ff2e54",
    secondary: "#ffb800",
    glow: "rgba(255,46,84,0.45)",
    tagBg: "rgba(18,6,10,0.84)",
  },
  minimal: {
    id: "minimal",
    name: "Minimal Luxe",
    subtitle: "Pure editorial white",
    primary: "#ffffff",
    secondary: "#d4d8dc",
    glow: "rgba(255,255,255,0.32)",
    tagBg: "rgba(8,8,10,0.72)",
  },
};

/** 17-keypoint COCO human pose skeleton connections */
export const COCO_EDGES: readonly [number, number][] = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 4],
  [5, 6],
  [5, 7],
  [7, 9],
  [6, 8],
  [8, 10],
  [5, 11],
  [6, 12],
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
];

export interface FrameLookup {
  frame: TrackFrame;
  nextFrame: TrackFrame;
  alpha: number;
  index: number;
}

const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v);
const clamp01 = (v: number) => clamp(v, 0, 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** Binary search for frame pair around `time` and interpolation weight `alpha` [0..1]. */
export function findFrameAt(frames: TrackFrame[], time: number): FrameLookup | null {
  const n = frames.length;
  if (!n) return null;
  if (time <= frames[0].t) return { frame: frames[0], nextFrame: frames[0], alpha: 0, index: 0 };
  const last = frames[n - 1];
  if (time >= last.t) return { frame: last, nextFrame: last, alpha: 0, index: n - 1 };

  let lo = 0;
  let hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= time) lo = mid;
    else hi = mid;
  }
  const frame = frames[lo];
  const nextFrame = frames[lo + 1];
  const dt = nextFrame.t - frame.t;
  const alpha = dt > 1e-6 ? clamp01((time - frame.t) / dt) : 0;
  return { frame, nextFrame, alpha, index: lo };
}

function interpolateBox(a: TrackBox, b: TrackBox | undefined, alpha: number): TrackBox {
  if (!b || alpha <= 0.001 || Math.abs(a.x - b.x) > 0.15 || Math.abs(a.y - b.y) > 0.15) return a;
  let head = a.head;
  if (a.head && b.head) {
    head = [
      lerp(a.head[0], b.head[0], alpha),
      lerp(a.head[1], b.head[1], alpha),
      lerp(a.head[2], b.head[2], alpha),
    ];
  }
  let kps = a.kps;
  if (a.kps && b.kps && a.kps.length === b.kps.length) {
    kps = a.kps.map((kp, i): [number, number, number] => {
      const nkp = b.kps![i];
      if (kp[2] < 0.15 || nkp[2] < 0.15) return alpha < 0.5 ? kp : nkp;
      return [lerp(kp[0], nkp[0], alpha), lerp(kp[1], nkp[1], alpha), lerp(kp[2], nkp[2], alpha)];
    });
  }
  return {
    ...a,
    x: lerp(a.x, b.x, alpha),
    y: lerp(a.y, b.y, alpha),
    w: lerp(a.w, b.w, alpha),
    h: lerp(a.h, b.h, alpha),
    conf: lerp(a.conf, b.conf, alpha),
    vel: lerp(a.vel, b.vel, alpha),
    head,
    kps,
  };
}

function interpolateBoxes(frame: TrackFrame, nextFrame: TrackFrame | null, alpha: number): TrackBox[] {
  if (!nextFrame || nextFrame === frame || alpha <= 0.001) return frame.boxes;
  const byId = new Map<number, TrackBox>();
  for (const b of nextFrame.boxes) byId.set(b.id, b);
  return frame.boxes.map((b) => interpolateBox(b, byId.get(b.id), alpha));
}

function interpolateCrop(a: CropWindow, b: CropWindow | undefined, alpha: number): CropWindow {
  if (!b || alpha <= 0.001 || Math.abs(a.x - b.x) > 0.14 || Math.abs(a.y - b.y) > 0.14) return a;
  return {
    x: lerp(a.x, b.x, alpha),
    y: lerp(a.y, b.y, alpha),
    w: lerp(a.w, b.w, alpha),
    h: lerp(a.h, b.h, alpha),
  };
}

function computeActiveCrop(
  frame: TrackFrame,
  nextFrame: TrackFrame | null,
  alpha: number,
  boxes: TrackBox[],
  activeId: number,
  primaryId: number,
): CropWindow {
  const baseCrop = interpolateCrop(frame.crop, nextFrame?.crop, alpha);
  if (activeId === primaryId) return baseCrop;
  const target = boxes.find((b) => b.id === activeId);
  if (!target) return baseCrop;

  const cw = baseCrop.w > 0.05 ? baseCrop.w : 81 / 256;
  const ch = baseCrop.h > 0.1 ? baseCrop.h : 1;
  const cx = target.x + target.w * 0.5;
  const cy = target.y + target.h * 0.44;
  return {
    x: clamp(cx - cw * 0.5, 0, Math.max(0, 1 - cw)),
    y: clamp(cy - ch * 0.5, 0, Math.max(0, 1 - ch)),
    w: cw,
    h: ch,
  };
}

function selectActiveBox(boxes: TrackBox[], activeId: number, primaryId: number): TrackBox | undefined {
  return (
    boxes.find((b) => b.id === activeId) ??
    boxes.find((b) => b.id === primaryId) ??
    boxes.find((b) => b.isPrimary) ??
    boxes[0]
  );
}

function formatTimecode(s: number): string {
  const safe = Math.max(0, s);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.floor((safe % 1) * 100);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export interface CornerSquareBoxOpts {
  preset: HudPreset;
  energy?: number;
  t?: number;
  isPrimary?: boolean;
  audioPulse?: boolean;
  showIndices?: boolean;
  lockProgress?: number;
}

/**
 * Draws the signature futuristic corner squares + glowing L-brackets bounding lock.
 */
export function drawCornerSquareBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: CornerSquareBoxOpts,
) {
  const {
    preset,
    energy = 0,
    t = 1,
    isPrimary = true,
    audioPulse = true,
    showIndices = true,
    lockProgress,
  } = opts;

  ctx.save();
  const pulse = audioPulse ? clamp01(energy) : 0;
  const rawProgress = lockProgress ?? (t < 0.65 ? clamp01(t / 0.65) : 1);
  const eased = easeOutCubic(rawProgress);
  const lockScale = isPrimary ? 1 + 0.18 * (1 - eased) : 1;

  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const bw = w * lockScale;
  const bh = h * lockScale;
  const bx = cx - bw * 0.5;
  const by = cy - bh * 0.5;

  const minSide = Math.max(18, Math.min(bw, bh));
  const bracketLen = clamp(minSide * 0.2, 10, isPrimary ? 38 : 16);

  if (isPrimary && rawProgress < 1) {
    ctx.globalAlpha = 0.45 + 0.55 * eased;
  }

  // 1. Subtle dashed translucent connecting border + midpoint edge ticks
  ctx.save();
  ctx.strokeStyle = preset.primary;
  ctx.globalAlpha *= isPrimary ? 0.14 + pulse * 0.06 : 0.1;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.strokeRect(bx, by, bw, bh);
  ctx.setLineDash([]);

  const tick = isPrimary ? 5 : 3;
  ctx.globalAlpha = isPrimary ? 0.45 + pulse * 0.2 : 0.22;
  ctx.beginPath();
  // Top midpoint
  ctx.moveTo(cx, by - tick * 0.5);
  ctx.lineTo(cx, by + tick);
  // Bottom midpoint
  ctx.moveTo(cx, by + bh - tick);
  ctx.lineTo(cx, by + bh + tick * 0.5);
  // Left midpoint
  ctx.moveTo(bx - tick * 0.5, cy);
  ctx.lineTo(bx + tick, cy);
  // Right midpoint
  ctx.moveTo(bx + bw - tick, cy);
  ctx.lineTo(bx + bw + tick * 0.5, cy);
  ctx.stroke();
  ctx.restore();

  // 2. Crisp glowing outer corner L-brackets
  ctx.save();
  ctx.strokeStyle = preset.primary;
  ctx.lineWidth = isPrimary ? 2.4 + pulse * 0.9 : 1.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = preset.glow;
  ctx.shadowBlur = isPrimary ? 10 + pulse * 12 : 0;

  ctx.beginPath();
  // TL
  ctx.moveTo(bx, by + bracketLen);
  ctx.lineTo(bx, by);
  ctx.lineTo(bx + bracketLen, by);
  // TR
  ctx.moveTo(bx + bw - bracketLen, by);
  ctx.lineTo(bx + bw, by);
  ctx.lineTo(bx + bw, by + bracketLen);
  // BL
  ctx.moveTo(bx, by + bh - bracketLen);
  ctx.lineTo(bx, by + bh);
  ctx.lineTo(bx + bracketLen, by + bh);
  // BR
  ctx.moveTo(bx + bw - bracketLen, by + bh);
  ctx.lineTo(bx + bw, by + bh);
  ctx.lineTo(bx + bw, by + bh - bracketLen);
  ctx.stroke();
  ctx.restore();

  // 3. Distinct glowing cybernetic CORNER SQUARES at all 4 corners
  const corners: readonly [number, number, string][] = [
    [bx, by, "01"],
    [bx + bw, by, "02"],
    [bx, by + bh, "03"],
    [bx + bw, by + bh, "04"],
  ];

  const sqBase = isPrimary ? clamp(minSide * 0.045, 6.5, 10.5) : 4;
  const sqSize = sqBase * (1 + (isPrimary ? pulse * 0.28 : 0));
  const half = sqSize * 0.5;

  for (let i = 0; i < corners.length; i++) {
    const [kx, ky, code] = corners[i];

    // Outer double-frame square halo
    if (isPrimary) {
      const outer = sqSize + 5;
      const oh = outer * 0.5;
      ctx.save();
      ctx.fillStyle = preset.tagBg;
      ctx.fillRect(kx - oh, ky - oh, outer, outer);
      ctx.strokeStyle = preset.secondary;
      ctx.globalAlpha *= 0.65 + pulse * 0.25;
      ctx.lineWidth = 1;
      ctx.strokeRect(kx - oh, ky - oh, outer, outer);
      ctx.restore();
    }

    // Inner glowing filled corner square
    ctx.save();
    ctx.fillStyle = preset.primary;
    ctx.shadowColor = preset.glow;
    ctx.shadowBlur = isPrimary ? 10 + pulse * 10 : 4;
    ctx.fillRect(kx - half, ky - half, sqSize, sqSize);

    // Crisp bright core node inside primary corner squares
    if (isPrimary) {
      const core = Math.max(2, sqSize * 0.38);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha *= 0.9;
      ctx.fillRect(kx - core * 0.5, ky - core * 0.5, core, core);
    }
    ctx.restore();

    // 4. Tiny corner index readouts (01..04) on large primary locks
    if (isPrimary && showIndices && bw > 76 && bh > 96) {
      ctx.save();
      ctx.font = '600 9px ui-monospace, "SF Mono", Menlo, monospace';
      ctx.fillStyle = preset.secondary;
      ctx.globalAlpha *= 0.8;
      const isRight = i % 2 === 1;
      const isBottom = i >= 2;
      ctx.textAlign = isRight ? "right" : "left";
      ctx.textBaseline = isBottom ? "bottom" : "top";
      ctx.fillText(code, isRight ? kx - half - 5 : kx + half + 5, isBottom ? ky - half - 4 : ky + half + 4);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawHeadReticle(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  hr: number,
  preset: HudPreset,
  energy: number,
  t: number,
) {
  const rad = clamp(hr, 12, 54);
  ctx.save();
  ctx.translate(hx, hy);

  // Rotating dashed outer tracking ring
  ctx.save();
  ctx.rotate(t * 0.85);
  ctx.strokeStyle = preset.secondary;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, rad * 1.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Solid 4-arc precision reticle
  ctx.strokeStyle = preset.primary;
  ctx.lineWidth = 1.6 + energy * 0.5;
  ctx.shadowColor = preset.glow;
  ctx.shadowBlur = 8;
  for (let i = 0; i < 4; i++) {
    const a0 = i * (Math.PI / 2) + 0.24;
    const a1 = (i + 1) * (Math.PI / 2) - 0.24;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.88, a0, a1);
    ctx.stroke();
  }

  // 4 micro corner ticks around reticle
  const m = rad * 1.05;
  const tick = 4.5;
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = preset.secondary;
  ctx.beginPath();
  ctx.moveTo(-m, -m + tick);
  ctx.lineTo(-m, -m);
  ctx.lineTo(-m + tick, -m);
  ctx.moveTo(m - tick, -m);
  ctx.lineTo(m, -m);
  ctx.lineTo(m, -m + tick);
  ctx.moveTo(-m, m - tick);
  ctx.lineTo(-m, m);
  ctx.lineTo(-m + tick, m);
  ctx.moveTo(m - tick, m);
  ctx.lineTo(m, m);
  ctx.lineTo(m, m - tick);
  ctx.stroke();

  // Center crosshair dot
  ctx.fillStyle = preset.primary;
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPoseSkeleton(
  ctx: CanvasRenderingContext2D,
  pts: readonly [number, number, number][],
  preset: HudPreset,
  energy: number,
  alphaScale = 1,
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = preset.secondary;
  ctx.lineWidth = (1.8 + energy * 0.6) * (alphaScale < 0.5 ? 0.75 : 1);
  ctx.globalAlpha = 0.78 * alphaScale;
  ctx.shadowColor = preset.glow;
  ctx.shadowBlur = alphaScale > 0.5 ? 6 : 0;

  ctx.beginPath();
  for (const [i, j] of COCO_EDGES) {
    const a = pts[i];
    const b = pts[j];
    if (!a || !b || a[2] < 0.22 || b[2] < 0.22) continue;
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();

  // Joint nodes
  ctx.shadowBlur = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!p || p[2] < 0.22) continue;
    const r = i >= 5 && i <= 12 ? 3.1 : 2.3;
    ctx.fillStyle = preset.primary;
    ctx.globalAlpha = 0.92 * alphaScale;
    ctx.beginPath();
    ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
    ctx.fill();
    if (alphaScale > 0.5) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p[0], p[1], r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawTargetTag(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  canvasW: number,
  canvasH: number,
  box: TrackBox,
  preset: HudPreset,
  energy: number,
  compact = false,
) {
  ctx.save();
  const cardW = compact ? 158 : 184;
  const cardH = compact ? 52 : 58;
  const anchorRightX = bx + bw;
  const anchorLeftX = bx;
  const anchorY = by + 4;

  // Flip leader left if card won't fit to the right of the bounding box
  const placeRight = anchorRightX + 26 + cardW < canvasW - 10;
  const anchorX = placeRight ? anchorRightX : anchorLeftX;
  const dir = placeRight ? 1 : -1;

  const elbowX = anchorX + dir * 18;
  const minY = compact ? 62 : 10;
  const maxY = compact ? Math.max(minY, canvasH - cardH - 120) : canvasH - cardH - 10;
  const elbowY = Math.max(minY + cardH * 0.5, anchorY - 18);
  const cardX = clamp(placeRight ? elbowX + 10 : elbowX - 10 - cardW, 10, canvasW - cardW - 10);
  const cardY = clamp(elbowY - cardH * 0.5, minY, maxY);
  const attachX = placeRight ? cardX : cardX + cardW;
  const attachY = cardY + cardH * 0.42;

  // 45° diagonal leader line + horizontal elbow
  ctx.strokeStyle = preset.primary;
  ctx.lineWidth = 1.4;
  ctx.shadowColor = preset.glow;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.lineTo(elbowX, attachY);
  ctx.lineTo(attachX, attachY);
  ctx.stroke();

  // Anchor node dot
  ctx.fillStyle = preset.primary;
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Dark glass telemetry callout card
  ctx.shadowBlur = 0;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 6);
  ctx.fillStyle = preset.tagBg;
  ctx.fill();
  ctx.strokeStyle = preset.primary;
  ctx.globalAlpha = 0.55 + energy * 0.25;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Left accent bar
  ctx.globalAlpha = 1;
  ctx.fillStyle = preset.primary;
  ctx.fillRect(cardX, cardY + 6, 3, cardH - 12);

  // Header line: ID_01 // YEAT
  const idLabel = `ID_${String(box.id).padStart(2, "0")} // ${box.label.toUpperCase()}`;
  ctx.font = `700 ${compact ? 10 : 11}px ui-monospace, "SF Mono", Menlo, monospace`;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(idLabel, cardX + 10, cardY + 7, cardW - 16);

  // Confidence + mini progress bar
  const confPct = `${(box.conf * 100).toFixed(1)}%`;
  ctx.font = `600 ${compact ? 9 : 9.5}px ui-monospace, "SF Mono", Menlo, monospace`;
  ctx.fillStyle = preset.primary;
  ctx.fillText(`CONF ${confPct}`, cardX + 10, cardY + (compact ? 22 : 24));

  const barX = cardX + (compact ? 78 : 88);
  const barY = cardY + (compact ? 25 : 27);
  const barW = cardW - (compact ? 88 : 98);
  const barH = 4;
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fillRect(barX, barY, barW, barH);
  const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
  barGrad.addColorStop(0, preset.primary);
  barGrad.addColorStop(1, preset.secondary);
  ctx.fillStyle = barGrad;
  ctx.fillRect(barX, barY, barW * clamp01(box.conf), barH);

  // Velocity + coordinates readout
  const speedMs = (box.vel * 4.2).toFixed(2);
  ctx.fillStyle = "rgba(255,255,255,0.74)";
  ctx.font = `500 ${compact ? 8.5 : 9}px ui-monospace, "SF Mono", Menlo, monospace`;
  ctx.fillText(`VEL ${speedMs} m/s  (${box.x.toFixed(2)}, ${box.y.toFixed(2)})`, cardX + 10, cardY + (compact ? 36 : 40), cardW - 16);

  ctx.restore();
}

function drawScanSweep(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, preset: HudPreset) {
  let yNorm: number | null = null;
  let intensity = 0;

  if (t < 0.72) {
    yNorm = clamp01(t / 0.72);
    intensity = 1;
  } else {
    const cycle = t % 3.6;
    if (cycle < 0.58) {
      yNorm = cycle / 0.58;
      intensity = 0.55;
    }
  }
  if (yNorm === null) return;

  const y = yNorm * h;
  ctx.save();
  const grad = ctx.createLinearGradient(0, y - 56, 0, y + 6);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(0.82, preset.glow);
  grad.addColorStop(1, preset.primary);
  ctx.globalAlpha = 0.28 * intensity;
  ctx.fillStyle = grad;
  ctx.fillRect(0, y - 56, w, 58);

  ctx.globalAlpha = 0.85 * intensity;
  ctx.strokeStyle = preset.primary;
  ctx.lineWidth = 1.8;
  ctx.shadowColor = preset.glow;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(w, y);
  ctx.stroke();
  ctx.restore();
}

function drawEqualizer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  barCount: number,
  barW: number,
  gap: number,
  maxH: number,
  energy: number,
  t: number,
  preset: HudPreset,
) {
  ctx.save();
  for (let i = 0; i < barCount; i++) {
    const norm = i / Math.max(1, barCount - 1);
    const wave = 0.45 + 0.55 * Math.abs(Math.sin(t * 7.5 + i * 0.65) * Math.cos(t * 3.1 - i * 0.3));
    const amp = clamp01(0.14 + energy * 0.86 * wave * (1 - Math.abs(norm - 0.45) * 0.35));
    const h = Math.max(3, amp * maxH);
    const bx = x + i * (barW + gap);
    const by = y - h;
    ctx.fillStyle = i % 3 === 0 ? preset.secondary : preset.primary;
    ctx.globalAlpha = 0.45 + amp * 0.55;
    ctx.fillRect(bx, by, barW, h);
  }
  ctx.restore();
}

export interface StageMonitorOpts {
  presetId: HudPresetId;
  layers: HudLayers;
  selectedTrackId: number | null;
  primaryId: number;
  durationS: number;
  artistName?: string;
  modelName?: string;
  trackerName?: string;
  currentTime?: number;
}

/**
 * Renders the 16:9 Stage Monitor CV overlay onto the stage canvas.
 */
export function drawStageMonitorOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: TrackFrame | null,
  nextFrame: TrackFrame | null,
  alpha: number,
  opts: StageMonitorOpts,
) {
  ctx.clearRect(0, 0, width, height);
  const preset = HUD_PRESETS[opts.presetId];
  const t = frame ? lerp(frame.t, nextFrame?.t ?? frame.t, alpha) : (opts.currentTime ?? 0);
  const energy = frame ? lerp(frame.energy, nextFrame?.energy ?? frame.energy, alpha) : 0.25;

  if (frame) {
    const boxes = interpolateBoxes(frame, nextFrame, alpha);
    const activeId = opts.selectedTrackId ?? opts.primaryId;
    const activeBox = selectActiveBox(boxes, activeId, opts.primaryId);
    const crop = computeActiveCrop(frame, nextFrame, alpha, boxes, activeId, opts.primaryId);

    // 1. 9:16 Auto-Reframe Crop Rail + dimmed side veils
    if (opts.layers.cropRail) {
      const cx = crop.x * width;
      const cy = crop.y * height;
      const cw = crop.w * width;
      const ch = crop.h * height;

      ctx.save();
      ctx.fillStyle = "rgba(4, 6, 8, 0.5)";
      ctx.fillRect(0, 0, cx, height);
      ctx.fillRect(cx + cw, 0, Math.max(0, width - (cx + cw)), height);
      if (cy > 0) ctx.fillRect(cx, 0, cw, cy);
      if (cy + ch < height) ctx.fillRect(cx, cy + ch, cw, Math.max(0, height - (cy + ch)));

      // Glowing crop rail frame
      ctx.strokeStyle = preset.secondary;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.78;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(cx, cy, cw, ch);
      ctx.setLineDash([]);

      // Solid corner brackets for 9:16 crop rail
      const cl = 18;
      ctx.strokeStyle = preset.primary;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = preset.glow;
      ctx.shadowBlur = 10;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(cx, cy + cl);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + cl, cy);
      ctx.moveTo(cx + cw - cl, cy);
      ctx.lineTo(cx + cw, cy);
      ctx.lineTo(cx + cw, cy + cl);
      ctx.moveTo(cx, cy + ch - cl);
      ctx.lineTo(cx, cy + ch);
      ctx.lineTo(cx + cl, cy + ch);
      ctx.moveTo(cx + cw - cl, cy + ch);
      ctx.lineTo(cx + cw, cy + ch);
      ctx.lineTo(cx + cw, cy + ch - cl);
      ctx.stroke();

      // Top crop lock pill
      ctx.shadowBlur = 0;
      const pillLabel =
        activeId !== opts.primaryId
          ? `9:16 TRACKING ID_${String(activeId).padStart(2, "0")}`
          : "9:16 REEL LOCK";
      ctx.font = '700 10px ui-monospace, "SF Mono", Menlo, monospace';
      const tw = ctx.measureText(pillLabel).width + 18;
      const px = clamp(cx + cw * 0.5 - tw * 0.5, 8, width - tw - 8);
      const py = Math.max(10, cy + 10);
      drawRoundedRect(ctx, px, py, tw, 20, 10);
      ctx.fillStyle = preset.tagBg;
      ctx.fill();
      ctx.strokeStyle = preset.primary;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = preset.primary;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pillLabel, px + tw * 0.5, py + 10.5);
      ctx.restore();
    }

    // 2. Secondary tracked people (subtle muted corner ticks + clickable ID tag)
    for (const box of boxes) {
      if (activeBox && box.id === activeBox.id) continue;
      const bx = box.x * width;
      const by = box.y * height;
      const bw = box.w * width;
      const bh = box.h * height;

      if (opts.layers.poseSkeleton && box.kps) {
        const pts = box.kps.map(([nx, ny, c]): [number, number, number] => [nx * width, ny * height, c]);
        drawPoseSkeleton(ctx, pts, preset, energy, 0.24);
      }

      if (opts.layers.cornerSquares) {
        drawCornerSquareBox(ctx, bx, by, bw, bh, {
          preset,
          energy,
          t,
          isPrimary: false,
          audioPulse: false,
          showIndices: false,
        });
      }

      // Clickable secondary ID pill
      ctx.save();
      const tag = `ID_${String(box.id).padStart(2, "0")}`;
      ctx.font = '600 9.5px ui-monospace, "SF Mono", Menlo, monospace';
      const tw = ctx.measureText(tag).width + 12;
      const tx = clamp(bx, 6, width - tw - 6);
      const ty = Math.max(6, by - 20);
      drawRoundedRect(ctx, tx, ty, tw, 17, 4);
      ctx.fillStyle = "rgba(6, 8, 10, 0.72)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.78)";
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillText(tag, tx + 6, ty + 9);
      ctx.restore();
    }

    // 3. Primary locked artist (full next-gen HUD)
    if (activeBox) {
      const bx = activeBox.x * width;
      const by = activeBox.y * height;
      const bw = activeBox.w * width;
      const bh = activeBox.h * height;

      if (opts.layers.poseSkeleton && activeBox.kps) {
        const pts = activeBox.kps.map(([nx, ny, c]): [number, number, number] => [nx * width, ny * height, c]);
        drawPoseSkeleton(ctx, pts, preset, energy, 1);
      }

      if (opts.layers.cornerSquares) {
        drawCornerSquareBox(ctx, bx, by, bw, bh, {
          preset,
          energy,
          t,
          isPrimary: true,
          audioPulse: opts.layers.audioPulse,
          showIndices: true,
        });
      }

      if (opts.layers.headReticle && activeBox.head) {
        drawHeadReticle(
          ctx,
          activeBox.head[0] * width,
          activeBox.head[1] * height,
          activeBox.head[2] * width,
          preset,
          energy,
          t,
        );
      }

      if (opts.layers.targetTag) {
        drawTargetTag(ctx, bx, by, bw, width, height, activeBox, preset, energy, false);
      }
    }
  }

  // 4. Scan sweep laser
  if (opts.layers.scanSweep) {
    drawScanSweep(ctx, width, height, t, preset);
  }

  // 5. Stage HUD Chrome
  if (opts.layers.hudChrome) {
    ctx.save();
    // Top-left live lock & timecode
    const tc = `${formatTimecode(t)} / ${formatTimecode(opts.durationS)}`;
    const leftText = frame ? `● LIVE CV LOCK   ${tc}` : `● CUSTOM PREVIEW   ${tc}`;
    ctx.font = '700 10.5px ui-monospace, "SF Mono", Menlo, monospace';
    const lw = ctx.measureText(leftText).width + 22;
    drawRoundedRect(ctx, 12, 12, lw, 24, 12);
    ctx.fillStyle = preset.tagBg;
    ctx.fill();
    ctx.strokeStyle = preset.primary;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = preset.primary;
    ctx.beginPath();
    ctx.arc(23, 24, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(frame ? `LIVE CV LOCK   ${tc}` : `CUSTOM PREVIEW   ${tc}`, 32, 24.5);

    // Top-right pipeline chip
    const rightText = `${(opts.modelName ?? "YOLO11-POSE").toUpperCase()} · ${(opts.trackerName ?? "KALMAN").toUpperCase()}`;
    const rw = ctx.measureText(rightText).width + 20;
    drawRoundedRect(ctx, width - rw - 12, 12, rw, 24, 12);
    ctx.fillStyle = preset.tagBg;
    ctx.fill();
    ctx.strokeStyle = preset.secondary;
    ctx.globalAlpha = 0.55;
    ctx.stroke();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = preset.secondary;
    ctx.textAlign = "right";
    ctx.fillText(rightText, width - 22, 24.5);

    // Bottom-left audio-reactive equalizer bars
    if (opts.layers.audioPulse) {
      drawRoundedRect(ctx, 12, height - 46, 134, 34, 8);
      ctx.fillStyle = preset.tagBg;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
      drawEqualizer(ctx, 20, height - 18, 14, 3, 2.5, 20, energy, t, preset);
      ctx.font = '600 8.5px ui-monospace, "SF Mono", Menlo, monospace';
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`RMS ${Math.round(energy * 100)}%`, 98, height - 28);
    }
    ctx.restore();
  }
}

export interface ReelFrameOpts {
  presetId: HudPresetId;
  layers: HudLayers;
  selectedTrackId: number | null;
  primaryId: number;
  durationS: number;
  artistName: string;
  title: string;
  stage: string;
  festival: "bp" | "nb";
  modelName?: string;
  /** When true (default), renders clean end-product 9:16 reel with zero CV diagnostics/skeleton/boxes. */
  cleanEndProduct?: boolean;
}

/**
 * Renders a full 9:16 Artist Reel frame.
 * Defaults to clean end-product vertical video; optionally overlays CV HUD when cleanEndProduct is false.
 */
export function drawReelFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  video: HTMLVideoElement | null,
  frame: TrackFrame | null,
  nextFrame: TrackFrame | null,
  alpha: number,
  opts: ReelFrameOpts,
) {
  const preset = HUD_PRESETS[opts.presetId];
  const t = frame ? lerp(frame.t, nextFrame?.t ?? frame.t, alpha) : (video?.currentTime ?? 0);
  const energy = frame ? lerp(frame.energy, nextFrame?.energy ?? frame.energy, alpha) : 0.25;

  const boxes = frame ? interpolateBoxes(frame, nextFrame, alpha) : [];
  const activeId = opts.selectedTrackId ?? opts.primaryId;
  const activeBox = frame ? selectActiveBox(boxes, activeId, opts.primaryId) : undefined;
  const crop: CropWindow = frame
    ? computeActiveCrop(frame, nextFrame, alpha, boxes, activeId, opts.primaryId)
    : { x: (1 - 81 / 256) * 0.5, y: 0, w: 81 / 256, h: 1 };

  // 1. Draw cropped 9:16 source video frame
  ctx.fillStyle = "#060708";
  ctx.fillRect(0, 0, width, height);

  if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const targetAspect = width / height;
    let sx = crop.x * vw;
    let sy = crop.y * vh;
    let sw = crop.w * vw;
    let sh = crop.h * vh;

    // Ensure aspect preservation if custom non-16:9 video is loaded
    const currentAspect = sw / Math.max(1, sh);
    if (Math.abs(currentAspect - targetAspect) > 0.02) {
      if (currentAspect > targetAspect) {
        const nextSw = sh * targetAspect;
        sx += (sw - nextSw) * 0.5;
        sw = nextSw;
      } else {
        const nextSh = sw / targetAspect;
        sy += (sh - nextSh) * 0.5;
        sh = nextSh;
      }
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
  }

  // Clean end-product mode (default): pure auto-tracked 9:16 video + subtle bottom credit only
  if (opts.cleanEndProduct !== false) {
    const cleanVig = ctx.createLinearGradient(0, height * 0.74, 0, height);
    cleanVig.addColorStop(0, "rgba(0,0,0,0)");
    cleanVig.addColorStop(0.55, "rgba(0,0,0,0.28)");
    cleanVig.addColorStop(1, "rgba(0,0,0,0.72)");
    ctx.fillStyle = cleanVig;
    ctx.fillRect(0, height * 0.74, width, height * 0.26);

    ctx.save();
    const credit =
      opts.festival === "nb" ? "NIBIRU // ARTIST MOMENTS" : "BEACH, PLEASE! // ARTIST MOMENTS";
    const accent = opts.festival === "nb" ? "#ffa0d1" : "#00ff00";

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(24, height - 48, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10.5px ui-monospace, "SF Mono", Menlo, monospace';
    ctx.fillStyle = "rgba(255,255,255,0.84)";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 6;
    ctx.fillText(credit, 33, height - 48, width - 56);

    const hasArtistInTitle = opts.title.toLowerCase().includes(opts.artistName.toLowerCase());
    const headline = hasArtistInTitle ? opts.title : `${opts.artistName} · ${opts.title}`;
    ctx.font = '700 16px "Inter Tight", "Figtree", system-ui, sans-serif';
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(0,0,0,0.72)";
    ctx.shadowBlur = 8;
    ctx.fillText(headline, 22, height - 22, width - 44);
    ctx.restore();
    return;
  }

  // 2. Subtle top & bottom edge gradient vignettes for broadcast legibility
  const topVig = ctx.createLinearGradient(0, 0, 0, height * 0.22);
  topVig.addColorStop(0, "rgba(0,0,0,0.72)");
  topVig.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = topVig;
  ctx.fillRect(0, 0, width, height * 0.22);

  const botVig = ctx.createLinearGradient(0, height * 0.64, 0, height);
  botVig.addColorStop(0, "rgba(0,0,0,0)");
  botVig.addColorStop(1, "rgba(0,0,0,0.88)");
  ctx.fillStyle = botVig;
  ctx.fillRect(0, height * 0.64, width, height * 0.36);

  // 3. Map active subject into 9:16 Reel space & render HUD
  if (activeBox) {
    const mapX = (nx: number) => ((nx - crop.x) / crop.w) * width;
    const mapY = (ny: number) => ((ny - crop.y) / crop.h) * height;
    const rx = mapX(activeBox.x);
    const ry = mapY(activeBox.y);
    const rw = (activeBox.w / crop.w) * width;
    const rh = (activeBox.h / crop.h) * height;

    if (opts.layers.poseSkeleton && activeBox.kps) {
      const pts = activeBox.kps.map(([nx, ny, c]): [number, number, number] => [mapX(nx), mapY(ny), c]);
      drawPoseSkeleton(ctx, pts, preset, energy, 1);
    }

    if (opts.layers.cornerSquares) {
      drawCornerSquareBox(ctx, rx, ry, rw, rh, {
        preset,
        energy,
        t,
        isPrimary: true,
        audioPulse: opts.layers.audioPulse,
        showIndices: true,
      });
    }

    if (opts.layers.headReticle && activeBox.head) {
      drawHeadReticle(
        ctx,
        mapX(activeBox.head[0]),
        mapY(activeBox.head[1]),
        (activeBox.head[2] / crop.w) * width,
        preset,
        energy,
        t,
      );
    }

    if (opts.layers.targetTag) {
      drawTargetTag(ctx, rx, ry, rw, width, height, activeBox, preset, energy, true);
    }
  }

  // 4. Target acquisition sweep & lock status pill
  if (opts.layers.scanSweep) {
    drawScanSweep(ctx, width, height, t, preset);
  }

  // 5. Audio-reactive neon waveform bar near bottom
  if (opts.layers.audioPulse) {
    const barCount = 28;
    const barW = 5;
    const gap = 4;
    const totalW = barCount * barW + (barCount - 1) * gap;
    const startX = (width - totalW) * 0.5;
    drawEqualizer(ctx, startX, height - 92, barCount, barW, gap, 32, energy, t, preset);
  }

  // 6. Broadcast Artist Moments badge & artist lower-third
  if (opts.layers.hudChrome) {
    ctx.save();

    // Top-left festival Artist Moments badge
    const badge =
      opts.festival === "nb" ? "NIBIRU // ARTIST MOMENTS" : "BEACH, PLEASE! // ARTIST MOMENTS";
    ctx.font = '700 10.5px ui-monospace, "SF Mono", Menlo, monospace';
    const bw = ctx.measureText(badge).width + 26;
    drawRoundedRect(ctx, 18, 26, bw, 24, 12);
    ctx.fillStyle = preset.tagBg;
    ctx.fill();
    ctx.strokeStyle = preset.primary;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.72;
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = preset.primary;
    ctx.beginPath();
    ctx.arc(30, 38, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(badge, 39, 38.5);

    // Top-right acquisition / timecode pill
    const lockText =
      opts.layers.scanSweep && t < 0.65
        ? "SCANNING STAGE"
        : activeBox
          ? `SUBJECT LOCKED · ${formatTimecode(t)}`
          : `9:16 REEL · ${formatTimecode(t)}`;
    ctx.font = '700 9.5px ui-monospace, "SF Mono", Menlo, monospace';
    const lw = ctx.measureText(lockText).width + 18;
    drawRoundedRect(ctx, width - lw - 18, 26, lw, 24, 12);
    ctx.fillStyle = preset.tagBg;
    ctx.fill();
    ctx.strokeStyle = opts.layers.scanSweep && t < 0.65 ? preset.secondary : preset.primary;
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = opts.layers.scanSweep && t < 0.65 ? preset.secondary : preset.primary;
    ctx.textAlign = "right";
    ctx.fillText(lockText, width - 27, 38.5);

    // Bottom artist title lower-third
    const hasArtistInTitle = opts.title.toLowerCase().includes(opts.artistName.toLowerCase());
    const headline = hasArtistInTitle
      ? opts.title.toUpperCase()
      : `${opts.artistName.toUpperCase()} · ${opts.title.toUpperCase()}`;
    ctx.font = '800 18px "Inter Tight", "Figtree", system-ui, sans-serif';
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(0,0,0,0.75)";
    ctx.shadowBlur = 10;
    ctx.fillText(headline, 22, height - 46, width - 44);

    ctx.shadowBlur = 0;
    const sub = activeBox
      ? `${opts.stage} · ${opts.modelName ?? "YOLO11s-Pose"} · CONF ${(activeBox.conf * 100).toFixed(1)}%`
      : `${opts.stage} · ${opts.modelName ?? "YOLO11s-Pose"}`;
    ctx.font = '600 11px ui-monospace, "SF Mono", Menlo, monospace';
    ctx.fillStyle = preset.primary;
    ctx.fillText(sub, 22, height - 26, width - 44);

    // Subtle neon bottom progress rail
    const progress = clamp01(t / Math.max(0.1, opts.durationS));
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(22, height - 12, width - 44, 3);
    ctx.fillStyle = preset.primary;
    ctx.fillRect(22, height - 12, (width - 44) * progress, 3);

    ctx.restore();
  }
}

/**
 * Hit-tests normalized [0..1] pointer coordinates on the 16:9 stage against detected boxes.
 */
export function hitTestStageBox(nx: number, ny: number, frame: TrackFrame | null): TrackBox | null {
  if (!frame || !frame.boxes.length) return null;
  const pad = 0.016;
  let best: TrackBox | null = null;
  let bestArea = Infinity;

  for (const box of frame.boxes) {
    if (
      nx >= box.x - pad &&
      nx <= box.x + box.w + pad &&
      ny >= box.y - pad &&
      ny <= box.y + box.h + pad
    ) {
      const area = box.w * box.h;
      if (area < bestArea) {
        bestArea = area;
        best = box;
      }
    }
  }
  return best;
}
