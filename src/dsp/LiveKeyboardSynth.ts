import { Glottis } from './Glottis';
import { InstrumentSynth } from './InstrumentSynth';
import {
  DEFAULT_SAMPLE_RATE,
  InstrumentType,
  KeyboardConfigUpdate,
  KeyboardVocalVowel,
  clamp,
  flushDenormal,
} from './types';

export const MAX_KEYBOARD_VOICES = 12;

interface BiquadBP {
  b0: number;
  b2: number;
  a1: number;
  a2: number;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

function createBandpass(): BiquadBP {
  return { b0: 0, b2: 0, a1: 0, a2: 0, x1: 0, x2: 0, y1: 0, y2: 0 };
}

function resetBandpass(bp: BiquadBP): void {
  bp.x1 = 0;
  bp.x2 = 0;
  bp.y1 = 0;
  bp.y2 = 0;
}

function setBandpass(bp: BiquadBP, fc: number, q: number, sampleRate: number): void {
  const safeFc = clamp(fc, 90, sampleRate * 0.42);
  const w0 = (2 * Math.PI * safeFc) / sampleRate;
  const alpha = Math.sin(w0) / (2 * Math.max(0.5, q));
  const cosW0 = Math.cos(w0);
  const a0 = 1 + alpha;
  bp.b0 = alpha / a0;
  bp.b2 = -alpha / a0;
  bp.a1 = (-2 * cosW0) / a0;
  bp.a2 = (1 - alpha) / a0;
}

function stepBandpass(bp: BiquadBP, x: number): number {
  let y = bp.b0 * (x - bp.x2) - bp.a1 * bp.y1 - bp.a2 * bp.y2;
  y = flushDenormal(y);
  bp.x2 = bp.x1;
  bp.x1 = x;
  bp.y2 = bp.y1;
  bp.y1 = y;
  return y;
}

function midiToHz(midi: number): number {
  return 440.0 * Math.pow(2.0, (midi - 69.0) / 12.0);
}

interface FormantDef {
  f1: number;
  q1: number;
  g1: number;
  f2: number;
  q2: number;
  g2: number;
  f3: number;
  q3: number;
  g3: number;
  tenseness: number;
  gain: number;
}

const VOWEL_FORMANTS: Record<KeyboardVocalVowel, FormantDef> = {
  ooh: {
    f1: 320,
    q1: 5.5,
    g1: 1.0,
    f2: 780,
    q2: 7.0,
    g2: 0.42,
    f3: 2350,
    q3: 9.0,
    g3: 0.14,
    tenseness: 0.54,
    gain: 1.05,
  },
  aah: {
    f1: 710,
    q1: 6.2,
    g1: 0.95,
    f2: 1140,
    q2: 7.5,
    g2: 0.58,
    f3: 2550,
    q3: 9.5,
    g3: 0.24,
    tenseness: 0.66,
    gain: 0.95,
  },
  hmm: {
    f1: 270,
    q1: 5.0,
    g1: 1.05,
    f2: 960,
    q2: 5.5,
    g2: 0.18,
    f3: 2150,
    q3: 7.5,
    g3: 0.08,
    tenseness: 0.44,
    gain: 1.25,
  },
};

interface KeyboardVoiceSlot {
  active: boolean;
  gate: boolean;
  sustained: boolean;
  midiNote: number;
  pitchHz: number;
  velocity: number;
  instrument: InstrumentType;
  vowel: KeyboardVocalVowel;
  age: number;
  panL: number;
  panR: number;
  synth: InstrumentSynth;
  glottis: Glottis;
  bp1: BiquadBP;
  bp2: BiquadBP;
  bp3: BiquadBP;
  vocalEnv: number;
  vocalDcX1: number;
  vocalDcY1: number;
  lastVocalEnergy: number;
}

/**
 * Zero-allocation polyphonic live keyboard synthesizer running directly inside
 * the VocalWire AudioWorklet / ChoirEngine. Reuses InstrumentSynth for all 9
 * procedural instruments and adds a lightweight LF-glottis + 3-formant parallel
 * resonator choir voice for playable vocal notes (Ooh / Aah / Hmm).
 */
export class LiveKeyboardSynth {
  public readonly sampleRate: number;
  private readonly slots: KeyboardVoiceSlot[] = [];
  private ageCounter = 0;

  private instrument: InstrumentType = 'piano';
  private vocalVowel: KeyboardVocalVowel = 'ooh';
  private gain = 0.88;
  private sustain = false;

  private readonly vocalAttAlpha: number;
  private readonly vocalRelAlpha: number;
  private readonly vocalEnergyAlpha: number;

