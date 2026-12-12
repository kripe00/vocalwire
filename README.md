# VocalWire — Articulatory Physical Modeling Choir Studio

**Live App (GitHub Pages):** https://kripe00.github.io/vocalwire/

VocalWire is a zero-backend browser application that synthesizes multi-voice choral singing purely through **real-time articulatory physical modeling** (no neural networks, no audio samples, no cloud APIs), paired with synchronized glowing anatomical sagittal wireframe visualizations inspired by Pink Trombone, Lalula, and CHIMERA.

## Key Features

- **Real-Time 48 kHz Physical Vocal Tract DSP (`src/dsp/`)**
  - **LF Glottal Source (`Glottis.ts`):** Liljencrants-Fant glottal flow derivative model with 5.5 Hz vibrato onset bloom, deterministic value-noise jitter, sub-95 Hz vocal fry subharmonics, and glottal-phase-modulated aspiration noise.
  - **1D Digital Waveguide (`VocalTract.ts`):** 44-segment oral/pharyngeal Kelly-Lochbaum waveguide coupled at segment 17 via a passive 3-way velum junction to a 28-segment nasal cavity, with continuous `tractLengthScale`, dynamic bandpass fricative turbulence, and occlusion-release plosive bursts.
  - **Critically Damped Coarticulation (`ArticulatorController.ts`):** Analytical 2nd-order spring-damper integration across all 13 articulatory parameters.
  - **8-Channel Householder FDN Reverb (`HallReverb.ts`):** Zero-allocation algorithmic hall reverb and master singer's formant presence shaping with `Math.tanh` limiting.
- **Phonetics, G2P & Choir Sequencer (`src/sequencer/`)**
  - Complete 39-phoneme ARPABET target table (`PhonemeTable.ts`, including dual-target diphthongs).
  - Embedded 2,000+ word ARPABET dictionary (`cmuDict.ts`), English rule-based G2P fallback, and Maximal Onset Principle syllabifier (`g2p.ts`).
  - Built-in 4-part (*Midnight Barbershop*) and 5-part (*Solaris Awakening*) arrangements (`demoSongs.ts`), plus Standard MIDI File import (`midiImporter.ts`).
- **Anatomical Neon Wireframe Stage (`src/visualizer/`)**
  - Direct physics-bound sagittal cross-section rendering of cranium, hinged mandible, nasal vault, velum flap, palate, tongue spline, acoustic pressure heatmaps, standing-wave midline ribbon, turbulence particles, and karaoke lyric bar.
  - Interactive **Live Pink Trombone Mode** when paused — click and drag inside any head's vocal tract to shape vowels and pitch live.
- **Deterministic Offline 1080p60 MP4 Export (`src/export/Mp4Exporter.ts`)**
  - Renders exact 800-sample DSP blocks (`48000 / 60`) synchronized frame-for-frame with WebCodecs (`VideoEncoder` + `AudioEncoder` + `mp4-muxer`), with `MediaRecorder` WebM fallback.

## Local Development

```bash
pnpm install
pnpm dev      # Start Vite dev server on http://localhost:5173
pnpm test     # Run Vitest DSP & phonetics test suite
pnpm build    # Type-check (tsc --noEmit) and build production bundle
```

## License

MIT — see [LICENSE](./LICENSE).
