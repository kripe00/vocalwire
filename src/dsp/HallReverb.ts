const BASE_DELAYS_48K = [1429, 1697, 2003, 2347, 2711, 3109, 3559, 4057];
const DIFF_L_48K = [149, 211];
const DIFF_R_48K = [163, 229];

/**
 * 8-channel Householder Feedback Delay Network (FDN) hall reverb
 * with inlined stereo input allpass diffusers and per-channel low-pass damping.
 * Zero per-sample allocations and deterministic reset().
 */
export class HallReverb {
  private readonly line0: Float32Array;
  private readonly line1: Float32Array;
  private readonly line2: Float32Array;
  private readonly line3: Float32Array;
  private readonly line4: Float32Array;
  private readonly line5: Float32Array;
  private readonly line6: Float32Array;
  private readonly line7: Float32Array;
  private readonly len0: number;
  private readonly len1: number;
  private readonly len2: number;
  private readonly len3: number;
  private readonly len4: number;
  private readonly len5: number;
  private readonly len6: number;
  private readonly len7: number;
  private idx0 = 0;
  private idx1 = 0;
  private idx2 = 0;
  private idx3 = 0;
  private idx4 = 0;
  private idx5 = 0;
  private idx6 = 0;
  private idx7 = 0;

  private lp0 = 0;
  private lp1 = 0;
  private lp2 = 0;
  private lp3 = 0;
  private lp4 = 0;
  private lp5 = 0;
  private lp6 = 0;
  private lp7 = 0;

  private readonly apL0: Float32Array;
  private readonly apL1: Float32Array;
  private readonly apR0: Float32Array;
  private readonly apR1: Float32Array;
  private apIdxL0 = 0;
  private apIdxL1 = 0;
  private apIdxR0 = 0;
  private apIdxR1 = 0;

  private readonly hpCoeff: number;
  private hpL = 0;
  private hpR = 0;

  private readonly preL: Float32Array;
  private readonly preR: Float32Array;
  private readonly preDelayLen: number;
  private preIdx = 0;

  public wetMix = 0.36;
  public decay = 0.855;
  public damping = 0.36;

  constructor(sampleRate: number) {
    const scale = sampleRate / 48000;
    this.hpCoeff = Math.exp((-2 * Math.PI * 220) / sampleRate);
    this.preDelayLen = Math.max(16, Math.round(0.028 * sampleRate));
    this.preL = new Float32Array(this.preDelayLen);
    this.preR = new Float32Array(this.preDelayLen);
    this.len0 = Math.max(64, Math.round(BASE_DELAYS_48K[0] * scale));
    this.len1 = Math.max(64, Math.round(BASE_DELAYS_48K[1] * scale));
    this.len2 = Math.max(64, Math.round(BASE_DELAYS_48K[2] * scale));
    this.len3 = Math.max(64, Math.round(BASE_DELAYS_48K[3] * scale));
    this.len4 = Math.max(64, Math.round(BASE_DELAYS_48K[4] * scale));
    this.len5 = Math.max(64, Math.round(BASE_DELAYS_48K[5] * scale));
    this.len6 = Math.max(64, Math.round(BASE_DELAYS_48K[6] * scale));
    this.len7 = Math.max(64, Math.round(BASE_DELAYS_48K[7] * scale));

    this.line0 = new Float32Array(this.len0);
    this.line1 = new Float32Array(this.len1);
    this.line2 = new Float32Array(this.len2);
    this.line3 = new Float32Array(this.len3);
    this.line4 = new Float32Array(this.len4);
    this.line5 = new Float32Array(this.len5);
    this.line6 = new Float32Array(this.len6);
    this.line7 = new Float32Array(this.len7);

    this.apL0 = new Float32Array(Math.max(16, Math.round(DIFF_L_48K[0] * scale)));
    this.apL1 = new Float32Array(Math.max(16, Math.round(DIFF_L_48K[1] * scale)));
    this.apR0 = new Float32Array(Math.max(16, Math.round(DIFF_R_48K[0] * scale)));
    this.apR1 = new Float32Array(Math.max(16, Math.round(DIFF_R_48K[1] * scale)));
  }

