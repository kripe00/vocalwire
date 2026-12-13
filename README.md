# VocalWire — Articulatory Physical Modeling Choir Studio

**Live App (GitHub Pages):** https://kripe00.github.io/vocalwire/

> [!IMPORTANT]
> **All Rights Reserved — Not Open Source.**
> This repository is source-visible for personal inspection only. Copying, modifying, self-hosting, or redistributing any part of the source code or assets—for personal or commercial use—is prohibited without prior written permission from the copyright holder. See [License & Usage Terms](#license--usage-terms) and [LICENSE](./LICENSE).

VocalWire is a zero-backend browser application that synthesizes 4- and 5-voice choral singing purely through **real-time 48 kHz articulatory physical modeling** (no neural networks, no audio samples, no cloud APIs). It features bilingual **English and Norwegian Bokmål** diction, dual **3D matte-clay choir blobs** (with voice-role personalities, song-matched outfits, and a vintage stage metronome) and **2D anatomical sagittal wireframe** stages inspired by Pink Trombone, Lalula, and CHIMERA, plus one-click harmony/ensemble shaping and deterministic offline 1080p60 MP4 export.

![VocalWire 3D Choir Stage — Highland Theme](docs/screenshots/stage-3d-highland.png)

## Key Features

- **3D Matte-Clay Choir Stage, Outfits, Personalities & Stage Metronome (`src/visualizer/`)**
  - **Voice-Role Personalities (`blobOutfits.ts`, `blobGeometry.ts`):** Six distinct matte-clay choir personalities mapped to vocal roles (`SUB` Giant with plush beard, `BASS` Maestro with brass monocle & handlebar mustache, `BARI` Jovial with chin goatee, `TENOR` Scholar with round spectacles, `ALTO` Soulful with freckles & lashes, `LEAD` Diva with winged double lashes & beauty mark), each with tailored sway, nod, lean, squash-and-stretch, and blink physics.
  - **Song-Matched Outfits & Stage Atmospheres (`blobOutfits.ts`, `ChoirBust3DRenderer.ts`):** One-click **OUTFIT** selector (`Auto`, `Highland`, `Tavern`, `Shanty`, `Western`, `Sacred`, `Nordic`, `Tudor`, `Retro`, `None`) dressing the choir in sculpted headwear and collars with matching stage backdrops, bounce lighting, and floating motes.
  - **3D Stage Metronome (`metronomeMesh.ts`):** Sculpted mahogany & brass pyramid metronome centered behind the choir arc with a BPM-calibrated sliding weight, beat-synced pendulum, and downbeat-accented crystal finial lamp—paired with a **Metronome: Off → Visual → Click** toggle in the transport deck.
  - **2D Anatomical Sagittal Wireframe (`HeadCanvasRenderer.ts`, `anatomyGeometry.ts`):** Real-time sagittal cross-section rendering of cranium, hinged mandible, nasal vault, velum flap, palate, tongue spline, acoustic pressure heatmaps, standing-wave midline ribbon, lip radiation arcs, `AREA[44]` tract curve, and karaoke lyric bar.
  - **Interactive Live Pink Trombone Mode:** Click and drag any singer (in both 3D Choir and 2D Anatomy modes) while paused to sculpt vowels and pitch live, or boop blobs during playback.

- **One-Click Harmony, Presets, Acoustic Space, Singing Style & Vocalise (`src/sequencer/choirPresets.ts`, `harmonyModes.ts`)**
  - **8 Harmony Modes (`HARMONY`):** `Original`, `Unison`, `Thirds` (diatonic thirds), `Fifths` (open organum), `Octaves` (multi-octave doubling), `Drone` (deep tonic bass drone), `Canon` (2- and 4-beat polyphonic round over a tonic drone), and `Key Flip` (instant Major ↔ Minor mood shift).
  - **8 Choir Ensemble Presets (`PRESET`):** `Standard`, `Male Choir` (-3 st), `Oktavist` (-5 st Slavic sub-bass), `Cathedral`, `Bright Choir` (+4 st), `Opera`, `Whisper`, and `Robot`.
  - **5 Acoustic Spaces (`SPACE`):** `Dry Studio`, `Chamber`, `Concert Hall`, `Cathedral`, and `Abyss`.
  - **6 Singing Styles (`STYLE`):** `Natural`, `Straight`, `Operatic`, `Glissando`, `Robotic`, and `Breathy`.
  - **5 Vocalise Modes (`LyricsPanel.tsx`):** `Text` (written lyrics), `Ooh`, `Aah`, `Hmm` (closed-lip nasal hum), and `Backing Ooh` (backing voices sustain `/ooh/` while Lead sings lyrics).
  - **Surprise Combos (`Surprise`):** Cycles through 8 curated theatrical combinations (*Gothic Abyss*, *Cyber Vocoder*, *Cathedral Round*, *Ghostly Lullaby*, *Grand Opera*, *Viking Chant*, *Angelic Echo*, and *Dark Hum*).

- **Real-Time 48 kHz Physical Vocal Tract DSP (`src/dsp/`)**
  - **LF Glottal Source (`Glottis.ts`):** Liljencrants-Fant glottal flow derivative model with vibrato onset bloom, deterministic value-noise jitter, sub-95 Hz vocal fry subharmonics, and glottal-phase-modulated aspiration noise.
  - **1D Digital Waveguide (`VocalTract.ts`):** 44-segment oral/pharyngeal Kelly-Lochbaum waveguide coupled at segment 17 via a passive 3-way velum junction to a 28-segment nasal cavity, with continuous `tractLengthScale`, dynamic bandpass fricative turbulence, and occlusion-release plosive bursts.
  - **Klatt-Grade Dry Consonant Engine (`ConsonantEngine.ts`):** Dual-band close-miked consonant burst, VOT aspiration, and fricative synthesizer routed around hall reverb with smooth lead-consonant ducking for crisp choral diction.
  - **4-Band Formant Clarifier (`FormantClarifier.ts`):** Vowel and consonant-locus formant shaping controlled via the Diction Clarity slider.
  - **Critically Damped Coarticulation (`ArticulatorController.ts`):** Analytical 2nd-order spring-damper integration across articulatory parameters.
  - **Leveling, Ensemble Mixing & Hall Reverb (`ChoirEngine.ts`, `ChoirVoice.ts`, `HallReverb.ts`):** 8-channel Householder FDN hall reverb, singer's formant presence shaping, pitch-compensated register loudness leveling, per-voice smooth vowel RMS leveler, deep Oktavist sub-bass resonance without DC wobble or volume pumping, wide stereo field, synthesized beat-synced metronome click, and `Math.tanh` limiting.

- **Bilingual Phonetics, Timed LRC Lyrics & Smart MIDI Import (`src/sequencer/`)**
  - **47-Phoneme Articulatory Table (`PhonemeTable.ts`):** Complete target set covering English ARPABET and Norwegian Bokmål vowels, diphthongs, and consonants (including `YY`, `OE`, `UU`, `OO`, `EI`, `AU`, `RR`, `KJ`).
  - **English G2P (`cmuDict.ts`, `g2p.ts`):** Embedded 9,900+ word English ARPABET dictionary, rule-based G2P fallback, and Maximal Onset Principle syllabifier.
  - **Norwegian Bokmål G2P (`noG2p.ts`):** Embedded 330+ word Standard Østnorsk lexicon and rule-based Norwegian G2P, with live `EN` / `NO` language switching.
  - **Timed LRC Lyrics & Auto-Alignment (`lyricsFormatter.ts`, `LyricsPanel.tsx`):** Paste or load `.lrc` or plain lyrics with automatic syllable-to-note formatting, `LRC SYNC` and `MATCH X/Y` line-alignment badges, and instant undo.
  - **Smart MIDI / Karaoke Import (`midiImporter.ts`):** `.mid`, `.midi`, and `.kar` file import with Band-MIDI auto-harmonizer and persistent browser library (`localStorage`).
  - **15 Built-In Choral Arrangements (`demoSongs.ts`):** *Loch Lomond* (4-part Scottish, default), *Auld Lang Syne* (4-part), *Daisy Bell* (4-part, 1961 Kelly-Lochbaum tribute), *Amazing Grace* (4-part), *Deilig er jorden* (4-part Norwegian chorale), *The Wild Rover* (4-part Irish traditional), *The Parting Glass* (5-part Irish/Scottish minor choir), *Leave Her, Johnny* (4-part traditional sea shanty), *Shenandoah* (5-part American folk choir), *Whiskey in the Jar* (4-part Irish traditional), *Greensleeves* (5-part English minor choir), *Hvem kan seile foruten vind* (5-part Nordic minor choir), *Mellom bakkar og berg* (5-part Norwegian male choir), *Kråkevisa* (4-part Norwegian folk choir), and *Per Spelmann* (4-part Norwegian folk waltz).

- **Studio Workflow, Mobile Support & Deterministic 1080p60 MP4 Export (`src/export/Mp4Exporter.ts`)**
  - **Responsive Desktop & Mobile Layout:** Dedicated mobile Lyrics / Voices tabs (`App.tsx`), collapsible transport controls, and global `Space` play/pause keyboard shortcut.
  - **Offline 1080p60 MP4 Export:** Renders exact 800-sample DSP blocks (`48000 / 60`) synchronized frame-for-frame with WebCodecs (`VideoEncoder` + `AudioEncoder` + `mp4-muxer`) in either 3D Choir or 2D Anatomy view, with `MediaRecorder` WebM fallback.

## Stage Gallery

| 5-Voice Nordic 3D Choir (*Mellom bakkar og berg*) | 2D Anatomical Sagittal View (44-Segment Waveguide) |
| :---: | :---: |
| ![5-Voice Nordic 3D Choir](docs/screenshots/stage-3d-nordic.png) | ![2D Anatomical Sagittal View](docs/screenshots/stage-2d-sagittal.png) |

## Tech Stack

- **UI & Build:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide Icons
- **3D & 2D Rendering:** Three.js (`MeshPhysicalMaterial` matte-clay stage, shadows, motes) & HTML5 Canvas 2D
- **Audio & MIDI:** Web Audio `AudioWorklet` (48 kHz real-time DSP), `@tonejs/midi`
- **Video Export & Testing:** WebCodecs + `mp4-muxer`, Vitest

## License & Usage Terms

Copyright © 2026 Kristian Pedersen (kripe00). All Rights Reserved. See [LICENSE](./LICENSE) for the full terms.

- **Permitted:**
  - Viewing the source code on GitHub for personal inspection and evaluation.
  - Accessing and experimenting with the official hosted web application at https://kripe00.github.io/vocalwire/.
  - Using audio and video (MP4/WebM) exported from the hosted application strictly for **personal, non-commercial** purposes.
- **Not Permitted (without prior written permission):**
  - Copying, modifying, merging, publishing, distributing, sublicensing, selling, self-hosting, or using any part of the source code, DSP algorithms, phonetic lexicons, or 3D assets—for personal or commercial purposes.
  - Commercial use, public redistribution, broadcast, or licensing of audio/video exported from VocalWire.

For licensing or permission inquiries, please contact Kristian Pedersen via [GitHub (`@kripe00`)](https://github.com/kripe00) or open an issue at [github.com/kripe00/vocalwire/issues](https://github.com/kripe00/vocalwire/issues).
