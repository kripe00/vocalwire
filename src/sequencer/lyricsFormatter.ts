import { LanguageCode, clamp } from '../dsp/types';
import {
  ChoirSong,
  LRC_LOOKAHEAD_SEC,
  NoteEvent,
  alignLrcLinesToLeadNotes,
} from './ChoirScheduler';
import { LrcTimedLine, parseLyricsToSyllables, parseTimedLrcLyrics, syllabifyWord } from './g2p';
import { parseImportedLyricsText } from './midiImporter';

export interface LyricsAlignmentMismatch {
  lineNumber: number;
  syllables: number;
  notes: number;
}

export interface LyricsAlignmentReport {
  isTimedLrc: boolean;
  totalLines: number;
  matchedLines: number;
  mismatches: LyricsAlignmentMismatch[];
}

const VALID_INTERVOCALIC_ONSETS_2 = new Set([
  'th', 'sh', 'ch', 'ph', 'wh', 'qu', 'kj', 'sj',
  'tr', 'dr', 'br', 'cr', 'fr', 'gr', 'pr',
  'bl', 'cl', 'fl', 'gl', 'pl', 'sl',
  'sp', 'st', 'sk',
]);

const VALID_INTERVOCALIC_ONSETS_3 = new Set([
  'str', 'spr', 'spl', 'scr', 'skj',
]);

const UNSPLITTABLE_DIGRAPHS = new Set([
  'th', 'sh', 'ch', 'ph', 'wh', 'ng', 'ck', 'qu', 'kj', 'sj',
]);

const HIATUS_PAIRS = new Set([
  'io', 'ia', 'eo', 'ea', 'ua', 'ue', 'uo', 'oa', 'ui', 'ii', 'oe',
]);

const LRC_PREFIX_RE = /^((?:\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]\s*)+)(.*)$/;

interface VowelGroup {
  start: number;
  end: number;
}

function findOrthographicVowelGroups(wordLower: string, targetSyllableCount: number): VowelGroup[] {
  const w = wordLower;
  const groups: VowelGroup[] = [];
  const isBaseVowel = (ch: string) => 'aeiouæøå'.includes(ch);

  let i = 0;
  while (i < w.length) {
    const ch = w[i];
    const next = w[i + 1] ?? '';
    const prev = w[i - 1] ?? '';

    const vocalicY =
      ch === 'y' &&
      !(i === 0 && isBaseVowel(next)) &&
      !(prev && isBaseVowel(prev) && isBaseVowel(next));

    // Skip 'u' glide in 'qu' followed by a vowel
    if (ch === 'u' && prev === 'q' && isBaseVowel(next)) {
      i++;
      continue;
    }

    if (isBaseVowel(ch) || vocalicY) {
      const start = i;
      i++;
      while (i < w.length) {
        const cur = w[i];
        const curNext = w[i + 1] ?? '';
        // Split 'yi' (e.g., crying -> cry|ing) and 'yo'/'ya'/'ye' glides inside vowel clusters
        if (cur === 'y' && isBaseVowel(curNext)) break;
        if (cur === 'i' && w[i - 1] === 'y') break;
        if (isBaseVowel(cur) || cur === 'y') {
          i++;
        } else {
          break;
        }
      }
      groups.push({ start, end: i });
    } else {
      i++;
    }
  }

  // Drop silent trailing 'e' or '-es'/'-ed' e-group when orthographic count exceeds target
  while (groups.length > targetSyllableCount && groups.length > 1) {
    const last = groups[groups.length - 1];
    const groupText = w.slice(last.start, last.end);
    const tail = w.slice(last.end);
    if (groupText === 'e' && (tail === '' || tail === 's' || tail === 'd')) {
      groups.pop();
      continue;
    }
    break;
  }

  // Split vocalic hiatuses (e.g., ra-di-o) only when fewer groups than target syllables
  let splitChanged = true;
  while (groups.length < targetSyllableCount && splitChanged) {
    splitChanged = false;
    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      if (grp.end - grp.start < 2) continue;
      const slice = w.slice(grp.start, grp.end);
      let splitAt = -1;
      for (let k = 0; k < slice.length - 1; k++) {
        if (HIATUS_PAIRS.has(slice.slice(k, k + 2))) {
          splitAt = grp.start + k + 1;
          break;
        }
      }
      if (splitAt > grp.start) {
        groups.splice(g, 1, { start: grp.start, end: splitAt }, { start: splitAt, end: grp.end });
        splitChanged = true;
        break;
      }
    }
  }

  return groups;
}

