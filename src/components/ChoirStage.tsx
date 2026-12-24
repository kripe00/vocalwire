import React, { useEffect, useRef, useState } from 'react';
import { AudioEngineController } from '../audio/AudioEngineController';
import { CompiledChoirScore, MetronomeMode, clamp } from '../dsp/types';
import { hitTestVocalTract } from '../visualizer/anatomyGeometry';
import { ChoirBust3DRenderer } from '../visualizer/ChoirBust3DRenderer';
import {
  ActiveManualIndicator,
  BustScreenAnchor,
  StageRenderState,
  StageViewMode,
  computeHeadGridRects,
  renderStage3DHudOverlay,
  renderStageFrame,
} from '../visualizer/HeadCanvasRenderer';
import { OutfitThemeId } from '../visualizer/blobOutfits';

interface ChoirStageProps {
  controller: AudioEngineController;
  score: CompiledChoirScore;
  isPlaying: boolean;
  viewMode: StageViewMode;
  outfitTheme?: OutfitThemeId;
  metronomeMode?: MetronomeMode;
  onChangeViewMode: (mode: StageViewMode) => void;
  onOpenPianoMode?: () => void;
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
  viewMode,
  outfitTheme = 'auto',
  metronomeMode = 'visual',
  onChangeViewMode,
  onOpenPianoMode,
  onToggleMute,
  onToggleSolo,
  voiceStates,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement>(null);
  const bustRendererRef = useRef<ChoirBust3DRenderer | null>(null);
  const [stageSize, setStageSize] = useState({ width: 1080, height: 520 });
  const [anchors3D, setAnchors3D] = useState<BustScreenAnchor[]>([]);
  const anchors3DRef = useRef<BustScreenAnchor[]>([]);
  const manualRef = useRef<ActiveManualIndicator | null>(null);
  const pointerHoverRef = useRef<{ x: number; y: number; active: boolean } | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeVoiceIdxRef = useRef<number>(-1);
  const [manualActiveVoice, setManualActiveVoice] = useState<number>(-1);
  const [hoveredVoice, setHoveredVoice] = useState<number>(-1);

  const lyricBarH = Math.max(66, Math.round(stageSize.height * 0.125));
  const stageH = Math.max(120, stageSize.height - lyricBarH);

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

