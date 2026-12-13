import { ArticulatorTarget, cloneTarget, createDefaultTarget } from './types';

/**
 * Critically-damped second-order spring-damper integrator for all 13 articulators.
 * Analytical exponential update (zeta = 1.0) guarantees zero overshoot and unconditional stability.
 */
export class ArticulatorController {
  public readonly current: ArticulatorTarget;

  private vTongueIndex = 0;
  private vTongueDiameter = 0;
  private vJawOpening = 0;
  private vLipAperture = 0;
  private vLipProtrusion = 0;
  private vVelum = 0;
  private vConstrictionIndex = 0;
  private vConstrictionDiameter = 0;
  private vVoicing = 0;
  private vTenseness = 0;
  private vFrication = 0;
  private vPlosiveBurst = 0;
  private vPitchHz = 0;

  public pitchOmega = 78.0;
  private lastDt = -1;
  private lastPitchOmega = 78.0;
  private eTongue = 1;
  private eJaw = 1;
  private eLip = 1;
  private eVelum = 1;
  private eCons = 1;
  private eVoice = 1;
  private eTen = 1;
  private eFric = 1;
  private eBurst = 1;
  private ePitch = 1;

  constructor(initialPitch = 146.83) {
    this.current = createDefaultTarget(initialPitch);
  }

  private ensureDecayCache(dt: number): void {
    if (dt === this.lastDt && this.pitchOmega === this.lastPitchOmega) return;
    this.lastDt = dt;
    this.lastPitchOmega = this.pitchOmega;
    this.eTongue = Math.exp(-58.0 * dt);
    this.eJaw = Math.exp(-52.0 * dt);
    this.eLip = Math.exp(-88.0 * dt);
    this.eVelum = Math.exp(-82.0 * dt);
    this.eCons = Math.exp(-210.0 * dt);
    this.eVoice = Math.exp(-155.0 * dt);
    this.eTen = Math.exp(-55.0 * dt);
    this.eFric = Math.exp(-160.0 * dt);
    this.eBurst = Math.exp(-185.0 * dt);
    this.ePitch = Math.exp(-this.pitchOmega * dt);
  }

  public snapTo(target: ArticulatorTarget): void {
    this.current.tongueIndex = target.tongueIndex;
    this.current.tongueDiameter = target.tongueDiameter;
    this.current.jawOpening = target.jawOpening;
    this.current.lipAperture = target.lipAperture;
    this.current.lipProtrusion = target.lipProtrusion;
    this.current.velum = target.velum;
    this.current.constrictionIndex = target.constrictionIndex;
    this.current.constrictionDiameter = target.constrictionDiameter;
    this.current.voicing = target.voicing;
    this.current.tenseness = target.tenseness;
    this.current.frication = target.frication;
    this.current.plosiveBurst = target.plosiveBurst;
    this.current.pitchHz = target.pitchHz;
    this.resetVelocities();
  }

  public resetVelocities(): void {
    this.vTongueIndex = 0;
    this.vTongueDiameter = 0;
    this.vJawOpening = 0;
    this.vLipAperture = 0;
    this.vLipProtrusion = 0;
    this.vVelum = 0;
    this.vConstrictionIndex = 0;
    this.vConstrictionDiameter = 0;
    this.vVoicing = 0;
    this.vTenseness = 0;
    this.vFrication = 0;
    this.vPlosiveBurst = 0;
    this.vPitchHz = 0;
  }

  public snapshot(): ArticulatorTarget {
    return cloneTarget(this.current);
  }

