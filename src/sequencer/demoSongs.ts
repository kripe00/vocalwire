import { ChoirSong, NoteEvent } from './ChoirScheduler';

function makeTrackNotes(events: Array<[number, number, boolean?]>): NoteEvent[] {
  let beat = 0;
  const out: NoteEvent[] = [];
  for (const [durationBeats, midiNote, melisma] of events) {
    if (midiNote > 0) {
      out.push({
        startBeat: beat,
        durationBeats,
        midiNote,
        ...(melisma ? { melisma: true } : {}),
      });
    }
    beat += durationBeats;
  }
  return out;
}

/**
 * Demo 1: "Auld Lang Syne"
 * 4-part traditional choral arrangement in F Major (Verses 1 & 2 + Choruses).
 * 104 syllable-matched chord events (128 beats = 85.3s @ 90 BPM).
 */
const AULD_LANG_SYNE_LYRICS = `Should auld ac-quain-tance be for-got
And nev-er brought to mind
Should auld ac-quain-tance be for-got
And days of auld lang syne
For auld lang syne my dear
For auld lang syne
We'll take a cup of kind-ness yet
For days of auld lang syne
And there's a hand my trus-ty friend
And give a hand of thine
And we will take a right good draught
For days of auld lang syne
For auld lang syne my dear
For auld lang syne
We'll take a cup of kind-ness yet
For days of auld lang syne`;

const AULD_LANG_SYNE_NO_LYRICS = `Skal gam-melt venn-skap glem-mes bort
Og al-dri min-nes mer
Skal gam-melt venn-skap glem-mes bort
Og da-ger som har gått
For gam-le da-ger kjær
For gam-le år
Vi løf-ter glas-set varmt i kveld
For da-ger som har gått
Så rekk meg hån-den kjæ-re venn
Og gi meg din i dag
Så drik-ker vi en ven-ne-skål
For da-ger som har gått
For gam-le da-ger kjær
For gam-le år
Vi løf-ter glas-set varmt i kveld
For da-ger som har gått`;

const AULD_LANG_SYNE_SECTION_CHORDS: Array<[number, number, number, number, number]> = [
  // Line 1: Should (1) auld (1.5) ac- (.5) quain- (1) tance (1) be (1.5) for- (.5) got (1)
  [1.0, 48, 52, 55, 60],
  [1.5, 41, 53, 57, 65],
  [0.5, 41, 53, 57, 65],
  [1.0, 45, 53, 60, 65],
  [1.0, 45, 57, 60, 69],
  [1.5, 48, 55, 60, 67],
  [0.5, 48, 52, 58, 65],
  [1.0, 48, 52, 58, 67],

  // Line 2: And (1) nev- (1.5) er (.5) brought (1) to (1) mind (3)
  [1.0, 48, 52, 60, 69],
  [1.5, 41, 53, 57, 65],
  [0.5, 41, 53, 57, 65],
  [1.0, 45, 53, 60, 69],
  [1.0, 48, 57, 65, 72],
  [3.0, 46, 53, 62, 74],

  // Line 3: Should (1) auld (1.5) ac- (.5) quain- (1) tance (1) be (1.5) for- (.5) got (1)
  [1.0, 46, 53, 62, 74],
  [1.5, 45, 53, 65, 72],
  [0.5, 45, 53, 60, 69],
  [1.0, 41, 53, 60, 69],
  [1.0, 41, 53, 57, 65],
  [1.5, 43, 55, 62, 67],
  [0.5, 43, 53, 58, 65],
  [1.0, 48, 55, 58, 67],

  // Line 4: And (1) days (1.5) of (.5) auld (1) lang (1) syne (3)
  [1.0, 48, 52, 60, 69],
  [1.5, 38, 53, 57, 65],
  [0.5, 38, 50, 57, 62],
  [1.0, 46, 53, 58, 62],
  [1.0, 48, 52, 58, 60],
  [3.0, 41, 53, 57, 65],

  // Line 5: For (1) auld (1.5) lang (.5) syne (1) my (1) dear (3)
  [1.0, 46, 53, 62, 74],
  [1.5, 45, 53, 65, 72],
  [0.5, 45, 53, 60, 69],
  [1.0, 41, 53, 60, 69],
  [1.0, 41, 53, 57, 65],
  [3.0, 48, 55, 60, 67],

  // Line 6: For (1) auld (2) lang (2) syne (3)
  [1.0, 43, 55, 62, 74],
  [2.0, 45, 53, 65, 72],
  [2.0, 45, 57, 60, 69],
  [3.0, 46, 53, 62, 74],

  // Line 7: We'll (1) take (1.5) a (.5) cup (1) of (1) kind- (1.5) ness (.5) yet (1)
  [1.0, 46, 53, 62, 74],
  [1.5, 45, 53, 65, 72],
  [0.5, 45, 53, 60, 69],
  [1.0, 41, 53, 60, 69],
  [1.0, 41, 53, 57, 65],
  [1.5, 43, 55, 62, 67],
  [0.5, 43, 53, 58, 65],
  [1.0, 48, 55, 58, 67],

  // Line 8: For (1) days (1.5) of (.5) auld (1) lang (1) syne (3)
  [1.0, 48, 52, 60, 69],
  [1.5, 38, 53, 57, 65],
  [0.5, 38, 50, 57, 62],
  [1.0, 46, 53, 58, 62],
  [1.0, 48, 52, 58, 60],
  [3.0, 41, 53, 57, 65],
];

const AULD_LANG_SYNE_CHORDS: Array<[number, number, number, number, number]> = [
  ...AULD_LANG_SYNE_SECTION_CHORDS,
  ...AULD_LANG_SYNE_SECTION_CHORDS,
];

/**
 * Demo 2: "Daisy Bell" (Bicycle Built for Two)
 * 4-part waltz choir arrangement in F Major (3/4 time, 64 bars = 192 beats = 73.8s @ 156 BPM).
 * Homage to the historic 1961 Kelly-Lochbaum vocal tract synthesis demo.
 * 102 syllable-matched chord events.
 */
const DAISY_BELL_LYRICS = `Dai-sy Dai-sy
give me your an-swer do
I'm half cra-zy
all for the love of you
It won't be a sty-lish mar-riage
I can't af-ford a car-riage
But you'll look sweet up-on the seat
of a bi-cy-cle built for two
Dai-sy Dai-sy
tell me you love me true
I'm half cra-zy
dream-ing all day of you
It won't be a sty-lish mar-riage
I can't af-ford a car-riage
But you'll look sweet up-on the seat
of a bi-cy-cle built for two`;

const DAISY_BELL_NO_LYRICS = `Dai-sy Dai-sy
gi meg ditt svar i dag
Jeg er gal av
kjær-lig-het til deg nå
Det blir ik-ke flott og dyrt nok
jeg har ik-ke råd til vogn
Men du blir søt på se-tet bak
på en syk-kel bygd for oss to
Dai-sy Dai-sy
si at du els-ker meg
Jeg er gal av
drøm-mer hver dag om deg
Det blir ik-ke flott og dyrt nok
jeg har ik-ke råd til vogn
Men du blir søt på se-tet bak
på en syk-kel bygd for oss to`;

const DAISY_BELL_CHORUS_CHORDS: Array<[number, number, number, number, number]> = [
  // Line 1: Dai- (3) sy (3) Dai- (3) sy (3)
  [3.0, 41, 53, 57, 72],
  [3.0, 41, 53, 60, 69],
  [3.0, 45, 53, 60, 65],
  [3.0, 41, 53, 57, 60],

  // Line 2: give (1) me (1) your (1) an- (2) swer (1) do (6)
  [1.0, 46, 53, 58, 62],
  [1.0, 46, 53, 58, 64],
  [1.0, 46, 53, 58, 65],
  [2.0, 46, 53, 58, 62],
  [1.0, 46, 53, 58, 65],
  [6.0, 41, 53, 57, 60],

  // Line 3: I'm (3) half (3) cra- (3) zy (3)
  [3.0, 48, 52, 58, 67],
  [3.0, 48, 55, 58, 72],
  [3.0, 41, 53, 60, 69],
  [3.0, 41, 53, 57, 65],

  // Line 4: all (1) for (1) the (1) love (2) of (1) you (5)
  [1.0, 46, 53, 58, 62],
  [1.0, 46, 53, 58, 64],
  [1.0, 46, 53, 58, 65],
  [2.0, 43, 53, 59, 67],
  [1.0, 43, 53, 59, 69],
  [5.0, 48, 52, 58, 67],

  // Line 5: It (1) won't (1) be (1) a (1) sty- (2) lish (1) mar- (1) riage (4)
  [1.0, 48, 52, 60, 69],
  [1.0, 48, 52, 60, 70],
  [1.0, 48, 52, 60, 69],
  [1.0, 48, 52, 58, 67],
  [2.0, 45, 53, 60, 72],
  [1.0, 45, 53, 60, 69],
  [1.0, 48, 52, 58, 67],
  [4.0, 41, 53, 57, 65],

  // Line 6: I (1) can't (2) af- (1) ford (2) a (1) car- (1) riage (4)
  [1.0, 48, 52, 58, 67],
  [2.0, 41, 53, 60, 69],
  [1.0, 41, 53, 57, 65],
  [2.0, 46, 53, 58, 62],
  [1.0, 46, 53, 58, 65],
  [1.0, 46, 53, 58, 62],
  [4.0, 41, 53, 57, 60],

  // Line 7: But (1) you'll (2) look (1) sweet (2) up- (1) on (2) the (1) seat (1)
  [1.0, 48, 52, 55, 60],
  [2.0, 41, 53, 57, 65],
  [1.0, 45, 53, 60, 69],
  [2.0, 48, 52, 58, 67],
  [1.0, 48, 52, 55, 60],
  [2.0, 41, 53, 57, 65],
  [1.0, 45, 53, 60, 69],
  [1.0, 43, 55, 58, 67],

  // Line 8: of (1) a (1) bi- (1) cy- (1) cle (1) built (2) for (1) two (6)
  [1.0, 43, 55, 62, 69],
  [1.0, 43, 55, 62, 70],
  [1.0, 48, 57, 65, 72],
  [1.0, 48, 57, 65, 69],
  [1.0, 48, 57, 60, 65],
  [2.0, 48, 52, 58, 67],
  [1.0, 48, 52, 58, 60],
  [6.0, 41, 53, 57, 65],
];

const DAISY_BELL_CHORDS: Array<[number, number, number, number, number]> = [
  ...DAISY_BELL_CHORUS_CHORDS,
  ...DAISY_BELL_CHORUS_CHORDS,
];

/**
 * Demo 3: "Amazing Grace"
 * 4-part deep warm baritone/tenor-lead hymn in A Major (3/4 time, 96 beats = 68.6s @ 84 BPM).
 * Transposed from OpenHymnal SATB score ("New Britain", Carrell/Clayton/Excell);
 * Lead sits in a rich E3–E4 register (tractLengthScale 1.02) with 64 notes over 56 syllables.
 */
const AMAZING_GRACE_LYRICS = `A-maz-ing grace how sweet the sound
That saved a wretch like me
I once was lost but now am found
Was blind but now I see
When we've been there ten thou-sand years
Bright shin-ing as the sun
We've no less days to sing God's praise
Than when we first be-gun`;

const AMAZING_GRACE_NO_LYRICS = `Å nå-de stor så skjønn en klang
Som frel-ste meg en gang
Jeg var for-tapt men nå i dag
Var blind men nå jeg ser
Når tu-sen år har gått for-bi
Så kla-re som en sol
Vi syng-er lov i e-vig tid
Som da vår sang ble til`;

const AMAZING_GRACE_VERSE_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  // Line 1: A- (1) maz- (2) ing (0.5 + 0.5 mel) grace (2) how (1) sweet (2) the (1) sound (2)
  [1.0, 45, 49, 52, 52],
  [2.0, 45, 49, 52, 57],
  [0.5, 45, 52, 57, 61],
  [0.5, 45, 49, 52, 57, true],
  [2.0, 40, 45, 52, 61],
  [1.0, 40, 47, 56, 59],
  [2.0, 42, 49, 54, 57],
  [1.0, 38, 45, 50, 54],
  [2.0, 45, 49, 52, 52],

  // Line 2: That (1) saved (2) a (0.5 + 0.5 mel) wretch (2) like (1) me (5)
  [1.0, 45, 49, 52, 52],
  [2.0, 45, 49, 52, 57],
  [0.5, 45, 52, 57, 61],
  [0.5, 45, 49, 52, 57, true],
  [2.0, 40, 45, 52, 61],
  [1.0, 40, 47, 56, 59],
  [5.0, 40, 47, 56, 64],

  // Line 3: I (1) once (2) was (1) lost (2) but (1) now (1.5 + 0.5 mel) am (1) found (2)
  [1.0, 45, 49, 52, 61],
  [2.0, 45, 52, 57, 64],
  [1.0, 45, 52, 57, 61],
  [2.0, 45, 49, 52, 57],
  [1.0, 45, 49, 52, 52],
  [1.5, 38, 45, 50, 54],
  [0.5, 38, 45, 54, 57, true],
  [1.0, 38, 45, 50, 54],
  [2.0, 45, 49, 52, 52],

  // Line 4: Was (1) blind (2) but (0.5 + 0.5 mel) now (2) I (1) see (5)
  [1.0, 45, 49, 52, 52],
  [2.0, 42, 49, 54, 57],
  [0.5, 40, 45, 52, 61],
  [0.5, 40, 45, 52, 57, true],
  [2.0, 40, 45, 52, 61],
  [1.0, 40, 47, 56, 59],
  [5.0, 45, 49, 52, 57],
];

const AMAZING_GRACE_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  ...AMAZING_GRACE_VERSE_CHORDS,
  ...AMAZING_GRACE_VERSE_CHORDS,
];

/**
 * Demo 4: "Deilig er jorden" (Fairest Lord Jesus)
 * 4-part deep Norwegian chorale in E Major (4/4 time, 128 beats = 76.8s @ 100 BPM).
 * Transposed from Norsk Salmebok nr. 48 / OpenHymnal SATB score ("Crusader's Hymn", Silesian 1842 / Willis 1850);
 * Lead sits in a rich E3–E4 register (tractLengthScale 1.02) with 84 notes over 73 syllables.
 */
const DEILIG_ER_JORDEN_LYRICS = `Fair-est Lord Je-sus
Ru-ler of all na-ture
O Thou of God and man the Son
Thee will I cher-ish
Thee will I hon-or
Thou my soul's glo-ry joy and crown
Fair are the mea-dows
Fair-er still the wood-lands
Robed in flow'rs of bloom-ing spring
Je-sus is fair-er
Je-sus is pur-er
Who makes the woe-ful heart to sing`;

const DEILIG_ER_JORDEN_NO_LYRICS = `Dei-lig er jor-den
prek-tig er Guds him-mel
skjønn er sje-le-nes pil-grims-gang
Gjen-nom de fa-gre
ri-ker på jor-den
går vi til pa-ra-dis med sang
Ti-der skal kom-me
ti-der skal hen-rul-le
slekt skal føl-ge slek-ters gang
Ald-ri for-stum-mer
to-nen fra him-len
i sje-lens gla-de pil-grims-sang`;

const DEILIG_ER_JORDEN_V1_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  // Line 1: Dei- (2) lig (1) er (1) jor- (1 + 1 mel) den (2)
  [2.0, 40, 44, 47, 52],
  [1.0, 40, 44, 49, 52],
  [1.0, 40, 44, 49, 52],
  [1.0, 45, 49, 52, 54],
  [1.0, 42, 45, 47, 51, true],
  [2.0, 40, 44, 47, 52],

  // Line 2: prek- (1) tig (1) er (1) Guds (1) him- (1 + 1 mel) mel (2)
  [1.0, 40, 47, 52, 56],
  [1.0, 40, 47, 52, 56],
  [1.0, 44, 49, 52, 56],
  [1.0, 44, 49, 53, 56],
  [1.0, 45, 49, 54, 57],
  [1.0, 42, 47, 51, 54, true],
  [2.0, 40, 47, 52, 56],

  // Line 3: skjønn (2) er (1 + 1 mel) sje- (2) le- (1) nes (1) pil- (2) grims- (2) gang (4)
  [2.0, 40, 47, 52, 59],
  [1.0, 45, 52, 57, 64],
  [1.0, 49, 52, 57, 61, true],
  [2.0, 47, 52, 56, 59],
  [1.0, 47, 51, 54, 57],
  [1.0, 40, 47, 52, 56],
  [2.0, 42, 49, 54, 57],
  [2.0, 44, 47, 52, 56],
  [4.0, 47, 47, 51, 54],

  // Line 4: Gjen- (2) nom (1) de (1) fa- (1 + 1 mel) gre (2)
  [2.0, 44, 52, 56, 59],
  [1.0, 45, 52, 57, 61],
  [1.0, 44, 52, 56, 59],
  [1.0, 49, 53, 56, 59],
  [1.0, 44, 49, 53, 56, true],
  [2.0, 42, 49, 54, 57],

  // Line 5: ri- (2) ker (1) på (1) jor- (1 + 1 mel) den (2)
  [2.0, 42, 47, 51, 57],
  [1.0, 42, 47, 51, 59],
  [1.0, 42, 47, 51, 57],
  [1.0, 47, 51, 54, 57],
  [1.0, 42, 47, 51, 54, true],
  [2.0, 40, 47, 52, 56],

  // Line 6: går (2) vi (1) til (1) pa- (3) ra- (1) dis (2) med (2) sang (4)
  [2.0, 40, 47, 52, 56],
  [1.0, 44, 47, 52, 56],
  [1.0, 40, 49, 52, 56],
  [3.0, 44, 50, 52, 59],
  [1.0, 45, 49, 52, 57],
  [2.0, 47, 47, 52, 56],
  [2.0, 42, 47, 51, 54],
  [4.0, 40, 44, 47, 52],
];

const DEILIG_ER_JORDEN_V2_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  // Line 1 (V2): Ti- (2) der (1) skal (1) kom- (1 + 1 mel) me (2)
  [2.0, 40, 44, 47, 52],
  [1.0, 40, 44, 49, 52],
  [1.0, 40, 44, 49, 52],
  [1.0, 45, 49, 52, 54],
  [1.0, 42, 45, 47, 51, true],
  [2.0, 40, 44, 47, 52],

  // Line 2 (V2): ti- (1) der (1) skal (1) hen- (1) rul- (1 + 1 mel) le (2)
  [1.0, 40, 47, 52, 56],
  [1.0, 40, 47, 52, 56],
  [1.0, 44, 49, 52, 56],
  [1.0, 44, 49, 53, 56],
  [1.0, 45, 49, 54, 57],
  [1.0, 42, 47, 51, 54, true],
  [2.0, 40, 47, 52, 56],

  // Line 3 (V2): slekt (2) skal (1 + 1 mel) føl- (2) ge (1 + 1 mel) slek- (2) ters (2) gang (4)
  [2.0, 40, 47, 52, 59],
  [1.0, 45, 52, 57, 64],
  [1.0, 49, 52, 57, 61, true],
  [2.0, 47, 52, 56, 59],
  [1.0, 47, 51, 54, 57],
  [1.0, 40, 47, 52, 56, true],
  [2.0, 42, 49, 54, 57],
  [2.0, 44, 47, 52, 56],
  [4.0, 47, 47, 51, 54],

  // Line 4 (V2): Ald- (2) ri (1) for- (1) stum- (1 + 1 mel) mer (2)
  [2.0, 44, 52, 56, 59],
  [1.0, 45, 52, 57, 61],
  [1.0, 44, 52, 56, 59],
  [1.0, 49, 53, 56, 59],
  [1.0, 44, 49, 53, 56, true],
  [2.0, 42, 49, 54, 57],

  // Line 5 (V2): to- (2) nen (1) fra (1) him- (1 + 1 mel) len (2)
  [2.0, 42, 47, 51, 57],
  [1.0, 42, 47, 51, 59],
  [1.0, 42, 47, 51, 57],
  [1.0, 47, 51, 54, 57],
  [1.0, 42, 47, 51, 54, true],
  [2.0, 40, 47, 52, 56],

  // Line 6 (V2): i (2) sje- (1) lens (1) gla- (3) de (1) pil- (2) grims- (2) sang (4)
  [2.0, 40, 47, 52, 56],
  [1.0, 44, 47, 52, 56],
  [1.0, 40, 49, 52, 56],
  [3.0, 44, 50, 52, 59],
  [1.0, 45, 49, 52, 57],
  [2.0, 47, 47, 52, 56],
  [2.0, 42, 47, 51, 54],
  [4.0, 40, 44, 47, 52],
];

const DEILIG_ER_JORDEN_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  ...DEILIG_ER_JORDEN_V1_CHORDS,
  ...DEILIG_ER_JORDEN_V2_CHORDS,
];

/**
 * Demo 5: "Loch Lomond" (The Bonnie Banks o' Loch Lomond)
 * 4-part deep Scottish choral ballad in G Major (4/4 time, 132 beats = 94.3s @ 84 BPM).
 * Verses 1 & 2 + Choruses; Lead sits in a rich D3–E4 register (tractLengthScale 1.02).
 * 175 note events across 174 syllables (including a D7sus4 -> D7 melisma on the final "Lo-").
 */
const LOCH_LOMOND_LYRICS = `By yon bon-nie banks and by yon bon-nie braes
Where the sun shines bright on Loch Lo-mond
Where me and my true love were ev-er wont to gae
On the bon-nie bon-nie banks of Loch Lo-mond
Oh ye'll take the high road and I'll take the low road
And I'll be in Scot-land a-fore ye
But me and my true love will nev-er meet a-gain
On the bon-nie bon-nie banks of Loch Lo-mond
'Twas there that we part-ed in yon sha-dy glen
On the steep steep side of Ben Lo-mond
Where in deep pur-ple hue the high-land hills we view
And the sil-ver moon shines bright in the gloam-ing
Oh ye'll take the high road and I'll take the low road
And I'll be in Scot-land a-fore ye
But me and my true love will nev-er meet a-gain
On the bon-nie bon-nie banks of Loch Lo-mond`;

const LOCH_LOMOND_NO_LYRICS = `Ved de fa-gre stren-der og ved grøn-ne fjell
Hvor vår sol står klar ved Loch Lo-mond
Hvor jeg og min kjæ-re så of-te plei-de gå
Ved den fa-gre fa-gre strand ved Loch Lo-mond
Å du tar en høy vei og jeg tar en lav vei
Og jeg når til Skott-land fram før deg
Men jeg og min kjæ-re skal al-dri mø-tes mer
Ved den fa-gre fa-gre strand ved Loch Lo-mond
Det var der vi tok av-skjed i skyg-ge-dal
På den brat-te li ved Ben Lo-mond
Hvor i dyp-blå-e glans de hø-ye fjell vi ser
Og vår må-ne står høyt o-ver Loch Lo-mond
Å du tar en høy vei og jeg tar en lav vei
Og jeg når til Skott-land fram før deg
Men jeg og min kjæ-re skal al-dri mø-tes mer
Ved den fa-gre fa-gre strand ved Loch Lo-mond`;

