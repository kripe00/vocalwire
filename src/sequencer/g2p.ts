import { LanguageCode, PhonemeCode } from '../dsp/types';
import { getCmuDictionary } from './cmuDict';
import { norwegianWordToPhonemes } from './noG2p';
import { isVowelPhoneme } from './PhonemeTable';

export interface Syllable {
  text: string;
  word: string;
  onset: PhonemeCode[];
  nucleus: PhonemeCode;
  coda: PhonemeCode[];
  isWordStart: boolean;
  isWordEnd: boolean;
  phraseIndex: number;
  wordIndexInPhrase: number;
  source: 'dict' | 'rules';
  isMelismaHold?: boolean;
}

export interface ParsedLyrics {
  syllables: Syllable[];
  phrases: string[][];
}

export interface LrcTimedLine {
  startSec: number;
  phraseIndex: number;
  syllables: Syllable[];
  words: string[];
}

export interface ParsedTimedLrc {
  lines: LrcTimedLine[];
  phrases: string[][];
}

const LRC_METADATA_LINE_RE = /^\[(ti|ar|al|by|offset|re|ve|length|au):.*\]$/i;
const LRC_TIMESTAMP_RE = /\[(?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]|\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]|<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g;
const LRC_LEADING_TIMESTAMPS_RE = /^((?:\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]\s*)+)(.*)$/;
const LRC_SINGLE_TAG_RE = /\[(\d{1,3}):(\d{2}(?:\.\d{1,3})?)\]/g;

// Common valid English & Norwegian 2- and 3-phoneme onset clusters for Maximal Onset Principle
const VALID_ONSETS_2 = new Set([
  'P L', 'P R', 'P RR', 'P LL', 'B L', 'B R', 'B RR', 'B LL', 'T R', 'T RR', 'T W', 'T V', 'D R', 'D RR', 'D W', 'D V',
  'K L', 'K R', 'K RR', 'K LL', 'K W', 'K V', 'G L', 'G R', 'G RR', 'G LL', 'G W',
  'F L', 'F R', 'F RR', 'F LL', 'TH R', 'TH W', 'SH R', 'V R', 'V RR',
  'S P', 'S T', 'S K', 'S M', 'S N', 'S L', 'S LL', 'S W', 'S V', 'S F',
  'HH W', 'HH Y', 'M Y', 'N Y', 'F Y', 'V Y', 'K Y', 'P Y', 'B Y', 'T Y', 'D Y',
]);

const VALID_ONSETS_3 = new Set([
  'S P L', 'S P LL', 'S P R', 'S P RR', 'S T R', 'S T RR', 'S T Y', 'S K R', 'S K RR', 'S K LL', 'S K W', 'S K Y', 'S P Y',
]);

function isValidOnsetCluster(cluster: PhonemeCode[]): boolean {
  if (cluster.length <= 1) return cluster.length === 0 || cluster[0] !== 'NG';
  if (cluster.length === 2) return VALID_ONSETS_2.has(`${cluster[0]} ${cluster[1]}`);
  if (cluster.length === 3) return VALID_ONSETS_3.has(`${cluster[0]} ${cluster[1]} ${cluster[2]}`);
  return false;
}

const CONTRACTIONS: Record<string, PhonemeCode[]> = {
  "i'm": ['AY', 'M'],
  "you're": ['Y', 'UH', 'R'],
  "we're": ['W', 'IH', 'R'],
  "they're": ['DH', 'EH', 'R'],
  "he's": ['HH', 'IY', 'Z'],
  "she's": ['SH', 'IY', 'Z'],
  "it's": ['IH', 'T', 'S'],
  "that's": ['DH', 'AE', 'T', 'S'],
  "there's": ['DH', 'EH', 'R', 'Z'],
  "don't": ['D', 'OW', 'N', 'T'],
  "won't": ['W', 'OW', 'N', 'T'],
  "can't": ['K', 'AE', 'N', 'T'],
  "didn't": ['D', 'IH', 'D', 'AH', 'N', 'T'],
  "isn't": ['IH', 'Z', 'AH', 'N', 'T'],
  "wasn't": ['W', 'AA', 'Z', 'AH', 'N', 'T'],
  "i'll": ['AY', 'L'],
  "we'll": ['W', 'IY', 'L'],
  "you'll": ['Y', 'UW', 'L'],
  "ye'll": ['Y', 'IY', 'L'],
  "i've": ['AY', 'V'],
  "i'd": ['AY', 'D'],
  "they'd": ['DH', 'EY', 'D'],
  "e'er": ['EH', 'R'],
  "e'en": ['IY', 'N'],
  "we've": ['W', 'IY', 'V'],
  "they've": ['DH', 'EY', 'V'],
  "'twas": ['T', 'W', 'AA', 'Z'],
  "what's": ['W', 'AH', 'T', 'S'],
  "should've": ['SH', 'UH', 'D', 'V'],
};

