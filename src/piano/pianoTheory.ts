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

/**
 * All white-key MIDI notes from A0 (21) through C8 (108).
 */
export const ALL_WHITE_MIDIS: ReadonlyArray<number> = (() => {
  const out: number[] = [];
  for (let m = 21; m <= 108; m++) {
    if (!isBlackKey(m)) out.push(m);
  }
  return out;
})();

/**
 * Returns the index in ALL_WHITE_MIDIS for a white key, or the white key
 * immediately below a black key.
 */
export function midiToWhiteIndex(midi: number): number {
  const safeMidi = clamp(Math.round(midi), 21, 108);
  const target = isBlackKey(safeMidi) ? safeMidi - 1 : safeMidi;
  const idx = ALL_WHITE_MIDIS.indexOf(target);
  return idx >= 0 ? idx : 0;
}

/**
 * Index of KeyG inside the 11-key home row (A S D F G H J K L ; ').
 * Keeping G anchored lets players move smoothly both down (F, D, S, A)
 * and up (H, J, K, L, ;, ') across the melody.
 */
export const HOME_ROW_CENTER_SLOT = 4;

const HOME_ROW_KEYS: ReadonlyArray<{ code: string; labelEn: string; labelNo: string }> = [
  { code: 'KeyA', labelEn: 'A', labelNo: 'A' },
  { code: 'KeyS', labelEn: 'S', labelNo: 'S' },
  { code: 'KeyD', labelEn: 'D', labelNo: 'D' },
  { code: 'KeyF', labelEn: 'F', labelNo: 'F' },
  { code: 'KeyG', labelEn: 'G', labelNo: 'G' },
  { code: 'KeyH', labelEn: 'H', labelNo: 'H' },
  { code: 'KeyJ', labelEn: 'J', labelNo: 'J' },
  { code: 'KeyK', labelEn: 'K', labelNo: 'K' },
  { code: 'KeyL', labelEn: 'L', labelNo: 'L' },
  { code: 'Semicolon', labelEn: ';', labelNo: 'Ø' },
  { code: 'Quote', labelEn: "'", labelNo: 'Æ' },
];

const UPPER_SEAM_KEYS: ReadonlyArray<{ code: string; labelEn: string; labelNo: string }> = [
  { code: 'KeyW', labelEn: 'W', labelNo: 'W' },
  { code: 'KeyE', labelEn: 'E', labelNo: 'E' },
  { code: 'KeyR', labelEn: 'R', labelNo: 'R' },
  { code: 'KeyT', labelEn: 'T', labelNo: 'T' },
  { code: 'KeyY', labelEn: 'Y', labelNo: 'Y' },
  { code: 'KeyU', labelEn: 'U', labelNo: 'U' },
  { code: 'KeyI', labelEn: 'I', labelNo: 'I' },
  { code: 'KeyO', labelEn: 'O', labelNo: 'O' },
  { code: 'KeyP', labelEn: 'P', labelNo: 'P' },
  { code: 'BracketLeft', labelEn: '[', labelNo: 'Å' },
];

export interface HomeRowMapping {
  centerWhiteIdx: number;
  centerMidi: number;
  minWhiteIdx: number;
  maxWhiteIdx: number;
  minMidi: number;
  maxMidi: number;
  codeToMidi: Map<string, number>;
  midiToLabel: Map<number, string>;
  mappedMidis: Set<number>;
}

/**
 * Builds an adaptive home-row (A-row) keyboard mapping anchored on KeyG.
 * The 11 home-row keys map to consecutive white keys centered on `KeyG`,
 * and upper-row keys (Q, W..P, [ / Å) map to the exact physical black-key
 * seams between neighboring white keys. Space is never mapped.
 */
