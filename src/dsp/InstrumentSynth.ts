import { InstrumentType, NOSE_SEGMENTS, TRACT_SEGMENTS, clamp, flushDenormal } from './types';

function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1.0;
  }
  if (t > 1.0 - dt) {
    const x = (t - 1.0) / dt;
    return x * x + x + x + 1.0;
  }
  return 0.0;
}

export class InstrumentSynth {
  private readonly sampleRate: number;
  private readonly invSr: number;
  private readonly baseSeed: number;
  private rngState: number;

  // Oscillator phases (normalized [0, 1))
  private phase0 = 0;
  private phase1 = 0;
  private phase2 = 0;
  private vibratoPhase = 0;

  // Pitch & envelope state
  private currentPitchHz = 220;
  private targetPitchHz = 220;
  private noteAge = 0;
  private ampEnv = 0;
  private filterEnv = 0;
  private percEnv = 0;
  private percEnv2 = 0;
  private chiffEnv = 0;
  private prevGate = false;
  private velocity = 0.85;
  private activeMidiNote = 60;
  private dcX1 = 0;
  private dcY1 = 0;

  // Shared 1-pole & 2-pole SVF filter states
  private lpState = 0;
  private svfLow = 0;
  private svfBand = 0;

  // Biquad body/formant peaking filter state
  private bqX1 = 0;
  private bqX2 = 0;
  private bqY1 = 0;
  private bqY2 = 0;
  private bqB0 = 1;
  private bqB1 = 0;
  private bqB2 = 0;
  private bqA1 = 0;
  private bqA2 = 0;
  private lastBqKey = -1;

  // Karplus-Strong ring buffer (supports down to ~12 Hz at 48 kHz)
  private readonly ksBuffer = new Float32Array(4096);
  private ksWriteIdx = 0;
  private ksLpState = 0;
  private ksDelaySamples = 200;
  private ksHasEnergy = false;

  // Telemetry rolling buffers
  public readonly lastWave = new Float32Array(TRACT_SEGMENTS);
  public readonly lastSpectrum = new Float32Array(NOSE_SEGMENTS);
  public lastEnergy = 0;
  public gateEnv = 0;

  private waveWriteIdx = 0;
  private waveDecimCounter = 0;
  private specDecayAlpha = 0.9992;
  private rmsSq = 0;
  private readonly rmsAlpha: number;
  private readonly vibratoOffsetHz: number;

  // Instrument-level output smoothing (prevents pops when switching instruments mid-playback)
  private lastInstrument: InstrumentType = 'piano';

  constructor(sampleRate: number, seed = 2027) {
    this.sampleRate = sampleRate;
    this.invSr = 1.0 / sampleRate;
    this.baseSeed = seed >>> 0 || 1;
    this.rngState = this.baseSeed;
    this.vibratoOffsetHz = ((seed % 11) - 5) * 0.08;
    this.rmsAlpha = 1 - Math.exp(-1 / (0.025 * sampleRate));
    this.specDecayAlpha = Math.exp(-1 / (0.095 * sampleRate));
    this.reset(this.baseSeed);
  }

  private nextNoise(): number {
    // Deterministic xorshift32 in [-1, 1]
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x >>> 0 || 1;
    return (this.rngState / 0xffffffff) * 2.0 - 1.0;
  }

