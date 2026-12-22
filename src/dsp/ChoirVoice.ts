import { ArticulatorController } from './ArticulatorController';
import { ConsonantEngine } from './ConsonantEngine';
import { FormantClarifier } from './FormantClarifier';
import { Glottis } from './Glottis';
import { InstrumentSynth } from './InstrumentSynth';
import { VocalTract } from './VocalTract';
import {
  ArticulatorTarget,
  CompiledNoteEvent,
  InstrumentType,
  PhonemeSpan,
  VoiceConfig,
  VoiceTelemetry,
  clamp,
  createDefaultTarget,
} from './types';

function midiToHz(midi: number): number {
  return 440.0 * Math.pow(2.0, (midi - 69.0) / 12.0);
}

export class ChoirVoice {
  public readonly glottis: Glottis;
  public readonly tract: VocalTract;
  public readonly clarifier: FormantClarifier;
  public readonly consonantEngine: ConsonantEngine;
  public readonly articulators: ArticulatorController;
  public readonly instrumentSynth: InstrumentSynth;
  public readonly config: VoiceConfig;

  public effectiveTractScale: number;
  public isLeadVoice = false;
  public dictionClarity = 0.75;
  public lastDryConsonant = 0;
  public consonantDuckTarget = 0;
  public activePhoneme = 'SIL';
  public activeSyllable = '';
  public activeWord = '';
  public activeMidiNote = 0;

  // Scratch target buffer to avoid per-sample allocation during diphthong interpolation
  private readonly interpTarget: ArticulatorTarget = createDefaultTarget();
  private readonly manualTarget: ArticulatorTarget = createDefaultTarget();
  public manualActive = false;

  private readonly sampleRate: number;
  private readonly seed: number;
  private pitchMultiplier = 1.0;
  private globalPitchSemitones = 0;
  private lastNoteStartSample = -1;
  private prevManualActive = false;
  private prevManualPitchHz = 0;
  public vibratoDepth = 1.0;
  public breathinessScale = 1.0;

  // Lead presence peaking biquad (~2900 Hz, +2.0 dB, Q=1.2)
  private presB0 = 1;
  private presB1 = 0;
  private presB2 = 0;
  private presA1 = 0;
  private presA2 = 0;
  private presX1 = 0;
  private presX2 = 0;
  private presY1 = 0;
  private presY2 = 0;

  // Bass Chest Low-Shelf biquad (~165 Hz, S=0.70, +4.0 dB) + DC blocker
  private shelfB0 = 1;
  private shelfB1 = 0;
  private shelfB2 = 0;
  private shelfA1 = 0;
  private shelfA2 = 0;
  private shelfX1 = 0;
  private shelfX2 = 0;
  private shelfY1 = 0;
  private shelfY2 = 0;
  private dcX1 = 0;
  private dcY1 = 0;

  // Per-voice smooth vowel RMS leveler & anti-click boundary envelopes
  private voiceRmsSq = 0.025;
  private levelGain = 1.0;
  private wordEnv = 1.0;
  private smoothSpanGain = 1.0;
  private readonly rmsAlpha: number;
  private readonly levelAttackAlpha: number;
  private readonly levelReleaseAlpha: number;
  private readonly wordEnvAlpha: number;

  constructor(sampleRate: number, voiceIndex: number, config: VoiceConfig) {
    this.sampleRate = sampleRate;
    this.rmsAlpha = 1 - Math.exp(-1 / (0.035 * sampleRate));
    this.levelAttackAlpha = 1 - Math.exp(-1 / (0.025 * sampleRate));
    this.levelReleaseAlpha = 1 - Math.exp(-1 / (0.065 * sampleRate));
    this.wordEnvAlpha = 1 - Math.exp(-1 / (0.005 * sampleRate));
    this.seed = 1009 + voiceIndex * 7919;
    const vibratoOffset = ((voiceIndex % 5) - 2) * 0.19;
    this.glottis = new Glottis(sampleRate, this.seed, vibratoOffset);
    this.tract = new VocalTract(sampleRate, this.seed + 31);
    this.clarifier = new FormantClarifier(sampleRate);
    this.consonantEngine = new ConsonantEngine(sampleRate, this.seed + 97);
    this.articulators = new ArticulatorController(146.83);
    this.instrumentSynth = new InstrumentSynth(sampleRate, this.seed + 211);
    this.config = { ...config, instrument: config.instrument ?? 'vocal' };
    this.effectiveTractScale = config.tractLengthScale;
    this.setPitchShift(config.pitchShiftSemitones ?? 0);
    this.initLeadPresenceFilter();
    this.initBassChestFilter();
  }