const LOCH_LOMOND_FINAL_SECTION_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  // Line 1 (11): By (1) yon (1) bon- (.5) nie (.5) banks (1) and (.5) by (.5) yon (1) bon- (.5) nie (.5) braes (1)
  [1.0, 38, 45, 50, 50],
  [1.0, 43, 47, 50, 55],
  [0.5, 43, 47, 50, 55],
  [0.5, 43, 47, 50, 57],
  [1.0, 43, 50, 55, 59],
  [0.5, 42, 50, 54, 57],
  [0.5, 40, 47, 52, 55],
  [1.0, 45, 48, 52, 57],
  [0.5, 45, 48, 52, 57],
  [0.5, 45, 48, 52, 55],
  [1.0, 40, 47, 52, 52],

  // Line 2 (9): Where (.5) the (.5) sun (1) shines (1) bright (1) on (.5) Loch (.5) Lo- (2) mond (1.5)
  [0.5, 38, 45, 50, 50],
  [0.5, 38, 45, 50, 50],
  [1.0, 43, 47, 50, 55],
  [1.0, 40, 47, 52, 55],
  [1.0, 48, 52, 55, 55],
  [0.5, 47, 50, 55, 59],
  [0.5, 43, 50, 55, 62],
  [2.0, 48, 52, 55, 64],
  [1.5, 38, 50, 54, 62],

  // Line 3 (12): Where (.5) me (1) and (.5) my (.5) true (1) love (.5) were (.5) ev- (.5) er (.5) wont (.5) to (.5) gae (1)
  [0.5, 38, 50, 54, 62],
  [1.0, 48, 52, 55, 64],
  [0.5, 48, 52, 55, 64],
  [0.5, 48, 52, 55, 62],
  [1.0, 43, 50, 55, 59],
  [0.5, 43, 50, 55, 59],
  [0.5, 47, 50, 55, 62],
  [0.5, 45, 52, 57, 60],
  [0.5, 47, 50, 55, 59],
  [0.5, 45, 48, 52, 57],
  [0.5, 43, 47, 50, 55],
  [1.0, 40, 47, 52, 52],

  // Line 4 (11): On (.5) the (.5) bon- (.5) nie (.5) bon- (.5) nie (.5) banks (1) of (.5) Loch (.5) Lo- (2) mond (1)
  [0.5, 38, 45, 50, 50],
  [0.5, 40, 47, 52, 52],
  [0.5, 43, 47, 50, 55],
  [0.5, 43, 47, 50, 55],
  [0.5, 43, 50, 55, 59],
  [0.5, 47, 50, 55, 62],
  [1.0, 48, 52, 55, 64],
  [0.5, 43, 50, 55, 62],
  [0.5, 40, 47, 55, 59],
  [2.0, 38, 48, 54, 57],
  [1.0, 43, 47, 50, 55],

  // Line 5 (12): Oh (1) ye'll (1) take (.5) the (.5) high (1) road (.5) and (.5) I'll (1) take (.5) the (.5) low (1) road (.5)
  [1.0, 38, 45, 50, 50],
  [1.0, 43, 47, 50, 55],
  [0.5, 43, 47, 50, 55],
  [0.5, 42, 50, 54, 57],
  [1.0, 40, 47, 55, 59],
  [0.5, 40, 47, 55, 59],
  [0.5, 42, 50, 54, 57],
  [1.0, 48, 52, 55, 55],
  [0.5, 48, 52, 55, 55],
  [0.5, 45, 48, 52, 52],
  [1.0, 43, 47, 50, 50],
  [0.5, 38, 45, 50, 50],

  // Line 6 (9): And (.5) I'll (1) be (.5) in (.5) Scot- (1) land (.5) a- (.5) fore (2) ye (1.5)
  [0.5, 38, 45, 50, 50],
  [1.0, 43, 47, 50, 55],
  [0.5, 43, 47, 50, 55],
  [0.5, 40, 47, 52, 55],
  [1.0, 48, 52, 55, 55],
  [0.5, 47, 50, 55, 59],
  [0.5, 43, 50, 55, 62],
  [2.0, 48, 52, 55, 64],
  [1.5, 38, 50, 54, 62],

  // Line 7 (12): But (.5) me (1) and (.5) my (.5) true (1) love (.5) will (.5) nev- (.5) er (.5) meet (.5) a- (.5) gain (1)
  [0.5, 38, 50, 54, 62],
  [1.0, 48, 52, 55, 64],
  [0.5, 48, 52, 55, 64],
  [0.5, 48, 52, 55, 62],
  [1.0, 43, 50, 55, 59],
  [0.5, 43, 50, 55, 59],
  [0.5, 47, 50, 55, 62],
  [0.5, 45, 52, 57, 60],
  [0.5, 47, 50, 55, 59],
  [0.5, 45, 48, 52, 57],
  [0.5, 43, 47, 50, 55],
  [1.0, 40, 47, 52, 52],

  // Line 8 (11): On (.5) the (.5) bon- (.5) nie (.5) bon- (.5) nie (.5) banks (1) of (.5) Loch (.5) Lo- (1 + 1 mel) mond (4)
  [0.5, 38, 45, 50, 50],
  [0.5, 40, 47, 52, 52],
  [0.5, 43, 47, 50, 55],
  [0.5, 43, 47, 50, 55],
  [0.5, 43, 50, 55, 59],
  [0.5, 47, 50, 55, 62],
  [1.0, 48, 52, 55, 64],
  [0.5, 43, 50, 55, 62],
  [0.5, 40, 47, 55, 59],
  [1.0, 38, 48, 55, 57],
  [1.0, 38, 48, 54, 57, true],
  [4.0, 43, 47, 50, 55],
];

const LOCH_LOMOND_FIRST_SECTION_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  ...LOCH_LOMOND_FINAL_SECTION_CHORDS.slice(0, -3),
  [2.0, 38, 48, 54, 57],
  [1.0, 43, 47, 50, 55],
];

const LOCH_LOMOND_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  ...LOCH_LOMOND_FIRST_SECTION_CHORDS,
  ...LOCH_LOMOND_FINAL_SECTION_CHORDS,
];

/**
 * Demo 6: "The Wild Rover"
 * 4-part lively Irish pub-choir waltz in G Major (3/4 time, 213 beats = 84.1s @ 152 BPM).
 * Authentic melody from MIT John Chambers archive (transposed to G Major), Verses 1 & 2 + Choruses.
 * 142 note events across 140 syllables (including melisma on "er" in Chorus line 8).
 */
const WILD_ROVER_LYRICS = `I've been a wild ro-ver for man-y a year
And I spent all my mon-ey on whis-key and beer
But now I'm re-turn-ing with gold in great store
And I nev-er will play the wild ro-ver no more
And it's no nay nev-er
No nay nev-er no more
Will I play the wild ro-ver
No nev-er no more
I went to an ale-house I used to fre-quent
And I told the land-la-dy my mon-ey was spent
I asked her for cre-dit she an-swered me nay
Such a cus-tom as yours I can have an-y day
And it's no nay nev-er
No nay nev-er no more
Will I play the wild ro-ver
No nev-er no more`;

const WILD_ROVER_NO_LYRICS = `Jeg var en vill van-drer i år et-ter år
Og jeg bruk-te hver kro-ne på whis-key og øl
Men nå er jeg hjem-me med rik-dom og gull
Og jeg blir al-dri mer en vill van-drer i-gjen
Og så nei nei al-dri
Nei nei al-dri i-gjen
Skal jeg bli en vill van-drer
Nei al-dri i-gjen
Jeg gikk på den kro-a jeg kjen-te så vel
Og jeg sa til vår vert at min lom-me var tom
Jeg ba om litt kri-ta hun svar-te meg nei
En så fat-tig en gjest har jeg nok av i dag
Og så nei nei al-dri
Nei nei al-dri i-gjen
Skal jeg bli en vill van-drer
Nei al-dri i-gjen`;

const WILD_ROVER_SECTION_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  // Line 1 (11): I've (1) | been (1.5) a (.5) wild (1) | ro- (1) ver (1) for (1) | man- (.5) y (1.5) a (1) | year (5)
  [1.0, 38, 45, 50, 50],
  [1.5, 43, 47, 50, 55],
  [0.5, 43, 47, 50, 57],
  [1.0, 43, 47, 50, 55],
  [1.0, 40, 47, 52, 52],
  [1.0, 43, 47, 50, 50],
  [1.0, 43, 50, 55, 59],
  [0.5, 43, 50, 55, 59],
  [1.5, 42, 50, 54, 57],
  [1.0, 43, 50, 55, 59],
  [5.0, 48, 52, 55, 60],

  // Line 2 (12): And (.5) I (.5) | spent (1) all (1) my (1) | mon- (1) ey (1) on (1) | whis- (1) key (1.5) and (.5) | beer (5)
  [0.5, 47, 50, 55, 59],
  [0.5, 48, 52, 55, 60],
  [1.0, 43, 50, 55, 62],
  [1.0, 43, 50, 55, 59],
  [1.0, 43, 50, 55, 62],
  [1.0, 38, 48, 54, 60],
  [1.0, 38, 48, 54, 57],
  [1.0, 38, 48, 50, 54],
  [1.0, 38, 45, 50, 50],
  [1.5, 43, 50, 55, 59],
  [0.5, 38, 48, 54, 57],
  [5.0, 43, 47, 50, 55],

  // Line 3 (11): But (1) | now (1.5) I'm (.5) re- (1) | turn- (1) ing (1) with (1) | gold (.5) in (1.5) great (1) | store (5)
  [1.0, 38, 45, 50, 50],
  [1.5, 43, 47, 50, 55],
  [0.5, 43, 47, 50, 57],
  [1.0, 43, 47, 50, 55],
  [1.0, 40, 47, 52, 52],
  [1.0, 43, 47, 50, 50],
  [1.0, 43, 50, 55, 59],
  [0.5, 43, 50, 55, 59],
  [1.5, 42, 50, 54, 57],
  [1.0, 43, 50, 55, 59],
  [5.0, 48, 52, 55, 60],

  // Line 4 (12): And (.5) I (.5) | nev- (1) er (1) will (1) | play (1) the (1) wild (1) | ro- (1) ver (1.5) no (.5) | more (4)
  [0.5, 47, 50, 55, 59],
  [0.5, 48, 52, 55, 60],
  [1.0, 43, 50, 55, 62],
  [1.0, 43, 50, 55, 59],
  [1.0, 43, 50, 55, 62],
  [1.0, 38, 48, 54, 60],
  [1.0, 38, 48, 54, 57],
  [1.0, 38, 48, 50, 54],
  [1.0, 38, 45, 50, 50],
  [1.5, 43, 50, 55, 59],
  [0.5, 38, 48, 54, 57],
  [4.0, 43, 47, 50, 55],

  // Line 5 (6): And (1) it's (1) | no (3) | nay (3) | nev- (1) er (2)
  [1.0, 42, 45, 50, 54],
  [1.0, 43, 47, 50, 55],
  [3.0, 38, 45, 54, 57],
  [3.0, 38, 48, 54, 57],
  [1.0, 38, 45, 50, 54],
  [2.0, 38, 45, 50, 50],

  // Line 6 (6): No (1) nay (1) nev- (1) | er (2) no (1) | more (4)
  [1.0, 43, 47, 50, 50],
  [1.0, 43, 50, 55, 59],
  [1.0, 43, 50, 55, 59],
  [2.0, 42, 50, 54, 57],
  [1.0, 43, 50, 55, 59],
  [4.0, 48, 52, 55, 60],

  // Line 7 (7): Will (1) I (1) | play (4) the (1) wild (1) | ro- (1) ver (4)
  [1.0, 47, 50, 55, 59],
  [1.0, 48, 52, 55, 60],
  [4.0, 43, 50, 55, 62],
  [1.0, 43, 50, 55, 59],
  [1.0, 43, 47, 50, 55],
  [1.0, 42, 45, 50, 54],
  [4.0, 40, 43, 48, 52],

  // Line 8 (5, 6 notes w/ melisma on er): no (1) | nev- (1) er (2 + 2 mel) no (1) | more (5)
  [1.0, 40, 43, 48, 52],
  [1.0, 43, 47, 50, 50],
  [2.0, 43, 50, 55, 59],
  [2.0, 38, 50, 54, 59, true],
  [1.0, 38, 48, 54, 57],
  [5.0, 43, 47, 50, 55],
];

const WILD_ROVER_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  ...WILD_ROVER_SECTION_CHORDS,
  ...WILD_ROVER_SECTION_CHORDS.slice(0, -1),
  [6.0, 43, 47, 50, 55],
];

/**
 * Demo 7: "The Parting Glass"
 * 5-voice deep Irish/Scottish minor choir (with Sub-Bass) in E Minor (4/4 time, 135 beats = 92.0s @ 88 BPM).
 * Authentic traditional melody from Henrik Norbeck archive (hn-song-39), Verse 1 + Verse 2 = 132 syllables (169 pitched notes).
 */
const PARTING_GLASS_LYRICS = `Of all the mon-ey that e'er I spent
I spent it in good com-pa-ny
And all the harm that e'er I've done
A-las it was to none but me
And all I've done for want of wit
To mem-ry now I can't re-call
So fill to me the part-ing glass
Good-night and joy be with you all

Of all the com-rades that e'er I had
They're sor-ry for my go-ing a-way
And all the sweet-hearts that e'er I had
They'd wish me one more day to stay
But since it falls un-to my lot
That I should rise and you should not
I'll gent-ly rise and soft-ly call
Good-night and joy be with you all`;

const PARTING_GLASS_NO_LYRICS = `Av al-le pen-ger jeg har brukt opp
Jeg bruk-te dem i go-de lag
Og all den ska-de jeg har gjort
Den ram-met in-gen enn meg selv
Og alt jeg gjor-de u-ten vett
Det hus-ker jeg ei nå i kveld
Så fyll mitt av-skjeds-glass på nytt
God natt og gle-de med hver venn

Av al-le ven-ner jeg har kjent her
De sør-ger o-ver at jeg drar bort
Og al-le kjæ-re som jeg har møtt
De øns-ker meg en dag til her
Men si-den det har falt på meg
At jeg må gå og du blir her
Så rei-ser jeg meg stil-le nå
God natt og gle-de med hver venn`;

// 5-voice chord format: [durationBeats, subBass, bass, baritone, tenor, lead, melisma?]
const PARTING_GLASS_L1_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // 9 syl, 11 notes: Of[BA] all[G2] the[E2] mon-[E] ey[E] that[DE] e'er[G2] I[G2] spent[A4]
  [0.5, 40, 47, 52, 55, 59],
  [0.5, 40, 47, 52, 54, 57, true],
  [1.0, 40, 47, 52, 55, 55],
  [1.0, 40, 47, 47, 52, 52],
  [0.5, 40, 47, 47, 52, 52],
  [0.5, 36, 48, 52, 52, 52],
  [0.5, 38, 45, 50, 50, 50],
  [0.5, 38, 45, 50, 50, 52, true],
  [1.0, 43, 47, 50, 55, 55],
  [1.0, 43, 47, 50, 55, 55],
  [2.0, 33, 45, 52, 55, 57],
];

const PARTING_GLASS_L3_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // 8 syl, 10 notes: And[BA] all[G2] the[E2] harm[E2] that[DE] e'er[G2] I've[G2] done[A4]
  [0.5, 40, 47, 52, 55, 59],
  [0.5, 40, 47, 52, 54, 57, true],
  [1.0, 40, 47, 52, 55, 55],
  [1.0, 40, 47, 47, 52, 52],
  [1.0, 40, 47, 47, 52, 52],
  [0.5, 38, 45, 50, 50, 50],
  [0.5, 38, 45, 50, 50, 52, true],
  [1.0, 43, 47, 50, 55, 55],
  [1.0, 43, 47, 50, 55, 55],
  [2.0, 33, 45, 52, 55, 57],
];

const PARTING_GLASS_L4_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // 8 syl, 10 notes + rest: A-[G] las[A] it[B2] was[e2] to[dB] none[AB] but[G2] me[E5]
  [0.5, 43, 47, 50, 55, 55],
  [0.5, 38, 45, 50, 54, 57],
  [1.0, 40, 47, 52, 55, 59],
  [1.0, 36, 48, 52, 55, 64],
  [0.5, 43, 47, 50, 59, 62],
  [0.5, 43, 47, 50, 55, 59, true],
  [0.5, 38, 45, 50, 54, 57],
  [0.5, 35, 47, 51, 54, 59, true],
  [1.0, 43, 47, 50, 55, 55],
  [2.5, 40, 47, 52, 52, 52],
  [0.5, 0, 0, 0, 0, 0],
];

const PARTING_GLASS_L5_L6_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Line 5 (8 syl, 12 notes + rest): And[B2] all[dB] I've[de] done[d3] for[e] want[dB] of[de] wit[d3]
  [1.0, 40, 47, 52, 55, 59],
  [0.5, 43, 47, 50, 55, 62],
  [0.5, 43, 47, 50, 55, 59, true],
  [0.5, 43, 47, 50, 55, 62],
  [0.5, 36, 48, 52, 55, 64, true],
  [1.5, 43, 47, 50, 55, 62],
  [0.5, 36, 48, 52, 55, 64],
  [0.5, 43, 47, 50, 55, 62],
  [0.5, 43, 47, 50, 55, 59, true],
  [0.5, 43, 47, 50, 55, 62],
  [0.5, 36, 48, 52, 55, 64, true],
  [1.5, 38, 45, 50, 54, 62],
  [0.5, 0, 0, 0, 0, 0],

  // Line 6 (8 syl, 10 notes + rest): To[A] mem-[B] ry[c2] now[cB] I[A2] can't[GA] re-[B2] call[D5]
  [0.5, 38, 45, 50, 54, 57],
  [0.5, 40, 47, 52, 55, 59],
  [1.0, 36, 48, 52, 55, 60],
  [0.5, 36, 48, 52, 55, 60],
  [0.5, 43, 47, 50, 55, 59, true],
  [1.0, 33, 45, 52, 55, 57],
  [0.5, 43, 47, 50, 55, 55],
  [0.5, 38, 45, 50, 54, 57, true],
  [1.0, 43, 47, 50, 55, 59],
  [2.5, 38, 45, 45, 50, 50],
  [0.5, 0, 0, 0, 0, 0],
];

const PARTING_GLASS_V1_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...PARTING_GLASS_L1_CHORDS,
  // Line 2 (8 syl, 11 notes + rest): I[G] spent[A] it[B2] in[Bc] good[BA] com-[GA] pa-[B2] ny[D5]
  [0.5, 43, 47, 50, 55, 55],
  [0.5, 38, 45, 50, 54, 57],
  [1.0, 40, 47, 52, 55, 59],
  [0.5, 40, 47, 52, 55, 59],
  [0.5, 36, 48, 52, 55, 60, true],
  [0.5, 43, 47, 50, 55, 59],
  [0.5, 38, 45, 50, 54, 57, true],
  [0.5, 43, 47, 50, 55, 55],
  [0.5, 38, 45, 50, 54, 57, true],
  [1.0, 43, 47, 50, 55, 59],
  [2.5, 38, 45, 45, 50, 50],
  [0.5, 0, 0, 0, 0, 0],
  ...PARTING_GLASS_L3_CHORDS,
  ...PARTING_GLASS_L4_CHORDS,
  ...PARTING_GLASS_L5_L6_CHORDS,
  ...PARTING_GLASS_L3_CHORDS,
  ...PARTING_GLASS_L4_CHORDS,
  [1.0, 0, 0, 0, 0, 0],
];

const PARTING_GLASS_V2_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...PARTING_GLASS_L1_CHORDS,
  // Line 2 (9 syl, 11 notes + rest): They're[G] sor-[A] ry[B2] for[Bc] my[BA] go-[G] ing[A] a-[B2] way[D5]
  [0.5, 43, 47, 50, 55, 55],
  [0.5, 38, 45, 50, 54, 57],
  [1.0, 40, 47, 52, 55, 59],
  [0.5, 40, 47, 52, 55, 59],
  [0.5, 36, 48, 52, 55, 60, true],
  [0.5, 43, 47, 50, 55, 59],
  [0.5, 38, 45, 50, 54, 57, true],
  [0.5, 43, 47, 50, 55, 55],
  [0.5, 38, 45, 50, 54, 57],
  [1.0, 43, 47, 50, 55, 59],
  [2.5, 38, 45, 45, 50, 50],
  [0.5, 0, 0, 0, 0, 0],
  ...PARTING_GLASS_L1_CHORDS,
  ...PARTING_GLASS_L4_CHORDS,
  ...PARTING_GLASS_L5_L6_CHORDS,
  ...PARTING_GLASS_L3_CHORDS,
  ...PARTING_GLASS_L4_CHORDS.slice(0, -2),
  [4.0, 40, 47, 52, 52, 52],
];

const PARTING_GLASS_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...PARTING_GLASS_V1_CHORDS,
  ...PARTING_GLASS_V2_CHORDS,
];

/**
 * Demo 8: "Leave Her, Johnny"
 * 4-voice traditional sea shanty choir in F Major (4/4 time, 128.5 beats = 68.8s @ 112 BPM).
 * Authentic traditional melody from Henrik Norbeck archive (hn-song-211, transposed to F Major).
 * Verse 1 + Chorus 1 + Verse 2 + Chorus 2 = 132 syllable-matched chord events (136 pitched notes).
 */
const LEAVE_HER_JOHNNY_LYRICS = `Oh the times were hard and the wa-ges low
Leave her John-ny leave her
And I'll pack my bag and I'll go be-low
And it's time for us to leave her
Leave her John-ny leave her
Oh leave her John-ny leave her
For the voy-age is done and the winds don't blow
And it's time for us to leave her

Oh I thought I heard our old cap-tain say
Leave her John-ny leave her
That to-mor-row morn you will get your pay
And it's time for us to leave her
Leave her John-ny leave her
Oh leave her John-ny leave her
For the voy-age is done and the winds don't blow
And it's time for us to leave her`;

const LEAVE_HER_JOHNNY_NO_LYRICS = `Å vår tid var hard og vår hy-re lav
La hen-ne John-ny gå
Og jeg pak-ker sek-ken og går i land
Det er tid for oss å gå nå
La hen-ne John-ny gå
Å la hen-ne John-ny gå
For vår rei-se er endt og vår vind står still
Det er tid for oss å gå nå

Å jeg hør-te gam-le kap-tei-nen sa
La hen-ne John-ny gå
At i mor-gen tid-lig du får din lønn
Det er tid for oss å gå nå
La hen-ne John-ny gå
Å la hen-ne John-ny gå
For vår rei-se er endt og vår vind står still
Det er tid for oss å gå nå`;

const LEAVE_HER_JOHNNY_SECTION_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  // Verse L1 (10 syl): Oh the | times were hard and the wa-ges low
  [0.5, 41, 45, 48, 53],
  [0.5, 36, 48, 52, 55],
  [1.0, 41, 48, 53, 57],
  [1.0, 41, 48, 53, 57],
  [1.0, 41, 48, 53, 57],
  [0.5, 41, 45, 48, 53],
  [0.5, 36, 48, 52, 55],
  [1.0, 41, 48, 53, 57],
  [1.0, 36, 46, 52, 55],
  [2.0, 41, 45, 48, 53],

  // Refrain 1 (6 syl): Leave her John-ny | leave her
  [1.5, 36, 48, 52, 55],
  [0.5, 36, 48, 52, 55],
  [1.5, 36, 46, 52, 55],
  [0.5, 36, 46, 52, 53],
  [1.0, 41, 48, 53, 57],
  [2.0, 41, 48, 53, 60],

  // Verse L2 (10 syl): And I'll | pack my bag and I'll go be-low
  [0.5, 41, 53, 57, 65],
  [0.5, 48, 52, 55, 64],
  [1.0, 46, 53, 58, 62],
  [1.0, 46, 53, 58, 62],
  [1.0, 41, 48, 57, 60],
  [0.5, 41, 48, 53, 57],
  [0.5, 41, 48, 53, 57],
  [1.0, 43, 50, 55, 58],
  [1.0, 36, 48, 52, 55],
  [1.0, 41, 48, 53, 57],

  // Refrain 2 (8 syl): And it's | time for us to leave her (+ rest)
  [0.5, 41, 45, 48, 53],
  [0.5, 36, 48, 52, 55],
  [1.5, 41, 48, 53, 57],
  [0.5, 41, 48, 53, 57],
  [1.5, 41, 48, 53, 57],
  [0.5, 36, 48, 52, 55],
  [1.0, 36, 46, 52, 55],
  [2.5, 41, 45, 48, 53],
  [0.5, 0, 0, 0, 0],

  // Chorus L1 (6 syl, 7 notes): Leave her John-ny | leave [mel] her
  [1.5, 36, 48, 52, 55],
  [0.5, 36, 48, 52, 55],
  [1.5, 36, 46, 52, 55],
  [0.5, 36, 46, 52, 53],
  [0.5, 41, 48, 53, 57],
  [0.5, 41, 48, 57, 60, true],
  [2.0, 41, 48, 57, 60],

  // Chorus L2 (7 syl, 8 notes): Oh [mel] | leave her John-ny leave her
  [0.5, 41, 53, 57, 65],
  [0.5, 48, 52, 55, 64, true],
  [1.5, 46, 53, 58, 62],
  [0.5, 46, 53, 58, 62],
  [1.5, 46, 53, 58, 62],
  [0.5, 41, 48, 57, 60],
  [1.0, 41, 48, 57, 60],
  [2.0, 41, 48, 53, 57],

  // Chorus L3 (11 syl): For the | voy-age is done and the winds don't blow
  [0.5, 41, 53, 57, 65],
  [0.5, 48, 52, 55, 64],
  [0.5, 46, 53, 58, 62],
  [0.5, 46, 53, 58, 62],
  [1.0, 46, 53, 58, 62],
  [1.0, 41, 48, 57, 60],
  [0.5, 41, 48, 53, 57],
  [0.5, 41, 48, 53, 57],
  [1.0, 43, 50, 55, 58],
  [1.0, 36, 48, 52, 55],
  [1.0, 41, 48, 53, 57],

  // Chorus L4 (8 syl): And it's | time for us to leave her (+ rest)
  [0.5, 41, 45, 48, 53],
  [0.5, 36, 48, 52, 55],
  [1.5, 41, 48, 53, 57],
  [0.5, 41, 48, 53, 57],
  [1.5, 41, 48, 53, 57],
  [0.5, 36, 48, 52, 55],
  [1.0, 36, 46, 52, 55],
  [2.5, 41, 45, 48, 53],
  [0.5, 0, 0, 0, 0],
];

const LEAVE_HER_JOHNNY_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  ...LEAVE_HER_JOHNNY_SECTION_CHORDS,
  ...LEAVE_HER_JOHNNY_SECTION_CHORDS.slice(0, -2),
  [3.5, 41, 45, 48, 53],
];

/**
 * Demo 9: "Shenandoah"
 * 5-voice American folk choir (with Sub-Bass) in G Major (4/4 time, 71.0 beats = 71.0s @ 60 BPM).
 * Authentic traditional melody from MIT John Chambers archive (Shenandoah.abc, transposed to G Major).
 * Verse 1 + Verse 2 = 74 syllable-matched chord events (78 pitched notes).
 */
const SHENANDOAH_LYRICS = `Oh Shen-an-doah I long to hear you
A-way you roll-ing ri-ver
Oh Shen-an-doah I long to hear you
A-way we're bound a-way cross the wide Mis-sou-ri

Oh Shen-an-doah I love your daugh-ter
A-way you roll-ing ri-ver
For her I'd cross your roll-ing wa-ter
A-way we're bound a-way cross the wide Mis-sou-ri`;

const SHENANDOAH_NO_LYRICS = `Å Shen-an-doah jeg leng-ter hjem nå
Av sted du sto-re el-va
Å Shen-an-doah jeg hø-rer deg nå
Av sted vi må av sted o-ver bred Mis-sou-ri

Å Shen-an-doah jeg els-ker hen-ne
Av sted du sto-re el-va
For hen-ne krys-ser jeg din bøl-ge
Av sted vi må av sted o-ver bred Mis-sou-ri`;