/**
 * Rule-based English Grapheme-to-Phoneme fallback for arbitrary unseen words.
 */
export function ruleBasedG2P(rawWord: string): PhonemeCode[] {
  const w = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return ['AH'];

  const out: PhonemeCode[] = [];
  const len = w.length;
  const hasSilentE = len > 2 && w.endsWith('e') && !/[aeiouy]e$/.test(w) && !/[aeiou]/.test(w[len - 2]);
  const isVowelChar = (ch: string): boolean => 'aeiouy'.includes(ch);
  const isFrontVowel = (ch: string): boolean => ch === 'e' || ch === 'i' || ch === 'y';

  let i = 0;
  while (i < len) {
    const ch = w[i];
    const next = w[i + 1] ?? '';
    const next2 = w[i + 2] ?? '';
    const rem = w.slice(i);

    // Silent trailing 'e'
    if (hasSilentE && i === len - 1) {
      i++;
      continue;
    }

    // Trigraphs & special endings
    if (rem.startsWith('tion')) {
      out.push('SH', 'AH', 'N');
      i += 4;
      continue;
    }
    if (rem.startsWith('sion')) {
      out.push('ZH', 'AH', 'N');
      i += 4;
      continue;
    }
    if (rem.startsWith('igh')) {
      out.push('AY');
      i += 3;
      continue;
    }
    if (rem.startsWith('tch')) {
      out.push('CH');
      i += 3;
      continue;
    }
    if (rem.startsWith('dge')) {
      out.push('JH');
      i += 3;
      continue;
    }
    if (rem.startsWith('ing') && i === len - 3 && i > 1) {
      out.push('IH', 'NG');
      i += 3;
      continue;
    }
    if (rem.startsWith('ous') && i === len - 3 && i > 1) {
      out.push('AH', 'S');
      i += 3;
      continue;
    }

    // Consonant digraphs
    if (ch === 'c' && next === 'h') {
      out.push('CH');
      i += 2;
      continue;
    }
    if (ch === 's' && next === 'h') {
      out.push('SH');
      i += 2;
      continue;
    }
    if (ch === 't' && next === 'h') {
      out.push(i === 0 && (next2 === 'e' || next2 === 'i' || next2 === 'a') ? 'DH' : 'TH');
      i += 2;
      continue;
    }
    if (ch === 'p' && next === 'h') {
      out.push('F');
      i += 2;
      continue;
    }
    if (ch === 'w' && next === 'h') {
      out.push('W');
      i += 2;
      continue;
    }
    if (ch === 'n' && next === 'g') {
      out.push('NG');
      i += 2;
      continue;
    }
    if (ch === 'c' && next === 'k') {
      out.push('K');
      i += 2;
      continue;
    }
    if (ch === 'q' && next === 'u') {
      out.push('K', 'W');
      i += 2;
      continue;
    }
    if (ch === 'k' && next === 'n' && i === 0) {
      out.push('N');
      i += 2;
      continue;
    }
    if (ch === 'w' && next === 'r' && i === 0) {
      out.push('R');
      i += 2;
      continue;
    }
    if (ch === 'g' && next === 'h') {
      if (i === 0) out.push('G');
      i += 2;
      continue;
    }

    // Vowel pairs
    if (ch === 'e' && next === 'e') {
      out.push('IY');
      i += 2;
      continue;
    }
    if (ch === 'e' && next === 'a') {
      out.push('IY');
      i += 2;
      continue;
    }
    if (ch === 'o' && next === 'o') {
      out.push(next2 === 'k' || next2 === 'd' ? 'UH' : 'UW');
      i += 2;
      continue;
    }
    if ((ch === 'o' && next === 'i') || (ch === 'o' && next === 'y')) {
      out.push('OY');
      i += 2;
      continue;
    }
    if ((ch === 'o' && next === 'u') || (ch === 'o' && next === 'w')) {
      out.push(ch === 'o' && next === 'w' && i + 2 === len ? 'OW' : 'AW');
      i += 2;
      continue;
    }
    if ((ch === 'a' && next === 'i') || (ch === 'a' && next === 'y')) {
      out.push('EY');
      i += 2;
      continue;
    }
    if ((ch === 'a' && next === 'u') || (ch === 'a' && next === 'w')) {
      out.push('AO');
      i += 2;
      continue;
    }
    if (ch === 'o' && next === 'a') {
      out.push('OW');
      i += 2;
      continue;
    }
    if ((ch === 'e' && next === 'i') || (ch === 'e' && next === 'y')) {
      out.push('EY');
      i += 2;
      continue;
    }
    if ((ch === 'e' && next === 'w') || (ch === 'u' && next === 'e')) {
      out.push('UW');
      i += 2;
      continue;
    }
    if (ch === 'i' && next === 'e') {
      out.push(len <= 5 ? 'AY' : 'IY');
      i += 2;
      continue;
    }

    // R-colored vowels
    if (isVowelChar(ch) && next === 'r' && (!next2 || !isVowelChar(next2))) {
      if (ch === 'a') out.push('AA', 'R');
      else if (ch === 'o') out.push('AO', 'R');
      else out.push('ER');
      i += 2;
      continue;
    }

    // Double consonants -> single phoneme
    if (!isVowelChar(ch) && ch === next) {
      i++;
      continue;
    }

    // Single vowels (check silent-e lengthening or open final vowel)
    const isLongBySilentE =
      hasSilentE && i === len - 3 && !isVowelChar(next);
    if (ch === 'a') {
      out.push(isLongBySilentE ? 'EY' : next === 'l' && next2 === 'l' ? 'AO' : 'AE');
    } else if (ch === 'e') {
      out.push(isLongBySilentE || (i === len - 1 && len <= 3) ? 'IY' : 'EH');
    } else if (ch === 'i') {
      out.push(isLongBySilentE || i === len - 1 ? 'AY' : 'IH');
    } else if (ch === 'o') {
      out.push(isLongBySilentE || i === len - 1 ? 'OW' : 'AA');
    } else if (ch === 'u') {
      out.push(isLongBySilentE ? 'UW' : 'AH');
    } else if (ch === 'y') {
      if (i === 0) out.push('Y');
      else if (i === len - 1 && len > 3) out.push('IY');
      else if (i === len - 1) out.push('AY');
      else out.push('IH');
    } else {
      // Single consonants
      switch (ch) {
        case 'b': out.push('B'); break;
        case 'c': out.push(isFrontVowel(next) ? 'S' : 'K'); break;
        case 'd': out.push('D'); break;
        case 'f': out.push('F'); break;
        case 'g': out.push(isFrontVowel(next) && i > 0 ? 'JH' : 'G'); break;
        case 'h': out.push('HH'); break;
        case 'j': out.push('JH'); break;
        case 'k': out.push('K'); break;
        case 'l': out.push('L'); break;
        case 'm': out.push('M'); break;
        case 'n': out.push('N'); break;
        case 'p': out.push('P'); break;
        case 'q': out.push('K'); break;
        case 'r': out.push('R'); break;
        case 's':
          out.push(i > 0 && i === len - 1 && isVowelChar(w[i - 1]) ? 'Z' : 'S');
          break;
        case 't': out.push('T'); break;
        case 'v': out.push('V'); break;
        case 'w': out.push('W'); break;
        case 'x': out.push('K', 'S'); break;
        case 'z': out.push('Z'); break;
        default: break;
      }
    }
    i++;
  }

  // Guarantee at least one vowel nucleus
  if (!out.some((p) => isVowelPhoneme(p))) {
    out.push('AH');
  }
  return out;
}