  private initBassChestFilter(): void {
    // Bass Chest Low-Shelf (~165 Hz, S=0.70, +4.0 dB)
    const fc = 165;
    const S = 0.70;
    const gainDb = 4.0;
    const A = Math.pow(10, gainDb / 40);
    const w0 = (2 * Math.PI * fc) / this.sampleRate;
    const cosW0 = Math.cos(w0);
    const sinW0 = Math.sin(w0);
    const alpha = (sinW0 / 2) * Math.sqrt((A + 1 / A) * (1 / S - 1) + 2);
    const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
    const a0 = A + 1 + (A - 1) * cosW0 + twoSqrtAAlpha;
    this.shelfB0 = (A * (A + 1 - (A - 1) * cosW0 + twoSqrtAAlpha)) / a0;
    this.shelfB1 = (2 * A * (A - 1 - (A + 1) * cosW0)) / a0;
    this.shelfB2 = (A * (A + 1 - (A - 1) * cosW0 - twoSqrtAAlpha)) / a0;
    this.shelfA1 = (-2 * (A - 1 + (A + 1) * cosW0)) / a0;
    this.shelfA2 = (A + 1 + (A - 1) * cosW0 - twoSqrtAAlpha) / a0;
  }

  private initLeadPresenceFilter(): void {
    const fc = 2850;
    const Q = 1.15;
    const gainDb = 2.8;
    const A = Math.pow(10, gainDb / 40);
    const w0 = (2 * Math.PI * fc) / this.sampleRate;
    const alpha = Math.sin(w0) / (2 * Q);
    const cosW0 = Math.cos(w0);
    const a0 = 1 + alpha / A;
    this.presB0 = (1 + alpha * A) / a0;
    this.presB1 = (-2 * cosW0) / a0;
    this.presB2 = (1 - alpha * A) / a0;
    this.presA1 = (-2 * cosW0) / a0;
    this.presA2 = (1 - alpha / A) / a0;
  }

  public configure(config: VoiceConfig): void {
    this.config.id = config.id;
    this.config.name = config.name;
    this.config.role = config.role;
    this.config.tractLengthScale = config.tractLengthScale;
    this.config.pan = config.pan;
    this.config.color = config.color;
    this.config.baseTenseness = config.baseTenseness;
    this.config.gain = config.gain;
    this.config.muted = config.muted;
    this.config.solo = config.solo;
    this.config.instrument = config.instrument ?? 'vocal';
    this.setPitchShift(config.pitchShiftSemitones ?? 0);
  }

  public setInstrument(instrument: InstrumentType): void {
    const prev = this.config.instrument ?? 'vocal';
    this.config.instrument = instrument;
    if (prev !== instrument) {
      this.instrumentSynth.reset();
      this.lastNoteStartSample = -1;
      this.lastDryConsonant = 0;
      this.consonantDuckTarget = 0;
      this.activePhoneme = instrument === 'vocal' ? 'SIL' : instrument.toUpperCase();
      this.activeSyllable = '';
      this.activeWord = '';
    }
  }

  private updatePitchMultiplier(): void {
    const total = clamp((this.config.pitchShiftSemitones ?? 0) + this.globalPitchSemitones, -24, 24);
    this.pitchMultiplier = Math.pow(2.0, total / 12.0);
  }

  public setPitchShift(semitones: number): void {
    const clamped = clamp(Math.round(semitones), -24, 12);
    this.config.pitchShiftSemitones = clamped;
    this.updatePitchMultiplier();
  }

  public setGlobalPitchShift(semitones: number): void {
    this.globalPitchSemitones = clamp(Math.round(semitones), -12, 12);
    this.updatePitchMultiplier();
  }