// 5-voice chord format: [durationBeats, subBass, bass, baritone, tenor, lead, melisma?]
const SHENANDOAH_VERSE_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Phrase 1 (9 syl): Oh | Shen-an-doah I long to hear you
  [1.0, 38, 43, 47, 50, 50],
  [0.5, 38, 43, 47, 50, 55],
  [0.5, 38, 43, 47, 50, 55],
  [1.5, 38, 43, 47, 50, 55],
  [0.5, 33, 45, 48, 52, 57],
  [0.5, 38, 43, 50, 55, 59],
  [0.5, 36, 48, 52, 55, 60],
  [0.5, 36, 48, 52, 55, 64],
  [1.5, 38, 43, 50, 55, 62],

  // Phrase 2 (7 syl, 8 notes w/ melisma): A- [mel] | way you roll-ing ri-ver (+ rest)
  [0.5, 36, 48, 55, 60, 67],
  [0.5, 38, 45, 54, 62, 66, true],
  [1.5, 36, 48, 55, 60, 64],
  [0.5, 38, 47, 55, 59, 62],
  [0.5, 36, 48, 55, 60, 64],
  [0.5, 38, 45, 54, 60, 62],
  [0.5, 38, 43, 50, 55, 59],
  [2.0, 38, 43, 50, 55, 62],
  [0.5, 0, 0, 0, 0, 0],

  // Phrase 3 (9 syl): Oh | Shen-an-doah I long to hear you
  [1.0, 38, 42, 50, 57, 62],
  [0.5, 40, 47, 52, 55, 64],
  [0.5, 40, 47, 52, 55, 64],
  [1.5, 40, 47, 52, 55, 64],
  [0.5, 35, 47, 50, 54, 59],
  [0.5, 40, 47, 55, 59, 62],
  [0.5, 35, 47, 50, 54, 59],
  [0.5, 38, 45, 50, 54, 57],
  [1.5, 40, 47, 52, 55, 55],

  // Phrase 4 (12 syl, 13 notes w/ melisma): A- [mel] | way we're bound a-way cross the wide Mis-sou-ri (+ rest)
  [0.5, 38, 43, 47, 50, 55],
  [0.5, 38, 45, 50, 54, 57, true],
  [1.5, 38, 43, 50, 55, 59],
  [0.5, 38, 45, 50, 54, 57],
  [0.75, 38, 43, 50, 55, 59],
  [0.25, 36, 48, 52, 55, 64],
  [3.0, 38, 47, 50, 55, 62],
  [0.75, 38, 43, 47, 50, 55],
  [0.25, 38, 45, 50, 54, 57],
  [1.5, 36, 48, 52, 55, 59],
  [0.5, 38, 45, 50, 54, 57],
  [1.0, 38, 45, 50, 54, 57],
  [2.5, 38, 43, 47, 50, 55],
  [0.5, 0, 0, 0, 0, 0],
];

const SHENANDOAH_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...SHENANDOAH_VERSE_CHORDS,
  ...SHENANDOAH_VERSE_CHORDS.slice(0, -2),
  [4.0, 38, 43, 47, 50, 55],
];

/**
 * Demo 10: "Whiskey in the Jar"
 * 4-voice Irish traditional pub choir in D Major (4/4 time, 146.5 beats = 84.5s @ 104 BPM).
 * Authentic traditional melody from Henrik Norbeck archive (hn-song-50 — The Dubliners / The High Kings).
 * 3 Verses + 3 Choruses = 255 syllable-matched chord events.
 */
const WHISKEY_IN_THE_JAR_LYRICS = `As I was go-ing o-ver the far famed Ker-ry moun-tains
I met with Cap-tain Far-rell and his mon-ey he was count-ing
I first pro-duced my pis-tol and then pro-duced my ra-pier
Say-ing stand and de-li-ver for I am your bold de-cei-ver
Mush-a ring dum-a doo dum-a da
Whack for my dad-dy o
Whack for my dad-dy o
There's whis-key in the jar

I count-ed out his mon-ey it made a pret-ty pen-ny
I put it in my poc-ket and I took it home to Jen-ny
She sighed and swore she ne-ver would ev-er more de-ceive me
But the de-vil take the wo-men for they ne-ver are ea-sy
Mush-a ring dum-a doo dum-a da
Whack for my dad-dy o
Whack for my dad-dy o
There's whis-key in the jar

I went up to my cham-ber all for to take a slum-ber
I dreamt of gold and je-wels and for sure it was no won-der
For Jen-ny drew my char-ges and filled them up with wa-ter
And sent for Cap-tain Far-rell to be rea-dy for the slaugh-ter
Mush-a ring dum-a doo dum-a da
Whack for my dad-dy o
Whack for my dad-dy o
There's whis-key in the jar`;

const WHISKEY_IN_THE_JAR_NO_LYRICS = `Da jeg vand-ret o-ver det sto-re Ker-ry fjel-let nå
Så møt-te jeg kap-tein Far-rell der han sat og tal-te gull
Først så trakk jeg pis-to-len og så trakk jeg ut mitt sverd
Jeg rop-te stå helt stil-le nå for jeg tar gul-let i kveld
Mush-a ring dum-a doo dum-a da
Hei for min far i dag
Hei for min far i dag
Vi har whis-key på fat

Jeg tal-te opp hans pen-ger og det ble en vak-ker skatt
Jeg la dem ned i lom-men min og gikk så hjem til Jen-ny
Hun suk-ket og hun lov-te hun vil ald-ri svi-ke meg
Men in-gen må vel sto-le på et hjer-te fullt av svik nå
Mush-a ring dum-a doo dum-a da
Hei for min far i dag
Hei for min far i dag
Vi har whis-key på fat

Jeg gikk meg opp på rom-met mitt for der å ta en blund
Jeg drøm-te om bå-de gull og sølv og det var ik-ke rart
Men Jen-ny tøm-te krutt og fyl-te vann i mitt ge-vær
Og send-te bud på kap-tein Far-rell midt i mør-ke nat-ta
Mush-a ring dum-a doo dum-a da
Hei for min far i dag
Hei for min far i dag
Vi har whis-key på fat`;

const WHISKEY_IN_THE_JAR_SECTION_CHORDS: Array<[number, number, number, number, number]> = [
  // Line 1 (14 syl): As I was go-ing o-ver the far famed Ker-ry moun-tains
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 45, 50, 57],
  [0.5, 43, 47, 50, 59],
  [0.5, 38, 45, 50, 57],
  [1.0, 38, 45, 50, 54],
  [0.5, 38, 45, 50, 57],
  [0.5, 47, 50, 54, 59],
  [0.5, 47, 50, 54, 59],
  [0.5, 47, 50, 54, 59],
  [0.5, 45, 49, 52, 61],
  [0.5, 47, 50, 54, 59],
  [1.0, 47, 50, 54, 54],

  // Line 2 (15 syl): I met with Cap-tain Far-rell and his mon-ey he was count-ing
  [0.5, 45, 49, 52, 57],
  [0.5, 43, 47, 50, 59],
  [0.5, 43, 47, 50, 59],
  [0.5, 43, 47, 50, 59],
  [0.5, 45, 49, 52, 61],
  [0.5, 43, 50, 55, 62],
  [0.5, 43, 50, 55, 62],
  [0.5, 45, 52, 57, 61],
  [0.5, 43, 47, 50, 59],
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 50, 54, 62],
  [0.5, 45, 52, 57, 61],
  [0.5, 43, 47, 50, 59],
  [1.0, 45, 49, 52, 57],

  // Line 3 (14 syl): I first pro-duced my pis-tol and then pro-duced my ra-pier
  [0.5, 38, 45, 50, 54],
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 45, 50, 57],
  [0.5, 43, 47, 50, 59],
  [0.5, 38, 45, 50, 57],
  [1.0, 38, 45, 50, 54],
  [0.5, 38, 45, 50, 57],
  [0.5, 47, 50, 54, 59],
  [0.5, 47, 50, 54, 59],
  [0.5, 47, 50, 54, 59],
  [0.5, 45, 49, 52, 61],
  [0.5, 47, 50, 54, 59],
  [1.0, 47, 50, 54, 54],

  // Line 4 (15 syl): Say-ing stand and de-li-ver for I am your bold de-cei-ver
  [0.5, 45, 49, 52, 57],
  [0.5, 43, 47, 50, 59],
  [0.5, 43, 47, 50, 59],
  [0.5, 43, 47, 50, 59],
  [0.5, 45, 49, 52, 61],
  [0.5, 43, 50, 55, 62],
  [0.5, 43, 50, 55, 62],
  [0.5, 45, 52, 57, 61],
  [0.5, 43, 47, 50, 59],
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 50, 54, 62],
  [0.5, 45, 52, 57, 61],
  [0.5, 43, 47, 50, 59],
  [0.5, 45, 49, 52, 57],

  // Chorus L1 (9 syl): Mush-a ring dum-a doo dum-a da
  [0.5, 38, 45, 50, 54],
  [0.5, 45, 49, 52, 57],
  [0.5, 45, 49, 52, 52],
  [0.25, 45, 49, 52, 52],
  [0.25, 45, 49, 52, 52],
  [0.5, 45, 49, 52, 52],
  [0.25, 45, 49, 52, 52],
  [0.25, 45, 49, 52, 52],
  [2.0, 45, 49, 52, 52],

  // Chorus L2 (6 syl): Whack for my dad-dy o
  [0.5, 0, 0, 0, 0],
  [0.5, 38, 45, 50, 54],
  [0.75, 38, 45, 50, 54],
  [0.25, 45, 49, 52, 52],
  [0.5, 38, 45, 50, 54],
  [0.5, 43, 47, 50, 55],
  [1.0, 38, 45, 50, 57],

  // Chorus L3 (6 syl): Whack for my dad-dy o
  [0.5, 0, 0, 0, 0],
  [0.5, 43, 47, 50, 59],
  [0.75, 43, 47, 50, 59],
  [0.25, 45, 49, 52, 57],
  [0.5, 43, 47, 50, 59],
  [0.5, 45, 49, 52, 61],
  [0.5, 43, 50, 55, 62],

  // Chorus L4 (6 syl): There's whis-key in the jar (+ rest)
  [0.5, 43, 47, 50, 59],
  [0.5, 38, 45, 50, 57],
  [0.5, 38, 45, 50, 54],
  [0.5, 45, 49, 52, 52],
  [0.5, 45, 49, 52, 54],
  [1.5, 38, 45, 50, 50],
  [0.5, 0, 0, 0, 0],
];

const WHISKEY_IN_THE_JAR_CHORDS: Array<[number, number, number, number, number]> = [
  ...WHISKEY_IN_THE_JAR_SECTION_CHORDS,
  ...WHISKEY_IN_THE_JAR_SECTION_CHORDS,
  ...WHISKEY_IN_THE_JAR_SECTION_CHORDS.slice(0, -2),
  [3.0, 38, 45, 50, 50],
];

/**
 * Demo 11: "Greensleeves"
 * 5-voice English minor folk choir (with Sub-Bass) in G Minor (6/8 time, 96.5 beats = 74.2s @ 78 BPM).
 * Authentic traditional melody from The Session (#1598 Setting 1, transposed to G Minor).
 * Verse 1 + Chorus 1 + Verse 2 + Chorus 2 = 122 syllable-matched chord events (140 pitched notes).
 */
const GREENSLEEVES_LYRICS = `A-las my love you do me wrong
To cast me off dis-cour-teous-ly
And I have loved you oh so long
De-light-ing in your com-pa-ny
Green-sleeves was all my joy
And Green-sleeves was my own de-light
Green-sleeves was my heart of gold
And who but my la-dy Green-sleeves

I have been rea-dy at your hand
To grant what-ev-er you would crave
I have both wa-gered life and land
Your love and good will for to have
Green-sleeves was all my joy
And Green-sleeves was my own de-light
Green-sleeves was my heart of gold
And who but my la-dy Green-sleeves`;

const GREENSLEEVES_NO_LYRICS = `Å kjæ-re du gjør meg så vondt
Når du vil sen-de meg så bort
Jeg els-ket deg i man-ge år
Og fant all gle-de ved din hånd
Green-sleeves var all min fryd
Og Green-sleeves var min e-gen lyst
Green-sleeves var mitt hjer-te gull
Og hvem enn min kjæ-re Green-sleeves

Jeg stod så re-de ved din hånd
Å gi deg alt du bad meg om
Jeg vå-get bå-de liv og land
For kjær-lig-het og tro-skap din
Green-sleeves var all min fryd
Og Green-sleeves var min e-gen lyst
Green-sleeves var mitt hjer-te gull
Og hvem enn min kjæ-re Green-sleeves`;

// 5-voice chord format: [durationBeats, subBass, bass, baritone, tenor, lead, melisma?]
const GREENSLEEVES_V_L1_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // 8 syl, 10 notes (2 melismas): A-las my love [mel] you do me wrong [mel]
  [0.5, 38, 43, 50, 55, 55],
  [1.0, 38, 43, 50, 55, 58],
  [0.5, 36, 48, 51, 55, 60],
  [0.75, 34, 46, 53, 58, 62],
  [0.25, 36, 48, 51, 58, 63, true],
  [0.5, 34, 46, 53, 58, 62],
  [1.0, 41, 48, 53, 57, 60],
  [0.5, 41, 48, 53, 57, 57],
  [0.75, 41, 45, 48, 53, 53],
  [0.25, 38, 45, 50, 53, 55, true],
];

const GREENSLEEVES_V_L2_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // 8 syl, 9 notes (1 melisma): To cast me off [mel] dis-cour-teous-ly
  [0.5, 41, 45, 48, 53, 57],
  [1.0, 38, 43, 50, 55, 58],
  [0.5, 38, 43, 50, 55, 55],
  [0.75, 38, 43, 50, 55, 55],
  [0.25, 38, 45, 50, 54, 54, true],
  [0.5, 38, 43, 50, 55, 55],
  [1.0, 38, 45, 50, 54, 57],
  [0.5, 38, 45, 50, 54, 54],
  [1.0, 38, 42, 45, 50, 50],
];

const GREENSLEEVES_L4_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // 8 syl, 8 notes + rest: De-light-ing in your com-pa-ny / And who but my la-dy Green-sleeves
  [0.5, 41, 45, 48, 53, 57],
  [0.75, 38, 43, 50, 55, 58],
  [0.25, 38, 45, 50, 54, 57],
  [0.5, 38, 43, 50, 55, 55],
  [0.75, 38, 45, 50, 54, 54],
  [0.25, 38, 45, 50, 52, 52],
  [0.5, 38, 45, 50, 54, 54],
  [2.5, 38, 43, 50, 55, 55],
  [0.5, 0, 0, 0, 0, 0],
];

const GREENSLEEVES_SECTION_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...GREENSLEEVES_V_L1_CHORDS,
  ...GREENSLEEVES_V_L2_CHORDS,
  ...GREENSLEEVES_V_L1_CHORDS,
  ...GREENSLEEVES_L4_CHORDS,

  // Chorus L1 (6 syl, 8 notes w/ 2 melismas): Green-sleeves [mel] was all my joy [mel]
  [1.5, 34, 46, 53, 58, 65],
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 36, 48, 55, 60, 64, true],
  [0.5, 34, 46, 53, 58, 62],
  [1.0, 41, 48, 53, 57, 60],
  [0.5, 41, 48, 53, 57, 57],
  [0.75, 41, 45, 48, 53, 53],
  [0.25, 38, 45, 50, 53, 55, true],

  // Chorus L2 (8 syl, 9 notes w/ 1 melisma): And Green-sleeves was [mel] my own de-light
  ...GREENSLEEVES_V_L2_CHORDS.slice(0, -1),
  [1.5, 38, 42, 45, 50, 50],

  // Chorus L3 (7 syl, 8 notes w/ 1 melisma): Green-sleeves was my heart of gold [mel]
  [1.5, 34, 46, 53, 58, 65],
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 36, 48, 55, 60, 64],
  [0.5, 34, 46, 53, 58, 62],
  [1.0, 41, 48, 53, 57, 60],
  [0.5, 41, 48, 53, 57, 57],
  [0.75, 41, 45, 48, 53, 53],
  [0.25, 38, 45, 50, 53, 55, true],

  // Chorus L4 (8 syl, 8 notes + rest): And who but my la-dy Green-sleeves
  ...GREENSLEEVES_L4_CHORDS,
];

const GREENSLEEVES_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...GREENSLEEVES_SECTION_CHORDS,
  ...GREENSLEEVES_SECTION_CHORDS.slice(0, -2),
  [3.5, 38, 43, 50, 55, 55],
];

/**
 * Demo 12: "Hvem kan seile foruten vind" (Vem kan segla förutan vind)
 * 5-voice deep Nordic minor choir (with Sub-Bass) in G Minor (3/4 time, 144 beats = 77.1s @ 112 BPM).
 * Verse 1 + Verse 2 + Verse 1 Reprise = 90 syllable-matched chord events.
 */
const VEM_KAN_SEGLA_LYRICS = `Who can sail with-out a-ny wind,
Who can row with-out an oar?
Who can part from their dear-est friend
With-out cry-ing bit-ter tears?

I can sail with-out a-ny wind,
I can row with-out an oar,
Yet not part from my dear-est friend
With-out cry-ing bit-ter tears.

Who can sail with-out a-ny wind,
Who can row with-out an oar?
Who can part from their dear-est friend
With-out cry-ing bit-ter tears?`;

const VEM_KAN_SEGLA_NO_LYRICS = `Hvem kan sei-le for-u-ten vind,
hvem kan ro u-ten å-rer?
Hvem kan skil-jes fra ven-nen sin
u-ten å fel-le tå-rer?

Jeg kan sei-le for-u-ten vind,
jeg kan ro u-ten å-rer,
men ei skil-jes fra ven-nen min
u-ten å fel-le tå-rer.

Hvem kan sei-le for-u-ten vind,
hvem kan ro u-ten å-rer?
Hvem kan skil-jes fra ven-nen sin
u-ten å fel-le tå-rer?`;

// 5-voice chord format: [durationBeats, subBass, bass, baritone, tenor, lead]
const VEM_KAN_SEGLA_VERSE_CHORDS: Array<[number, number, number, number, number, number]> = [
  // Line 1 (8): Hvem kan sei-le for-u-ten vind
  [2.0, 38, 43, 50, 55, 55],
  [1.0, 38, 43, 50, 54, 57],
  [1.0, 36, 43, 50, 55, 58],
  [1.0, 38, 43, 50, 54, 57],
  [1.0, 38, 43, 50, 55, 55],
  [2.0, 38, 46, 50, 58, 62],
  [1.0, 38, 46, 50, 58, 62],
  [3.0, 38, 46, 53, 58, 62],

  // Line 2 (7): hvem kan ro u-ten å-rer
  [2.0, 36, 43, 51, 55, 60],
  [1.0, 36, 46, 51, 58, 62],
  [1.0, 36, 48, 55, 60, 63],
  [1.0, 38, 46, 53, 58, 62],
  [1.0, 36, 48, 55, 60, 60],
  [3.0, 38, 43, 50, 58, 67],
  [3.0, 38, 43, 50, 58, 62],

  // Line 3 (8): Hvem kan skil-jes fra ven-nen sin
  [2.0, 36, 43, 51, 55, 60],
  [1.0, 38, 46, 53, 58, 62],
  [1.0, 36, 48, 55, 60, 63],
  [1.0, 38, 46, 53, 58, 62],
  [1.0, 36, 48, 55, 58, 60],
  [2.0, 34, 46, 50, 55, 58],
  [1.0, 34, 46, 50, 55, 58],
  [3.0, 38, 43, 50, 55, 55],

  // Line 4 (7): u-ten å fel-le tå-rer
  [2.0, 36, 45, 51, 54, 57],
  [1.0, 36, 45, 51, 54, 57],
  [1.0, 34, 38, 45, 48, 50],
  [1.0, 36, 40, 45, 48, 52],
  [1.0, 38, 42, 45, 50, 54],
  [3.0, 38, 43, 46, 50, 55],
  [3.0, 38, 43, 46, 50, 55],
];

const VEM_KAN_SEGLA_CHORDS: Array<[number, number, number, number, number, number]> = [
  ...VEM_KAN_SEGLA_VERSE_CHORDS,
  ...VEM_KAN_SEGLA_VERSE_CHORDS,
  ...VEM_KAN_SEGLA_VERSE_CHORDS,
];

/**
 * Demo 13: "Mellom bakkar og berg" (Nordmannen — Ivar Aasen / L. M. Lindeman)
 * 5-voice monumental Norwegian male choir (with Sub-Bass) in A Minor (4/4 time, 96 beats = 62.6s @ 92 BPM).
 * Authentic 3 verses = 114 syllable-matched chord events (+ 3 melismas = 117 pitched notes).
 */
const MELLOM_BAKKAR_LYRICS = `Midst the hills and the crags by the o-cean,
Bold-ly Norse-men have set-tled their home,
Where they dug their foun-da-tions with la-bor
And raised pine-wood and stone walls a-round.

Out he gazed on the ston-y wild shore-line,
Where no oth-er had lived here be-fore;
Let us clear out the land and build ham-lets,
And keep safe-ly our home ev-er-more!

Out he gazed on the bil-low-ing o-cean,
It was wild to set sail on the deep;
Yet the fish played be-neath the dark wa-ters,
And that sight drew his eyes to the sea!`;

const MELLOM_BAKKAR_NO_LYRICS = `Mel-lom bak-kar og berg ut med ha-vet
he-ve nord-man-nen fen-ge sin heim,
der han sjølv he-ve tuf-te-ne gra-ve
og sett sjølv si-ne hus op-på deim.

Han såg ut på dei stein-u-te stren-der,
det var in-gen som der had-de bygt;
Lat oss ryd-ja og byg-gja oss gren-der,
og så ei-ga me rud-nin-gen trygt!

Han såg ut på det bå-ru-te ha-vet,
der var rus-kut å leg-gja ut på;
men der lei-ka-de fisk ned i ka-vet,
og den lei-ken den vil-le han sjå!`;

const MELLOM_BAKKAR_VERSE_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Pickup + Bar 1 + Bar 2a (10): Mel-lom | bak-kar og berg ut med | ha-vet
  [0.75, 33, 45, 52, 57, 64],
  [0.25, 33, 45, 52, 57, 60],
  [1.0,  33, 45, 48, 52, 57],
  [0.5,  33, 45, 48, 52, 57],
  [0.5,  40, 44, 50, 56, 59],
  [1.0,  33, 45, 52, 57, 60],
  [0.5,  36, 48, 52, 57, 60],
  [0.5,  38, 47, 53, 57, 62],
  [2.0,  33, 45, 52, 57, 64],
  [1.0,  33, 45, 52, 57, 60],

  // Bar 2b + Bar 3 + Bar 4a (9): he-ve | nord-man-nen fen-ge sin | heim
  [0.5,  36, 48, 55, 60, 64],
  [0.5,  38, 47, 55, 59, 65],
  [1.0,  36, 48, 55, 60, 67],
  [0.5,  36, 48, 55, 60, 64],
  [0.5,  36, 48, 52, 55, 60],
  [1.0,  43, 47, 50, 53, 62],
  [0.5,  43, 47, 50, 53, 59],
  [0.5,  43, 47, 50, 53, 55],
  [2.0,  36, 48, 52, 55, 60],
  // Bar 4 beat 3: quarter rest
  [1.0,  0,  0,  0,  0,  0],

  // Bar 4 beat 4 + Bar 5 + Bar 6a (10): der han | sjølv he-ve tuf-te-ne | gra-ve
  [0.75, 37, 45, 52, 57, 64],
  [0.25, 38, 45, 53, 57, 65],
  [1.0,  38, 45, 50, 57, 62],
  [0.5,  38, 45, 50, 57, 62],
  [0.5,  40, 47, 52, 56, 64],
  [1.0,  33, 45, 52, 57, 60],
  [0.5,  33, 45, 52, 57, 60],
  [0.5,  38, 45, 50, 57, 62],
  [2.0,  40, 47, 52, 56, 59],
  [1.0,  40, 47, 52, 56, 64],

  // Bar 6b + Bar 7 + Bar 8 (9 syl + 1 melisma = 10 notes): og sett | sjølv si-ne hus [melisma] op-på | deim
  [0.5,  40, 47, 52, 59, 64],
  [0.5,  40, 47, 52, 59, 68],
  [1.0,  33, 45, 52, 60, 69],
  [0.5,  33, 45, 52, 60, 64],
  [0.5,  38, 45, 53, 57, 65],
  [0.5,  40, 45, 52, 57, 64],
  [0.5,  38, 45, 53, 57, 62, true],
  [0.5,  40, 45, 52, 57, 60],
  [0.5,  40, 44, 50, 56, 59],
  [2.0,  33, 45, 48, 52, 57],
  // Bar 8 beat 3: quarter rest before next verse pickup
  [1.0,  0,  0,  0,  0,  0],
];

const MELLOM_BAKKAR_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...MELLOM_BAKKAR_VERSE_CHORDS,
  ...MELLOM_BAKKAR_VERSE_CHORDS,
  ...MELLOM_BAKKAR_VERSE_CHORDS.slice(0, -2),
  [3.0, 33, 45, 48, 52, 57],
];