export function buildHomeRowMapping(
  rawCenterWhiteIdx: number,
  useNordicLabels = false,
): HomeRowMapping {
  const rowLen = HOME_ROW_KEYS.length;
  const maxStart = Math.max(0, ALL_WHITE_MIDIS.length - rowLen);
  const startWhiteIdx = clamp(Math.round(rawCenterWhiteIdx) - HOME_ROW_CENTER_SLOT, 0, maxStart);
  const centerWhiteIdx = startWhiteIdx + HOME_ROW_CENTER_SLOT;
  const endWhiteIdx = startWhiteIdx + rowLen - 1;

  const codeToMidi = new Map<string, number>();
  const midiToLabel = new Map<number, string>();
  const mappedMidis = new Set<number>();

  // 11 consecutive white keys on the home row (A .. ' / Æ)
  for (let i = 0; i < rowLen; i++) {
    const midi = ALL_WHITE_MIDIS[startWhiteIdx + i];
    const binding = HOME_ROW_KEYS[i];
    codeToMidi.set(binding.code, midi);
    midiToLabel.set(midi, useNordicLabels ? binding.labelNo : binding.labelEn);
    mappedMidis.add(midi);
  }

  // Optional black key directly below KeyA mapped to KeyQ
  const firstWhiteMidi = ALL_WHITE_MIDIS[startWhiteIdx];
  const belowBlackMidi = firstWhiteMidi - 1;
  if (belowBlackMidi >= 21 && isBlackKey(belowBlackMidi)) {
    codeToMidi.set('KeyQ', belowBlackMidi);
    midiToLabel.set(belowBlackMidi, 'Q');
    mappedMidis.add(belowBlackMidi);
  }

  // Upper-row black keys aligned to seams between adjacent white keys
  for (let i = 0; i < UPPER_SEAM_KEYS.length; i++) {
    const w0 = ALL_WHITE_MIDIS[startWhiteIdx + i];
    const w1 = ALL_WHITE_MIDIS[startWhiteIdx + i + 1];
    if (w1 - w0 === 2) {
      const blackMidi = w0 + 1;
      const binding = UPPER_SEAM_KEYS[i];
      codeToMidi.set(binding.code, blackMidi);
      midiToLabel.set(blackMidi, useNordicLabels ? binding.labelNo : binding.labelEn);
      mappedMidis.add(blackMidi);
    }
  }

  const centerMidi = ALL_WHITE_MIDIS[centerWhiteIdx];
  const minMidi = ALL_WHITE_MIDIS[startWhiteIdx];
  const maxMidi = ALL_WHITE_MIDIS[endWhiteIdx];

  return {
    centerWhiteIdx,
    centerMidi,
    minWhiteIdx: startWhiteIdx,
    maxWhiteIdx: endWhiteIdx,
    minMidi,
    maxMidi,
    codeToMidi,
    midiToLabel,
    mappedMidis,
  };
}

export function isNoteCoveredByHomeRow(midiNote: number, mapping: HomeRowMapping): boolean {
  return mapping.mappedMidis.has(Math.round(midiNote));
}

/**
 * Picks the initial white-key index to place under `KeyG`.
 * If the whole song fits comfortably on the home row, centers on the song's
 * midpoint; for wider songs, centers on the opening phrase so notes start
 * right around `G`.
 */
export function computeInitialHomeRowCenter(
  notes: ReadonlyArray<{ midiNote: number; startSec?: number }>,
): number {
  const defaultCenter = midiToWhiteIndex(67); // G4
  if (notes.length === 0) return defaultCenter;

  let loW = Infinity;
  let hiW = -Infinity;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n || n.midiNote <= 0) continue;
    const wi = midiToWhiteIndex(n.midiNote);
    if (wi < loW) loW = wi;
    if (wi > hiW) hiW = wi;
  }

  if (!Number.isFinite(loW) || !Number.isFinite(hiW)) return defaultCenter;
  if (hiW - loW <= HOME_ROW_KEYS.length - 1) {
    return Math.round((loW + hiW) * 0.5);
  }

  // Wide-range song: grow the opening phrase chronologically while it fits on the home row
  const sorted = notes
    .filter((n) => n && n.midiNote > 0)
    .slice()
    .sort((a, b) => (a.startSec ?? 0) - (b.startSec ?? 0));
  if (sorted.length > 0) {
    let openLo = midiToWhiteIndex(sorted[0].midiNote);
    let openHi = openLo;
    const t0 = sorted[0].startSec ?? 0;
    for (let i = 1; i < sorted.length; i++) {
      const n = sorted[i];
      if (n.startSec !== undefined && n.startSec > t0 + 6.0) break;
      const wi = midiToWhiteIndex(n.midiNote);
      const nextLo = Math.min(openLo, wi);
      const nextHi = Math.max(openHi, wi);
      if (nextHi - nextLo <= HOME_ROW_KEYS.length - 2) {
        openLo = nextLo;
        openHi = nextHi;
      } else {
        break;
      }
    }
    return Math.round((openLo + openHi) * 0.5);
  }

  return midiToWhiteIndex(notes[0].midiNote);
}

/**
 * Dynamically shifts the white-key index under `KeyG` ONLY when needed so
 * keys stay steady under the player's fingers (hysteresis) while guaranteeing
 * every upcoming / required note is playable on the A-row + upper-row sharps.
 */
