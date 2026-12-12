import { ArticulatorTarget } from './types';

const ORAL_N = 44;
const NOSE_N = 28;
const VELUM_IDX = 17;

/**
 * 1D Kelly-Lochbaum Digital Waveguide Vocal Tract:
 * - 44-segment oral/pharyngeal waveguide
 * - 28-segment nasal cavity branch coupled via exact passive 3-way velum junction at segment 17
 * - Precomputed reflection coefficients and 3-way junction weights at control rate (16-sample decimation)
 * - Continuous tractLengthScale via fractional-phase linear interpolation at 2x sample rate
 * - Dynamic bandpass-filtered fricative turbulence & plosive burst injection at constrictions
 * Zero per-sample heap allocations and zero inner-loop divisions.
 */
export class VocalTract {
  private readonly sampleRate: number;
  private rngState: number;

  // Oral waveguide state
  public readonly R = new Float32Array(ORAL_N);
  public readonly L = new Float32Array(ORAL_N);
  private readonly junctionOutR = new Float32Array(ORAL_N);
  private readonly junctionOutL = new Float32Array(ORAL_N);
  public readonly diameter = new Float32Array(ORAL_N);
  private readonly area = new Float32Array(ORAL_N);
  private readonly reflection = new Float32Array(ORAL_N);
  public readonly pressure = new Float32Array(ORAL_N);

  // Nasal waveguide state
  public readonly noseR = new Float32Array(NOSE_N);
  public readonly noseL = new Float32Array(NOSE_N);
  private readonly noseJunctionOutR = new Float32Array(NOSE_N);
  private readonly noseJunctionOutL = new Float32Array(NOSE_N);
  public readonly noseDiameter = new Float32Array(NOSE_N);
  private readonly noseArea = new Float32Array(NOSE_N);
  private readonly noseReflection = new Float32Array(NOSE_N);
  public readonly nosePressure = new Float32Array(NOSE_N);

  // Precomputed 3-way velum weights (2 * A_k / (A1 + A2 + A3))
  private velumW1 = 0.99;
  private velumW2 = 0.99;
  private velumW3 = 0.02;

  // Continuous tract-length phase accumulator & linear interpolation state
  private stepPhase = 0;
  private currOut = 0;
  private nextOut = 0;

  // DC blocker state
  private dcX1 = 0;
  private dcY1 = 0;

  // Frication bandpass biquad state
  private fricB0 = 0;
  private fricB1 = 0;
  private fricB2 = 0;
  private fricA1 = 0;
  private fricA2 = 0;
  private fricX1 = 0;
  private fricX2 = 0;
  private fricY1 = 0;
  private fricY2 = 0;
  private lastFricCenter = -1;

  // Plosive release transient state
  private prevMinDiameter = 1.5;
  private burstEnvelope = 0;
  private burstIndex = 30;

  // Control-rate decimation for anatomy shaping (every 16 samples = 3 kHz)
  private anatomyCounter = 0;
  private cachedMinDiam = 1.5;
  private cachedMinIdx = 24;
  private readonly burstDecay: number;

  public lastTurbulenceEnergy = 0;
  public lastTurbulenceIndex = 34;

  constructor(sampleRate: number, seed = 4242) {
    this.sampleRate = sampleRate;
    this.rngState = (seed >>> 0) || 1;
    this.burstDecay = Math.exp(-(1.0 / sampleRate) * 62.0);
    this.initDefaultGeometry();
    this.tuneFricativeFilter(3600);
  }

  private initDefaultGeometry(): void {
    for (let i = 0; i < ORAL_N; i++) {
      this.diameter[i] = 1.6;
      this.area[i] = 1.6 * 1.6;
      this.reflection[i] = 0;
    }
    this.initNoseProfile(0.02);
    this.recomputeReflections();
  }

  private initNoseProfile(velum: number): void {
    for (let i = 0; i < NOSE_N; i++) {
      const d = i / NOSE_N;
      let diam = 1.5;
      if (d < 0.25) {
        diam = 1.2 + d * 2.2;
      } else if (d < 0.75) {
        diam = 1.75 - (d - 0.25) * 0.4;
      } else {
        diam = 1.55 - (d - 0.75) * 1.6;
      }
      this.noseDiameter[i] = diam < 0.35 ? 0.35 : diam > 2.2 ? 2.2 : diam;
    }
    this.noseDiameter[0] = velum < 0.015 ? 0.015 : velum > 0.95 ? 0.95 : velum;
    for (let i = 0; i < NOSE_N; i++) {
      const nd = this.noseDiameter[i];
      this.noseArea[i] = nd * nd;
    }
  }