  public reset(): void {
    this.line0.fill(0);
    this.line1.fill(0);
    this.line2.fill(0);
    this.line3.fill(0);
    this.line4.fill(0);
    this.line5.fill(0);
    this.line6.fill(0);
    this.line7.fill(0);
    this.idx0 = 0;
    this.idx1 = 0;
    this.idx2 = 0;
    this.idx3 = 0;
    this.idx4 = 0;
    this.idx5 = 0;
    this.idx6 = 0;
    this.idx7 = 0;
    this.lp0 = 0;
    this.lp1 = 0;
    this.lp2 = 0;
    this.lp3 = 0;
    this.lp4 = 0;
    this.lp5 = 0;
    this.lp6 = 0;
    this.lp7 = 0;
    this.apL0.fill(0);
    this.apL1.fill(0);
    this.apR0.fill(0);
    this.apR1.fill(0);
    this.apIdxL0 = 0;
    this.apIdxL1 = 0;
    this.apIdxR0 = 0;
    this.apIdxR1 = 0;
    this.hpL = 0;
    this.hpR = 0;
    this.preL.fill(0);
    this.preR.fill(0);
    this.preIdx = 0;
  }

  public processBlock(
    inOutL: Float32Array,
    inOutR: Float32Array,
    numSamples: number,
  ): void {
    const wet = this.wetMix < 0 ? 0 : this.wetMix > 0.8 ? 0.8 : this.wetMix;
    const dry = 1.0 - wet * 0.35;
    const fb = this.decay < 0.4 ? 0.4 : this.decay > 0.94 ? 0.94 : this.decay;
    const damp = this.damping < 0.05 ? 0.05 : this.damping > 0.85 ? 0.85 : this.damping;
    const oneMinusDamp = 1.0 - damp;

    const apL0 = this.apL0;
    const apL1 = this.apL1;
    const apR0 = this.apR0;
    const apR1 = this.apR1;
    const apL0Len = apL0.length;
    const apL1Len = apL1.length;
    const apR0Len = apR0.length;
    const apR1Len = apR1.length;

    const l0 = this.line0;
    const l1 = this.line1;
    const l2 = this.line2;
    const l3 = this.line3;
    const l4 = this.line4;
    const l5 = this.line5;
    const l6 = this.line6;
    const l7 = this.line7;
    const hpCoeff = this.hpCoeff;
    const preL = this.preL;
    const preR = this.preR;
    const preDelayLen = this.preDelayLen;

    for (let n = 0; n < numSamples; n++) {
      const inL = inOutL[n];
      const inR = inOutR[n];

      // 220 Hz 1-pole high-pass on wet send prevents bass muddiness from masking diction
      this.hpL = hpCoeff * this.hpL + (1 - hpCoeff) * inL;
      let hpInL = inL - this.hpL;
      if (hpInL > -1e-20 && hpInL < 1e-20) hpInL = 0;

      this.hpR = hpCoeff * this.hpR + (1 - hpCoeff) * inR;
      let hpInR = inR - this.hpR;
      if (hpInR > -1e-20 && hpInR < 1e-20) hpInR = 0;

      // 28 ms stereo pre-delay lets dry syllable attacks hit cleanly before hall bloom
      const delL = preL[this.preIdx];
      const delR = preR[this.preIdx];
      preL[this.preIdx] = hpInL;
      preR[this.preIdx] = hpInR;
      if (++this.preIdx >= preDelayLen) this.preIdx = 0;

      // 2-stage stereo input allpass diffusion (inlined, zero allocation)
      let d = apL0[this.apIdxL0];
      let v = delL + d * 0.52;
      if (v > -1e-20 && v < 1e-20) v = 0;
      apL0[this.apIdxL0] = v;
      let diffL = d - v * 0.52;
      if (++this.apIdxL0 >= apL0Len) this.apIdxL0 = 0;

      d = apL1[this.apIdxL1];
      v = diffL + d * 0.48;
      if (v > -1e-20 && v < 1e-20) v = 0;
      apL1[this.apIdxL1] = v;
      diffL = d - v * 0.48;
      if (++this.apIdxL1 >= apL1Len) this.apIdxL1 = 0;

      d = apR0[this.apIdxR0];
      v = delR + d * 0.52;
      if (v > -1e-20 && v < 1e-20) v = 0;
      apR0[this.apIdxR0] = v;
      let diffR = d - v * 0.52;
      if (++this.apIdxR0 >= apR0Len) this.apIdxR0 = 0;

      d = apR1[this.apIdxR1];
      v = diffR + d * 0.48;
      if (v > -1e-20 && v < 1e-20) v = 0;
      apR1[this.apIdxR1] = v;
      diffR = d - v * 0.48;
      if (++this.apIdxR1 >= apR1Len) this.apIdxR1 = 0;

      // Read & low-pass damp 8 delay lines
      let lp0 = l0[this.idx0] * oneMinusDamp + this.lp0 * damp;
      if (lp0 > -1e-20 && lp0 < 1e-20) lp0 = 0;
      this.lp0 = lp0;

      let lp1 = l1[this.idx1] * oneMinusDamp + this.lp1 * damp;
      if (lp1 > -1e-20 && lp1 < 1e-20) lp1 = 0;
      this.lp1 = lp1;

      let lp2 = l2[this.idx2] * oneMinusDamp + this.lp2 * damp;
      if (lp2 > -1e-20 && lp2 < 1e-20) lp2 = 0;
      this.lp2 = lp2;

      let lp3 = l3[this.idx3] * oneMinusDamp + this.lp3 * damp;
      if (lp3 > -1e-20 && lp3 < 1e-20) lp3 = 0;
      this.lp3 = lp3;

      let lp4 = l4[this.idx4] * oneMinusDamp + this.lp4 * damp;
      if (lp4 > -1e-20 && lp4 < 1e-20) lp4 = 0;
      this.lp4 = lp4;

      let lp5 = l5[this.idx5] * oneMinusDamp + this.lp5 * damp;
      if (lp5 > -1e-20 && lp5 < 1e-20) lp5 = 0;
      this.lp5 = lp5;

      let lp6 = l6[this.idx6] * oneMinusDamp + this.lp6 * damp;
      if (lp6 > -1e-20 && lp6 < 1e-20) lp6 = 0;
      this.lp6 = lp6;

      let lp7 = l7[this.idx7] * oneMinusDamp + this.lp7 * damp;
      if (lp7 > -1e-20 && lp7 < 1e-20) lp7 = 0;
      this.lp7 = lp7;

      const householderBias = (lp0 + lp1 + lp2 + lp3 + lp4 + lp5 + lp6 + lp7) * 0.25;
      const inMixL = diffL * 0.35;
      const inMixR = diffR * 0.35;

      let w0 = (lp0 - householderBias) * fb + inMixL;
      if (w0 > -1e-20 && w0 < 1e-20) w0 = 0;
      l0[this.idx0] = w0;
      if (++this.idx0 >= this.len0) this.idx0 = 0;

      let w1 = (lp1 - householderBias) * fb + inMixR;
      if (w1 > -1e-20 && w1 < 1e-20) w1 = 0;
      l1[this.idx1] = w1;
      if (++this.idx1 >= this.len1) this.idx1 = 0;

      let w2 = (lp2 - householderBias) * fb + inMixL;
      if (w2 > -1e-20 && w2 < 1e-20) w2 = 0;
      l2[this.idx2] = w2;
      if (++this.idx2 >= this.len2) this.idx2 = 0;

      let w3 = (lp3 - householderBias) * fb + inMixR;
      if (w3 > -1e-20 && w3 < 1e-20) w3 = 0;
      l3[this.idx3] = w3;
      if (++this.idx3 >= this.len3) this.idx3 = 0;

      let w4 = (lp4 - householderBias) * fb - inMixL;
      if (w4 > -1e-20 && w4 < 1e-20) w4 = 0;
      l4[this.idx4] = w4;
      if (++this.idx4 >= this.len4) this.idx4 = 0;

      let w5 = (lp5 - householderBias) * fb - inMixR;
      if (w5 > -1e-20 && w5 < 1e-20) w5 = 0;
      l5[this.idx5] = w5;
      if (++this.idx5 >= this.len5) this.idx5 = 0;

      let w6 = (lp6 - householderBias) * fb + inMixL;
      if (w6 > -1e-20 && w6 < 1e-20) w6 = 0;
      l6[this.idx6] = w6;
      if (++this.idx6 >= this.len6) this.idx6 = 0;

      let w7 = (lp7 - householderBias) * fb + inMixR;
      if (w7 > -1e-20 && w7 < 1e-20) w7 = 0;
      l7[this.idx7] = w7;
      if (++this.idx7 >= this.len7) this.idx7 = 0;

      const wetL = (lp0 + lp2 - lp4 + lp6) * 0.38;
      const wetR = (lp1 + lp3 - lp5 + lp7) * 0.38;

      inOutL[n] = inL * dry + wetL * wet;
      inOutR[n] = inR * dry + wetR * wet;
    }
  }
}
