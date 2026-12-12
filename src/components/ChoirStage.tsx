import React, { useEffect, useRef, useState } from 'react';
import { AudioEngineController } from '../audio/AudioEngineController';
import { CompiledChoirScore } from '../dsp/types';
import { hitTestVocalTract } from '../visualizer/anatomyGeometry';
import {
  ActiveManualIndicator,
  computeHeadGridRects,
  renderStageFrame,
} from '../visualizer/HeadCanvasRenderer';

interface ChoirStageProps {
  controller: AudioEngineController;
  score: CompiledChoirScore;
  isPlaying: boolean;
  onToggleMute: (voiceIndex: number) => void;
  onToggleSolo: (voiceIndex: number) => void;
  voiceStates: Array<{
    id: string;
    muted: boolean;
    solo: boolean;
    color: string;
  }>;
}

export const ChoirStage: React.FC<ChoirStageProps> = ({
  controller,
  score,
  isPlaying,
  onToggleMute,
  onToggleSolo,
  voiceStates,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stageSize, setStageSize] = useState({ width: 1080, height: 520 });
  const manualRef = useRef<ActiveManualIndicator | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeVoiceIdxRef = useRef<number>(-1);
  const [manualActiveVoice, setManualActiveVoice] = useState<number>(-1);

  // ResizeObserver for crisp high-DPI layout
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 60fps animation loop synced to live AudioWorklet telemetry
  useEffect(() => {
    let rafId = 0;
    const draw = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.round(stageSize.width * dpr));
        const targetH = Math.max(1, Math.round(stageSize.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          const snap = controller.getLatestTelemetry();
          renderStageFrame(ctx, stageSize.width, stageSize.height, {
            voices: snap.voices,
            voiceCount: snap.voiceCount || score.tracks.length,
            samplePosition: snap.samplePosition,
            durationSamples: score.durationSamples,
            sampleRate: score.sampleRate,
            isPlaying: snap.isPlaying,
            lyricEvents: score.lyricEvents,
            phrases: score.phrases,
            manualIndicator: manualRef.current,
            timeSeconds: nowMs * 0.001,
          });
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [controller, score, stageSize.width, stageSize.height]);

  const { rects } = computeHeadGridRects(
    stageSize.width,
    stageSize.height,
    score.tracks.length,
  );

  const handlePointerToPoke = (clientX: number, clientY: number, voiceIdx: number) => {
    const canvas = canvasRef.current;
    if (!canvas || voiceIdx < 0 || voiceIdx >= rects.length) return;
    const bounds = canvas.getBoundingClientRect();
    const px = clientX - bounds.left;
    const py = clientY - bounds.top;
    const cellRect = rects[voiceIdx];

    // Use voice's musical tract register as comfortable base pitch
    const scale = score.tracks[voiceIdx]?.config.tractLengthScale ?? 1.0;
    const baseHz = scale > 1.08 ? 110 : scale > 0.98 ? 146.83 : scale > 0.90 ? 196 : 246.94;
    const hit = hitTestVocalTract(cellRect, px, py, baseHz);

    manualRef.current = {
      voiceIndex: voiceIdx,
      canvasX: px,
      canvasY: py,
      tongueIndex: hit.tongueIndex,
      tongueDiameter: hit.tongueDiameter,
      pitchHz: hit.pitchHz,
    };

    void controller.setManualPoke({
      voiceIndex: voiceIdx,
      active: true,
      tongueIndex: hit.tongueIndex,
      tongueDiameter: hit.tongueDiameter,
      lipAperture: hit.lipAperture,
      pitchHz: hit.pitchHz,
      voicing: 1.0,
      tenseness: score.tracks[voiceIdx]?.config.baseTenseness ?? 0.65,
      velum: 0.02,
    });
  };

  const onPointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const px = ev.clientX - bounds.left;
    const py = ev.clientY - bounds.top;

    const hitIndex = rects.findIndex(
      (r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h,
    );
    if (hitIndex === -1) return;

    activePointerIdRef.current = ev.pointerId;
    activeVoiceIdxRef.current = hitIndex;
    setManualActiveVoice(hitIndex);
    canvas.setPointerCapture(ev.pointerId);
    handlePointerToPoke(ev.clientX, ev.clientY, hitIndex);
  };

  const onPointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== ev.pointerId || activeVoiceIdxRef.current < 0) return;
    handlePointerToPoke(ev.clientX, ev.clientY, activeVoiceIdxRef.current);
  };

  const releasePoke = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== ev.pointerId) return;
    const voiceIdx = activeVoiceIdxRef.current;
    activePointerIdRef.current = null;
    activeVoiceIdxRef.current = -1;
    manualRef.current = null;
    setManualActiveVoice(-1);
    if (voiceIdx >= 0) {
      void controller.setManualPoke({
        voiceIndex: voiceIdx,
        active: false,
        tongueIndex: 22,
        tongueDiameter: 1.5,
        lipAperture: 1.1,
        pitchHz: 146.83,
        voicing: 0,
        tenseness: 0.6,
      });
    }
  };

  const statusText = isPlaying
    ? 'Live Synthesis · 44-Segment Digital Waveguide + 28-Segment Nasal Branch'
    : manualActiveVoice >= 0
      ? `Manual Tract Active · ${score.tracks[manualActiveVoice]?.config.name ?? 'Voice'}`
      : 'Paused · Click & Drag Any Head Tongue for Live Pink Trombone Mode';

  return (
    <div className="studio-surface w-full rounded-xl overflow-hidden select-none flex flex-col">
      <div className="px-3.5 py-1.5 border-b border-white/8 bg-[#070b11]/95 flex items-center justify-between gap-2">
        <div
          id="manual-mode-badge"
          className={`font-mono text-[10px] tracking-wider uppercase flex items-center gap-2 ${
            isPlaying
              ? 'text-[#00f0ff]'
              : manualActiveVoice >= 0
                ? 'text-[#00e5a0]'
                : 'text-[#ffb020]'
          }`}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{
              backgroundColor: isPlaying ? '#00f0ff' : manualActiveVoice >= 0 ? '#00e5a0' : '#ffb020',
              boxShadow: `0 0 8px ${isPlaying ? '#00f0ff' : manualActiveVoice >= 0 ? '#00e5a0' : '#ffb020'}`,
            }}
          />
          {statusText}
        </div>
        <span className="hidden sm:inline font-mono text-[10px] text-[#7f8fa8]">
          {score.title}
        </span>
      </div>

      <div
        ref={containerRef}
        className="relative w-full h-[450px] sm:h-[510px] lg:h-[540px]"
      >
        <canvas
          ref={canvasRef}
          id="choir-stage-canvas"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={releasePoke}
          onPointerCancel={releasePoke}
          className={`block w-full h-full touch-none ${
            isPlaying ? 'cursor-default' : 'cursor-crosshair'
          }`}
        />

        {/* Per-head subtle Solo / Mute corner controls */}
        {rects.map((rect, idx) => {
          const vs = voiceStates[idx];
          if (!vs) return null;
          return (
            <div
              key={vs.id}
              style={{
                left: `${Math.round(rect.x + rect.w - 64)}px`,
                top: `${Math.round(rect.y + 8)}px`,
              }}
              className="absolute flex items-center gap-1 z-10"
            >
              <button
                id={`btn-stage-solo-${idx}`}
                type="button"
                title="Solo voice"
                onClick={() => onToggleSolo(idx)}
                className={`w-6 h-5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${
                  vs.solo
                    ? 'bg-[#ffb020]/25 text-[#ffb020] border-[#ffb020]/60 shadow-[0_0_8px_rgba(255,176,32,0.4)]'
                    : 'bg-[#05070a]/75 text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
                }`}
              >
                S
              </button>
              <button
                id={`btn-stage-mute-${idx}`}
                type="button"
                title="Mute voice"
                onClick={() => onToggleMute(idx)}
                className={`w-6 h-5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${
                  vs.muted
                    ? 'bg-[#ff2e93]/25 text-[#ff2e93] border-[#ff2e93]/60'
                    : 'bg-[#05070a]/75 text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
                }`}
              >
                M
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
