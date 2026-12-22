import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { ChoirEngine } from '../dsp/ChoirEngine';
import {
  CompiledChoirScore,
  DEFAULT_SAMPLE_RATE,
  EngineGlobalParams,
  InstrumentType,
  MetronomeMode,
} from '../dsp/types';
import { ChoirBust3DRenderer } from '../visualizer/ChoirBust3DRenderer';
import {
  StageRenderState,
  StageViewMode,
  renderStage3DHudOverlay,
  renderStageFrame,
} from '../visualizer/HeadCanvasRenderer';
import { OutfitThemeId } from '../visualizer/blobOutfits';

export interface ExportProgress {
  frame: number;
  totalFrames: number;
  percent: number;
  phase: 'probing' | 'encoding' | 'finalizing';
  codecLabel: string;
  width?: number;
  height?: number;
  fps?: number;
  samplesPerFrame?: number;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  codecLabel: string;
  totalFrames: number;
  width?: number;
  height?: number;
  fps?: number;
  samplesPerFrame?: number;
}

export interface ExportOptions {
  score: CompiledChoirScore;
  globalParams: EngineGlobalParams;
  voiceOverrides: Array<{
    muted: boolean;
    solo: boolean;
    tractLengthScale: number;
    pan: number;
    baseTenseness: number;
    gain: number;
    pitchShiftSemitones?: number;
    instrument?: InstrumentType;
  }>;
  viewMode?: StageViewMode;
  outfitTheme?: OutfitThemeId;
  metronomeMode?: MetronomeMode;
  onProgress?: (progress: ExportProgress) => void;
  signal?: AbortSignal;
}

export interface ExportVideoProfile {
  width: number;
  height: number;
  fps: number;
  samplesPerFrame: number;
  bitrate: number;
  isMobile: boolean;
}

const SAMPLE_RATE = DEFAULT_SAMPLE_RATE; // 48000 Hz

export function isMobileExportProfile(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.innerWidth < 768 ||
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  );
}

export function getExportVideoProfile(): ExportVideoProfile {
  const mobile = isMobileExportProfile();
  if (mobile) {
    const fps = 30;
    return {
      width: 1280,
      height: 720,
      fps,
      samplesPerFrame: SAMPLE_RATE / fps, // Exact 1600 samples per frame
      bitrate: 4_500_000,
      isMobile: true,
    };
  }
  const fps = 60;
  return {
    width: 1920,
    height: 1080,
    fps,
    samplesPerFrame: SAMPLE_RATE / fps, // Exact 800 samples per frame
    bitrate: 8_000_000,
    isMobile: false,
  };
}

function createOptional3DRenderer(viewMode: StageViewMode = '3d'): ChoirBust3DRenderer | null {
  if (viewMode !== '3d') return null;
  try {
    return new ChoirBust3DRenderer();
  } catch {
    return null;
  }
}

function renderExportStageFrame(
  ctx: CanvasRenderingContext2D,
  bustRenderer: ChoirBust3DRenderer | null,
  state: StageRenderState,
  width: number,
  height: number,
): void {
  if (bustRenderer) {
    const lyricBarH = Math.max(66, Math.round(height * 0.125));
    const stageH = height - lyricBarH;
    const anchors = bustRenderer.render(state, width, stageH);
    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bustRenderer.getCanvas(), 0, 0, width, stageH);
    renderStage3DHudOverlay(ctx, width, height, state, anchors);
  } else {
    renderStageFrame(ctx, width, height, state);
  }
}

async function probeVideoConfig(profile: ExportVideoProfile): Promise<{
  muxCodec: 'avc' | 'vp9' | 'av1';
  webCodecString: string;
  label: string;
} | null> {
  if (typeof VideoEncoder === 'undefined') return null;

  const candidates: Array<{
    muxCodec: 'avc' | 'vp9' | 'av1';
    webCodecString: string;
    label: string;
  }> = [
    { muxCodec: 'avc', webCodecString: 'avc1.640028', label: 'H.264 High @ L4.0' },
    { muxCodec: 'avc', webCodecString: 'avc1.4d002a', label: 'H.264 Main @ L4.2' },
    { muxCodec: 'avc', webCodecString: 'avc1.420028', label: 'H.264 Baseline @ L4.0' },
    { muxCodec: 'avc', webCodecString: 'avc1.42E01F', label: 'H.264 Constrained' },
    { muxCodec: 'vp9', webCodecString: 'vp09.00.41.08', label: `VP9 ${profile.height}p${profile.fps}` },
    { muxCodec: 'av1', webCodecString: 'av01.0.08M.08', label: `AV1 Main ${profile.height}p${profile.fps}` },
  ];

  for (const c of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec: c.webCodecString,
        width: profile.width,
        height: profile.height,
        bitrate: profile.bitrate,
        framerate: profile.fps,
      });
      if (support.supported) {
        return c;
      }
    } catch {
      // Ignore unsupported candidate
    }
  }
  return null;
}

