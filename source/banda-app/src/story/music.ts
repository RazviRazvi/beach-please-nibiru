/* An original, procedurally synthesised track for every story (no samples, no rights to clear).
   The arrangement follows the AI's edit: intro/build shots get a filtered, kick-less groove and a riser,
   one beat of silence, then the beat DROPS exactly when the "drop" shot cuts in. Two styles:
   - trap  (Beach, Please!): 140 BPM half-time, distorted 808 with glides, triplet hat rolls, clap on 3, a bell melody.
   - house (NIBIRU): 124 BPM four-on-the-floor, side-chained pad chords, offbeat hats, a plucked arpeggio.
   Mix bus: dry + convolution reverb send → soft saturation → limiter. */

export type MusicStyle = "trap" | "house";
export type Section = { start: number; end: number; role: string };

export const BPM: Record<MusicStyle, number> = { trap: 140, house: 124 };

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
// A minor · F · C · G (one chord per bar)
const ROOTS = [45, 41, 48, 43];
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [55, 60, 64],
  [55, 59, 62],
];
// two-bar motifs in A minor (16th-note steps, -1 = rest)
const BELL = [81, -1, 79, -1, 76, -1, -1, 74, 76, -1, -1, -1, 72, -1, 74, -1, 76, -1, 79, -1, 81, -1, -1, 84, 81, -1, 79, -1, 76, -1, -1, -1];
const ARP_STEPS = [0, 1, 2, 1, 0, 2, 1, 2];

function noiseBuffer(ctx: BaseAudioContext, seconds = 1) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < d.length; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    d[i] = (s / 0x7fffffff) * 2 - 1;
  }
  return b;
}

function impulse(ctx: BaseAudioContext, seconds: number, decay: number) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  let s = 987654;
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      d[i] = ((s / 0x7fffffff) * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return b;
}