  public reset(seed?: number): void {
    this.rngState = (seed ?? this.baseSeed) >>> 0 || 1;
    this.phase0 = 0;
    this.phase1 = 0;
    this.phase2 = 0;
    this.vibratoPhase = ((this.baseSeed % 100) / 100) * Math.PI * 2;
    this.currentPitchHz = 220;
    this.targetPitchHz = 220;
    this.noteAge = 0;
    this.ampEnv = 0;
    this.filterEnv = 0;
    this.percEnv = 0;
    this.percEnv2 = 0;
    this.chiffEnv = 0;
    this.prevGate = false;
    this.velocity = 0.85;
    this.activeMidiNote = 60;
    this.dcX1 = 0;
    this.dcY1 = 0;
    this.lpState = 0;
    this.svfLow = 0;
    this.svfBand = 0;
    this.bqX1 = 0;
    this.bqX2 = 0;
    this.bqY1 = 0;
    this.bqY2 = 0;
    this.lastBqKey = -1;
    this.ksBuffer.fill(0);
    this.ksWriteIdx = 0;
    this.ksLpState = 0;
    this.ksHasEnergy = false;
    this.lastWave.fill(0);
    this.lastSpectrum.fill(0);
    this.waveWriteIdx = 0;
    this.waveDecimCounter = 0;
    this.rmsSq = 0;
    this.lastEnergy = 0;
    this.gateEnv = 0;
  }

  public setPitch(pitchHz: number): void {
    this.targetPitchHz = clamp(pitchHz, 28, 2400);
  }

  public noteOn(
    midiNote: number,
    pitchHz: number,
    velocity: number,
    instrument: InstrumentType,
  ): void {
    const safePitch = clamp(pitchHz, 28, 2400);
    this.activeMidiNote = midiNote > 0 ? clamp(midiNote, 21, 108) : Math.round(69 + 12 * Math.log2(safePitch / 440));
    this.velocity = clamp(velocity, 0.12, 1.0);
    this.targetPitchHz = safePitch;

    if (this.ampEnv < 0.02 || this.lastInstrument !== instrument) {
      this.currentPitchHz = safePitch;
    }

    this.noteAge = 0;
    this.filterEnv = 1.0;
    this.percEnv = 1.0;
    this.percEnv2 = 1.0;
    this.chiffEnv = 1.0;
    this.prevGate = true;
    this.lastInstrument = instrument;

    if (instrument === 'plucked') {
      this.excitePluckedString(safePitch, this.velocity);
    } else if (instrument === 'piano' || instrument === 'bells') {
      // Gentle phase alignment on percussive attacks for clean transient punch
      this.phase0 = 0;
      this.phase1 = 0;
      this.phase2 = 0;
    } else if (instrument === 'brass') {
      // Subtle upward lip-scoop onset on fresh brass attacks
      if (this.ampEnv < 0.18) {
        this.currentPitchHz = safePitch * 0.968;
      }
    }
  }

  public noteOff(): void {
    this.prevGate = false;
  }

  private excitePluckedString(pitchHz: number, velocity: number): void {
    const delay = clamp(this.sampleRate / clamp(pitchHz, 28, 2200) - 0.5, 4, this.ksBuffer.length - 4);
    this.ksDelaySamples = delay;
    const len = Math.max(4, Math.min(this.ksBuffer.length - 2, Math.ceil(delay)));
    let prev = 0;
    const startIdx = this.ksWriteIdx;
    // Smooth warm excitation burst into the ring buffer just behind write pointer
    const exciteGain = 0.65 * velocity;
    for (let i = 0; i < len; i++) {
      const idx = (startIdx - 1 - i + this.ksBuffer.length) % this.ksBuffer.length;
      const white = this.nextNoise();
      const shaped = white * 0.62 + prev * 0.38;
      prev = shaped;
      // Blend gentle sine fundamental into burst so low notes stay full and warm
      const fundamental = Math.sin((2 * Math.PI * i) / Math.max(1, delay)) * 0.25;
      this.ksBuffer[idx] = (shaped * 0.75 + fundamental) * exciteGain;
    }
    this.ksLpState = 0;
    this.ksHasEnergy = true;
  }

