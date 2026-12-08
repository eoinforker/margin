// A spoken why. The person holds a key on the island's card and says it;
// what is kept is their voice, as a small audio file on the block, with
// how loud it was along the way so it can be drawn as a waveform. It is
// only ever put into words if they have set a model's key, and then the
// words are kept apart (`heard`): what a model heard is not yet what the
// person wrote. This file is the rules; the microphone is in the island.

export interface Voice {
  /** The audio, a file in the archive's pictures folder. */
  file: string;
  seconds: number;
  /** How loud it was from start to end, 0 to 1 each, for drawing. */
  peaks: number[];
  /** What a model heard, if one was asked. Never the why itself until the person makes it so. */
  heard?: string;
}

/** A note is short: it stops by itself here. */
export const MAX_VOICE = 60;
/** Anything shorter was a key brushed, not a note. */
export const MIN_VOICE = 0.5;
/** How long the key is held before the microphone opens, so a tap does nothing. */
export const HOLD_MS = 220;
export const PEAKS = 48;

/**
 * Loudness readings, however many there were, as `count` bars: each the
 * loudest moment of its stretch, the whole set raised so the loudest bar
 * is full height (a quiet voice still draws), to two places.
 */
export function peaksOf(levels: ArrayLike<number>, count = PEAKS): number[] {
  const n = levels.length;
  if (!n) return [];
  const bars = Math.min(count, n), out = new Array<number>(bars).fill(0);
  for (let i = 0; i < n; i++) { const b = Math.min(bars - 1, Math.floor(i * bars / n)), v = Math.abs(levels[i]) || 0; if (v > out[b]) out[b] = v; }
  const top = Math.max(...out);
  return out.map(v => top > 0 ? Math.round(Math.min(1, v / top) * 100) / 100 : 0);
}

/** A voice note as it arrives from anywhere but the microphone: a bare file name, a length, bars between 0 and 1. Or nothing. */
export function voiceOf(raw: unknown): Voice | undefined {
  const r = raw as Partial<Voice> | null;
  if (!r || typeof r !== 'object' || typeof r.file !== 'string' || !/^[^/\\]+\.(webm|ogg|m4a|mp4|wav)$/i.test(r.file) || r.file.startsWith('.')) return undefined;
  const seconds = typeof r.seconds === 'number' && Number.isFinite(r.seconds) && r.seconds > 0 ? Math.min(r.seconds, 3600) : 0;
  const peaks = Array.isArray(r.peaks) ? r.peaks.slice(0, 200).map(v => typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0) : [];
  const heard = typeof r.heard === 'string' && r.heard.trim() ? r.heard.trim().slice(0, 4000) : undefined;
  return { file: r.file, seconds, peaks, ...(heard ? { heard } : {}) };
}

/** A length as it is read beside the waveform: 0:07 */
export const voiceClock = (seconds: number) => { const s = Math.max(0, Math.round(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export const TRANSCRIBE_PROMPT = 'Write down exactly what is said in this recording, in the language it is spoken in. Only the words spoken: no description, no summary, no quotation marks. If nothing is said, reply with nothing.';