  private recomputeReflections(): void {
    for (let i = 1; i < ORAL_N; i++) {
      const aPrev = this.area[i - 1];
      const aCurr = this.area[i];
      const denom = aPrev + aCurr;
      this.reflection[i] = denom > 1e-6 ? (aPrev - aCurr) / denom : 0.999;
    }
    for (let i = 1; i < NOSE_N; i++) {
      const aPrev = this.noseArea[i - 1];
      const aCurr = this.noseArea[i];
      const denom = aPrev + aCurr;
      this.noseReflection[i] = denom > 1e-6 ? (aPrev - aCurr) / denom : 0.999;
    }
    const a1 = this.area[VELUM_IDX - 1];
    const a2 = this.area[VELUM_IDX];
    const a3 = this.noseArea[0];
    const sumA = a1 + a2 + a3;
    if (sumA > 1e-6) {
      const inv = 2.0 / sumA;
      this.velumW1 = a1 * inv;
      this.velumW2 = a2 * inv;
      this.velumW3 = a3 * inv;
    } else {
      this.velumW1 = 0;
      this.velumW2 = 0;
      this.velumW3 = 0;
    }
  }

  public reset(seed = 4242): void {
    this.rngState = (seed >>> 0) || 1;
    this.R.fill(0);
    this.L.fill(0);
    this.junctionOutR.fill(0);
    this.junctionOutL.fill(0);
    this.pressure.fill(0);
    this.noseR.fill(0);
    this.noseL.fill(0);
    this.noseJunctionOutR.fill(0);
    this.noseJunctionOutL.fill(0);
    this.nosePressure.fill(0);
    this.stepPhase = 0;
    this.currOut = 0;
    this.nextOut = 0;
    this.dcX1 = 0;
    this.dcY1 = 0;
    this.fricX1 = 0;
    this.fricX2 = 0;
    this.fricY1 = 0;
    this.fricY2 = 0;
    this.prevMinDiameter = 1.5;
    this.burstEnvelope = 0;
    this.lastTurbulenceEnergy = 0;
    this.anatomyCounter = 0;
    this.cachedMinDiam = 1.5;
    this.cachedMinIdx = 24;
    this.initDefaultGeometry();
  }

