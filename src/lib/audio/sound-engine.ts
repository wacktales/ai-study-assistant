/**
 * Shared Web Audio sound engine.
 *
 * Why this exists:
 *  - The old code created a brand-new AudioContext for every sound and never
 *    closed it. Browsers cap how many contexts a page may hold, and contexts
 *    created outside a click/keypress often start "suspended" — so only the
 *    first sound reliably played.
 *  - Here ONE context is created, kept alive, and resumed before every sound.
 *  - A master gain + compressor lets the sounds be much louder without clipping.
 */

type OscType = OscillatorType;

interface AudioGraph {
  ctx: AudioContext;
  out: GainNode;
}

let graph: AudioGraph | null = null;
let unlockInstalled = false;

/** Overall loudness (0–1.5). The compressor keeps peaks from distorting. */
const MASTER_VOLUME = 1.1;

function getAudioCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext ||
    null
  );
}

function getGraph(): AudioGraph | null {
  const AudioCtx = getAudioCtor();
  if (!AudioCtx) return null;

  if (!graph || graph.ctx.state === "closed") {
    try {
      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 8;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.2;

      const out = ctx.createGain();
      out.gain.value = MASTER_VOLUME;
      out.connect(compressor);
      compressor.connect(ctx.destination);

      graph = { ctx, out };
    } catch {
      graph = null;
    }
  }
  return graph;
}

/**
 * Wakes the audio context up. Call this from a click/keypress handler
 * (e.g. the timer Start button) so later, automatic sounds are allowed.
 */
export function unlockAudio(): void {
  const g = getGraph();
  if (g && g.ctx.state === "suspended") {
    void g.ctx.resume().catch(() => {});
  }
}

/**
 * Installs one-time global listeners that unlock audio on the user's first
 * interaction with the page. Safe to call many times.
 */
export function installAudioUnlock(): void {
  if (typeof window === "undefined" || unlockInstalled) return;
  unlockInstalled = true;
  const handler = () => unlockAudio();
  window.addEventListener("pointerdown", handler, { passive: true });
  window.addEventListener("keydown", handler);
  window.addEventListener("touchstart", handler, { passive: true });
}

/** Runs `schedule` once the context is running (resuming it first if needed). */
function withRunningContext(schedule: (g: AudioGraph) => void): void {
  const g = getGraph();
  if (!g) return;
  const run = () => {
    try {
      schedule(g);
    } catch {
      // Never let a sound failure break the app.
    }
  };
  if (g.ctx.state === "running") {
    run();
  } else {
    g.ctx
      .resume()
      .then(run)
      .catch(() => {
        // Autoplay still blocked (no user interaction yet) — skip silently.
      });
  }
}

interface NoteSpec {
  /** Frequency in Hz */
  freq: number;
  /** Start offset in seconds from "now" */
  at: number;
  /** Length in seconds */
  dur: number;
  /** Peak volume for this note (0–1) */
  vol?: number;
  type?: OscType;
  /** Adds a quieter octave-up partial for a bright, bell-like sparkle */
  sparkle?: boolean;
}

function playNote(g: AudioGraph, t0: number, note: NoteSpec): void {
  const { ctx, out } = g;
  const start = t0 + note.at;
  const end = start + note.dur;
  const peak = note.vol ?? 0.6;

  const voice = (freq: number, type: OscType, level: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.012);
    gain.gain.setValueAtTime(level, start + Math.min(0.06, note.dur * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(end + 0.02);
  };

  voice(note.freq, note.type ?? "triangle", peak);
  if (note.sparkle) {
    voice(note.freq * 2, "sine", peak * 0.35);
  }
}

function playSequence(notes: NoteSpec[]): void {
  withRunningContext((g) => {
    const t0 = g.ctx.currentTime + 0.03;
    for (const note of notes) playNote(g, t0, note);
  });
}

// Note frequencies (Hz)
const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const A5 = 880.0;
const C6 = 1046.5;
const D6 = 1174.66;
const E6 = 1318.51;
const G6 = 1567.98;

/** Bright "level complete" jingle for finishing a focus block (~1.3s). */
export function playFocusCompleteJingle(): void {
  playSequence([
    { freq: C5, at: 0.0, dur: 0.14, sparkle: true },
    { freq: E5, at: 0.1, dur: 0.14, sparkle: true },
    { freq: G5, at: 0.2, dur: 0.14, sparkle: true },
    { freq: C6, at: 0.3, dur: 0.22, sparkle: true, vol: 0.7 },
    { freq: G5, at: 0.5, dur: 0.12, sparkle: true },
    // Final major chord, held
    { freq: C6, at: 0.62, dur: 0.75, sparkle: true, vol: 0.6 },
    { freq: E6, at: 0.62, dur: 0.75, vol: 0.45 },
    { freq: G6, at: 0.62, dur: 0.75, vol: 0.35 },
  ]);
}

/** Upbeat "back to work" call for when a break ends (~1.1s). */
export function playBreakOverJingle(): void {
  playSequence([
    { freq: G5, at: 0.0, dur: 0.12, type: "square", vol: 0.35 },
    { freq: G5, at: 0.14, dur: 0.12, type: "square", vol: 0.35 },
    { freq: C6, at: 0.28, dur: 0.16, sparkle: true, vol: 0.65 },
    { freq: D6, at: 0.46, dur: 0.12, sparkle: true },
    { freq: E6, at: 0.6, dur: 0.5, sparkle: true, vol: 0.7 },
  ]);
}

/** Urgent but musical "wee-woo" distraction alarm, three cycles (~1.6s). */
export function playAlarmSiren(): void {
  const notes: NoteSpec[] = [];
  for (let i = 0; i < 3; i++) {
    const base = i * 0.52;
    notes.push(
      { freq: E6, at: base, dur: 0.22, type: "square", vol: 0.32 },
      { freq: E6, at: base, dur: 0.22, type: "triangle", vol: 0.55 },
      { freq: A5, at: base + 0.25, dur: 0.22, type: "square", vol: 0.32 },
      { freq: A5, at: base + 0.25, dur: 0.22, type: "triangle", vol: 0.55 },
    );
  }
  playSequence(notes);
}