export function computeSmartHomeRowCenter(
  notes: ReadonlyArray<{ midiNote: number; startSec: number; isTarget: boolean }>,
  currentTimeSec: number,
  currentCenterWhiteIdx: number,
  requiredMidis?: ReadonlyArray<number>,
  lookaheadSec = 2.6,
): number {
  const rowLen = HOME_ROW_KEYS.length;
  const maxStart = Math.max(0, ALL_WHITE_MIDIS.length - rowLen);
  const currentMapping = buildHomeRowMapping(currentCenterWhiteIdx, false);
  const curCenter = currentMapping.centerWhiteIdx;

  // 1. Collect immediate Wait Mode required notes or upcoming target notes
  const hasRequired = Boolean(requiredMidis && requiredMidis.length > 0);
  if (hasRequired && requiredMidis) {
    const allCovered = requiredMidis.every((m) => currentMapping.mappedMidis.has(Math.round(m)));
    if (allCovered) {
      return curCenter;
    }

    // Shift to cover requiredMidis, biasing toward upcoming phrase around them
    let loW = Infinity;
    let hiW = -Infinity;
    for (const m of requiredMidis) {
      const wi = midiToWhiteIndex(m);
      if (wi < loW) loW = wi;
      if (wi > hiW) hiW = wi;
    }

    // Expand slightly with upcoming notes within next 3.2s if they fit
    let wLo = loW;
    let wHi = hiW;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (!n.isTarget) continue;
      if (n.startSec < currentTimeSec - 0.05) continue;
      if (n.startSec > currentTimeSec + 3.2) break;
      const wi = midiToWhiteIndex(n.midiNote);
      const nextLo = Math.min(wLo, wi);
      const nextHi = Math.max(wHi, wi);
      if (nextHi - nextLo <= rowLen - 2) {
        wLo = nextLo;
        wHi = nextHi;
      } else {
        break;
      }
    }

    let desiredCenter = Math.round((wLo + wHi) * 0.5);
    // Guarantee every required note stays comfortably inside [center - 3, center + 5]
    if (loW < desiredCenter - 3) desiredCenter = loW + 3;
    if (hiW > desiredCenter + 5) desiredCenter = hiW - 5;
    const desiredStart = clamp(desiredCenter - HOME_ROW_CENTER_SLOT, 0, maxStart);
    return desiredStart + HOME_ROW_CENTER_SLOT;
  }

  // 2. Normal scrolling lookahead: stay put if upcoming window is already covered
  let nextIdx = -1;
  let allWindowCovered = true;
  let firstUncoveredMidi = -1;
  let firstUncoveredSec = currentTimeSec;

  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n.isTarget) continue;
    if (n.startSec < currentTimeSec - 0.05) continue;
    if (nextIdx === -1) nextIdx = i;
    if (n.startSec > currentTimeSec + lookaheadSec) break;
    if (!currentMapping.mappedMidis.has(Math.round(n.midiNote))) {
      allWindowCovered = false;
      if (firstUncoveredMidi === -1) {
        firstUncoveredMidi = n.midiNote;
        firstUncoveredSec = n.startSec;
      }
    }
  }

  if (nextIdx === -1 || allWindowCovered) {
    return curCenter;
  }

  // Compute optimal center for upcoming cluster starting from the immediate next note
  const anchorMidi = notes[nextIdx].midiNote;
  const anchorW = midiToWhiteIndex(anchorMidi);
  const uncovW = midiToWhiteIndex(firstUncoveredMidi);

  // Only shift early if the immediate next note fits alongside the uncovered note,
  // or once the uncovered note gets close (within 1.6s)
  const mustIncludeAnchor = notes[nextIdx].startSec <= currentTimeSec + 0.65;
  const isUncoveredClose = firstUncoveredSec <= currentTimeSec + 1.6;
  if (!mustIncludeAnchor && !isUncoveredClose && currentMapping.mappedMidis.has(Math.round(anchorMidi))) {
    return curCenter;
  }

  let wLo = mustIncludeAnchor ? Math.min(anchorW, uncovW) : uncovW;
  let wHi = mustIncludeAnchor ? Math.max(anchorW, uncovW) : uncovW;
  if (wHi - wLo > rowLen - 2) {
    // Anchor on whichever comes first so we don't strand the current note
    wLo = mustIncludeAnchor ? anchorW : uncovW;
    wHi = wLo;
  }

  const windowStart = firstUncoveredSec;
  for (let i = nextIdx; i < notes.length; i++) {
    const n = notes[i];
    if (!n.isTarget) continue;
    if (n.startSec < currentTimeSec - 0.05) continue;
    if (n.startSec > windowStart + 3.2) break;
    const wi = midiToWhiteIndex(n.midiNote);
    const nextLo = Math.min(wLo, wi);
    const nextHi = Math.max(wHi, wi);
    if (nextHi - nextLo <= rowLen - 2) {
      wLo = nextLo;
      wHi = nextHi;
    } else {
      break;
    }
  }

  let desiredCenter = Math.round((wLo + wHi) * 0.5);
  // Keep primary target comfortably near G (both up & down accessible)
  if (mustIncludeAnchor) {
    if (anchorW < desiredCenter - 3) desiredCenter = anchorW + 3;
    if (anchorW > desiredCenter + 5) desiredCenter = anchorW - 5;
  } else {
    if (uncovW < desiredCenter - 3) desiredCenter = uncovW + 3;
    if (uncovW > desiredCenter + 5) desiredCenter = uncovW - 5;
  }
  const desiredStart = clamp(desiredCenter - HOME_ROW_CENTER_SLOT, 0, maxStart);
  return desiredStart + HOME_ROW_CENTER_SLOT;
}

export interface PcKeyBinding {
  code: string;
  offset: number;
  label: string;
}

/**
 * Legacy fixed 2-octave PC keyboard mapping (retained for backwards compatibility).
 */
export const PC_KEY_MAP: ReadonlyArray<PcKeyBinding> = [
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
