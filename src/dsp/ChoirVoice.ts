import { ArticulatorController } from './ArticulatorController';
import { Glottis } from './Glottis';
import { VocalTract } from './VocalTract';
import {
  ArticulatorTarget,
  PhonemeSpan,
  VoiceConfig,
  VoiceTelemetry,
  clamp,
  createDefaultTarget,
} from './types';

export class ChoirVoice {
  public readonly glottis: Glottis;
  public readonly tract: VocalTract;
  public readonly articulators: ArticulatorController;
  public readonly config: VoiceConfig;

  public effectiveTractScale: number;
  public activePhoneme = 'SIL';
  public activeSyllable = '';
  public activeWord = '';
  public activeMidiNote = 0;

  // Scratch target buffer to avoid per-sample allocation during diphthong interpolation
  private readonly interpTarget: ArticulatorTarget = createDefaultTarget();
  private readonly manualTarget: ArticulatorTarget = createDefaultTarget();
  public manualActive = false;

  private readonly seed: number;

  constructor(sampleRate: number, voiceIndex: number, config: VoiceConfig) {
    this.seed = 1009 + voiceIndex * 7919;
    const vibratoOffset = ((voiceIndex % 5) - 2) * 0.19;
    this.glottis = new Glottis(sampleRate, this.seed, vibratoOffset);
    this.tract = new VocalTract(sampleRate, this.seed + 31);
    this.articulators = new ArticulatorController(146.83);
    this.config = { ...config };
    this.effectiveTractScale = config.tractLengthScale;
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
  }

  public reset(): void {
    this.glottis.reset(this.seed);
    this.tract.reset(this.seed + 31);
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
      this.manualTarget.pitchHz = clamp(pitchHz, 55, 880);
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
    const state = this.articulators.step(target, dt);
    const glottal = this.glottis.step(state.pitchHz, state.tenseness, state.voicing, dt);
    const out = this.tract.step(glottal, state, this.effectiveTractScale, dt);
    return out * this.config.gain;
  }

  public stepFromSpan(span: PhonemeSpan | null, samplePos: number, dt: number): number {
    if (this.manualActive) {
      return this.stepFromTarget(this.manualTarget, dt);
    }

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
      return this.stepFromTarget(this.interpTarget, dt);
    }

    this.activePhoneme = span.phoneme;
    this.activeSyllable = span.syllable;
    this.activeWord = span.word;
    this.activeMidiNote = span.midiNote;

    const base = span.target;
    if (span.endTarget && span.endSample > span.startSample) {
      // Diphthongs transition across the final 38% of the vowel span
      const frac = clamp(
        (samplePos - span.startSample) / (span.endSample - span.startSample),
        0,
        1,
      );
      const blend = frac > 0.58 ? (frac - 0.58) / 0.42 : 0;
      const end = span.endTarget;
      const t = this.interpTarget;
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
      t.tenseness =
        (base.tenseness + (end.tenseness - base.tenseness) * blend) * 0.7 +
        this.config.baseTenseness * 0.3;
      t.frication = base.frication + (end.frication - base.frication) * blend;
      t.plosiveBurst = base.plosiveBurst + (end.plosiveBurst - base.plosiveBurst) * blend;
      t.pitchHz = base.pitchHz;
      return this.stepFromTarget(t, dt);
    }

    // Blend voice's baseTenseness into phoneme tenseness gently
    const t = this.interpTarget;
    t.tongueIndex = base.tongueIndex;
    t.tongueDiameter = base.tongueDiameter;
    t.jawOpening = base.jawOpening;
    t.lipAperture = base.lipAperture;
    t.lipProtrusion = base.lipProtrusion;
    t.velum = base.velum;
    t.constrictionIndex = base.constrictionIndex;
    t.constrictionDiameter = base.constrictionDiameter;
    t.voicing = base.voicing;
    t.tenseness = clamp(base.tenseness * 0.75 + this.config.baseTenseness * 0.25, 0.05, 0.96);
    t.frication = base.frication;
    t.plosiveBurst = base.plosiveBurst;
    t.pitchHz = base.pitchHz;
    return this.stepFromTarget(t, dt);
  }

  public fillTelemetry(out: VoiceTelemetry): void {
    out.voiceId = this.config.id;
    out.name = this.config.name;
    out.role = this.config.role;
    out.color = this.config.color;
    out.muted = this.config.muted;
    out.solo = this.config.solo;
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
    out.turbulenceEnergy = this.tract.lastTurbulenceEnergy;
    out.turbulenceIndex = this.tract.lastTurbulenceIndex;
    out.tractLengthScale = this.effectiveTractScale;
    out.midiNote = this.activeMidiNote;
    out.activePhoneme = this.activePhoneme;
    out.activeSyllable = this.activeSyllable;
    out.activeWord = this.activeWord;
  }
}