function softClip(amount: number) {
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = (i / 1023) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

export class Track {
  private ctx: AudioContext;
  private out: GainNode; // dry bus (drums)
  private duck: GainNode; // side-chained bus (pads, bass, leads)
  private verb: GainNode; // reverb send
  private nodes: AudioScheduledSourceNode[] = [];
  private noise: AudioBuffer;
  private master: GainNode;
  readonly style: MusicStyle;
  readonly beat: number;

  constructor(ctx: AudioContext, dest: AudioNode, style: MusicStyle) {
    this.ctx = ctx;
    this.style = style;
    this.beat = 60 / BPM[style];
    this.noise = noiseBuffer(ctx, 1.5);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 4;
    limiter.ratio.value = 14;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.18;
    const sat = ctx.createWaveShaper();
    sat.curve = softClip(1.6);
    sat.oversample = "2x";
    this.master = ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(sat).connect(limiter).connect(dest);

    this.out = ctx.createGain();
    this.out.connect(this.master);
    this.duck = ctx.createGain();
    this.duck.connect(this.master);

    const conv = ctx.createConvolver();
    conv.buffer = impulse(ctx, style === "house" ? 2.6 : 1.8, 3);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 280;
    this.verb = ctx.createGain();
    this.verb.gain.value = 0.32;
    this.verb.connect(hp).connect(conv).connect(this.master);
  }

  stop() {
    this.nodes.forEach((n) => {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    });
    this.nodes = [];
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
  }

  private keep<T extends AudioScheduledSourceNode>(n: T) {
    this.nodes.push(n);
    return n;
  }

  private pan(v: number, to: AudioNode) {
    if (!this.ctx.createStereoPanner) return to;
    const p = this.ctx.createStereoPanner();
    p.pan.value = v;
    p.connect(to);
    return p;
  }

  /* ── drums ── */
  private kick(t: number, vol = 1) {
    const c = this.ctx;
    const o = this.keep(c.createOscillator());
    const g = c.createGain();
    const top = this.style === "trap" ? 140 : 160;
    o.frequency.setValueAtTime(top, t);
    o.frequency.exponentialRampToValueAtTime(this.style === "trap" ? 44 : 50, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.1 * vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (this.style === "trap" ? 0.42 : 0.3));
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 0.45);
    // the click on top
    const n = this.keep(c.createBufferSource());
    n.buffer = this.noise;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3000;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.35 * vol, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
    n.connect(hp).connect(ng).connect(this.out);
    n.start(t, 0.1, 0.02);
    // side-chain: duck the musical bus under the kick
    this.duck.gain.setValueAtTime(0.32, t);
    this.duck.gain.linearRampToValueAtTime(1, t + this.beat * 0.48);
  }

  private hat(t: number, vol = 0.16, open = false, pan = 0) {
    const c = this.ctx;
    const s = this.keep(c.createBufferSource());
    s.buffer = this.noise;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = open ? 7000 : 9000;
    const g = c.createGain();
    const len = open ? 0.2 : 0.04;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(hp).connect(g).connect(this.pan(pan, this.out));
    s.start(t, (t * 7.3) % 1, len + 0.02);
  }

  /** An 808-style clap: three quick noise bursts and a tail, into the reverb. */
  private clap(t: number, vol = 0.5) {
    const c = this.ctx;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1400;
    bp.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    [0, 0.011, 0.022].forEach((d) => {
      g.gain.setValueAtTime(vol, t + d);
      g.gain.exponentialRampToValueAtTime(vol * 0.2, t + d + 0.009);
    });
    g.gain.setValueAtTime(vol * 0.8, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    bp.connect(g);
    g.connect(this.out);
    g.connect(this.verb);
    const s = this.keep(c.createBufferSource());
    s.buffer = this.noise;
    s.connect(bp);
    s.start(t, 0.3, 0.26);
  }

  private snare(t: number, vol = 0.45) {
    const c = this.ctx;
    this.clap(t, vol * 0.8);
    const o = this.keep(c.createOscillator());
    const og = c.createGain();
    o.frequency.setValueAtTime(240, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.07);
    og.gain.setValueAtTime(vol * 0.55, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(og).connect(this.out);
    o.start(t);
    o.stop(t + 0.13);
  }

  /* ── tonal ── */
  private bass(t: number, len: number, midi: number, glideTo?: number, vol = 0.55) {
    const c = this.ctx;
    const o = this.keep(c.createOscillator());
    o.type = this.style === "trap" ? "sine" : "sawtooth";
    o.frequency.setValueAtTime(NOTE(midi - 12), t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(NOTE(glideTo - 12), t + len * 0.55);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = this.style === "trap" ? 520 : 820;
    lp.Q.value = this.style === "trap" ? 0.7 : 4;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + len * 0.82);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    if (this.style === "trap") {
      const sh = c.createWaveShaper();
      sh.curve = softClip(3.2);
      o.connect(sh).connect(lp).connect(g).connect(this.out);
    } else o.connect(lp).connect(g).connect(this.duck);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  private pad(t: number, len: number, notes: number[], cutoff: number, vol = 0.07) {
    const c = this.ctx;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(cutoff * 0.7, t);
    lp.frequency.linearRampToValueAtTime(cutoff, t + len);
    lp.Q.value = 1.5;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.35, len / 3));
    g.gain.setValueAtTime(vol, t + len * 0.85);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    lp.connect(g);
    g.connect(this.duck);
    g.connect(this.verb);
    notes.forEach((n, i) => {
      [-9, 9].forEach((det, side) => {
        const o = this.keep(c.createOscillator());
        o.type = this.style === "trap" ? "triangle" : "sawtooth";
        o.frequency.value = NOTE(n + (this.style === "trap" ? 12 : 0));
        o.detune.value = det + i * 2;
        o.connect(this.pan(side ? 0.45 : -0.45, lp));
        o.start(t);
        o.stop(t + len + 0.05);
      });
    });
  }

  /** Trap bell: two sines in an inharmonic ratio with a fast decay, into the reverb. */
  private bell(t: number, midi: number, vol = 0.09) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    g.connect(this.pan(((midi % 5) - 2) * 0.15, this.duck));
    g.connect(this.verb);
    [1, 2.76].forEach((ratio, k) => {
      const o = this.keep(c.createOscillator());
      o.type = "sine";
      o.frequency.value = NOTE(midi) * ratio;
      const og = c.createGain();
      og.gain.value = k ? 0.35 : 1;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + 0.95);
    });
  }

  /** House pluck: a filtered saw with a snappy envelope. */
  private pluck(t: number, midi: number, vol = 0.08, pan = 0) {
    const c = this.ctx;
    const o = this.keep(c.createOscillator());
    o.type = "sawtooth";
    o.frequency.value = NOTE(midi);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 6;
    lp.frequency.setValueAtTime(5200, t);
    lp.frequency.exponentialRampToValueAtTime(500, t + 0.18);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(lp).connect(g);
    g.connect(this.pan(pan, this.duck));
    g.connect(this.verb);
    o.start(t);
    o.stop(t + 0.26);
  }

  private stab(t: number, notes: number[], vol = 0.09) {
    const c = this.ctx;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(4200, t);
    lp.frequency.exponentialRampToValueAtTime(600, t + 0.25);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    lp.connect(g);
    g.connect(this.duck);
    g.connect(this.verb);
    notes.forEach((n) => {
      const o = this.keep(c.createOscillator());
      o.type = "square";
      o.frequency.value = NOTE(n + 12);
      o.connect(lp);
      o.start(t);
      o.stop(t + 0.32);
    });
  }

  private riser(t: number, len: number) {
    const c = this.ctx;
    const s = this.keep(c.createBufferSource());
    s.buffer = this.noise;
    s.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2.5;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(10000, t + len);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + len);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.04);
    s.connect(bp).connect(g);
    g.connect(this.out);
    g.connect(this.verb);
    s.start(t);
    s.stop(t + len + 0.06);
    // a pitch sweep underneath
    const o = this.keep(c.createOscillator());
    o.type = "sawtooth";
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(880, t + len);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.04, t + len);
    og.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.03);
    const olp = c.createBiquadFilter();
    olp.type = "lowpass";
    olp.frequency.value = 2500;
    o.connect(olp).connect(og).connect(this.verb);
    o.start(t);
    o.stop(t + len + 0.05);
  }

  private impact(t: number) {
    const c = this.ctx;
    const o = this.keep(c.createOscillator());
    o.frequency.setValueAtTime(95, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 1.3);
    const g = c.createGain();
    g.gain.setValueAtTime(1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 1.6);
    const s = this.keep(c.createBufferSource());
    s.buffer = this.noise;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(7000, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + 1.1);
    const g2 = c.createGain();
    g2.gain.setValueAtTime(0.4, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    s.connect(lp).connect(g2);
    g2.connect(this.out);
    g2.connect(this.verb);
    s.start(t, 0, 1.2);
  }

  /* Schedules the whole track from audio time t0. sections come from the edit; the drop starts full energy. */
  schedule(t0: number, total: number, sections: Section[]) {
    this.master.gain.cancelScheduledValues(t0);
    this.master.gain.setValueAtTime(0.85, t0);
    const B = this.beat;
    const dropAt = sections.find((s) => s.role === "drop")?.start ?? sections[Math.floor(sections.length / 3)]?.start ?? 0;
    const outroAt = sections.find((s) => s.role === "outro")?.start ?? total;
    const beats = Math.ceil(total / B) + 1;
    const dropBeat = Math.round(dropAt / B);
    if (dropBeat >= 2) this.riser(t0 + Math.max(0, dropAt - B * 4), Math.min(B * 4, dropAt) - B - 0.02);

    for (let b = 0; b < beats; b++) {
      const t = t0 + b * B;
      const rel = b * B;
      if (rel > total) break;
      const bar = Math.floor(b / 4);
      const inBar = b % 4;
      const chord = bar % 4;
      // 0 = the breath before the drop, 1 = build, 1.5 = outro, 2 = full
      const energy = rel < dropAt - 0.01 ? (b >= dropBeat - 1 && dropBeat > 0 ? 0 : 1) : rel >= outroAt ? 1.5 : 2;
      if (b === dropBeat && dropBeat > 0) this.impact(t);
      if (energy === 0) continue;

      if (inBar === 0) {
        const len = B * 4;
        const cutoff = energy === 2 ? 3000 : energy === 1.5 ? 1500 : 800;
        this.pad(t, len, CHORDS[chord], cutoff, energy === 2 ? 0.065 : 0.055);
      }

      if (this.style === "house") {
        if (energy >= 1.5) this.kick(t, energy === 2 ? 1 : 0.75);
        if (energy >= 1) this.hat(t + B / 2, energy === 2 ? 0.15 : 0.08, energy === 2 && inBar % 2 === 1, 0.25);
        if (energy === 2) this.hat(t + B / 4 * 3, 0.06, false, -0.3);
        if (energy === 2 && (inBar === 1 || inBar === 3)) this.clap(t, 0.42);
        if (energy >= 1.5) {
          this.bass(t + B / 2, B / 2 - 0.02, ROOTS[chord] + 12, undefined, 0.3);
          if (energy === 2 && inBar === 2 && bar % 2 === 1) this.stab(t + B * 0.75, CHORDS[chord]);
        }
        // plucked arpeggio, filtered in the build, open after the drop
        if (energy >= 1) {
          for (let k = 0; k < 4; k++) {
            const step = ARP_STEPS[(inBar * 4 + k) % ARP_STEPS.length];
            const n = CHORDS[chord][step] + 12 + (k === 3 && energy === 2 ? 12 : 0);
            this.pluck(t + (k * B) / 4, n, energy === 2 ? 0.06 : 0.035, k % 2 ? 0.35 : -0.35);
          }
        }
      } else {
        // trap: half-time. kick on 1 and the "and" of 2, clap/snare on 3, rolling hats.
        if (energy === 2 || energy === 1.5) {
          if (inBar === 0) this.kick(t);
          if (inBar === 1) this.kick(t + B / 2, 0.8);
          if (inBar === 2) this.snare(t, 0.5);
          if (inBar === 0) this.bass(t, B * 2 - 0.05, ROOTS[chord] + 12, bar % 2 === 1 ? ROOTS[chord] + 19 : undefined, 0.62);
          if (inBar === 2 && energy === 2) this.bass(t + B, B - 0.05, ROOTS[chord] + 12, undefined, 0.45);
        }
        if (energy >= 1) {
          const roll = energy === 2 && inBar === 3 && bar % 2 === 1;
          const triplet = energy === 2 && inBar === 1 && bar % 4 === 2;
          const steps = roll ? 8 : triplet ? 3 : 2;
          for (let k = 0; k < steps; k++) this.hat(t + (k * B) / steps, energy === 2 ? 0.13 : 0.065, false, k % 2 ? 0.3 : -0.2);
          if (energy === 2 && inBar === 3 && bar % 2 === 0) this.hat(t + B / 2, 0.08, true, 0.4);
        }
        if (energy === 1 && inBar === 2) this.clap(t, 0.16);
        // the bell melody: quiet in the build, full after the drop
        if (energy >= 1) {
          for (let k = 0; k < 4; k++) {
            const n = BELL[((bar % 2) * 16 + inBar * 4 + k) % BELL.length];
            if (n > 0) this.bell(t + (k * B) / 4, n, energy === 2 ? 0.085 : 0.05);
          }
        }
      }
    }
    // fade the tail
    this.master.gain.setValueAtTime(0.85, t0 + Math.max(0, total - 1.4));
    this.master.gain.linearRampToValueAtTime(0.0001, t0 + total);
  }
}