function applyIrishAccent(phonemes: PhonemeCode[]): PhonemeCode[] {
  let vowelCount = 0;
  for (let i = 0; i < phonemes.length; i++) {
    if (isVowelPhoneme(phonemes[i])) vowelCount++;
  }
  const out: PhonemeCode[] = [];
  for (let i = 0; i < phonemes.length; i++) {
    const ph = phonemes[i];
    const next = i + 1 < phonemes.length ? phonemes[i + 1] : undefined;
    if (ph === 'L') {
      out.push('LL');
    } else if (ph === 'R') {
      out.push('RR');
    } else if (ph === 'ER') {
      out.push('AH', 'RR');
    } else if (ph === 'TH') {
      out.push('T');
    } else if (ph === 'DH') {
      out.push('D');
    } else if (ph === 'AY') {
      out.push('OY');
    } else if (ph === 'EY') {
      out.push('EE');
    } else if (ph === 'OW') {
      out.push('OO');
    } else if (ph === 'AO') {
      out.push('OA');
    } else if (ph === 'AH' && vowelCount <= 2 && next !== 'R') {
      out.push('UH');
    } else {
      out.push(ph);
    }
  }
  return out;
}

function applyScottishAccent(phonemes: PhonemeCode[]): PhonemeCode[] {
  let vowelCount = 0;
  for (let i = 0; i < phonemes.length; i++) {
    if (isVowelPhoneme(phonemes[i])) vowelCount++;
  }
  const out: PhonemeCode[] = [];
  for (let i = 0; i < phonemes.length; i++) {
    const ph = phonemes[i];
    const next = i + 1 < phonemes.length ? phonemes[i + 1] : undefined;
    if (ph === 'R') {
      out.push('RR');
    } else if (ph === 'ER') {
      out.push('EH', 'RR');
    } else if (ph === 'EY') {
      out.push('EE');
    } else if (ph === 'OW') {
      out.push('OO');
    } else if (ph === 'UW' || ph === 'UH' || ph === 'AW') {
      out.push('UU');
    } else if (ph === 'AO') {
      out.push('OA');
    } else if (ph === 'AE') {
      out.push('AA');
    } else if (ph === 'IH' && vowelCount <= 2 && next !== 'NG') {
      out.push('EH');
    } else if (ph === 'L' && next !== undefined && isVowelPhoneme(next)) {
      out.push('LL');
    } else {
      out.push(ph);
    }
  }
  return out;
}