async function probeAudioConfig(): Promise<{
  muxCodec: 'aac' | 'opus';
  webCodecString: string;
  label: string;
} | null> {
  if (typeof AudioEncoder === 'undefined') return null;
  const candidates: Array<{
    muxCodec: 'aac' | 'opus';
    webCodecString: string;
    label: string;
  }> = [
    { muxCodec: 'aac', webCodecString: 'mp4a.40.2', label: 'AAC-LC 192kbps' },
    { muxCodec: 'opus', webCodecString: 'opus', label: 'Opus 192kbps' },
  ];

  for (const c of candidates) {
    try {
      const support = await AudioEncoder.isConfigSupported({
        codec: c.webCodecString,
        sampleRate: SAMPLE_RATE,
        numberOfChannels: 2,
        bitrate: 192_000,
      });
      if (support.supported) {
        return c;
      }
    } catch {
      // Ignore unsupported candidate
    }
  }
  return null;
}

function buildConfiguredEngine(options: ExportOptions): ChoirEngine {
  const engine = new ChoirEngine(SAMPLE_RATE);
  engine.loadScore(options.score, false);
  engine.setParams(options.globalParams);
  options.voiceOverrides.forEach((ov, idx) => {
    engine.setVoiceControl({
      voiceIndex: idx,
      muted: ov.muted,
      solo: ov.solo,
      tractLengthScale: ov.tractLengthScale,
      pan: ov.pan,
      baseTenseness: ov.baseTenseness,
      gain: ov.gain,
      pitchShiftSemitones: ov.pitchShiftSemitones,
      instrument: ov.instrument,
    });
  });
  engine.play();
  return engine;
}

