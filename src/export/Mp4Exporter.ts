import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { ChoirEngine } from '../dsp/ChoirEngine';
import { CompiledChoirScore, DEFAULT_SAMPLE_RATE, EngineGlobalParams } from '../dsp/types';
import { renderStageFrame } from '../visualizer/HeadCanvasRenderer';

export interface ExportProgress {
  frame: number;
  totalFrames: number;
  percent: number;
  phase: 'probing' | 'encoding' | 'finalizing';
  codecLabel: string;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  codecLabel: string;
  totalFrames: number;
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
  }>;
  onProgress?: (progress: ExportProgress) => void;
  signal?: AbortSignal;
}

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 60;
const SAMPLE_RATE = DEFAULT_SAMPLE_RATE; // 48000 Hz
const SAMPLES_PER_FRAME = SAMPLE_RATE / FPS; // Exact 800 samples per frame

async function probeVideoConfig(): Promise<{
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
    { muxCodec: 'vp9', webCodecString: 'vp09.00.41.08', label: 'VP9 1080p60' },
    { muxCodec: 'av1', webCodecString: 'av01.0.08M.08', label: 'AV1 Main 1080p60' },
  ];

  for (const c of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec: c.webCodecString,
        width: WIDTH,
        height: HEIGHT,
        bitrate: 8_000_000,
        framerate: FPS,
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
    });
  });
  engine.play();
  return engine;
}

