import { ChoirEngine, VoiceControlUpdate } from './ChoirEngine';
import {
  CompiledChoirScore,
  EngineGlobalParams,
  InstrumentType,
  KeyboardConfigUpdate,
  MAX_VOICES,
  ManualPokePayload,
  TELEMETRY_STRIDE,
  packTelemetry,
} from './types';

type WorkletCommand =
  | { type: 'loadScore'; score: CompiledChoirScore; preservePlaybackState?: boolean }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'stop' }
  | { type: 'seek'; samplePosition: number }
  | { type: 'setParams'; params: Partial<EngineGlobalParams> }
  | { type: 'setVoiceControl'; update: VoiceControlUpdate }
  | { type: 'manualPoke'; payload: ManualPokePayload }
  | { type: 'keyboardNoteOn'; midiNote: number; velocity?: number; instrument?: InstrumentType }
  | { type: 'keyboardNoteOff'; midiNote: number }
  | { type: 'keyboardAllNotesOff' }
  | { type: 'setKeyboardConfig'; config: KeyboardConfigUpdate }
  | { type: 'setPlaybackMuteMask'; mask: boolean[] | null }
  | { type: 'setWaitHold'; hold: boolean; snapSample?: number };

class VocalWireWorkletProcessor extends AudioWorkletProcessor {
  private readonly engine: ChoirEngine;
  private readonly outL = new Float32Array(128);
  private readonly outR = new Float32Array(128);
  private readonly packedBuffer = new Float32Array(MAX_VOICES * TELEMETRY_STRIDE);
  private samplesSinceTelemetry = 0;
  private readonly telemetryIntervalSamples: number;

  constructor() {
    super();
    this.engine = new ChoirEngine(sampleRate);
    this.telemetryIntervalSamples = Math.max(128, Math.round(sampleRate / 60));

    this.port.onmessage = (event: MessageEvent<WorkletCommand>) => {
      const cmd = event.data;
      switch (cmd.type) {
        case 'loadScore':
          this.engine.loadScore(cmd.score, cmd.preservePlaybackState);
          this.emitTelemetry();
          break;
        case 'play':
          this.engine.play();
          break;
        case 'pause':
          this.engine.pause();
          this.emitTelemetry();
          break;
        case 'stop':
          this.engine.stop();
          this.emitTelemetry();
          break;
        case 'seek':
          this.engine.seek(cmd.samplePosition);
          this.emitTelemetry();
          break;
        case 'setParams':
          this.engine.setParams(cmd.params);
          break;
        case 'setVoiceControl':
          this.engine.setVoiceControl(cmd.update);
          break;
        case 'manualPoke':
          this.engine.applyManualPoke(cmd.payload);
          break;
        case 'keyboardNoteOn':
          this.engine.keyboardNoteOn(cmd.midiNote, cmd.velocity, cmd.instrument);
          break;
        case 'keyboardNoteOff':
          this.engine.keyboardNoteOff(cmd.midiNote);
          break;
        case 'keyboardAllNotesOff':
          this.engine.keyboardAllNotesOff();
          break;
        case 'setKeyboardConfig':
          this.engine.setKeyboardConfig(cmd.config);
          break;
        case 'setPlaybackMuteMask':
          this.engine.setPlaybackMuteMask(cmd.mask);
          break;
        case 'setWaitHold':
          this.engine.setWaitHold(cmd.hold, cmd.snapSample);
          break;
      }
    };
  }

  private emitTelemetry(): void {
    const snapshots = this.engine.captureTelemetry();
    const count = this.engine.getVoiceCount();
    const labels: Array<{
      voiceId: string;
      name: string;
      role: string;
      color: string;
      muted: boolean;
      solo: boolean;
      activePhoneme: string;
      activeSyllable: string;
      activeWord: string;
      instrument: InstrumentType;
    }> = [];

    for (let i = 0; i < count; i++) {
      const t = snapshots[i];
      packTelemetry(t, this.packedBuffer, i);
      labels.push({
        voiceId: t.voiceId,
        name: t.name,
        role: t.role,
        color: t.color,
        muted: t.muted,
        solo: t.solo,
        activePhoneme: t.activePhoneme,
        activeSyllable: t.activeSyllable,
        activeWord: t.activeWord,
        instrument: t.instrument,
      });
    }

    this.port.postMessage({
      type: 'telemetry',
      voiceCount: count,
      samplePosition: this.engine.samplePosition,
      isPlaying: this.engine.isPlaying,
      packed: this.packedBuffer.slice(0, count * TELEMETRY_STRIDE),
      labels,
    });
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const output = outputs[0];
    if (!output || output.length === 0) return true;

    const chL = output[0];
    const chR = output[1] ?? output[0];
    const frames = chL.length;

    const workL = frames === this.outL.length ? this.outL : new Float32Array(frames);
    const workR = frames === this.outR.length ? this.outR : new Float32Array(frames);

    this.engine.processBlock(workL, workR, frames);
    chL.set(workL);
    if (output[1]) {
      chR.set(workR);
    }

    this.samplesSinceTelemetry += frames;
    if (this.samplesSinceTelemetry >= this.telemetryIntervalSamples) {
      this.samplesSinceTelemetry -= this.telemetryIntervalSamples;
      this.emitTelemetry();
    }

    return true;
  }
}

registerProcessor('vocalwire-processor', VocalWireWorkletProcessor);