  /**
   * Shape all 44 oral diameters and 28 nasal diameters directly from anatomical articulators,
   * and precompute reflection coefficients & 3-way velum weights.
   */
  public updateAnatomy(state: ArticulatorTarget): void {
    const tongueIdx = state.tongueIndex < 10.0 ? 10.0 : state.tongueIndex > 38.0 ? 38.0 : state.tongueIndex;
    const tongueDiam = state.tongueDiameter < 0.15 ? 0.15 : state.tongueDiameter > 3.2 ? 3.2 : state.tongueDiameter;
    const jaw = state.jawOpening < 0.05 ? 0.05 : state.jawOpening > 1.2 ? 1.2 : state.jawOpening;
    const lipAp = state.lipAperture < 0.02 ? 0.02 : state.lipAperture > 2.5 ? 2.5 : state.lipAperture;
    const lipProt = state.lipProtrusion < 0.0 ? 0.0 : state.lipProtrusion > 1.0 ? 1.0 : state.lipProtrusion;
    const velum = state.velum < 0.015 ? 0.015 : state.velum > 0.95 ? 0.95 : state.velum;
    const conIdx = state.constrictionIndex < 4.0 ? 4.0 : state.constrictionIndex > 43.0 ? 43.0 : state.constrictionIndex;
    const conDiam = state.constrictionDiameter < 0.02 ? 0.02 : state.constrictionDiameter > 3.5 ? 3.5 : state.constrictionDiameter;

    // Front tongue pulls pharynx wide (~2.6cm for /IY/); back tongue narrows pharynx (~0.75cm for /AA/)
    const frontShift = (tongueIdx - 22.0) / 14.0;
    let pharynxWidth = 1.48 + frontShift * 1.18 + (jaw - 0.5) * 0.12;
    if (pharynxWidth < 0.64) pharynxWidth = 0.64;
    else if (pharynxWidth > 2.95) pharynxWidth = 2.95;

    const palateCeiling = 2.28 + jaw * 1.25;
    const baseOral = palateCeiling - (1.0 - jaw) * 0.35;
    const tongueLow = tongueDiam + jaw * 0.22;
    const hasConstriction = conDiam < 2.2;
    const conWidth = conIdx >= 38 ? 2.1 : 2.8;
    const invArchRadius = 1.0 / 8.2;
    const isBackVowel = tongueIdx < 18.0;

    let minDiam = 4.0;
    const cIdxClamped = conIdx < 8 ? 8 : conIdx > ORAL_N - 1 ? ORAL_N - 1 : conIdx;
    let minIdx = Math.round(cIdxClamped);

    for (let i = 0; i < ORAL_N; i++) {
      let d: number;
      if (i < 6) {
        d = 0.68 + (i / 6) * (pharynxWidth - 0.68);
      } else if (i < 11) {
        if (isBackVowel) {
          d = pharynxWidth;
        } else {
          const t = (i - 6) * 0.2;
          d = pharynxWidth * (1 - t) + baseOral * t * 0.35 + pharynxWidth * t * 0.65;
        }
      } else if (i < 39) {
        const u = (i - tongueIdx) * invArchRadius;
        if (u > -1 && u < 1) {
          const t = 1 - u * u;
          const arch2 = t * t;
          d = baseOral * (1 - arch2) + tongueLow * arch2;
        } else {
          d = baseOral;
        }
        if (i < 19) {
          const blend = (19 - i) / 8;
          const weight = isBackVowel ? blend * 0.78 : blend * 0.65;
          d = d * (1 - weight) + pharynxWidth * weight;
        }
      } else {
        const t = (i - 39) * 0.25;
        let teethDiam = 1.15 + jaw * 1.05;
        if (teethDiam < 0.4) teethDiam = 0.4;
        else if (teethDiam > 2.8) teethDiam = 2.8;
        let lipTarget = lipAp * (1.0 - lipProt * 0.14);
        if (lipTarget < 0.02) lipTarget = 0.02;
        else if (lipTarget > 2.8) lipTarget = 2.8;
        d = teethDiam * (1 - t) + lipTarget * t;
      }

      if (hasConstriction) {
        const normDist = (i - conIdx) / conWidth;
        if (normDist > -1 && normDist < 1) {
          const c = 1 - normDist * normDist;
          const w = c * c;
          const pinched = d * (1 - w) + conDiam * w;
          if (pinched < d) d = pinched;
        }
      }

      const clampedD = d < 0.02 ? 0.02 : d > 3.6 ? 3.6 : d;
      this.diameter[i] = clampedD;
      this.area[i] = clampedD * clampedD;

      if (i >= 8 && clampedD < minDiam) {
        minDiam = clampedD;
        minIdx = i;
      }
    }

    this.cachedMinDiam = minDiam;
    this.cachedMinIdx = minIdx;

    // Nasal coupling at VELUM_IDX
    this.noseDiameter[0] = velum;
    this.noseArea[0] = velum * velum;
    const nd1 = 0.65 + velum * 0.9;
    const nd1c = nd1 < 0.35 ? 0.35 : nd1 > 1.6 ? 1.6 : nd1;
    this.noseDiameter[1] = nd1c;
    this.noseArea[1] = nd1c * nd1c;

    this.recomputeReflections();
  }

  private tuneFricativeFilter(centerHz: number): void {
    const maxFc = this.sampleRate * 0.42 < 9500 ? this.sampleRate * 0.42 : 9500;
    const fc = centerHz < 500 ? 500 : centerHz > maxFc ? maxFc : centerHz;
    if (Math.abs(fc - this.lastFricCenter) < 40) return;
    this.lastFricCenter = fc;

    const Q = 1.65;
    const w0 = (2 * Math.PI * fc) / this.sampleRate;
    const alpha = Math.sin(w0) / (2 * Q);
    const cosW0 = Math.cos(w0);
    const a0 = 1 + alpha;
    this.fricB0 = alpha / a0;
    this.fricB1 = 0;
    this.fricB2 = -alpha / a0;
    this.fricA1 = (-2 * cosW0) / a0;
    this.fricA2 = (1 - alpha) / a0;
  }

  private placeToFricativeCenterHz(idx: number): number {
    if (idx >= 39) return 1450;
    if (idx >= 33) return 5800;
    if (idx >= 27) return 2950;
    if (idx >= 20) return 2200;
    return 1550;
  }

