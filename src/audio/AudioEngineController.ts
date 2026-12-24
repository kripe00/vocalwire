import workletCode from 'virtual:vocalwire-worklet-code';
import { ChoirEngine, VoiceControlUpdate } from '../dsp/ChoirEngine';
import {
  CompiledChoirScore,
  DEFAULT_SAMPLE_RATE,
  EngineGlobalParams,
  InstrumentType,
  KeyboardConfigUpdate,
  MAX_VOICES,
  ManualPokePayload,
  VoiceTelemetry,
  createVoiceTelemetry,
  unpackTelemetry,
} from '../dsp/types';

function isMobileContext(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  );
}

interface WorkletTelemetryMessage {
  type: 'telemetry';
  voiceCount: number;
  samplePosition: number;
  isPlaying: boolean;
  packed: Float32Array;
  labels: Array<{
    voiceId: string;
    name: string;
    role: string;
    color: string;
    muted: boolean;
    solo: boolean;
    activePhoneme: string;
    activeSyllable: string;
    activeWord: string;
    instrument?: InstrumentType;
  }>;
}

export class AudioEngineController {
  private audioCtx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private fallbackEngine: ChoirEngine | null = null;
  private initPromise: Promise<void> | null = null;
  private usingFallback = false;

  // Idle / preview local engine used before AudioContext starts
  private readonly idleEngine = new ChoirEngine(DEFAULT_SAMPLE_RATE);

