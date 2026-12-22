import { describe, expect, it } from 'vitest';
import { NOSE_SEGMENTS, TRACT_SEGMENTS, VoiceTelemetry } from '../src/dsp/types';
import {
  BustScreenAnchor,
  StageRenderState,
  computeHeadGridRects,
  renderKaraokeBar,
  renderStage3DHudOverlay,
} from '../src/visualizer/HeadCanvasRenderer';

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  const eps = 0.01;
  return (
    a.x < b.x + b.w - eps &&
    a.x + a.w > b.x + eps &&
    a.y < b.y + b.h - eps &&
    a.y + a.h > b.y + eps
  );
}

function createMock2DContext(): CanvasRenderingContext2D {
  const gradientStub = { addColorStop: () => {} };
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(target, prop) {
      if (prop in target) return target[prop as string];
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => gradientStub;
      }
      if (prop === 'measureText') {
        return (text: string) => ({ width: text.length * 10 });
      }
      return () => {};
    },
    set(target, prop, value) {
      target[prop as string] = value;
      return true;
    },
  };
  return new Proxy({}, handler) as unknown as CanvasRenderingContext2D;
}

function makeDummyVoice(idx: number): VoiceTelemetry {
  return {
    voiceId: `v-${idx}`,
    name: `Voice ${idx + 1}`,
    role: ['BASS', 'BARI', 'TENOR', 'ALTO', 'LEAD', 'SOP'][idx % 6],
    color: '#00f0ff',
    muted: false,
    solo: false,
    diameters: new Float32Array(TRACT_SEGMENTS).fill(1.5),
    noseDiameters: new Float32Array(NOSE_SEGMENTS).fill(0.9),
    pressures: new Float32Array(TRACT_SEGMENTS).fill(0.1),
    nosePressures: new Float32Array(NOSE_SEGMENTS).fill(0.05),
    velum: 0.1,
    jawOpening: 0.5,
    lipAperture: 0.7,
    lipProtrusion: 0.1,
    tongueIndex: 22,
    tongueDiameter: 1.4,
    constrictionIndex: 24,
    constrictionDiameter: 0.9,
    pitchHz: 180 + idx * 40,
    voicing: 0.9,
    tenseness: 0.65,
    glottalEnergy: 0.25,
    turbulenceEnergy: 0.02,
    turbulenceIndex: 30,
    tractLengthScale: 1.0,
    midiNote: 55 + idx * 3,
    activePhoneme: 'AA',
    activeSyllable: 'hal',
    activeWord: 'Hallelujah',
    instrument: 'vocal',
  };
}

describe('Mobile stage grid & HUD layout', () => {
  it('lays out 5 and 6 voices in a non-overlapping 2-column grid on 360x330 mobile viewports', () => {
    for (const count of [5, 6]) {
      const { rects, lyricBarY } = computeHeadGridRects(360, 330, count);
      expect(rects).toHaveLength(count);
      for (const r of rects) {
        expect(r.w).toBeGreaterThan(0);
        expect(r.h).toBeGreaterThan(0);
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(360 + 0.01);
        expect(r.y + r.h).toBeLessThanOrEqual(lyricBarY + 0.01);
      }
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          expect(rectsOverlap(rects[i], rects[j])).toBe(false);
        }
      }
      // Verify 2-column layout (3 rows, first two cells share the top row)
      expect(rects[0].y).toBeCloseTo(rects[1].y, 2);
      expect(rects[2].y).toBeGreaterThan(rects[0].y + rects[0].h);
    }
  });

  it('preserves the desktop 3+2 layout for 5 voices on 1080x520', () => {
    const { rects } = computeHeadGridRects(1080, 520, 5);
    expect(rects).toHaveLength(5);
    expect(rects[0].y).toBeCloseTo(rects[1].y, 2);
    expect(rects[1].y).toBeCloseTo(rects[2].y, 2);
    expect(rects[3].y).toBeGreaterThan(rects[0].y + rects[0].h);
    expect(rects[3].y).toBeCloseTo(rects[4].y, 2);
  });

  it('renders 3D HUD overlay pills and long karaoke lyrics cleanly on 360x330 with 6 voices', () => {
    const ctx = createMock2DContext();
    const voices = Array.from({ length: 6 }, (_, i) => makeDummyVoice(i));
    const anchors: BustScreenAnchor[] = voices.map((_, i) => {
      const cx = 40 + i * 56;
      return {
        voiceIndex: i,
        topX: cx,
        topY: 40,
        bottomX: cx,
        bottomY: 205,
        centerX: cx,
        centerY: 120,
        width: 48,
      };
    });
    const state: StageRenderState = {
      voices,
      voiceCount: 6,
      samplePosition: 24000,
      durationSamples: 240000,
      sampleRate: 48000,
      isPlaying: true,
      lyricEvents: [
        {
          word: 'Hallelujah',
          phraseIndex: 0,
          wordIndexInPhrase: 1,
          startSample: 0,
          endSample: 48000,
        },
      ],
      phrases: [
        ['Sing', 'Hallelujah', 'Throughout', 'Sanctuary', 'Forevermore'],
        ['Amen', 'Gloria', 'In', 'Excelsis', 'Deo'],
      ],
      timeSeconds: 1.2,
    };

    expect(() => renderStage3DHudOverlay(ctx, 360, 330, state, anchors)).not.toThrow();
    expect(() => renderKaraokeBar(ctx, 360, 264, 66, state)).not.toThrow();
  });
});