  public reset(): void {
    this.glottis.reset(this.seed);
    this.tract.reset(this.seed + 31);
    this.clarifier.reset();
    this.consonantEngine.reset(this.seed + 97);
    this.instrumentSynth.reset(this.seed + 211);
    this.lastNoteStartSample = -1;
    this.prevManualActive = false;
    this.prevManualPitchHz = 0;
    this.lastDryConsonant = 0;
    this.consonantDuckTarget = 0;
    this.presX1 = 0;
    this.presX2 = 0;
    this.presY1 = 0;
    this.presY2 = 0;
    this.shelfX1 = 0;
    this.shelfX2 = 0;
    this.shelfY1 = 0;
    this.shelfY2 = 0;
    this.dcX1 = 0;
    this.dcY1 = 0;
    this.voiceRmsSq = 0.025;
    this.levelGain = 1.0;
    this.wordEnv = 1.0;
    this.smoothSpanGain = 1.0;
    this.articulators.snapTo(createDefaultTarget(146.83));
    this.activePhoneme = 'SIL';
    this.activeSyllable = '';
    this.activeWord = '';
    this.activeMidiNote = 0;
  }

  public setManualTarget(
    active: boolean,
    tongueIndex: number,
    tongueDiameter: number,
    lipAperture: number,
    pitchHz: number,
    voicing: number,
    tenseness: number,
    velum = 0.02,
  ): void {
    this.manualActive = active;
    if (active) {
      this.manualTarget.tongueIndex = clamp(tongueIndex, 11, 38);
      this.manualTarget.tongueDiameter = clamp(tongueDiameter, 0.25, 2.8);
      this.manualTarget.lipAperture = clamp(lipAperture, 0.08, 2.2);
      this.manualTarget.jawOpening = clamp(0.22 + (lipAperture / 2.2) * 0.65, 0.15, 0.95);
      this.manualTarget.lipProtrusion = lipAperture < 0.65 ? 0.55 : 0.1;
      this.manualTarget.velum = clamp(velum, 0.02, 0.75);
      this.manualTarget.constrictionIndex = 24;
      this.manualTarget.constrictionDiameter = 3.0;
      this.manualTarget.voicing = clamp(voicing, 0, 1);
      this.manualTarget.tenseness = clamp(tenseness, 0.1, 0.95);
      this.manualTarget.frication = 0;
      this.manualTarget.plosiveBurst = 0;
      this.manualTarget.pitchHz = clamp(pitchHz, 32, 880);
      this.activePhoneme = 'LIVE';
      this.activeSyllable = 'MANUAL';
      this.activeWord = 'LIVE TRACT';
      this.activeMidiNote = Math.round(69 + 12 * Math.log2(this.manualTarget.pitchHz / 440));
    } else {
      this.manualTarget.voicing = 0;
      this.activePhoneme = 'SIL';
      this.activeSyllable = '';
      this.activeWord = '';
      this.activeMidiNote = 0;
    }
  }

  public stepFromTarget(target: ArticulatorTarget, dt: number): number {
    this.lastDryConsonant = 0;
    this.consonantDuckTarget = 0;
    const inst = this.config.instrument ?? 'vocal';
    if (inst !== 'vocal') {
      const gate = target.voicing > 0.05;
      const pitchHz = clamp(target.pitchHz * this.pitchMultiplier, 28, 2200);
      if (gate && (!this.prevManualActive || Math.abs(pitchHz - this.prevManualPitchHz) > 8)) {
        this.instrumentSynth.noteOn(this.activeMidiNote, pitchHz, 0.85, inst);
        this.prevManualPitchHz = pitchHz;
      } else if (!gate && this.prevManualActive) {
        this.instrumentSynth.noteOff();
      }
      this.prevManualActive = gate;
      const brightness = clamp(1.0 - (target.tongueIndex - 11) / 27, 0.12, 1.0);
      const out = this.instrumentSynth.step(
        inst,
        pitchHz,
        gate,
        0.85,
        brightness,
        target.tenseness,
        this.vibratoDepth,
        this.breathinessScale,
        dt,
      );
      this.articulators.current.pitchHz = pitchHz;
      this.articulators.current.voicing = this.instrumentSynth.gateEnv;
      this.articulators.current.tenseness = target.tenseness;
      return out * this.config.gain;
    }

    const state = this.articulators.step(target, dt);
    const glottal = this.glottis.step(state.pitchHz, state.tenseness, state.voicing, dt);
    const out = this.tract.step(glottal, state, this.effectiveTractScale, dt);
    return out * this.config.gain;
  }