  private updatePeakingBiquad(key: number, fc: number, q: number, gainDb: number): void {
    if (this.lastBqKey === key) return;
    this.lastBqKey = key;
    const safeFc = clamp(fc, 60, this.sampleRate * 0.42);
    const A = Math.pow(10, gainDb / 40);
    const w0 = (2 * Math.PI * safeFc) / this.sampleRate;
    const alpha = Math.sin(w0) / (2 * q);
    const cosW0 = Math.cos(w0);
    const a0 = 1 + alpha / A;
    this.bqB0 = (1 + alpha * A) / a0;
    this.bqB1 = (-2 * cosW0) / a0;
    this.bqB2 = (1 - alpha * A) / a0;
    this.bqA1 = (-2 * cosW0) / a0;
    this.bqA2 = (1 - alpha / A) / a0;
  }

  private applyPeakingBiquad(x: number): number {
    let y = this.bqB0 * x + this.bqB1 * this.bqX1 + this.bqB2 * this.bqX2 - this.bqA1 * this.bqY1 - this.bqA2 * this.bqY2;
    y = flushDenormal(y);
    this.bqX2 = this.bqX1;
    this.bqX1 = x;
    this.bqY2 = this.bqY1;
    this.bqY1 = y;
    return y;
  }

  private applySvfLowpass(x: number, cutoffHz: number, resonance: number): number {
    const fc = clamp(cutoffHz, 60, this.sampleRate * 0.36);
    const f = Math.min(0.85, 2.0 * Math.sin((Math.PI * fc) / this.sampleRate));
    const q = clamp(1.0 - resonance * 0.85, 0.18, 1.0);
    const high = x - this.svfLow - q * this.svfBand;
    this.svfBand = flushDenormal(this.svfBand + f * high);
    this.svfLow = flushDenormal(this.svfLow + f * this.svfBand);
    return this.svfLow;
  }

  private applySvfBandpass(x: number, cutoffHz: number, qInv: number): number {
    const fc = clamp(cutoffHz, 80, this.sampleRate * 0.4);
    const f = Math.min(0.85, 2.0 * Math.sin((Math.PI * fc) / this.sampleRate));
    const high = x - this.svfLow - qInv * this.svfBand;
    this.svfBand = flushDenormal(this.svfBand + f * high);
    this.svfLow = flushDenormal(this.svfLow + f * this.svfBand);
    return this.svfBand;
  }

  private updateTelemetry(sample: number, pitchHz: number, brightness: number, instrument: InstrumentType): void {
    this.rmsSq += (sample * sample - this.rmsSq) * this.rmsAlpha;
    this.lastEnergy = flushDenormal(Math.sqrt(Math.max(0, this.rmsSq)));
    this.gateEnv = clamp(this.ampEnv, 0, 1);

    // Decimate oscilloscope snapshot to ~4 cycles across 44 samples depending on pitch
    const stride = clamp(Math.round(this.sampleRate / clamp(pitchHz * 11, 220, 4800)), 1, 24);
    this.waveDecimCounter++;
    if (this.waveDecimCounter >= stride) {
      this.waveDecimCounter = 0;
      this.lastWave[this.waveWriteIdx] = clamp(sample * 2.2, -1, 1);
      this.waveWriteIdx = (this.waveWriteIdx + 1) % TRACT_SEGMENTS;
    }

    // Update smoothed 28-bin register/harmonic profile for 2D & 3D visuals
    const normPitch = clamp((Math.log2(clamp(pitchHz, 50, 1400) / 50) / Math.log2(1400 / 50)), 0, 1);
    const fundBin = normPitch * (NOSE_SEGMENTS * 0.55);
    const specEnergy = clamp(this.lastEnergy * 3.8, 0, 1);
    const decay = this.specDecayAlpha;
    const harmonicTilt =
      instrument === 'flute'
        ? 0.25
        : instrument === 'bells'
          ? 0.85
          : instrument === 'organ' || instrument === 'accordion'
            ? 0.72
            : 0.45 + brightness * 0.42;

    for (let i = 0; i < NOSE_SEGMENTS; i++) {
      let prev = this.lastSpectrum[i] * decay;
      if (specEnergy > 0.004) {
        const d0 = Math.abs(i - fundBin);
        const d1 = Math.abs(i - (fundBin + 5.0));
        const d2 = Math.abs(i - (fundBin + 10.5));
        const d3 = Math.abs(i - (fundBin + 15.0));
        const p0 = Math.exp(-d0 * d0 * 0.24);
        const p1 = Math.exp(-d1 * d1 * 0.20) * (0.48 + 0.35 * harmonicTilt);
        const p2 = Math.exp(-d2 * d2 * 0.16) * (0.28 + 0.48 * harmonicTilt);
        const p3 = Math.exp(-d3 * d3 * 0.14) * (0.14 + 0.42 * harmonicTilt);
        const target = clamp((p0 + p1 + p2 + p3) * specEnergy, 0, 1);
        if (target > prev) {
          prev += (target - prev) * 0.28;
        }
      }
      this.lastSpectrum[i] = flushDenormal(prev);
    }
  }