function applyRussianAccent(phonemes: PhonemeCode[]): PhonemeCode[] {
  let vowelCount = 0;
  for (let i = 0; i < phonemes.length; i++) {
    if (isVowelPhoneme(phonemes[i])) vowelCount++;
  }
  const out: PhonemeCode[] = [];
  const lastIdx = phonemes.length - 1;
  const devoice = (ph: PhonemeCode): PhonemeCode =>
    ph === 'D' ? 'T' : ph === 'G' ? 'K' : ph === 'B' ? 'P' : ph === 'V' ? 'F' : ph === 'Z' ? 'S' : ph;
  const palatalizePrev = (prev: PhonemeCode | undefined): boolean =>
    prev === 'N' || prev === 'T' || prev === 'D' || prev === 'P' || prev === 'B' || prev === 'M' || prev === 'V';

  for (let i = 0; i < phonemes.length; i++) {
    const ph = phonemes[i];
    const next = i + 1 < phonemes.length ? phonemes[i + 1] : undefined;
    const isFinal = i === lastIdx;
    const isPreFinalObstruent =
      i === lastIdx - 1 && (next === 'S' || next === 'Z' || next === 'T' || next === 'D');

    if (ph === 'W') {
      out.push('V');
    } else if (ph === 'TH') {
      out.push('S');
    } else if (ph === 'DH') {
      out.push('Z');
    } else if (ph === 'HH') {
      out.push('K');
    } else if (ph === 'NG' && (isFinal || next === 'S' || next === 'Z')) {
      out.push('N', 'K');
    } else if (ph === 'R') {
      out.push('RR');
    } else if (ph === 'ER') {
      if (palatalizePrev(out[out.length - 1])) out.push('Y');
      out.push('EH', 'RR');
    } else if (ph === 'IH') {
      out.push('IY');
    } else if (ph === 'UH') {
      out.push('UW');
    } else if (ph === 'AE' || ph === 'EH') {
      if (palatalizePrev(out[out.length - 1])) out.push('Y');
      out.push('EH');
    } else if (ph === 'EY') {
      if (palatalizePrev(out[out.length - 1])) out.push('Y');
      out.push('EE');
    } else if (ph === 'OW') {
      out.push('OO');
    } else if (ph === 'AO') {
      out.push('OA');
    } else if (ph === 'AH' && vowelCount <= 2 && i < lastIdx) {
      out.push('AA');
    } else if (isFinal || isPreFinalObstruent) {
      out.push(devoice(ph));
    } else {
      out.push(ph);
    }
  }
  return out;
}

