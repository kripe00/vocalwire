import { ChoirVoice } from './ChoirVoice';
import { HallReverb } from './HallReverb';
import { LiveKeyboardSynth } from './LiveKeyboardSynth';
import {
  CompiledChoirScore,
  CompiledNoteEvent,
  DEFAULT_SAMPLE_RATE,
  EngineGlobalParams,
  InstrumentType,
  KeyboardConfigUpdate,
  MAX_VOICES,
  ManualPokePayload,
  PhonemeSpan,
  VoiceConfig,
  VoiceTelemetry,
  clamp,
  createVoiceTelemetry,
} from './types';

export interface VoiceControlUpdate {
  voiceIndex: number;
  muted?: boolean;
  solo?: boolean;
  tractLengthScale?: number;
  pan?: number;
  baseTenseness?: number;
  gain?: number;
  pitchShiftSemitones?: number;
  instrument?: InstrumentType;
}

const DEFAULT_VOICE_CONFIG: VoiceConfig = {
  id: 'voice-0',
  name: 'Voice',
  role: 'TENOR',
  tractLengthScale: 1.0,
  pan: 0,
  color: '#00f0ff',
  baseTenseness: 0.62,
  gain: 1.0,
  muted: false,
  solo: false,
  pitchShiftSemitones: 0,
};

export class ChoirEngine {
  public readonly sampleRate: number;
  public readonly voices: ChoirVoice[] = [];
  public readonly reverb: HallReverb;
  public readonly keyboard: LiveKeyboardSynth;

  private score: CompiledChoirScore | null = null;
  private activeVoiceCount = 0;
  private playbackMuteMask: boolean[] | null = null;
  private waitHold = false;
  private waitHoldFade = 1.0;
  private readonly waitHoldAlpha: number;
  private readonly spanCursors = new Int32Array(MAX_VOICES);
  private readonly noteCursors = new Int32Array(MAX_VOICES);
  private readonly gainL = new Float32Array(MAX_VOICES);
  private readonly gainR = new Float32Array(MAX_VOICES);
  private dryConsL = new Float32Array(2048);
  private dryConsR = new Float32Array(2048);
  private metroBuf = new Float32Array(2048);

  public isPlaying = false;
  public samplePosition = 0;

  public params: EngineGlobalParams = {
    formantSpread: 1.0,
    genderShift: 0.0,
    reverbMix: 0.36,
    reverbDecay: 0.855,
    reverbDamping: 0.36,
    masterGain: 0.85,
    dictionClarity: 0.75,
    globalPitchSemitones: 0,
    vibratoDepth: 1.0,
    jitterDepth: 1.0,
    breathiness: 1.0,
    pitchGlideSpeed: 78,
    metronomeClick: false,
  };

  // Singer's formant subtle presence peaking biquad (~2800 Hz, +2.5 dB, Q=1.4)
  private sfB0 = 1;
  private sfB1 = 0;
  private sfB2 = 0;
  private sfA1 = 0;
  private sfA2 = 0;
  private sfX1L = 0;
  private sfX2L = 0;
  private sfY1L = 0;
  private sfY2L = 0;
  private sfX1R = 0;
  private sfX2R = 0;
  private sfY1R = 0;
  private sfY2R = 0;

  private leadConsonantDuck = 1.0;
  private readonly duckAttAlpha: number;
  private readonly duckRelAlpha: number;

  private lastMetronomeBeatIdx = -1;
  private metroEnv = 0;
  private metroPhase = 0;
  private metroFreq = 1040;
  private metroDecay = 0.99;

  // Scratch telemetry array for zero-allocation polling
  public readonly telemetrySnapshots: VoiceTelemetry[] = [];

