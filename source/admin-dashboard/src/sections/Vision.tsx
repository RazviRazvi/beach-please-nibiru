import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type PointerEvent } from "react";
import type { ArtistMomentReel, HudLayers, HudPresetId, VisionTrackData } from "../data/vision.ts";
import { useApp } from "../store.ts";
import { useWidth } from "../ui/charts.tsx";
import {
  HUD_PRESETS,
  drawReelFrame,
  drawStageMonitorOverlay,
  findFrameAt,
  hitTestStageBox,
} from "../ui/cvRenderer.ts";
import { Icon } from "../ui/icons.tsx";
import { Kpi, Kpis, Panel, Seg } from "../ui/kit.tsx";

const DEFAULT_LAYERS: HudLayers = {
  cornerSquares: true,
  poseSkeleton: true,
  targetTag: true,
  headReticle: true,
  audioPulse: true,
  hudChrome: true,
  cropRail: true,
  scanSweep: true,
};

const LAYER_META: { key: keyof HudLayers; label: string }[] = [
  { key: "cornerSquares", label: "Corner Squares" },
  { key: "poseSkeleton", label: "Pose Matrix" },
  { key: "headReticle", label: "Head Lock" },
  { key: "targetTag", label: "Target Tag" },
  { key: "audioPulse", label: "Audio Pulse" },
  { key: "cropRail", label: "9:16 Crop Rail" },
  { key: "hudChrome", label: "HUD Chrome" },
  { key: "scanSweep", label: "Scan Sweep" },
];

const PRESET_LIST: HudPresetId[] = ["cyber", "nibiru", "thermal", "minimal"];

interface CvClipEntry {
  slug: string;
  order: string;
  artist: string;
  name: string;
  title: string;
  sub: string;
  stage: string;
  durationS: number;
  lockPct: number;
  tracksUrl: string;
  posterUrl: string;
  reelUrl: string;
  sourceUrl: string;
}

const CV_CLIPS: CvClipEntry[] = [
  {
    slug: "yeat",
    order: "1/4",
    artist: "Yeat",
    name: "Yeat & EsDeeKid",
    title: "4 Raws / Monëy so big · Live in LA",
    sub: "4 Raws / Monëy so big · Live in LA",
    stage: "Main Stage · LA Live",
    durationS: 10.0,
    lockPct: 99,
    tracksUrl: "/cv/yeat-tracks.json",
    posterUrl: "/cv/yeat-poster.jpg",
    reelUrl: "/cv/yeat-reel-hud.mp4",
    sourceUrl: "/cv/yeat-source-10s.mp4",
  },
  {
    slug: "lilbaby",
    order: "2/4",
    artist: "Lil Baby",
    name: "Lil Baby",
    title: "Drip Too Hard · LIVE @ Beach, Please! 2025",
    sub: "Drip Too Hard · LIVE @ Beach, Please! 2025",
    stage: "Main Stage · Beach, Please! 2025",
    durationS: 10.0,
    lockPct: 100,
    tracksUrl: "/cv/lilbaby-tracks.json",
    posterUrl: "/cv/lilbaby-poster.jpg",
    reelUrl: "/cv/lilbaby-reel-hud.mp4",
    sourceUrl: "/cv/lilbaby-source-10s.mp4",
  },
  {
    slug: "kencarson",
    order: "3/4",
    artist: "Ken Carson",
    name: "Ken Carson",
    title: "ss · LIVE @ Beach, Please! 2025",
    sub: "ss · LIVE @ Beach, Please! 2025",
    stage: "Main Stage · Beach, Please! 2025",
    durationS: 10.0,
    lockPct: 99,
    tracksUrl: "/cv/kencarson-tracks.json",
    posterUrl: "/cv/kencarson-poster.jpg",
    reelUrl: "/cv/kencarson-reel-hud.mp4",
    sourceUrl: "/cv/kencarson-source-10s.mp4",
  },
  {
    slug: "5gang",
    order: "4/4",
    artist: "5GANG",
    name: "5GANG",
    title: "SOS · LIVE @ Beach, Please! 2024",
    sub: "SOS · LIVE @ Beach, Please! 2024",
    stage: "Main Stage · Beach, Please! 2024",
    durationS: 10.0,
    lockPct: 100,
    tracksUrl: "/cv/5gang-tracks.json",
    posterUrl: "/cv/5gang-poster.jpg",
    reelUrl: "/cv/5gang-reel-hud.mp4",
    sourceUrl: "/cv/5gang-source-10s.mp4",
  },
];

interface TrackSubjectSummary {
  id: number;
  label: string;
  isPrimary: boolean;
  frames: number;
  avgConf: number;
}

interface QueuedCvJob {
  id: string;
  url: string;
  stage: string;
  createdAt: string;
}

