import { clamp } from './types';

const NOISE_TABLE_SIZE = 256;

/**
 * Liljencrants-Fant (LF) glottal source model with natural 5.5 Hz vibrato,
 * deterministic 1D interpolated value-noise jitter, sub-95 Hz vocal fry,
 * and glottal-phase-modulated aspiration noise.
 * Zero per-sample heap allocations.
 */
export class Glottis {
  private readonly sampleRate: number;
  private rngState: number;
  private readonly jitterTable: Float32Array;

  private phase = 0;
  private vibratoPhase = 0;
  private vibratoFreq = 5.5;
  private vibratoOnset = 0;
  private jitterPhase = 0;
  private cycleParity = 0;

  // LF cached parameters
  private lastCalcTenseness = -1;
  private Te = 0.5;
  private omega = Math.PI;
  private alpha = 0;
  private E0 = 1;
  private epsilon = 10;
  private shift = 0;
  private delta = 0;

  // Aspiration bandpass biquad state (~750 Hz, Q = 0.7)
  private aspB0 = 0;
  private aspB1 = 0;
  private aspB2 = 0;
  private aspA1 = 0;
  private aspA2 = 0;
  private aspX1 = 0;
  private aspX2 = 0;
  private aspY1 = 0;
  private aspY2 = 0;

  public lastEnergy = 0;
  public vibratoDepth = 1.0;
  public jitterDepth = 1.0;
  public breathinessScale = 1.0;

  constructor(sampleRate: number, seed = 1337, vibratoRateOffset = 0) {
    this.sampleRate = sampleRate;
    this.rngState = (seed >>> 0) || 1;
    this.vibratoFreq = 5.5 + vibratoRateOffset;
    this.jitterTable = new Float32Array(NOISE_TABLE_SIZE);
    this.initJitterTable();
    this.initAspirationFilter();
    this.setupWaveform(0.6);
  }

  private nextRand(): number {
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x >>> 0;
    return this.rngState / 4294967296;
  }

  private initJitterTable(): void {
    for (let i = 0; i < NOISE_TABLE_SIZE; i++) {
      this.jitterTable[i] = this.nextRand() * 2 - 1;
    }
  }

  private sampleSmoothNoise(phase: number): number {
    const wrapped = phase - Math.floor(phase);
    const pos = wrapped * NOISE_TABLE_SIZE;
    const i0 = Math.floor(pos) & (NOISE_TABLE_SIZE - 1);
    const i1 = (i0 + 1) & (NOISE_TABLE_SIZE - 1);
    const t = pos - Math.floor(pos);
    const s = t * t * (3 - 2 * t); // smoothstep
    return this.jitterTable[i0] * (1 - s) + this.jitterTable[i1] * s;
  }

  private initAspirationFilter(): void {
    const fc = 750;
    const Q = 0.72;
    const w0 = (2 * Math.PI * fc) / this.sampleRate;
    const alpha = Math.sin(w0) / (2 * Q);
    const cosW0 = Math.cos(w0);
    const a0 = 1 + alpha;
    this.aspB0 = alpha / a0;
    this.aspB1 = 0;
    this.aspB2 = -alpha / a0;
    this.aspA1 = (-2 * cosW0) / a0;
    this.aspA2 = (1 - alpha) / a0;
  }

  public reset(seed = 1337): void {
    this.rngState = (seed >>> 0) || 1;
    this.phase = 0;
    this.vibratoPhase = (seed % 100) / 100;
    this.vibratoOnset = 0;
    this.jitterPhase = 0;
    this.cycleParity = 0;
    this.aspX1 = 0;
    this.aspX2 = 0;
    this.aspY1 = 0;
    this.aspY2 = 0;
    this.lastEnergy = 0;
    this.initJitterTable();
  }

  private setupWaveform(tenseness: number): void {
    const t = clamp(tenseness, 0.04, 0.96);
    if (Math.abs(t - this.lastCalcTenseness) < 0.002) {
      return;
    }
    this.lastCalcTenseness = t;

    const Rd = clamp(1.65 * (1.0 - t) + 0.20, 0.32, 2.0);
    const Ra = -0.01 + 0.048 * Rd;
    const Rk = 0.224 + 0.118 * Rd;
    const Rg = ((Rk / 4.0) * (0.5 + 1.2 * Rk)) / Math.max(0.11 * Rd - Ra * (0.5 + 1.2 * Rk), 0.02);

    const Ta = clamp(Ra, 0.005, 0.18);
    const Tp = clamp(1.0 / (2.0 * Rg), 0.15, 0.55);
    const Te = clamp(Tp + Tp * Rk, Tp + 0.05, 0.92);

    const epsilon = 1.0 / Ta;
    const shift = Math.exp(-epsilon * (1.0 - Te));
    const delta = 1.0 - shift;

    const rhsIntegral =
      ((1.0 / epsilon) * (shift - 1.0) + (1.0 - Te) * shift) / Math.max(delta, 1e-6);
    const totalLowerIntegral = -(Te - Tp) / 2.0 + rhsIntegral;
    const totalUpperIntegral = -totalLowerIntegral;

    const omega = Math.PI / Tp;
    const s = Math.sin(omega * Te);
    const y = -Math.PI * s * totalUpperIntegral / Math.max(Tp * 2.0, 1e-5);
    const z = Math.log(Math.max(y, 1e-6));
    const diff = Tp / 2.0 - Te;
    const safeDiff = Math.abs(diff) > 1e-4 ? diff : (diff >= 0 ? 1e-4 : -1e-4);
    const alpha = z / safeDiff;

    // Protect alpha & E0 against extreme tenseness combinations
    const safeAlpha = clamp(alpha, -12.0, 12.0);
    const expTerm = Math.exp(safeAlpha * Te);
    const denom = Math.abs(s) > 1e-4 ? expTerm * s : (s >= 0 ? 1e-4 : -1e-4);
    const E0 = clamp(-1.0 / denom, -25.0, 25.0);

    this.Te = Te;
    this.omega = omega;
    this.alpha = safeAlpha;
    this.E0 = Number.isFinite(E0) ? E0 : -1.0;
    this.epsilon = epsilon;
    this.shift = shift;
    this.delta = delta;
  }