  public stepInstrumentFromNote(
    note: CompiledNoteEvent | null,
    _samplePos: number,
    dt: number,
  ): number {
    if (this.manualActive) {
      return this.stepFromTarget(this.manualTarget, dt);
    }

    this.lastDryConsonant = 0;
    this.consonantDuckTarget = 0;
    const inst = this.config.instrument ?? 'vocal';
    if (inst === 'vocal') {
      return 0;
    }

    const shift = (this.config.pitchShiftSemitones ?? 0) + this.globalPitchSemitones;
    let gate = false;
    let pitchHz = this.articulators.current.pitchHz;
    let velocity = 0.85;

    if (note) {
      gate = true;
      const shiftedMidi = clamp(note.midiNote + shift, 21, 108);
      pitchHz = clamp(midiToHz(shiftedMidi), 28, 2200);
      velocity = clamp(note.velocity, 0.12, 1.0);
      this.activeMidiNote = shiftedMidi;
      this.activePhoneme = inst.toUpperCase();
      this.activeSyllable = '';
      this.activeWord = '';

      if (note.startSample !== this.lastNoteStartSample) {
        this.lastNoteStartSample = note.startSample;
        this.instrumentSynth.noteOn(shiftedMidi, pitchHz, velocity, inst);
      }
    } else {
      this.activeMidiNote = 0;
      this.activePhoneme = 'SIL';
      this.activeSyllable = '';
      this.activeWord = '';
      if (this.lastNoteStartSample !== -1) {
        this.lastNoteStartSample = -1;
        this.instrumentSynth.noteOff();
      }
    }

    // Reuse existing TRACT slider as TONE (smaller tract = brighter) and TENSE as EXPR
    const brightness = clamp(1.0 - (this.config.tractLengthScale - 0.78) / 0.68, 0.1, 1.0);
    const expression = clamp(this.config.baseTenseness, 0.15, 1.0);

    const out = this.instrumentSynth.step(
      inst,
      pitchHz,
      gate,
      velocity,
      brightness,
      expression,
      this.vibratoDepth,
      this.breathinessScale,
      dt,
    );

    this.articulators.current.pitchHz = pitchHz;
    this.articulators.current.voicing = this.instrumentSynth.gateEnv;
    this.articulators.current.tenseness = expression;
    this.articulators.current.jawOpening = 0;
    this.articulators.current.lipAperture = 0.08;
    return out * this.config.gain;
  }