/**
 * Demo 14: "Kråkevisa" (Og mannen han gjekk seg i vedaskog — trad. Norway)
 * 4-voice spirited Norwegian folk choir in D Minor (6/8 time, 109.5 beats = 65.7s @ 100 BPM).
 * 4 full verses = 152 syllable-matched chord events (+ 4 melismas = 156 pitched notes).
 */
const KRAKEVISA_LYRICS = `The good man he walked to the tim-ber wood,
hey fa-rah, in tim-ber wood,
A great old black crow in the for-est went caw,
hey fa-rah, fal-too ril-too ral-too-ra!

The good man he thought all a-lone in fright,
hey fa-rah, a-lone in fright,
I fear that this crow means to end my poor life,
hey fa-rah, fal-too ril-too ral-too-ra!

He drew back his bow right a-gainst his knee,
hey fa-rah, a-gainst his knee,
He shot down the black crow and felled it to earth,
hey fa-rah, fal-too ril-too ral-too-ra!

Of crow hide they made them twelve pairs of shoes,
hey fa-rah, twelve pairs of shoes,
And still there was leath-er e-nough left to spare,
hey fa-rah, fal-too ril-too ral-too-ra!`;

const KRAKEVISA_NO_LYRICS = `Og man-nen han gjekk seg i ve-da-skog,
hei fa-ra, i ve-da-skog,
då sat der ei krå-ka i lun-den og gol,
hei fa-ra, fal-tu ril-tu ral-tu-ra!

Og man-nen han tenk-te med sjøl-ve seg,
hei fa-ra, med sjøl-ve seg,
eg mei-ner vel den krå-ka vil dre-pa meg,
hei fa-ra, fal-tu ril-tu ral-tu-ra!

Så spen-te han bo-gen alt for sitt kne,
hei fa-ra, alt for sitt kne,
og skaut så den krå-ka til jor-da ho datt,
hei fa-ra, fal-tu ril-tu ral-tu-ra!

Av skin-net så gjor-de dei tolv par sko,
hei fa-ra, dei tolv par sko,
og en-då blei le-ret til o-vers i nok,
hei fa-ra, fal-tu ril-tu ral-tu-ra!`;

const KRAKEVISA_VERSE_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  // Line 1 (10): Og | man-nen han gjekk seg | i ve-da-skog
  [0.5,  45, 49, 52, 57],
  [1.0,  38, 45, 53, 62],
  [0.5,  38, 45, 53, 62],
  [0.5,  38, 45, 53, 62],
  [0.5,  38, 45, 53, 62],
  [0.5,  38, 50, 57, 65],
  [0.5,  38, 50, 57, 69],
  [0.5,  38, 50, 57, 69],
  [0.5,  38, 50, 57, 69],
  [1.5,  38, 50, 57, 69],

  // Line 2 (7 syl + 1 melisma = 8 notes): hei fa-ra, i | ve-[mel]-da-skog
  [1.0,  45, 52, 57, 71],
  [0.5,  45, 52, 61, 73],
  [1.0,  38, 50, 57, 69],
  [0.5,  38, 50, 57, 69],
  [0.75, 43, 50, 58, 67],
  [0.25, 43, 50, 58, 65, true],
  [0.5,  43, 50, 58, 67],
  [1.0,  38, 50, 57, 69],

  // Line 3 (11): då | sat der ei krå-ka i | lun-den og gol
  [0.5,  38, 50, 57, 69],
  [0.75, 46, 53, 58, 65],
  [0.25, 48, 55, 60, 67],
  [0.5,  41, 53, 60, 69],
  [0.75, 46, 53, 58, 65],
  [0.25, 48, 55, 60, 67],
  [0.5,  41, 53, 60, 69],
  [0.75, 43, 55, 58, 67],
  [0.25, 46, 53, 58, 65],
  [0.5,  45, 52, 57, 64],
  [1.5,  46, 53, 58, 65],

  // Line 4 (10): hei fa-ra, | fal-tu ril-tu | ral-tu-ra!
  [1.0,  45, 52, 57, 64],
  [0.5,  45, 52, 57, 61],
  [1.5,  38, 45, 53, 62],
  [1.0,  38, 45, 53, 62],
  [0.5,  38, 50, 57, 69],
  [1.0,  38, 50, 57, 69],
  [0.5,  46, 53, 58, 65],
  [1.0,  45, 52, 57, 64],
  [0.5,  45, 52, 57, 61],
  [1.0,  38, 45, 53, 62],
];

const KRAKEVISA_CHORDS: Array<[number, number, number, number, number, boolean?]> = [
  ...KRAKEVISA_VERSE_CHORDS,
  ...KRAKEVISA_VERSE_CHORDS,
  ...KRAKEVISA_VERSE_CHORDS,
  ...KRAKEVISA_VERSE_CHORDS.slice(0, -1),
  [2.5, 38, 45, 53, 62],
];

/**
 * Demo 15: "Per Spelmann" (Trad. Norway)
 * 4-voice lively Norwegian folk waltz in F Major (3/4 time, 198 beats = 76.2s @ 156 BPM).
 * 3 verses = 180 syllable-matched chord events.
 */
const PER_SPELMANN_LYRICS = `Old Per was a fid-dler who owned just one cow,
Old Per was a fid-dler who owned just one cow,
He tra-ded his cow for a fine fid-dle now,
He tra-ded his cow for a fine fid-dle now.
Oh good old sweet toned vi-o-lin, sweet vi-o-lin, my fid-dle dear!

And Per played his fid-dle with joy-ful bright sound,
And Per played his fid-dle with joy-ful bright sound,
The lads and the las-ses danced all through the night,
The lads and the las-ses danced all through the night.
Oh good old sweet toned vi-o-lin, sweet vi-o-lin, my fid-dle dear!

Though old I may grow like a moss cov-ered stone,
Though old I may grow like a moss cov-ered stone,
I'll nev-er trade off my sweet old fid-dle free,
I'll nev-er trade off my sweet old fid-dle free.
Oh good old sweet toned vi-o-lin, sweet vi-o-lin, my fid-dle dear!`;

const PER_SPELMANN_NO_LYRICS = `Per Spel-mann han had-de ei ein-as-te ku,
Per Spel-mann han had-de ei ein-as-te ku,
han byt-te bort ku-a, fekk fe-la i-gjen,
han byt-te bort ku-a, fekk fe-la i-gjen.
Du go-de, gam-le fi-o-lin, du fi-o-lin, du fe-la mi!

Og Per Spel-mann spil-te så fe-la ho klang,
Og Per Spel-mann spil-te så fe-la ho klang,
så gu-tar og jen-ter i dan-sen dei gjekk,
så gu-tar og jen-ter i dan-sen dei gjekk.
Du go-de, gam-le fi-o-lin, du fi-o-lin, du fe-la mi!

Om gam-mal eg vert som ein mo-sa-grå stein,
Om gam-mal eg vert som ein mo-sa-grå stein,
så ald-ri eg by-ter bort fe-la mi nei,
så ald-ri eg by-ter bort fe-la mi nei.
Du go-de, gam-le fi-o-lin, du fi-o-lin, du fe-la mi!`;

const PER_SPELMANN_VERSE_CHORDS: Array<[number, number, number, number, number]> = [
  // Line 1 (11): Per Spel-mann han had-de ei ein-as-te ku
  [1.0, 41, 48, 53, 60],
  [1.0, 48, 52, 55, 60],
  [1.0, 48, 52, 55, 55],
  [1.0, 48, 52, 55, 58],
  [1.0, 41, 48, 53, 57],
  [1.0, 41, 45, 48, 53],
  [1.0, 41, 53, 57, 65],
  [1.0, 48, 55, 60, 64],
  [1.0, 41, 53, 57, 65],
  [1.0, 46, 53, 58, 62],
  [2.0, 41, 48, 53, 60],

  // Line 2 (11): Per Spel-mann han had-de ei ein-as-te ku
  [1.0, 41, 48, 53, 60],
  [1.0, 48, 52, 55, 60],
  [1.0, 48, 52, 55, 55],
  [1.0, 48, 52, 55, 58],
  [1.0, 41, 48, 53, 57],
  [1.0, 41, 45, 48, 53],
  [1.0, 41, 53, 57, 65],
  [1.0, 43, 55, 59, 64],
  [1.0, 41, 53, 57, 65],
  [1.0, 43, 55, 59, 62],
  [2.0, 48, 52, 55, 60],

  // Line 3 (11): han byt-te bort ku-a, fekk fe-la i-gjen
  [1.0, 48, 52, 55, 60],
  [1.5, 48, 52, 55, 60],
  [0.5, 48, 52, 58, 62],
  [1.0, 48, 55, 58, 64],
  [1.0, 41, 53, 57, 65],
  [1.0, 41, 53, 57, 60],
  [1.0, 41, 48, 53, 57],
  [1.5, 48, 52, 55, 57],
  [0.5, 48, 52, 55, 58],
  [1.0, 48, 52, 55, 55],
  [2.0, 41, 48, 53, 60],

  // Line 4 (11): han byt-te bort ku-a, fekk fe-la i-gjen
  [1.0, 48, 52, 55, 60],
  [1.5, 48, 52, 55, 60],
  [0.5, 48, 52, 58, 62],
  [1.0, 48, 55, 58, 64],
  [1.0, 41, 53, 57, 65],
  [1.0, 41, 53, 57, 60],
  [1.0, 41, 48, 53, 57],
  [1.5, 48, 52, 55, 57],
  [0.5, 48, 52, 55, 58],
  [1.0, 48, 52, 55, 55],
  [2.0, 41, 45, 48, 53],

  // Line 5 (16): Du go-de, gam-le fi-o-lin, du fi-o-lin, du fe-la mi!
  [1.0, 41, 48, 53, 60],
  [2.0, 41, 53, 57, 65],
  [1.0, 41, 48, 53, 60],
  [2.0, 41, 48, 53, 57],
  [1.0, 48, 52, 55, 55],
  [0.5, 41, 45, 48, 53],
  [0.5, 41, 45, 48, 53],
  [1.0, 41, 45, 48, 53],
  [1.0, 41, 48, 53, 57],
  [0.5, 41, 45, 48, 53],
  [0.5, 41, 45, 48, 53],
  [1.0, 41, 45, 48, 53],
  [1.0, 41, 48, 53, 57],
  [2.0, 48, 52, 55, 55],
  [1.0, 48, 50, 52, 52],
  [2.0, 41, 45, 48, 53],
];

const PER_SPELMANN_CHORDS: Array<[number, number, number, number, number]> = [
  ...PER_SPELMANN_VERSE_CHORDS,
  ...PER_SPELMANN_VERSE_CHORDS,
  ...PER_SPELMANN_VERSE_CHORDS,
];

/**
 * Demo 16: "Silent Night" ("Glade jul")
 * 5-Voice Cathedral Choir · D Major (3/4), 2 verses (80 syllable events + melismas = 144 beats).
 */
const SILENT_NIGHT_LYRICS = `Si-lent night
ho-ly night
All is calm
all is bright
Round yon vir-gin mo-ther and child
Ho-ly in-fant ten-der and mild
Sleep in hea-ven-ly peace
Sleep in hea-ven-ly peace
Si-lent night
ho-ly night
Shep-herds quake
at the sight
Glo-ries stream from hea-ven a-far
All the hosts of hea-ven re-joice
Christ the Sa-vior is born
Christ the Sa-vior is born`;

const SILENT_NIGHT_NO_LYRICS = `Gla-de jul
hel-li-ge jul
Eng-ler da-ler
ned i skjul
Hit de fly-ver med pa-ra-dis-grønt
hvor de ser hva for Gud er skjønt
lønn-lig i-blant oss de går
lønn-lig i-blant oss de går
Ju-le-fryd
e-vi-ge fryd
hel-lig sang med
him-melsk lyd
Det er eng-ler som hyr-de-ne så
den-gang Her-ren i kryb-ben lå
e-vig er eng-le-nes sang
e-vig er eng-le-nes sang`;

// [durationBeats, sub, bass, baritone, tenor, lead, melisma?]
// Authentic Gruber/Mandyczewski score in Bb Major (6/8, 3 beats per bar, 40 syl + 6 melismas per verse)
const SILENT_NIGHT_VERSE_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 1: Si- (_) lent night (3 + 1 mel) — F4. G4 F4 | D4.
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 34, 46, 53, 58, 67, true],
  [0.5, 34, 46, 53, 58, 65],
  [1.5, 34, 46, 53, 58, 62],
  // Bar 2: ho- (_) ly night (3 + 1 mel) — F4. G4 F4 | D4.
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 34, 46, 53, 58, 67, true],
  [0.5, 34, 46, 53, 58, 65],
  [1.5, 34, 46, 53, 58, 62],
  // Bar 3: All is calm (3) — C5 C5 A4.
  [1.0, 41, 53, 57, 63, 72],
  [0.5, 41, 53, 57, 63, 72],
  [1.5, 41, 53, 57, 63, 69],
  // Bar 4: all is bright (3) — Bb4 Bb4 F4.
  [1.0, 34, 46, 53, 62, 70],
  [0.5, 34, 46, 53, 62, 70],
  [1.5, 34, 46, 53, 58, 65],
  // Bar 5–6: Round yon vir-gin mo-ther (_) and child (8 + 1 mel) — G4 G4 Bb4. A4 G4 | F4. G4 F4 D4.
  [1.0, 39, 51, 55, 63, 67],
  [0.5, 39, 51, 55, 63, 67],
  [0.75, 39, 51, 55, 63, 70],
  [0.25, 39, 51, 55, 63, 69],
  [0.5, 39, 51, 55, 63, 67],
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 34, 46, 53, 58, 67, true],
  [0.5, 34, 46, 53, 58, 65],
  [1.5, 34, 46, 53, 58, 62],
  // Bar 7–8: Ho-ly in-fant ten-der (_) and mild (8 + 1 mel) — G4 G4 Bb4. A4 G4 | F4. G4 F4 D4.
  [1.0, 39, 51, 55, 63, 67],
  [0.5, 39, 51, 55, 63, 67],
  [0.75, 39, 51, 55, 63, 70],
  [0.25, 39, 51, 55, 63, 69],
  [0.5, 39, 51, 55, 63, 67],
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 34, 46, 53, 58, 67, true],
  [0.5, 34, 46, 53, 58, 65],
  [1.5, 34, 46, 53, 58, 62],
  // Bar 9–10: Sleep in hea-ven-ly peace (_) (6 + 1 mel) — C5 C5 Eb5. C5 A4 | Bb4. D5.
  [1.0, 41, 53, 57, 63, 72],
  [0.5, 41, 53, 57, 63, 72],
  [0.75, 41, 53, 57, 63, 75],
  [0.25, 41, 53, 57, 63, 72],
  [0.5, 41, 53, 57, 63, 69],
  [1.5, 34, 46, 53, 62, 70],
  [1.5, 34, 46, 53, 62, 74, true],
  // Bar 11–12: Sleep in hea-ven-ly (_) peace (6 + 1 mel) — Bb4 F4 D4 F4. Eb4 C4 | Bb3.
  [0.5, 34, 46, 53, 62, 70],
  [0.5, 34, 46, 53, 58, 65],
  [0.5, 34, 46, 53, 58, 62],
  [0.75, 41, 53, 57, 60, 65],
  [0.25, 41, 53, 57, 60, 63],
  [0.5, 41, 53, 57, 60, 60, true],
  [3.0, 34, 46, 50, 53, 58],
];

const SILENT_NIGHT_CHORDS = [
  ...SILENT_NIGHT_VERSE_CHORDS,
  ...SILENT_NIGHT_VERSE_CHORDS,
];

// Authentic B.S. Ingemann "Glade jul" (45 syllables + 3 melismas per verse = 90 syllables + 6 melismas total)
const SILENT_NIGHT_NO_VERSE_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 1: Gla- (_) de jul (3 + 1 mel)
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 34, 46, 53, 58, 67, true],
  [0.5, 34, 46, 53, 58, 65],
  [1.5, 34, 46, 53, 58, 62],
  // Bar 2: hel-li-ge jul (4)
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 34, 46, 53, 58, 67],
  [0.5, 34, 46, 53, 58, 65],
  [1.5, 34, 46, 53, 58, 62],
  // Bar 3: Eng-ler da-ler (4)
  [0.5, 41, 53, 57, 63, 72],
  [0.5, 41, 53, 57, 63, 72],
  [0.5, 41, 53, 57, 63, 72],
  [1.5, 41, 53, 57, 63, 69],
  // Bar 4: ned i skjul (3)
  [1.0, 34, 46, 53, 62, 70],
  [0.5, 34, 46, 53, 62, 70],
  [1.5, 34, 46, 53, 58, 65],
  // Bar 5–6: Hit de fly-ver med pa-ra-dis-grønt (9)
  [1.0, 39, 51, 55, 63, 67],
  [0.5, 39, 51, 55, 63, 67],
  [0.75, 39, 51, 55, 63, 70],
  [0.25, 39, 51, 55, 63, 69],
  [0.5, 39, 51, 55, 63, 67],
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 34, 46, 53, 58, 67],
  [0.5, 34, 46, 53, 58, 65],
  [1.5, 34, 46, 53, 58, 62],
  // Bar 7–8: hvor de ser hva for Gud (_) er skjønt (8 + 1 mel)
  [1.0, 39, 51, 55, 63, 67],
  [0.5, 39, 51, 55, 63, 67],
  [0.75, 39, 51, 55, 63, 70],
  [0.25, 39, 51, 55, 63, 69],
  [0.5, 39, 51, 55, 63, 67],
  [0.75, 34, 46, 53, 58, 65],
  [0.25, 34, 46, 53, 58, 67, true],
  [0.5, 34, 46, 53, 58, 65],
  [1.5, 34, 46, 53, 58, 62],
  // Bar 9–10: lønn-lig i-blant oss de går (_) (7 + 1 mel)
  [0.5, 41, 53, 57, 63, 72],
  [0.5, 41, 53, 57, 63, 72],
  [0.5, 41, 53, 57, 63, 72],
  [0.75, 41, 53, 57, 63, 75],
  [0.25, 41, 53, 57, 63, 72],
  [0.5, 41, 53, 57, 63, 69],
  [1.5, 34, 46, 53, 62, 70],
  [1.5, 34, 46, 53, 62, 74, true],
  // Bar 11–12: lønn-lig i-blant oss de går (7)
  [0.5, 34, 46, 53, 62, 70],
  [0.5, 34, 46, 53, 58, 65],
  [0.5, 34, 46, 53, 58, 62],
  [0.75, 41, 53, 57, 60, 65],
  [0.25, 41, 53, 57, 60, 63],
  [0.5, 41, 53, 57, 60, 60],
  [3.0, 34, 46, 50, 53, 58],
];

const SILENT_NIGHT_NO_CHORDS = [
  ...SILENT_NIGHT_NO_VERSE_CHORDS,
  ...SILENT_NIGHT_NO_VERSE_CHORDS,
];

/**
 * Demo 17: "O Come, All Ye Faithful" ("Adeste Fideles")
 * 5-Voice Festive Cathedral Choir · G Major (4/4), 57 syllable events + melismas.
 */
const O_COME_FAITHFUL_LYRICS = `O come all ye faith-ful
joy-ful and tri-um-phant
O come ye O come ye to Beth-le-hem
Come and be-hold him
born the King of an-gels
O come let us a-dore him
O come let us a-dore him
O come let us a-dore him Christ the Lord`;

const O_COME_FAITHFUL_NO_LYRICS = `Å kom nå med lov-sang
jor-dens kris-ten-ska-re
Å kom nå med lov-sang til Bet-le-hem
Kom for å se ham
kon-gen i en kryb-be
Kom til-be ham Guds un-der
Kom til-be ham Guds un-der
Kom til-be ham Guds un-der Her-re Krist`;

const O_COME_FAITHFUL_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // O come all ye faith-ful (6)
  [1.0, 43, 55, 59, 62, 67],
  [2.0, 43, 55, 59, 62, 67],
  [1.0, 43, 50, 57, 62, 62],
  [1.0, 43, 55, 59, 62, 67],
  [2.0, 38, 50, 57, 62, 69],
  [2.0, 38, 50, 57, 62, 62],
  // joy-ful and tri-um-phant (6)
  [1.0, 43, 55, 59, 62, 71],
  [1.0, 38, 50, 57, 66, 69],
  [1.0, 43, 55, 59, 62, 71],
  [1.0, 36, 48, 55, 64, 72],
  [2.0, 43, 55, 59, 62, 71],
  [2.0, 38, 50, 57, 66, 69],
  // O come ye O come ye to Beth-le-hem (_) (10 + 1 mel)
  [1.0, 43, 55, 59, 62, 67],
  [2.0, 40, 52, 59, 64, 67],
  [1.0, 35, 47, 54, 62, 66],
  [1.0, 36, 48, 55, 60, 64],
  [1.0, 38, 50, 54, 62, 66],
  [1.0, 40, 52, 55, 64, 67],
  [1.0, 33, 45, 52, 61, 69],
  [1.0, 43, 55, 59, 62, 71],
  [2.0, 33, 45, 55, 61, 66],
  [2.0, 33, 45, 52, 61, 64],
  [3.0, 38, 50, 54, 57, 62, true],
  // Come and be-hold him born the King of an-gels (11)
  [1.0, 38, 50, 54, 62, 74],
  [2.0, 36, 48, 55, 64, 72],
  [1.0, 43, 55, 59, 62, 71],
  [2.0, 36, 48, 55, 64, 72],
  [2.0, 43, 55, 59, 62, 71],
  [1.0, 38, 50, 54, 62, 69],
  [1.0, 43, 55, 59, 62, 71],
  [1.0, 40, 52, 55, 64, 67],
  [1.0, 33, 45, 52, 61, 69],
  [2.0, 38, 50, 54, 62, 66],
  [2.0, 38, 50, 54, 57, 62],
  // O come let us a-dore him (7)
  [1.0, 43, 55, 59, 62, 67],
  [1.0, 43, 55, 59, 62, 67],
  [1.0, 38, 50, 54, 62, 66],
  [1.0, 43, 55, 59, 62, 67],
  [1.0, 38, 50, 57, 62, 69],
  [2.0, 43, 55, 59, 62, 67],
  [1.0, 38, 50, 54, 57, 62],
  // O come let us a-dore him (7)
  [1.0, 43, 55, 59, 62, 71],
  [1.0, 43, 55, 59, 62, 71],
  [1.0, 38, 50, 54, 62, 69],
  [1.0, 43, 55, 59, 62, 71],
  [1.0, 36, 48, 55, 64, 72],
  [2.0, 43, 55, 59, 62, 71],
  [2.0, 38, 50, 54, 62, 69],
  // O come let us a-dore him Christ the (_) Lord (10 + 1 mel)
  [1.0, 43, 55, 59, 62, 71],
  [1.0, 36, 48, 55, 64, 72],
  [1.0, 43, 55, 59, 62, 71],
  [1.0, 38, 50, 54, 62, 69],
  [1.0, 43, 55, 59, 62, 67],
  [2.0, 38, 50, 54, 62, 66],
  [1.0, 40, 52, 55, 64, 64],
  [1.0, 36, 48, 55, 64, 72],
  [1.5, 38, 50, 59, 62, 71],
  [0.5, 38, 50, 57, 66, 69, true],
  [4.0, 43, 55, 59, 62, 67],
];

/**
 * Demo 18: "Deilig er den himmel blå"
 * 5-Voice Nordic Christmas Choir · D Major (4/4), 2 verses (88 syllable events).
 */
const HIMMEL_BLA_NO_LYRICS = `Dei-lig er den him-mel blå
lyst det er å se der-på
hvor de gyl-ne stjer-ner blin-ker
hvor de smi-ler hvor de vin-ker
oss fra jor-den opp til seg
oss fra jor-den opp til seg
Det var midt i ju-le-natt
hver en stjer-ne glim-tet matt
da med ett der ble å sku-e
en så klar på him-lens bu-e
som en li-ten stjer-ne-sol
som en li-ten stjer-ne-sol`;

const HIMMEL_BLA_LYRICS = `Fair and love-ly is the sky
bright and clear up-on on high
where the gol-den stars are gleam-ing
bright with soft and ten-der beam-ing
call-ing us from earth to thee
call-ing us from earth to thee
Star-light led the wise men on
to the man-ger and the Son
Gol-den gifts they brought be-fore him
while the an-gels sang to-ge-ther
Glo-ry be to God on high
Glo-ry be to God on high`;