  private stepWaveguideTick(glottalIn: number, turbSample: number, turbSegment: number): number {
    const N = ORAL_N;
    const glottalReflection = 0.75;
    const lipReflection = -0.85;

    const R = this.R;
    const L = this.L;
    const jOutR = this.junctionOutR;
    const jOutL = this.junctionOutL;
    const refl = this.reflection;

    const noseR = this.noseR;
    const noseL = this.noseL;
    const nOutR = this.noseJunctionOutR;
    const nOutL = this.noseJunctionOutL;
    const nRefl = this.noseReflection;

    // 1. Glottis boundary (with tiny anti-denormal bias & safety clamp)
    let gIn = L[0] * glottalReflection + glottalIn + 1e-18;
    if (gIn > 6.0) gIn = 6.0;
    else if (gIn < -6.0) gIn = -6.0;
    jOutR[0] = gIn;

    // 2. Oral 2-way Kelly-Lochbaum junctions before VELUM_IDX
    for (let i = 1; i < VELUM_IDX; i++) {
      const rPrev = R[i - 1];
      const lCurr = L[i];
      const w = refl[i] * (rPrev - lCurr);
      jOutR[i] = rPrev + w;
      jOutL[i - 1] = lCurr + w;
    }

    // 3. Exact passive 3-way velum junction at VELUM_IDX = 17
    {
      const r16 = R[VELUM_IDX - 1];
      const l17 = L[VELUM_IDX];
      const nl0 = noseL[0];
      const pJ = this.velumW1 * r16 + this.velumW2 * l17 + this.velumW3 * nl0;
      jOutL[VELUM_IDX - 1] = pJ - r16;
      jOutR[VELUM_IDX] = pJ - l17;
      nOutR[0] = pJ - nl0 + 1e-18;
    }

    // 4. Oral 2-way Kelly-Lochbaum junctions after VELUM_IDX
    for (let i = VELUM_IDX + 1; i < N; i++) {
      const rPrev = R[i - 1];
      const lCurr = L[i];
      const w = refl[i] * (rPrev - lCurr);
      jOutR[i] = rPrev + w;
      jOutL[i - 1] = lCurr + w;
    }

    // 5. Lip radiation boundary
    const rEnd = R[N - 1];
    const lipOut = rEnd * 0.55;
    jOutL[N - 1] = lipReflection * rEnd;

    // 6. Inject fricative turbulence & plosive burst downstream of narrowest constriction
    if (turbSample !== 0) {
      const inj = turbSegment < 2 ? 2 : turbSegment > N - 2 ? N - 2 : turbSegment;
      const halfTurb = turbSample * 0.5;
      jOutR[inj] += halfTurb;
      jOutL[inj - 1] += halfTurb;
    }

    // 7. Nasal 2-way junctions
    for (let i = 1; i < NOSE_N; i++) {
      const rPrev = noseR[i - 1];
      const lCurr = noseL[i];
      const w = nRefl[i] * (rPrev - lCurr);
      nOutR[i] = rPrev + w;
      nOutL[i - 1] = lCurr + w;
    }

    const nrEnd = noseR[NOSE_N - 1];
    const noseOut = nrEnd * 0.55;
    nOutL[NOSE_N - 1] = lipReflection * nrEnd;

    // 8. Commit traveling waves with mild wall damping (zero inner-loop branches)
    const oralDamp = 0.9985;
    for (let i = 0; i < N; i++) {
      R[i] = jOutR[i] * oralDamp;
      L[i] = jOutL[i] * oralDamp;
    }

    const noseDamp = 0.9972;
    for (let i = 0; i < NOSE_N; i++) {
      noseR[i] = nOutR[i] * noseDamp;
      noseL[i] = nOutL[i] * noseDamp;
    }

    const rawSum = lipOut + noseOut;
    return rawSum > -1e-20 && rawSum < 1e-20 ? 0 : rawSum;
  }