  public stepFromSpan(span: PhonemeSpan | null, samplePos: number, dt: number): number {
    if (this.manualActive) {
      return this.stepFromTarget(this.manualTarget, dt);
    }

    let diphthongBlend = 0;

    if (!span) {
      this.activePhoneme = 'SIL';
      this.activeSyllable = '';
      this.activeWord = '';
      this.activeMidiNote = 0;
      this.interpTarget.tongueIndex = 22.0;
      this.interpTarget.tongueDiameter = 1.55;
      this.interpTarget.jawOpening = 0.32;
      this.interpTarget.lipAperture = 0.85;
      this.interpTarget.lipProtrusion = 0.1;
      this.interpTarget.velum = 0.03;
      this.interpTarget.constrictionIndex = 24.0;
      this.interpTarget.constrictionDiameter = 3.0;
      this.interpTarget.voicing = 0.0;
      this.interpTarget.tenseness = this.config.baseTenseness;
      this.interpTarget.frication = 0.0;
      this.interpTarget.plosiveBurst = 0.0;
      this.interpTarget.pitchHz = this.articulators.current.pitchHz;
    } else {
      this.activePhoneme = span.phoneme;
      this.activeSyllable = span.syllable;
      this.activeWord = span.word;
      const shift = (this.config.pitchShiftSemitones ?? 0) + this.globalPitchSemitones;
      this.activeMidiNote = span.midiNote > 0 ? clamp(span.midiNote + shift, 21, 108) : 0;

      const base = span.target;
      const t = this.interpTarget;
      if (span.endTarget && span.endSample > span.startSample) {
        // Hold primary vowel and perform a crisp choral diphthong off-glide over the final <= 280ms
        const spanLen = span.endSample - span.startSample;
        const glideSamples = Math.min(spanLen * 0.54, 0.28 * this.sampleRate);
        const glideStart = span.endSample - glideSamples;
        const u =
          samplePos > glideStart && glideSamples > 1
            ? clamp((samplePos - glideStart) / glideSamples, 0, 1)
            : 0;
        const shapedU = Math.pow(u, 0.86);
        const blend = shapedU * shapedU * (3 - 2 * shapedU);
        diphthongBlend = blend;
        const end = span.endTarget;
        t.tongueIndex = base.tongueIndex + (end.tongueIndex - base.tongueIndex) * blend;
        t.tongueDiameter = base.tongueDiameter + (end.tongueDiameter - base.tongueDiameter) * blend;
        t.jawOpening = base.jawOpening + (end.jawOpening - base.jawOpening) * blend;
        t.lipAperture = base.lipAperture + (end.lipAperture - base.lipAperture) * blend;
        t.lipProtrusion = base.lipProtrusion + (end.lipProtrusion - base.lipProtrusion) * blend;
        t.velum = base.velum + (end.velum - base.velum) * blend;
        t.constrictionIndex =
          base.constrictionIndex + (end.constrictionIndex - base.constrictionIndex) * blend;
        t.constrictionDiameter =
          base.constrictionDiameter + (end.constrictionDiameter - base.constrictionDiameter) * blend;
        t.voicing = base.voicing + (end.voicing - base.voicing) * blend;
        t.tenseness = clamp(
          (base.tenseness + (end.tenseness - base.tenseness) * blend) * 0.7 +
            this.config.baseTenseness * 0.3,
          0.05,
          0.96,
        );
        t.frication = base.frication + (end.frication - base.frication) * blend;
        t.plosiveBurst = base.plosiveBurst + (end.plosiveBurst - base.plosiveBurst) * blend;
        t.pitchHz = clamp(base.pitchHz * this.pitchMultiplier, 32, 1100);
      } else {
        // Blend voice's baseTenseness into phoneme tenseness gently
        t.tongueIndex = base.tongueIndex;
        t.tongueDiameter = base.tongueDiameter;
        t.jawOpening = base.jawOpening;
        t.lipAperture = base.lipAperture;
        t.lipProtrusion = base.lipProtrusion;
        t.velum = base.velum;
        t.constrictionIndex = base.constrictionIndex;
        t.constrictionDiameter = base.constrictionDiameter;
        t.voicing = base.voicing;
        t.tenseness = clamp(
          base.tenseness * 0.75 + this.config.baseTenseness * 0.25,
          0.05,
          0.96,
        );
        t.frication = base.frication;
        t.plosiveBurst = base.plosiveBurst;
        t.pitchHz = clamp(base.pitchHz * this.pitchMultiplier, 32, 1100);
      }
    }

    const clarity = clamp(this.dictionClarity, 0, 1);
    if (this.isLeadVoice && clarity > 0.15 && span) {
      const ph = span.phoneme;
      if (ph === 'P' || ph === 'T' || ph === 'K' || ph === 'CH') {
        this.consonantDuckTarget = 0.34 * clarity;
      } else if (ph === 'S' || ph === 'SH' || ph === 'F' || ph === 'TH' || ph === 'HH') {
        this.consonantDuckTarget = 0.18 * clarity;
      } else {
        this.consonantDuckTarget = 0;
      }
    } else {
      this.consonantDuckTarget = 0;
    }

    const state = this.articulators.step(this.interpTarget, dt);
    const glottal = this.glottis.step(state.pitchHz, state.tenseness, state.voicing, dt);
    const tractNoiseScale = (this.isLeadVoice ? 1.0 : 0.65) * Math.max(0, 1.0 - clarity * 1.15);
    const tractOut = this.tract.step(
      glottal,
      state,
      this.effectiveTractScale,
      dt,
      tractNoiseScale,
    );
    const clarOut = this.clarifier.step(
      glottal,
      this.activePhoneme,
      diphthongBlend,
      state.voicing,
      this.effectiveTractScale,
      clarity,
      state.pitchHz,
    );

    const voiceConsFactor = this.isLeadVoice ? 1.05 : this.config.solo ? 0.78 : 0.16;
    const dryConsGain = clarity * voiceConsFactor * (span?.gainScale ?? 1.0);
    const dryCons = this.consonantEngine.step(
      this.activePhoneme,
      Boolean(span?.isRelease),
      Boolean(span?.isOnset),
      span ? span.startSample : -1,
      glottal,
      dryConsGain,
    );
    this.lastDryConsonant = dryCons * 0.48 * this.config.gain;

    const clarMix = clamp(clarity * (this.isLeadVoice ? 1.25 : 1.15), 0, 1.0);
    let sig = tractOut * (1.0 - clarMix) + clarOut * clarMix + dryCons * 0.48;

    const isBassVoice =
      this.config.role === 'BASS' ||
      this.config.role === 'SUB' ||
      this.effectiveTractScale >= 1.14;

    const spanGainScale = span?.gainScale ?? 1.0;
    let targetWordEnv = 1.0;
    if (span && !span.isOnset && !span.isCoda && span.phoneme !== 'SIL') {
      const attackSamples = Math.max(1, Math.round(0.024 * this.sampleRate));
      const releaseSamples = Math.max(1, Math.round(0.022 * this.sampleRate));
      const posInSpan = Math.max(0, samplePos - span.startSample);
      const remInSpan = Math.max(0, span.endSample - samplePos);
      const sAtt =
        span.isWordStart !== false && posInSpan < attackSamples
          ? 0.5 - 0.5 * Math.cos(Math.PI * (posInSpan / attackSamples))
          : 1.0;
      const sRel =
        span.isWordEnd !== false && remInSpan < releaseSamples
          ? 0.5 - 0.5 * Math.cos(Math.PI * (remInSpan / releaseSamples))
          : 1.0;
      const att = span.isWordStart !== false && posInSpan < attackSamples ? 0.76 + 0.24 * sAtt : 1.0;
      const rel = span.isWordEnd !== false && remInSpan < releaseSamples ? 0.82 + 0.18 * sRel : 1.0;
      const minEnv = att < rel ? att : rel;
      targetWordEnv = 1.0 - clarity * (1.0 - minEnv);
    }
    this.wordEnv += (targetWordEnv - this.wordEnv) * this.wordEnvAlpha;
    sig *= this.wordEnv;

    if (isBassVoice) {
      let shelfY =
        this.shelfB0 * sig +
        this.shelfB1 * this.shelfX1 +
        this.shelfB2 * this.shelfX2 -
        this.shelfA1 * this.shelfY1 -
        this.shelfA2 * this.shelfY2;
      if (shelfY > -1e-20 && shelfY < 1e-20) shelfY = 0;
      this.shelfX2 = this.shelfX1;
      this.shelfX1 = sig;
      this.shelfY2 = this.shelfY1;
      this.shelfY1 = shelfY;

      let dcY = shelfY - this.dcX1 + 0.996 * this.dcY1;
      if (dcY > -1e-20 && dcY < 1e-20) dcY = 0;
      this.dcX1 = shelfY;
      this.dcY1 = dcY;
      sig = dcY;
    }

    const isVoicedVowel =
      Boolean(span) && !span!.isOnset && !span!.isCoda && span!.phoneme !== 'SIL' && state.voicing > 0.35;
    if (isVoicedVowel) {
      this.voiceRmsSq += (sig * sig - this.voiceRmsSq) * this.rmsAlpha;
      const rms = Math.sqrt(Math.max(this.voiceRmsSq, 1e-8));
      const targetLevelGain = rms > 0.035 ? clamp(Math.pow(0.16 / rms, 0.58), 0.50, 1.55) : 1.0;
      const smoothAlpha =
        targetLevelGain < this.levelGain ? this.levelAttackAlpha : this.levelReleaseAlpha;
      this.levelGain += (targetLevelGain - this.levelGain) * smoothAlpha;
    } else {
      this.levelGain += (1.0 - this.levelGain) * this.levelReleaseAlpha;
    }
    this.smoothSpanGain += (spanGainScale - this.smoothSpanGain) * this.wordEnvAlpha;
    sig *= this.levelGain * this.smoothSpanGain;

    if (this.isLeadVoice && clarity > 0) {
      let presY =
        this.presB0 * sig +
        this.presB1 * this.presX1 +
        this.presB2 * this.presX2 -
        this.presA1 * this.presY1 -
        this.presA2 * this.presY2;
      if (presY > -1e-20 && presY < 1e-20) presY = 0;
      this.presX2 = this.presX1;
      this.presX1 = sig;
      this.presY2 = this.presY1;
      this.presY1 = presY;
      sig = (sig + (presY - sig) * clarity) * (1.0 + 0.16 * clarity);
    }

    return sig * this.config.gain;
  }

