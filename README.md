# VocalWire — Articulatory Physical Modeling Choir Studio

**Live App (GitHub Pages):** https://kripe00.github.io/vocalwire/

> [!IMPORTANT]
> **All Rights Reserved — Not Open Source.**
> This repository is source-visible for personal inspection only. Copying, modifying, self-hosting, or redistributing any part of the source code or assets—for personal or commercial use—is prohibited without prior written permission from the copyright holder. See [License & Usage Terms](#license--usage-terms) and [LICENSE](./LICENSE).

VocalWire is a zero-backend browser application that synthesizes multi-voice choral singing purely through **real-time articulatory physical modeling** (no neural networks, no audio samples, no cloud APIs), with bilingual **English and Norwegian Bokmål** diction and dual **3D sculpted choir busts** and **2D anatomical sagittal neon wireframe** stages inspired by Pink Trombone, Lalula, and CHIMERA.

## Key Features

- **Real-Time 48 kHz Physical Vocal Tract DSP (`src/dsp/`)**
  - **LF Glottal Source (`Glottis.ts`):** Liljencrants-Fant glottal flow derivative model with vibrato onset bloom, deterministic value-noise jitter, sub-95 Hz vocal fry subharmonics, and glottal-phase-modulated aspiration noise.
  - **1D Digital Waveguide (`VocalTract.ts`):** 44-segment oral/pharyngeal Kelly-Lochbaum waveguide coupled at segment 17 via a passive 3-way velum junction to a 28-segment nasal cavity, with continuous `tractLengthScale`, dynamic bandpass fricative turbulence, and occlusion-release plosive bursts.
  - **Klatt-Grade Dry Consonant Engine (`ConsonantEngine.ts`):** Dual-band close-miked consonant burst, VOT aspiration, and fricative synthesizer routed around hall reverb for crisp choral diction.
  - **4-Band Formant Clarifier (`FormantClarifier.ts`):** Vowel and consonant-locus formant shaping controlled via the Diction Clarity slider.
  - **Critically Damped Coarticulation (`ArticulatorController.ts`):** Analytical 2nd-order spring-damper integration across articulatory parameters.
  - **Ensemble Controls & Hall Reverb (`ChoirEngine.ts`, `HallReverb.ts`):** 8-channel Householder FDN hall reverb, singer's formant presence shaping, global and per-voice pitch shifting, formant spread, gender shift, and `Math.tanh` limiting.
- **Bilingual Phonetics, G2P & Choir Sequencer (`src/sequencer/`)**
  - **47-Phoneme Articulatory Table (`PhonemeTable.ts`):** Complete target set covering English ARPABET and Norwegian Bokmål vowels, diphthongs, and consonants (including `YY`, `OE`, `UU`, `OO`, `EI`, `AU`, `RR`, `KJ`).
  - **English G2P (`cmuDict.ts`, `g2p.ts`):** Embedded 9,900+ word English ARPABET dictionary, rule-based G2P fallback, and Maximal Onset Principle syllabifier.
  - **Norwegian Bokmål G2P (`noG2p.ts`):** Embedded 330+ word Standard Østnorsk lexicon and rule-based Norwegian G2P, with live EN/NO language switching.
  - **Built-In Arrangements & MIDI Import (`demoSongs.ts`, `midiImporter.ts`):** 15 built-in choral arrangements—*Auld Lang Syne* (4-part), *Daisy Bell* (4-part, 1961 Kelly-Lochbaum tribute), *Amazing Grace* (4-part), *Deilig er jorden* (4-part Norwegian chorale), *Loch Lomond* (4-part Scottish traditional), *The Wild Rover* (4-part Irish traditional), *The Parting Glass* (5-part Irish/Scottish minor choir), *Leave Her, Johnny* (4-part traditional sea shanty), *Shenandoah* (5-part American folk choir), *Whiskey in the Jar* (4-part Irish traditional), *Greensleeves* (5-part English minor choir), *Hvem kan seile foruten vind* (5-part Nordic minor choir), *Mellom bakkar og berg* (5-part Norwegian male choir), *Kråkevisa* (4-part Norwegian folk choir), and *Per Spelmann* (4-part Norwegian folk waltz)—plus Standard MIDI File import.
- **Dual 3D & 2D Interactive Stage (`src/visualizer/`)**
  - **3D Sculpted Choir Busts (`ChoirBust3DRenderer.ts`):** Three.js choir busts arranged in a semicircular stage arc with real-time physics-driven jaw, lip, tongue, brow, and head motion plus HUD overlay.
  - **2D Anatomical Neon Wireframe (`HeadCanvasRenderer.ts`, `anatomyGeometry.ts`):** Sagittal cross-section rendering of cranium, hinged mandible, nasal vault, velum flap, palate, tongue spline, acoustic pressure heatmaps, standing-wave midline ribbon, turbulence particles, and karaoke lyric bar.
  - **Interactive Live Pink Trombone Mode:** Click and drag on any singer (in both 3D Busts and 2D Sagittal modes) while paused to sculpt vowels and pitch live.
- **Deterministic Offline 1080p60 MP4 Export (`src/export/Mp4Exporter.ts`)**
  - Renders exact 800-sample DSP blocks (`48000 / 60`) synchronized frame-for-frame with WebCodecs (`VideoEncoder` + `AudioEncoder` + `mp4-muxer`) in either 3D Busts or 2D Sagittal view, with `MediaRecorder` WebM fallback.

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