  public step(
    instrument: InstrumentType,
    pitchHz: number,
    gateActive: boolean,
    velocity: number,
    brightness: number,
    expression: number,
    vibratoDepth: number,
    breathiness: number,
    dt: number,
  ): number {
    const safeBright = clamp(brightness, 0.05, 1.0);
    const safeExpr = clamp(expression, 0.1, 1.0);
    const safeVib = clamp(vibratoDepth, 0, 2.5);
    const safeBreath = clamp(breathiness, 0, 3.0);
    const safePitch = clamp(pitchHz, 28, 2400);

    if (this.lastInstrument !== instrument) {
      this.lastInstrument = instrument;
      this.lpState = 0;
      this.svfLow = 0;
      this.svfBand = 0;
      this.bqX1 = 0;
      this.bqX2 = 0;
      this.bqY1 = 0;
      this.bqY2 = 0;
      this.lastBqKey = -1;
      if (instrument === 'plucked' && gateActive) {
        this.excitePluckedString(safePitch, velocity);
      }
    }

    this.targetPitchHz = safePitch;
    if (gateActive && !this.prevGate) {
      this.noteOn(this.activeMidiNote, safePitch, velocity, instrument);
    }
    this.prevGate = gateActive;

    // Smooth pitch tracking (faster on keys/plucked, slower expressive scoop on brass/strings)
    const glideRate =
      instrument === 'brass'
        ? 22.0
        : instrument === 'strings' || instrument === 'flute'
          ? 34.0
          : instrument === 'synth'
            ? 28.0
            : 140.0;
    this.currentPitchHz += (this.targetPitchHz - this.currentPitchHz) * Math.min(1, glideRate * dt);
    this.noteAge += dt;

    // Per-voice vibrato LFO
    const vibRate =
      instrument === 'strings'
        ? 5.3 + this.vibratoOffsetHz
        : instrument === 'flute'
          ? 4.9 + this.vibratoOffsetHz
          : instrument === 'brass'
            ? 5.0 + this.vibratoOffsetHz
            : instrument === 'accordion'
              ? 4.6 + this.vibratoOffsetHz
              : 5.1;
    this.vibratoPhase += 2 * Math.PI * vibRate * dt;
    if (this.vibratoPhase > Math.PI * 2) this.vibratoPhase -= Math.PI * 2;
    const vibFade = clamp((this.noteAge - 0.16) / 0.35, 0, 1);
    const vibAmt =
      instrument === 'strings'
        ? 0.0085 * safeVib * vibFade
        : instrument === 'flute'
          ? 0.0075 * safeVib * vibFade
          : instrument === 'brass'
            ? 0.0042 * safeVib * vibFade
            : instrument === 'synth'
              ? 0.003 * safeVib * vibFade
              : 0;
    const f0 = clamp(this.currentPitchHz * (1.0 + Math.sin(this.vibratoPhase) * vibAmt), 28, 2800);
    const phaseInc = f0 * this.invSr;

    let raw = 0;

    switch (instrument) {
      case 'piano': {
        const target = gateActive ? 1.0 : 0.0;
        const att = 1 - Math.exp(-dt / 0.0045);
        const rel = 1 - Math.exp(-dt / 0.24);
        this.ampEnv += (target - this.ampEnv) * (gateActive ? att : rel);
        this.percEnv *= Math.exp(-dt / clamp(1.35 - 0.45 * (f0 / 900), 0.32, 1.45));
        this.percEnv2 *= Math.exp(-dt / 0.018);
        this.filterEnv *= Math.exp(-dt / 0.35);

        const p0 = this.phase0;
        const p1 = this.phase1;
        const p2 = this.phase2;
        this.phase0 = (p0 + phaseInc) % 1;
        this.phase1 = (p1 + phaseInc * 1.0018) % 1;
        this.phase2 = (p2 + phaseInc * 1.9992) % 1;

        const w = 2 * Math.PI;
        const body =
          Math.sin(w * p0) * 0.56 +
          Math.sin(w * p1) * 0.26 +
          Math.sin(w * p2) * (0.24 + 0.14 * safeBright) * (0.35 + 0.65 * this.percEnv) +
          Math.sin(w * p0 * 3.0) * (0.10 + 0.12 * safeBright) * this.percEnv * this.percEnv +
          Math.sin(w * p0 * 4.0) * 0.07 * safeBright * this.percEnv * this.percEnv;
        const hammer = this.nextNoise() * this.percEnv2 * (0.16 + 0.18 * safeBright) * this.velocity;

        const cutoff = clamp(f0 * (2.4 + 4.8 * safeBright * (0.25 + 0.75 * this.filterEnv)), 300, 9000);
        const lpAlpha = 1 - Math.exp((-2 * Math.PI * cutoff) * this.invSr);
        this.lpState = flushDenormal(this.lpState + (body + hammer - this.lpState) * lpAlpha);

        const dyn = 0.25 + 0.75 * this.velocity;
        raw = this.lpState * this.ampEnv * (0.28 + 0.72 * this.percEnv) * dyn * (0.48 + 0.22 * safeExpr);
        break;
      }

      case 'strings': {
        const target = gateActive ? 1.0 : 0.0;
        const att = 1 - Math.exp(-dt / 0.095);
        const rel = 1 - Math.exp(-dt / 0.19);
        this.ampEnv += (target - this.ampEnv) * (gateActive ? att : rel);
        this.chiffEnv *= Math.exp(-dt / 0.065);

        const p0 = this.phase0;
        const p1 = this.phase1;
        this.phase0 = (p0 + phaseInc) % 1;
        this.phase1 = (p1 + phaseInc * 1.0038) % 1;

        const saw0 = 2.0 * p0 - 1.0 - polyBlep(p0, phaseInc);
        const saw1 = 2.0 * p1 - 1.0 - polyBlep(p1, phaseInc * 1.0038);
        const tri = 2.0 * Math.abs(2.0 * p0 - 1.0) - 1.0;
        const bowNoise = this.nextNoise() * this.chiffEnv * 0.06 * (0.5 + 0.5 * safeBreath);
        const exc = (saw0 * 0.44 + saw1 * 0.34 + tri * 0.22 + bowNoise) * (0.35 + 0.65 * this.velocity);

        // Register-adaptive body resonance (contrabass / cello / violin)
        const bodyKey = f0 < 130 ? 1 : f0 < 260 ? 2 : 3;
        const bodyFc = bodyKey === 1 ? 145 : bodyKey === 2 ? 260 : 540;
        const bodyGain = bodyKey === 1 ? 4.5 : bodyKey === 2 ? 3.8 : 3.2;
        this.updatePeakingBiquad(bodyKey, bodyFc, 1.35, bodyGain);
        const resonated = this.applyPeakingBiquad(exc);

        const cutoff = clamp(f0 * (3.2 + 4.4 * safeBright) + 600, 420, 6800);
        const filtered = this.applySvfLowpass(resonated, cutoff, 0.14);
        raw = filtered * this.ampEnv * (0.30 + 0.22 * safeExpr);
        break;
      }

      case 'organ': {
        const target = gateActive ? 1.0 : 0.0;
        const att = 1 - Math.exp(-dt / 0.016);
        const rel = 1 - Math.exp(-dt / 0.055);
        this.ampEnv += (target - this.ampEnv) * (gateActive ? att : rel);
        this.chiffEnv *= Math.exp(-dt / 0.032);

        const p0 = this.phase0;
        const p1 = this.phase1;
        this.phase0 = (p0 + phaseInc) % 1;
        this.phase1 = (p1 + phaseInc * 1.0012) % 1;

        const w = 2 * Math.PI;
        const drawbar =
          Math.sin(w * p0 * 0.5) * 0.24 + // 16'
          Math.sin(w * p0) * 0.44 + // 8'
          Math.sin(w * p1 * 2.0) * 0.26 + // 4'
          Math.sin(w * p0 * 3.0) * (0.14 + 0.10 * safeBright) + // 2-2/3'
          Math.sin(w * p1 * 4.0) * (0.10 + 0.14 * safeBright); // 2'
        const chiff = this.applySvfBandpass(this.nextNoise(), clamp(f0 * 4.0, 900, 5000), 0.35) * this.chiffEnv * 0.18;
        raw = (drawbar + chiff) * this.ampEnv * (0.28 + 0.18 * safeExpr) * (0.45 + 0.55 * this.velocity);
        break;
      }

      case 'plucked': {
        const target = gateActive ? 1.0 : 0.0;
        const att = 1 - Math.exp(-dt / 0.002);
        const rel = 1 - Math.exp(-dt / 0.22);
        this.ampEnv += (target - this.ampEnv) * (gateActive ? att : rel);

        let ksOut = 0;
        if (this.ksHasEnergy) {
          const desiredDelay = clamp(this.sampleRate / f0 - 0.5, 4, this.ksBuffer.length - 4);
          this.ksDelaySamples += (desiredDelay - this.ksDelaySamples) * 0.05;
          const readPos = (this.ksWriteIdx - this.ksDelaySamples + this.ksBuffer.length) % this.ksBuffer.length;
          const idx0 = Math.floor(readPos) % this.ksBuffer.length;
          const idx1 = (idx0 + 1) % this.ksBuffer.length;
          const frac = readPos - Math.floor(readPos);
          const delayed = this.ksBuffer[idx0] * (1 - frac) + this.ksBuffer[idx1] * frac;

          // 1-pole loop damping tuned to brightness & release state
          const damp = clamp(0.18 + (1.0 - safeBright) * 0.42, 0.12, 0.65);
          this.ksLpState = flushDenormal(this.ksLpState * damp + delayed * (1 - damp));
          const feedback = gateActive
            ? clamp(0.991 - 0.004 * (1 - safeBright), 0.975, 0.995)
            : 0.962;
          const nextVal = flushDenormal(this.ksLpState * feedback);
          this.ksBuffer[this.ksWriteIdx] = nextVal;
          this.ksWriteIdx = (this.ksWriteIdx + 1) % this.ksBuffer.length;
          ksOut = delayed;
        }
        raw = ksOut * (0.48 + 0.34 * safeExpr) * (0.35 + 0.65 * this.velocity);
        break;
      }

      case 'flute': {
        const target = gateActive ? 1.0 : 0.0;
        const att = 1 - Math.exp(-dt / 0.055);
        const rel = 1 - Math.exp(-dt / 0.11);
        this.ampEnv += (target - this.ampEnv) * (gateActive ? att : rel);
        this.chiffEnv *= Math.exp(-dt / 0.048);

        const p0 = this.phase0;
        this.phase0 = (p0 + phaseInc) % 1;
        const w = 2 * Math.PI;
        const tone =
          Math.sin(w * p0) * 0.72 +
          Math.sin(w * p0 * 2.0) * (0.18 + 0.10 * safeBright) +
          Math.sin(w * p0 * 3.0) * (0.05 + 0.06 * safeBright);
        const breathAmt = (0.06 + 0.11 * safeBreath) + 0.24 * this.chiffEnv;
        const breath = this.applySvfBandpass(this.nextNoise(), clamp(f0 * 2.2, 600, 4800), 0.42) * breathAmt;
        raw = (tone + breath) * this.ampEnv * (0.32 + 0.20 * safeExpr) * (0.35 + 0.65 * this.velocity);
        break;
      }

      case 'brass': {
        const target = gateActive ? 1.0 : 0.0;
        const att = 1 - Math.exp(-dt / 0.042);
        const rel = 1 - Math.exp(-dt / 0.13);
        this.ampEnv += (target - this.ampEnv) * (gateActive ? att : rel);
        this.filterEnv += ((gateActive ? 0.65 : 0.0) - this.filterEnv) * (1 - Math.exp(-dt / 0.075));

        const p0 = this.phase0;
        const p1 = this.phase1;
        this.phase0 = (p0 + phaseInc) % 1;
        this.phase1 = (p1 + phaseInc * 1.0016) % 1;

        const saw0 = 2.0 * p0 - 1.0 - polyBlep(p0, phaseInc);
        const saw1 = 2.0 * p1 - 1.0 - polyBlep(p1, phaseInc * 1.0016);
        const reed = Math.tanh((saw0 * 0.62 + saw1 * 0.38) * (1.15 + 0.7 * safeExpr));

        const cutoff = clamp(
          f0 * (1.6 + 6.2 * safeBright * clamp(this.filterEnv, 0, 1)) + 280,
          280,
          5600,
        );
        const filtered = this.applySvfLowpass(reed, cutoff, 0.28);
        raw = filtered * this.ampEnv * (0.28 + 0.20 * safeExpr) * (0.35 + 0.65 * this.velocity);
        break;
      }

      case 'accordion': {
        const target = gateActive ? 1.0 : 0.0;
        const att = 1 - Math.exp(-dt / 0.022);
        const rel = 1 - Math.exp(-dt / 0.085);
        this.ampEnv += (target - this.ampEnv) * (gateActive ? att : rel);

        // Classic musette 3-reed tuning: 0, +7 cents, -6 cents
        const p0 = this.phase0;
        const p1 = this.phase1;
        const p2 = this.phase2;
        this.phase0 = (p0 + phaseInc) % 1;
        this.phase1 = (p1 + phaseInc * 1.00405) % 1;
        this.phase2 = (p2 + phaseInc * 0.99654) % 1;

        const s0 = 2.0 * p0 - 1.0 - polyBlep(p0, phaseInc);
        const s1 = 2.0 * p1 - 1.0 - polyBlep(p1, phaseInc * 1.00405);
        const s2 = 2.0 * p2 - 1.0 - polyBlep(p2, phaseInc * 0.99654);
        const reedMix = Math.tanh((s0 * 0.44 + s1 * 0.30 + s2 * 0.30) * 1.35);

        // Warm wooden reed-chamber formant resonance
        this.updatePeakingBiquad(10, 1180, 1.4, 3.6);
        const chamber = this.applyPeakingBiquad(reedMix);
        const cutoff = clamp(1600 + 2600 * safeBright, 900, 4600);
        const filtered = this.applySvfLowpass(chamber, cutoff, 0.16);
        // Subtle bellows swell pulse
        const bellows = 0.92 + 0.08 * Math.sin(this.noteAge * 5.2);
        raw = filtered * this.ampEnv * bellows * (0.28 + 0.18 * safeExpr) * (0.4 + 0.6 * this.velocity);
        break;
      }

      case 'synth': {
        const target = gateActive ? 1.0 : 0.0;
        const att = 1 - Math.exp(-dt / 0.048);
        const rel = 1 - Math.exp(-dt / 0.28);
        this.ampEnv += (target - this.ampEnv) * (gateActive ? att : rel);
        this.filterEnv *= Math.exp(-dt / 0.42);

        const p0 = this.phase0;
        const p1 = this.phase1;
        const p2 = this.phase2;
        this.phase0 = (p0 + phaseInc) % 1;
        this.phase1 = (p1 + phaseInc * 1.0052) % 1;
        this.phase2 = (p2 + phaseInc * 0.5) % 1;

        const saw0 = 2.0 * p0 - 1.0 - polyBlep(p0, phaseInc);
        const saw1 = 2.0 * p1 - 1.0 - polyBlep(p1, phaseInc * 1.0052);
        const sub = Math.sin(2 * Math.PI * p2) * 0.36;
        const osc = saw0 * 0.38 + saw1 * 0.38 + sub;

        const cutoff = clamp(
          f0 * (1.5 + 5.2 * safeBright * (0.35 + 0.65 * this.filterEnv)) + 320,
          260,
          7200,
        );
        const filtered = this.applySvfLowpass(osc, cutoff, 0.36);
        raw = filtered * this.ampEnv * (0.30 + 0.20 * safeExpr) * (0.35 + 0.65 * this.velocity);
        break;
      }

      case 'bells': {
        const target = gateActive ? 1.0 : 0.0;
        const att = 1 - Math.exp(-dt / 0.0025);
        const rel = 1 - Math.exp(-dt / 0.42);
        this.ampEnv += (target - this.ampEnv) * (gateActive ? att : rel);
        // Lower registers sound warmer (marimba/celesta), higher registers shimmer (glockenspiel/bells)
        const isHigh = clamp((f0 - 240) / 520, 0, 1);
        const decayMain = 0.55 + isHigh * 1.15;
        const decayPart = 0.16 + isHigh * 0.58;
        this.percEnv *= Math.exp(-dt / decayMain);
        this.percEnv2 *= Math.exp(-dt / decayPart);
        this.chiffEnv *= Math.exp(-dt / 0.012);

        const p0 = this.phase0;
        const p1 = this.phase1;
        const p2 = this.phase2;
        this.phase0 = (p0 + phaseInc) % 1;
        this.phase1 = (p1 + phaseInc * (2.756 + 0.2 * (1 - isHigh))) % 1;
        this.phase2 = (p2 + phaseInc * 5.404) % 1;

        const w = 2 * Math.PI;
        const mallet = this.nextNoise() * this.chiffEnv * (0.10 + 0.12 * safeBright);
        const modal =
          Math.sin(w * p0) * 0.68 * this.percEnv +
          Math.sin(w * p1) * (0.22 + 0.18 * safeBright) * this.percEnv2 +
          Math.sin(w * p2) * (0.06 + 0.16 * isHigh * safeBright) * this.percEnv2 * this.percEnv2 +
          mallet;
        raw = modal * Math.max(this.ampEnv, this.percEnv * 0.55) * (0.36 + 0.22 * safeExpr) * (0.3 + 0.7 * this.velocity);
        break;
      }

      default:
        raw = 0;
        break;
    }

    // Gentle DC blocker + soft guard against extreme spikes
    let dcY = raw - this.dcX1 + 0.996 * this.dcY1;
    dcY = flushDenormal(dcY);
    this.dcX1 = raw;
    this.dcY1 = dcY;
    const out = clamp(Number.isFinite(dcY) ? dcY : 0, -0.95, 0.95);

    this.updateTelemetry(out, f0, safeBright, instrument);
    return out;
  }
}