/**
 * Inserts readable orthographic hyphens into a single word token while guaranteeing
 * that the G2P syllable count and vowel nucleus sequence stay identical.
 */
export function hyphenateWord(token: string, language: LanguageCode): string {
  if (!token || token.includes('-') || token.includes('_')) {
    return token;
  }

  const m = /^([^a-zA-ZæøåÆØÅ]*?)([a-zA-ZæøåÆØÅ][a-zA-Z'æøåÆØÅ]*)(.*)$/.exec(token);
  if (!m) return token;
  const [, prefix, core, suffix] = m;

  const targetSylls = syllabifyWord(core, 0, 0, language);
  const N = targetSylls.length;
  if (N <= 1) return token;

  const w = core.toLowerCase();
  const groups = findOrthographicVowelGroups(w, N);
  if (groups.length !== N) {
    return token;
  }

  const splitPoints: number[] = [];
  for (let g = 0; g < N - 1; g++) {
    const cStart = groups[g].end;
    const cEnd = groups[g + 1].start;
    const cluster = w.slice(cStart, cEnd);
    const tailFromNextVowel = w.slice(cEnd);

    // Keep readable -ing / -er suffixes intact after glide/cluster stems (e.g. blow-ing, old-er)
    if (
      (tailFromNextVowel.startsWith('ing') || tailFromNextVowel === 'er' || tailFromNextVowel === 'ers') &&
      (cluster === 'w' || cluster === 'ld' || cluster === 'nd' || cluster === 'rn' || cluster === 'll')
    ) {
      splitPoints.push(cEnd);
      continue;
    }

    // Keep '-ia' ending intact when 'ia' was not split (e.g. Vir-gin-ia)
    if (
      g === N - 2 &&
      cluster.length === 1 &&
      (tailFromNextVowel === 'ia' || tailFromNextVowel === 'ias' || tailFromNextVowel === 'ious')
    ) {
      splitPoints.push(cEnd);
      continue;
    }

    const lettersOnlyLen = cluster.replace(/'/g, '').length;
    if (lettersOnlyLen === 0) {
      splitPoints.push(cStart);
    } else if (lettersOnlyLen === 1) {
      // Single consonant goes to following onset (e.g. hea-ven, la-dy, mi-ner's)
      const firstLetterRel = cluster.search(/[a-zæøå]/);
      splitPoints.push(cStart + Math.max(0, firstLetterRel));
    } else if (cluster.includes("'")) {
      const aposIdx = cluster.indexOf("'");
      splitPoints.push(cStart + Math.max(1, aposIdx));
    } else if (cluster.length === 2 && UNSPLITTABLE_DIGRAPHS.has(cluster)) {
      // Keep digraphs together on the onset side unless word ends in suffix
      splitPoints.push(cStart);
    } else {
      // Split consonant cluster preserving maximal valid right onset, keeping at least 1 consonant on left
      let bestOffset = 1;
      for (let k = 1; k < cluster.length; k++) {
        const leftPart = cluster.slice(0, k);
        const rightPart = cluster.slice(k);
        if (leftPart.length >= 2 && UNSPLITTABLE_DIGRAPHS.has(leftPart.slice(-2))) {
          continue;
        }
        if (
          rightPart.length === 1 ||
          (rightPart.length === 2 && VALID_INTERVOCALIC_ONSETS_2.has(rightPart)) ||
          (rightPart.length === 3 && VALID_INTERVOCALIC_ONSETS_3.has(rightPart))
        ) {
          bestOffset = k;
          break;
        }
      }
      // Adjust if splitting inside a 2-letter digraph at cluster start
      if (bestOffset > 1 && bestOffset < cluster.length && UNSPLITTABLE_DIGRAPHS.has(cluster.slice(bestOffset - 1, bestOffset + 1))) {
        bestOffset = bestOffset + 1 < cluster.length ? bestOffset + 1 : bestOffset - 1;
      }
      splitPoints.push(cStart + bestOffset);
    }
  }

  let candidate = '';
  let prev = 0;
  for (const pt of splitPoints) {
    if (pt <= prev || pt >= core.length) return token;
    candidate += core.slice(prev, pt) + '-';
    prev = pt;
  }
  candidate += core.slice(prev);

  // Verify hyphenation preserves exact syllable count and vowel nuclei
  const verifySylls = syllabifyWord(candidate, 0, 0, language);
  if (verifySylls.length !== N) {
    return token;
  }
  for (let i = 0; i < N; i++) {
    if (verifySylls[i].nucleus !== targetSylls[i].nucleus) {
      return token;
    }
  }

  return `${prefix}${candidate}${suffix}`;
}

function getLineBucketsForSong(
  timedLines: LrcTimedLine[],
  song: ChoirSong,
  bpm: number,
): NoteEvent[][] {
  const nonEmptyLines = timedLines.filter((l) => l.syllables.length > 0);
  const buckets: NoteEvent[][] = nonEmptyLines.map(() => []);
  if (nonEmptyLines.length === 0 || song.tracks.length === 0) return buckets;

  const leadTrack = song.tracks[song.tracks.length - 1];
  const sortedLead = [...leadTrack.notes].sort((a, b) => a.startBeat - b.startBeat);
  if (sortedLead.length === 0) return buckets;

  const effectiveLines = alignLrcLinesToLeadNotes(timedLines, sortedLead, bpm);
  const clampedBpm = clamp(bpm, 40, 220);
  const secPerBeat = 60.0 / clampedBpm;

  const nonEmptyIdxByEffIdx = new Map<number, number>();
  let neCounter = 0;
  for (let i = 0; i < effectiveLines.length; i++) {
    if (effectiveLines[i].syllables.length > 0) {
      nonEmptyIdxByEffIdx.set(i, neCounter++);
    }
  }

  for (const note of sortedLead) {
    const noteSec = note.startBeat * secPerBeat;
    let effIdx = -1;
    for (let i = 0; i < effectiveLines.length; i++) {
      if (effectiveLines[i].startSec <= noteSec + LRC_LOOKAHEAD_SEC) {
        effIdx = i;
      } else {
        break;
      }
    }
    const bucketIdx = effIdx >= 0 ? nonEmptyIdxByEffIdx.get(effIdx) : undefined;
    if (bucketIdx !== undefined) {
      buckets[bucketIdx].push(note);
    }
  }

  return buckets;
}

/**
 * Checks per-line syllable vs Lead-note alignment when timed LRC lyrics are active.
 */
export function analyzeLyricsAlignment(
  lyrics: string,
  song: ChoirSong | null,
  bpm: number,
  language: LanguageCode,
): LyricsAlignmentReport {
  if (!song || song.tracks.length === 0) {
    return { isTimedLrc: false, totalLines: 0, matchedLines: 0, mismatches: [] };
  }

  const timed = parseTimedLrcLyrics(lyrics, language);
  if (!timed) {
    return { isTimedLrc: false, totalLines: 0, matchedLines: 0, mismatches: [] };
  }

  const nonEmptyLines = timed.lines.filter((l) => l.syllables.length > 0);
  const buckets = getLineBucketsForSong(timed.lines, song, bpm);
  const mismatches: LyricsAlignmentMismatch[] = [];
  let matchedLines = 0;

  for (let i = 0; i < nonEmptyLines.length; i++) {
    const syllCount = nonEmptyLines[i].syllables.length;
    const noteCount = buckets[i]?.length ?? 0;
    if (syllCount === noteCount) {
      matchedLines++;
    } else {
      mismatches.push({
        lineNumber: i + 1,
        syllables: syllCount,
        notes: noteCount,
      });
    }
  }

  return {
    isTimedLrc: true,
    totalLines: nonEmptyLines.length,
    matchedLines,
    mismatches,
  };
}

function preserveCase(original: string, replacement: string): string {
  if (!original) return replacement;
  if (original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

const MULTI_WORD_CONTRACTIONS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /\b(should|would|could)\s+have\b/i, replacement: "$1've" },
  { pattern: /\bI\s+am\b/i, replacement: "I'm" },
  { pattern: /\bI\s+have\b/i, replacement: "I've" },
  { pattern: /\bI\s+will\b/i, replacement: "I'll" },
  { pattern: /\b(we|they|you)\s+are\b/i, replacement: "$1're" },
  { pattern: /\b(it|that|there)\s+is\b/i, replacement: "$1's" },
  { pattern: /\bdo\s+not\b/i, replacement: "don't" },
  { pattern: /\bcan\s*not\b/i, replacement: "can't" },
  { pattern: /\bwill\s+not\b/i, replacement: "won't" },
];

const SINGLE_WORD_ELISIONS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /^memories$/i, replacement: 'mem-ries' },
  { pattern: /^memory$/i, replacement: 'mem-ry' },
  { pattern: /^every$/i, replacement: 'ev-ry' },
  { pattern: /^evening$/i, replacement: 'eve-ning' },
  { pattern: /^different$/i, replacement: 'diff-rent' },
  { pattern: /^wandering$/i, replacement: 'wan-dring' },
  { pattern: /^whispering$/i, replacement: 'whis-pring' },
];

function countLineSyllables(text: string, language: LanguageCode): number {
  const parsed = parseLyricsToSyllables(text, language);
  return parsed.phrases.length === 0 && parsed.syllables.length === 1 && text.trim() === ''
    ? 0
    : parsed.syllables.length;
}

function reduceExtraSyllablesEnglish(lineText: string, targetNotes: number): string {
  let current = lineText;
  let count = countLineSyllables(current, 'en');
  if (count <= targetNotes) return current;

  for (const { pattern, replacement } of MULTI_WORD_CONTRACTIONS) {
    if (count <= targetNotes) break;
    if (pattern.test(current)) {
      current = current.replace(pattern, (full, g1?: string) => {
        if (replacement.includes('$1') && g1) {
          return preserveCase(full, `${g1.toLowerCase()}${replacement.slice(2)}`);
        }
        return full.startsWith('I') ? replacement : preserveCase(full, replacement);
      });
      count = countLineSyllables(current, 'en');
    }
  }

  if (count > targetNotes) {
    const tokens = current.split(/\s+/).filter(Boolean);
    for (let idx = 0; idx < tokens.length && count > targetNotes; idx++) {
      const m = /^([^a-zA-Z]*?)([a-zA-Z-]+)(.*)$/.exec(tokens[idx]);
      if (!m) continue;
      const [, prefix, core, suffix] = m;
      const bare = core.replace(/-/g, '');
      for (const { pattern, replacement } of SINGLE_WORD_ELISIONS) {
        if (pattern.test(bare)) {
          tokens[idx] = `${prefix}${preserveCase(core, replacement)}${suffix}`;
          current = tokens.join(' ');
          count = countLineSyllables(current, 'en');
          break;
        }
      }
    }
  }

  return current;
}

function insertMelismaHolds(
  lineText: string,
  bucket: NoteEvent[],
  targetDiff: number,
  language: LanguageCode,
): string {
  let tokens = lineText.split(/\s+/).filter(Boolean);
  for (let pass = 0; pass < targetDiff; pass++) {
    // Re-scan current token -> syllable mapping
    let syllOffset = 0;
    const candidates: Array<{ tokenIdx: number; score: number }> = [];

    for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
      const tok = tokens[tIdx];
      if (/^_+$/.test(tok)) {
        syllOffset++;
        continue;
      }
      const wordSylls = syllabifyWord(tok, 0, tIdx, language);
      const len = wordSylls.length;
      if (len === 0) continue;

      const endSyllIdx = syllOffset + len - 1;
      const lastSyll = wordSylls[len - 1];
      syllOffset += len;

      // Avoid placing a trailing hold after the very last word if earlier words exist
      if (tIdx === tokens.length - 1 && tokens.length > 1) {
        continue;
      }
      // Do not insert directly next to an existing '_'
      if (tokens[tIdx + 1] && /^_+$/.test(tokens[tIdx + 1])) {
        continue;
      }

      const curNote = bucket[endSyllIdx];
      const nextNote = bucket[endSyllIdx + 1];
      if (!curNote || !nextNote) continue;

      const afterNext = bucket[endSyllIdx + 2];
      let score = 0;

      // Strongest cue: long held word followed by a short (<0.20 beat) pickup/double-trigger scoop
      if (nextNote.durationBeats < 0.20) {
        score += 5.0;
      }
      if (curNote.durationBeats >= 0.65) {
        score += 2.2;
      } else if (curNote.durationBeats >= 0.45) {
        score += 0.9;
      }
      if (afterNext && afterNext.midiNote === nextNote.midiNote) {
        score += 1.5;
      }
      // Comma/semicolon phrase boundary pause inside line
      if (/[,;]$/.test(tok)) {
        score += 2.4;
      }
      // Smooth melodic melisma cue: stepwise neighbor on open vowel before a wider leap
      const nextStep = Math.abs(nextNote.midiNote - curNote.midiNote);
      if (lastSyll.coda.length === 0 && curNote.durationBeats >= 0.42 && nextStep > 0 && nextStep <= 2) {
        score += 1.8;
        if (afterNext && Math.abs(afterNext.midiNote - nextNote.midiNote) >= 3) {
          score += 1.5;
        }
      }

      candidates.push({ tokenIdx: tIdx, score });
    }

    if (candidates.length === 0) break;
    candidates.sort((a, b) => b.score - a.score || a.tokenIdx - b.tokenIdx);
    const best = candidates[0];
    if (best.score <= 0) break;

    const beforeCount = countLineSyllables(tokens.join(' '), language);
    const updated = [
      ...tokens.slice(0, best.tokenIdx + 1),
      '_',
      ...tokens.slice(best.tokenIdx + 1),
    ];
    if (countLineSyllables(updated.join(' '), language) === beforeCount + 1) {
      tokens = updated;
    } else {
      break;
    }
  }

  return tokens.join(' ');
}