export function wordToPhonemes(
  rawWord: string,
  language: LanguageCode = 'en',
): { phonemes: PhonemeCode[]; source: 'dict' | 'rules' } {
  if (language === 'no') {
    return norwegianWordToPhonemes(rawWord);
  }
  if (language === 'ie') {
    const base = wordToPhonemes(rawWord, 'en');
    return { phonemes: applyIrishAccent(base.phonemes), source: base.source };
  }
  if (language === 'sc') {
    const base = wordToPhonemes(rawWord, 'en');
    return { phonemes: applyScottishAccent(base.phonemes), source: base.source };
  }
  if (language === 'ru') {
    const base = wordToPhonemes(rawWord, 'en');
    return { phonemes: applyRussianAccent(base.phonemes), source: base.source };
  }
  const cleaned = rawWord.toLowerCase().replace(/^[^a-z'äöüß]+|[^a-z'äöüß]+$/g, '');
  if (!cleaned) return { phonemes: ['AH'], source: 'rules' };

  if (CONTRACTIONS[cleaned]) {
    return { phonemes: [...CONTRACTIONS[cleaned]], source: 'dict' };
  }

  const dict = getCmuDictionary();
  const alphaOnly = cleaned.replace(/'/g, '');
  const direct = dict.get(cleaned) ?? dict.get(alphaOnly);
  if (direct) {
    return { phonemes: [...direct], source: 'dict' };
  }

  // Handle possessive 's
  if (cleaned.endsWith("'s")) {
    const stem = cleaned.slice(0, -2);
    const stemPh = dict.get(stem);
    if (stemPh) {
      const last = stemPh[stemPh.length - 1];
      const suffix: PhonemeCode =
        last === 'S' || last === 'Z' || last === 'SH' || last === 'ZH' || last === 'CH' || last === 'JH'
          ? 'Z'
          : last === 'P' || last === 'T' || last === 'K' || last === 'F' || last === 'TH'
            ? 'S'
            : 'Z';
      return { phonemes: [...stemPh, suffix], source: 'dict' };
    }
  }

  // Simple productive English suffix checks against dictionary stems
  if (alphaOnly.endsWith('ing') && alphaOnly.length > 4) {
    const stem1 = alphaOnly.slice(0, -3);
    const stem2 = `${stem1}e`;
    let match: PhonemeCode[] | undefined;
    if (stem1.length >= 3 && stem1[stem1.length - 1] === stem1[stem1.length - 2]) {
      match = dict.get(stem1.slice(0, -1));
    }
    match = match ?? dict.get(stem2) ?? dict.get(stem1);
    if (match) {
      return { phonemes: [...match, 'IH', 'NG'], source: 'dict' };
    }
  }
  if (alphaOnly.endsWith('ly') && alphaOnly.length > 3) {
    const stem = alphaOnly.slice(0, -2);
    const match = dict.get(stem);
    if (match) {
      return { phonemes: [...match, 'L', 'IY'], source: 'dict' };
    }
  }
  if (alphaOnly.endsWith('ness') && alphaOnly.length > 5) {
    const stem = alphaOnly.slice(0, -4);
    const match = dict.get(stem);
    if (match) {
      return { phonemes: [...match, 'N', 'AH', 'S'], source: 'dict' };
    }
  }
  if (alphaOnly.endsWith('ed') && alphaOnly.length > 3) {
    const stem1 = alphaOnly.slice(0, -2);
    const stem2 = alphaOnly.slice(0, -1);
    const match = dict.get(stem1) ?? dict.get(stem2);
    if (match) {
      const last = match[match.length - 1];
      if (last === 'T' || last === 'D') {
        return { phonemes: [...match, 'AH', 'D'], source: 'dict' };
      }
      const voicedEnd = last !== 'P' && last !== 'K' && last !== 'F' && last !== 'S' && last !== 'SH' && last !== 'CH' && last !== 'TH';
      return { phonemes: [...match, voicedEnd ? 'D' : 'T'], source: 'dict' };
    }
  }
  if (alphaOnly.endsWith('ies') && alphaOnly.length > 3) {
    const stem = `${alphaOnly.slice(0, -3)}y`;
    const match = dict.get(stem);
    if (match) {
      return { phonemes: [...match, 'Z'], source: 'dict' };
    }
  }
  if (alphaOnly.endsWith('es') && alphaOnly.length > 3) {
    const stem1 = alphaOnly.slice(0, -1);
    const stem2 = alphaOnly.slice(0, -2);
    const match = dict.get(stem1) ?? dict.get(stem2);
    if (match) {
      const last = match[match.length - 1];
      if (last === 'S' || last === 'Z' || last === 'SH' || last === 'ZH' || last === 'CH' || last === 'JH') {
        return { phonemes: [...match, 'IH', 'Z'], source: 'dict' };
      }
      const voiceless = last === 'P' || last === 'T' || last === 'K' || last === 'F' || last === 'TH';
      return { phonemes: [...match, voiceless ? 'S' : 'Z'], source: 'dict' };
    }
  }
  if (alphaOnly.endsWith('s') && !alphaOnly.endsWith('ss') && alphaOnly.length > 2) {
    const stem = alphaOnly.slice(0, -1);
    const match = dict.get(stem);
    if (match) {
      const last = match[match.length - 1];
      const voiceless = last === 'P' || last === 'T' || last === 'K' || last === 'F' || last === 'TH';
      return { phonemes: [...match, voiceless ? 'S' : 'Z'], source: 'dict' };
    }
  }

  return { phonemes: ruleBasedG2P(alphaOnly), source: 'rules' };
}

/**
 * Split a phoneme sequence into [onset] -> [nucleus] -> [coda] syllables
 * using the Maximal Onset Principle.
 */
export function syllabifyPhonemes(
  phonemes: PhonemeCode[],
  wordText: string,
  source: 'dict' | 'rules',
  phraseIndex = 0,
  wordIndexInPhrase = 0,
): Syllable[] {
  const vowelIndices: number[] = [];
  for (let i = 0; i < phonemes.length; i++) {
    if (isVowelPhoneme(phonemes[i])) {
      vowelIndices.push(i);
    }
  }

  if (vowelIndices.length === 0) {
    return [
      {
        text: wordText,
        word: wordText,
        onset: phonemes,
        nucleus: 'AH',
        coda: [],
        isWordStart: true,
        isWordEnd: true,
        phraseIndex,
        wordIndexInPhrase,
        source,
      },
    ];
  }

  const syllCount = vowelIndices.length;
  const onsets: PhonemeCode[][] = Array.from({ length: syllCount }, () => []);
  const codas: PhonemeCode[][] = Array.from({ length: syllCount }, () => []);

  // Leading consonants before first vowel go into first syllable's onset
  onsets[0] = phonemes.slice(0, vowelIndices[0]);

  // Intervocalic consonant clusters split by Maximal Onset Principle
  for (let s = 0; s < syllCount - 1; s++) {
    const cluster = phonemes.slice(vowelIndices[s] + 1, vowelIndices[s + 1]);
    let split = cluster.length;
    for (let k = 0; k <= cluster.length; k++) {
      const candidateOnset = cluster.slice(k);
      if (isValidOnsetCluster(candidateOnset)) {
        split = k;
        break;
      }
    }
    codas[s] = cluster.slice(0, split);
    onsets[s + 1] = cluster.slice(split);
  }

  // Trailing consonants after last vowel go into last syllable's coda
  codas[syllCount - 1] = phonemes.slice(vowelIndices[syllCount - 1] + 1);

  return vowelIndices.map((vIdx, s) => ({
    text: syllCount === 1 ? wordText : s === 0 ? `${wordText}-` : s === syllCount - 1 ? `-${wordText}` : `-${wordText}-`,
    word: wordText,
    onset: onsets[s],
    nucleus: phonemes[vIdx],
    coda: codas[s],
    isWordStart: s === 0,
    isWordEnd: s === syllCount - 1,
    phraseIndex,
    wordIndexInPhrase,
    source,
  }));
}

/**
 * Syllabify a single word, respecting explicit hyphens (e.g. "hal-le-lu-jah") if present.
 */
export function syllabifyWord(
  rawWord: string,
  phraseIndex = 0,
  wordIndexInPhrase = 0,
  language: LanguageCode = 'en',
): Syllable[] {
  const displayWord = rawWord.replace(/[_]/g, '').trim();
  if (!displayWord) return [];

  if (displayWord.includes('-')) {
    const parts = displayWord.split('-').filter((p) => p.length > 0);
    const wholeClean = displayWord.replace(/-/g, '').replace(/^[^a-zA-Z0-9'æøåÆØÅäöüßÄÖÜ]+|[^a-zA-Z0-9'æøåÆØÅäöüßÄÖÜ]+$/g, '');
    if (wholeClean) {
      const { phonemes, source } = wordToPhonemes(wholeClean, language);
      const wholeSylls = syllabifyPhonemes(phonemes, wholeClean, source, phraseIndex, wordIndexInPhrase);
      if (wholeSylls.length === parts.length) {
        return wholeSylls.map((s, idx) => ({
          ...s,
          text: parts[idx],
          isWordStart: idx === 0,
          isWordEnd: idx === parts.length - 1,
        }));
      }
    }
    const result: Syllable[] = [];
    parts.forEach((part, idx) => {
      const { phonemes, source } = wordToPhonemes(part, language);
      const subs = syllabifyPhonemes(phonemes, displayWord.replace(/-/g, ''), source, phraseIndex, wordIndexInPhrase);
      for (const s of subs) {
        result.push({
          ...s,
          text: part,
          isWordStart: idx === 0 && s.isWordStart,
          isWordEnd: idx === parts.length - 1 && s.isWordEnd,
        });
      }
    });
    return result;
  }

  const cleanDisplay = displayWord.replace(/^[^a-zA-Z0-9'æøåÆØÅäöüßÄÖÜ]+|[^a-zA-Z0-9'æøåÆØÅäöüßÄÖÜ]+$/g, '');
  const { phonemes, source } = wordToPhonemes(cleanDisplay || displayWord, language);
  return syllabifyPhonemes(
    phonemes,
    cleanDisplay || displayWord,
    source,
    phraseIndex,
    wordIndexInPhrase,
  );
}

function tokenizeLyricLine(
  line: string,
  phraseIndex: number,
  language: LanguageCode,
): { words: string[]; syllables: Syllable[] } {
  const rawTokens = line.split(/\s+/).filter((t) => t.length > 0);
  const words: string[] = [];
  const syllables: Syllable[] = [];

  for (const token of rawTokens) {
    if (/^_+$/.test(token)) {
      if (syllables.length > 0) {
        const prev = syllables[syllables.length - 1];
        const heldCoda = prev.coda;
        prev.coda = [];
        prev.isWordEnd = false;
        syllables.push({
          text: '_',
          word: prev.word,
          onset: [],
          nucleus: prev.nucleus,
          coda: heldCoda,
          isWordStart: false,
          isWordEnd: true,
          phraseIndex,
          wordIndexInPhrase: prev.wordIndexInPhrase,
          source: prev.source,
          isMelismaHold: true,
        });
      }
      continue;
    }

    const cleanWord = token.replace(/-/g, '').replace(/^[^a-zA-Z0-9'æøåÆØÅäöüßÄÖÜ]+|[^a-zA-Z0-9'æøåÆØÅäöüßÄÖÜ]+$/g, '');
    if (!cleanWord) continue;
    const wordIdx = words.length;
    words.push(cleanWord);
    const wordSylls = syllabifyWord(token, phraseIndex, wordIdx, language);
    for (const s of wordSylls) {
      syllables.push(s);
    }
  }

  return { words, syllables };
}

/**
 * Parse multiline lyrics into phrase arrays and ordered singing syllables.
 */
export function parseLyricsToSyllables(
  lyrics: string,
  language: LanguageCode = 'en',
): ParsedLyrics {
  const rawLines = lyrics
    .split(/\n+|\s*\/\s*/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !LRC_METADATA_LINE_RE.test(l))
    .map((l) => l.replace(LRC_TIMESTAMP_RE, '').replace(/[ \t]+/g, ' ').trim())
    .filter((l) => l.length > 0);

  const phrases: string[][] = [];
  const syllables: Syllable[] = [];

  rawLines.forEach((line) => {
    const phraseIndex = phrases.length;
    const { words, syllables: lineSylls } = tokenizeLyricLine(line, phraseIndex, language);
    if (words.length > 0) {
      phrases.push(words);
      syllables.push(...lineSylls);
    }
  });

  if (syllables.length === 0) {
    phrases.push(['ah']);
    syllables.push({
      text: 'ah',
      word: 'ah',
      onset: [],
      nucleus: 'AA',
      coda: [],
      isWordStart: true,
      isWordEnd: true,
      phraseIndex: 0,
      wordIndexInPhrase: 0,
      source: 'dict',
    });
  }

  return { syllables, phrases };
}

/**
 * Parse timestamped `.lrc` lyrics (`[mm:ss.xx] ...`) into sorted timed lines.
 * Returns null if fewer than 2 timestamped lines are present.
 */
export function parseTimedLrcLyrics(
  lyrics: string,
  language: LanguageCode = 'en',
): ParsedTimedLrc | null {
  const rawLines = lyrics.split(/\r?\n/);
  const entries: Array<{ startSec: number; text: string }> = [];
  let timedLineCount = 0;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed || LRC_METADATA_LINE_RE.test(trimmed)) continue;

    const match = trimmed.match(LRC_LEADING_TIMESTAMPS_RE);
    if (!match) continue;

    timedLineCount++;
    const tagBlock = match[1];
    const cleanText = match[2].replace(LRC_TIMESTAMP_RE, '').replace(/[ \t]+/g, ' ').trim();

    LRC_SINGLE_TAG_RE.lastIndex = 0;
    let tagMatch: RegExpExecArray | null;
    while ((tagMatch = LRC_SINGLE_TAG_RE.exec(tagBlock)) !== null) {
      const startSec = Number(tagMatch[1]) * 60 + Number(tagMatch[2]);
      if (Number.isFinite(startSec)) {
        entries.push({ startSec, text: cleanText });
      }
    }
  }

  if (timedLineCount < 2 || entries.length < 2) {
    return null;
  }

  entries.sort((a, b) => a.startSec - b.startSec);

  const phrases: string[][] = [];
  const lines: LrcTimedLine[] = [];

  for (const entry of entries) {
    if (!entry.text) {
      lines.push({
        startSec: entry.startSec,
        phraseIndex: -1,
        syllables: [],
        words: [],
      });
      continue;
    }

    const phraseIndex = phrases.length;
    const { words, syllables } = tokenizeLyricLine(entry.text, phraseIndex, language);
    if (words.length === 0 || syllables.length === 0) {
      lines.push({
        startSec: entry.startSec,
        phraseIndex: -1,
        syllables: [],
        words: [],
      });
      continue;
    }

    phrases.push(words);
    lines.push({
      startSec: entry.startSec,
      phraseIndex,
      syllables,
      words,
    });
  }

  if (phrases.length === 0) {
    return null;
  }

  return { lines, phrases };
}