  constructor(sampleRate = DEFAULT_SAMPLE_RATE) {
    this.sampleRate = sampleRate;
    this.vocalAttAlpha = 1 - Math.exp(-1 / (0.042 * sampleRate));
    this.vocalRelAlpha = 1 - Math.exp(-1 / (0.165 * sampleRate));
    this.vocalEnergyAlpha = 1 - Math.exp(-1 / (0.03 * sampleRate));

    for (let i = 0; i < MAX_KEYBOARD_VOICES; i++) {
      const seed = 9001 + i * 3137;
      const vibOffset = ((i % 5) - 2) * 0.14;
      this.slots.push({
        active: false,
        gate: false,
        sustained: false,
        midiNote: 60,
        pitchHz: 261.63,
        velocity: 0.85,
        instrument: 'piano',
        vowel: 'ooh',
        age: 0,
        panL: Math.SQRT1_2,
        panR: Math.SQRT1_2,
        synth: new InstrumentSynth(sampleRate, seed),
        glottis: new Glottis(sampleRate, seed + 17, vibOffset),
        bp1: createBandpass(),
        bp2: createBandpass(),
        bp3: createBandpass(),
        vocalEnv: 0,
        vocalDcX1: 0,
        vocalDcY1: 0,
        lastVocalEnergy: 0,
      });
    }
  }

  public getInstrument(): InstrumentType {
    return this.instrument;
  }

  public getVocalVowel(): KeyboardVocalVowel {
    return this.vocalVowel;
  }

  public isSustainDown(): boolean {
    return this.sustain;
  }

  public setConfig(cfg: KeyboardConfigUpdate): void {
    if (cfg.instrument !== undefined) {
      this.instrument = cfg.instrument;
    }
    if (cfg.vocalVowel !== undefined) {
      this.vocalVowel = cfg.vocalVowel;
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (s.active && s.instrument === 'vocal') {
          s.vowel = cfg.vocalVowel;
          this.configureVocalFormants(s);
        }
      }
    }
    if (cfg.gain !== undefined) {
      this.gain = clamp(cfg.gain, 0, 1.5);
    }
    if (cfg.sustain !== undefined) {
      this.setSustain(cfg.sustain);
    }
  }