  public step(
    glottalSample: number,
    state: ArticulatorTarget,
    tractLengthScale: number,
    _dt: number,
  ): number {
    if ((this.anatomyCounter & 15) === 0) {
      this.updateAnatomy(state);
      // Update acoustic pressure telemetry at 3 kHz control rate (plenty smooth for 60 Hz UI)
      const R = this.R;
      const L = this.L;
      const pressure = this.pressure;
      for (let i = 0; i < ORAL_N; i++) {
        const sum = R[i] + L[i];
        const absP = sum < 0 ? -sum : sum;
        pressure[i] = pressure[i] * 0.7 + absP * 0.3;
      }
      const nR = this.noseR;
      const nL = this.noseL;
      const nP = this.nosePressure;
      for (let i = 0; i < NOSE_N; i++) {
        const sum = nR[i] + nL[i];
        const absP = sum < 0 ? -sum : sum;
        nP[i] = nP[i] * 0.7 + absP * 0.3;
      }
    }
    this.anatomyCounter++;

    const minDiam = this.cachedMinDiam;
    const minIdx = this.cachedMinIdx;

    if (this.prevMinDiameter < 0.10 && minDiam >= 0.13) {
      if (1.0 > this.burstEnvelope) this.burstEnvelope = 1.0;
      this.burstIndex = minIdx;
    }
    this.prevMinDiameter = minDiam;

    if (state.plosiveBurst > 0.05 && minDiam >= 0.10) {
      if (state.plosiveBurst > this.burstEnvelope) this.burstEnvelope = state.plosiveBurst;
      this.burstIndex = minIdx;
    }

    const activeIdx = this.burstEnvelope > 0.15 ? this.burstIndex : minIdx;
    this.tuneFricativeFilter(this.placeToFricativeCenterHz(activeIdx));

    // Inline xorshift32 PRNG
    let rx = this.rngState;
    rx ^= rx << 13;
    rx ^= rx >>> 17;
    rx ^= rx << 5;
    this.rngState = rx >>> 0;
    const white = this.rngState / 2147483648.0 - 1.0;

    let bp =
      this.fricB0 * white +
      this.fricB1 * this.fricX1 +
      this.fricB2 * this.fricX2 -
      this.fricA1 * this.fricY1 -
      this.fricA2 * this.fricY2;
    if (bp > -1e-20 && bp < 1e-20) bp = 0;
    this.fricX2 = this.fricX1;
    this.fricX1 = white;
    this.fricY2 = this.fricY1;
    this.fricY1 = bp;

    let geomFric = 0;
    if (minDiam < 0.72 && minDiam > 0.04) {
      let openFactor = (minDiam - 0.04) / 0.12;
      if (openFactor > 1) openFactor = 1;
      let narrowFactor = (0.72 - minDiam) / 0.55;
      if (narrowFactor > 1) narrowFactor = 1;
      geomFric = openFactor * narrowFactor;
    }

    let fricGain = state.frication * 0.85 + geomFric * 0.45;
    if (fricGain < 0) fricGain = 0;
    else if (fricGain > 1.2) fricGain = 1.2;

    const burstGain = this.burstEnvelope * 0.95;
    this.burstEnvelope *= this.burstDecay;
    if (this.burstEnvelope < 1e-4) this.burstEnvelope = 0;

    let turbSample = bp * fricGain * 0.24 + (bp * 0.7 + white * 0.3) * burstGain * 0.28;
    if (turbSample > -1e-20 && turbSample < 1e-20) turbSample = 0;

    const turbAmp = turbSample < 0 ? -turbSample : turbSample;
    this.lastTurbulenceEnergy = this.lastTurbulenceEnergy * 0.97 + turbAmp * 0.15;
    if (turbAmp > 0.002) {
      this.lastTurbulenceIndex = activeIdx;
    }

    const clampedScale = tractLengthScale < 0.72 ? 0.72 : tractLengthScale > 1.35 ? 1.35 : tractLengthScale;
    let rate = (2.0 * (48000 / this.sampleRate)) / clampedScale;
    if (rate < 0.5) rate = 0.5;
    else if (rate > 4.0) rate = 4.0;

    const rawInterpolated = this.currOut + (this.nextOut - this.currOut) * this.stepPhase;
    this.stepPhase += rate;
    while (this.stepPhase >= 1.0) {
      this.stepPhase -= 1.0;
      this.currOut = this.nextOut;
      this.nextOut = this.stepWaveguideTick(glottalSample, turbSample, activeIdx);
    }

    let dcOut = rawInterpolated - this.dcX1 + 0.995 * this.dcY1;
    if (dcOut > -1e-20 && dcOut < 1e-20) dcOut = 0;
    this.dcX1 = rawInterpolated;
    this.dcY1 = dcOut;

    return Number.isFinite(dcOut) ? dcOut : 0;
  }
}
