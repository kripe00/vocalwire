import { ChoirSong, NoteEvent } from './ChoirScheduler';

function makeTrackNotes(events: Array<[number, number]>): NoteEvent[] {
  let beat = 0;
  return events.map(([durationBeats, midiNote]) => {
    const note: NoteEvent = {
      startBeat: beat,
      durationBeats,
      midiNote,
    };
    beat += durationBeats;
    return note;
  });
}

/**
 * Demo 1: "Midnight Barbershop"
 * 4-part close harmony (Bass, Baritone, Tenor, Lead) in F Major with classic
 * secondary dominant barbershop swipes and resonant sustained tag.
 * 32 syllable-matched chord events (32 beats = 20s @ 96 BPM).
 */
const BARBERSHOP_LYRICS = `Soft-ly the mid-night stars a-glow
Sing through the sil-ver shad-ows low
Voi-ces in gold-en har-mo-ny
Fad-ing in sweet e-ter-ni-ty`;

// 32 chord steps matching the 32 syllables above
const BARBERSHOP_CHORDS: Array<[number, number, number, number, number]> = [
  // Phrase 1: Soft-ly (2) the (1) mid-night (2) stars (1) a-glow (2) -> 8 chords
  [1.0, 41, 53, 57, 60], // Fmaj: F2 F3 A3 C4 ("Soft-")
  [0.5, 41, 52, 57, 60], // Fmaj7 ("-ly")
  [0.5, 45, 52, 57, 60], // Am/F ("the")
  [1.0, 38, 50, 54, 62], // D7 ("mid-")
  [1.0, 38, 48, 54, 60], // D7 swipe ("-night")
  [1.0, 43, 53, 59, 62], // G7 ("stars")
  [1.0, 43, 53, 59, 64], // G13 ("a-")
  [2.0, 48, 52, 58, 64], // C7 ("-glow")

  // Phrase 2: Sing (1) through (1) the (1) sil-ver (2) shad-ows (2) low (1) -> 8 chords
  [1.0, 41, 53, 57, 65], // F ("Sing")
  [0.5, 41, 51, 57, 65], // F7 ("through")
  [0.5, 46, 53, 58, 65], // Bb ("the")
  [1.0, 46, 53, 56, 62], // Bb7 ("sil-")
  [1.0, 46, 52, 58, 60], // Gm7b5 ("-ver")
  [1.0, 45, 51, 57, 63], // F7/A ("shad-")
  [1.0, 44, 50, 56, 62], // Abdim7 ("-ows")
  [2.0, 43, 50, 55, 62], // Gm7 ("low")

  // Phrase 3: Voi-ces (2) in (1) gold-en (2) har-mo-ny (3) -> 8 chords
  [1.0, 48, 55, 58, 64], // C7 ("Voi-")
  [0.5, 48, 53, 58, 62], // C9sus4 ("-ces")
  [0.5, 41, 53, 57, 60], // F ("in")
  [1.0, 43, 53, 59, 65], // G7 ("gold-")
  [1.0, 43, 52, 58, 64], // C7/G ("-en")
  [1.0, 45, 52, 57, 65], // Dm9/A ("har-")
  [1.0, 44, 53, 56, 65], // Bbm6/Ab ("-mo-")
  [2.0, 43, 53, 55, 64], // C9/G ("-ny")

  // Phrase 4: Fad-ing (2) in (1) sweet (1) e-ter-ni-ty (4) -> 8 chords
  [1.0, 41, 53, 57, 65], // F ("Fad-")
  [1.0, 40, 52, 58, 64], // C7/E ("-ing")
  [1.0, 38, 50, 57, 62], // Dm7 ("in")
  [1.0, 46, 53, 58, 62], // Bbmaj7 ("sweet")
  [0.75, 48, 55, 58, 64], // C7 ("e-")
  [0.75, 46, 52, 58, 64], // C7/Bb ("-ter-")
  [0.75, 45, 53, 57, 65], // F/A ("-ni-")
  [3.75, 41, 53, 57, 65], // F6/F resonant tag ("-ty")
];

/**
 * Demo 2: "Solaris Awakening"
 * 5-part dramatic sci-fi choir (Sub-Bass dipping to D2/C2 vocal fry, Bass, Tenor, Alto, Lead).
 * 32 syllable-matched harmonic events (36 beats = 28.4s @ 76 BPM).
 */
const SOLARIS_LYRICS = `Deep in the si-lent star-light void
Waves of e-ther-e-al fire rise
Chan-nels of light a-wak-en now
So-lar-is breathes a-cross the skies`;