/**
 * Automatically hyphenates multi-syllable words, strips LRC metadata headers,
 * and fits line syllable counts against the active song's Lead melody when timed LRC is present.
 */
export function autoFormatLyricsForSong(
  rawLyrics: string,
  song: ChoirSong | null,
  bpm: number,
  language: LanguageCode,
): { formatted: string; changed: boolean; report: LyricsAlignmentReport } {
  const cleaned = parseImportedLyricsText(rawLyrics, { preserveTimestamps: true });
  const baseText = cleaned || rawLyrics;

  const rawLines = baseText.split(/\r?\n/);
  const timed = song ? parseTimedLrcLyrics(baseText, language) : null;
  const buckets = timed && song ? getLineBucketsForSong(timed.lines, song, bpm) : [];

  let nonEmptyIdx = 0;
  const formattedLines = rawLines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return '';

    const lrcMatch = LRC_PREFIX_RE.exec(trimmed);
    const tsPrefix = lrcMatch ? lrcMatch[1].replace(/\s+$/, '') : '';
    let content = (lrcMatch ? lrcMatch[2] : trimmed).trim();

    if (!content) {
      return tsPrefix ? `${tsPrefix} ` : '';
    }

    if (timed && song) {
      const bucket = buckets[nonEmptyIdx] ?? [];
      nonEmptyIdx++;

      if (bucket.length > 0) {
        let syllCount = countLineSyllables(content, language);
        if (syllCount > bucket.length && language === 'en') {
          content = reduceExtraSyllablesEnglish(content, bucket.length);
          syllCount = countLineSyllables(content, language);
        }
        if (syllCount < bucket.length && bucket.length - syllCount <= 3) {
          content = insertMelismaHolds(content, bucket, bucket.length - syllCount, language);
        }
      }
    }

    const hyphenated = content
      .split(/\s+/)
      .filter(Boolean)
      .map((tok) => hyphenateWord(tok, language))
      .join(' ');

    return tsPrefix ? `${tsPrefix} ${hyphenated}` : hyphenated;
  });

  const formatted = formattedLines.join('\n').trimEnd();
  // Preserve single trailing space on empty LRC outro marker if original had it
  const lastFormatted = formattedLines[formattedLines.length - 1];
  const finalText = lastFormatted && /\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]\s*$/.test(lastFormatted)
    ? `${formatted} `
    : formatted;

  const report = analyzeLyricsAlignment(finalText, song, bpm, language);
  return {
    formatted: finalText,
    changed: finalText !== rawLyrics,
    report,
  };
}