  private evaluateLF(t: number): number {
    if (t > this.Te) {
      return (-Math.exp(-this.epsilon * (t - this.Te)) + this.shift) / Math.max(this.delta, 1e-6);
    }
    return this.E0 * Math.exp(this.alpha * t) * Math.sin(this.omega * t);
  }

  public step(f0: number, tenseness: number, voicing: number, dt: number): number {
    let safeF0 = Number.isFinite(f0) ? f0 : 146.83;
    if (safeF0 < 32.0) safeF0 = 32.0;
    else if (safeF0 > 1200.0) safeF0 = 1200.0;

    let safeTen = Number.isFinite(tenseness) ? tenseness : 0.6;
    if (safeTen < 0.02) safeTen = 0.02;
    else if (safeTen > 0.98) safeTen = 0.98;

    let safeVoicing = Number.isFinite(voicing) ? voicing : 0.0;
    if (safeVoicing < 0.0) safeVoicing = 0.0;
    else if (safeVoicing > 1.0) safeVoicing = 1.0;

    if (Math.abs(safeTen - this.lastCalcTenseness) >= 0.002) {
      this.setupWaveform(safeTen);
    }

    if (safeVoicing > 0.15) {
      this.vibratoOnset = this.vibratoOnset + dt * 2.8;
      if (this.vibratoOnset > 1.0) this.vibratoOnset = 1.0;
    } else {
      this.vibratoOnset = this.vibratoOnset - dt * 5.0;
      if (this.vibratoOnset < 0.0) this.vibratoOnset = 0.0;
    }

    this.vibratoPhase += this.vibratoFreq * dt;
    if (this.vibratoPhase >= 1.0) this.vibratoPhase -= 1.0;

    this.jitterPhase += 19.0 * dt;
    if (this.jitterPhase >= 1.0) this.jitterPhase -= 1.0;

    const jitterNorm = this.sampleSmoothNoise(this.jitterPhase);
    const slowDriftNorm = this.sampleSmoothNoise(this.vibratoPhase * 0.23 + 0.37);

    const vibratoMod =
      Math.sin(6.283185307179586 * this.vibratoPhase) *
      0.0085 *
      this.vibratoOnset *
      this.vibratoDepth;
    const jitterMod =
      (jitterNorm * 0.0028 + slowDriftNorm * 0.0023) * this.jitterDepth;

    const rawFryAmount = safeF0 < 95 ? Math.min(0.40, (95 - safeF0) / 70) : 0;
    const fryAmount = rawFryAmount * Math.min(1.0, this.jitterDepth);
    const fryPeriodSkew = fryAmount * (this.cycleParity === 0 ? 0.03 : -0.03);
    const fryAmpMod = 1.0 - fryAmount * (this.cycleParity === 1 ? 0.20 : 0.0);

    const instF0 = safeF0 * (1.0 + vibratoMod + jitterMod + fryPeriodSkew);
    this.phase += instF0 * dt;
    if (this.phase >= 1.0) {
      this.phase -= Math.floor(this.phase);
      this.cycleParity ^= 1;
    }

    let rawPulse = this.evaluateLF(this.phase);
    if (rawPulse < -2.5) rawPulse = -2.5;
    else if (rawPulse > 2.5) rawPulse = 2.5;

    const sqrtTen = Math.sqrt(safeTen);
    const loudness = Math.sqrt(sqrtTen) * 0.85 + 0.15;
    const breathAtten =
      this.breathinessScale > 1.2
        ? Math.max(0.45, 1.0 - (this.breathinessScale - 1.2) * 0.20)
        : 1.0;
    const voiceSignal = rawPulse * loudness * safeVoicing * fryAmpMod * breathAtten;

    // Inline xorshift32 PRNG
    let rx = this.rngState;
    rx ^= rx << 13;
    rx ^= rx >>> 17;
    rx ^= rx << 5;
    this.rngState = rx >>> 0;
    const white = this.rngState / 2147483648.0 - 1.0;

    let bp =
      this.aspB0 * white +
      this.aspB1 * this.aspX1 +
      this.aspB2 * this.aspX2 -
      this.aspA1 * this.aspY1 -
      this.aspA2 * this.aspY2;
    if (bp > -1e-20 && bp < 1e-20) bp = 0;
    this.aspX2 = this.aspX1;
    this.aspX1 = white;
    this.aspY2 = this.aspY1;
    this.aspY1 = bp;

    const openPhaseMod =
      this.phase < this.Te ? 0.65 + 0.35 * Math.sin((Math.PI * this.phase) / this.Te) : 0.22;
    const breathiness = (1.0 - sqrtTen) * 0.06 + 0.004;
    const rawAsp = bp * breathiness * this.breathinessScale * openPhaseMod * safeVoicing;
    const aspiration = clamp(rawAsp, -0.85, 0.85);

    let out = voiceSignal * 0.85 + aspiration * 0.25;
    if (out > -1e-20 && out < 1e-20) out = 0;
    if (!Number.isFinite(out)) out = 0;
    const absOut = out < 0 ? -out : out;
    this.lastEnergy = this.lastEnergy * 0.992 + absOut * 0.008;
    return out;
  }
}
