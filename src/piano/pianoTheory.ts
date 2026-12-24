import { clamp } from '../dsp/types';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

export function isBlackKey(midi: number): boolean {
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  return BLACK_PITCH_CLASSES.has(pc);
}

export function midiToNoteLabel(midi: number): string {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return `${NOTE_NAMES[pc]}${octave}`;
}

export interface KeyRect {
  midi: number;
  isBlack: boolean;
  x: number;
  w: number;
  whiteIndex: number;
}

export interface KeyboardLayout {
  minMidi: number;
  maxMidi: number;
  totalWidth: number;
  whiteKeyWidth: number;
  keys: KeyRect[];
  whiteKeys: KeyRect[];
  blackKeys: KeyRect[];
  keyByMidi: Map<number, KeyRect>;
}

/**
 * Computes responsive horizontal geometry for all white and black piano keys
 * within [0, totalWidth]. Black keys are centered over the seam between their
 * neighboring white keys at 62% of white-key width.
 */
export function computeKeyboardLayout(
  rawMinMidi: number,
  rawMaxMidi: number,
  totalWidth: number,
): KeyboardLayout {
  let minMidi = clamp(Math.floor(rawMinMidi), 21, 106);
  let maxMidi = clamp(Math.ceil(rawMaxMidi), minMidi + 1, 108);

  // Snap outer edges onto white keys so borders are always full keys
  while (minMidi > 21 && isBlackKey(minMidi)) minMidi--;
  while (maxMidi < 108 && isBlackKey(maxMidi)) maxMidi++;

  const safeWidth = Math.max(1, totalWidth);
  let whiteCount = 0;
  for (let m = minMidi; m <= maxMidi; m++) {
    if (!isBlackKey(m)) whiteCount++;
  }
  const whiteKeyWidth = safeWidth / Math.max(1, whiteCount);
  const blackKeyWidth = whiteKeyWidth * 0.62;

  const keys: KeyRect[] = [];
  const whiteKeys: KeyRect[] = [];
  const blackKeys: KeyRect[] = [];
  const keyByMidi = new Map<number, KeyRect>();

  let wIdx = 0;
  for (let m = minMidi; m <= maxMidi; m++) {
    if (!isBlackKey(m)) {
      const rect: KeyRect = {
        midi: m,
        isBlack: false,
        x: wIdx * whiteKeyWidth,
        w: whiteKeyWidth,
        whiteIndex: wIdx,
      };
      keys.push(rect);
      whiteKeys.push(rect);
      keyByMidi.set(m, rect);
      wIdx++;
    } else {
      // Positioned centered on the seam immediately after the previous white key
      const seamX = wIdx * whiteKeyWidth;
      const x = clamp(seamX - blackKeyWidth * 0.5, 0, Math.max(0, safeWidth - blackKeyWidth));
      const rect: KeyRect = {
        midi: m,
        isBlack: true,
        x,
        w: blackKeyWidth,
        whiteIndex: Math.max(0, wIdx - 1),
      };
      keys.push(rect);
      blackKeys.push(rect);
      keyByMidi.set(m, rect);
    }
  }

  return {
    minMidi,
    maxMidi,
    totalWidth: safeWidth,
    whiteKeyWidth,
    keys,
    whiteKeys,
    blackKeys,
    keyByMidi,
  };
}

export const BLACK_KEY_HEIGHT_RATIO = 0.62;

export function hitTestPianoKey(
  layout: KeyboardLayout,
  x: number,
  y: number,
  keyboardHeight: number,
): number | null {
  if (x < 0 || x > layout.totalWidth || y < 0 || y > keyboardHeight) {
    return null;
  }
  if (y <= keyboardHeight * BLACK_KEY_HEIGHT_RATIO) {
    for (let i = 0; i < layout.blackKeys.length; i++) {
      const k = layout.blackKeys[i];
      if (x >= k.x && x <= k.x + k.w) {
        return k.midi;
      }
    }
  }
  for (let i = 0; i < layout.whiteKeys.length; i++) {
    const k = layout.whiteKeys[i];
    if (x >= k.x && x <= k.x + k.w) {
      return k.midi;
    }
  }
  return null;
}

/**
 * Computes octave-aligned keyboard bounds covering all supplied notes,
 * with a minimum span of `minOctaves` (default 2) and clamped within [36, 96]
 * unless notes exceed those bounds.
 */