  constructor(sampleRate = DEFAULT_SAMPLE_RATE) {
    this.sampleRate = sampleRate;
    this.duckAttAlpha = 1 - Math.exp(-1 / (0.006 * sampleRate));
    this.duckRelAlpha = 1 - Math.exp(-1 / (0.024 * sampleRate));
    this.waitHoldAlpha = 1 - Math.exp(-1 / (0.012 * sampleRate));
    this.reverb = new HallReverb(sampleRate);
    this.keyboard = new LiveKeyboardSynth(sampleRate);
    for (let i = 0; i < MAX_VOICES; i++) {
      this.voices.push(new ChoirVoice(sampleRate, i, { ...DEFAULT_VOICE_CONFIG, id: `voice-${i}` }));
      this.telemetrySnapshots.push(createVoiceTelemetry({ id: `voice-${i}` }));
    }
    this.initSingersFormantFilter();
  }

  private initSingersFormantFilter(): void {
    const fc = 2650;
    const Q = 1.1;
    const gainDb = 3.2;
    const A = Math.pow(10, gainDb / 40);
    const w0 = (2 * Math.PI * fc) / this.sampleRate;
    const alpha = Math.sin(w0) / (2 * Q);
    const cosW0 = Math.cos(w0);
    const a0 = 1 + alpha / A;
    this.sfB0 = (1 + alpha * A) / a0;
    this.sfB1 = (-2 * cosW0) / a0;
    this.sfB2 = (1 - alpha * A) / a0;
    this.sfA1 = (-2 * cosW0) / a0;
    this.sfA2 = (1 - alpha / A) / a0;
  }

  public loadScore(score: CompiledChoirScore, preservePlaybackState = false): void {
    this.score = score;
    this.activeVoiceCount = Math.min(MAX_VOICES, score.tracks.length);
    if (!preservePlaybackState) {
      this.params.reverbMix = score.reverbMix;
      this.reverb.wetMix = score.reverbMix;
    }

    for (let i = 0; i < this.activeVoiceCount; i++) {
      const cfg = score.tracks[i].config;
      this.voices[i].configure(cfg);
      this.voices[i].isLeadVoice = i === this.activeVoiceCount - 1 || cfg.role === 'LEAD';
      this.voices[i].dictionClarity = this.params.dictionClarity;
      this.voices[i].setGlobalPitchShift(this.params.globalPitchSemitones ?? 0);
      this.applyVoiceStyleParams(i);
      this.updateVoiceEffectiveScale(i);
      if (!preservePlaybackState) {
        this.voices[i].reset();
        const firstSpan = score.tracks[i].spans[0];
        if (firstSpan) {
          this.voices[i].articulators.snapTo({ ...firstSpan.target, voicing: 0 });
        }
      }
    }

    if (!preservePlaybackState) {
      this.waitHold = false;
      this.waitHoldFade = 1.0;
      this.samplePosition = 0;
      this.spanCursors.fill(0);
      this.noteCursors.fill(0);
      this.reverb.reset();
      this.resetMasterFilters();
    } else {
      this.seek(this.samplePosition);
    }
  }

  private resetMasterFilters(): void {
    this.leadConsonantDuck = 1.0;
    this.lastMetronomeBeatIdx = -1;
    this.metroEnv = 0;
    this.metroPhase = 0;
    this.sfX1L = 0;
    this.sfX2L = 0;
    this.sfY1L = 0;
    this.sfY2L = 0;
    this.sfX1R = 0;
    this.sfX2R = 0;
    this.sfY1R = 0;
    this.sfY2R = 0;
  }

  public getVoiceCount(): number {
    return this.activeVoiceCount;
  }

  public getDurationSamples(): number {
    return this.score ? this.score.durationSamples : 0;
  }

  public play(): void {
    if (this.score && this.samplePosition >= this.score.durationSamples) {
      this.seek(0);
    }
    for (let i = 0; i < this.activeVoiceCount; i++) {
      this.voices[i].setManualTarget(false, 22, 1.5, 1.1, 146.83, 0, 0.6);
    }
    this.waitHold = false;
    this.isPlaying = true;
  }

  public pause(): void {
    this.waitHold = false;
    this.isPlaying = false;
  }