const HIMMEL_BLA_VERSE_CHORDS: Array<[number, number, number, number, number, number]> = [
  // Bar 1–2: Dei-lig er den him-mel blå (7) — D4 E4 F#4 G4 | A4 D5 A4
  [1.0, 38, 50, 54, 57, 62],
  [1.0, 37, 49, 57, 61, 64],
  [1.0, 38, 50, 57, 62, 66],
  [1.0, 38, 50, 59, 62, 67],
  [1.0, 38, 50, 57, 66, 69],
  [1.0, 38, 50, 62, 66, 74],
  [2.0, 38, 50, 57, 66, 69],
  // Bar 3–4: lyst det er å se der-på (7) — B4. A4 G4 F#4 | A4 A4 E4
  [1.5, 43, 55, 59, 67, 71],
  [0.5, 42, 54, 57, 66, 69],
  [1.0, 40, 52, 59, 64, 67],
  [1.0, 42, 54, 57, 62, 66],
  [1.0, 33, 45, 57, 66, 69],
  [1.0, 33, 45, 57, 64, 69],
  [2.0, 33, 45, 57, 61, 64],
  // Bar 5–6: hvor de gyl-ne stjer-ner blin-ker (8) — E4. F#4 G4 E4 | F#4. G4 A4 F#4
  [1.5, 33, 45, 55, 61, 64],
  [0.5, 33, 45, 55, 62, 66],
  [1.0, 33, 45, 57, 64, 67],
  [1.0, 33, 45, 55, 61, 64],
  [1.5, 38, 50, 57, 62, 66],
  [0.5, 38, 50, 59, 64, 67],
  [1.0, 38, 50, 57, 66, 69],
  [1.0, 38, 50, 57, 62, 66],
  // Bar 7–8: hvor de smi-ler hvor de vin-ker (8) — E4. F#4 G4 E4 | F#4. G4 A4 F#4
  [1.5, 33, 45, 55, 61, 64],
  [0.5, 33, 45, 55, 62, 66],
  [1.0, 33, 45, 57, 64, 67],
  [1.0, 33, 45, 55, 61, 64],
  [1.5, 38, 50, 57, 62, 66],
  [0.5, 38, 50, 59, 64, 67],
  [1.0, 38, 50, 57, 66, 69],
  [1.0, 38, 50, 57, 62, 66],
  // Bar 9–10: oss fra jor-den opp til seg (7) — A4 D5 A4 F#4 | G4 E4 F#4
  [1.0, 38, 50, 57, 66, 69],
  [1.0, 38, 50, 62, 66, 74],
  [1.0, 38, 50, 57, 66, 69],
  [1.0, 42, 54, 57, 62, 66],
  [1.0, 43, 55, 59, 62, 67],
  [1.0, 33, 45, 55, 61, 64],
  [2.0, 38, 50, 57, 62, 66],
  // Bar 11–13: oss fra jor-den opp til seg (7) — A4 D5 A4 F#4 | G4 E4 | D4
  [1.0, 38, 50, 57, 66, 69],
  [1.0, 42, 54, 62, 66, 74],
  [1.0, 38, 50, 57, 66, 69],
  [1.0, 35, 47, 57, 62, 66],
  [2.0, 43, 55, 59, 62, 67],
  [2.0, 33, 45, 55, 61, 64],
  [4.0, 38, 50, 54, 57, 62],
];

const HIMMEL_BLA_CHORDS = [
  ...HIMMEL_BLA_VERSE_CHORDS,
  ...HIMMEL_BLA_VERSE_CHORDS,
];

/**
 * Demo 19: "State Anthem of the USSR" (A. V. Alexandrov, 1944)
 * 5-Voice Red Army Oktavist Choir · A Major (4/4), 1 Verse + Chorus (98 syllable events).
 */
const USSR_ANTHEM_LYRICS = `U-ni-ted for-e-ver in
friend-ship and la-bor Our
migh-ty re-pub-lics will
e-ver en-dure The
Great So-viet U-nion will
live through the a-ges The
dream of a peo-ple their
for-tress se-cure
Long live our So-viet Mo-ther-land
Built by the peo-ple's migh-ty hand
Long live our peo-ple u-ni-ted and free
Strong in our friend-ship tried by fire
Long may our crim-son flag in-spire
Shi-ning in glo-ry for all men to see`;

const USSR_ANTHEM_NO_LYRICS = `For-e-net for all-tid i
venn-skap og ar-beid Vår
mek-ti-ge ri-ke skal
all-tid be-stå Det
sto-re Sov-jet skal få
le-ve i ti-den En
drøm for et folk og en
fest-ning så trygg
Le-ve vårt sto-re fe-dre-land
Bygd av vårt fol-kes ster-ke hånd
Le-ve vårt folk som er sam-let og fri
Ster-ke i venn-skap prøvd i ild
Løft opp vår rø-de fa-ne høyt
Skin-nen-de klar for all ver-den å se`;

const USSR_ANTHEM_CHORDS: Array<[number, number, number, number, number, number]> = [
  // Pickup: U- (1) — E4
  [0.5, 40, 52, 56, 59, 64],
  // Bar 1: ni-ted for-e-ver in (6) — A4 E4. F#4 G#4 C#4 C#4
  [1.0, 33, 45, 52, 61, 69],
  [0.75, 44, 56, 59, 64, 64],
  [0.25, 44, 56, 59, 64, 66],
  [1.0, 40, 52, 56, 61, 68],
  [0.5, 37, 49, 52, 56, 61],
  [0.5, 37, 49, 52, 56, 61],
  // Bar 2: friend-ship and la-bor Our (6) — F#4 E4. D4 E4 A3 A3
  [1.0, 38, 50, 54, 57, 66],
  [0.75, 37, 49, 52, 57, 64],
  [0.25, 35, 47, 54, 57, 62],
  [1.0, 40, 52, 56, 59, 64],
  [0.5, 33, 45, 52, 57, 57],
  [0.5, 33, 45, 52, 57, 57],
  // Bar 3: migh-ty re-pub-lics will (6) — B3 B3 C#4 D4 D4 E4
  [1.0, 35, 47, 54, 57, 59],
  [0.5, 35, 47, 54, 57, 59],
  [0.5, 37, 49, 52, 57, 61],
  [1.0, 38, 50, 54, 57, 62],
  [0.5, 38, 50, 54, 57, 62],
  [0.5, 40, 52, 56, 59, 64],
  // Bar 4: e-ver en-dure The (5) — F#4 G#4 A4 B4. E4
  [1.0, 42, 54, 57, 61, 66],
  [0.5, 40, 52, 56, 64, 68],
  [0.5, 33, 45, 52, 61, 69],
  [1.5, 40, 52, 56, 64, 71],
  [0.5, 40, 52, 56, 59, 64],
  // Bar 5: Great So-viet U-nion will (6) — C#5 B4. A4 B4 G#4 E4
  [1.0, 33, 45, 57, 64, 73],
  [0.75, 40, 52, 59, 64, 71],
  [0.25, 33, 45, 57, 64, 69],
  [1.0, 40, 52, 56, 64, 71],
  [0.5, 44, 56, 59, 64, 68],
  [0.5, 40, 52, 56, 59, 64],
  // Bar 6: live through the a-ges The (6) — A4 G#4. F#4 G#4 C#4 C#4
  [1.0, 42, 54, 57, 61, 69],
  [0.75, 40, 52, 56, 64, 68],
  [0.25, 42, 54, 57, 61, 66],
  [1.0, 37, 49, 56, 61, 68],
  [0.5, 37, 49, 56, 59, 61],
  [0.5, 37, 49, 56, 59, 61],
  // Bar 7: dream of a peo-ple their (6) — F#4 E4. D4 E4 A3 A3
  [1.0, 38, 50, 54, 57, 66],
  [0.75, 37, 49, 52, 57, 64],
  [0.25, 35, 47, 54, 57, 62],
  [1.0, 40, 52, 56, 59, 64],
  [0.5, 33, 45, 52, 57, 57],
  [0.5, 33, 45, 52, 57, 57],
  // Bar 8: for-tress se-cure (4) — A4 G#4. F#4 E4
  [1.0, 33, 45, 57, 61, 69],
  [0.75, 35, 47, 56, 62, 68],
  [0.25, 38, 50, 54, 62, 66],
  [2.0, 40, 52, 56, 59, 64],
  // Bar 9–10: Long live our So-viet Mo-ther-land (8) — C#5 B4 A4 G#4 A4 | B4. E4 E4
  [2.0, 33, 45, 57, 64, 73],
  [0.5, 40, 52, 59, 64, 71],
  [0.5, 33, 45, 57, 64, 69],
  [0.5, 40, 52, 56, 64, 68],
  [0.5, 33, 45, 57, 64, 69],
  [1.5, 40, 52, 56, 64, 71],
  [0.5, 40, 52, 56, 59, 64],
  [2.0, 40, 52, 56, 59, 64],
  // Bar 11–12: Built by the peo-ple's migh-ty hand (8) — A4 G#4 F#4 E4 F#4 | G#4. C#4 C#4
  [2.0, 42, 54, 57, 61, 69],
  [0.5, 40, 52, 56, 64, 68],
  [0.5, 42, 54, 57, 61, 66],
  [0.5, 40, 52, 56, 59, 64],
  [0.5, 42, 54, 57, 61, 66],
  [1.5, 37, 49, 56, 61, 68],
  [0.5, 37, 49, 52, 56, 61],
  [2.0, 37, 49, 52, 56, 61],
  // Bar 13–14: Long live our peo-ple u-ni-ted and free (10) — A4 F#4. G#4 A4 F#4. G#4 | A4 F#4. A4 B4
  [1.0, 33, 45, 57, 61, 69],
  [0.75, 38, 50, 57, 62, 66],
  [0.25, 40, 52, 56, 62, 68],
  [1.0, 33, 45, 57, 61, 69],
  [0.75, 38, 50, 57, 62, 66],
  [0.25, 40, 52, 56, 62, 68],
  [1.0, 33, 45, 57, 61, 69],
  [0.75, 38, 50, 57, 62, 66],
  [0.25, 33, 45, 57, 61, 69],
  [2.0, 40, 52, 56, 64, 71],
  // Bar 15–16: Strong in our friend-ship tried by fire (8) — D5 C#5 B4 A4 B4 | C#5. A4 A4
  [2.0, 38, 50, 57, 66, 74],
  [0.5, 37, 49, 57, 64, 73],
  [0.5, 35, 47, 57, 62, 71],
  [0.5, 33, 45, 57, 64, 69],
  [0.5, 35, 47, 57, 62, 71],
  [1.5, 33, 45, 57, 64, 73],
  [0.5, 33, 45, 57, 61, 69],
  [2.0, 33, 45, 57, 61, 69],
  // Bar 17–18: Long may our crim-son flag in-spire (8) — B4 A4 G#4 F#4 G#4 | A4. F#4 F#4
  [2.0, 35, 47, 54, 62, 71],
  [0.5, 33, 45, 57, 61, 69],
  [0.5, 44, 56, 59, 64, 68],
  [0.5, 42, 54, 57, 61, 66],
  [0.5, 44, 56, 59, 64, 68],
  [1.5, 33, 45, 57, 61, 69],
  [0.5, 42, 54, 57, 61, 66],
  [2.0, 42, 54, 57, 61, 66],
  // Bar 19–21: Shi-ning in glo-ry for all men to see (10) — A4 G#4. F#4 E4 A3 | F#4 G#4 A4 B4 | A4
  [1.0, 40, 52, 57, 61, 69],
  [0.75, 40, 52, 56, 62, 68],
  [0.25, 42, 54, 57, 61, 66],
  [1.0, 40, 52, 56, 59, 64],
  [1.0, 33, 45, 52, 57, 57],
  [1.0, 38, 50, 54, 62, 66],
  [1.0, 40, 52, 56, 62, 68],
  [1.0, 33, 45, 57, 61, 69],
  [1.0, 40, 52, 59, 64, 71],
  [4.0, 33, 45, 52, 61, 69],
];

/**
 * Demo 20: "The Star-Spangled Banner" (John Stafford Smith / Francis Scott Key, 1814)
 * 5-Voice Ceremonial Brass-Choir · G Major (3/4), 95 syllables + 6 melismas (101 notes).
 */
const STAR_SPANGLED_LYRICS = `Oh say can you see by the dawn's ear-ly light
What so proud-ly we hailed at the twi-light's last gleam-ing
Whose broad stripes and bright stars through the per-il-ous fight
O'er the ram-parts we watched were so gal-lant-ly stream-ing
And the rock-ets' red glare the bombs burst-ing in air
Gave proof through the night that our flag was still there
Oh say does that star span-gled ban-ner yet wave
O'er the land of the free and the home of the brave`;

const STAR_SPANGLED_NO_LYRICS = `Å si kan du se i det gry-en-de lys
Hva vi stolt hyl-let frem i den sis-te skum-rings-glød
Bre-de stri-per stjer-ner gjen-nom fa-re-nes strid
O-ver vol-le-ne vi så vår fa-ne vai-e frem
Og ra-ket-te-nes glød og de bom-ber som brast
Ga be-vis gjen-nom natt at vårt flagg sto fast
Å si vai-er enn stjer-ne-ban-ne-ret fritt
O-ver fri-he-tens land og de tap-re sitt hjem`;

const STAR_SPANGLED_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Pickup: Oh (_) (1 + 1 mel) — D4. B3
  [0.75, 43, 55, 59, 62, 62],
  [0.25, 43, 55, 59, 62, 59, true],
  // Bar 1–2: say can you see by the (6) — G3 B3 D4 | G4 B4. A4
  [1.0, 43, 55, 59, 62, 55],
  [1.0, 43, 55, 59, 62, 59],
  [1.0, 43, 55, 59, 62, 62],
  [2.0, 43, 55, 59, 62, 67],
  [0.75, 40, 52, 59, 67, 71],
  [0.25, 38, 50, 57, 66, 69],
  // Bar 3–4: dawn's ear-ly light What so (6) — G4 B3 C#4 | D4 D4 D4
  [1.0, 40, 52, 59, 64, 67],
  [1.0, 33, 45, 55, 61, 59],
  [1.0, 33, 45, 55, 64, 61],
  [2.0, 38, 50, 57, 66, 62],
  [0.5, 38, 50, 57, 66, 62],
  [0.5, 38, 50, 57, 66, 62],
  // Bar 5–6: proud-ly we hailed at the (6) — B4. A4 G4 | F#4 E4 F#4
  [1.5, 43, 55, 59, 67, 71],
  [0.5, 42, 54, 57, 66, 69],
  [1.0, 40, 52, 59, 64, 67],
  [2.0, 38, 50, 57, 62, 66],
  [0.5, 38, 50, 57, 61, 64],
  [0.5, 38, 50, 57, 62, 66],
  // Bar 7–8: twi-light's last gleam-ing Whose broad (7) — G4 G4 D4 | B3 G3 D4. B3
  [1.0, 43, 55, 59, 62, 67],
  [1.0, 40, 52, 59, 64, 67],
  [1.0, 38, 50, 57, 66, 62],
  [1.0, 43, 55, 59, 62, 59],
  [1.0, 43, 55, 59, 62, 55],
  [0.75, 43, 55, 59, 62, 62],
  [0.25, 43, 55, 59, 62, 59],
  // Bar 9–10: stripes and bright stars through the (6) — G3 B3 D4 | G4 B4. A4
  [1.0, 43, 55, 59, 62, 55],
  [1.0, 43, 55, 59, 62, 59],
  [1.0, 43, 55, 59, 62, 62],
  [2.0, 43, 55, 59, 62, 67],
  [0.75, 40, 52, 59, 67, 71],
  [0.25, 38, 50, 57, 66, 69],
  // Bar 11–12: per-il-ous fight O'er the (6) — G4 B3 C#4 | D4 D4 D4
  [1.0, 40, 52, 59, 64, 67],
  [1.0, 33, 45, 55, 61, 59],
  [1.0, 33, 45, 55, 64, 61],
  [2.0, 38, 50, 57, 66, 62],
  [0.5, 38, 50, 57, 66, 62],
  [0.5, 38, 50, 57, 66, 62],
  // Bar 13–14: ram-parts we watched were so (6) — B4. A4 G4 | F#4 E4 F#4
  [1.5, 43, 55, 59, 67, 71],
  [0.5, 42, 54, 57, 66, 69],
  [1.0, 40, 52, 59, 64, 67],
  [2.0, 38, 50, 57, 62, 66],
  [0.5, 38, 50, 57, 61, 64],
  [0.5, 38, 50, 57, 62, 66],
  // Bar 15–16: gal-lant-ly stream-ing And the (7) — G4 G4 D4 | B3 G3 B4 B4
  [1.0, 43, 55, 59, 62, 67],
  [1.0, 40, 52, 59, 64, 67],
  [1.0, 38, 50, 57, 66, 62],
  [1.0, 43, 55, 59, 62, 59],
  [1.0, 43, 55, 59, 62, 55],
  [0.5, 43, 55, 62, 67, 71],
  [0.5, 43, 55, 62, 67, 71],
  // Bar 17–18: rock-ets' red glare the bombs (6) — B4 C5 D5 | D5 C5 B4
  [1.0, 43, 55, 62, 67, 71],
  [1.0, 36, 48, 60, 67, 72],
  [1.0, 38, 50, 62, 66, 74],
  [2.0, 43, 55, 62, 67, 74],
  [0.5, 36, 48, 60, 67, 72],
  [0.5, 43, 55, 62, 67, 71],
  // Bar 19–20: burst-ing in air Gave (5) — A4 B4 C5 | C5 C5
  [1.0, 38, 50, 60, 66, 69],
  [1.0, 43, 55, 62, 67, 71],
  [1.0, 38, 50, 60, 66, 72],
  [2.0, 38, 50, 60, 66, 72],
  [1.0, 38, 50, 60, 66, 72],
  // Bar 21–22: proof through the night that our (6) — B4. A4 G4 | F#4 E4 F#4
  [1.5, 43, 55, 59, 67, 71],
  [0.5, 42, 54, 57, 66, 69],
  [1.0, 40, 52, 59, 64, 67],
  [2.0, 38, 50, 57, 62, 66],
  [0.5, 38, 50, 57, 61, 64],
  [0.5, 38, 50, 57, 62, 66],
  // Bar 23–24: flag was still there Oh (5) — G4 B3 C#4 | D4 D4
  [1.0, 40, 52, 59, 64, 67],
  [1.0, 33, 45, 55, 61, 59],
  [1.0, 33, 45, 55, 64, 61],
  [2.0, 38, 50, 57, 66, 62],
  [1.0, 38, 50, 57, 66, 62],
  // Bar 25–26: say does that (_) star span-gled (6 + 1 mel) — G4 G4 G4 F#4 | E4 E4 E4
  [1.0, 43, 55, 59, 62, 67],
  [1.0, 43, 55, 59, 62, 67],
  [0.5, 43, 55, 59, 62, 67],
  [0.5, 42, 54, 57, 62, 66, true],
  [1.0, 40, 52, 55, 59, 64],
  [1.0, 36, 48, 55, 60, 64],
  [1.0, 33, 45, 55, 60, 64],
  // Bar 27–28: ban-ner (_) yet (_) wave (_) O'er the (6 + 3 mel) — A4 C5 B4 A4 G4 | G4 F#4 D4 D4
  [1.0, 33, 45, 57, 64, 69],
  [0.5, 36, 48, 60, 64, 72],
  [0.5, 43, 55, 62, 67, 71, true],
  [0.5, 38, 50, 60, 66, 69],
  [0.5, 43, 55, 59, 62, 67, true],
  [1.0, 38, 50, 59, 62, 67],
  [1.0, 38, 50, 57, 62, 66, true],
  [0.5, 38, 50, 57, 62, 62],
  [0.5, 38, 50, 57, 62, 62],
  // Bar 29–30: land (_) of the free and the (6 + 1 mel) — G4. A4 B4 C5 | D5 G4 A4
  [1.5, 43, 55, 59, 62, 67],
  [0.5, 38, 50, 57, 62, 69, true],
  [0.5, 43, 55, 59, 62, 71],
  [0.5, 36, 48, 60, 67, 72],
  [2.0, 38, 50, 62, 66, 74],
  [0.5, 43, 55, 59, 62, 67],
  [0.5, 38, 50, 60, 66, 69],
  // Bar 31–32: home of the brave (4) — B4. C5 A4 | G4
  [1.5, 38, 50, 59, 67, 71],
  [0.5, 36, 48, 60, 67, 72],
  [1.0, 38, 50, 60, 66, 69],
  [3.0, 43, 55, 59, 62, 67],
];

/**
 * Demo 21: "God Save the Queen" (Traditional British Royal Anthem, 1745)
 * 5-Voice Royal Choir · F Major (3/4), 2 verses (76 syllables + 4 melismas = 80 notes).
 */
const GOD_SAVE_QUEEN_LYRICS = `God save our gra-cious Queen
Long live our no-ble Queen
God save the Queen
Send her vic-to-ri-ous
Hap-py and glo-ri-ous
Long to reign o-ver us
God save the Queen
Thy choi-cest gifts in store
On her be pleased to pour
Long may she reign
May she de-fend our laws
And e-ver give us cause
To sing with heart and voice
God save the Queen`;

const GOD_SAVE_QUEEN_NO_LYRICS = `Gud sign vår nå-di-ge
Dron-ning så e-del nå
Gud sign vår mor
Gi hen-ne sei-ers-glans
Lyk-ke og æ-res-krans
Len-ge hun sty-re må
Gud sign vår mor
Ga-ver i o-ver-flod
Skjenk hen-ne mild og god
Len-ge hun rå
Må hun vår lov be-stå
Og gi oss grunn til sang
Med hjer-te og med røst
Gud sign vår mor`;

const GOD_SAVE_QUEEN_VERSE_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 1–2: God save our gra-cious Queen (6) — F4 F4 G4 | E4. F4 G4
  [1.0, 41, 53, 57, 60, 65],
  [1.0, 41, 53, 57, 60, 65],
  [1.0, 38, 50, 57, 62, 67],
  [1.5, 36, 48, 55, 60, 64],
  [0.5, 36, 48, 55, 60, 65],
  [1.0, 36, 48, 55, 64, 67],
  // Bar 3–4: Long live our no-ble Queen (6) — A4 A4 Bb4 | A4. G4 F4
  [1.0, 41, 53, 60, 65, 69],
  [1.0, 38, 50, 60, 65, 69],
  [1.0, 34, 46, 58, 65, 70],
  [1.5, 36, 48, 60, 65, 69],
  [0.5, 36, 48, 58, 64, 67],
  [1.0, 41, 53, 57, 60, 65],
  // Bar 5–6: God save the Queen (4) — G4 F4 E4 | F4
  [1.0, 34, 46, 58, 62, 67],
  [1.0, 36, 48, 57, 60, 65],
  [1.0, 36, 48, 55, 60, 64],
  [3.0, 41, 53, 57, 60, 65],
  // Bar 7–8: Send her vic-to-ri-ous (6) — C5 C5 C5 | C5. Bb4 A4
  [1.0, 41, 53, 60, 65, 72],
  [1.0, 41, 53, 60, 65, 72],
  [1.0, 41, 53, 60, 65, 72],
  [1.5, 41, 53, 60, 65, 72],
  [0.5, 34, 46, 58, 65, 70],
  [1.0, 41, 53, 60, 65, 69],
  // Bar 9–10: Hap-py and glo-ri-ous (6) — Bb4 Bb4 Bb4 | Bb4. A4 G4
  [1.0, 34, 46, 58, 65, 70],
  [1.0, 36, 48, 58, 64, 70],
  [1.0, 36, 48, 58, 64, 70],
  [1.5, 36, 48, 58, 64, 70],
  [0.5, 41, 53, 60, 65, 69],
  [1.0, 36, 48, 55, 64, 67],
  // Bar 11–12: Long to (_) reign (_) o-ver us (6 + 2 mel) — A4 Bb4 A4 G4 F4 | A4. Bb4 C5
  [1.0, 41, 53, 60, 65, 69],
  [0.5, 34, 46, 58, 65, 70],
  [0.5, 41, 53, 60, 65, 69, true],
  [0.5, 36, 48, 58, 64, 67],
  [0.5, 41, 53, 57, 60, 65, true],
  [1.5, 41, 53, 60, 65, 69],
  [0.5, 34, 46, 58, 65, 70],
  [1.0, 41, 53, 60, 65, 72],
  // Bar 13–14: God (_) save the Queen (4 + 1 mel) — D5 Bb4 A4 G4 | F4
  [0.5, 34, 46, 58, 62, 74],
  [0.5, 34, 46, 58, 65, 70, true],
  [1.0, 36, 48, 60, 65, 69],
  [1.0, 36, 48, 58, 64, 67],
  [3.0, 41, 53, 57, 60, 65],
];

const GOD_SAVE_QUEEN_CHORDS = [
  ...GOD_SAVE_QUEEN_VERSE_CHORDS,
  ...GOD_SAVE_QUEEN_VERSE_CHORDS,
];

/**
 * Demo 22: "Battle Hymn of the Republic" (William Steffe / Julia Ward Howe, 1861)
 * 5-Voice Ceremonial March Choir · C Major (4/4), 2 verses + 2 choruses (161 syllables).
 */
const BATTLE_HYMN_LYRICS = `Mine eyes have seen the glo-ry of the com-ing of the Lord
He is tram-pling out the vin-tage where the grapes of wrath are stored
He hath loosed the fate-ful light-ning of His ter-ri-ble swift sword
His truth is march-ing on
Glo-ry glo-ry hal-le-lu-jah
Glo-ry glo-ry hal-le-lu-jah
Glo-ry glo-ry hal-le-lu-jah
His truth is march-ing on
In the beau-ty of the li-lies Christ was born a-cross the sea
With a glo-ry in His bo-som that trans-fig-ures you and me
As He died to make men ho-ly let us live to make men free
While God is march-ing on
Glo-ry glo-ry hal-le-lu-jah
Glo-ry glo-ry hal-le-lu-jah
Glo-ry glo-ry hal-le-lu-jah
His truth is march-ing on`;

const BATTLE_HYMN_NO_LYRICS = `Mitt ø-ye så den her-lig-het da Her-ren skri-der frem
Han skal knu-se vre-dens dru-er i den sto-re vin-pres-sen
Han har løst det kla-re ly-net fra sitt fryk-te-li-ge sverd
Hans sann-het skri-der frem
Æ-re æ-re hal-le-lu-ja
Æ-re æ-re hal-le-lu-ja
Æ-re æ-re hal-le-lu-ja
Hans sann-het skri-der frem
Blant de skjøn-ne lil-jer ble vår frel-ser født langt o-ver hav
Med en her-lig-het i hjer-tet som for-vand-ler deg og meg
Som Han dø-de for vår fred så la oss kjem-pe fol-ket fri
Mens Gud selv skri-der frem
Æ-re æ-re hal-le-lu-ja
Æ-re æ-re hal-le-lu-ja
Æ-re æ-re hal-le-lu-ja
Hans sann-het skri-der frem`;

