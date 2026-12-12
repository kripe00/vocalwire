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

  // Continuous tract-length phase accumulator, anti-checkerboard & linear interpolation state
  private stepPhase = 0;
  private currOut = 0;
  private nextOut = 0;
  private prevRawOut = 0;
  private prevGlottal = 0;
  private prevTurb = 0;

  // DC blocker & lip-radiation pre-emphasis state
  private dcX1 = 0;
  private dcY1 = 0;
  private radX1 = 0;
  private radLp = 0;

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
  private fricLp = 0;
  private fricLpAlpha = 0;
  private lastFricCenter = -1;
  private lastFricQ = -1;

  // Plosive release transient state
  private wasOccluded = false;
  private occludedIndex = 34;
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
    this.burstDecay = Math.exp(-(1.0 / sampleRate) * 75.0);
    this.initDefaultGeometry();
    this.tuneFricativeFilter(3600, 1.5);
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
    this.prevRawOut = 0;
    this.prevGlottal = 0;
    this.prevTurb = 0;
    this.dcX1 = 0;
    this.dcY1 = 0;
    this.radX1 = 0;
    this.radLp = 0;
    this.fricX1 = 0;
    this.fricX2 = 0;
    this.fricY1 = 0;
    this.fricY2 = 0;
    this.fricLp = 0;
    this.wasOccluded = false;
    this.occludedIndex = 34;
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
    const lipAp = state.lipAperture < 0.02 ? 0.02 : state.lipAperture > 3.0 ? 3.0 : state.lipAperture;
    const lipProt = state.lipProtrusion < 0.0 ? 0.0 : state.lipProtrusion > 1.0 ? 1.0 : state.lipProtrusion;
    const velum = state.velum < 0.015 ? 0.015 : state.velum > 0.95 ? 0.95 : state.velum;
    const conIdx = state.constrictionIndex < 4.0 ? 4.0 : state.constrictionIndex > 43.0 ? 43.0 : state.constrictionIndex;
    const conDiam = state.constrictionDiameter < 0.02 ? 0.02 : state.constrictionDiameter > 3.5 ? 3.5 : state.constrictionDiameter;

    // Front tongue widens pharynx; back/low tongue narrows pharynx
    const frontShift = (tongueIdx - 21.0) / 11.0;
    let pharynxWidth = 1.60 + frontShift * 1.15 - (jaw - 0.5) * 0.30;
    if (pharynxWidth < 0.55) pharynxWidth = 0.55;
    else if (pharynxWidth > 3.0) pharynxWidth = 3.0;

    const baseOral = 2.00 + jaw * 1.45;
    const hasConstriction = conDiam < 2.2;
    const conWidth = conIdx >= 38 ? 2.2 : 3.2;
    const invArchRadius = 1.0 / 9.0;

    let minDiam = 4.0;
    const cIdxClamped = conIdx < 8 ? 8 : conIdx > ORAL_N - 1 ? ORAL_N - 1 : conIdx;
    let minIdx = Math.round(cIdxClamped);

    for (let i = 0; i < ORAL_N; i++) {
      let d: number;
      if (i < 5) {
        d = 0.78 + (i / 5) * (pharynxWidth - 0.78);
      } else if (i < 11) {
        d = pharynxWidth;
      } else if (i < 38) {
        const u = (i - tongueIdx) * invArchRadius;
        if (u > -1 && u < 1) {
          const t = 1 - u * u;
          const arch2 = t * t;
          d = baseOral * (1 - arch2) + tongueDiam * arch2;
        } else {
          d = baseOral;
        }
        if (i < 17) {
          const blend = (17 - i) / 6;
          const weight = blend * 0.7;
          d = d * (1 - weight) + pharynxWidth * weight;
        }
      } else {
        const t = (i - 38) / 5.0;
        let teethDiam = baseOral * 0.80 + lipAp * 0.20;
        if (teethDiam < 0.45) teethDiam = 0.45;
        else if (teethDiam > 3.3) teethDiam = 3.3;
        let lipTarget = lipAp * (1.0 - lipProt * 0.16);
        if (lipTarget < 0.02) lipTarget = 0.02;
        else if (lipTarget > 3.2) lipTarget = 3.2;
        const curve = lipProt > 0.35 ? Math.pow(t, 0.70) : t;
        d = teethDiam * (1 - curve) + lipTarget * curve;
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

  private tuneFricativeFilter(centerHz: number, q: number, lpAlpha = 0): void {
    this.fricLpAlpha = lpAlpha;
    const maxFc = this.sampleRate * 0.42 < 9500 ? this.sampleRate * 0.42 : 9500;
    const fc = centerHz < 500 ? 500 : centerHz > maxFc ? maxFc : centerHz;
    const safeQ = q < 0.5 ? 0.5 : q > 4.0 ? 4.0 : q;
    if (Math.abs(fc - this.lastFricCenter) < 40 && Math.abs(safeQ - this.lastFricQ) < 0.05) return;
    this.lastFricCenter = fc;
    this.lastFricQ = safeQ;

    const w0 = (2 * Math.PI * fc) / this.sampleRate;
    const alpha = Math.sin(w0) / (2 * safeQ);
    const cosW0 = Math.cos(w0);
    const a0 = 1 + alpha;
    this.fricB0 = alpha / a0;
    this.fricB1 = 0;
    this.fricB2 = -alpha / a0;
    this.fricA1 = (-2 * cosW0) / a0;
    this.fricA2 = (1 - alpha) / a0;
  }

  private tuneFricativeForPlace(idx: number, isBurstDominated: boolean, lipProtrusion = 0): void {
    if (idx <= 12) {
      this.tuneFricativeFilter(1100, 0.55, 0.65);
    } else if (idx <= 26) {
      this.tuneFricativeFilter(2100, 1.6, 0.50);
    } else if (idx <= 34) {
      if (idx >= 27 && lipProtrusion < 0.25) {
        this.tuneFricativeFilter(3700, 1.9, 0.42);
      } else {
        this.tuneFricativeFilter(2500, 1.9, 0.68);
      }
    } else if (idx <= 38) {
      if (isBurstDominated) this.tuneFricativeFilter(3800, 1.3, 0.35);
      else this.tuneFricativeFilter(5800, 2.2, 0.0);
    } else if (idx <= 40) {
      this.tuneFricativeFilter(2400, 0.70, 0.62);
    } else {
      if (isBurstDominated) this.tuneFricativeFilter(1100, 1.0, 0.55);
      else this.tuneFricativeFilter(1900, 0.65, 0.65);
    }
  }

  private stepWaveguideTick(
    glottalIn: number,
    turbSample: number,
    turbSegment: number,
    isBurst: boolean,
  ): number {
    const N = ORAL_N;
    const glottalReflection = 0.82;
    const lipReflection = -0.88;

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

    // 1. Glottis boundary (volume-velocity waveguide with tiny anti-denormal bias & safety clamp)
    let gIn = L[0] * glottalReflection + glottalIn + 1e-18;
    if (gIn > 6.0) gIn = 6.0;
    else if (gIn < -6.0) gIn = -6.0;
    jOutR[0] = gIn;

    // 2. Oral 2-way Kelly-Lochbaum volume-velocity junctions before VELUM_IDX
    for (let i = 1; i < VELUM_IDX; i++) {
      const rPrev = R[i - 1];
      const lCurr = L[i];
      const w = refl[i] * (rPrev + lCurr);
      jOutR[i] = rPrev - w;
      jOutL[i - 1] = lCurr + w;
    }

    // 3. Exact passive 3-way volume-velocity velum junction at VELUM_IDX = 17
    {
      const r16 = R[VELUM_IDX - 1];
      const l17 = L[VELUM_IDX];
      const nl0 = noseL[0];
      const sJ = r16 + l17 + nl0;
      jOutL[VELUM_IDX - 1] = this.velumW1 * sJ - r16;
      jOutR[VELUM_IDX] = this.velumW2 * sJ - l17;
      nOutR[0] = this.velumW3 * sJ - nl0 + 1e-18;
    }

    // 4. Oral 2-way Kelly-Lochbaum volume-velocity junctions after VELUM_IDX
    for (let i = VELUM_IDX + 1; i < N; i++) {
      const rPrev = R[i - 1];
      const lCurr = L[i];
      const w = refl[i] * (rPrev + lCurr);
      jOutR[i] = rPrev - w;
      jOutL[i - 1] = lCurr + w;
    }

    // 5. Lip radiation boundary
    const rEnd = R[N - 1];
    let directTurb = 0;
    jOutL[N - 1] = lipReflection * rEnd;

    // 6. Inject fricative turbulence & plosive burst downstream of constriction
    if (turbSample !== 0) {
      const inj = turbSegment <= 12 ? 1 : turbSegment > N - 2 ? N - 2 : Math.min(turbSegment + 2, N - 2);
      if (turbSegment >= 29 && turbSegment <= 34) {
        jOutR[inj] += turbSample * 1.45;
        jOutL[inj - 1] -= turbSample * 0.72;
        directTurb = turbSample * 0.72;
      } else if (turbSegment >= 35 && turbSegment <= 38) {
        jOutR[inj] += turbSample;
        jOutL[inj - 1] -= turbSample * 0.5;
        directTurb = turbSample * 0.28;
      } else if (turbSegment >= 39 && !isBurst) {
        jOutR[inj] += turbSample * 0.36;
        jOutL[inj - 1] -= turbSample * 0.18;
        directTurb = turbSample * 0.08;
      } else {
        jOutR[inj] += turbSample;
        jOutL[inj - 1] -= turbSample * 0.5;
        if (turbSegment >= 41) {
          directTurb = turbSample * 0.32;
        }
      }
    }
    const lipOut = rEnd * 0.68 + directTurb;

    // 7. Nasal 2-way volume-velocity junctions
    for (let i = 1; i < NOSE_N; i++) {
      const rPrev = noseR[i - 1];
      const lCurr = noseL[i];
      const w = nRefl[i] * (rPrev + lCurr);
      nOutR[i] = rPrev - w;
      nOutL[i - 1] = lCurr + w;
    }

    const nrEnd = noseR[NOSE_N - 1];
    const noseOut = nrEnd * 0.42;
    nOutL[NOSE_N - 1] = lipReflection * nrEnd;

    // 8. Commit traveling waves with calibrated wall damping (zero inner-loop branches)
    const oralDamp = 0.9992;
    for (let i = 0; i < N; i++) {
      R[i] = jOutR[i] * oralDamp;
      L[i] = jOutL[i] * oralDamp;
    }

    const noseDamp = 0.9945;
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
    consonantNoiseScale = 1.0,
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

    if (minDiam < 0.10 && state.velum < 0.15 && state.voicing < 0.45) {
      this.wasOccluded = true;
      this.occludedIndex = minIdx;
    } else if (this.wasOccluded && minDiam >= 0.14) {
      if (1.0 > this.burstEnvelope) this.burstEnvelope = 1.0;
      this.burstIndex = this.occludedIndex;
      this.wasOccluded = false;
    }

    if (state.plosiveBurst > 0.05 && minDiam >= 0.10) {
      if (state.plosiveBurst > this.burstEnvelope) this.burstEnvelope = state.plosiveBurst;
      const cIdx = Math.round(
        state.constrictionIndex < 8 ? 8 : state.constrictionIndex > ORAL_N - 1 ? ORAL_N - 1 : state.constrictionIndex,
      );
      this.burstIndex = cIdx;
    }

    let geomFric = 0;
    if (
      state.velum < 0.15 &&
      (state.frication > 0.05 || state.constrictionDiameter > 0.08) &&
      minDiam < 0.38 &&
      minDiam > 0.04
    ) {
      let openFactor = (minDiam - 0.04) / 0.08;
      if (openFactor > 1) openFactor = 1;
      let narrowFactor = (0.38 - minDiam) / 0.20;
      if (narrowFactor > 1) narrowFactor = 1;
      geomFric = openFactor * narrowFactor;
    }

    let fricGain = state.frication * 0.85 + geomFric * 0.45;
    if (fricGain < 0) fricGain = 0;
    else if (fricGain > 1.2) fricGain = 1.2;

    const burstGain = this.burstEnvelope * 0.95;
    this.burstEnvelope *= this.burstDecay;
    if (this.burstEnvelope < 1e-4) this.burstEnvelope = 0;

    const lipProt = state.lipProtrusion < 0.0 ? 0.0 : state.lipProtrusion > 1.0 ? 1.0 : state.lipProtrusion;
    const isBurstDominated = burstGain > fricGain * 0.8;
    const activeIdx = this.burstEnvelope > 0.15 ? this.burstIndex : minIdx;
    this.tuneFricativeForPlace(activeIdx, isBurstDominated, lipProt);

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

    if (this.fricLpAlpha > 0) {
      this.fricLp = this.fricLp * this.fricLpAlpha + bp * (1.0 - this.fricLpAlpha);
      if (this.fricLp > -1e-20 && this.fricLp < 1e-20) this.fricLp = 0;
      bp = this.fricLp;
    } else {
      this.fricLp = bp;
    }

    const noiseScale = consonantNoiseScale < 0 ? 0 : consonantNoiseScale > 1.5 ? 1.5 : consonantNoiseScale;
    let turbSample = (bp * fricGain * 0.32 + (bp * 0.96 + white * 0.04) * burstGain * 0.44) * noiseScale;
    if (turbSample > -1e-20 && turbSample < 1e-20) turbSample = 0;

    const turbAmp = turbSample < 0 ? -turbSample : turbSample;
    this.lastTurbulenceEnergy = this.lastTurbulenceEnergy * 0.97 + turbAmp * 0.15;
    if (turbAmp > 0.002) {
      this.lastTurbulenceIndex = activeIdx;
    }

    const clampedScale = tractLengthScale < 0.72 ? 0.72 : tractLengthScale > 1.35 ? 1.35 : tractLengthScale;
    let effectiveScale = clampedScale * (1.0 + lipProt * 0.12);
    if (effectiveScale < 0.70) effectiveScale = 0.70;
    else if (effectiveScale > 1.48) effectiveScale = 1.48;

    let rate = (2.0 * (48000 / this.sampleRate)) / effectiveScale;
    if (rate < 0.5) rate = 0.5;
    else if (rate > 4.0) rate = 4.0;

    const rawInterpolated = this.currOut + (this.nextOut - this.currOut) * this.stepPhase;
    this.stepPhase += rate;
    const totalTicks = this.stepPhase >= 1.0 ? Math.floor(this.stepPhase) : 0;
    let tickIdx = 0;
    while (this.stepPhase >= 1.0) {
      this.stepPhase -= 1.0;
      tickIdx++;
      const frac = totalTicks > 1 ? tickIdx / totalTicks : 1.0;
      const gTick = this.prevGlottal + (glottalSample - this.prevGlottal) * frac;
      const tTick = this.prevTurb + (turbSample - this.prevTurb) * frac;
      const rawTick = this.stepWaveguideTick(gTick, tTick, activeIdx, isBurstDominated);
      const smooth = 0.5 * (rawTick + this.prevRawOut);
      this.prevRawOut = rawTick;
      this.currOut = this.nextOut;
      this.nextOut = smooth;
    }
    this.prevGlottal = glottalSample;
    this.prevTurb = turbSample;

    let dcOut = rawInterpolated - this.dcX1 + 0.995 * this.dcY1;
    if (dcOut > -1e-20 && dcOut < 1e-20) dcOut = 0;
    this.dcX1 = rawInterpolated;
    this.dcY1 = dcOut;

    let radRaw = (dcOut - 0.80 * this.radX1) * 2.05;
    if (radRaw > -1e-20 && radRaw < 1e-20) radRaw = 0;
    this.radX1 = dcOut;

    // Gentle ~7.5 kHz 1-pole low-pass to remove ultrasonic waveguide hash/air hiss
    let lpOut = this.radLp + (radRaw - this.radLp) * 0.58;
    if (lpOut > -1e-20 && lpOut < 1e-20) lpOut = 0;
    this.radLp = lpOut;

    return Number.isFinite(lpOut) ? lpOut : 0;
  }
}