function sanitizeFilename(title: string, ext: string, profile: ExportVideoProfile): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'vocalwire-choir'}-${profile.height}p${profile.fps}.${ext}`;
}

export async function exportChoirVideo(options: ExportOptions): Promise<ExportResult> {
  const { score, onProgress, signal } = options;
  const profile = getExportVideoProfile();
  const reverbTailSamples = Math.round(1.5 * SAMPLE_RATE);
  const totalSamples = score.durationSamples + reverbTailSamples;
  const totalFrames = Math.ceil(totalSamples / profile.samplesPerFrame);

  onProgress?.({
    frame: 0,
    totalFrames,
    percent: 0,
    phase: 'probing',
    codecLabel: 'Checking WebCodecs H.264 / AAC...',
    width: profile.width,
    height: profile.height,
    fps: profile.fps,
    samplesPerFrame: profile.samplesPerFrame,
  });

  const videoCfg = await probeVideoConfig(profile);
  const audioCfg = await probeAudioConfig();

  if (videoCfg && audioCfg) {
    return exportWithWebCodecs(options, profile, totalFrames, videoCfg, audioCfg);
  }

  return exportWithMediaRecorderFallback(options, profile, totalFrames, signal);
}

async function exportWithWebCodecs(
  options: ExportOptions,
  profile: ExportVideoProfile,
  totalFrames: number,
  videoCfg: { muxCodec: 'avc' | 'vp9' | 'av1'; webCodecString: string; label: string },
  audioCfg: { muxCodec: 'aac' | 'opus'; webCodecString: string; label: string },
): Promise<ExportResult> {
  const { score, onProgress, signal } = options;
  const { width, height, fps, samplesPerFrame, bitrate } = profile;
  const codecLabel = `${videoCfg.label} + ${audioCfg.label}`;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for MP4 export.');
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: videoCfg.muxCodec,
      width,
      height,
      frameRate: fps,
    },
    audio: {
      codec: audioCfg.muxCodec,
      numberOfChannels: 2,
      sampleRate: SAMPLE_RATE,
    },
    fastStart: 'in-memory',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec: videoCfg.webCodecString,
    width,
    height,
    bitrate,
    framerate: fps,
  });

  audioEncoder.configure({
    codec: audioCfg.webCodecString,
    sampleRate: SAMPLE_RATE,
    numberOfChannels: 2,
    bitrate: 192_000,
  });

  const engine = buildConfiguredEngine(options);
  const bustRenderer = createOptional3DRenderer(options.viewMode);
  const blockL = new Float32Array(samplesPerFrame);
  const blockR = new Float32Array(samplesPerFrame);
  const planarBuffer = new Float32Array(samplesPerFrame * 2);

  try {
    await bustRenderer?.ready();
    for (let frame = 0; frame < totalFrames; frame++) {
      if (signal?.aborted) {
        throw new DOMException('Export cancelled by user.', 'AbortError');
      }
      if (encoderError) {
        throw encoderError;
      }

      // Deterministic DSP block
      engine.processBlock(blockL, blockR, samplesPerFrame);
      planarBuffer.set(blockL, 0);
      planarBuffer.set(blockR, samplesPerFrame);

      const timestampUs = Math.round((frame * 1_000_000) / fps);
      const frameDurationUs = Math.round(1_000_000 / fps);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: SAMPLE_RATE,
        numberOfFrames: samplesPerFrame,
        numberOfChannels: 2,
        timestamp: timestampUs,
        data: planarBuffer,
      });
      try {
        audioEncoder.encode(audioData);
      } finally {
        audioData.close();
      }

      // Synchronized canvas frame
      const telemetry = engine.captureTelemetry();
      renderExportStageFrame(
        ctx,
        bustRenderer,
        {
          voices: telemetry,
          voiceCount: engine.getVoiceCount(),
          samplePosition: engine.samplePosition,
          durationSamples: score.durationSamples,
          sampleRate: SAMPLE_RATE,
          isPlaying: true,
          lyricEvents: score.lyricEvents,
          phrases: score.phrases,
          timeSeconds: frame / fps,
          bpm: score.bpm,
          beatsPerMeasure: score.beatsPerMeasure ?? 4,
          metronomeMode: options.metronomeMode ?? 'visual',
          forExport: true,
          songId: score.songId,
          songTitle: score.title,
          outfitTheme: options.outfitTheme,
        },
        width,
        height,
      );

      const videoFrame = new VideoFrame(canvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });
      try {
        videoEncoder.encode(videoFrame, { keyFrame: frame % (fps * 2) === 0 });
      } finally {
        videoFrame.close();
      }

      // Backpressure relief + yield to keep UI responsive
      if (videoEncoder.encodeQueueSize > 8 || audioEncoder.encodeQueueSize > 12) {
        await new Promise<void>((resolve) => setTimeout(resolve, 4));
      } else if (frame % 4 === 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }

      if (frame % 3 === 0 || frame === totalFrames - 1) {
        onProgress?.({
          frame: frame + 1,
          totalFrames,
          percent: Math.round(((frame + 1) / totalFrames) * 95),
          phase: 'encoding',
          codecLabel,
          width,
          height,
          fps,
          samplesPerFrame,
        });
      }
    }

    onProgress?.({
      frame: totalFrames,
      totalFrames,
      percent: 98,
      phase: 'finalizing',
      codecLabel,
      width,
      height,
      fps,
      samplesPerFrame,
    });

    await videoEncoder.flush();
    await audioEncoder.flush();
    muxer.finalize();

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    return {
      blob,
      filename: sanitizeFilename(score.title, 'mp4', profile),
      mimeType: 'video/mp4',
      codecLabel,
      totalFrames,
      width,
      height,
      fps,
      samplesPerFrame,
    };
  } finally {
    bustRenderer?.dispose();
    if (videoEncoder.state !== 'closed') videoEncoder.close();
    if (audioEncoder.state !== 'closed') audioEncoder.close();
  }
}

function selectMediaRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  return candidates.find((c) => {
    try {
      return MediaRecorder.isTypeSupported(c);
    } catch {
      return false;
    }
  });
}

async function exportWithMediaRecorderFallback(
  options: ExportOptions,
  profile: ExportVideoProfile,
  totalFrames: number,
  signal?: AbortSignal,
): Promise<ExportResult> {
  const { score, onProgress } = options;
  const { width, height, fps, samplesPerFrame, bitrate } = profile;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Neither WebCodecs nor MediaRecorder video export is supported in this browser.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for video fallback.');
  }

  // Pre-render deterministic offline audio buffer first
  const engine = buildConfiguredEngine(options);
  const totalSamples = totalFrames * samplesPerFrame;
  const fullL = new Float32Array(totalSamples);
  const fullR = new Float32Array(totalSamples);
  const blkL = new Float32Array(samplesPerFrame);
  const blkR = new Float32Array(samplesPerFrame);

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  let audioCtx: AudioContext;
  try {
    audioCtx = new AudioCtx({ sampleRate: SAMPLE_RATE });
  } catch {
    audioCtx = new AudioCtx();
  }
  const audioBuffer = audioCtx.createBuffer(2, totalSamples, SAMPLE_RATE);

  const streamDest = audioCtx.createMediaStreamDestination();
  const canvasStream = canvas.captureStream(fps);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...streamDest.stream.getAudioTracks(),
  ]);

  const chosenMime = selectMediaRecorderMimeType();
  const recorderOptions: MediaRecorderOptions = { videoBitsPerSecond: bitrate };
  if (chosenMime) {
    recorderOptions.mimeType = chosenMime;
  }

  const recorder = new MediaRecorder(combinedStream, recorderOptions);
  const resolvedMime = chosenMime || recorder.mimeType || 'video/webm';
  const ext = resolvedMime.includes('mp4') ? 'mp4' : 'webm';
  const codecLabel = ext === 'mp4' ? 'MediaRecorder MP4 (H.264/AAC)' : 'MediaRecorder WebM Fallback';

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: resolvedMime }));
    recorder.onerror = (ev) => reject(ev);
  });

  // Pre-generate full audio buffer while capturing telemetry snapshots for frame playback
  for (let f = 0; f < totalFrames; f++) {
    engine.processBlock(blkL, blkR, samplesPerFrame);
    fullL.set(blkL, f * samplesPerFrame);
    fullR.set(blkR, f * samplesPerFrame);
  }
  audioBuffer.getChannelData(0).set(fullL);
  audioBuffer.getChannelData(1).set(fullR);

  // Rewind a fresh deterministic engine to step visual frames during real-time MediaRecorder capture
  const visEngine = buildConfiguredEngine(options);
  const bustRenderer = createOptional3DRenderer(options.viewMode);
  try {
    await bustRenderer?.ready();
    const src = audioCtx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(streamDest);

    recorder.start(250);
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    src.start();

    for (let f = 0; f < totalFrames; f++) {
      if (signal?.aborted) {
        recorder.stop();
        src.stop();
        throw new DOMException('Export cancelled by user.', 'AbortError');
      }
      visEngine.processBlock(blkL, blkR, samplesPerFrame);
      renderExportStageFrame(
        ctx,
        bustRenderer,
        {
          voices: visEngine.captureTelemetry(),
          voiceCount: visEngine.getVoiceCount(),
          samplePosition: visEngine.samplePosition,
          durationSamples: score.durationSamples,
          sampleRate: SAMPLE_RATE,
          isPlaying: true,
          lyricEvents: score.lyricEvents,
          phrases: score.phrases,
          timeSeconds: f / fps,
          bpm: score.bpm,
          beatsPerMeasure: score.beatsPerMeasure ?? 4,
          metronomeMode: options.metronomeMode ?? 'visual',
          forExport: true,
          songId: score.songId,
          songTitle: score.title,
          outfitTheme: options.outfitTheme,
        },
        width,
        height,
      );

      onProgress?.({
        frame: f + 1,
        totalFrames,
        percent: Math.round(((f + 1) / totalFrames) * 96),
        phase: 'encoding',
        codecLabel,
        width,
        height,
        fps,
        samplesPerFrame,
      });

      await new Promise<void>((resolve) => setTimeout(resolve, Math.round(1000 / fps)));
    }

    recorder.stop();
    const blob = await stopped;
    return {
      blob,
      filename: sanitizeFilename(score.title, ext, profile),
      mimeType: resolvedMime,
      codecLabel,
      totalFrames,
      width,
      height,
      fps,
      samplesPerFrame,
    };
  } finally {
    bustRenderer?.dispose();
    await audioCtx.close();
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function canShareVideoFile(blob: Blob, filename: string, mimeType: string): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof File === 'undefined' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const file = new File([blob], filename, { type: mimeType });
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function shareVideoFile(
  blob: Blob,
  filename: string,
  mimeType: string,
): Promise<boolean> {
  if (!canShareVideoFile(blob, filename, mimeType)) {
    return false;
  }
  const file = new File([blob], filename, { type: mimeType });
  await navigator.share({
    files: [file],
    title: filename,
  });
  return true;
}