const BATTLE_HYMN_VERSE_BODY: Array<[number, number, number, number, number, number]> = [
  // Bar 1 (8 events, 4.0 beats, C)
  [0.75, 36, 43, 48, 52, 55],
  [0.25, 36, 43, 48, 52, 55],
  [0.75, 36, 43, 48, 52, 55],
  [0.25, 36, 43, 48, 50, 53],
  [0.75, 36, 43, 48, 52, 52],
  [0.25, 36, 43, 48, 52, 55],
  [0.75, 36, 48, 52, 55, 60],
  [0.25, 36, 48, 52, 55, 62],
  // Bar 2 (7 events, 4.0 beats, C -> G)
  [0.75, 36, 48, 55, 60, 64],
  [0.25, 36, 48, 55, 60, 64],
  [0.75, 36, 48, 55, 60, 64],
  [0.25, 36, 48, 55, 60, 62],
  [1.5, 36, 48, 52, 55, 60],
  [0.25, 36, 48, 52, 55, 60],
  [0.25, 43, 47, 50, 55, 59],
  // Bar 3 (8 events, 4.0 beats, F)
  [0.75, 41, 45, 48, 53, 57],
  [0.25, 41, 45, 48, 53, 57],
  [0.75, 41, 45, 48, 53, 57],
  [0.25, 41, 48, 53, 55, 59],
  [0.75, 41, 48, 53, 57, 60],
  [0.25, 41, 48, 53, 55, 59],
  [0.75, 41, 45, 48, 53, 57],
  [0.25, 41, 45, 48, 53, 57],
  // Bar 4 (7 events, 4.0 beats, C)
  [0.75, 36, 43, 48, 52, 55],
  [0.25, 36, 43, 48, 52, 55],
  [0.75, 36, 43, 48, 52, 52],
  [0.25, 36, 43, 48, 52, 55],
  [1.5, 36, 43, 48, 52, 55],
  [0.25, 36, 43, 48, 52, 55],
  [0.25, 36, 43, 48, 52, 55],
  // Bar 5 (8 events, 4.0 beats, C)
  [0.75, 36, 43, 48, 52, 55],
  [0.25, 36, 43, 48, 52, 55],
  [0.75, 36, 43, 48, 52, 55],
  [0.25, 36, 43, 48, 50, 53],
  [0.75, 36, 43, 48, 52, 52],
  [0.25, 36, 43, 48, 52, 55],
  [0.75, 36, 48, 52, 55, 60],
  [0.25, 36, 48, 52, 55, 62],
  // Bar 6 (6 events, 4.0 beats, C -> E7 -> Am)
  [0.75, 36, 48, 55, 60, 64],
  [0.25, 36, 48, 55, 60, 64],
  [0.75, 40, 47, 52, 56, 64],
  [0.25, 40, 47, 52, 56, 62],
  [1.5, 33, 45, 52, 57, 60],
  [0.5, 33, 45, 52, 57, 60],
  // Bar 7 (4 events, 4.0 beats, Dm -> C/G -> G7)
  [1.0, 38, 45, 53, 57, 62],
  [1.0, 38, 45, 53, 57, 62],
  [1.0, 43, 48, 52, 55, 60],
  [1.0, 43, 47, 53, 55, 59],
  // Bar 8 (1 event, 4.0 beats, C)
  [4.0, 36, 48, 52, 55, 60],
];

const BATTLE_HYMN_CHORUS_BODY: Array<[number, number, number, number, number, number]> = [
  // Bar 9 (6 events, 4.0 beats, C)
  [1.5, 36, 43, 48, 52, 55],
  [0.5, 36, 43, 48, 50, 53],
  [0.75, 36, 43, 48, 52, 52],
  [0.25, 36, 43, 48, 52, 55],
  [0.75, 36, 48, 52, 55, 60],
  [0.25, 36, 48, 52, 55, 62],
  // Bar 10 (2 events, 4.0 beats, C)
  [2.0, 36, 48, 55, 60, 64],
  [2.0, 36, 48, 52, 55, 60],
  // Bar 11 (6 events, 4.0 beats, F)
  [1.5, 41, 45, 48, 53, 57],
  [0.5, 41, 48, 53, 55, 59],
  [0.75, 41, 48, 53, 57, 60],
  [0.25, 41, 48, 53, 55, 59],
  [0.75, 41, 45, 48, 53, 57],
  [0.25, 41, 45, 48, 53, 57],
  // Bar 12 (2 events, 4.0 beats, C)
  [2.0, 36, 43, 48, 52, 55],
  [2.0, 36, 43, 48, 52, 52],
  // Bar 13 (6 events, 4.0 beats, C)
  [1.5, 36, 43, 48, 52, 55],
  [0.5, 36, 43, 48, 50, 53],
  [0.75, 36, 43, 48, 52, 52],
  [0.25, 36, 43, 48, 52, 55],
  [0.75, 36, 48, 52, 55, 60],
  [0.25, 36, 48, 52, 55, 62],
  // Bar 14 (3 events, 4.0 beats, E7 -> Am)
  [2.0, 40, 47, 52, 56, 64],
  [1.5, 33, 45, 52, 57, 60],
  [0.5, 33, 45, 52, 57, 60],
  // Bar 15 (4 events, 4.0 beats, Dm -> C/G -> G7)
  [1.0, 38, 45, 53, 57, 62],
  [1.0, 38, 45, 53, 57, 62],
  [1.0, 43, 48, 52, 55, 60],
  [1.0, 43, 47, 53, 55, 59],
];

const BATTLE_HYMN_CHORDS: Array<[number, number, number, number, number, number]> = [
  // Verse 1 pickup ("Mine")
  [0.5, 36, 43, 48, 52, 55],
  ...BATTLE_HYMN_VERSE_BODY,
  ...BATTLE_HYMN_CHORUS_BODY,
  // Chorus 1 final "on" + Verse 2 pickup ("In the")
  [3.5, 36, 48, 52, 55, 60],
  [0.25, 36, 43, 48, 52, 55],
  [0.25, 36, 43, 48, 52, 55],
  ...BATTLE_HYMN_VERSE_BODY,
  ...BATTLE_HYMN_CHORUS_BODY,
  // Chorus 2 final "on"
  [4.0, 36, 48, 52, 55, 60],
];

/**
 * Demo 23: "Ievan Polkka" (Traditional Finnish / Loituma 1995)
 * 5-Voice Finnish Polka · A Minor (4/4, 128 BPM), Lead (256 syllables) + 4 Oom-Pah Bassing Voices.
 */
const IEVAN_POLKKA_LYRICS = `Na-pu-ris-ta kuu-lu se pol-kan
tah-ti ja-la-ka-ni kut-ti
Ie-van ei-ti se tyt-to-a
vah-ti vaan nyt se paas-ti ja
Sal-me-la-la soi se pol-kan
tah-ti ja-la-ka-ni kut-ti
Ie-va hy-my-li ka-ve-ri
tans-si pit-kan y-on vaan hei
Sal-me-la-la soi se pol-kan
tah-ti ja-la-ka-ni kut-ti
Ie-va tans-si pol-kan tah-ti
nyt mei-dan kyl-la soi ja hei
Sal-me-la-la soi se pol-kan
tah-ti ja-la-ka-ni kut-ti
Ie-va tans-si pol-kan tah-ti
nyt mei-dan kyl-la soi hei nyt
Ra-tsa-tsa ja-ri-bi-da-bi
la-ba-ri-la-ba-ri-la-ba
a-ba-ri-pa-ta-pa-ri-pa
ri-ba-ri-bi-sta-an-ja-ba
Jak-su-pak-su-pak-su-pa-ri
ja-ri-bi-da-bi-da-ba-da
ri-ba-ri-ba-ri-ba-ri-ba
ja-ri-ba-ri-bi-da-ba-da
Jak-su-pak-su-pa-ri-ba-da
ri-ba-ri-ba-ri-ba-da-ba
ja-ri-bi-da-bi-da-ba-da
ri-ba-ri-bi-sta-an-ja-ba
Jak-su-pak-su-pa-ri-ba-da
ri-ba-ri-ba-ri-ba-da-ba
ja-ri-bi-da-bi-da-ba-da
ri-ba-ri-bi-sta-an-hei`;

const IEVAN_POLKKA_NO_LYRICS = `Fra na-bo-hu-set så hø-res nå
pol-ka og fot-en den slår takt
Ie-va hun dans-er på gul-vet
he-le den ly-se natt så glad
Trekk-spil-let la-ter og klang-en
løf-ter oss opp i en glad dans
Bas-sen den pum-per i tak-ten
he-le den ly-se natt så hei
Hei og hå nå dan-ser al-le
pol-ka gjen-nom he-le sa-len
Ie-va ler og sving-er rundt nå
til mor-gen-so-la står så hei
Hei og hå nå dan-ser al-le
pol-ka gjen-nom he-le sa-len
Ie-va ler og sving-er rundt nå
til mor-gen-so-la står i kveld
Ra-tsa-tsa ja-ri-bi-da-bi
la-ba-ri-la-ba-ri-la-ba
a-ba-ri-pa-ta-pa-ri-pa
ri-ba-ri-bi-sta-an-ja-ba
Jak-su-pak-su-pak-su-pa-ri
ja-ri-bi-da-bi-da-ba-da
ri-ba-ri-ba-ri-ba-ri-ba
ja-ri-ba-ri-bi-da-ba-da
Jak-su-pak-su-pa-ri-ba-da
ri-ba-ri-ba-ri-ba-da-ba
ja-ri-bi-da-bi-da-ba-da
ri-ba-ri-bi-sta-an-ja-ba
Jak-su-pak-su-pa-ri-ba-da
ri-ba-ri-ba-ri-ba-da-ba
ja-ri-bi-da-bi-da-ba-da
ri-ba-ri-bi-sta-an-hei`;

function makeIevanPart1(nextPickupMidi: number): Array<[number, number]> {
  return [
    // Bar 1 (Am | Am): A3 A3 B3 C4 | A3 A3 C4 C4
    [0.5, 57], [0.5, 57], [0.5, 59], [0.5, 60], [0.5, 57], [0.5, 57], [0.5, 60], [0.5, 60],
    // Bar 2 (G | Am): B3 G3 G3 B3 | C4 A3 A3 E3
    [0.5, 59], [0.5, 55], [0.5, 55], [0.5, 59], [0.5, 60], [0.5, 57], [0.5, 57], [0.5, 52],
    // Bar 3 (Am | Am): A3 A3 B3 C4 | A3 A3 C4 C4
    [0.5, 57], [0.5, 57], [0.5, 59], [0.5, 60], [0.5, 57], [0.5, 57], [0.5, 60], [0.5, 60],
    // Bar 4 (C | Am): E4 E4 D4 C4 | B3 C4 A3 <nextPickupMidi>
    [0.5, 64], [0.5, 64], [0.5, 62], [0.5, 60], [0.5, 59], [0.5, 60], [0.5, 57], [0.5, nextPickupMidi],
  ];
}

function makeIevanPart2(nextPickupMidi: number | null): Array<[number, number]> {
  return [
    // Bar 1 (Am | G): E4 E4 E4 D4 | C4 B3 G3 B3
    [0.5, 64], [0.5, 64], [0.5, 64], [0.5, 62], [0.5, 60], [0.5, 59], [0.5, 55], [0.5, 59],
    // Bar 2 (G | Am): D4 D4 D4 C4 | B3 C4 A3 C4
    [0.5, 62], [0.5, 62], [0.5, 62], [0.5, 60], [0.5, 59], [0.5, 60], [0.5, 57], [0.5, 60],
    // Bar 3 (Am | G): E4 E4 E4 D4 | C4 B3 G3 B3
    [0.5, 64], [0.5, 64], [0.5, 64], [0.5, 62], [0.5, 60], [0.5, 59], [0.5, 55], [0.5, 59],
    // Bar 4 (G | Am): D4 D4 D4 C4 | B3 C4 A3 (<nextPickupMidi> or 1.0 hold)
    [0.5, 62], [0.5, 62], [0.5, 62], [0.5, 60], [0.5, 59], [0.5, 60],
    ...(nextPickupMidi !== null
      ? ([[0.5, 57], [0.5, nextPickupMidi]] as Array<[number, number]>)
      : ([[1.0, 57]] as Array<[number, number]>)),
  ];
}

const IEVAN_POLKKA_LEAD_NOTES: NoteEvent[] = makeTrackNotes([
  [0.5, 52],
  ...makeIevanPart1(52),
  ...makeIevanPart1(60),
  ...makeIevanPart2(60),
  ...makeIevanPart2(52),
  ...makeIevanPart1(52),
  ...makeIevanPart1(60),
  ...makeIevanPart2(60),
  ...makeIevanPart2(null),
]);

function buildIevanOomPahTracks(): {
  subBass: NoteEvent[];
  bass: NoteEvent[];
  baritone: NoteEvent[];
  tenor: NoteEvent[];
} {
  const subBass: NoteEvent[] = [];
  const bass: NoteEvent[] = [];
  const baritone: NoteEvent[] = [];
  const tenor: NoteEvent[] = [];

  type ChordKey = 'Am' | 'Am2' | 'G' | 'C';
  const part1Chords: ChordKey[] = ['Am', 'Am2', 'G', 'Am', 'Am', 'Am2', 'C', 'Am'];
  const part2Chords: ChordKey[] = ['Am', 'G', 'G', 'Am', 'Am', 'G', 'G', 'Am'];
  const allSlots: ChordKey[] = [
    ...part1Chords,
    ...part1Chords,
    ...part2Chords,
    ...part2Chords,
    ...part1Chords,
    ...part1Chords,
    ...part2Chords,
    ...part2Chords,
  ];

  const voicings: Record<
    ChordKey,
    { sub: number; subAlt: number; bass: number; bassAlt: number; bari: number; tenor: number }
  > = {
    Am: { sub: 33, subAlt: 40, bass: 45, bassAlt: 40, bari: 48, tenor: 52 },
    Am2: { sub: 33, subAlt: 40, bass: 45, bassAlt: 40, bari: 48, tenor: 52 },
    G: { sub: 31, subAlt: 38, bass: 43, bassAlt: 50, bari: 47, tenor: 50 },
    C: { sub: 36, subAlt: 43, bass: 48, bassAlt: 43, bari: 48, tenor: 52 },
  };

  allSlots.forEach((chord, slotIdx) => {
    const slotStart = 0.5 + slotIdx * 2;
    const isFinalSlot = slotIdx === allSlots.length - 1;
    const v = voicings[chord];

    if (isFinalSlot) {
      subBass.push({ startBeat: slotStart, durationBeats: 1.5, midiNote: v.sub });
      bass.push({ startBeat: slotStart, durationBeats: 1.5, midiNote: v.bass });
      baritone.push({ startBeat: slotStart, durationBeats: 1.5, midiNote: v.bari });
      tenor.push({ startBeat: slotStart, durationBeats: 1.5, midiNote: v.tenor });
      return;
    }

    // Double-time polka oom-pah: bass roots/fifths on beats 1,2,3,4; chords on the '&' offbeats
    subBass.push({ startBeat: slotStart + 0.0, durationBeats: 0.36, midiNote: v.sub });
    subBass.push({ startBeat: slotStart + 1.0, durationBeats: 0.36, midiNote: v.subAlt });

    bass.push({ startBeat: slotStart + 0.0, durationBeats: 0.36, midiNote: v.bass });
    bass.push({ startBeat: slotStart + 1.0, durationBeats: 0.36, midiNote: v.bassAlt });

    baritone.push({ startBeat: slotStart + 0.5, durationBeats: 0.32, midiNote: v.bari });
    baritone.push({ startBeat: slotStart + 1.5, durationBeats: 0.32, midiNote: v.bari });

    tenor.push({ startBeat: slotStart + 0.5, durationBeats: 0.32, midiNote: v.tenor });
    tenor.push({ startBeat: slotStart + 1.5, durationBeats: 0.32, midiNote: v.tenor });
  });

  return { subBass, bass, baritone, tenor };
}

const IEVAN_OOM_PAH = buildIevanOomPahTracks();

/**
 * Demo 24: "Bruremarsj fra Lødingen" (Trad. Nordland / Halvdan Sivertsen)
 * 5-Voice Nordic Wedding March · G Major / E Minor (4/4, 120 beats = 85.7s @ 84 BPM).
 * Authentic A–B–A melody & 2nd harmony voice (Tenor) transcribed from Cantando score (Arne Bech, transposed to G Major / E Minor);
 * 209 pitched notes across 203 syllables (including Lombardic Scotch-snap melismas on "kjæ-", "vår-", and "å").
 */
const BRUREMARSJ_LYRICS = `First you said no, then you said yes, then you said dear-est of mine
And I stand proud here for you, while you shine soft and fine
And the wed-ding march plays, the wed-ding march plays, it be-longs to this day
For we are giv-en this life to live side by side

And we know not the path-way, it is eas-y to get lost
And we feel so small, oh so small at times while life is so vast
And joy is as frail as a bloom, and it can with-er, it can break
Yet love be-neath it is a root that lives though blos-soms fade
Hold each mo-ment, take it with you, all that we won
In the dark-ness lin-gers all the beau-ty we found
All the beau-ty we found

First you said no, then you said yes, then you said dear-est of mine
And I stand proud here for you, while you shine soft and fine
And the wed-ding march plays, the wed-ding march plays, it be-longs to this day
For we are giv-en this life to live side by side`;

const BRUREMARSJ_NO_LYRICS = `Først sa du nei, så sa du ja, så sa du kjæ-res-ten min
Og æ står stas-kar førr dæ, og du e sil-ke-fin
Og bru-re-marsj-en går, bru-re-marsj-en går, den e vår-res i dag
Førr vi får lov av li-vet å le-ve i lag

Og vi vet ik-ke vei-en, det e lett å gå sæ bort
Og vi e så små, e så små i blant og li-vet så stort
Og lyk-ka e skjør som en blomst, og den kan vis-ne den kan knekk
Men kjær-lig-he-ta e ei rot som lev om blom-sten brekk
Øy-e-blik-kan, ta dem med dæ, lyk-ka vi vant
Midt i mør-ket fin-nes alt det fi-ne vi fant
Alt det fi-ne vi fant

Først sa du nei, så sa du ja, så sa du kjæ-res-ten min
Og æ står stas-kar førr dæ, og du e sil-ke-fin
Og bru-re-marsj-en går, bru-re-marsj-en går, den e vår-res i dag
Førr vi får lov av li-vet å le-ve i lag`;

const BRUREMARSJ_PICKUP: Array<[number, number, number, number, number, number, boolean?]> = [
  // Pickup: Først (.5) sa (.25) du (.25) — G
  [0.5, 31, 38, 43, 43, 47],
  [0.25, 31, 38, 43, 43, 47],
  [0.25, 31, 38, 43, 47, 50],
];

const BRUREMARSJ_REPRISE_PICKUP: Array<[number, number, number, number, number, number, boolean?]> = [
  // Reprise E pickup: Først (.5) sa (.25) du (.25) — stepwise D -> C -> D into G
  [0.5, 38, 42, 45, 45, 50],
  [0.25, 36, 40, 43, 48, 52],
  [0.25, 38, 42, 45, 50, 54],
];

const BRUREMARSJ_A_BODY: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 2 (2.0): nei, (1) så (.5) sa (.25) du (.25) — clean G -> D -> G
  [1.0, 31, 43, 47, 50, 55],
  [0.5, 31, 43, 47, 50, 55],
  [0.25, 38, 42, 45, 50, 54],
  [0.25, 31, 43, 47, 50, 55],
  // Bar 3 (2.0): ja, (1) så (.5) sa (.25) du (.25) — D -> G/B
  [1.0, 38, 45, 50, 54, 57],
  [0.5, 38, 45, 50, 54, 57],
  [0.25, 38, 45, 50, 54, 57],
  [0.25, 35, 43, 50, 55, 59],
  // Bar 4 (2.0): kjæ- (.25 + .75 mel) res- (.75) ten (.25) — C/G -> G -> C (Lead C4-B3-G3-E3)
  [0.25, 31, 43, 48, 52, 60],
  [0.75, 31, 43, 50, 55, 59, true],
  [0.75, 31, 43, 47, 50, 55],
  [0.25, 36, 40, 43, 48, 52],
  // Bar 5 (2.0): min (.75) Og (.25) æ (.5) står (.5) — C -> Am -> Em (Lead E3-E3-A3-B3)
  [0.75, 36, 40, 43, 48, 52],
  [0.25, 36, 40, 43, 48, 52],
  [0.5, 33, 40, 45, 48, 57],
  [0.5, 40, 43, 47, 52, 59],
  // Bar 6 (2.0): stas- (1) kar (.75) førr (.25) — Am -> Am7 -> D6 (Tenor E3 -> G3 -> F#3)
  [1.0, 33, 40, 45, 52, 60],
  [0.75, 33, 45, 48, 55, 60],
  [0.25, 38, 45, 50, 54, 59],
  // Bar 7 (2.0): dæ, (1.5) og (.5) — D -> A7
  [1.5, 38, 45, 50, 54, 57],
  [0.5, 33, 40, 45, 52, 55],
  // Bar 8 (2.0): du (.75) e (.25) sil- (.75) ke- (.25) — D -> G/D -> A13 -> A (Lead F#3-G3-F#3-E3, Tenor C#3)
  [0.75, 38, 42, 45, 50, 54],
  [0.25, 38, 43, 47, 50, 55],
  [0.75, 33, 40, 45, 49, 54],
  [0.25, 33, 40, 45, 49, 52],
  // Bar 9 (2.0): fin (.5) [rest .25] Og (.25) bru- (.25) re- (.25) marsj- (.25) en (.25)
  [0.5, 38, 42, 45, 45, 50],
  [0.25, 0, 0, 0, 0, 0],
  [0.25, 38, 42, 45, 45, 48],
  [0.25, 35, 38, 43, 43, 47],
  [0.25, 38, 38, 42, 42, 45],
  [0.25, 35, 38, 43, 43, 47],
  [0.25, 38, 43, 43, 47, 50],
  // Bar 10 (2.0): går, (1) bru- (.25) re- (.25) marsj- (.25) en (.25) — clean G -> D -> G
  [1.0, 31, 43, 47, 50, 55],
  [0.25, 31, 43, 47, 50, 55],
  [0.25, 31, 43, 47, 50, 55],
  [0.25, 38, 42, 45, 50, 54],
  [0.25, 31, 43, 47, 50, 55],
  // Bar 11 (2.0): går, (1.5) den (.25) e (.25) — D -> G/B -> C
  [1.5, 38, 45, 50, 54, 57],
  [0.25, 35, 43, 50, 55, 59],
  [0.25, 36, 43, 48, 52, 60],
  // Bar 12 (2.0): vår- (.25 + .75 mel) res (.5) i (.5) — C/G -> G -> D
  [0.25, 31, 43, 48, 52, 60],
  [0.75, 31, 43, 50, 55, 59, true],
  [0.5, 31, 43, 47, 50, 55],
  [0.5, 38, 42, 45, 50, 54],
  // Bar 13 (2.0): dag (1) [rest .5] Førr (.5) — G -> G/B leap
  [1.0, 31, 43, 47, 50, 55],
  [0.5, 0, 0, 0, 0, 0],
  [0.5, 35, 43, 50, 55, 62],
  // Bar 14 (2.0): vi (.75) får (.25) lov (.5) av (.5) — C (E4 climax!) -> G/B -> Am -> D
  [0.75, 36, 48, 52, 55, 64],
  [0.25, 35, 43, 50, 55, 59],
  [0.5, 33, 45, 52, 57, 60],
  [0.5, 38, 42, 45, 50, 57],
  // Bar 15 (2.0): li- (1) vet (.5) å (.25 + .25 mel) — G/D -> D -> C -> D
  [1.0, 38, 43, 47, 50, 55],
  [0.5, 38, 42, 45, 50, 54],
  [0.25, 36, 40, 43, 48, 52],
  [0.25, 38, 42, 45, 50, 54, true],
  // Bar 16 (2.0): le- (1) ve (.75) i (.25) — Plagal C -> Cadd9 -> D11
  [1.0, 36, 43, 48, 52, 55],
  [0.75, 36, 43, 48, 50, 55],
  [0.25, 38, 45, 45, 48, 55],
];

