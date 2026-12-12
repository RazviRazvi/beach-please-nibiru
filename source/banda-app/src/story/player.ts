/* Plays a Reel in real time with its music, keeps the clips' videos in step, and records the result
   (canvas + audio → MediaRecorder) as an MP4 on iPhone / recent Chrome, or WebM elsewhere. */
import { Reel } from "./renderer";
import { Track } from "./music";
import { cueVideo } from "./media";

export class Player {
  private ac: AudioContext | null = null;
  private track: Track | null = null;
  private songSrc: AudioBufferSourceNode | null = null;
  private t0 = 0;
  private raf = 0;
  private playing = false;
  private lastSeg = -1;
  private stopAt = 0;
  onTime?: (t: number, total: number) => void;
  onEnd?: () => void;
  private recDest: MediaStreamAudioDestinationNode | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];

  constructor(private reel: Reel, private canvas: HTMLCanvasElement) {}

  setReel(r: Reel) {
    this.reel = r;
  }

  private audio() {
    if (!this.ac) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ac = new AC();
    }
    return this.ac;
  }

  get isPlaying() {
    return this.playing;
  }

  private from = 0;
  private clipGain: GainNode | null = null;
  private static sources = new WeakMap<HTMLVideoElement, MediaElementAudioSourceNode>();

  /* Plays [from, to) of the reel (the whole reel by default). Must be called from a user gesture the first time (iOS audio unlock). */
  async play(record = false, from = 0, to?: number) {
    this.stop();
    const ac = this.audio();
    if (ac.state !== "running") await ac.resume();
    const end = Math.min(to ?? this.reel.total, this.reel.total);
    const len = Math.max(0.1, end - from);
    const dest: AudioNode = record ? (this.recDest = ac.createMediaStreamDestination()) : ac.destination;
    let out: AudioNode = dest;
    if (record) {
      // still hear it while recording
      const tap = ac.createGain();
      tap.connect(ac.destination);
      tap.connect(dest);
      out = tap;
    }
    this.t0 = ac.currentTime + 0.12;
    this.from = from;
    this.track = null;
    const mode = this.reel.sound === "song" && !this.reel.song ? "none" : this.reel.sound;
    const lastWindow = end >= this.reel.total - 0.01;
    if (mode === "song" && this.reel.song) {
      // the official track, from the offset that puts its hook on the drop, faded out under the end card
      const song = this.reel.song;
      const src = ac.createBufferSource();
      src.buffer = song.buffer;
      const g = ac.createGain();
      const stopT = this.t0 + len;
      g.gain.setValueAtTime(0.0001, this.t0);
      g.gain.linearRampToValueAtTime(1, this.t0 + 0.08);
      g.gain.setValueAtTime(1, stopT - (lastWindow ? 1.4 : 0.12));
      g.gain.linearRampToValueAtTime(0.0001, stopT);
      src.connect(g).connect(out);
      src.start(this.t0, Math.max(0, Math.min(song.offset + from, song.buffer.duration - 1)));
      src.stop(stopT + 0.05);
      this.songSrc = src;
    } else if (mode === "clips") {
      // the fan's own sound: each video's audio, routed through the graph (so it is recorded too)
      this.clipGain = ac.createGain();
      this.clipGain.connect(out);
      for (const sg of this.reel.segs) {
        if (sg.shot.kind !== "video") continue;
        const v = sg.shot.el as HTMLVideoElement;
        let node = Player.sources.get(v);
        if (!node) {
          try {
            node = ac.createMediaElementSource(v);
            Player.sources.set(v, node);
          } catch {
            continue;
          }
        }
        try {
          node.disconnect();
        } catch {
          /* not connected */
        }
        node.connect(this.clipGain);
        v.muted = false;
      }
    } else if (mode === "beat") {
      this.track = new Track(ac, out, this.reel.music);
      this.track.schedule(this.t0, this.reel.total, this.reel.sections());
    }
    this.playing = true;
    this.lastSeg = -2;
    this.stopAt = end;
    // prime videos
    this.reel.segs.forEach((sg) => {
      if (sg.shot.kind === "video") {
        const v = sg.shot.el as HTMLVideoElement;
        v.pause();
        cueVideo(v, sg.startS + Math.max(0, from - sg.start));
      }
    });
    const loop = () => {
      if (!this.playing) return;
      const t = Math.max(0, ac.currentTime - this.t0) + this.from;
      this.syncVideos(t);
      this.reel.draw(t);
      this.onTime?.(t, this.reel.total);
      if (t >= this.stopAt) {
        this.finish();
        return;
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private syncVideos(t: number) {
    const i = t >= this.reel.outroStart ? -1 : this.reel.segAt(t);
    if (i === this.lastSeg) return;
    const prev = this.reel.segs[this.lastSeg];
    if (prev?.shot.kind === "video") (prev.shot.el as HTMLVideoElement).pause();
    this.lastSeg = i;
    const s = this.reel.segs[i];
    if (s?.shot.kind === "video") {
      const v = s.shot.el as HTMLVideoElement;
      cueVideo(v, s.startS + Math.max(0, t - s.start));
      v.play().catch(() => {});
    }
    // cue the next clip
    const n = this.reel.segs[i + 1];
    if (n?.shot.kind === "video" && n.shot !== s?.shot) cueVideo(n.shot.el as HTMLVideoElement, n.startS);
  }

  private finish() {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.reel.segs.forEach((s) => s.shot.kind === "video" && (s.shot.el as HTMLVideoElement).pause());
    if (this.recorder && this.recorder.state !== "inactive") this.recorder.stop();
    this.onEnd?.();
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.track?.stop();
    try {
      this.songSrc?.stop();
    } catch {
      /* already stopped */
    }
    this.songSrc = null;
    try {
      this.clipGain?.disconnect();
    } catch {
      /* gone */
    }
    this.clipGain = null;
    this.reel.segs.forEach((s) => s.shot.kind === "video" && (s.shot.el as HTMLVideoElement).pause());
    if (this.recorder && this.recorder.state !== "inactive") this.recorder.stop();
  }

  /* A still of the frame at t (for the paused poster). */
  poster(t: number) {
    this.reel.draw(t);
  }

  static mime() {
    const types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    return types.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) || "";
  }

  /* Plays the reel once and records it. Resolves with the finished file. */
  record(from = 0, to?: number, name = "banda-story"): Promise<File> {
    return new Promise((resolve, reject) => {
      if (typeof MediaRecorder === "undefined" || !("captureStream" in this.canvas)) {
        reject(new Error("This browser can't record video"));
        return;
      }
      const mime = Player.mime();
      const vstream = (this.canvas as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
      this.chunks = [];
      // play() creates recDest; build the recorder right after it exists
      this.play(true, from, to)
        .then(() => {
          const stream = new MediaStream([...vstream.getVideoTracks(), ...(this.recDest?.stream.getAudioTracks() ?? [])]);
          const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 160_000 });
          this.recorder = rec;
          rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
          rec.onstop = () => {
            const type = rec.mimeType || mime || "video/webm";
            const ext = type.includes("mp4") ? "mp4" : "webm";
            const blob = new Blob(this.chunks, { type: type.split(";")[0] });
            this.recorder = null;
            resolve(new File([blob], `${name}.${ext}`, { type: blob.type }));
          };
          rec.onerror = () => reject(new Error("Recording failed"));
          rec.start(250);
        })
        .catch(reject);
    });
  }
}