  // Initialize / dispose WebGL Three.js renderer cleanly when switching 3D / 2D modes
  useEffect(() => {
    if (viewMode !== '3d') {
      bustRendererRef.current?.dispose();
      bustRendererRef.current = null;
      return;
    }

    const webglCanvas = webglCanvasRef.current;
    if (!webglCanvas) return;

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      bustRendererRef.current?.dispose();
      bustRendererRef.current = null;
      onChangeViewMode('2d');
    };
    webglCanvas.addEventListener('webglcontextlost', handleContextLost);

    try {
      const renderer = new ChoirBust3DRenderer(webglCanvas);
      bustRendererRef.current = renderer;
      return () => {
        webglCanvas.removeEventListener('webglcontextlost', handleContextLost);
        renderer.dispose();
        if (bustRendererRef.current === renderer) {
          bustRendererRef.current = null;
        }
      };
    } catch {
      webglCanvas.removeEventListener('webglcontextlost', handleContextLost);
      onChangeViewMode('2d');
      return undefined;
    }
  }, [viewMode, onChangeViewMode]);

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
          const snap = controller.getLatestTelemetry();
          const state: StageRenderState = {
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
            bpm: score.bpm,
            beatsPerMeasure: score.beatsPerMeasure ?? 4,
            metronomeMode,
            pointerHover: pointerHoverRef.current,
            songId: score.songId,
            songTitle: score.title,
            outfitTheme,
          };

          ctx.save();
          if (viewMode === '3d' && bustRendererRef.current) {
            const nextAnchors = bustRendererRef.current.render(state, stageSize.width, stageH);
            ctx.clearRect(0, 0, targetW, targetH);
            ctx.scale(dpr, dpr);
            renderStage3DHudOverlay(ctx, stageSize.width, stageSize.height, state, nextAnchors);

            const prev = anchors3DRef.current;
            const changed =
              prev.length !== nextAnchors.length ||
              nextAnchors.some((a, idx) => {
                const p = prev[idx];
                return (
                  !p ||
                  Math.abs(a.centerX - p.centerX) > 2 ||
                  Math.abs(a.topY - p.topY) > 2 ||
                  Math.abs(a.width - p.width) > 2
                );
              });
            if (changed) {
              anchors3DRef.current = nextAnchors;
              setAnchors3D(nextAnchors);
            }
          } else {
            ctx.scale(dpr, dpr);
            renderStageFrame(ctx, stageSize.width, stageSize.height, state);
          }
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [controller, score, stageSize.width, stageSize.height, stageH, viewMode, outfitTheme, metronomeMode]);

  const { rects } = computeHeadGridRects(
    stageSize.width,
    stageSize.height,
    score.tracks.length,
  );

  const getBasePitchHz = (voiceIdx: number) => {
    const scale = score.tracks[voiceIdx]?.config.tractLengthScale ?? 1.0;
    return scale > 1.08 ? 110 : scale > 0.98 ? 146.83 : scale > 0.90 ? 196 : 246.94;
  };

  const applyManualPoke = (
    voiceIdx: number,
    px: number,
    py: number,
    tongueIndex: number,
    tongueDiameter: number,
    lipAperture: number,
    pitchHz: number,
  ) => {
    manualRef.current = {
      voiceIndex: voiceIdx,
      canvasX: px,
      canvasY: py,
      tongueIndex,
      tongueDiameter,
      pitchHz,
    };

    void controller.setManualPoke({
      voiceIndex: voiceIdx,
      active: true,
      tongueIndex,
      tongueDiameter,
      lipAperture,
      pitchHz,
      voicing: 1.0,
      tenseness: score.tracks[voiceIdx]?.config.baseTenseness ?? 0.65,
      velum: 0.02,
    });
  };

  const handlePointerToPoke = (clientX: number, clientY: number, voiceIdx: number) => {
    const canvas = canvasRef.current;
    if (!canvas || voiceIdx < 0) return;
    const bounds = canvas.getBoundingClientRect();
    const px = clientX - bounds.left;
    const py = clientY - bounds.top;

    if (viewMode === '3d' && bustRendererRef.current) {
      const hit = bustRendererRef.current.hitTestBust(
        px,
        py,
        stageSize.width,
        stageH,
        getBasePitchHz,
        voiceIdx,
      );
      if (!hit) return;
      applyManualPoke(
        hit.voiceIndex,
        px,
        py,
        hit.tongueIndex,
        hit.tongueDiameter,
        hit.lipAperture,
        hit.pitchHz,
      );
      return;
    }

    if (voiceIdx >= rects.length) return;
    const cellRect = rects[voiceIdx];
    const hit = hitTestVocalTract(cellRect, px, py, getBasePitchHz(voiceIdx));
    applyManualPoke(
      voiceIdx,
      px,
      py,
      hit.tongueIndex,
      hit.tongueDiameter,
      hit.lipAperture,
      hit.pitchHz,
    );
  };

  const onPointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const px = ev.clientX - bounds.left;
    const py = ev.clientY - bounds.top;

    if (isPlaying) {
      if (viewMode === '3d' && bustRendererRef.current) {
        const hitIdx = bustRendererRef.current.hitTestHover(px, py, stageSize.width, stageH);
        if (hitIdx >= 0) {
          const anchor = anchors3DRef.current.find((a) => a.voiceIndex === hitIdx);
          const hitNormX = anchor ? clamp((px - anchor.centerX) / Math.max(anchor.width * 0.5, 1), -1, 1) : 0;
          bustRendererRef.current.triggerBoop(hitIdx, hitNormX);
        }
      }
      return;
    }

    let hitIndex = -1;
    if (viewMode === '3d' && bustRendererRef.current) {
      const hit = bustRendererRef.current.hitTestBust(
        px,
        py,
        stageSize.width,
        stageH,
        getBasePitchHz,
      );
      if (hit) {
        hitIndex = hit.voiceIndex;
      }
    } else {
      hitIndex = rects.findIndex(
        (r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h,
      );
    }

    if (hitIndex === -1) return;

    activePointerIdRef.current = ev.pointerId;
    activeVoiceIdxRef.current = hitIndex;
    setManualActiveVoice(hitIndex);
    canvas.setPointerCapture(ev.pointerId);
    handlePointerToPoke(ev.clientX, ev.clientY, hitIndex);
  };

  const onPointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && viewMode === '3d' && ev.pointerType !== 'touch') {
      const bounds = canvas.getBoundingClientRect();
      const px = ev.clientX - bounds.left;
      const py = ev.clientY - bounds.top;
      pointerHoverRef.current = { x: px, y: py, active: true };
      if (activePointerIdRef.current !== ev.pointerId && bustRendererRef.current) {
        const hitIdx = bustRendererRef.current.hitTestHover(px, py, stageSize.width, stageH);
        setHoveredVoice((prev) => (prev === hitIdx ? prev : hitIdx));
      }
    }

    if (activePointerIdRef.current !== ev.pointerId || activeVoiceIdxRef.current < 0) return;
    handlePointerToPoke(ev.clientX, ev.clientY, activeVoiceIdxRef.current);
  };

  const onPointerLeave = () => {
    pointerHoverRef.current = null;
    setHoveredVoice(-1);
  };

  const releasePoke = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (ev.pointerType === 'touch') {
      pointerHoverRef.current = null;
      setHoveredVoice(-1);
    }
    if (activePointerIdRef.current !== ev.pointerId) return;
    const voiceIdx = activeVoiceIdxRef.current;
    activePointerIdRef.current = null;
    activeVoiceIdxRef.current = -1;
    manualRef.current = null;
    setManualActiveVoice(-1);
    if (voiceIdx >= 0) {
      if (viewMode === '3d') {
        bustRendererRef.current?.triggerReleaseBoing(voiceIdx);
      }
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
    ? viewMode === '3d'
      ? 'Live Synthesis · Interactive 3D Choir Stage · Click Any Blob to Boop'
      : 'Live Synthesis · 44-Segment Digital Waveguide + 28-Segment Nasal Branch'
    : manualActiveVoice >= 0
      ? `Manual Tract Active · ${score.tracks[manualActiveVoice]?.config.name ?? 'Voice'}`
      : viewMode === '3d'
        ? 'Paused · Click & Drag Any Choir Blob to Stretch & Sing Live'
        : 'Paused · Click & Drag Any Head Tongue for Live Pink Trombone Mode';

  const mobileStatusText = isPlaying
    ? viewMode === '3d'
      ? 'Live · Tap blob to boop'
      : 'Live · 44-Seg Waveguide'
    : manualActiveVoice >= 0
      ? `Manual · ${score.tracks[manualActiveVoice]?.config.name ?? 'Voice'}`
      : viewMode === '3d'
        ? 'Paused · Drag blob to sing'
        : 'Paused · Drag tongue to sing';

  const smPositions = (() => {
    if (viewMode !== '3d') {
      return rects.map((rect, idx) => {
        const vs = voiceStates[idx];
        if (!vs) return null;
        return {
          vs,
          idx,
          left: Math.round(rect.x + rect.w - 64),
          top: Math.round(rect.y + 8),
        };
      });
    }

    if (stageSize.width < 640) {
      const pairW = 52;
      const minGap = 4;
      const marginX = 6;
      const items = voiceStates
        .map((vs, idx) => {
          const anchor = anchors3D.find((a) => a.voiceIndex === idx);
          if (!anchor) return null;
          return {
            vs,
            idx,
            left: clamp(
              Math.round(anchor.centerX - pairW * 0.5),
              marginX,
              Math.max(marginX, stageSize.width - pairW - marginX),
            ),
            top: clamp(Math.round(anchor.topY - 24), 6, Math.max(6, stageH - 36)),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      items.sort((a, b) => a.left - b.left);
      for (let i = 1; i < items.length; i++) {
        const minL = items[i - 1].left + pairW + minGap;
        if (items[i].left < minL) {
          items[i].left = minL;
        }
      }
      const maxRight = Math.max(marginX, stageSize.width - pairW - marginX);
      for (let i = items.length - 1; i >= 0; i--) {
        if (items[i].left > maxRight) {
          items[i].left = maxRight;
        }
        if (i > 0) {
          const maxPrev = items[i].left - pairW - minGap;
          if (items[i - 1].left > maxPrev) {
            items[i - 1].left = Math.max(marginX, maxPrev);
          }
        }
      }
      return items;
    }

    return voiceStates.map((vs, idx) => {
      const anchor = anchors3D.find((a) => a.voiceIndex === idx);
      if (!anchor) return null;
      return {
        vs,
        idx,
        left: clamp(Math.round(anchor.centerX + anchor.width * 0.20), 8, stageSize.width - 66),
        top: clamp(Math.round(anchor.topY - 8), 8, stageH - 36),
      };
    });
  })();

  return (
    <div className="studio-surface w-full rounded-xl overflow-hidden select-none flex flex-col">
      <div className="px-3 sm:px-3.5 py-1.5 border-b border-white/8 bg-[#070b11]/95 flex items-center justify-between gap-2">
        <div
          id="manual-mode-badge"
          className={`min-w-0 flex-1 font-mono text-[10px] tracking-wider uppercase flex items-center gap-2 ${
            isPlaying
              ? 'text-[#8ec0ea]'
              : manualActiveVoice >= 0
                ? 'text-[#88cfb2]'
                : 'text-[#ddb272]'
          }`}
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{
              backgroundColor: isPlaying ? '#6ea8d9' : manualActiveVoice >= 0 ? '#6eb598' : '#d4a359',
            }}
          />
          <span className="sm:hidden truncate">{mobileStatusText}</span>
          <span className="hidden sm:inline truncate">{statusText}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline font-mono text-[10px] text-[#7f8fa8]">
            {score.title}
          </span>
          <div className="inline-flex rounded-md border border-white/10 bg-[#05070a]/90 p-0.5">
            <button
              id="btn-view-3d"
              type="button"
              onClick={() => onChangeViewMode('3d')}
              className={`px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[10px] font-mono tracking-wider uppercase transition cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-[#5b9bd5]/18 text-[#9ac7ee] border border-[#5b9bd5]/40'
                  : 'text-[#7f8fa8] hover:text-[#eef5ff] border border-transparent'
              }`}
            >
              <span className="sm:hidden">3D</span>
              <span className="hidden sm:inline">3D Choir</span>
            </button>
            <button
              id="btn-view-2d"
              type="button"
              onClick={() => onChangeViewMode('2d')}
              className={`px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[10px] font-mono tracking-wider uppercase transition cursor-pointer ${
                viewMode === '2d'
                  ? 'bg-[#5b9bd5]/18 text-[#9ac7ee] border border-[#5b9bd5]/40'
                  : 'text-[#7f8fa8] hover:text-[#eef5ff] border border-transparent'
              }`}
            >
              <span className="sm:hidden">2D</span>
              <span className="hidden sm:inline">2D Anatomy</span>
            </button>
            {onOpenPianoMode && (
              <button
                id="btn-view-piano"
                type="button"
                onClick={onOpenPianoMode}
                className="px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[10px] font-mono tracking-wider uppercase transition cursor-pointer text-[#7f8fa8] hover:text-[#eef5ff] border border-transparent"
              >
                <span className="sm:hidden">Piano</span>
                <span className="hidden sm:inline">Piano Play</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative w-full h-[330px] sm:h-[490px] lg:h-[540px] bg-[#06090f]"
      >
        {viewMode === '3d' && (
          <canvas
            ref={webglCanvasRef}
            id="choir-stage-webgl"
            style={{ height: `${stageH}px` }}
            className="absolute top-0 left-0 w-full block pointer-events-none"
          />
        )}

        <canvas
          ref={canvasRef}
          id="choir-stage-canvas"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          onPointerUp={releasePoke}
          onPointerCancel={releasePoke}
          className={`relative z-[1] block w-full h-full ${isPlaying ? 'touch-pan-y' : 'touch-none'} ${
            manualActiveVoice >= 0
              ? 'cursor-grabbing'
              : isPlaying
                ? hoveredVoice >= 0 && viewMode === '3d'
                  ? 'cursor-pointer'
                  : 'cursor-default'
                : viewMode === '3d'
                  ? hoveredVoice >= 0
                    ? 'cursor-grab'
                    : 'cursor-default'
                  : 'cursor-crosshair'
          }`}
        />

        {/* Per-voice Solo / Mute corner controls */}
        {smPositions.map((item) => {
          if (!item) return null;
          const { vs, idx, left, top } = item;
          return (
            <div
              key={vs.id}
              onPointerDown={(e) => e.stopPropagation()}
              style={{ left: `${left}px`, top: `${top}px` }}
              className="absolute flex items-center gap-1 z-10"
            >
              <button
                id={`btn-stage-solo-${idx}`}
                type="button"
                title="Solo voice"
                onClick={() => onToggleSolo(idx)}
                className={`w-6 h-6 sm:w-6 sm:h-5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${
                  vs.solo
                    ? 'bg-[#c9964c]/22 text-[#e4bf82] border-[#c9964c]/45'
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
                className={`w-6 h-6 sm:w-6 sm:h-5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${
                  vs.muted
                    ? 'bg-[#c4687a]/22 text-[#e6a0ae] border-[#c4687a]/45'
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