  public fillTelemetry(out: VoiceTelemetry): void {
    const inst = this.config.instrument ?? 'vocal';
    out.voiceId = this.config.id;
    out.name = this.config.name;
    out.role = this.config.role;
    out.color = this.config.color;
    out.muted = this.config.muted;
    out.solo = this.config.solo;
    out.instrument = inst;

    if (inst !== 'vocal') {
      out.diameters.fill(1.0);
      out.noseDiameters.fill(0.2);
      out.pressures.set(this.instrumentSynth.lastWave);
      out.nosePressures.set(this.instrumentSynth.lastSpectrum);
      out.velum = 0;
      out.jawOpening = 0;
      out.lipAperture = 0.08;
      out.lipProtrusion = 0.06;
      out.tongueIndex = 22;
      out.tongueDiameter = 1.5;
      out.constrictionIndex = 24;
      out.constrictionDiameter = 3.0;
      out.pitchHz = this.articulators.current.pitchHz;
      out.voicing = this.instrumentSynth.gateEnv;
      out.tenseness = this.config.baseTenseness;
      out.glottalEnergy = this.instrumentSynth.lastEnergy;
      out.turbulenceEnergy = 0;
      out.turbulenceIndex = 34;
      out.tractLengthScale = this.effectiveTractScale;
      out.midiNote = this.activeMidiNote;
      out.activePhoneme = this.activePhoneme;
      out.activeSyllable = this.activeSyllable;
      out.activeWord = this.activeWord;
      return;
    }

    out.diameters.set(this.tract.diameter);
    out.noseDiameters.set(this.tract.noseDiameter);
    out.pressures.set(this.tract.pressure);
    out.nosePressures.set(this.tract.nosePressure);

    const st = this.articulators.current;
    out.velum = st.velum;
    out.jawOpening = st.jawOpening;
    out.lipAperture = st.lipAperture;
    out.lipProtrusion = st.lipProtrusion;
    out.tongueIndex = st.tongueIndex;
    out.tongueDiameter = st.tongueDiameter;
    out.constrictionIndex = st.constrictionIndex;
    out.constrictionDiameter = st.constrictionDiameter;
    out.pitchHz = st.pitchHz;
    out.voicing = st.voicing;
    out.tenseness = st.tenseness;
    out.glottalEnergy = this.glottis.lastEnergy;
    out.turbulenceEnergy = Math.max(this.tract.lastTurbulenceEnergy, this.consonantEngine.lastEnergy);
    out.turbulenceIndex = this.tract.lastTurbulenceIndex;
    out.tractLengthScale = this.effectiveTractScale;
    out.midiNote = this.activeMidiNote;
    out.activePhoneme = this.activePhoneme;
    out.activeSyllable = this.activeSyllable;
    out.activeWord = this.activeWord;
  }
}