function fmtClock(s: number): string {
  const safe = Math.max(0, s);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.floor((safe % 1) * 100);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function momentStatusTag(status: ArtistMomentReel["status"]) {
  if (status === "published") return { cls: "good", icon: "check" as const, text: "Published" };
  if (status === "sent") return { cls: "info", icon: "send" as const, text: "Sent to Artist" };
  return { cls: "warning", icon: "clock" as const, text: "Ready" };
}

export function Vision() {
  const { id, saved, update, log, toast } = useApp();

  // Active tracked clip & Track JSON fetch state
  const [activeClipSlug, setActiveClipSlug] = useState<string>(CV_CLIPS[0].slug);
  const activeClip = useMemo(
    () => CV_CLIPS.find((c) => c.slug === activeClipSlug) ?? CV_CLIPS[0],
    [activeClipSlug],
  );
  const [trackData, setTrackData] = useState<VisionTrackData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  // HUD & Studio controls
  const [presetId, setPresetId] = useState<HudPresetId>(() => (id === "nb" ? "nibiru" : "cyber"));
  const userPickedPreset = useRef(false);
  const [layers, setLayers] = useState<HudLayers>(DEFAULT_LAYERS);
  const [selectedTrackId, setSelectedTrackId] = useState<number | null>(null);
  const [reelMode, setReelMode] = useState<"live" | "master">("live");
  const [reelClean, setReelClean] = useState<boolean>(true);
  const [igMode, setIgMode] = useState<"app" | "api">("app");

  // Video transport state (start paused on load/refresh so user controls playback)
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [playTime, setPlayTime] = useState(0);
  const [hoverStageBox, setHoverStageBox] = useState(false);

  // Custom clip / YouTube ingest state
  const [customVideoUrl, setCustomVideoUrl] = useState<string | null>(null);
  const [customVideoName, setCustomVideoName] = useState<string | null>(null);
  const [customDuration, setCustomDuration] = useState<number>(10);
  const [ytInput, setYtInput] = useState("");
  const [queuedJobs, setQueuedJobs] = useState<QueuedCvJob[]>([]);

  // Master reel status toggles (per clip) & custom recording state
  const [masterStatuses, setMasterStatuses] = useState<Record<string, ArtistMomentReel["status"]>>({
    yeat: "ready",
    lilbaby: "ready",
    kencarson: "ready",
    "5gang": "ready",
  });
  const [recording, setRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);

  // Telemetry chart hover & width
  const [chartRef, chartW] = useWidth<HTMLDivElement>();
  const [hoverTime, setHoverTime] = useState<number | null>(null);

  // Media element & canvas refs
  const sourceVideoRef = useRef<HTMLVideoElement>(null);
  const masterVideoRef = useRef<HTMLVideoElement>(null);
  const stageCanvasRef = useRef<HTMLCanvasElement>(null);
  const reelCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordStopTimerRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef(0);

  // Adapt preset automatically when switching festival unless user explicitly picked one
  useEffect(() => {
    if (!userPickedPreset.current) {
      setPresetId(id === "nb" ? "nibiru" : "cyber");
    }
  }, [id]);

  // Fetch tracking telemetry JSON for active clip
  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setLoadError(null);
    setSelectedTrackId(null);
    setPlayTime(0);
    fetch(activeClip.tracksUrl, { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as VisionTrackData;
      })
      .then((data) => {
        setTrackData(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Failed to load tracking telemetry");
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [activeClip.tracksUrl, retryTick]);

  // Cleanup custom object URL & MediaRecorder on unmount
  useEffect(() => {
    return () => {
      if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
      if (recordStopTimerRef.current) window.clearTimeout(recordStopTimerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, [customVideoUrl]);

  const activeDuration = customVideoUrl ? customDuration : (trackData?.durationS ?? activeClip.durationS);
  const activeSourceSrc = customVideoUrl ?? trackData?.sourceVideo ?? activeClip.sourceUrl;
  const usingCustomVideo = !!customVideoUrl;

  // Latest render config ref for 60fps loop without tearing down rAF
  const renderCfgRef = useRef({
    trackData,
    activeClip,
    presetId,
    layers,
    selectedTrackId,
    reelMode,
    reelClean,
    festival: id,
    usingCustomVideo,
    durationS: activeDuration,
    speed,
  });
  renderCfgRef.current = {
    trackData,
    activeClip,
    presetId,
    layers,
    selectedTrackId,
    reelMode,
    reelClean,
    festival: id,
    usingCustomVideo,
    durationS: activeDuration,
    speed,
  };

  // High-craft 60fps Canvas Render Loop (Stage Monitor + 9:16 Reel Canvas + Master Video sync)
  useEffect(() => {
    let rafId = 0;

    const tick = (now: number) => {
      const cfg = renderCfgRef.current;
      const vid = sourceVideoRef.current;
      const t = vid ? vid.currentTime : 0;

      if (now - lastUiSyncRef.current > 32) {
        lastUiSyncRef.current = now;
        setPlayTime(t);
      }

      const lookup =
        !cfg.usingCustomVideo && cfg.trackData
          ? findFrameAt(cfg.trackData.frames, t)
          : null;

      const stageCanvas = stageCanvasRef.current;
      if (stageCanvas) {
        const sctx = stageCanvas.getContext("2d");
        if (sctx) {
          drawStageMonitorOverlay(
            sctx,
            stageCanvas.width,
            stageCanvas.height,
            lookup?.frame ?? null,
            lookup?.nextFrame ?? null,
            lookup?.alpha ?? 0,
            {
              presetId: cfg.presetId,
              layers: cfg.layers,
              selectedTrackId: cfg.selectedTrackId,
              primaryId: cfg.trackData?.primaryId ?? 1,
              durationS: cfg.durationS,
              artistName: cfg.trackData?.artist ?? cfg.activeClip.artist,
              modelName: cfg.trackData?.model ?? "YOLO11-Pose",
              trackerName: cfg.trackData?.tracker ?? "Kalman",
              currentTime: t,
            },
          );
        }
      }

      const reelCanvas = reelCanvasRef.current;
      if (reelCanvas && cfg.reelMode === "live") {
        const rctx = reelCanvas.getContext("2d");
        if (rctx) {
          drawReelFrame(
            rctx,
            reelCanvas.width,
            reelCanvas.height,
            vid,
            lookup?.frame ?? null,
            lookup?.nextFrame ?? null,
            lookup?.alpha ?? 0,
            {
              presetId: cfg.presetId,
              layers: cfg.layers,
              selectedTrackId: cfg.selectedTrackId,
              primaryId: cfg.trackData?.primaryId ?? 1,
              durationS: cfg.durationS,
              artistName: cfg.trackData?.artist ?? cfg.activeClip.artist,
              title: customVideoName ?? cfg.trackData?.title ?? cfg.activeClip.title,
              stage: cfg.usingCustomVideo ? "Custom Upload" : (cfg.trackData?.stage ?? cfg.activeClip.stage),
              festival: cfg.festival,
              modelName: cfg.trackData?.model ?? "YOLO11s-Pose",
              cleanEndProduct: cfg.reelClean,
            },
          );
        }
      }

      const masterVid = masterVideoRef.current;
      if (masterVid && cfg.reelMode === "master" && vid) {
        if (Math.abs(masterVid.currentTime - t) > 0.16) {
          masterVid.currentTime = t;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [customVideoName]);

  // Synchronize playback controls onto both video elements
  useEffect(() => {
    const src = sourceVideoRef.current;
    const master = masterVideoRef.current;
    if (src) {
      src.playbackRate = speed;
      src.muted = muted;
      if (playing) void src.play().catch(() => setPlaying(false));
      else src.pause();
    }
    if (master && reelMode === "master") {
      master.playbackRate = speed;
      if (src) master.currentTime = src.currentTime;
      if (playing) void master.play().catch(() => {});
      else master.pause();
    } else if (master) {
      master.pause();
    }
  }, [playing, muted, speed, reelMode, activeSourceSrc]);

  const seekTo = useCallback((nextTime: number) => {
    const clamped = Math.max(0, Math.min(activeDuration, nextTime));
    if (sourceVideoRef.current) sourceVideoRef.current.currentTime = clamped;
    if (masterVideoRef.current) masterVideoRef.current.currentTime = clamped;
    setPlayTime(clamped);
  }, [activeDuration]);

  const togglePlay = useCallback(() => {
    setPlaying((p) => !p);
  }, []);

  const restartPlayback = useCallback(() => {
    seekTo(0);
    setPlaying(true);
  }, [seekTo]);

  // Unique detected people across the clip
  const subjects = useMemo<TrackSubjectSummary[]>(() => {
    if (!trackData) return [];
    const map = new Map<number, { label: string; isPrimary: boolean; frames: number; confSum: number }>();
    for (const f of trackData.frames) {
      for (const b of f.boxes) {
        const prev = map.get(b.id);
        if (prev) {
          prev.frames += 1;
          prev.confSum += b.conf;
          if (b.isPrimary) prev.isPrimary = true;
        } else {
          map.set(b.id, { label: b.label, isPrimary: b.isPrimary || b.id === trackData.primaryId, frames: 1, confSum: b.conf });
        }
      }
    }
    return [...map.entries()]
      .map(([tid, v]) => ({
        id: tid,
        label: v.label,
        isPrimary: v.isPrimary,
        frames: v.frames,
        avgConf: v.confSum / Math.max(1, v.frames),
      }))
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || b.frames - a.frames);
  }, [trackData]);

  // Downsampled timeline scrubber bars (84 bars)
  const scrubberBars = useMemo(() => {
    const count = 84;
    if (!trackData || !trackData.frames.length || usingCustomVideo) {
      return Array.from({ length: count }, (_, i) => ({
        t: (i / count) * activeDuration,
        energy: 0.25 + 0.35 * Math.abs(Math.sin(i * 0.4)),
        conf: 0.9,
      }));
    }
    const frames = trackData.frames;
    return Array.from({ length: count }, (_, i) => {
      const idx = Math.min(frames.length - 1, Math.floor((i / count) * frames.length));
      const f = frames[idx];
      const box = f.boxes.find((b) => b.id === (selectedTrackId ?? trackData.primaryId)) ?? f.boxes[0];
      return {
        t: f.t,
        energy: f.energy,
        conf: box?.conf ?? trackData.avgConf,
      };
    });
  }, [trackData, selectedTrackId, usingCustomVideo, activeDuration]);

  // Click on 16:9 Stage Monitor to re-lock camera onto any detected person
  const handleStageClick = (e: PointerEvent<HTMLCanvasElement>) => {
    if (usingCustomVideo || !trackData) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const lookup = findFrameAt(trackData.frames, sourceVideoRef.current?.currentTime ?? playTime);
    const hit = hitTestStageBox(nx, ny, lookup?.frame ?? null);
    if (hit) {
      setSelectedTrackId(hit.id);
      toast(`Camera locked on ${hit.label} (ID_${String(hit.id).padStart(2, "0")})`);
    }
  };

  const handleStageMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (usingCustomVideo || !trackData) {
      if (hoverStageBox) setHoverStageBox(false);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const lookup = findFrameAt(trackData.frames, sourceVideoRef.current?.currentTime ?? playTime);
    const hit = hitTestStageBox(nx, ny, lookup?.frame ?? null);
    setHoverStageBox(!!hit);
  };

  // Download pre-rendered clean 9:16 MP4 reel
  const triggerCleanReelDownload = () => {
    const href = trackData?.reelVideo ?? activeClip.reelUrl;
    const artist = trackData?.artist ?? activeClip.artist;
    const filename = `${artist.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-9x16-clean-reel.mp4`;
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return filename;
  };

  const downloadMasterReel = () => {
    triggerCleanReelDownload();
    log("Downloaded CV reel", `Clean 9:16 MP4 (${trackData?.artist ?? activeClip.artist} · ${trackData?.title ?? activeClip.title})`);
    toast("Downloading Clean 9:16 Reel (.MP4)");
  };

  // Instagram Direct-App Redirect (Full Reach mode — avoids Graph API reach throttling)
  const openInstagramAppRedirect = () => {
    const filename = triggerCleanReelDownload();
    const artist = trackData?.artist ?? activeClip.artist;
    const title = customVideoName ?? trackData?.title ?? activeClip.title;

    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = "instagram://camera";
      window.setTimeout(() => {
        window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
      }, 900);
    } else {
      window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    }

    log("Opened Instagram app redirect (Full Reach mode)", `${artist} — ${title} (${filename})`);
    toast("Clean 9:16 reel downloaded · Opened Instagram app redirect (Full Reach)");
  };

  // Stop custom MediaRecorder cleanly
  const stopRecording = useCallback(() => {
    if (recordStopTimerRef.current) {
      window.clearTimeout(recordStopTimerRef.current);
      recordStopTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }, []);

  // Record live interactive 9:16 canvas (clean end-product or with CV HUD)
  const toggleRecordPreset = () => {
    if (recording) {
      stopRecording();
      return;
    }
    const canvas = reelCanvasRef.current;
    if (!canvas || typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      toast("Canvas recording is not supported in this browser.");
      return;
    }

    setReelMode("live");
    seekTo(0);
    setPlaying(true);

    // Paint initial frame immediately so MediaRecorder starts on a crisp frame
    const rctx = canvas.getContext("2d");
    if (rctx) {
      const lookup = !usingCustomVideo && trackData ? findFrameAt(trackData.frames, 0) : null;
      drawReelFrame(
        rctx,
        canvas.width,
        canvas.height,
        sourceVideoRef.current,
        lookup?.frame ?? null,
        lookup?.nextFrame ?? null,
        lookup?.alpha ?? 0,
        {
          presetId,
          layers,
          selectedTrackId,
          primaryId: trackData?.primaryId ?? 1,
          durationS: activeDuration,
          artistName: trackData?.artist ?? activeClip.artist,
          title: customVideoName ?? trackData?.title ?? activeClip.title,
          stage: usingCustomVideo ? "Custom Upload" : (trackData?.stage ?? activeClip.stage),
          festival: id,
          modelName: trackData?.model ?? "YOLO11s-Pose",
          cleanEndProduct: reelClean,
        },
      );
    }

    const mimeCandidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
    const stream = canvas.captureStream(30);
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 }) : new MediaRecorder(stream);
    const chunks: BlobPart[] = [];
    const activePresetName = reelClean ? "Clean End-Product" : HUD_PRESETS[presetId].name;
    const captureSlug = (trackData?.artist ?? activeClip.artist).toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const wasClean = reelClean;

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      setRecording(false);
      setRecordElapsed(0);
      if (!chunks.length) return;
      const blob = new Blob(chunks, { type: mimeType ?? "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const filename = wasClean ? `${captureSlug}-clean-9x16.webm` : `${captureSlug}-${presetId}-hud.webm`;
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      log("Recorded custom CV reel", `${activePresetName} (${filename})`);
      toast(`Saved ${filename}`);
    };

    recorderRef.current = recorder;
    recorder.start(250);
    setRecording(true);
    setRecordElapsed(0);
    toast(`Recording ${activePresetName} 9:16 reel…`);

    const stopMs = Math.min(12_000, Math.max(2000, Math.round(activeDuration * 1000)));
    recordStopTimerRef.current = window.setTimeout(() => {
      stopRecording();
    }, stopMs);
  };

  useEffect(() => {
    if (!recording) return;
    const t0 = Date.now();
    const iv = window.setInterval(() => {
      setRecordElapsed((Date.now() - t0) / 1000);
    }, 100);
    return () => window.clearInterval(iv);
  }, [recording]);

  // Publish preset configuration to Artist Moments queue
  const publishMoment = () => {
    const artist = trackData?.artist ?? activeClip.artist;
    const modeTag = reelClean ? "Clean 9:16" : HUD_PRESETS[presetId].name;
    const title = `${customVideoName ?? trackData?.title ?? activeClip.title} (${modeTag})`;
    const moment: ArtistMomentReel = {
      id: `mom-${Date.now()}`,
      artist,
      title,
      stage: usingCustomVideo ? "Custom Clip" : (trackData?.stage ?? activeClip.stage),
      durationS: Number(activeDuration.toFixed(1)),
      preset: presetId,
      createdAt: new Date().toISOString(),
      status: "published",
      conf: trackData?.avgConf ?? activeClip.lockPct / 100,
      reelUrl: trackData?.reelVideo ?? activeClip.reelUrl,
      posterUrl: trackData?.posterImage ?? activeClip.posterUrl,
      festival: id,
    };
    update((s) => ({ ...s, moments: [moment, ...s.moments] }));
    log("Published Artist Moment", `${artist} — ${title}`);
    toast(`Saved "${title}" to Artist Moments`);
  };

  // Auto-Post via Meta Instagram Graph API
  const publishViaInstagramApi = () => {
    const artist = trackData?.artist ?? activeClip.artist;
    const title = `${customVideoName ?? trackData?.title ?? activeClip.title} (Instagram API)`;
    const moment: ArtistMomentReel = {
      id: `mom-ig-${Date.now()}`,
      artist,
      title,
      stage: usingCustomVideo ? "Custom Clip" : (trackData?.stage ?? activeClip.stage),
      durationS: Number(activeDuration.toFixed(1)),
      preset: presetId,
      createdAt: new Date().toISOString(),
      status: "published",
      conf: trackData?.avgConf ?? activeClip.lockPct / 100,
      reelUrl: trackData?.reelVideo ?? activeClip.reelUrl,
      posterUrl: trackData?.posterImage ?? activeClip.posterUrl,
      festival: id,
    };
    update((s) => ({ ...s, moments: [moment, ...s.moments] }));
    log("Auto-published via Instagram API", `${artist} — ${title}`);
    toast(`Auto-published "${artist}" via Instagram API & saved to Artist Moments`);
  };

  // Toggle status on saved moment
  const cycleMomentStatus = (moment: ArtistMomentReel) => {
    const next: ArtistMomentReel["status"] =
      moment.status === "ready" ? "sent" : moment.status === "sent" ? "published" : "ready";
    update((s) => ({
      ...s,
      moments: s.moments.map((m) => (m.id === moment.id ? { ...m, status: next } : m)),
    }));
    log("Updated Artist Moment status", `${moment.artist}: ${moment.status} → ${next}`);
    toast(`${moment.artist} reel marked as ${momentStatusTag(next).text}`);
  };

  // Queue YouTube URL CV analysis
  const handleQueueYoutube = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = ytInput.trim();
    if (!trimmed) {
      toast("Paste a YouTube or broadcast stream URL first.");
      return;
    }
    const job: QueuedCvJob = {
      id: `job-${Date.now()}`,
      url: trimmed,
      stage: "Queued · yt-dlp → YOLO11s-Pose → Kalman 9:16",
      createdAt: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    };
    setQueuedJobs((prev) => [job, ...prev].slice(0, 4));
    setYtInput("");
    log("Queued CV analysis job", trimmed);
    toast("Clip queued for YOLO11s-Pose + 9:16 reframe");
  };

  // Load local .mp4 file into Stage Monitor + Live 9:16 Canvas
  const handleLocalFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
    const objUrl = URL.createObjectURL(file);
    setCustomVideoUrl(objUrl);
    setCustomVideoName(file.name.replace(/\.[^.]+$/, ""));
    setReelMode("live");
    setSelectedTrackId(null);
    setPlaying(true);
    log("Loaded custom video into Vision AI", file.name);
    toast(`Loaded "${file.name}" into Stage Monitor`);
  };

  const resetCustomVideo = () => {
    if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
    setCustomVideoUrl(null);
    setCustomVideoName(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    toast(`Restored ${activeClip.name} tracked master feed`);
  };

  // Telemetry chart geometry
  const chartH = 196;
  const chartPad = { l: 38, r: 14, t: 14, b: 24 };
  const plotW = Math.max(40, chartW - chartPad.l - chartPad.r);
  const plotH = chartH - chartPad.t - chartPad.b;

  const telemetrySeries = useMemo(() => {
    if (!trackData || !trackData.frames.length) return [];
    const frames = trackData.frames;
    const step = Math.max(1, Math.floor(frames.length / 90));
    const sampled: { t: number; conf: number; energy: number; vel: number }[] = [];
    for (let i = 0; i < frames.length; i += step) {
      const f = frames[i];
      const box = f.boxes.find((b) => b.id === (selectedTrackId ?? trackData.primaryId)) ?? f.boxes[0];
      sampled.push({
        t: f.t,
        conf: box ? box.conf : trackData.avgConf,
        energy: f.energy,
        vel: box ? box.vel : 0,
      });
    }
    return sampled;
  }, [trackData, selectedTrackId]);

  const activePreset = HUD_PRESETS[presetId];
  const inspectedTelemetry = useMemo(() => {
    const targetT = hoverTime ?? playTime;
    if (!trackData) return null;
    const hit = findFrameAt(trackData.frames, targetT);
    if (!hit) return null;
    const box =
      hit.frame.boxes.find((b) => b.id === (selectedTrackId ?? trackData.primaryId)) ?? hit.frame.boxes[0];
    return {
      t: hit.frame.t,
      conf: box?.conf ?? trackData.avgConf,
      energy: hit.frame.energy,
      vel: box?.vel ?? 0,
    };
  }, [trackData, hoverTime, playTime, selectedTrackId]);

  const handleTelemetryPointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - chartPad.l;
    const norm = Math.max(0, Math.min(1, px / Math.max(1, plotW)));
    const t = norm * activeDuration;
    setHoverTime(t);
    if (e.buttons === 1 || e.type === "pointerdown") {
      seekTo(t);
    }
  };

  const baselineMasterMoments: ArtistMomentReel[] = CV_CLIPS.map((clip) => ({
    id: `master-${clip.slug}-10s`,
    artist: clip.artist,
    title: clip.title,
    stage: clip.stage,
    durationS: clip.durationS,
    preset: "cyber",
    createdAt: "2026-07-12T23:45:00.000Z",
    status: masterStatuses[clip.slug] ?? "ready",
    conf: clip.lockPct / 100,
    reelUrl: clip.reelUrl,
    posterUrl: clip.posterUrl,
    festival: id,
  }));

  const switchClip = (slug: string) => {
    if (customVideoUrl) {
      URL.revokeObjectURL(customVideoUrl);
      setCustomVideoUrl(null);
      setCustomVideoName(null);
    }
    setActiveClipSlug(slug);
    setPlaying(false);
    setPlayTime(0);
    if (sourceVideoRef.current) {
      sourceVideoRef.current.pause();
      sourceVideoRef.current.currentTime = 0;
    }
    if (masterVideoRef.current) {
      masterVideoRef.current.pause();
      masterVideoRef.current.currentTime = 0;
    }
    const chosen = CV_CLIPS.find((c) => c.slug === slug);
    if (chosen) toast(`Loaded ${chosen.name} (${chosen.sub}) · Press Play to start`);
  };

  return (
    <div className="cv-root">
      {/* KPI Command Strip */}
      <Kpis>
        <Kpi
          label="Artist Lock Stability"
          value={trackData ? `${(trackData.lockStability * 100).toFixed(1)}%` : "99.3%"}
          note={trackData ? `${trackData.frames.length} frames · 0 ID swaps` : "Kalman identity lock"}
        />
        <Kpi
          label="Mean YOLO Confidence"
          value={trackData ? `${(trackData.avgConf * 100).toFixed(1)}%` : "94.2%"}
          note={trackData ? `Peak vel ${(trackData.peakVelocity * 4.2).toFixed(2)} m/s` : "17-keypoint pose lock"}
        />
        <Kpi
          label="Inference Pipeline"
          value="YOLO11s-Pose"
          note={trackData ? `${trackData.avgInferenceMs.toFixed(1)} ms / frame` : "Real-time pose + tracker"}
        />
        <Kpi
          label="Auto-Reframe"
          value="16:9 → 9:16"
          note={selectedTrackId && trackData && selectedTrackId !== trackData.primaryId ? `Manual lock ID_${String(selectedTrackId).padStart(2, "0")}` : "Dynamic virtual camera"}
        />
        <Kpi
          label="Output Spec"
          value={trackData ? `${trackData.reelWidth}×${trackData.reelHeight} · ${trackData.fps}fps` : "1080×1920 · 30fps"}
          note={`${activeDuration.toFixed(1)}s vertical reel`}
        />
      </Kpis>

      {loading && (
        <div className="cv-banner" role="status">
          <Icon name="vision" />
          <div>
            <b>Loading Vision AI tracking telemetry…</b>
            <span>Fetching <code>{activeClip.tracksUrl}</code> and initializing dual 60fps HUD canvases.</span>
          </div>
        </div>
      )}

      {loadError && !customVideoUrl && (
        <div className="cv-banner is-error" role="alert">
          <Icon name="alert" />
          <div>
            <b>Tracking assets not found yet ({loadError})</b>
            <span>Expected <code>{activeClip.tracksUrl}</code>, <code>{activeClip.sourceUrl}</code>, and <code>{activeClip.reelUrl}</code> in <code>public/cv/</code>, or preview a local clip below.</span>
          </div>
          <button className="btn sm primary" onClick={() => setRetryTick((n) => n + 1)}>Retry fetch</button>
        </div>
      )}

      {/* Main Dual-Viewport Studio: 16:9 Stage Monitor (left) aligned flush with 9:16 Phone Preview (right) */}
      <div className="cv-studio">
        {/* Left: 16:9 Stage Monitor + Transport */}
        <section className="panel cv-monitor-panel" aria-label="16:9 Stage Monitor">
          <header className="cv-panel-head">
            <div>
              <h2>16:9 Stage Monitor</h2>
              <p>
                {usingCustomVideo
                  ? `Local preview: ${customVideoName}`
                  : `${trackData?.artist ?? activeClip.artist} · ${trackData?.title ?? activeClip.title} — click any person on stage to re-lock camera`}
              </p>
            </div>
            <div className="cv-head-chips">
              {usingCustomVideo ? (
                <button className="btn sm" onClick={resetCustomVideo}>Reset to Stage Master</button>
              ) : selectedTrackId !== null && selectedTrackId !== trackData?.primaryId ? (
                <button className="btn sm" onClick={() => { setSelectedTrackId(null); toast("Returned to Auto-Lead Artist lock"); }}>
                  <Icon name="target" />Auto-Lead Lock
                </button>
              ) : null}
              <span className="cv-live-pill" style={{ ["--hud-primary" as string]: activePreset.primary }}>
                <i aria-hidden="true" />
                {activePreset.name}
              </span>
            </div>
          </header>

          <div className="cv-stage-wrap">
            <video
              ref={sourceVideoRef}
              src={activeSourceSrc}
              poster={!usingCustomVideo ? (trackData?.posterImage ?? activeClip.posterUrl) : undefined}
              loop
              muted={muted}
              playsInline
              preload="auto"
              crossOrigin="anonymous"
              onLoadedData={(e) => {
                if (playing) void e.currentTarget.play().catch(() => setPlaying(false));
                else e.currentTarget.pause();
              }}
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setCustomDuration(dur);
              }}
            />
            <canvas
              ref={stageCanvasRef}
              width={960}
              height={540}
              className={`cv-stage-canvas ${hoverStageBox ? "is-targetable" : ""}`}
              onClick={handleStageClick}
              onPointerMove={handleStageMove}
              onPointerLeave={() => setHoverStageBox(false)}
            />
            {!playing && (
              <button
                type="button"
                className="cv-play-overlay"
                onClick={(e) => { e.stopPropagation(); setPlaying(true); }}
                aria-label="Play Vision AI stage and phone preview"
              >
                <Icon name="play" />
                <span>Play Preview</span>
              </button>
            )}
          </div>

          {/* Shared Precision Transport Bar */}
          <div className="cv-transport" role="group" aria-label="Playback transport">
            <div className="cv-transport-btns">
              <button
                className="btn primary sm"
                onClick={togglePlay}
                aria-label={playing ? "Pause video" : "Play video"}
              >
                <Icon name={playing ? "pause" : "play"} />
                <span>{playing ? "Pause" : "Play"}</span>
              </button>
              <button className="btn sm" onClick={restartPlayback} title="Restart from 00:00">
                Restart
              </button>
              <button
                className={`btn sm ${!muted ? "cv-sound-on" : ""}`}
                onClick={() => setMuted((m) => !m)}
                aria-pressed={!muted}
              >
                <Icon name={muted ? "mute" : "volume"} />
                <span>{muted ? "Muted" : "Sound ON"}</span>
              </button>
              <button
                className="btn sm"
                onClick={() => setSpeed((s) => (s === 1 ? 0.5 : 1))}
                aria-pressed={speed === 0.5}
                title="Toggle 0.5x slow-motion CV inspection"
              >
                {speed === 0.5 ? "0.5× Slow-Mo" : "1.0× Live"}
              </button>
            </div>

            {/* Scrubber with real per-frame audio energy & confidence bars */}
            <div className="cv-scrubber">
              <div className="cv-scrubber-bars" aria-hidden="true">
                {scrubberBars.map((b, i) => {
                  const passed = b.t <= playTime;
                  return (
                    <i
                      key={i}
                      style={{
                        height: `${Math.round(18 + b.energy * 82)}%`,
                        opacity: passed ? 0.95 : 0.32 + b.conf * 0.2,
                        background: passed ? activePreset.primary : "var(--dim)",
                      }}
                    />
                  );
                })}
              </div>
              <div
                className="cv-scrubber-head"
                style={{ left: `${Math.min(100, Math.max(0, (playTime / Math.max(0.1, activeDuration)) * 100))}%`, background: activePreset.primary }}
              />
              <input
                type="range"
                min={0}
                max={activeDuration}
                step={0.02}
                value={Math.min(activeDuration, playTime)}
                aria-label="Seek timeline"
                onChange={(e) => seekTo(Number(e.target.value))}
              />
            </div>

            <code className="cv-timecode">{fmtClock(playTime)} / {fmtClock(activeDuration)}</code>
          </div>
        </section>

        {/* Right: 9:16 Reel Studio Bezel — aligned flush with 16:9 Stage Monitor */}
        <section className="panel cv-reel-panel" aria-label="9:16 Reel Studio">
          <header className="cv-reel-head">
            <div>
              <h2>9:16 Reel Studio</h2>
              <p>
                {reelClean
                  ? "Clean 9:16 end-product reel"
                  : "Diagnostic CV HUD overlay"}
              </p>
            </div>
            <div className="cv-reel-toggles">
              <Seg
                label="Reel overlay mode"
                value={reelClean ? "clean" : "hud"}
                onChange={(v) => {
                  const nextClean = v === "clean";
                  setReelClean(nextClean);
                  if (!nextClean && reelMode === "master") setReelMode("live");
                }}
                options={[
                  { id: "clean", name: "Clean Reel" },
                  { id: "hud", name: "With CV HUD" },
                ]}
              />
            </div>
          </header>

          <div
            className="cv-phone-bezel"
            style={{ ["--hud-glow" as string]: activePreset.glow, ["--hud-primary" as string]: activePreset.primary }}
          >
            <div className="cv-phone-notch" aria-hidden="true" />
            <div className="cv-phone-screen">
              <canvas
                ref={reelCanvasRef}
                width={540}
                height={960}
                className="cv-reel-canvas"
                style={{ display: reelMode === "live" ? "block" : "none" }}
              />
              {trackData && !usingCustomVideo && (
                <video
                  ref={masterVideoRef}
                  src={trackData.reelVideo}
                  poster={trackData.posterImage}
                  loop
                  muted
                  playsInline
                  preload="auto"
                  crossOrigin="anonymous"
                  className="cv-reel-video"
                  style={{ display: reelMode === "master" ? "block" : "none" }}
                />
              )}
            </div>
          </div>

          <div className="cv-reel-foot">
            <Seg
              label="Reel preview mode"
              value={reelMode}
              onChange={(m) => setReelMode(m)}
              options={[
                { id: "live", name: "Live Reframe" },
                { id: "master", name: "Clean Export (.MP4)", disabled: !trackData || usingCustomVideo },
              ]}
            />
            <div className="cv-reel-meta">
              <span>
                {reelMode === "master"
                  ? "Clean Export (.MP4) · 1080×1920"
                  : reelClean
                    ? "Clean End-Product · 60fps"
                    : `With CV HUD · ${activePreset.name}`}
              </span>
              <span>{id === "nb" ? "NIBIRU Feed" : "Beach, Please! Feed"}</span>
            </div>
          </div>
        </section>
      </div>

      {/* Artist Stage Previews Dock — Down Below Stage Monitor & Phone Preview */}
      <section className="panel cv-clips-below" aria-label="Switch 10 second artist preview">
        <header className="cv-clips-below-head">
          <div>
            <h2>Artist Stage Previews</h2>
            <p>Select any tracked 10s performance — loads both the 16:9 skeleton monitor and clean 9:16 phone preview above</p>
          </div>
          <span className="cv-clips-count">4 Tracked Clips · YOLO11s-Pose</span>
        </header>
        <div className="cv-reel-clips" role="group" aria-label="Switch 10 second reel video">
          {CV_CLIPS.map((clip) => {
            const active = !usingCustomVideo && activeClipSlug === clip.slug;
            return (
              <button
                key={clip.slug}
                className={`cv-reel-clip-card ${active ? "is-active" : ""}`}
                aria-pressed={active}
                onClick={() => switchClip(clip.slug)}
              >
                <img src={clip.posterUrl} alt={`${clip.name} 9:16 preview`} className="cv-reel-clip-thumb" />
                <span className="cv-reel-clip-info">
                  <span className="cv-reel-clip-top">
                    <b>{clip.name}</b>
                    <em className="cv-reel-order">{clip.order}</em>
                  </span>
                  <span className="cv-reel-clip-sub">{clip.sub}</span>
                  <small>10.0s · {clip.lockPct}% lock</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Controls Deck & Instagram Posting */}
      <section className="panel cv-controls-panel" aria-label="HUD Controls Deck">
        <div className="cv-controls-grid">
          {/* Presets */}
          <div className="cv-ctrl-block">
            <div className="cv-ctrl-title"><Icon name="sparkles" /><span>HUD Visual Preset</span></div>
            <div className="cv-preset-grid">
              {PRESET_LIST.map((pid) => {
                const p = HUD_PRESETS[pid];
                const active = presetId === pid;
                return (
                  <button
                    key={pid}
                    className={`cv-preset-btn ${active ? "is-active" : ""}`}
                    aria-pressed={active}
                    style={{ ["--preset-accent" as string]: p.primary }}
                    onClick={() => {
                      userPickedPreset.current = true;
                      setPresetId(pid);
                    }}
                  >
                    <span className="cv-swatches" aria-hidden="true">
                      <i style={{ background: p.primary }} />
                      <i style={{ background: p.secondary }} />
                    </span>
                    <span className="cv-preset-text">
                      <b>{p.name}</b>
                      <small>{p.subtitle}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Layer Toggles */}
          <div className="cv-ctrl-block">
            <div className="cv-ctrl-title"><Icon name="layers" /><span>CV Overlay Layers</span></div>
            <div className="cv-layer-pills">
              {LAYER_META.map(({ key, label }) => (
                <button
                  key={key}
                  className="cv-layer-btn"
                  aria-pressed={layers[key]}
                  onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                >
                  <span className="cv-dot" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Subject Lock Selector */}
          <div className="cv-ctrl-block cv-ctrl-wide">
            <div className="cv-ctrl-title">
              <Icon name="target" />
              <span>Subject Lock Target</span>
              <em>Click any person on stage to re-lock camera</em>
            </div>
            <div className="cv-subject-row">
              <button
                className="btn sm"
                aria-pressed={selectedTrackId === null}
                onClick={() => setSelectedTrackId(null)}
              >
                Auto-Lead Artist ({trackData ? `ID_${String(trackData.primaryId).padStart(2, "0")}` : "ID_01"})
              </button>
              {subjects.map((subj) => {
                const active = selectedTrackId === subj.id;
                return (
                  <button
                    key={subj.id}
                    className="btn sm"
                    aria-pressed={active}
                    onClick={() => setSelectedTrackId(subj.id)}
                  >
                    ID_{String(subj.id).padStart(2, "0")} · {subj.label}
                    <span className="cv-sub-conf">{Math.round(subj.avgConf * 100)}%</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Export & Publish Actions */}
        <div className="cv-actions-bar">
          <button className="btn primary" onClick={downloadMasterReel}>
            <Icon name="download" />
            <span>Download Clean 9:16 (.MP4)</span>
          </button>
          <button
            className={`btn ${recording ? "cv-rec-active" : ""}`}
            onClick={toggleRecordPreset}
            aria-pressed={recording}
          >
            <Icon name="video" />
            <span>
              {recording
                ? `Recording ${recordElapsed.toFixed(1)}s · Stop & Save`
                : "Record Live 9:16"}
            </span>
          </button>
          <button className="btn" onClick={publishMoment}>
            <Icon name="send" />
            <span>Publish to Artist Moments</span>
          </button>
        </div>

        {/* Instagram Posting Mode Chooser (Direct App Full Reach vs Meta Graph API) */}
        <div className="cv-ig-chooser" role="region" aria-label="Instagram Posting Mode">
          <div className="cv-ctrl-title">
            <Icon name="external" />
            <span>Instagram Posting // Direct App vs API</span>
            <em>Avoid Graph API reach throttling by posting directly in the Instagram app</em>
          </div>
          <div className="cv-ig-options" role="radiogroup" aria-label="Instagram posting mode">
            <button
              type="button"
              role="radio"
              aria-checked={igMode === "app"}
              className={`cv-ig-card ${igMode === "app" ? "is-selected" : ""}`}
              onClick={() => setIgMode("app")}
            >
              <div className="cv-ig-card-head">
                <span className="cv-ig-radio" aria-hidden="true" />
                <b>Post in Instagram App (Full Reach)</b>
                <span className="cv-ig-pill is-recommended">Recommended</span>
              </div>
              <small>Redirects directly to Instagram app — avoids Graph API reach throttling</small>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={igMode === "api"}
              className={`cv-ig-card ${igMode === "api" ? "is-selected" : ""}`}
              onClick={() => setIgMode("api")}
            >
              <div className="cv-ig-card-head">
                <span className="cv-ig-radio" aria-hidden="true" />
                <b>Auto-Post via Instagram API</b>
                <span className="cv-ig-pill">Meta API</span>
              </div>
              <small>1-tap automated publish via Meta API (lower organic reach)</small>
            </button>
          </div>
          <div className="cv-ig-action-row">
            {igMode === "app" ? (
              <>
                <button type="button" className="btn primary" onClick={openInstagramAppRedirect}>
                  <Icon name="external" />
                  <span>Post in Instagram App (Full Reach)</span>
                </button>
                <a
                  className="btn sm"
                  href="instagram://camera"
                  onClick={() => {
                    log("Opened Instagram app redirect (Full Reach mode)", `Direct instagram://camera deep-link (${trackData?.artist ?? activeClip.artist})`);
                    toast("Opening instagram://camera deep-link");
                  }}
                >
                  <span>Open instagram://camera</span>
                </a>
                <span className="cv-ig-note">Downloads clean 9:16 .MP4 &amp; redirects to Instagram</span>
              </>
            ) : (
              <>
                <button type="button" className="btn primary" onClick={publishViaInstagramApi}>
                  <Icon name="send" />
                  <span>Auto-Post via Instagram API</span>
                </button>
                <span className="cv-ig-note">Publishes immediately via Meta Graph API &amp; saves to Artist Moments</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Analytics & Artist Moments Queue */}
      <div className="grid wide-left">
        {/* Per-Frame CV Telemetry Timeline */}
        <Panel
          title="Per-Frame CV Telemetry Timeline"
          note="Click or drag across the timeline to inspect frame-by-frame YOLO confidence and audio energy"
          actions={
            inspectedTelemetry && (
              <code className="cv-telem-readout">
                t={inspectedTelemetry.t.toFixed(2)}s · CONF {(inspectedTelemetry.conf * 100).toFixed(1)}% · ENERGY {Math.round(inspectedTelemetry.energy * 100)}%
              </code>
            )
          }
        >
          <div ref={chartRef} className="chart cv-telem-chart" style={{ height: chartH }}>
            {chartW > 0 && telemetrySeries.length > 1 && (
              <svg
                width={chartW}
                height={chartH}
                role="img"
                aria-label="Frame-by-frame YOLO confidence and audio energy timeline. Click to seek."
                onPointerDown={handleTelemetryPointer}
                onPointerMove={handleTelemetryPointer}
                onPointerLeave={() => setHoverTime(null)}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((v) => {
                  const y = chartPad.t + plotH * (1 - v);
                  return (
                    <g key={v}>
                      <line x1={chartPad.l} x2={chartPad.l + plotW} y1={y} y2={y} className={v === 0 ? "base" : "grid-line"} />
                      <text x={chartPad.l - 7} y={y + 4} className="tick end">{Math.round(v * 100)}%</text>
                    </g>
                  );
                })}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const sec = frac * activeDuration;
                  const x = chartPad.l + plotW * frac;
                  return (
                    <text key={frac} x={x} y={chartH - 5} className="tick mid">{sec.toFixed(1)}s</text>
                  );
                })}

                {/* Audio energy bars */}
                {telemetrySeries.map((pt, idx) => {
                  const x = chartPad.l + (pt.t / Math.max(0.1, activeDuration)) * plotW;
                  const bh = pt.energy * plotH;
                  const bw = Math.max(2, plotW / telemetrySeries.length - 1.5);
                  return (
                    <rect
                      key={idx}
                      x={x - bw * 0.5}
                      y={chartPad.t + plotH - bh}
                      width={bw}
                      height={bh}
                      rx={1.5}
                      fill={activePreset.secondary}
                      opacity={0.22}
                    />
                  );
                })}

                {/* YOLO Confidence solid neon line */}
                {(() => {
                  const d = telemetrySeries
                    .map((pt, i) => {
                      const x = chartPad.l + (pt.t / Math.max(0.1, activeDuration)) * plotW;
                      const y = chartPad.t + plotH * (1 - pt.conf);
                      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join("");
                  return (
                    <path
                      d={d}
                      fill="none"
                      stroke={activePreset.primary === "#ffffff" ? "var(--accent-ink)" : activePreset.primary}
                      strokeWidth={2.2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  );
                })()}

                {/* Hover guide */}
                {hoverTime !== null && (
                  <line
                    x1={chartPad.l + (hoverTime / Math.max(0.1, activeDuration)) * plotW}
                    x2={chartPad.l + (hoverTime / Math.max(0.1, activeDuration)) * plotW}
                    y1={chartPad.t}
                    y2={chartPad.t + plotH}
                    className="cross"
                  />
                )}

                {/* Live synced playhead */}
                {(() => {
                  const px = chartPad.l + Math.min(1, Math.max(0, playTime / Math.max(0.1, activeDuration))) * plotW;
                  return (
                    <g>
                      <line x1={px} x2={px} y1={chartPad.t} y2={chartPad.t + plotH} stroke="var(--ink)" strokeWidth={1.8} />
                      <circle cx={px} cy={chartPad.t + 4} r={4} fill={activePreset.primary === "#ffffff" ? "var(--accent-ink)" : activePreset.primary} />
                    </g>
                  );
                })()}
              </svg>
            )}
            {(!trackData || !telemetrySeries.length) && (
              <p className="empty">Waiting for frame-level telemetry data…</p>
            )}
          </div>
          <ul className="legend">
            <li><i className="line" style={{ background: activePreset.primary === "#ffffff" ? "var(--accent-ink)" : activePreset.primary }} />YOLO Confidence %</li>
            <li><i style={{ background: activePreset.secondary, opacity: 0.5 }} />Audio Energy / Beat RMS</li>
            <li><i className="line" style={{ background: "var(--ink)" }} />Synced Playhead</li>
          </ul>
        </Panel>

        {/* Artist Moments Queue & Clip Ingest */}
        <Panel
          title="Artist Moments Queue & Clip Ingest"
          note="Send rendered 9:16 reels to artist teams or ingest a new stage clip"
        >
          <ul className="cv-moments-list">
            {[...saved.moments, ...baselineMasterMoments].map((mom) => {
              const st = momentStatusTag(mom.status);
              const preset = HUD_PRESETS[mom.preset];
              const clipMatch = CV_CLIPS.find((c) => `master-${c.slug}-10s` === mom.id);
              const isPlayingClip = !!clipMatch && !usingCustomVideo && activeClipSlug === clipMatch.slug;
              return (
                <li key={mom.id} className={`cv-moment-item ${isPlayingClip ? "is-playing" : ""}`}>
                  {mom.posterUrl && (
                    <button
                      className="cv-moment-thumb-btn"
                      title={clipMatch ? `Switch to ${clipMatch.name}` : mom.title}
                      onClick={() => { if (clipMatch) switchClip(clipMatch.slug); }}
                    >
                      <img src={mom.posterUrl} alt={mom.artist} className="cv-moment-thumb" />
                    </button>
                  )}
                  <div className="cv-moment-main">
                    <div className="cv-moment-title">
                      <span className="cv-moment-dot" style={{ background: preset.primary }} aria-hidden="true" />
                      {clipMatch && <em className="cv-reel-order">{clipMatch.order}</em>}
                      <b>{mom.artist} · {mom.title}</b>
                    </div>
                    <small>
                      {mom.stage} · {mom.durationS.toFixed(1)}s · {preset.name} · {Math.round(mom.conf * 100)}% lock
                    </small>
                  </div>
                  <div className="cv-moment-acts">
                    {clipMatch && (
                      <button
                        className={`btn sm ${isPlayingClip ? "primary" : ""}`}
                        onClick={() => switchClip(clipMatch.slug)}
                      >
                        <Icon name="play" />
                        <span>{isPlayingClip ? "Playing" : "Switch"}</span>
                      </button>
                    )}
                    <span className={`tag ${st.cls}`}><Icon name={st.icon} />{st.text}</span>
                    <button
                      className="btn sm"
                      onClick={() => {
                        if (clipMatch) {
                          const cur = masterStatuses[clipMatch.slug] ?? "ready";
                          const next: ArtistMomentReel["status"] =
                            cur === "ready" ? "sent" : cur === "sent" ? "published" : "ready";
                          setMasterStatuses((prev) => ({ ...prev, [clipMatch.slug]: next }));
                          log("Updated Artist Moment status", `${mom.artist} master reel → ${next}`);
                          toast(`${mom.artist} master reel marked ${momentStatusTag(next).text}`);
                        } else {
                          cycleMomentStatus(mom);
                        }
                      }}
                    >
                      {mom.status === "ready" ? "Send to Artist" : mom.status === "sent" ? "Mark Published" : "Reset"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="cv-ingest-box">
            <h3>Analyze Custom Clip / YouTube URL</h3>
            <form className="cv-ingest-form" onSubmit={handleQueueYoutube}>
              <input
                type="url"
                placeholder="Paste YouTube or stage stream URL…"
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                aria-label="YouTube URL to analyze"
              />
              <button type="submit" className="btn sm primary">Queue CV Job</button>
            </form>

            <div className="cv-upload-row">
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="sr"
                id="cv-local-video"
                onChange={handleLocalFile}
              />
              <label htmlFor="cv-local-video" className="btn sm cv-upload-btn">
                <Icon name="upload" />
                <span>Load local .MP4 into Stage Monitor</span>
              </label>
              {usingCustomVideo && (
                <button className="btn quiet sm" onClick={resetCustomVideo}>Restore {activeClip.artist} clip</button>
              )}
            </div>

            {queuedJobs.length > 0 && (
              <ul className="cv-jobs-list" aria-label="Queued CV jobs">
                {queuedJobs.map((j) => (
                  <li key={j.id}>
                    <code>{j.createdAt}</code>
                    <span>{j.url}</span>
                    <em>{j.stage}</em>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