  public setSustain(down: boolean): void {
    const next = Boolean(down);
    if (this.sustain && !next) {
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (s.active && s.sustained) {
          s.sustained = false;
          s.gate = false;
          if (s.instrument !== 'vocal') {
            s.synth.noteOff();
          }
        }
      }
    }
    this.sustain = next;
  }

  private configureVocalFormants(slot: KeyboardVoiceSlot): void {
    const def = VOWEL_FORMANTS[slot.vowel];
    // Gently scale formant frequencies by register: deeper notes sound warmer, higher notes brighter
    const scale = clamp(1.0 + (slot.midiNote - 58) * 0.011, 0.80, 1.24);
    const f1Min = Math.max(def.f1 * scale, slot.pitchHz * 0.88);
    setBandpass(slot.bp1, f1Min, def.q1, this.sampleRate);
    setBandpass(slot.bp2, def.f2 * scale, def.q2, this.sampleRate);
    setBandpass(slot.bp3, def.f3 * Math.min(scale, 1.12), def.q3, this.sampleRate);
  }

  private allocateSlot(midiNote: number): KeyboardVoiceSlot {
    // 1. Reuse existing slot playing the same note
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && s.midiNote === midiNote) {
        return s;
      }
    }
    // 2. First idle slot
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i].active) {
        return this.slots[i];
      }
    }
    // 3. Steal oldest released slot
    let victim: KeyboardVoiceSlot | null = null;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.gate && (!victim || s.age < victim.age)) {
        victim = s;
      }
    }
    if (victim) return victim;
    // 4. Steal oldest active slot
    let oldest = this.slots[0];
    for (let i = 1; i < this.slots.length; i++) {
      if (this.slots[i].age < oldest.age) {
        oldest = this.slots[i];
      }
    }
    return oldest;
  }

  public noteOn(midiNote: number, velocity = 0.85, instrument?: InstrumentType): void {
    const safeMidi = clamp(Math.round(midiNote), 21, 108);
    const safeVel = clamp(velocity, 0.12, 1.0);
    const inst = instrument ?? this.instrument;
    const hz = midiToHz(safeMidi);
    const slot = this.allocateSlot(safeMidi);

    const pan = clamp((safeMidi - 60) / 36, -0.35, 0.35);
    const panAngle = ((pan + 1) * Math.PI) * 0.25;

    const wasDifferentInst = slot.instrument !== inst || !slot.active;
    slot.active = true;
    slot.gate = true;
    slot.sustained = false;
    slot.midiNote = safeMidi;
    slot.pitchHz = hz;
    slot.velocity = safeVel;
    slot.instrument = inst;
    slot.vowel = this.vocalVowel;
    slot.age = ++this.ageCounter;
    slot.panL = Math.cos(panAngle);
    slot.panR = Math.sin(panAngle);

    if (inst === 'vocal') {
      if (wasDifferentInst) {
        slot.glottis.reset(9001 + safeMidi * 37);
        slot.glottis.vibratoDepth = 0.85;
        slot.glottis.jitterDepth = 0.7;
        slot.glottis.breathinessScale = 1.0;
        resetBandpass(slot.bp1);
        resetBandpass(slot.bp2);
        resetBandpass(slot.bp3);
        slot.vocalEnv = 0;
        slot.vocalDcX1 = 0;
        slot.vocalDcY1 = 0;
        slot.lastVocalEnergy = 0;
      }
      this.configureVocalFormants(slot);
    } else {
      if (wasDifferentInst) {
        slot.synth.reset();
      }
      slot.synth.noteOn(safeMidi, hz, safeVel, inst);
    }
  }

  public noteOff(midiNote: number): void {
    const safeMidi = clamp(Math.round(midiNote), 21, 108);
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && s.midiNote === safeMidi && s.gate) {
        if (this.sustain) {
          s.sustained = true;
        } else {
          s.gate = false;
          s.sustained = false;
          if (s.instrument !== 'vocal') {
            s.synth.noteOff();
          }
        }
      }
    }
  }

  public allNotesOff(): void {
    this.sustain = false;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.gate = false;
      s.sustained = false;
      if (s.active && s.instrument !== 'vocal') {
        s.synth.noteOff();
      }
    }
  }

  public reset(): void {
    this.sustain = false;
    this.ageCounter = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.gate = false;
      s.sustained = false;
      s.vocalEnv = 0;
      s.vocalDcX1 = 0;
      s.vocalDcY1 = 0;
      s.lastVocalEnergy = 0;
      resetBandpass(s.bp1);
      resetBandpass(s.bp2);
      resetBandpass(s.bp3);
      s.synth.reset();
    }
  }

  public hasActiveAudio(): boolean {
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) return true;
    }
    return false;
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public hasActiveVocal(): boolean {
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active && this.slots[i].instrument === 'vocal') return true;
    }
    return false;
  }

  public processBlock(outL: Float32Array, outR: Float32Array, numSamples: number): void {
    let activeCount = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) activeCount++;
    }
    if (activeCount === 0 || this.gain <= 0.0001) return;

    const dt = 1.0 / this.sampleRate;
    const headroom = (0.78 / Math.sqrt(Math.max(activeCount, 2))) * this.gain;

    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;

      const gL = s.panL * headroom;
      const gR = s.panR * headroom;

      if (s.instrument === 'vocal') {
        const def = VOWEL_FORMANTS[s.vowel];
        const envAlpha = s.gate ? this.vocalAttAlpha : this.vocalRelAlpha;
        const envTarget = s.gate ? 1.0 : 0.0;
        const velGain = (0.38 + 0.62 * s.velocity) * def.gain;

        for (let n = 0; n < numSamples; n++) {
          s.vocalEnv += (envTarget - s.vocalEnv) * envAlpha;
          const glot = s.glottis.step(s.pitchHz, def.tenseness, s.vocalEnv, dt);
          const f1 = stepBandpass(s.bp1, glot) * def.g1;
          const f2 = stepBandpass(s.bp2, glot) * def.g2;
          const f3 = stepBandpass(s.bp3, glot) * def.g3;
          const raw = Math.tanh((f1 + f2 + f3) * def.gain * 2.2) * s.vocalEnv * velGain * 0.62;

          let dcY = raw - s.vocalDcX1 + 0.996 * s.vocalDcY1;
          dcY = flushDenormal(dcY);
          s.vocalDcX1 = raw;
          s.vocalDcY1 = dcY;
          const sig = clamp(dcY, -0.95, 0.95);

          s.lastVocalEnergy += (Math.abs(sig) - s.lastVocalEnergy) * this.vocalEnergyAlpha;
          outL[n] += sig * gL;
          outR[n] += sig * gR;
        }

        if (!s.gate && s.vocalEnv < 0.001 && s.lastVocalEnergy < 1e-4) {
          s.active = false;
          s.vocalEnv = 0;
          s.lastVocalEnergy = 0;
        }
      } else {
        const inst = s.instrument;
        const hz = s.pitchHz;
        const vel = s.velocity;
        const synth = s.synth;
        const gate = s.gate;

        for (let n = 0; n < numSamples; n++) {
          const sig = synth.step(inst, hz, gate, vel, 0.64, 0.78, 0.85, 0.5, dt);
          outL[n] += sig * gL;
          outR[n] += sig * gR;
        }

        if (!gate && synth.gateEnv < 0.0015 && synth.lastEnergy < 1e-4) {
          s.active = false;
        }
      }
    }
  }
}