const BRUREMARSJ_B_SECTION: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 17 / Transition C (2.0): lag (1) | Og (.5) vi (.5) — G -> B (modulates to E Minor)
  [1.0, 31, 38, 43, 47, 55],
  [0.5, 35, 39, 42, 47, 54],
  [0.5, 35, 39, 42, 47, 51],
  // Bar 34 (2.0): vet (1) ik- (.75) ke (.25) — Em
  [1.0, 40, 40, 43, 47, 52],
  [0.75, 40, 40, 43, 47, 52],
  [0.25, 40, 40, 43, 47, 52],
  // Bar 35 (2.0): vei- (.5) en, (.5) det (.5) e (.5) — Em
  [0.5, 40, 40, 43, 47, 52],
  [0.5, 40, 40, 43, 47, 54],
  [0.5, 40, 43, 47, 52, 55],
  [0.5, 40, 40, 43, 47, 52],
  // Bar 36 (2.0): lett (.75) å (.25) gå (.5) sæ (.5) — B7 -> Em/B
  [0.75, 35, 42, 45, 51, 54],
  [0.25, 35, 42, 45, 51, 54],
  [0.5, 35, 42, 45, 51, 54],
  [0.5, 35, 40, 43, 47, 52],
  // Bar 37 (2.0): bort (.5) [rest .25] Og (.25) vi (.5) e (.25) så (.25) — B (B3->B2 octave leap) -> A -> B
  [0.5, 35, 39, 42, 47, 51],
  [0.25, 0, 0, 0, 0, 0],
  [0.25, 35, 42, 47, 51, 59],
  [0.5, 35, 39, 42, 42, 47],
  [0.25, 33, 37, 40, 45, 49],
  [0.25, 35, 39, 42, 47, 51],
  // Bar 38 (2.0): små, (1) e (.5) så (.5) — Em
  [1.0, 40, 40, 43, 47, 52],
  [0.5, 40, 40, 43, 47, 52],
  [0.5, 40, 40, 43, 47, 52],
  // Bar 39 (2.0): små (.75) i (.25) blant (.5) og (.5) — Em
  [0.75, 40, 40, 43, 47, 52],
  [0.25, 40, 40, 43, 47, 54],
  [0.5, 40, 43, 47, 52, 55],
  [0.5, 40, 40, 43, 47, 52],
  // Bar 40 (2.0): li- (1) vet (.75) så (.25) — Em -> B
  [1.0, 40, 43, 47, 52, 59],
  [0.75, 40, 47, 52, 55, 59],
  [0.25, 35, 39, 47, 54, 59],
  // Bar 41 (2.0): stort (.5) [rest .25] Og (.25) lyk- (.5) ka (.25) e (.25) — B -> A -> B (melodic minor ascent)
  [0.5, 35, 42, 51, 54, 59],
  [0.25, 0, 0, 0, 0, 0],
  [0.25, 35, 42, 51, 54, 59],
  [0.5, 35, 39, 42, 42, 47],
  [0.25, 33, 37, 40, 45, 49],
  [0.25, 35, 39, 42, 47, 51],
  // Bar 42 (2.0): skjør (1) som (.5) en (.5) — Em
  [1.0, 40, 40, 43, 47, 52],
  [0.5, 40, 40, 43, 47, 52],
  [0.5, 40, 40, 43, 47, 52],
  // Bar 43 (2.0): blomst, (.75) og (.25) den (.5) kan (.5) — Em
  [0.75, 40, 40, 43, 47, 52],
  [0.25, 40, 40, 43, 47, 54],
  [0.5, 40, 43, 47, 52, 55],
  [0.5, 40, 43, 47, 52, 55],
  // Bar 44 (2.0): vis- (.75) ne (.25) den (.5) kan (.5) — B7 -> Em/B
  [0.75, 35, 42, 45, 51, 54],
  [0.25, 35, 42, 45, 51, 54],
  [0.5, 35, 42, 45, 51, 54],
  [0.5, 35, 40, 43, 47, 52],
  // Bar 45 (2.0): knekk (1) [rest .5] Men (.5) — B -> G
  [1.0, 35, 39, 42, 47, 51],
  [0.5, 0, 0, 0, 0, 0],
  [0.5, 31, 43, 47, 50, 59],
  // Bar 46 (2.0): kjær- (.75) lig- (.25) he- (.5) ta (.5) — G -> D
  [0.75, 31, 43, 50, 55, 59],
  [0.25, 31, 43, 50, 55, 59],
  [0.5, 31, 43, 50, 55, 59],
  [0.5, 38, 45, 50, 54, 57],
  // Bar 47 (2.0): e (.5) ei (.5) rot (.5) som (.5) — Em -> D -> A7 -> A
  [0.5, 40, 43, 47, 52, 55],
  [0.5, 38, 42, 45, 50, 54],
  [0.5, 33, 40, 45, 52, 55],
  [0.5, 33, 40, 45, 49, 52],
  // Bar 48 (2.0): lev (.75) om (.25) blom- (.5) sten (.5) — B -> Em/B cadential 6/4
  [0.75, 35, 42, 47, 51, 59],
  [0.25, 35, 42, 47, 51, 59],
  [0.5, 35, 43, 47, 55, 59],
  [0.5, 35, 43, 47, 52, 59],
  // Bar 49 (2.0): brekk (1.5) [rest .5] — B
  [1.5, 35, 42, 47, 51, 59],
  [0.5, 0, 0, 0, 0, 0],
  // Bar 50 / Section D (2.0): Øy- (.25) e- (.75) blik- (.25) kan, (.75) — E Major (Scotch snap!)
  [0.25, 40, 44, 47, 52, 59],
  [0.75, 40, 44, 47, 52, 56],
  [0.25, 40, 44, 47, 51, 56],
  [0.75, 40, 40, 44, 47, 52],
  // Bar 51 (2.0): ta (.25) dem (.75) med (.25) dæ, (.75) — E Major
  [0.25, 40, 44, 47, 52, 59],
  [0.75, 40, 44, 47, 52, 56],
  [0.25, 40, 44, 47, 51, 56],
  [0.75, 40, 40, 44, 47, 52],
  // Bar 52 (2.0): lyk- (1) ka (.5) vi (.5) — A Major -> E Major
  [1.0, 33, 45, 49, 52, 61],
  [0.5, 33, 45, 49, 52, 57],
  [0.5, 40, 44, 47, 52, 56],
  // Bar 53 (2.0): vant (1) [rest 1] — A Major
  [1.0, 33, 40, 45, 49, 57],
  [1.0, 0, 0, 0, 0, 0],
  // Bar 54 (2.0): Midt (.75) i (.25) mør- (.75) ket (.25) — D Major
  [0.75, 38, 45, 50, 54, 57],
  [0.25, 38, 42, 45, 50, 54],
  [0.75, 38, 42, 45, 45, 50],
  [0.25, 38, 42, 45, 50, 54],
  // Bar 55 (2.0): fin- (.25) nes (.75) alt (.5) det (.5) — D Major
  [0.25, 38, 45, 50, 54, 57],
  [0.75, 38, 42, 45, 50, 54],
  [0.5, 38, 42, 45, 45, 50],
  [0.5, 38, 42, 45, 50, 54],
  // Bar 56 (2.0): fi- (1) ne (.5) vi (.5) — G Major -> D
  [1.0, 31, 43, 50, 55, 59],
  [0.5, 31, 43, 47, 50, 55],
  [0.5, 38, 42, 45, 50, 54],
  // Bar 57 (2.0): fant (1) Alt (.75) det (.25) — G -> Em -> B7
  [1.0, 31, 43, 47, 50, 55],
  [0.75, 40, 47, 52, 55, 59],
  [0.25, 35, 42, 47, 54, 57],
  // Bar 58 (2.0): fi- (1) ne (.5) vi (.5) — Em -> B
  [1.0, 40, 43, 47, 52, 55],
  [0.5, 35, 42, 45, 51, 54],
  [0.5, 35, 39, 42, 47, 51],
  // Bar 59 (3.0): fant (2.0 fermata) [rest 1.0] — Em
  [2.0, 40, 40, 43, 47, 52],
  [1.0, 0, 0, 0, 0, 0],
];

const BRUREMARSJ_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...BRUREMARSJ_PICKUP,
  ...BRUREMARSJ_A_BODY,
  ...BRUREMARSJ_B_SECTION,
  ...BRUREMARSJ_REPRISE_PICKUP,
  ...BRUREMARSJ_A_BODY,
  [3.0, 31, 38, 43, 47, 55],
];

/**
 * Demo 25: "Nearer, My God, to Thee" (Tune: "Bethany", Lowell Mason 1856)
 * 5-voice deep cathedral choir in G Major (4/4 time, 136 beats = 97.1s @ 84 BPM).
 * Authentic Bethany 4/4 melody verified against Mutopia Project (Brainard 1883) & Open Hymnal (Mason 1859):
 *   - Verse 1 (Bars 1-16, 64 beats): Classic Lowell Mason cathedral harmony
 *   - Verse 5 (Bars 17-32, 64 beats): Richer reharmonization (Bm7, Em7, Cmaj7, Am7, Cadd9, deceptive vi) + Oktavist lift
 *   - Plagal Amen (Bars 33-34, 8 beats): IV -> I (C -> G) dropping to Oktavist G1 (31)
 * English: Sarah Flower Adams (1841, Verses 1 & 5) | Norwegian: Norsk salmebok nr. 471 (Gustav Jensen, 1915, Verses 1 & 5).
 * 86 aligned syllables + 4 melismas (D3 -> G3 in Bars 7, 15, 23, 31) = 90 note events across EN & NO.
 */
const NEARER_MY_GOD_LYRICS = `Near-er, my God, to Thee,
Near-er to Thee!
E'en though it be a cross
That rais-eth me;
Still all my song shall be,
Near-er, my God, to Thee,
Near-er, my God, to Thee,
Near-er to Thee!

Or if, on joy-ful wing,
Cleav-ing the sky,
Sun, moon, and stars for-got,
Up-ward I fly,
Still all my song shall be,
Near-er, my God, to Thee,
Near-er, my God, to Thee,
Near-er to Thee!

A-men.`;

const NEARER_MY_GOD_NO_LYRICS = `Nær-me-re deg, min Gud,
nær-me-re deg,
om det et kors enn er
som løf-ter meg!
Sy-nes meg vei-en trang,
er det dog all min sang:
Nær-me-re deg, min Gud,
nær-me-re deg!

E-vi-ge Gud, til deg
leng-ter min sjel.
Her-re, du all-tid er
min lodd og del.
Tung el-ler lett min gang,
all-tid det blir min sang:
Nær-me-re deg, min Gud,
nær-me-re deg!

A-men.`;

// 5-voice cathedral chord format: [durationBeats, subBass, bass, baritone, tenor, lead, melisma?]
// Verse 1 (Bars 1-16, 64 beats): Classic Lowell Mason cathedral harmony in G Major (Lead D3-E4 = 50-64, Sub down to G1 = 31)
const NEARER_MY_GOD_V1_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 1: Near-er, my — G -> D -> Em
  [2.0, 31, 43, 50, 55, 59],
  [1.5, 38, 45, 50, 54, 57],
  [0.5, 40, 47, 52, 55, 55],
  // Bar 2: God, to Thee, — C
  [1.5, 36, 43, 48, 52, 55],
  [0.5, 36, 43, 48, 52, 52],
  [2.0, 36, 43, 48, 52, 52],
  // Bar 3: Near-er to — G -> G/B -> G
  [2.0, 31, 38, 43, 47, 50],
  [1.0, 35, 43, 47, 50, 55],
  [1.0, 31, 43, 50, 55, 59],
  // Bar 4: Thee! [rest] — D
  [3.0, 38, 45, 50, 54, 57],
  [1.0, 0, 0, 0, 0, 0],
  // Bar 5: E'en though it — G -> D -> Em
  [2.0, 31, 43, 50, 55, 59],
  [1.5, 38, 45, 50, 54, 57],
  [0.5, 40, 47, 52, 55, 55],
  // Bar 6: be a cross — C
  [1.5, 36, 43, 48, 52, 55],
  [0.5, 36, 43, 48, 52, 52],
  [2.0, 36, 43, 48, 52, 52],
  // Bar 7: That (_) rais-eth — G/D -> G/D (melisma) -> D -> D7
  [1.0, 38, 43, 47, 50, 50],
  [1.0, 38, 43, 47, 50, 55, true],
  [1.0, 38, 45, 50, 54, 54],
  [1.0, 38, 45, 48, 54, 57],
  // Bar 8: me; [rest] — G
  [3.0, 31, 43, 47, 50, 55],
  [1.0, 0, 0, 0, 0, 0],
  // Bar 9: Still all my — G -> C/G -> G (over G1 Oktavist pedal)
  [2.0, 31, 43, 50, 59, 62],
  [1.5, 31, 43, 52, 60, 64],
  [0.5, 31, 43, 50, 59, 62],
  // Bar 10: song shall be, — G
  [1.0, 31, 43, 50, 59, 62],
  [1.0, 31, 43, 50, 55, 59],
  [2.0, 31, 43, 50, 59, 62],
  // Bar 11: Near-er, my — G -> C -> G
  [2.0, 31, 43, 50, 59, 62],
  [1.5, 36, 48, 55, 60, 64],
  [0.5, 31, 43, 50, 59, 62],
  // Bar 12: God, to Thee, — D/F# -> G -> D
  [1.0, 42, 50, 54, 57, 62],
  [1.0, 31, 43, 50, 55, 59],
  [2.0, 38, 45, 50, 54, 57],
  // Bar 13: Near-er, my — G -> D -> Em
  [2.0, 31, 43, 50, 55, 59],
  [1.5, 38, 45, 50, 54, 57],
  [0.5, 40, 47, 52, 55, 55],
  // Bar 14: God, to Thee, — C
  [1.5, 36, 43, 48, 52, 55],
  [0.5, 36, 43, 48, 52, 52],
  [2.0, 36, 43, 48, 52, 52],
  // Bar 15: Near- (_) er to — G/D -> G/D (melisma) -> D -> D7
  [1.0, 38, 43, 47, 50, 50],
  [1.0, 38, 43, 47, 50, 55, true],
  [1.0, 38, 45, 50, 54, 54],
  [1.0, 38, 45, 48, 54, 57],
  // Bar 16: Thee! [rest] — G
  [3.0, 31, 43, 47, 50, 55],
  [1.0, 0, 0, 0, 0, 0],
];

// Verse 5 (Bars 17-32, 64 beats): Richer cathedral reharmonization + deeper Oktavist lift (100% diatonic G Major)
const NEARER_MY_GOD_V5_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 17: Or if, on — G -> Bm7 -> Em7
  [2.0, 31, 43, 50, 55, 59],
  [1.5, 35, 42, 50, 54, 57],
  [0.5, 40, 47, 50, 52, 55],
  // Bar 18: joy-ful wing, — Cmaj7 -> C -> Am7 (Oktavist A1 drop)
  [1.5, 36, 43, 47, 52, 55],
  [0.5, 36, 43, 48, 52, 52],
  [2.0, 33, 40, 43, 48, 52],
  // Bar 19: Cleav-ing the — G -> G/B -> Cmaj7 (rising Oktavist bass G1 -> B1 -> C2 -> D2)
  [2.0, 31, 38, 43, 47, 50],
  [1.0, 35, 43, 47, 50, 55],
  [1.0, 36, 43, 48, 52, 59],
  // Bar 20: sky, [rest] — D
  [3.0, 38, 45, 50, 54, 57],
  [1.0, 0, 0, 0, 0, 0],
  // Bar 21: Sun, moon, and — Em (deceptive minor warmth) -> D -> G/B
  [2.0, 40, 47, 52, 55, 59],
  [1.5, 38, 45, 50, 54, 57],
  [0.5, 35, 43, 47, 50, 55],
  // Bar 22: stars for-got, — Cadd9 -> C -> Am7
  [1.5, 36, 43, 50, 52, 55],
  [0.5, 36, 43, 48, 52, 52],
  [2.0, 33, 40, 43, 48, 52],
  // Bar 23: Up- (_) ward I — G/D -> G/D (melisma) -> D -> D7
  [1.0, 38, 43, 47, 50, 50],
  [1.0, 38, 43, 47, 50, 55, true],
  [1.0, 38, 45, 50, 54, 54],
  [1.0, 38, 45, 48, 54, 57],
  // Bar 24: fly, [rest] — G
  [3.0, 31, 43, 47, 50, 55],
  [1.0, 0, 0, 0, 0, 0],
  // Bar 25: Still all my — G -> Am7 -> G/B (soaring Oktavist climb G1 -> A1 -> B1)
  [2.0, 31, 43, 50, 59, 62],
  [1.5, 33, 45, 55, 60, 64],
  [0.5, 35, 47, 50, 55, 62],
  // Bar 26: song shall be, — Bm7 -> Em -> Em7
  [1.0, 35, 47, 54, 57, 62],
  [1.0, 40, 47, 52, 55, 59],
  [2.0, 40, 47, 55, 59, 62],
  // Bar 27: Near-er, my — G/B -> C -> G/B
  [2.0, 35, 47, 50, 55, 62],
  [1.5, 36, 48, 55, 60, 64],
  [0.5, 35, 47, 50, 55, 62],
  // Bar 28: God, to Thee, — D/F# -> G -> D7
  [1.0, 42, 50, 54, 57, 62],
  [1.0, 31, 43, 50, 55, 59],
  [2.0, 38, 45, 48, 54, 57],
  // Bar 29: Near-er, my — Em7 (deceptive vi7 cadence!) -> D -> G/B
  [2.0, 40, 47, 50, 55, 59],
  [1.5, 38, 45, 50, 54, 57],
  [0.5, 35, 43, 47, 50, 55],
  // Bar 30: God, to Thee, — C -> C -> Am7
  [1.5, 36, 43, 48, 52, 55],
  [0.5, 36, 43, 48, 52, 52],
  [2.0, 33, 40, 43, 48, 52],
  // Bar 31: Near- (_) er to — G/D -> G/D (melisma) -> D -> D7
  [1.0, 38, 43, 47, 50, 50],
  [1.0, 38, 43, 47, 50, 55, true],
  [1.0, 38, 45, 50, 54, 54],
  [1.0, 38, 45, 48, 54, 57],
  // Bar 32: Thee! [rest] — G (reverent breath before Plagal Amen)
  [3.0, 31, 43, 47, 50, 55],
  [1.0, 0, 0, 0, 0, 0],
];

// Bars 33-34 (8 beats): Solemn Plagal Amen (IV -> I: C -> G)
const NEARER_MY_GOD_AMEN_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  [4.0, 36, 43, 48, 52, 55],
  [4.0, 31, 43, 47, 50, 55],
];

const NEARER_MY_GOD_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...NEARER_MY_GOD_V1_CHORDS,
  ...NEARER_MY_GOD_V5_CHORDS,
  ...NEARER_MY_GOD_AMEN_CHORDS,
];

/**
 * Demo 26: "Alltid freidig når du går" (C. E. F. Weyse 1838 / Christian Richardt 1867, Norsk salmebok nr. 415)
 * 5-voice deep cathedral choir in D Major (4/4 time, 98 beats = 79.5s @ 74 BPM).
 * Authentic Weyse 4/4 melody & chromatic SATB harmony verified against Wikimedia Commons archival score:
 *   - Verses 1 & 2 (Bars 1-8, 32 beats each): Classic Weyse harmony (D-C#-B-A bass, E7/G#, E7/B->A, B7/F#->Em, G#dim7)
 *   - Verse 3 (Bars 17-24, 34 beats): Richer reharmonization (deceptive Bm, Gmaj7, Em7, Bm7) + 4.0-beat grand fermata
 * 78 aligned syllables + 12 melismas (4 per verse) = 90 note events across NO & EN.
 */
const ALLTID_FREIDIG_LYRICS = `Al-ways fear-less on your way
Walk-ing paths God know-eth,
Though your goal may wait a day
Till the world's end show-eth!

Nev-er fear the night's dark might,
Stars a-bove are shin-ing;
With the Lord's own prayer in sight,
You shall know no pin-ing.

Fight for all you hold most dear,
Die if so it call-eth!
Then shall life not seem se-vere,
Nor when death be-fall-eth.`;

const ALLTID_FREIDIG_NO_LYRICS = `All-tid frei-dig når du går
vei-er Gud tør kjen-ne,
selv om du til må-let når
først ved ver-dens en-de!

Ald-ri redd for mør-kets makt!
Stjer-ne-ne vil ly-se;
med et Fa-der-vår i pakt
skal du ald-ri gy-se.

Kjemp for alt hva du har kjært,
dø om så det gjel-der!
Da er li-vet ei så svært,
dø-den ik-ke hel-ler.`;

// 5-voice cathedral chord format: [durationBeats, subBass, bass, baritone, tenor, lead, melisma?]
// Verses 1 & 2 (32 beats, 30 notes: 26 syllables + 4 melismas at indices 9, 22, 24, 28)
const ALLTID_FREIDIG_V1_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 1: All-tid frei-dig — D -> A/C# -> G/B -> D/A (iconic descending Weyse bass)
  [1.5, 38, 45, 50, 54, 57],
  [0.5, 37, 45, 49, 52, 57],
  [1.0, 35, 43, 47, 50, 55],
  [1.0, 33, 42, 45, 50, 54],
  // Bar 2: når du går — E7/G# -> A7 -> D
  [1.5, 32, 40, 44, 50, 52],
  [0.5, 33, 40, 45, 49, 55],
  [2.0, 38, 42, 45, 50, 54],
  // Bar 3: vei-er (_) Gud tør — D -> A/C# -> A/C# (mel) -> E7/B -> A
  [1.5, 38, 45, 50, 54, 57],
  [0.25, 37, 45, 49, 52, 59],
  [0.25, 37, 45, 49, 52, 61, true],
  [1.0, 35, 44, 47, 56, 62],
  [1.0, 33, 45, 49, 52, 61],
  // Bar 4: kjen-ne, — E7 -> A (tonicized dominant half-cadence)
  [2.0, 40, 44, 50, 56, 59],
  [2.0, 33, 45, 49, 52, 57],
  // Bar 5: selv om du til — A -> B7/F# -> Em -> D/A
  [1.5, 33, 40, 45, 49, 52],
  [0.5, 42, 42, 47, 51, 54],
  [1.0, 40, 43, 47, 52, 55],
  [1.0, 33, 42, 45, 50, 54],
  // Bar 6: må-let når — G -> D/F# -> G#dim7 (Weyse dramatic chromatic climax)
  [1.0, 31, 43, 47, 55, 59],
  [1.0, 42, 45, 50, 54, 57],
  [2.0, 32, 44, 50, 53, 62],
  // Bar 7: først (_) ved (_) ver-dens — D/A -> A7 -> G/B -> D -> D/A -> A7
  [0.5, 33, 45, 50, 54, 62],
  [0.5, 33, 45, 49, 55, 61, true],
  [0.5, 35, 43, 47, 55, 59],
  [0.5, 38, 45, 50, 54, 57, true],
  [1.5, 33, 45, 50, 54, 57],
  [0.5, 33, 40, 45, 49, 55],
  // Bar 8: en- (_) de! — D/A -> A7 (mel) -> D
  [1.5, 38, 42, 45, 50, 54],
  [0.5, 33, 40, 45, 49, 52, true],
  [2.0, 38, 42, 45, 50, 50],
];

// Verse 3 ("Kjemp for alt hva du har kjært"): Richer cathedral reharmonization + 4.0-beat final fermata
const ALLTID_FREIDIG_V3_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 1: Kjemp for alt hva — D -> F#m/C# -> G/B -> D/A
  [1.5, 38, 45, 50, 54, 57],
  [0.5, 37, 45, 49, 54, 57],
  [1.0, 35, 43, 47, 50, 55],
  [1.0, 33, 42, 45, 50, 54],
  // Bar 2: du har kjært, — E7/G# -> A7 -> Bm (deceptive vi lift!)
  [1.5, 32, 40, 44, 50, 52],
  [0.5, 33, 40, 45, 49, 55],
  [2.0, 35, 42, 47, 50, 54],
  // Bar 3: dø om (_) så det — Gmaj7 (Oktavist G1) -> A/C# -> A/C# (mel) -> E7/B -> A
  [1.5, 31, 43, 47, 54, 57],
  [0.25, 37, 45, 49, 52, 59],
  [0.25, 37, 45, 49, 52, 61, true],
  [1.0, 35, 44, 47, 56, 62],
  [1.0, 33, 45, 49, 52, 61],
  // Bar 4: gjel-der! — E7 -> A7
  [2.0, 40, 44, 50, 56, 59],
  [2.0, 33, 43, 49, 52, 57],
  // Bar 5: Da er li-vet — A -> B7/F# -> Em7 -> D/A
  [1.5, 33, 40, 45, 49, 52],
  [0.5, 42, 42, 47, 51, 54],
  [1.0, 40, 43, 50, 52, 55],
  [1.0, 33, 42, 45, 50, 54],
  // Bar 6: ei så svært, — G (Oktavist G1) -> D/F# -> G#dim7
  [1.0, 31, 43, 47, 55, 59],
  [1.0, 42, 45, 50, 54, 57],
  [2.0, 32, 44, 50, 53, 62],
  // Bar 7: dø- (_) den (_) ik-ke — D/A -> A7 -> Bm7 -> Em7 -> D/A -> A7
  [0.5, 33, 45, 50, 54, 62],
  [0.5, 33, 45, 49, 55, 61, true],
  [0.5, 35, 42, 47, 57, 59],
  [0.5, 40, 43, 50, 55, 57, true],
  [1.5, 33, 45, 50, 54, 57],
  [0.5, 33, 40, 45, 49, 55],
  // Bar 8: hel- (_) ler. — D/A -> A7 (mel) -> D (4.0-beat grand fermata!)
  [1.5, 38, 42, 45, 50, 54],
  [0.5, 33, 40, 45, 49, 52, true],
  [4.0, 38, 42, 45, 50, 50],
];

const ALLTID_FREIDIG_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...ALLTID_FREIDIG_V1_CHORDS,
  ...ALLTID_FREIDIG_V1_CHORDS,
  ...ALLTID_FREIDIG_V3_CHORDS,
];

/**
 * Demo 27: "Erika" (Herms Niel, 1938 — Public Domain)
 * 5-voice German folk march arrangement in C Major (4/4).
 * 138 syllable-matched chord events (128 beats = 66.2s @ 116 BPM).
 */