function sanitizeFilename(title: string, ext: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'vocalwire-choir'}-1080p60.${ext}`;
}

export async function exportChoirVideo(options: ExportOptions): Promise<ExportResult> {
  const { score, onProgress, signal } = options;
  const reverbTailSamples = Math.round(1.5 * SAMPLE_RATE);
  const totalSamples = score.durationSamples + reverbTailSamples;
  const totalFrames = Math.ceil(totalSamples / SAMPLES_PER_FRAME);

  onProgress?.({
    frame: 0,
    totalFrames,
    percent: 0,
    phase: 'probing',
    codecLabel: 'Checking WebCodecs H.264 / AAC...',
  });

  const videoCfg = await probeVideoConfig();
  const audioCfg = await probeAudioConfig();

  if (videoCfg && audioCfg) {
    return exportWithWebCodecs(options, totalFrames, videoCfg, audioCfg);
  }

  return exportWithMediaRecorderFallback(options, totalFrames, signal);
}

async function exportWithWebCodecs(
  options: ExportOptions,
  totalFrames: number,
  videoCfg: { muxCodec: 'avc' | 'vp9' | 'av1'; webCodecString: string; label: string },
  audioCfg: { muxCodec: 'aac' | 'opus'; webCodecString: string; label: string },
): Promise<ExportResult> {
  const { score, onProgress, signal } = options;
  const codecLabel = `${videoCfg.label} + ${audioCfg.label}`;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for MP4 export.');
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: videoCfg.muxCodec,
      width: WIDTH,
      height: HEIGHT,
      frameRate: FPS,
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
    width: WIDTH,
    height: HEIGHT,
    bitrate: 8_000_000,
    framerate: FPS,
  });

  audioEncoder.configure({
    codec: audioCfg.webCodecString,
    sampleRate: SAMPLE_RATE,
    numberOfChannels: 2,
    bitrate: 192_000,
  });

  const engine = buildConfiguredEngine(options);
  const blockL = new Float32Array(SAMPLES_PER_FRAME);
  const blockR = new Float32Array(SAMPLES_PER_FRAME);
  const planarBuffer = new Float32Array(SAMPLES_PER_FRAME * 2);

  try {
    for (let frame = 0; frame < totalFrames; frame++) {
      if (signal?.aborted) {
        throw new DOMException('Export cancelled by user.', 'AbortError');
      }
      if (encoderError) {
        throw encoderError;
      }

      // Deterministic 800-sample DSP block
      engine.processBlock(blockL, blockR, SAMPLES_PER_FRAME);
      planarBuffer.set(blockL, 0);
      planarBuffer.set(blockR, SAMPLES_PER_FRAME);

      const timestampUs = Math.round((frame * 1_000_000) / FPS);
      const frameDurationUs = Math.round(1_000_000 / FPS);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: SAMPLE_RATE,
        numberOfFrames: SAMPLES_PER_FRAME,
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
      renderStageFrame(ctx, WIDTH, HEIGHT, {
        voices: telemetry,
        voiceCount: engine.getVoiceCount(),
        samplePosition: engine.samplePosition,
        durationSamples: score.durationSamples,
        sampleRate: SAMPLE_RATE,
        isPlaying: true,
        lyricEvents: score.lyricEvents,
        phrases: score.phrases,
        timeSeconds: frame / FPS,
        forExport: true,
      });

      const videoFrame = new VideoFrame(canvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });
      try {
        videoEncoder.encode(videoFrame, { keyFrame: frame % 120 === 0 });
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
        });
      }
    }

    onProgress?.({
      frame: totalFrames,
      totalFrames,
      percent: 98,
      phase: 'finalizing',
      codecLabel,
    });

    await videoEncoder.flush();
    await audioEncoder.flush();
    muxer.finalize();

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    return {
      blob,
      filename: sanitizeFilename(score.title, 'mp4'),
      mimeType: 'video/mp4',
      codecLabel,
      totalFrames,
    };
  } finally {
    if (videoEncoder.state !== 'closed') videoEncoder.close();
    if (audioEncoder.state !== 'closed') audioEncoder.close();
  }
}

async function exportWithMediaRecorderFallback(
  options: ExportOptions,
  totalFrames: number,
  signal?: AbortSignal,
): Promise<ExportResult> {
  const { score, onProgress } = options;
  const codecLabel = 'MediaRecorder WebM Fallback (VP8/VP9)';

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Neither WebCodecs nor MediaRecorder video export is supported in this browser.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for WebM fallback.');
  }

  // Pre-render deterministic offline audio buffer first
  const engine = buildConfiguredEngine(options);
  const totalSamples = totalFrames * SAMPLES_PER_FRAME;
  const fullL = new Float32Array(totalSamples);
  const fullR = new Float32Array(totalSamples);
  const blkL = new Float32Array(SAMPLES_PER_FRAME);
  const blkR = new Float32Array(SAMPLES_PER_FRAME);

  const audioCtx = new AudioContext({ sampleRate: SAMPLE_RATE });
  const audioBuffer = audioCtx.createBuffer(2, totalSamples, SAMPLE_RATE);

  const streamDest = audioCtx.createMediaStreamDestination();
  const canvasStream = canvas.captureStream(FPS);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...streamDest.stream.getAudioTracks(),
  ]);

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 6_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror = (ev) => reject(ev);
  });

  // Pre-generate full audio buffer while capturing telemetry snapshots for frame playback
  for (let f = 0; f < totalFrames; f++) {
    engine.processBlock(blkL, blkR, SAMPLES_PER_FRAME);
    fullL.set(blkL, f * SAMPLES_PER_FRAME);
    fullR.set(blkR, f * SAMPLES_PER_FRAME);
  }
  audioBuffer.getChannelData(0).set(fullL);
  audioBuffer.getChannelData(1).set(fullR);

  // Rewind a fresh deterministic engine to step visual frames during real-time MediaRecorder capture
  const visEngine = buildConfiguredEngine(options);
  const src = audioCtx.createBufferSource();
  src.buffer = audioBuffer;
  src.connect(streamDest);

  recorder.start(250);
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }
  src.start();

  try {
    for (let f = 0; f < totalFrames; f++) {
      if (signal?.aborted) {
        recorder.stop();
        src.stop();
        throw new DOMException('Export cancelled by user.', 'AbortError');
      }
      visEngine.processBlock(blkL, blkR, SAMPLES_PER_FRAME);
      renderStageFrame(ctx, WIDTH, HEIGHT, {
        voices: visEngine.captureTelemetry(),
        voiceCount: visEngine.getVoiceCount(),
        samplePosition: visEngine.samplePosition,
        durationSamples: score.durationSamples,
        sampleRate: SAMPLE_RATE,
        isPlaying: true,
        lyricEvents: score.lyricEvents,
        phrases: score.phrases,
        timeSeconds: f / FPS,
        forExport: true,
      });

      onProgress?.({
        frame: f + 1,
        totalFrames,
        percent: Math.round(((f + 1) / totalFrames) * 96),
        phase: 'encoding',
        codecLabel,
      });

      await new Promise<void>((resolve) => setTimeout(resolve, Math.round(1000 / FPS)));
    }

    recorder.stop();
    const blob = await stopped;
    return {
      blob,
      filename: sanitizeFilename(score.title, 'webm'),
      mimeType,
      codecLabel,
      totalFrames,
    };
  } finally {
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