  public step(target: ArticulatorTarget, dt: number): ArticulatorTarget {
    const safeDt = dt > 0 ? (dt < 0.05 ? dt : 0.05) : 0;
    if (safeDt === 0) return this.current;
    this.ensureDecayCache(safeDt);

    // Tongue body (smooth vowel glides)
    {
      const w = 58.0;
      const e = this.eTongue;
      const dx1 = this.current.tongueIndex - target.tongueIndex;
      const v1 = this.vTongueIndex;
      this.current.tongueIndex = target.tongueIndex + (dx1 + (v1 + w * dx1) * safeDt) * e;
      this.vTongueIndex = (v1 - w * (v1 + w * dx1) * safeDt) * e;

      const dx2 = this.current.tongueDiameter - target.tongueDiameter;
      const v2 = this.vTongueDiameter;
      this.current.tongueDiameter = target.tongueDiameter + (dx2 + (v2 + w * dx2) * safeDt) * e;
      this.vTongueDiameter = (v2 - w * (v2 + w * dx2) * safeDt) * e;
    }

    // Jaw
    {
      const w = 52.0;
      const e = this.eJaw;
      const dx = this.current.jawOpening - target.jawOpening;
      const v = this.vJawOpening;
      this.current.jawOpening = target.jawOpening + (dx + (v + w * dx) * safeDt) * e;
      this.vJawOpening = (v - w * (v + w * dx) * safeDt) * e;
    }

    // Lips
    {
      const w = 88.0;
      const e = this.eLip;
      const dx1 = this.current.lipAperture - target.lipAperture;
      const v1 = this.vLipAperture;
      this.current.lipAperture = target.lipAperture + (dx1 + (v1 + w * dx1) * safeDt) * e;
      this.vLipAperture = (v1 - w * (v1 + w * dx1) * safeDt) * e;

      const dx2 = this.current.lipProtrusion - target.lipProtrusion;
      const v2 = this.vLipProtrusion;
      this.current.lipProtrusion = target.lipProtrusion + (dx2 + (v2 + w * dx2) * safeDt) * e;
      this.vLipProtrusion = (v2 - w * (v2 + w * dx2) * safeDt) * e;
    }

    // Velum
    {
      const w = 82.0;
      const e = this.eVelum;
      const dx = this.current.velum - target.velum;
      const v = this.vVelum;
      this.current.velum = target.velum + (dx + (v + w * dx) * safeDt) * e;
      this.vVelum = (v - w * (v + w * dx) * safeDt) * e;
    }

    // Consonant constriction
    {
      const w = 210.0;
      const e = this.eCons;
      const dx1 = this.current.constrictionIndex - target.constrictionIndex;
      const v1 = this.vConstrictionIndex;
      this.current.constrictionIndex =
        target.constrictionIndex + (dx1 + (v1 + w * dx1) * safeDt) * e;
      this.vConstrictionIndex = (v1 - w * (v1 + w * dx1) * safeDt) * e;

      const dx2 = this.current.constrictionDiameter - target.constrictionDiameter;
      const v2 = this.vConstrictionDiameter;
      this.current.constrictionDiameter =
        target.constrictionDiameter + (dx2 + (v2 + w * dx2) * safeDt) * e;
      this.vConstrictionDiameter = (v2 - w * (v2 + w * dx2) * safeDt) * e;
    }

    // Voicing & tenseness
    {
      const wV = 155.0;
      const eV = this.eVoice;
      const dxV = this.current.voicing - target.voicing;
      const vV = this.vVoicing;
      this.current.voicing = target.voicing + (dxV + (vV + wV * dxV) * safeDt) * eV;
      this.vVoicing = (vV - wV * (vV + wV * dxV) * safeDt) * eV;

      const wT = 55.0;
      const eT = this.eTen;
      const dxT = this.current.tenseness - target.tenseness;
      const vT = this.vTenseness;
      this.current.tenseness = target.tenseness + (dxT + (vT + wT * dxT) * safeDt) * eT;
      this.vTenseness = (vT - wT * (vT + wT * dxT) * safeDt) * eT;
    }

    // Frication & plosive burst
    {
      const wF = 160.0;
      const eF = this.eFric;
      const dxF = this.current.frication - target.frication;
      const vF = this.vFrication;
      this.current.frication = target.frication + (dxF + (vF + wF * dxF) * safeDt) * eF;
      this.vFrication = (vF - wF * (vF + wF * dxF) * safeDt) * eF;

      const wP = 185.0;
      const eP = this.eBurst;
      const dxP = this.current.plosiveBurst - target.plosiveBurst;
      const vP = this.vPlosiveBurst;
      this.current.plosiveBurst = target.plosiveBurst + (dxP + (vP + wP * dxP) * safeDt) * eP;
      this.vPlosiveBurst = (vP - wP * (vP + wP * dxP) * safeDt) * eP;
    }

    // Pitch glide
    {
      const wPitch = this.pitchOmega;
      const ePitch = this.ePitch;
      const dx = this.current.pitchHz - target.pitchHz;
      const v = this.vPitchHz;
      this.current.pitchHz = target.pitchHz + (dx + (v + wPitch * dx) * safeDt) * ePitch;
      this.vPitchHz = (v - wPitch * (v + wPitch * dx) * safeDt) * ePitch;
    }

    return this.current;
  }
}