const ERIKA_LYRICS = `Auf der Hei-de blüht ein klei-nes Blü-me-lein
und das heißt
E-ri-ka
Heiß von hun-dert-tau-send klei-nen Bie-ne-lein
wird um-schwärmt
E-ri-ka
Denn ihr Herz ist vol-ler Sü-ßig-keit
zar-ter Duft ent-strömt dem Blü-ten-kleid
Auf der Hei-de blüht ein klei-nes Blü-me-lein
und das heißt
E-ri-ka
In der Hei-mat wohnt ein klei-nes Mäg-de-lein
und das heißt
E-ri-ka
Die-ses Mä-del ist mein treu-es Schät-ze-lein
und mein Glück
E-ri-ka
Wenn das Hei-de-kraut rot-li-la blüht
sin-ge ich zum Gruß ihr die-ses Lied
Auf der Hei-de blüht ein klei-nes Blü-me-lein
und das heißt
E-ri-ka`;

const ERIKA_NO_LYRICS = `U-te på hei-a blom-strer en li-ten blomst
som het-er
E-ri-ka
Tu-sen-vis av små bi-er i som-mer-sol
sver-mer rundt
E-ri-ka
For i hjer-tet bor det søt-me nok
mil-de duf-ter strøm-mer fra dens drakt
U-te på hei-a blom-strer en li-ten blomst
som het-er
E-ri-ka
Hjem-me i dal-en bor det en li-ten mø
som het-er
E-ri-ka
Hun er min tro-fas-te skatt og min lyk-ke
og min trøst
E-ri-ka
Når lyng-blom-sten ly-ser rød og blå
syng-er jeg som hil-sen den-ne sang
U-te på hei-a blom-strer en li-ten blomst
som het-er
E-ri-ka`;

// Phrase A (4 bars = 16.0 beats, 17 notes, C Major with 2-beat march drum breaks)
const ERIKA_PHRASE_A: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 1: Auf der Hei-de blüht ein klei-nes (4.0 beats)
  [0.75, 36, 43, 48, 52, 52],
  [0.25, 36, 43, 48, 53, 53],
  [0.50, 36, 43, 48, 52, 55],
  [0.50, 36, 43, 48, 52, 55],
  [0.50, 36, 43, 48, 52, 55],
  [0.50, 36, 43, 48, 55, 60],
  [0.50, 36, 43, 52, 55, 60],
  [0.50, 36, 43, 52, 60, 64],
  // Bar 2: Blü-me-lein [rest] (4.0 beats)
  [0.75, 36, 48, 52, 60, 64],
  [0.25, 43, 47, 50, 59, 62],
  [1.00, 36, 43, 52, 55, 60],
  [2.00, 0, 0, 0, 0, 0],
  // Bar 3: und das heißt [rest] (4.0 beats)
  [0.50, 43, 47, 50, 55, 59],
  [0.50, 36, 48, 52, 55, 60],
  [1.00, 43, 47, 50, 59, 62],
  [2.00, 0, 0, 0, 0, 0],
  // Bar 4: E-ri-ka [rest] (4.0 beats)
  [0.50, 36, 48, 52, 60, 64],
  [0.50, 43, 47, 50, 59, 62],
  [1.00, 36, 43, 52, 55, 60],
  [2.00, 0, 0, 0, 0, 0],
];

// Phrase B (4 bars = 16.0 beats, 18 notes, C Major bridge)
const ERIKA_PHRASE_B: Array<[number, number, number, number, number, number, boolean?]> = [
  // Bar 9: Denn ihr Herz ist vol-ler Sü-ßig- (4.0 beats)
  [0.50, 36, 43, 48, 52, 55],
  [0.50, 36, 43, 52, 55, 60],
  [0.50, 43, 47, 50, 55, 59],
  [0.50, 43, 47, 50, 55, 59],
  [0.50, 43, 47, 50, 55, 59],
  [0.50, 43, 47, 50, 55, 59],
  [0.50, 41, 45, 50, 53, 57],
  [0.50, 43, 47, 50, 55, 59],
  // Bar 10: keit [rest] (4.0 beats)
  [2.00, 36, 43, 52, 55, 60],
  [2.00, 0, 0, 0, 0, 0],
  // Bar 11: zar-ter Duft ent-strömt dem Blü-ten- (4.0 beats)
  [0.50, 43, 47, 50, 55, 59],
  [0.50, 36, 48, 52, 55, 60],
  [0.50, 43, 47, 50, 59, 62],
  [0.50, 43, 47, 50, 59, 62],
  [0.50, 43, 47, 50, 59, 62],
  [0.50, 43, 47, 50, 59, 62],
  [0.50, 43, 50, 55, 59, 67],
  [0.50, 43, 47, 53, 59, 65],
  // Bar 12: kleid [rest] (4.0 beats)
  [2.00, 36, 48, 52, 60, 64],
  [2.00, 0, 0, 0, 0, 0],
];

const ERIKA_VERSE_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...ERIKA_PHRASE_A,
  ...ERIKA_PHRASE_A,
  ...ERIKA_PHRASE_B,
  ...ERIKA_PHRASE_A,
];

const ERIKA_CHORDS: Array<[number, number, number, number, number, number, boolean?]> = [
  ...ERIKA_VERSE_CHORDS,
  ...ERIKA_VERSE_CHORDS,
];

export const DEMO_SONGS: ChoirSong[] = [
  {
    id: 'auld-lang-syne',
    title: 'Auld Lang Syne',
    subtitle: '4-Voice Scottish Traditional · F Major',
    bpm: 90,
    reverbMix: 0.36,
    defaultLanguage: 'sc',
    lyrics: AULD_LANG_SYNE_LYRICS,
    norwegianLyrics: AULD_LANG_SYNE_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.68,
          gain: 1.05,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(AULD_LANG_SYNE_CHORDS.map(([d, b]) => [d, b])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.05,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.64,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(AULD_LANG_SYNE_CHORDS.map(([d, , r]) => [d, r])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 0.96,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.62,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(AULD_LANG_SYNE_CHORDS.map(([d, , , t]) => [d, t])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 0.88,
          pan: 0.12,
          color: '#ff2e93',
          baseTenseness: 0.66,
          gain: 1.12,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(AULD_LANG_SYNE_CHORDS.map(([d, , , , l]) => [d, l])),
      },
    ],
  },
  {
    id: 'daisy-bell',
    title: 'Daisy Bell',
    subtitle: '4-Voice Waltz Choir · F Major (1961 Kelly-Lochbaum Tribute)',
    bpm: 156,
    reverbMix: 0.34,
    lyrics: DAISY_BELL_LYRICS,
    norwegianLyrics: DAISY_BELL_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.68,
          gain: 1.05,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(DAISY_BELL_CHORDS.map(([d, b]) => [d, b])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.05,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.64,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(DAISY_BELL_CHORDS.map(([d, , r]) => [d, r])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 0.96,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.62,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(DAISY_BELL_CHORDS.map(([d, , , t]) => [d, t])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 0.88,
          pan: 0.12,
          color: '#ff2e93',
          baseTenseness: 0.66,
          gain: 1.12,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(DAISY_BELL_CHORDS.map(([d, , , , l]) => [d, l])),
      },
    ],
  },
  {
    id: 'amazing-grace',
    title: 'Amazing Grace',
    subtitle: '4-Voice Deep Warm Choir · A Major (3/4)',
    bpm: 84,
    reverbMix: 0.34,
    lyrics: AMAZING_GRACE_LYRICS,
    norwegianLyrics: AMAZING_GRACE_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.88,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(AMAZING_GRACE_CHORDS.map(([d, b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.82,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(AMAZING_GRACE_CHORDS.map(([d, , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.82,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(AMAZING_GRACE_CHORDS.map(([d, , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.02,
          pan: 0.10,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.32,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(AMAZING_GRACE_CHORDS.map(([d, , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'deilig-er-jorden',
    title: 'Deilig er jorden',
    subtitle: '4-Voice Deep Norwegian Chorale · E Major (4/4)',
    bpm: 100,
    reverbMix: 0.32,
    defaultLanguage: 'no',
    lyrics: DEILIG_ER_JORDEN_LYRICS,
    norwegianLyrics: DEILIG_ER_JORDEN_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.88,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(DEILIG_ER_JORDEN_CHORDS.map(([d, b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.82,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(DEILIG_ER_JORDEN_CHORDS.map(([d, , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.82,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(DEILIG_ER_JORDEN_CHORDS.map(([d, , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.02,
          pan: 0.10,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.32,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(DEILIG_ER_JORDEN_CHORDS.map(([d, , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'loch-lomond',
    title: 'Loch Lomond',
    subtitle: '4-Voice Scottish Traditional · G Major (4/4)',
    bpm: 84,
    reverbMix: 0.44,
    defaultLanguage: 'sc',
    lyrics: LOCH_LOMOND_LYRICS,
    norwegianLyrics: LOCH_LOMOND_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 1.08,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(LOCH_LOMOND_CHORDS.map(([d, b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(LOCH_LOMOND_CHORDS.map(([d, , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(LOCH_LOMOND_CHORDS.map(([d, , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.02,
          pan: 0.10,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.14,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(LOCH_LOMOND_CHORDS.map(([d, , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'wild-rover',
    title: 'The Wild Rover',
    subtitle: '4-Voice Irish Traditional · G Major (3/4)',
    bpm: 152,
    reverbMix: 0.38,
    defaultLanguage: 'ie',
    lyrics: WILD_ROVER_LYRICS,
    norwegianLyrics: WILD_ROVER_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 1.08,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(WILD_ROVER_CHORDS.map(([d, b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(WILD_ROVER_CHORDS.map(([d, , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(WILD_ROVER_CHORDS.map(([d, , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.02,
          pan: 0.10,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.14,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(WILD_ROVER_CHORDS.map(([d, , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'parting-glass',
    title: 'The Parting Glass',
    subtitle: '5-Voice Irish/Scottish Minor Choir · E Minor (4/4)',
    bpm: 88,
    reverbMix: 0.48,
    defaultLanguage: 'ie',
    lyrics: PARTING_GLASS_LYRICS,
    norwegianLyrics: PARTING_GLASS_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(PARTING_GLASS_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(PARTING_GLASS_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(PARTING_GLASS_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(PARTING_GLASS_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.01,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(PARTING_GLASS_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'leave-her-johnny',
    title: 'Leave Her, Johnny',
    subtitle: '4-Voice Traditional Sea Shanty · F Major (4/4)',
    bpm: 112,
    reverbMix: 0.38,
    defaultLanguage: 'ie',
    lyrics: LEAVE_HER_JOHNNY_LYRICS,
    norwegianLyrics: LEAVE_HER_JOHNNY_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 1.08,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(LEAVE_HER_JOHNNY_CHORDS.map(([d, b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(LEAVE_HER_JOHNNY_CHORDS.map(([d, , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(LEAVE_HER_JOHNNY_CHORDS.map(([d, , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.02,
          pan: 0.10,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.14,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(LEAVE_HER_JOHNNY_CHORDS.map(([d, , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'shenandoah',
    title: 'Shenandoah',
    subtitle: '5-Voice American Folk Choir · G Major (4/4)',
    bpm: 60,
    reverbMix: 0.50,
    lyrics: SHENANDOAH_LYRICS,
    norwegianLyrics: SHENANDOAH_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SHENANDOAH_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SHENANDOAH_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SHENANDOAH_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SHENANDOAH_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.01,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SHENANDOAH_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'whiskey-in-the-jar',
    title: 'Whiskey in the Jar',
    subtitle: '4-Voice Irish Traditional · D Major (4/4)',
    bpm: 104,
    reverbMix: 0.38,
    defaultLanguage: 'ie',
    lyrics: WHISKEY_IN_THE_JAR_LYRICS,
    norwegianLyrics: WHISKEY_IN_THE_JAR_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 1.08,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(WHISKEY_IN_THE_JAR_CHORDS.map(([d, b]) => [d, b])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(WHISKEY_IN_THE_JAR_CHORDS.map(([d, , r]) => [d, r])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(WHISKEY_IN_THE_JAR_CHORDS.map(([d, , , t]) => [d, t])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.02,
          pan: 0.10,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.14,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(WHISKEY_IN_THE_JAR_CHORDS.map(([d, , , , l]) => [d, l])),
      },
    ],
  },
  {
    id: 'greensleeves',
    title: 'Greensleeves',
    subtitle: '5-Voice English Minor Choir · G Minor (6/8)',
    bpm: 78,
    reverbMix: 0.48,
    lyrics: GREENSLEEVES_LYRICS,
    norwegianLyrics: GREENSLEEVES_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GREENSLEEVES_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GREENSLEEVES_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GREENSLEEVES_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GREENSLEEVES_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.01,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GREENSLEEVES_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'vem-kan-segla',
    title: 'Hvem kan seile foruten vind',
    subtitle: '5-Voice Deep Nordic Minor Choir · G Minor (3/4)',
    bpm: 112,
    reverbMix: 0.50,
    defaultLanguage: 'no',
    lyrics: VEM_KAN_SEGLA_LYRICS,
    norwegianLyrics: VEM_KAN_SEGLA_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(VEM_KAN_SEGLA_CHORDS.map(([d, sb]) => [d, sb])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(VEM_KAN_SEGLA_CHORDS.map(([d, , b]) => [d, b])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(VEM_KAN_SEGLA_CHORDS.map(([d, , , r]) => [d, r])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(VEM_KAN_SEGLA_CHORDS.map(([d, , , , t]) => [d, t])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.01,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(VEM_KAN_SEGLA_CHORDS.map(([d, , , , , l]) => [d, l])),
      },
    ],
  },
  {
    id: 'mellom-bakkar-og-berg',
    title: 'Mellom bakkar og berg',
    subtitle: '5-Voice Norwegian Male Choir · A Minor (4/4)',
    bpm: 92,
    reverbMix: 0.48,
    defaultLanguage: 'no',
    lyrics: MELLOM_BAKKAR_LYRICS,
    norwegianLyrics: MELLOM_BAKKAR_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(MELLOM_BAKKAR_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(MELLOM_BAKKAR_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(MELLOM_BAKKAR_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(MELLOM_BAKKAR_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.01,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(MELLOM_BAKKAR_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'krakevisa',
    title: 'Kråkevisa',
    subtitle: '4-Voice Norwegian Folk Choir · D Minor (6/8)',
    bpm: 100,
    reverbMix: 0.40,
    defaultLanguage: 'no',
    lyrics: KRAKEVISA_LYRICS,
    norwegianLyrics: KRAKEVISA_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(KRAKEVISA_CHORDS.map(([d, b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(KRAKEVISA_CHORDS.map(([d, , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(KRAKEVISA_CHORDS.map(([d, , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.00,
          pan: 0.10,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.16,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(KRAKEVISA_CHORDS.map(([d, , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'per-spelmann',
    title: 'Per Spelmann',
    subtitle: '4-Voice Norwegian Folk Waltz · F Major (3/4)',
    bpm: 156,
    reverbMix: 0.36,
    defaultLanguage: 'no',
    lyrics: PER_SPELMANN_LYRICS,
    norwegianLyrics: PER_SPELMANN_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.65,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(PER_SPELMANN_CHORDS.map(([d, b]) => [d, b])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.28,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(PER_SPELMANN_CHORDS.map(([d, , r]) => [d, r])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(PER_SPELMANN_CHORDS.map(([d, , , t]) => [d, t])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.02,
          pan: 0.10,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.16,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(PER_SPELMANN_CHORDS.map(([d, , , , l]) => [d, l])),
      },
    ],
  },
  {
    id: 'silent-night',
    title: 'Silent Night',
    subtitle: '5-Voice Winter Cathedral Choir · Bb Major (6/8)',
    bpm: 64,
    reverbMix: 0.56,
    defaultLanguage: 'en',
    lyrics: SILENT_NIGHT_LYRICS,
    norwegianLyrics: SILENT_NIGHT_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.70,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.46,
          color: '#00f0ff',
          baseTenseness: 0.68,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.64,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.04,
          pan: 0.44,
          color: '#ffb020',
          baseTenseness: 0.62,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 0.98,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.66,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
    norwegianTracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.70,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_NO_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.46,
          color: '#00f0ff',
          baseTenseness: 0.68,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_NO_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.64,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_NO_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.04,
          pan: 0.44,
          color: '#ffb020',
          baseTenseness: 0.62,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_NO_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 0.98,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.66,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(SILENT_NIGHT_NO_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'o-come-all-ye-faithful',
    title: 'O Come, All Ye Faithful',
    subtitle: '5-Voice Festive Cathedral Choir · G Major (4/4)',
    bpm: 96,
    reverbMix: 0.52,
    defaultLanguage: 'en',
    lyrics: O_COME_FAITHFUL_LYRICS,
    norwegianLyrics: O_COME_FAITHFUL_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(O_COME_FAITHFUL_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(O_COME_FAITHFUL_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(O_COME_FAITHFUL_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(O_COME_FAITHFUL_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 0.99,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.22,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(O_COME_FAITHFUL_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'deilig-er-den-himmel-bla',
    title: 'Deilig er den himmel blå',
    subtitle: '5-Voice Nordic Christmas Choir · D Major (4/4)',
    bpm: 94,
    reverbMix: 0.50,
    defaultLanguage: 'no',
    lyrics: HIMMEL_BLA_LYRICS,
    norwegianLyrics: HIMMEL_BLA_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(HIMMEL_BLA_CHORDS.map(([d, sb]) => [d, sb])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(HIMMEL_BLA_CHORDS.map(([d, , b]) => [d, b])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(HIMMEL_BLA_CHORDS.map(([d, , , r]) => [d, r])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(HIMMEL_BLA_CHORDS.map(([d, , , , t]) => [d, t])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.00,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(HIMMEL_BLA_CHORDS.map(([d, , , , , l]) => [d, l])),
      },
    ],
  },
  {
    id: 'state-anthem-ussr',
    title: 'State Anthem of the USSR',
    subtitle: '5-Voice Red Army Oktavist Choir · A Major (4/4)',
    bpm: 78,
    reverbMix: 0.52,
    defaultLanguage: 'ru',
    lyrics: USSR_ANTHEM_LYRICS,
    norwegianLyrics: USSR_ANTHEM_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.34,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.78,
          gain: 1.12,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(USSR_ANTHEM_CHORDS.map(([d, sb]) => [d, sb])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.26,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.76,
          gain: 1.04,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(USSR_ANTHEM_CHORDS.map(([d, , b]) => [d, b])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.14,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(USSR_ANTHEM_CHORDS.map(([d, , , r]) => [d, r])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.07,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.70,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(USSR_ANTHEM_CHORDS.map(([d, , , , t]) => [d, t])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.03,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.74,
          gain: 1.26,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(USSR_ANTHEM_CHORDS.map(([d, , , , , l]) => [d, l])),
      },
    ],
  },
  {
    id: 'star-spangled-banner',
    title: 'The Star-Spangled Banner',
    subtitle: '5-Voice Ceremonial Choir · G Major (3/4)',
    bpm: 84,
    reverbMix: 0.48,
    defaultLanguage: 'en',
    lyrics: STAR_SPANGLED_LYRICS,
    norwegianLyrics: STAR_SPANGLED_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(STAR_SPANGLED_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(STAR_SPANGLED_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(STAR_SPANGLED_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(STAR_SPANGLED_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.00,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(STAR_SPANGLED_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'god-save-the-queen',
    title: 'God Save the Queen',
    subtitle: '5-Voice Royal Ceremonial Choir · F Major (3/4)',
    bpm: 82,
    reverbMix: 0.50,
    defaultLanguage: 'en',
    lyrics: GOD_SAVE_QUEEN_LYRICS,
    norwegianLyrics: GOD_SAVE_QUEEN_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GOD_SAVE_QUEEN_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GOD_SAVE_QUEEN_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GOD_SAVE_QUEEN_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GOD_SAVE_QUEEN_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.00,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(GOD_SAVE_QUEEN_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'battle-hymn-of-the-republic',
    title: 'Battle Hymn of the Republic',
    subtitle: '5-Voice Ceremonial March Choir · C Major (4/4)',
    bpm: 92,
    reverbMix: 0.48,
    defaultLanguage: 'en',
    lyrics: BATTLE_HYMN_LYRICS,
    norwegianLyrics: BATTLE_HYMN_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BATTLE_HYMN_CHORDS.map(([d, sb]) => [d, sb])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BATTLE_HYMN_CHORDS.map(([d, , b]) => [d, b])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.11,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BATTLE_HYMN_CHORDS.map(([d, , , r]) => [d, r])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.05,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BATTLE_HYMN_CHORDS.map(([d, , , , t]) => [d, t])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.03,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.65,
          gain: 1.20,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BATTLE_HYMN_CHORDS.map(([d, , , , , l]) => [d, l])),
      },
    ],
  },
  {
    id: 'ievan-polkka',
    title: 'Ievan Polkka',
    subtitle: '5-Voice Finnish Polka · Lead + Oom-Pah Bass Choir · A Minor (4/4)',
    bpm: 128,
    reverbMix: 0.36,
    defaultLanguage: 'en',
    lyrics: IEVAN_POLKKA_LYRICS,
    norwegianLyrics: IEVAN_POLKKA_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 1.12,
          muted: false,
          solo: false,
        },
        vocalPattern: 'bom dum',
        notes: IEVAN_OOM_PAH.subBass,
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 1.08,
          muted: false,
          solo: false,
        },
        vocalPattern: 'bom dum',
        notes: IEVAN_OOM_PAH.bass,
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        vocalPattern: 'ba da',
        notes: IEVAN_OOM_PAH.baritone,
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        vocalPattern: 'pa da',
        notes: IEVAN_OOM_PAH.tenor,
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.02,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.65,
          gain: 1.24,
          muted: false,
          solo: false,
        },
        notes: IEVAN_POLKKA_LEAD_NOTES,
      },
    ],
  },
  {
    id: 'bruremarsj-fra-lodingen',
    title: 'Bruremarsj fra Lødingen',
    subtitle: '5-Voice Nordic Wedding March · G Major / E Minor (4/4)',
    bpm: 84,
    reverbMix: 0.48,
    defaultLanguage: 'no',
    lyrics: BRUREMARSJ_LYRICS,
    norwegianLyrics: BRUREMARSJ_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.94,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BRUREMARSJ_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.95,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BRUREMARSJ_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BRUREMARSJ_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.64,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BRUREMARSJ_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.01,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.67,
          gain: 1.22,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(BRUREMARSJ_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'nearer-my-god-to-thee',
    title: 'Nearer, My God, to Thee',
    subtitle: '5-Voice Deep Cathedral Choir · G Major (4/4)',
    bpm: 84,
    reverbMix: 0.56,
    defaultLanguage: 'en',
    lyrics: NEARER_MY_GOD_LYRICS,
    norwegianLyrics: NEARER_MY_GOD_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.98,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(NEARER_MY_GOD_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(NEARER_MY_GOD_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(NEARER_MY_GOD_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(NEARER_MY_GOD_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.01,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.24,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(NEARER_MY_GOD_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'alltid-freidig',
    title: 'Alltid freidig når du går',
    subtitle: '5-Voice Deep Cathedral Choir · D Major (4/4)',
    bpm: 74,
    reverbMix: 0.56,
    defaultLanguage: 'no',
    lyrics: ALLTID_FREIDIG_LYRICS,
    norwegianLyrics: ALLTID_FREIDIG_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.98,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ALLTID_FREIDIG_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ALLTID_FREIDIG_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ALLTID_FREIDIG_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.63,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ALLTID_FREIDIG_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.01,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.24,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ALLTID_FREIDIG_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
  {
    id: 'erika',
    title: 'Erika',
    subtitle: '5-Voice German Folk March Choir · C Major (4/4)',
    bpm: 116,
    reverbMix: 0.42,
    defaultLanguage: 'en',
    lyrics: ERIKA_LYRICS,
    norwegianLyrics: ERIKA_NO_LYRICS,
    tracks: [
      {
        config: {
          id: 'sub-bass',
          name: 'Sub-Bass',
          role: 'SUB',
          tractLengthScale: 1.32,
          pan: -0.78,
          color: '#6366f1',
          baseTenseness: 0.72,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ERIKA_CHORDS.map(([d, sb, , , , , m]) => [d, sb, m])),
      },
      {
        config: {
          id: 'bass',
          name: 'Bass',
          role: 'BASS',
          tractLengthScale: 1.24,
          pan: -0.45,
          color: '#00f0ff',
          baseTenseness: 0.70,
          gain: 0.96,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ERIKA_CHORDS.map(([d, , b, , , , m]) => [d, b, m])),
      },
      {
        config: {
          id: 'baritone',
          name: 'Baritone',
          role: 'BARI',
          tractLengthScale: 1.12,
          pan: -0.10,
          color: '#00e5a0',
          baseTenseness: 0.65,
          gain: 0.90,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ERIKA_CHORDS.map(([d, , , r, , , m]) => [d, r, m])),
      },
      {
        config: {
          id: 'tenor',
          name: 'Tenor',
          role: 'TENOR',
          tractLengthScale: 1.06,
          pan: 0.42,
          color: '#ffb020',
          baseTenseness: 0.64,
          gain: 0.92,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ERIKA_CHORDS.map(([d, , , , t, , m]) => [d, t, m])),
      },
      {
        config: {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.01,
          pan: 0.14,
          color: '#ff2e93',
          baseTenseness: 0.68,
          gain: 1.24,
          muted: false,
          solo: false,
        },
        notes: makeTrackNotes(ERIKA_CHORDS.map(([d, , , , , l, m]) => [d, l, m])),
      },
    ],
  },
];