  private currentScore: CompiledChoirScore | null = null;
  private globalParams: EngineGlobalParams = {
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

  private readonly telemetryList: VoiceTelemetry[] = Array.from(
    { length: MAX_VOICES },
    (_, i) => createVoiceTelemetry({ id: `voice-${i}` }),
  );
  private voiceCount = 0;
  private samplePosition = 0;
  private isPlaying = false;
  private sampleRate = DEFAULT_SAMPLE_RATE;
  private keyboardConfig: KeyboardConfigUpdate = {
    instrument: 'piano',
    vocalVowel: 'ooh',
    gain: 0.88,
    sustain: false,
  };
  private playbackMuteMask: boolean[] | null = null;
  private readonly livePressedMidis = new Set<number>();

  public onPlaybackEnded?: () => void;
  public onAudioBackendReady?: (mode: 'worklet' | 'script') => void;

  public getSampleRate(): number {
    return this.sampleRate;
  }

  public getBackendMode(): 'idle' | 'worklet' | 'script' {
    if (!this.audioCtx) return 'idle';
    return this.usingFallback ? 'script' : 'worklet';
  }

  public async ensureStarted(): Promise<void> {
    if (this.audioCtx) {
      const state = this.audioCtx.state as string;
      if (state === 'suspended' || state === 'interrupted') {
        await this.audioCtx.resume();
      }
      return;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    let ctx: AudioContext;
    try {
      ctx = new AudioCtx({ sampleRate: DEFAULT_SAMPLE_RATE, latencyHint: 'interactive' });
    } catch {
      ctx = new AudioCtx();
    }

    // Resume and unlock hardware output synchronously inside the user gesture token for iOS Safari
    const resumePromise = ctx.resume().catch(() => {});
    try {
      const silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const silentSrc = ctx.createBufferSource();
      silentSrc.buffer = silentBuf;
      silentSrc.connect(ctx.destination);
      silentSrc.start(0);
    } catch {
      // Ignore unlock failures on restricted contexts
    }

    this.audioCtx = ctx;
    this.sampleRate = ctx.sampleRate;

    this.initPromise = (async () => {
      try {
        let workletLoaded = false;
        if (ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
          const blob = new Blob([workletCode], { type: 'application/javascript' });
          const blobUrl = URL.createObjectURL(blob);
          try {
            await ctx.audioWorklet.addModule(blobUrl);
            const node = new AudioWorkletNode(ctx, 'vocalwire-processor', {
              numberOfInputs: 0,
              numberOfOutputs: 1,
              outputChannelCount: [2],
            });
            node.port.onmessage = (event: MessageEvent<WorkletTelemetryMessage>) => {
              if (event.data?.type === 'telemetry') {
                this.handleWorkletTelemetry(event.data);
              }
            };
            node.connect(ctx.destination);
            this.workletNode = node;
            this.usingFallback = false;
            workletLoaded = true;
            this.onAudioBackendReady?.('worklet');
          } catch {
            workletLoaded = false;
          } finally {
            URL.revokeObjectURL(blobUrl);
          }
        }

        if (!workletLoaded) {
          this.initFallbackScriptProcessor(ctx);
        }

        await resumePromise;
        const postState = ctx.state as string;
        if (postState === 'suspended' || postState === 'interrupted') {
          await ctx.resume();
        }

        // Sync current score & parameters into newly started audio processor
        if (this.currentScore) {
          this.postToBackend({
            type: 'loadScore',
            score: this.currentScore,
            preservePlaybackState: true,
          });
          this.postToBackend({ type: 'seek', samplePosition: this.samplePosition });
        }
        this.postToBackend({ type: 'setParams', params: this.globalParams });
        this.postToBackend({ type: 'setKeyboardConfig', config: this.keyboardConfig });
        this.postToBackend({ type: 'setPlaybackMuteMask', mask: this.playbackMuteMask });
        if (this.isPlaying) {
          this.postToBackend({ type: 'play' });
        }
      } catch (err) {
        this.initPromise = null;
        if (this.audioCtx === ctx) {
          this.audioCtx = null;
          void ctx.close().catch(() => {});
        }
        throw err;
      }
    })();

    return this.initPromise;
  }

  private initFallbackScriptProcessor(ctx: AudioContext): void {
    const engine = new ChoirEngine(ctx.sampleRate);
    this.fallbackEngine = engine;
    this.usingFallback = true;

    const bufferSize = isMobileContext() ? 2048 : 1024;
    const node = ctx.createScriptProcessor(bufferSize, 0, 2);
    const tmpL = new Float32Array(bufferSize);
    const tmpR = new Float32Array(bufferSize);

    node.onaudioprocess = (ev: AudioProcessingEvent) => {
      const outL = ev.outputBuffer.getChannelData(0);
      const outR = ev.outputBuffer.getChannelData(1);
      engine.processBlock(tmpL, tmpR, bufferSize);
      outL.set(tmpL);
      outR.set(tmpR);

      const wasPlaying = this.isPlaying;
      this.samplePosition = engine.samplePosition;
      this.isPlaying = engine.isPlaying;
      this.voiceCount = engine.getVoiceCount();

      const snaps = engine.captureTelemetry();
      for (let i = 0; i < this.voiceCount; i++) {
        this.copyTelemetry(snaps[i], this.telemetryList[i]);
      }

      if (wasPlaying && !this.isPlaying) {
        this.onPlaybackEnded?.();
      }
    };

    node.connect(ctx.destination);
    this.scriptNode = node;
    this.onAudioBackendReady?.('script');
  }

  private copyTelemetry(src: VoiceTelemetry, dst: VoiceTelemetry): void {
    dst.voiceId = src.voiceId;
    dst.name = src.name;
    dst.role = src.role;
    dst.color = src.color;
    dst.muted = src.muted;
    dst.solo = src.solo;
    dst.diameters.set(src.diameters);
    dst.noseDiameters.set(src.noseDiameters);
    dst.pressures.set(src.pressures);
    dst.nosePressures.set(src.nosePressures);
    dst.velum = src.velum;
    dst.jawOpening = src.jawOpening;
    dst.lipAperture = src.lipAperture;
    dst.lipProtrusion = src.lipProtrusion;
    dst.tongueIndex = src.tongueIndex;
    dst.tongueDiameter = src.tongueDiameter;
    dst.constrictionIndex = src.constrictionIndex;
    dst.constrictionDiameter = src.constrictionDiameter;
    dst.pitchHz = src.pitchHz;
    dst.voicing = src.voicing;
    dst.tenseness = src.tenseness;
    dst.glottalEnergy = src.glottalEnergy;
    dst.turbulenceEnergy = src.turbulenceEnergy;
    dst.turbulenceIndex = src.turbulenceIndex;
    dst.tractLengthScale = src.tractLengthScale;
    dst.midiNote = src.midiNote;
    dst.activePhoneme = src.activePhoneme;
    dst.activeSyllable = src.activeSyllable;
    dst.activeWord = src.activeWord;
    dst.instrument = src.instrument;
  }

  private handleWorkletTelemetry(msg: WorkletTelemetryMessage): void {
    const wasPlaying = this.isPlaying;
    this.voiceCount = msg.voiceCount;
    this.samplePosition = msg.samplePosition;
    this.isPlaying = msg.isPlaying;

    for (let i = 0; i < msg.voiceCount; i++) {
      const dst = this.telemetryList[i];
      unpackTelemetry(msg.packed, i, dst);
      const lbl = msg.labels[i];
      if (lbl) {
        dst.voiceId = lbl.voiceId;
        dst.name = lbl.name;
        dst.role = lbl.role;
        dst.color = lbl.color;
        dst.muted = lbl.muted;
        dst.solo = lbl.solo;
        dst.activePhoneme = lbl.activePhoneme;
        dst.activeSyllable = lbl.activeSyllable;
        dst.activeWord = lbl.activeWord;
        dst.instrument = lbl.instrument ?? 'vocal';
      }
    }

    if (wasPlaying && !this.isPlaying) {
      this.onPlaybackEnded?.();
    }
  }

  private postToBackend(cmd: Record<string, unknown>): void {
    if (this.workletNode) {
      this.workletNode.port.postMessage(cmd);
    } else if (this.fallbackEngine) {
      switch (cmd.type) {
        case 'loadScore':
          this.fallbackEngine.loadScore(
            cmd.score as CompiledChoirScore,
            cmd.preservePlaybackState as boolean | undefined,
          );
          break;
        case 'play':
          this.fallbackEngine.play();
          break;
        case 'pause':
          this.fallbackEngine.pause();
          break;
        case 'stop':
          this.fallbackEngine.stop();
          break;
        case 'seek':
          this.fallbackEngine.seek(cmd.samplePosition as number);
          break;
        case 'setParams':
          this.fallbackEngine.setParams(cmd.params as Partial<EngineGlobalParams>);
          break;
        case 'setVoiceControl':
          this.fallbackEngine.setVoiceControl(cmd.update as VoiceControlUpdate);
          break;
        case 'manualPoke':
          this.fallbackEngine.applyManualPoke(cmd.payload as ManualPokePayload);
          break;
        case 'keyboardNoteOn':
          this.fallbackEngine.keyboardNoteOn(
            cmd.midiNote as number,
            cmd.velocity as number | undefined,
            cmd.instrument as InstrumentType | undefined,
          );
          break;
        case 'keyboardNoteOff':
          this.fallbackEngine.keyboardNoteOff(cmd.midiNote as number);
          break;
        case 'keyboardAllNotesOff':
          this.fallbackEngine.keyboardAllNotesOff();
          break;
        case 'setKeyboardConfig':
          this.fallbackEngine.setKeyboardConfig(cmd.config as KeyboardConfigUpdate);
          break;
        case 'setPlaybackMuteMask':
          this.fallbackEngine.setPlaybackMuteMask(cmd.mask as boolean[] | null);
          break;
        case 'setWaitHold':
          this.fallbackEngine.setWaitHold(
            cmd.hold as boolean,
            cmd.snapSample as number | undefined,
          );
          break;
      }
    }
  }

  public loadScore(score: CompiledChoirScore, preservePlaybackState = false): void {
    this.currentScore = score;
    this.idleEngine.loadScore(score, preservePlaybackState);
    this.voiceCount = this.idleEngine.getVoiceCount();

    if (!preservePlaybackState) {
      this.samplePosition = 0;
      this.isPlaying = false;
      this.idleEngine.setWaitHold(false);
    }

    // Update idle telemetry immediately for responsive UI before AudioContext starts
    if (!this.audioCtx || !this.isPlaying) {
      this.syncIdleTelemetry();
    }

    this.postToBackend({ type: 'loadScore', score, preservePlaybackState });
  }

  private syncIdleTelemetry(): void {
    const snaps = this.idleEngine.captureTelemetry();
    const count = this.idleEngine.getVoiceCount();
    this.voiceCount = count;
    for (let i = 0; i < count; i++) {
      this.copyTelemetry(snaps[i], this.telemetryList[i]);
    }
  }

  public async play(): Promise<void> {
    await this.ensureStarted();
    if (this.currentScore && this.samplePosition >= this.currentScore.durationSamples) {
      this.seek(0);
    }
    this.idleEngine.setWaitHold(false);
    this.isPlaying = true;
    this.postToBackend({ type: 'play' });
  }

  public pause(): void {
    this.idleEngine.setWaitHold(false);
    this.isPlaying = false;
    this.postToBackend({ type: 'pause' });
  }

  public stop(): void {
    this.idleEngine.setWaitHold(false);
    this.isPlaying = false;
    this.samplePosition = 0;
    this.idleEngine.stop();
    this.syncIdleTelemetry();
    this.postToBackend({ type: 'stop' });
  }

  public seek(samplePos: number): void {
    const dur = this.currentScore?.durationSamples ?? 0;
    const clamped = Math.max(0, Math.min(Math.floor(samplePos), dur));
    this.samplePosition = clamped;
    this.idleEngine.setWaitHold(false);
    this.idleEngine.seek(clamped);
    if (!this.audioCtx) {
      this.syncIdleTelemetry();
    }
    this.postToBackend({ type: 'seek', samplePosition: clamped });
  }

  public setWaitHold(hold: boolean, snapSample?: number): void {
    this.idleEngine.setWaitHold(hold, snapSample);
    if (snapSample !== undefined && Number.isFinite(snapSample)) {
      const dur = this.currentScore?.durationSamples ?? 0;
      this.samplePosition = Math.max(0, Math.min(Math.floor(snapSample), dur));
    }
    this.postToBackend({ type: 'setWaitHold', hold, snapSample });
  }

  public setParams(partial: Partial<EngineGlobalParams>): void {
    this.globalParams = { ...this.globalParams, ...partial };
    this.idleEngine.setParams(partial);
    if (!this.audioCtx) {
      this.syncIdleTelemetry();
    }
    this.postToBackend({ type: 'setParams', params: partial });
  }

  public setVoiceControl(update: VoiceControlUpdate): void {
    this.idleEngine.setVoiceControl(update);
    if (!this.audioCtx) {
      this.syncIdleTelemetry();
    } else if (this.telemetryList[update.voiceIndex]) {
      const dst = this.telemetryList[update.voiceIndex];
      if (update.muted !== undefined) dst.muted = update.muted;
      if (update.solo !== undefined) dst.solo = update.solo;
      if (update.tractLengthScale !== undefined) {
        dst.tractLengthScale = this.idleEngine.voices[update.voiceIndex].effectiveTractScale;
      }
      if (update.instrument !== undefined) {
        dst.instrument = update.instrument;
      }
    }
    this.postToBackend({ type: 'setVoiceControl', update });
  }

  public async setManualPoke(payload: ManualPokePayload): Promise<void> {
    if (payload.active) {
      await this.ensureStarted();
    }
    this.idleEngine.applyManualPoke(payload);
    if (!this.audioCtx) {
      // Step idle engine briefly so visual tongue responds even if audio couldn't start
      const dummyL = new Float32Array(256);
      const dummyR = new Float32Array(256);
      this.idleEngine.processBlock(dummyL, dummyR, 256);
      this.syncIdleTelemetry();
    }
    this.postToBackend({ type: 'manualPoke', payload });
  }

  public setKeyboardConfig(config: KeyboardConfigUpdate): void {
    this.keyboardConfig = { ...this.keyboardConfig, ...config };
    this.idleEngine.setKeyboardConfig(config);
    this.postToBackend({ type: 'setKeyboardConfig', config });
  }

  public setPlaybackMuteMask(mask: boolean[] | null): void {
    this.playbackMuteMask = mask ? mask.slice() : null;
    this.idleEngine.setPlaybackMuteMask(this.playbackMuteMask);
    this.postToBackend({ type: 'setPlaybackMuteMask', mask: this.playbackMuteMask });
  }

  public keyboardNoteOn(
    midiNote: number,
    velocity = 0.85,
    instrument?: InstrumentType,
  ): void {
    const safeMidi = Math.max(21, Math.min(108, Math.round(midiNote)));
    this.livePressedMidis.add(safeMidi);
    const hasBackend = Boolean(this.workletNode || this.fallbackEngine);
    if (hasBackend && this.audioCtx && this.audioCtx.state === 'running') {
      this.postToBackend({
        type: 'keyboardNoteOn',
        midiNote: safeMidi,
        velocity,
        instrument,
      });
      return;
    }
    void this.ensureStarted()
      .then(() => {
        if (!this.livePressedMidis.has(safeMidi)) return;
        this.postToBackend({
          type: 'keyboardNoteOn',
          midiNote: safeMidi,
          velocity,
          instrument,
        });
      })
      .catch(() => {});
  }

  public keyboardNoteOff(midiNote: number): void {
    const safeMidi = Math.max(21, Math.min(108, Math.round(midiNote)));
    this.livePressedMidis.delete(safeMidi);
    if (this.workletNode || this.fallbackEngine) {
      this.postToBackend({ type: 'keyboardNoteOff', midiNote: safeMidi });
    }
  }

  public keyboardAllNotesOff(): void {
    this.livePressedMidis.clear();
    this.keyboardConfig = { ...this.keyboardConfig, sustain: false };
    if (this.workletNode || this.fallbackEngine) {
      this.postToBackend({ type: 'keyboardAllNotesOff' });
    }
  }

  public getLatestTelemetry(): {
    voices: VoiceTelemetry[];
    voiceCount: number;
    samplePosition: number;
    isPlaying: boolean;
  } {
    return {
      voices: this.telemetryList,
      voiceCount: this.voiceCount,
      samplePosition: this.samplePosition,
      isPlaying: this.isPlaying,
    };
  }

  public dispose(): void {
    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    if (this.scriptNode) {
      this.scriptNode.disconnect();
      this.scriptNode = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