  public stop(): void {
    this.waitHold = false;
    this.waitHoldFade = 1.0;
    this.isPlaying = false;
    this.seek(0);
    this.reverb.reset();
    this.resetMasterFilters();
    for (let i = 0; i < this.activeVoiceCount; i++) {
      this.voices[i].reset();
    }
  }

  public isWaitHeld(): boolean {
    return this.waitHold;
  }

  public setWaitHold(hold: boolean, snapSample?: number): void {
    this.waitHold = Boolean(hold);
    if (snapSample !== undefined && Number.isFinite(snapSample) && this.score) {
      const target = clamp(Math.floor(snapSample), 0, this.score.durationSamples);
      const delta = target - this.samplePosition;
      if (delta < 0 || Math.abs(delta) > 1024) {
        const keepHold = this.waitHold;
        this.seek(target);
        this.waitHold = keepHold;
      } else {
        this.samplePosition = target;
      }
    }
  }

  public seek(samplePos: number): void {
    const maxPos = this.score ? this.score.durationSamples : 0;
    this.waitHold = false;
    this.samplePosition = clamp(Math.floor(samplePos), 0, maxPos);
    this.lastMetronomeBeatIdx = -1;
    this.metroEnv = 0;
    this.metroPhase = 0;
    if (!this.score) return;

    for (let v = 0; v < this.activeVoiceCount; v++) {
      const spans = this.score.tracks[v].spans;
      let cursor = 0;
      // Binary search for first span whose endSample > samplePosition
      let lo = 0;
      let hi = spans.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (spans[mid].endSample <= this.samplePosition) {
          lo = mid + 1;
        } else {
          cursor = mid;
          hi = mid - 1;
        }
      }
      this.spanCursors[v] = spans.length > 0 ? Math.min(lo, spans.length - 1) : 0;
      const active = this.findSpanAt(spans, this.spanCursors[v], this.samplePosition);
      if (active) {
        this.voices[v].articulators.snapTo(active.target);
      }

      const notes = this.score.tracks[v].noteEvents ?? [];
      let nLo = 0;
      let nHi = notes.length - 1;
      while (nLo <= nHi) {
        const mid = (nLo + nHi) >> 1;
        if (notes[mid].endSample <= this.samplePosition) {
          nLo = mid + 1;
        } else {
          nHi = mid - 1;
        }
      }
      this.noteCursors[v] = notes.length > 0 ? Math.min(nLo, notes.length - 1) : 0;
      this.voices[v].instrumentSynth.reset();
      void cursor;
    }
  }

  private applyVoiceStyleParams(index: number): void {
    const voice = this.voices[index];
    voice.glottis.vibratoDepth = this.params.vibratoDepth ?? 1.0;
    voice.glottis.jitterDepth = this.params.jitterDepth ?? 1.0;
    voice.glottis.breathinessScale = this.params.breathiness ?? 1.0;
    voice.vibratoDepth = this.params.vibratoDepth ?? 1.0;
    voice.breathinessScale = this.params.breathiness ?? 1.0;
    voice.articulators.pitchOmega = this.params.pitchGlideSpeed ?? 78;
  }

  public setParams(partial: Partial<EngineGlobalParams>): void {
    if (partial.formantSpread !== undefined) {
      this.params.formantSpread = clamp(partial.formantSpread, 0.25, 2.0);
    }
    if (partial.genderShift !== undefined) {
      this.params.genderShift = clamp(partial.genderShift, -0.18, 0.18);
    }
    if (partial.reverbMix !== undefined) {
      this.params.reverbMix = clamp(partial.reverbMix, 0, 0.8);
      this.reverb.wetMix = this.params.reverbMix;
    }
    if (partial.reverbDecay !== undefined) {
      this.params.reverbDecay = clamp(partial.reverbDecay, 0.4, 0.94);
      this.reverb.decay = this.params.reverbDecay;
    }
    if (partial.reverbDamping !== undefined) {
      this.params.reverbDamping = clamp(partial.reverbDamping, 0.05, 0.85);
      this.reverb.damping = this.params.reverbDamping;
    }
    if (partial.masterGain !== undefined) {
      this.params.masterGain = clamp(partial.masterGain, 0, 1.5);
    }
    if (partial.dictionClarity !== undefined) {
      this.params.dictionClarity = clamp(partial.dictionClarity, 0, 1);
    }
    if (partial.globalPitchSemitones !== undefined) {
      this.params.globalPitchSemitones = clamp(Math.round(partial.globalPitchSemitones), -12, 12);
    }
    if (partial.vibratoDepth !== undefined) {
      this.params.vibratoDepth = clamp(partial.vibratoDepth, 0, 3.0);
    }
    if (partial.jitterDepth !== undefined) {
      this.params.jitterDepth = clamp(partial.jitterDepth, 0, 2.5);
    }
    if (partial.breathiness !== undefined) {
      this.params.breathiness = clamp(partial.breathiness, 0, 4.0);
    }
    if (partial.pitchGlideSpeed !== undefined) {
      this.params.pitchGlideSpeed = clamp(partial.pitchGlideSpeed, 12, 420);
    }
    if (partial.metronomeClick !== undefined) {
      this.params.metronomeClick = Boolean(partial.metronomeClick);
      if (!this.params.metronomeClick) {
        this.metroEnv = 0;
      }
    }
    for (let i = 0; i < this.activeVoiceCount; i++) {
      this.voices[i].dictionClarity = this.params.dictionClarity;
      this.voices[i].setGlobalPitchShift(this.params.globalPitchSemitones ?? 0);
      this.applyVoiceStyleParams(i);
      this.updateVoiceEffectiveScale(i);
    }
  }

  public setVoiceControl(update: VoiceControlUpdate): void {
    const v = update.voiceIndex;
    if (v < 0 || v >= this.activeVoiceCount) return;
    const voice = this.voices[v];
    if (update.muted !== undefined) voice.config.muted = update.muted;
    if (update.solo !== undefined) voice.config.solo = update.solo;
    if (update.tractLengthScale !== undefined) {
      voice.config.tractLengthScale = clamp(update.tractLengthScale, 0.74, 1.48);
    }
    if (update.pan !== undefined) voice.config.pan = clamp(update.pan, -1, 1);
    if (update.baseTenseness !== undefined) {
      voice.config.baseTenseness = clamp(update.baseTenseness, 0.1, 0.96);
    }
    if (update.gain !== undefined) voice.config.gain = clamp(update.gain, 0, 1.5);
    if (update.pitchShiftSemitones !== undefined) {
      voice.setPitchShift(update.pitchShiftSemitones);
    }
    if (update.instrument !== undefined) {
      voice.setInstrument(update.instrument);
    }
    this.updateVoiceEffectiveScale(v);
  }

  public setPlaybackMuteMask(mask: boolean[] | null): void {
    this.playbackMuteMask = mask ? mask.slice() : null;
  }

  public keyboardNoteOn(midiNote: number, velocity = 0.85, instrument?: InstrumentType): void {
    this.keyboard.noteOn(midiNote, velocity, instrument);
  }

  public keyboardNoteOff(midiNote: number): void {
    this.keyboard.noteOff(midiNote);
  }

  public keyboardAllNotesOff(): void {
    this.keyboard.allNotesOff();
  }

  public setKeyboardConfig(config: KeyboardConfigUpdate): void {
    this.keyboard.setConfig(config);
  }

  public applyManualPoke(payload: ManualPokePayload): void {
    const v = payload.voiceIndex;
    if (v < 0 || v >= this.activeVoiceCount) return;
    this.voices[v].setManualTarget(
      payload.active,
      payload.tongueIndex,
      payload.tongueDiameter,
      payload.lipAperture,
      payload.pitchHz,
      payload.voicing,
      payload.tenseness,
      payload.velum ?? 0.02,
    );
  }

  private updateVoiceEffectiveScale(index: number): void {
    const base = this.voices[index].config.tractLengthScale;
    const isBass = this.voices[index].config.role === 'BASS' || this.voices[index].config.role === 'SUB';
    const unify = 1.0 - this.params.dictionClarity * (isBass ? 0.08 : 0.20);
    const spreadScale = 1.0 + (base - 1.0) * this.params.formantSpread * unify + this.params.genderShift;
    this.voices[index].effectiveTractScale = clamp(spreadScale, 0.72, 1.50);
  }

  private findSpanAt(spans: PhonemeSpan[], cursor: number, samplePos: number): PhonemeSpan | null {
    if (spans.length === 0) return null;
    let idx = cursor;
    while (idx < spans.length && spans[idx].endSample <= samplePos) {
      idx++;
    }
    if (idx >= spans.length) return null;
    const s = spans[idx];
    if (samplePos >= s.startSample && samplePos < s.endSample) {
      return s;
    }
    return null;
  }

  public processBlock(outL: Float32Array, outR: Float32Array, numSamples: number): void {
    outL.fill(0, 0, numSamples);
    outR.fill(0, 0, numSamples);

    const score = this.score;
    const dt = 1.0 / this.sampleRate;
    const voiceCount = this.activeVoiceCount;
    const keyboardActive = this.keyboard.hasActiveAudio();
    if (voiceCount === 0 && !keyboardActive) return;

    if (numSamples > this.dryConsL.length) {
      this.dryConsL = new Float32Array(numSamples);
      this.dryConsR = new Float32Array(numSamples);
    }
    if (numSamples > this.metroBuf.length) {
      this.metroBuf = new Float32Array(numSamples);
    }
    const dryL = this.dryConsL;
    const dryR = this.dryConsR;
    const metroBuf = this.metroBuf;
    dryL.fill(0, 0, numSamples);
    dryR.fill(0, 0, numSamples);
    metroBuf.fill(0, 0, numSamples);
    const metroActive = Boolean(
      this.isPlaying && !this.waitHold && this.params.metronomeClick && score && score.bpm > 0,
    );
    const metroSamplesPerBeat =
      score && score.bpm > 0 ? (60.0 / clamp(score.bpm, 40, 220)) * this.sampleRate : this.sampleRate;
    const metroBeatsPerBar = Math.max(1, Math.round(score?.beatsPerMeasure ?? 4));
    const metroTwoPiOverSr = (2 * Math.PI) / this.sampleRate;

    // Determine whether any voice is soloed
    let anySolo = false;
    for (let v = 0; v < voiceCount; v++) {
      if (this.voices[v].config.solo) {
        anySolo = true;
        break;
      }
    }

    // Constant-power stereo pan & choir energy scaling (precomputed outside sample loop)
    const voiceNorm = 0.82 / Math.sqrt(Math.max(voiceCount, 1));
    const gainL = this.gainL;
    const gainR = this.gainR;
    const mask = this.playbackMuteMask;
    for (let v = 0; v < voiceCount; v++) {
      const voice = this.voices[v];
      const audible =
        !voice.config.muted &&
        (!anySolo || voice.config.solo) &&
        !(mask && mask[v]);
      if (audible) {
        const widePan = clamp(voice.config.pan * 1.15, -0.92, 0.92);
        const panAngle = ((widePan + 1) * Math.PI) * 0.25;
        gainL[v] = Math.cos(panAngle) * voiceNorm;
        gainR[v] = Math.sin(panAngle) * voiceNorm;
      } else {
        gainL[v] = 0;
        gainR[v] = 0;
      }
    }

    let leadIdx = Math.max(0, voiceCount - 1);
    for (let v = 0; v < voiceCount; v++) {
      if (this.voices[v].isLeadVoice) {
        leadIdx = v;
      }
    }
    const leadAudible = voiceCount > 0 && (gainL[leadIdx] !== 0 || gainR[leadIdx] !== 0);
    const leadIsVocal =
      voiceCount > 0 && (this.voices[leadIdx].config.instrument ?? 'vocal') === 'vocal';

    let vocalVoiceCount = 0;
    for (let v = 0; v < voiceCount; v++) {
      if ((this.voices[v].config.instrument ?? 'vocal') === 'vocal') {
        vocalVoiceCount++;
      }
    }
    let vocalRatio = voiceCount > 0 ? vocalVoiceCount / voiceCount : 0;
    if ((!this.isPlaying || this.waitHold) && keyboardActive) {
      vocalRatio = this.keyboard.hasActiveVocal() ? 0.65 : 0.0;
    }

    for (let n = 0; n < numSamples; n++) {
      const fadeTarget = this.waitHold ? 0.0 : 1.0;
      this.waitHoldFade += (fadeTarget - this.waitHoldFade) * this.waitHoldAlpha;
      const holdGain = this.waitHoldFade;

      const pos = this.samplePosition;
      const targetDuck =
        voiceCount > 1 && leadAudible && leadIsVocal
          ? 1.0 - this.voices[leadIdx].consonantDuckTarget
          : 1.0;
      const duckAlpha = targetDuck < this.leadConsonantDuck ? this.duckAttAlpha : this.duckRelAlpha;
      this.leadConsonantDuck += (targetDuck - this.leadConsonantDuck) * duckAlpha;
      const backingDuck = this.leadConsonantDuck;

      let mixL = 0;
      let mixR = 0;
      let mixDryL = 0;
      let mixDryR = 0;

      for (let v = 0; v < voiceCount; v++) {
        const voice = this.voices[v];
        const inst = voice.config.instrument ?? 'vocal';
        let rawSig = 0;

        if (inst === 'vocal') {
          let activeSpan: PhonemeSpan | null = null;
          if (this.isPlaying && score) {
            const spans = score.tracks[v].spans;
            let cur = this.spanCursors[v];
            while (cur < spans.length && spans[cur].endSample <= pos) {
              cur++;
            }
            this.spanCursors[v] = cur;
            if (cur < spans.length && pos >= spans[cur].startSample) {
              activeSpan = spans[cur];
            }
          }
          rawSig = voice.stepFromSpan(activeSpan, pos, dt);
        } else {
          let activeNote: CompiledNoteEvent | null = null;
          if (this.isPlaying && score) {
            const notes = score.tracks[v].noteEvents;
            if (notes && notes.length > 0) {
              let nCur = this.noteCursors[v];
              while (nCur < notes.length && notes[nCur].endSample <= pos) {
                nCur++;
              }
              this.noteCursors[v] = nCur;
              if (nCur < notes.length && pos >= notes[nCur].startSample) {
                activeNote = notes[nCur];
              }
            } else {
              const spans = score.tracks[v].spans;
              let cur = this.spanCursors[v];
              while (cur < spans.length && spans[cur].endSample <= pos) {
                cur++;
              }
              this.spanCursors[v] = cur;
              if (cur < spans.length && pos >= spans[cur].startSample && spans[cur].midiNote > 0) {
                const sp = spans[cur];
                activeNote = {
                  startSample: sp.startSample,
                  endSample: sp.endSample,
                  midiNote: sp.midiNote,
                  velocity: 0.85,
                };
              }
            }
          }
          rawSig = voice.stepInstrumentFromNote(activeNote, pos, dt);
        }

        const sig = v !== leadIdx ? rawSig * backingDuck : rawSig;
        const gL = gainL[v];
        const gR = gainR[v];
        if (gL !== 0 || gR !== 0) {
          mixL += sig * gL;
          mixR += sig * gR;
          const dSig = voice.lastDryConsonant;
          if (dSig !== 0) {
            mixDryL += dSig * gL;
            mixDryR += dSig * gR;
          }
        }
      }

      outL[n] = mixL * holdGain;
      outR[n] = mixR * holdGain;
      dryL[n] = mixDryL * holdGain;
      dryR[n] = mixDryR * holdGain;

      if (metroActive) {
        const beatIdx = Math.floor(pos / metroSamplesPerBeat);
        if (beatIdx !== this.lastMetronomeBeatIdx) {
          this.lastMetronomeBeatIdx = beatIdx;
          const isDownbeat = ((beatIdx % metroBeatsPerBar) + metroBeatsPerBar) % metroBeatsPerBar === 0;
          this.metroFreq = isDownbeat ? 1520 : 1040;
          this.metroEnv = isDownbeat ? 0.34 : 0.22;
          this.metroDecay = Math.exp(-1 / ((isDownbeat ? 0.016 : 0.011) * this.sampleRate));
          this.metroPhase = 0;
        }
        if (this.metroEnv > 1e-4) {
          metroBuf[n] =
            (Math.sin(this.metroPhase) * 0.78 + Math.sin(this.metroPhase * 2.31) * 0.22) * this.metroEnv;
          this.metroPhase += metroTwoPiOverSr * this.metroFreq;
          this.metroEnv *= this.metroDecay;
        } else {
          metroBuf[n] = 0;
        }
      } else {
        metroBuf[n] = 0;
      }

      if (this.isPlaying && !this.waitHold) {
        this.samplePosition++;
        if (score && this.samplePosition >= score.durationSamples) {
          this.isPlaying = false;
        }
      }
    }

    // Mix polyphonic live virtual keyboard before hall reverb so it shares the room space
    if (keyboardActive) {
      this.keyboard.processBlock(outL, outR, numSamples);
    }

    // Hall reverb in DSP (voiced/waveguide bus only; dry consonant bus bypasses reverb)
    this.reverb.processBlock(outL, outR, numSamples);

    // Mix dry close-miked consonant bus + master singer's formant filter + soft tanh limiter
    const master = this.params.masterGain;
    const b0 = this.sfB0;
    const b1 = this.sfB1;
    const b2 = this.sfB2;
    const a1 = this.sfA1;
    const a2 = this.sfA2;

    for (let n = 0; n < numSamples; n++) {
      const mClick = metroBuf[n];
      const xL = outL[n] + dryL[n] + mClick;
      let yL = b0 * xL + b1 * this.sfX1L + b2 * this.sfX2L - a1 * this.sfY1L - a2 * this.sfY2L;
      if (yL > -1e-20 && yL < 1e-20) yL = 0;
      this.sfX2L = this.sfX1L;
      this.sfX1L = xL;
      this.sfY2L = this.sfY1L;
      this.sfY1L = yL;
      if (vocalRatio < 1.0) {
        yL = xL + (yL - xL) * vocalRatio;
      }

      const xR = outR[n] + dryR[n] + mClick;
      let yR = b0 * xR + b1 * this.sfX1R + b2 * this.sfX2R - a1 * this.sfY1R - a2 * this.sfY2R;
      if (yR > -1e-20 && yR < 1e-20) yR = 0;
      this.sfX2R = this.sfX1R;
      this.sfX1R = xR;
      this.sfY2R = this.sfY1R;
      this.sfY1R = yR;
      if (vocalRatio < 1.0) {
        yR = xR + (yR - xR) * vocalRatio;
      }

      const driveL = yL * master * 1.06;
      const absL = driveL < 0 ? -driveL : driveL;
      const limL =
        absL <= 0.78
          ? driveL
          : (driveL < 0 ? -1 : 1) * (0.78 + 0.20 * Math.tanh((absL - 0.78) / 0.20));

      const driveR = yR * master * 1.06;
      const absR = driveR < 0 ? -driveR : driveR;
      const limR =
        absR <= 0.78
          ? driveR
          : (driveR < 0 ? -1 : 1) * (0.78 + 0.20 * Math.tanh((absR - 0.78) / 0.20));

      outL[n] = Number.isFinite(limL) ? limL : 0;
      outR[n] = Number.isFinite(limR) ? limR : 0;
    }
  }

  public captureTelemetry(): VoiceTelemetry[] {
    for (let i = 0; i < this.activeVoiceCount; i++) {
      this.voices[i].fillTelemetry(this.telemetrySnapshots[i]);
    }
    return this.telemetrySnapshots;
  }
}
