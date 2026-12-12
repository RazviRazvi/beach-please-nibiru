export interface TrackBox {
  /** Persistent tracker ID */
  id: number;
  /** Normalized [0..1] bounding box in 16:9 source coordinates */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Model detection confidence [0..1] */
  conf: number;
  /** Whether this subject is the locked primary artist */
  isPrimary: boolean;
  /** Display label */
  label: string;
  /** Motion velocity (normalized frame-widths per second) */
  vel: number;
  /** Head/face anchor [cx, cy, radius] normalized to source frame */
  head?: [number, number, number];
  /** 17 COCO pose keypoints [nx, ny, conf] */
  kps?: [number, number, number][];
}

export interface CropWindow {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TrackFrame {
  f: number;
  t: number;
  /** Audio RMS / beat energy [0..1] */
  energy: number;
  /** Smoothed 9:16 virtual camera window inside the 16:9 frame */
  crop: CropWindow;
  /** Tracked people in this frame */
  boxes: TrackBox[];
}

export interface VisionTrackData {
  id: string;
  artist: string;
  coArtist?: string;
  title: string;
  sourceUrl: string;
  stage: string;
  model: string;
  tracker: string;
  fps: number;
  durationS: number;
  sourceStartS: number;
  sourceWidth: number;
  sourceHeight: number;
  reelWidth: number;
  reelHeight: number;
  avgConf: number;
  lockStability: number;
  avgInferenceMs: number;
  peakVelocity: number;
  primaryId: number;
  sourceVideo: string;
  reelVideo: string;
  posterImage: string;
  frames: TrackFrame[];
}

export type HudPresetId = "cyber" | "nibiru" | "thermal" | "minimal";

export interface HudLayers {
  cornerSquares: boolean;
  poseSkeleton: boolean;
  targetTag: boolean;
  headReticle: boolean;
  audioPulse: boolean;
  hudChrome: boolean;
  cropRail: boolean;
  scanSweep: boolean;
}

export interface ArtistMomentReel {
  id: string;
  artist: string;
  title: string;
  stage: string;
  durationS: number;
  preset: HudPresetId;
  createdAt: string;
  status: "ready" | "sent" | "published";
  conf: number;
  reelUrl: string;
  posterUrl: string;
  festival: "bp" | "nb";
}