// 32 chord steps matching the 32 syllables above
const SOLARIS_CHORDS: Array<[number, number, number, number, number, number]> = [
  // Phrase 1: Deep (1) in (1) the (1) si-lent (2) star-light (2) void (1) -> 8 chords
  [1.5, 38, 50, 57, 62, 65], // Dm (D2 sub-bass vocal fry!)
  [0.5, 38, 50, 57, 62, 65], // Dm
  [0.5, 38, 50, 57, 62, 67], // Dm11
  [1.0, 36, 48, 55, 60, 67], // C/D -> C2 sub-bass fry!
  [1.0, 36, 48, 55, 62, 67], // Csus2
  [1.0, 34, 46, 53, 60, 65], // Bbmaj9
  [1.0, 34, 46, 53, 62, 69], // Bbmaj7#11
  [2.5, 33, 45, 52, 61, 69], // A7alt

  // Phrase 2: Waves (1) of (1) e-ther-e-al (4) fire (1) rise (1) -> 8 chords
  [1.0, 38, 50, 57, 62, 69], // Dm9
  [0.5, 38, 50, 57, 64, 69], // Dm9
  [0.75, 43, 55, 58, 62, 70], // Gm7
  [0.75, 43, 55, 60, 65, 70], // Gm11
  [0.75, 41, 53, 57, 64, 69], // Fmaj7
  [0.75, 40, 52, 57, 64, 67], // C6/E
  [1.5, 39, 51, 58, 63, 70], // EbMaj7 dramatic sci-fi shift!
  [2.0, 45, 52, 57, 61, 69], // A7sus4 -> A7

  // Phrase 3: Chan-nels (2) of (1) light (1) a-wak-en (3) now (1) -> 8 chords
  [1.0, 38, 50, 57, 65, 72], // Dm7
  [0.5, 38, 50, 57, 64, 72], // Dm9
  [0.5, 40, 52, 59, 64, 71], // Em7/E
  [1.0, 41, 53, 60, 65, 72], // Fmaj7
  [1.0, 43, 55, 59, 67, 74], // G6
  [1.0, 44, 56, 60, 68, 75], // AbMaj7 luminous lift
  [1.0, 46, 58, 62, 67, 74], // Bb6
  [2.0, 45, 57, 61, 67, 73], // A7#9

  // Phrase 4: So-lar-is (3) breathes (1) a-cross (2) the (1) skies (1) -> 8 chords
  [1.0, 38, 50, 57, 62, 74], // Dm
  [0.75, 36, 48, 57, 64, 72], // Am7/C
  [0.75, 34, 46, 58, 65, 70], // Bbmaj7
  [1.5, 43, 55, 59, 67, 71], // G major bright subdominant
  [0.75, 41, 53, 58, 65, 69], // Fadd9
  [0.75, 40, 52, 57, 64, 67], // C/E
  [0.75, 38, 50, 57, 62, 67], // Dsus4
  [3.75, 38, 50, 57, 66, 74], // D Major Picardy Third resolution!
];

export const DEMO_SONGS: ChoirSong[] = [
  {
    id: 'midnight-barbershop',
    title: 'Midnight Barbershop',
    subtitle: '4-Voice Close Harmony · F Major',
    bpm: 96,
    reverbMix: 0.34,
    lyrics: BARBERSHOP_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.15,
          pan: -0.62,
          color: '#00f0ff',
          baseTenseness: 0.68,
          gain: 1.05,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BARBERSHOP_CHORDS.map(([d, b]) => [d, b])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.05,
          pan: -0.22,
          color: '#00e5a0',
          baseTenseness: 0.64,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BARBERSHOP_CHORDS.map(([d, , r]) => [d, r])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 0.96,
          pan: 0.22,
          color: '#ffb020',
          baseTenseness: 0.62,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BARBERSHOP_CHORDS.map(([d, , , t]) => [d, t])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 0.88,
          pan: 0.62,
          color: '#ff2e93',
          baseTenseness: 0.66,
          gain: 1.06,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BARBERSHOP_CHORDS.map(([d, , , , l]) => [d, l])),
      },
    ],
  },
  {
    id: 'solaris-awakening',
    title: 'Solaris Awakening',
    subtitle: '5-Voice Sci-Fi Choral Cadence · D Minor -> Picardy',
    bpm: 76,
    reverbMix: 0.46,
    lyrics: SOLARIS_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.18,
          pan: -0.75,
          color: '#38bdf8',
          baseTenseness: 0.72,
          gain: 1.08,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SOLARIS_CHORDS.map(([d, s]) => [d, s])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.1,
          pan: -0.38,
          color: '#00f0ff',
          baseTenseness: 0.66,
          gain: 0.98,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SOLARIS_CHORDS.map(([d, , b]) => [d, b])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 0.99,
          pan: 0.0,
          color: '#00e5a0',
          baseTenseness: 0.63,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SOLARIS_CHORDS.map(([d, , , t]) => [d, t])),
      },
      {
        config: {
          id: 'alto',
          name: 'Alto',
          role: 'ALTO',
          tractLengthScale: 0.92,
          pan: 0.38,
          color: '#ffb020',
          baseTenseness: 0.62,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SOLARIS_CHORDS.map(([d, , , , a]) => [d, a])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 0.85,
          pan: 0.75,
          color: '#ff2e93',
          baseTenseness: 0.66,
          gain: 1.06,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SOLARIS_CHORDS.map(([d, , , , , l]) => [d, l])),
      },
    ],
  },
];