export function computeAutoMidiRange(
  notes: ReadonlyArray<{ midiNote: number }>,
  minOctaves = 2,
): { minMidi: number; maxMidi: number } {
  if (notes.length === 0) {
    return { minMidi: 48, maxMidi: 72 }; // C3 - C5
  }

  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < notes.length; i++) {
    const m = notes[i].midiNote;
    if (m > 0 && Number.isFinite(m)) {
      if (m < lo) lo = m;
      if (m > hi) hi = m;
    }
  }

  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    return { minMidi: 48, maxMidi: 72 };
  }

  // Snap down to nearest C below (with subtle breathing room of 1 semitone if on C?)
  let minMidi = Math.floor(lo / 12) * 12;
  // Snap up to nearest C above (inclusive)
  let maxMidi = Math.ceil((hi + 1) / 12) * 12;

  const minSpan = Math.max(12, minOctaves * 12);
  while (maxMidi - minMidi < minSpan) {
    if (maxMidi < 84) {
      maxMidi += 12;
    } else if (minMidi > 36) {
      minMidi -= 12;
    } else {
      break;
    }
  }

  // Keep inside standard playable range unless notes extend further
  minMidi = clamp(minMidi, Math.min(36, Math.floor(lo / 12) * 12), 84);
  maxMidi = clamp(maxMidi, minMidi + 12, Math.max(96, Math.ceil((hi + 1) / 12) * 12));

  return { minMidi, maxMidi };
}

export interface PcKeyBinding {
  code: string;
  offset: number;
  label: string;
}

/**
 * Physical KeyboardEvent.code mapping for two playable octaves plus top fifth.
 * Spacebar is intentionally omitted so VocalWire's global Play/Pause shortcut works.
 */
export const PC_KEY_MAP: ReadonlyArray<PcKeyBinding> = [
  // Lower octave (baseMidi + 0..12)
  { code: 'KeyZ', offset: 0, label: 'Z' },
  { code: 'KeyS', offset: 1, label: 'S' },
  { code: 'KeyX', offset: 2, label: 'X' },
  { code: 'KeyD', offset: 3, label: 'D' },
  { code: 'KeyC', offset: 4, label: 'C' },
  { code: 'KeyV', offset: 5, label: 'V' },
  { code: 'KeyG', offset: 6, label: 'G' },
  { code: 'KeyB', offset: 7, label: 'B' },
  { code: 'KeyH', offset: 8, label: 'H' },
  { code: 'KeyN', offset: 9, label: 'N' },
  { code: 'KeyJ', offset: 10, label: 'J' },
  { code: 'KeyM', offset: 11, label: 'M' },
  { code: 'Comma', offset: 12, label: ',' },
  // Upper octave (baseMidi + 12..28)
  { code: 'KeyQ', offset: 12, label: 'Q' },
  { code: 'Digit2', offset: 13, label: '2' },
  { code: 'KeyW', offset: 14, label: 'W' },
  { code: 'Digit3', offset: 15, label: '3' },
  { code: 'KeyE', offset: 16, label: 'E' },
  { code: 'KeyR', offset: 17, label: 'R' },
  { code: 'Digit5', offset: 18, label: '5' },
  { code: 'KeyT', offset: 19, label: 'T' },
  { code: 'Digit6', offset: 20, label: '6' },
  { code: 'KeyY', offset: 21, label: 'Y' },
  { code: 'Digit7', offset: 22, label: '7' },
  { code: 'KeyU', offset: 23, label: 'U' },
  { code: 'KeyI', offset: 24, label: 'I' },
  { code: 'Digit9', offset: 25, label: '9' },
  { code: 'KeyO', offset: 26, label: 'O' },
  { code: 'Digit0', offset: 27, label: '0' },
  { code: 'KeyP', offset: 28, label: 'P' },
];

const PC_OFFSET_BY_CODE = new Map<string, number>(PC_KEY_MAP.map((b) => [b.code, b.offset]));
const PC_LABEL_BY_OFFSET = new Map<number, string>();
for (const b of PC_KEY_MAP) {
  // Prefer Q over Comma for offset 12 (cleaner octave start label)
  if (!PC_LABEL_BY_OFFSET.has(b.offset) || b.offset === 12) {
    PC_LABEL_BY_OFFSET.set(b.offset, b.label);
  }
}

export function resolvePcKeyMidi(code: string, pcBaseMidi: number): number | null {
  const offset = PC_OFFSET_BY_CODE.get(code);
  if (offset === undefined) return null;
  const midi = pcBaseMidi + offset;
  return midi >= 21 && midi <= 108 ? midi : null;
}

export function getPcKeyLabel(midi: number, pcBaseMidi: number): string | null {
  const offset = Math.round(midi) - pcBaseMidi;
  return PC_LABEL_BY_OFFSET.get(offset) ?? null;
}
