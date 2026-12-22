import { getInstrumentOption } from '../dsp/instrumentCatalog';
import {
  LyricWordEvent,
  MetronomeMode,
  NOSE_SEGMENTS,
  TRACT_SEGMENTS,
  VoiceTelemetry,
  clamp,
} from '../dsp/types';
import { midiToNoteName } from '../sequencer/ChoirScheduler';
import { HeadCellRect, Point2D, computeSagittalGeometry } from './anatomyGeometry';
import { OutfitThemeId } from './blobOutfits';

export type StageViewMode = '3d' | '2d';

export interface BustScreenAnchor {
  voiceIndex: number;
  topX: number;
  topY: number;
  bottomX: number;
  bottomY: number;
  centerX: number;
  centerY: number;
  width: number;
}

export interface ActiveManualIndicator {
  voiceIndex: number;
  canvasX: number;
  canvasY: number;
  tongueIndex: number;
  tongueDiameter: number;
  pitchHz: number;
}

export interface StageRenderState {
  voices: VoiceTelemetry[];
  voiceCount: number;
  samplePosition: number;
  durationSamples: number;
  sampleRate: number;
  isPlaying: boolean;
  lyricEvents: LyricWordEvent[];
  phrases: string[][];
  manualIndicator?: ActiveManualIndicator | null;
  timeSeconds: number;
  forExport?: boolean;
  bpm?: number;
  beatsPerMeasure?: number;
  metronomeMode?: MetronomeMode;
  pointerHover?: { x: number; y: number; active: boolean } | null;
  songId?: string;
  songTitle?: string;
  outfitTheme?: OutfitThemeId;
}

export function computeHeadGridRects(
  width: number,
  height: number,
  voiceCount: number,
): { rects: HeadCellRect[]; lyricBarY: number; lyricBarH: number } {
  const count = clamp(voiceCount, 1, 6);
  const lyricBarH = Math.max(66, Math.round(height * 0.125));
  const stageH = height - lyricBarH;
  const pad = Math.round(Math.min(width, stageH) * 0.022);
  const rects: HeadCellRect[] = [];

  if (count <= 4) {
    const cols = count <= 2 ? count : 2;
    const rows = count <= 2 ? 1 : 2;
    const cellW = (width - pad * (cols + 1)) / cols;
    const cellH = (stageH - pad * (rows + 1)) / rows;
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      rects.push({
        x: pad + c * (cellW + pad),
        y: pad + r * (cellH + pad),
        w: cellW,
        h: cellH,
      });
    }
  } else if (width < 520) {
    // 2-column × 3-row layout on narrow mobile screens so 5-6 voices stay legible
    const cols = 2;
    const rows = 3;
    const cellW = (width - pad * (cols + 1)) / cols;
    const cellH = (stageH - pad * (rows + 1)) / rows;
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const isCenteredSingleLast = count === 5 && i === 4;
      const x = isCenteredSingleLast ? (width - cellW) * 0.5 : pad + c * (cellW + pad);
      rects.push({
        x,
        y: pad + r * (cellH + pad),
        w: cellW,
        h: cellH,
      });
    }
  } else if (count === 5) {
    // Balanced 3-top + 2-bottom choral stage
    const topCols = 3;
    const botCols = 2;
    const cellH = (stageH - pad * 3) / 2;
    const topW = (width - pad * (topCols + 1)) / topCols;
    const botW = (width - pad * (botCols + 1)) / botCols;
    for (let i = 0; i < 3; i++) {
      rects.push({ x: pad + i * (topW + pad), y: pad, w: topW, h: cellH });
    }
    for (let i = 0; i < 2; i++) {
      rects.push({
        x: pad + i * (botW + pad),
        y: pad * 2 + cellH,
        w: botW,
        h: cellH,
      });
    }
  } else {
    const cols = 3;
    const rows = 2;
    const cellW = (width - pad * (cols + 1)) / cols;
    const cellH = (stageH - pad * (rows + 1)) / rows;
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      rects.push({
        x: pad + c * (cellW + pad),
        y: pad + r * (cellH + pad),
        w: cellW,
        h: cellH,
      });
    }
  }

  return { rects, lyricBarY: stageH, lyricBarH };
}

function strokeSmoothSpline(ctx: CanvasRenderingContext2D, pts: Point2D[], close = false): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) * 0.5;
    const my = (pts[i].y + pts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  if (close) ctx.closePath();
  ctx.stroke();
}

function traceSmoothPolygon(ctx: CanvasRenderingContext2D, pts: Point2D[]): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo((pts[0].x + pts[pts.length - 1].x) * 0.5, (pts[0].y + pts[pts.length - 1].y) * 0.5);
  for (let i = 0; i < pts.length; i++) {
    const next = pts[(i + 1) % pts.length];
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + next.x) * 0.5, (pts[i].y + next.y) * 0.5);
  }
  ctx.closePath();
}

function tracePolygonPath(ctx: CanvasRenderingContext2D, pts: Point2D[]): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
}

function renderSoundWaveArcs(
  ctx: CanvasRenderingContext2D,
  mouthExit: Point2D,
  voicing: number,
  glottalEnergy: number,
  color: string,
  timeSeconds: number,
  size: number,
): void {
  const intensity = clamp(glottalEnergy * 18.0 + voicing * 0.35, 0, 1);
  if (intensity < 0.08) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let w = 0; w < 3; w++) {
    const phase = ((timeSeconds * 1.9 + w / 3) % 1 + 1) % 1;
    const radius = size * (0.032 + phase * 0.095);
    const alpha = (1 - phase) * intensity * 0.55;
    if (alpha < 0.02) continue;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.0, size * (0.005 - phase * 0.002));
    ctx.beginPath();
    ctx.arc(mouthExit.x, mouthExit.y, radius, -0.52, 0.52);
    ctx.stroke();
  }
  ctx.restore();
}

function pressureHeatColor(energy: number, alpha: number): string {
  const e = clamp(energy, 0, 1);
  if (e < 0.35) {
    const t = e / 0.35;
    const r = Math.round(0 + t * 20);
    const g = Math.round(140 + t * 100);
    const b = 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
  }
  if (e < 0.72) {
    const t = (e - 0.35) / 0.37;
    const r = Math.round(20 + t * 235);
    const g = Math.round(240 - t * 64);
    const b = Math.round(255 - t * 200);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
  }
  const t = (e - 0.72) / 0.28;
  const r = 255;
  const g = Math.round(176 - t * 90);
  const b = Math.round(55 + t * 140);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function renderAirwayHeatmap(
  ctx: CanvasRenderingContext2D,
  upper: Point2D[],
  lower: Point2D[],
  pressures: Float32Array,
  count: number,
  energyScale: number,
): void {
  for (let i = 0; i < count - 1; i++) {
    const pNorm = clamp((pressures[i] + pressures[i + 1]) * 0.5 * energyScale, 0, 1);
    if (pNorm < 0.02) continue;

    ctx.beginPath();
    ctx.moveTo(upper[i].x, upper[i].y);
    ctx.lineTo(upper[i + 1].x, upper[i + 1].y);
    ctx.lineTo(lower[i + 1].x, lower[i + 1].y);
    ctx.lineTo(lower[i].x, lower[i].y);
    ctx.closePath();

    ctx.fillStyle = pressureHeatColor(pNorm, 0.14 + pNorm * 0.58);
    ctx.fill();
  }
}

function renderTurbulenceParticles(
  ctx: CanvasRenderingContext2D,
  midline: Point2D[],
  turbulenceIndex: number,
  turbulenceEnergy: number,
  accentColor: string,
  timeSeconds: number,
  size: number,
): void {
  const energy = clamp(turbulenceEnergy * 4.5, 0, 1);
  if (energy < 0.04) return;

  const baseIdx = clamp(Math.round(turbulenceIndex), 6, TRACT_SEGMENTS - 3);
  const particleCount = Math.round(8 + energy * 14);

  ctx.save();
  for (let k = 0; k < particleCount; k++) {
    // Deterministic pseudo-stream along oral exit downstream of constriction
    const phase = ((timeSeconds * 4.5 + k * 0.137) % 1 + 1) % 1;
    const segFloat = clamp(baseIdx + phase * (TRACT_SEGMENTS - 1 - baseIdx + 3.5), 0, TRACT_SEGMENTS - 1);
    const s0 = Math.floor(segFloat);
    const s1 = Math.min(TRACT_SEGMENTS - 1, s0 + 1);
    const frac = segFloat - s0;

    let px = midline[s0].x + (midline[s1].x - midline[s0].x) * frac;
    let py = midline[s0].y + (midline[s1].y - midline[s0].y) * frac;

    if (baseIdx + phase * 6 > TRACT_SEGMENTS - 1) {
      px += (phase * 0.075) * size;
    }

    const jitterY = Math.sin(k * 7.3 + timeSeconds * 28.0) * size * 0.016 * (0.4 + phase);
    py += jitterY;

    const alpha = (1 - phase) * energy * 0.9;
    const radius = size * (0.004 + (1 - phase) * 0.005);

    ctx.fillStyle = k % 3 === 0 ? `rgba(255, 176, 32, ${alpha.toFixed(3)})` : accentColor;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderInstrumentCell(
  ctx: CanvasRenderingContext2D,
  rect: HeadCellRect,
  v: VoiceTelemetry,
  anySolo: boolean,
): void {
  const isAudible = !v.muted && (!anySolo || v.solo);
  const info = getInstrumentOption(v.instrument);
  const energy = clamp(v.glottalEnergy * 3.4, 0, 1);

  ctx.save();
  const r = 10;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, r);
  ctx.fillStyle = isAudible ? 'rgba(11, 16, 24, 0.90)' : 'rgba(7, 10, 15, 0.65)';
  ctx.fill();
  ctx.lineWidth = v.solo ? 1.5 : 1;
  ctx.strokeStyle = v.solo
    ? v.color
    : isAudible
      ? 'rgba(148, 179, 214, 0.22)'
      : 'rgba(148, 179, 214, 0.08)';
  ctx.stroke();

  if (!isAudible) {
    ctx.globalAlpha = 0.36;
  }

  // Top badge
  const padX = 12;
  const headerFont = clamp(Math.round(Math.min(rect.w, rect.h) * 0.052), 10, 13);
  ctx.font = `700 ${headerFont}px "JetBrains Mono", monospace`;
  ctx.fillStyle = isAudible ? v.color : 'rgba(127, 143, 168, 0.45)';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(`${v.role} · ${info.shortLabel}`, rect.x + padX, rect.y + 10);

  ctx.font = `500 ${Math.max(9, headerFont - 1)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = 'rgba(207, 230, 255, 0.78)';
  ctx.textAlign = 'right';
  ctx.fillText(info.label, rect.x + rect.w - padX, rect.y + 10, rect.w * 0.56);

  // Inner area for oscilloscope + spectrum bars
  const innerX = rect.x + padX;
  const innerW = Math.max(40, rect.w - padX * 2);
  const waveTop = rect.y + 38;
  const footerH = Math.max(28, Math.round(rect.h * 0.16));
  const availH = Math.max(48, rect.h - 38 - footerH - 10);
  const waveH = availH * 0.50;
  const specY = waveTop + waveH + 8;
  const specH = Math.max(20, availH * 0.42);

  // Oscilloscope backdrop
  ctx.fillStyle = 'rgba(7, 11, 18, 0.78)';
  ctx.strokeStyle = 'rgba(148, 179, 214, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(innerX, waveTop, innerW, waveH, 6);
  ctx.fill();
  ctx.stroke();

  // Centerline
  const midY = waveTop + waveH * 0.5;
  ctx.strokeStyle = 'rgba(148, 179, 214, 0.16)';
  ctx.beginPath();
  ctx.moveTo(innerX + 6, midY);
  ctx.lineTo(innerX + innerW - 6, midY);
  ctx.stroke();

  // Waveform curve from v.pressures (44 samples)
  ctx.save();
  ctx.beginPath();
  const nWave = v.pressures.length;
  for (let i = 0; i < nWave; i++) {
    const px = innerX + 6 + (i / Math.max(1, nWave - 1)) * (innerW - 12);
    const py = midY - clamp(v.pressures[i], -1, 1) * (waveH * 0.42);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = v.color;
  ctx.lineWidth = 2.0 + energy * 1.2;
  ctx.shadowColor = v.color;
  ctx.shadowBlur = energy * 12;
  ctx.stroke();
  ctx.restore();

  // Harmonic spectrum bars from v.nosePressures (28 bins)
  const nBins = v.nosePressures.length;
  const barGap = 2;
  const barW = Math.max(2, (innerW - barGap * (nBins - 1)) / nBins);
  for (let i = 0; i < nBins; i++) {
    const val = clamp(v.nosePressures[i], 0, 1);
    const bh = Math.max(2, val * specH);
    const bx = innerX + i * (barW + barGap);
    const by = specY + specH - bh;
    ctx.fillStyle = v.color;
    ctx.globalAlpha = isAudible ? 0.25 + val * 0.72 : 0.18;
    ctx.fillRect(bx, by, barW, bh);
  }
  ctx.globalAlpha = isAudible ? 1 : 0.36;

  // Footer pitch + note badge
  const noteStr = v.midiNote > 0 ? midiToNoteName(v.midiNote) : '—';
  const hzStr = v.voicing > 0.05 && v.pitchHz > 0 ? `${Math.round(v.pitchHz)} Hz` : 'IDLE';
  const footerY = rect.y + rect.h - footerH * 0.5;
  ctx.font = `600 ${Math.max(10, headerFont)}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = energy > 0.08 ? '#eef5ff' : 'rgba(127, 143, 168, 0.55)';
  ctx.fillText(energy > 0.08 ? 'PLAYING' : 'READY', innerX, footerY);

  ctx.textAlign = 'right';
  ctx.fillStyle = v.voicing > 0.08 ? '#ffb020' : 'rgba(127, 143, 168, 0.6)';
  ctx.fillText(`${noteStr} · ${hzStr}`, rect.x + rect.w - padX, footerY);

  ctx.restore();
}

function renderVoiceHead(
  ctx: CanvasRenderingContext2D,
  rect: HeadCellRect,
  v: VoiceTelemetry,
  voiceIndex: number,
  anySolo: boolean,
  state: StageRenderState,
): void {
  if (v.instrument && v.instrument !== 'vocal') {
    renderInstrumentCell(ctx, rect, v, anySolo);
    return;
  }
  const isAudible = !v.muted && (!anySolo || v.solo);
  const geom = computeSagittalGeometry(rect, v);
  const { size } = geom;

  ctx.save();

  // Cell frame backdrop
  const r = 10;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, r);
  ctx.fillStyle = isAudible ? 'rgba(11, 16, 24, 0.88)' : 'rgba(7, 10, 15, 0.65)';
  ctx.fill();

  ctx.lineWidth = v.solo ? 1.5 : 1;
  ctx.strokeStyle = v.solo
    ? v.color
    : isAudible
      ? 'rgba(148, 179, 214, 0.18)'
      : 'rgba(148, 179, 214, 0.08)';
  ctx.stroke();

  // Subtle top-left voice badge
  ctx.font = `600 ${Math.max(10, Math.round(size * 0.044))}px "JetBrains Mono", monospace`;
  ctx.fillStyle = isAudible ? v.color : 'rgba(127, 143, 168, 0.45)';
  ctx.textBaseline = 'top';
  ctx.fillText(`${v.role} · ${v.tractLengthScale.toFixed(2)}x`, rect.x + 12, rect.y + 10);

  if (!isAudible) {
    ctx.globalAlpha = 0.36;
  }

  // 0. Volumetric Head Silhouette Shading & Calibration Reticle
  ctx.save();
  tracePolygonPath(ctx, geom.headFillPoly);
  const headGrad = ctx.createRadialGradient(
    geom.cx + size * 0.04,
    geom.cy - size * 0.08,
    size * 0.05,
    geom.cx,
    geom.cy,
    size * 0.44,
  );
  headGrad.addColorStop(0, 'rgba(30, 52, 78, 0.34)');
  headGrad.addColorStop(0.68, 'rgba(18, 30, 48, 0.24)');
  headGrad.addColorStop(1, 'rgba(10, 16, 26, 0.08)');
  ctx.fillStyle = headGrad;
  ctx.fill();

  // Faint MRI calibration reticle + radial graduation ticks behind cranium
  const retX = geom.cx;
  const retY = geom.cy - size * 0.04;
  const rOuter = size * 0.39;
  const rInner = size * 0.26;
  ctx.strokeStyle = 'rgba(148, 179, 214, 0.065)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(retX, retY, rOuter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(retX, retY, rInner, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 189, 232, 0.11)';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const tickIn = deg % 45 === 0 ? rOuter - size * 0.022 : rOuter - size * 0.011;
    ctx.moveTo(retX + Math.cos(rad) * tickIn, retY + Math.sin(rad) * tickIn);
    ctx.lineTo(retX + Math.cos(rad) * rOuter, retY + Math.sin(rad) * rOuter);
  }
  ctx.moveTo(retX - rOuter - size * 0.02, retY);
  ctx.lineTo(retX + rOuter + size * 0.02, retY);
  ctx.moveTo(retX, retY - rOuter - size * 0.02);
  ctx.lineTo(retX, retY + rOuter + size * 0.02);
  ctx.stroke();
  ctx.restore();

  // 0b. Internal Cranial, Sinus, Vertebral, Palatal & Laryngeal Anatomy
  ctx.save();
  // Cranial vault & cerebral folds
  traceSmoothPolygon(ctx, geom.innerCranium);
  ctx.fillStyle = 'rgba(20, 38, 60, 0.28)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 188, 232, 0.16)';
  ctx.lineWidth = Math.max(0.8, size * 0.0028);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(128, 172, 224, 0.15)';
  ctx.lineWidth = Math.max(0.75, size * 0.0024);
  for (const sulcus of geom.brainSulci) {
    strokeSmoothSpline(ctx, sulcus);
  }

  // Cerebellum (arbor vitae) + Brainstem + Spinal Cord
  traceSmoothPolygon(ctx, geom.cerebellumOutline);
  ctx.fillStyle = 'rgba(24, 46, 72, 0.34)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 188, 232, 0.20)';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(148, 198, 240, 0.16)';
  for (const folia of geom.cerebellumFolia) {
    strokeSmoothSpline(ctx, folia);
  }

  traceSmoothPolygon(ctx, geom.brainstemOutline);
  ctx.fillStyle = 'rgba(28, 52, 80, 0.28)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 188, 232, 0.18)';
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([size * 0.012, size * 0.008]);
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.20)';
  ctx.lineWidth = Math.max(0.8, size * 0.0028);
  strokeSmoothSpline(ctx, geom.spinalCordPath);
  ctx.restore();

  // Frontal & Sphenoid sinuses (light softly on nasal airflow)
  traceSmoothPolygon(ctx, geom.frontalSinus);
  const sinusAlpha = 0.14 + clamp(v.velum, 0, 1) * 0.28;
  ctx.fillStyle = `rgba(0, 240, 255, ${sinusAlpha.toFixed(3)})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 198, 242, 0.22)';
  ctx.lineWidth = Math.max(0.7, size * 0.0022);
  ctx.stroke();

  traceSmoothPolygon(ctx, geom.sphenoidSinus);
  ctx.fillStyle = `rgba(0, 229, 160, ${(sinusAlpha * 0.78).toFixed(3)})`;
  ctx.fill();
  ctx.stroke();

  // Eye socket + iris & Ear contour
  traceSmoothPolygon(ctx, geom.eyeSocket);
  ctx.fillStyle = 'rgba(12, 22, 36, 0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(170, 208, 244, 0.34)';
  ctx.lineWidth = Math.max(0.85, size * 0.003);
  ctx.stroke();
  ctx.strokeStyle = v.color;
  ctx.globalAlpha = isAudible ? 0.45 : 0.2;
  strokeSmoothSpline(ctx, geom.eyeIris);
  ctx.globalAlpha = isAudible ? 1 : 0.36;

  ctx.strokeStyle = 'rgba(148, 186, 226, 0.26)';
  ctx.lineWidth = Math.max(0.85, size * 0.003);
  strokeSmoothSpline(ctx, geom.earOutline);
  ctx.strokeStyle = 'rgba(148, 186, 226, 0.16)';
  strokeSmoothSpline(ctx, geom.earInner);

  // Cervical vertebrae C1..C6, spinous processes & intervertebral discs behind pharynx
  for (const vert of geom.vertebrae) {
    tracePolygonPath(ctx, vert);
    ctx.fillStyle = 'rgba(155, 192, 232, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 202, 240, 0.26)';
    ctx.lineWidth = Math.max(0.75, size * 0.0024);
    ctx.stroke();
  }
  for (const proc of geom.vertebraProcesses) {
    tracePolygonPath(ctx, proc);
    ctx.fillStyle = 'rgba(148, 186, 226, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 202, 240, 0.20)';
    ctx.stroke();
  }
  for (const disc of geom.intervertebralDiscs) {
    tracePolygonPath(ctx, disc);
    ctx.fillStyle = 'rgba(0, 240, 255, 0.20)';
    ctx.fill();
  }

  // Nasal turbinates (conchae)
  ctx.strokeStyle = 'rgba(148, 196, 238, 0.24)';
  ctx.lineWidth = Math.max(0.75, size * 0.0025);
  for (const turb of geom.turbinates) {
    strokeSmoothSpline(ctx, turb);
  }

  // Hard palate bony wedge & soft palate/uvula velum body
  tracePolygonPath(ctx, geom.hardPalatePoly);
  ctx.fillStyle = 'rgba(176, 206, 236, 0.14)';
  ctx.fill();

  traceSmoothPolygon(ctx, geom.velumBody);
  ctx.fillStyle = v.velum > 0.12 ? 'rgba(0, 229, 160, 0.16)' : 'rgba(148, 188, 232, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(178, 214, 246, 0.38)';
  ctx.lineWidth = Math.max(0.85, size * 0.0028);
  ctx.stroke();

  // Live mandibular bone, floating hyoid bone, epiglottis, cricoid/thyroid cartilage & esophagus
  tracePolygonPath(ctx, geom.mandibleBone);
  ctx.fillStyle = 'rgba(182, 212, 242, 0.09)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(182, 212, 242, 0.24)';
  ctx.lineWidth = Math.max(0.7, size * 0.0022);
  ctx.stroke();

  tracePolygonPath(ctx, geom.hyoidBone);
  ctx.fillStyle = 'rgba(255, 176, 32, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 176, 32, 0.42)';
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 188, 232, 0.18)';
  ctx.lineWidth = Math.max(0.7, size * 0.0022);
  strokeSmoothSpline(ctx, geom.esophagusPath);

  traceSmoothPolygon(ctx, geom.epiglottis);
  ctx.fillStyle = 'rgba(162, 204, 242, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(175, 212, 244, 0.36)';
  ctx.stroke();

  tracePolygonPath(ctx, geom.cricoidCartilage);
  ctx.fillStyle = 'rgba(255, 176, 32, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 176, 32, 0.28)';
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 176, 32, 0.34)';
  ctx.lineWidth = Math.max(1.0, size * 0.0034);
  strokeSmoothSpline(ctx, geom.larynxCartilage);

  ctx.strokeStyle = 'rgba(148, 188, 232, 0.28)';
  ctx.lineWidth = Math.max(0.9, size * 0.003);
  for (const [rL, rR] of geom.tracheaRings) {
    ctx.beginPath();
    ctx.moveTo(rL.x, rL.y);
    ctx.lineTo(rR.x, rR.y);
    ctx.stroke();
  }
  ctx.restore();

  // 1. Acoustic Pressure Heatmap + 44-Segment Digital Waveguide Tube Cross-Ribs
  const pScale = 1.18;
  renderAirwayHeatmap(ctx, geom.upperWall, geom.lowerWall, v.pressures, TRACT_SEGMENTS, pScale);
  if (v.velum > 0.07) {
    renderAirwayHeatmap(ctx, geom.noseRoof, geom.noseFloor, v.nosePressures, NOSE_SEGMENTS, pScale * 1.4);
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(148, 198, 244, 0.18)';
  ctx.lineWidth = Math.max(0.65, size * 0.002);
  ctx.beginPath();
  for (const [uPt, lPt] of geom.waveguideRibs) {
    ctx.moveTo(uPt.x, uPt.y);
    ctx.lineTo(lPt.x, lPt.y);
  }
  ctx.stroke();

  // Animated laminar oral & nasal airflow streamlines
  const flowActivity = clamp(v.voicing * 0.7 + v.turbulenceEnergy * 1.8, 0.08, 1.0);
  if (isAudible) {
    ctx.save();
    ctx.setLineDash([size * 0.016, size * 0.018]);
    ctx.lineDashOffset = -state.timeSeconds * 44;
    ctx.strokeStyle = v.color;
    ctx.globalAlpha = 0.22 + flowActivity * 0.38;
    ctx.lineWidth = Math.max(0.85, size * 0.003);
    strokeSmoothSpline(ctx, geom.oralStreamline);

    if (v.velum > 0.08) {
      ctx.strokeStyle = '#00e5a0';
      ctx.globalAlpha = clamp(v.velum * 0.65, 0.1, 0.55);
      strokeSmoothSpline(ctx, geom.nasalStreamline);
    }
    ctx.restore();
  }
  ctx.restore();

  // 1b. Volumetric Muscular Tongue & Genioglossus Fibers
  ctx.save();
  traceSmoothPolygon(ctx, geom.tongueBody);
  const tGrad = ctx.createLinearGradient(
    geom.hingePoint.x,
    geom.cy - size * 0.04,
    geom.cx + size * 0.26,
    geom.cy + size * 0.18,
  );
  tGrad.addColorStop(0, 'rgba(30, 52, 82, 0.42)');
  tGrad.addColorStop(1, 'rgba(14, 24, 40, 0.22)');
  ctx.fillStyle = tGrad;
  ctx.fill();

  ctx.strokeStyle = v.color;
  ctx.globalAlpha = isAudible ? 0.18 : 0.07;
  ctx.lineWidth = Math.max(2.0, size * 0.008);
  ctx.fill();

  ctx.globalAlpha = isAudible ? 0.28 : 0.1;
  ctx.lineWidth = Math.max(0.75, size * 0.0024);
  for (const fiber of geom.tongueFibers) {
    strokeSmoothSpline(ctx, fiber);
  }
  ctx.restore();

  // 1c. Upper & Lower Incisors and Articulated Lip Bodies
  ctx.save();
  for (const tooth of [geom.upperTooth, geom.lowerTooth]) {
    tracePolygonPath(ctx, tooth);
    ctx.fillStyle = 'rgba(226, 240, 255, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = Math.max(0.7, size * 0.002);
    ctx.stroke();
  }

  for (const lip of [geom.upperLipBody, geom.lowerLipBody]) {
    traceSmoothPolygon(ctx, lip);
    ctx.fillStyle = 'rgba(186, 214, 244, 0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(206, 230, 255, 0.45)';
    ctx.lineWidth = Math.max(0.85, size * 0.0028);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Standing Wave Oscilloscope Midline Ribbon + Outward Sound Radiation Arcs
  const waveAmp = clamp(v.glottalEnergy * 18.0, 0.0, 1.0) * size * 0.015;
  if (waveAmp > 0.2) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < TRACT_SEGMENTS; i++) {
      const m = geom.midline[i];
      const standing =
        Math.sin(i * 0.45 - state.timeSeconds * 34.0) *
        Math.cos(i * 0.12) *
        clamp(v.pressures[i] * 2.2 + 0.25, 0.2, 1.2) *
        waveAmp;
      const py = m.y + standing;
      if (i === 0) ctx.moveTo(m.x, py);
      else ctx.lineTo(m.x, py);
    }
    ctx.strokeStyle = v.color;
    ctx.shadowColor = v.color;
    ctx.shadowBlur = 10;
    ctx.lineWidth = Math.max(1.2, size * 0.005);
    ctx.globalAlpha = isAudible ? 0.85 : 0.3;
    ctx.stroke();
    ctx.restore();
  }

  if (isAudible) {
    renderSoundWaveArcs(
      ctx,
      geom.mouthExit,
      v.voicing,
      v.glottalEnergy,
      v.color,
      state.timeSeconds,
      size,
    );
  }

  // 3. Fricative & Plosive Airflow Turbulence Particles
  renderTurbulenceParticles(
    ctx,
    geom.midline,
    v.turbulenceIndex,
    v.turbulenceEnergy,
    v.color,
    state.timeSeconds,
    size,
  );

  // 4. Stylized Skull & Jaw Neon Wireframe (double-pass bloom)
  const renderGlowPass = (blur: number, widthPx: number, color: string, alpha: number) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = widthPx;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = isAudible ? alpha : alpha * 0.4;
    if (blur > 0) {
      ctx.shadowColor = color;
      ctx.shadowBlur = blur;
    }

    // Cranium + nose + upper lip
    strokeSmoothSpline(ctx, geom.skullOutline);
    // Hinged lower jaw + chin + neck
    strokeSmoothSpline(ctx, geom.jawOutline);

    // Nasal vault roof & floor
    strokeSmoothSpline(ctx, geom.noseRoof);
    strokeSmoothSpline(ctx, geom.noseFloor);

    // Posterior pharynx + palate roof
    strokeSmoothSpline(ctx, geom.upperWall);

    // Velum flap
    strokeSmoothSpline(ctx, geom.velumFlap);
    ctx.restore();
  };

  renderGlowPass(12, Math.max(2.2, size * 0.009), v.color, 0.26);
  renderGlowPass(0, Math.max(1.2, size * 0.0046), '#cfe6ff', 0.72);

  // 5. Highlighted Active Tongue & Lip Articulator Spline (brighter neon accent)
  const tonguePts = geom.lowerWall;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = v.color;
  ctx.shadowColor = v.color;
  ctx.shadowBlur = 14;
  ctx.lineWidth = Math.max(2.6, size * 0.011);
  strokeSmoothSpline(ctx, tonguePts);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = isAudible ? 0.75 : 0.25;
  ctx.lineWidth = Math.max(1.0, size * 0.0038);
  strokeSmoothSpline(ctx, tonguePts);
  ctx.restore();

  // 6. TMJ Jaw Hinge Marker & Pulsing Glottal Vocal Folds
  ctx.save();
  ctx.beginPath();
  ctx.arc(geom.hingePoint.x, geom.hingePoint.y, Math.max(2.2, size * 0.009), 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 176, 32, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const glottisGlow = clamp(v.glottalEnergy * 24.0 + v.voicing * 0.35, 0, 1);
  const foldVib = isAudible && v.voicing > 0.1 ? Math.sin(state.timeSeconds * 48.0) * size * 0.004 * glottisGlow : 0;
  ctx.beginPath();
  ctx.moveTo(geom.glottisLeft.x, geom.glottisLeft.y - foldVib);
  ctx.lineTo(geom.glottisRight.x, geom.glottisRight.y + foldVib);
  ctx.moveTo(geom.glottisLeft.x, geom.glottisLeft.y + foldVib + size * 0.006);
  ctx.lineTo(geom.glottisRight.x, geom.glottisRight.y - foldVib + size * 0.006);
  ctx.strokeStyle = glottisGlow > 0.2 ? '#ff2e93' : 'rgba(148, 179, 214, 0.45)';
  ctx.shadowColor = '#ff2e93';
  ctx.shadowBlur = glottisGlow * 14;
  ctx.lineWidth = Math.max(1.8, size * (0.0065 + glottisGlow * 0.007));
  ctx.stroke();
  ctx.restore();

  // Subtle anatomical micro-callouts & live tract caliper indicators when head cell has room
  if (size >= 185) {
    ctx.save();
    ctx.font = `500 ${Math.max(8, Math.round(size * 0.032))}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(168, 202, 238, 0.38)';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('VELUM', geom.velumFlap[1].x - size * 0.05, geom.velumFlap[1].y - size * 0.045);
    ctx.fillText('HYOID', geom.hyoidBone[1].x + size * 0.015, geom.hyoidBone[1].y);
    ctx.fillText('GLOTTIS', geom.glottisRight.x + size * 0.05, geom.glottisRight.y);
    ctx.fillText('LIPS', geom.mouthExit.x + size * 0.015, geom.mouthExit.y - size * 0.055);
    ctx.fillText('C1-C6', geom.vertebrae[0][0].x - size * 0.095, geom.vertebrae[2][0].y);

    // Precision caliper circles on live tongue apex and active constriction segment
    ctx.strokeStyle = isAudible ? v.color : 'rgba(148, 179, 214, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(geom.tonguePeakMarker.x, geom.tonguePeakMarker.y, Math.max(2.5, size * 0.012), 0, Math.PI * 2);
    ctx.stroke();

    if (v.voicing > 0.08 || v.turbulenceEnergy > 0.03) {
      ctx.strokeStyle = '#ffb020';
      ctx.beginPath();
      ctx.arc(geom.constrictionMarker.x, geom.constrictionMarker.y, Math.max(2.0, size * 0.009), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Side Micro-HUD: Articulator levels (JAW/LIP/PRO/VEL) + 44-seg Tract Area Sparkline
  if (rect.w >= 250 && rect.h >= 185) {
    ctx.save();
    const barsX = rect.x + 12;
    const barsTopY = rect.y + 34;
    const barW = 28;
    const bars: Array<[string, number, string]> = [
      ['JAW', clamp(v.jawOpening / 1.2, 0, 1), '#00f0ff'],
      ['LIP', clamp(v.lipAperture / 1.5, 0, 1), v.color],
      ['PRO', clamp(v.lipProtrusion / 1.2, 0, 1), '#ffb020'],
      ['VEL', clamp(v.velum, 0, 1), '#00e5a0'],
    ];
    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    for (let b = 0; b < bars.length; b++) {
      const [label, normVal, col] = bars[b];
      const by = barsTopY + b * 13;
      ctx.fillStyle = 'rgba(127, 143, 168, 0.6)';
      ctx.fillText(label, barsX, by);
      ctx.fillStyle = 'rgba(148, 179, 214, 0.14)';
      ctx.fillRect(barsX + 20, by - 2, barW, 4);
      ctx.fillStyle = col;
      ctx.fillRect(barsX + 20, by - 2, barW * normVal, 4);
    }

    // 44-segment Tract Diameter Sparkline on bottom-right above footer
    const spW = Math.min(72, Math.round(rect.w * 0.20));
    const spH = 24;
    const spX = rect.x + rect.w - spW - 12;
    const spY = rect.y + rect.h - Math.max(30, rect.h * 0.145) - spH - 10;
    ctx.fillStyle = 'rgba(7, 11, 18, 0.72)';
    ctx.strokeStyle = 'rgba(148, 179, 214, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(spX, spY, spW, spH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 7px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(148, 179, 214, 0.55)';
    ctx.textBaseline = 'top';
    ctx.fillText('AREA[44]', spX + 4, spY + 2);

    ctx.beginPath();
    for (let s = 0; s < TRACT_SEGMENTS; s++) {
      const sx = spX + 4 + (s / (TRACT_SEGMENTS - 1)) * (spW - 8);
      const sy = spY + spH - 3 - clamp(v.diameters[s] / 3.4, 0, 1) * (spH - 11);
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = isAudible ? v.color : 'rgba(148, 179, 214, 0.45)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();
  }

  // 7. Manual Pink Trombone Target Crosshair when dragging inside this head
  if (state.manualIndicator && state.manualIndicator.voiceIndex === voiceIndex) {
    const ind = state.manualIndicator;
    ctx.save();
    ctx.strokeStyle = '#ffb020';
    ctx.shadowColor = '#ffb020';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ind.canvasX, ind.canvasY, 10, 0, Math.PI * 2);
    ctx.moveTo(ind.canvasX - 15, ind.canvasY);
    ctx.lineTo(ind.canvasX + 15, ind.canvasY);
    ctx.moveTo(ind.canvasX, ind.canvasY - 15);
    ctx.lineTo(ind.canvasX, ind.canvasY + 15);
    ctx.stroke();

    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#ffb020';
    ctx.shadowBlur = 0;
    ctx.fillText(
      `IDX ${ind.tongueIndex.toFixed(1)} · D ${ind.tongueDiameter.toFixed(2)}cm · ${ind.pitchHz.toFixed(0)}Hz`,
      Math.min(rect.x + rect.w - 170, Math.max(rect.x + 12, ind.canvasX + 14)),
      Math.max(rect.y + 28, ind.canvasY - 14),
    );
    ctx.restore();
  }

  // 8. Sub-head Telemetry Footer (Lyric word, ARPABET phoneme, MIDI note & Hz)
  ctx.globalAlpha = 1;
  const footerY = rect.y + rect.h - Math.max(30, rect.h * 0.145);
  ctx.fillStyle = 'rgba(5, 7, 11, 0.65)';
  ctx.fillRect(rect.x + 6, footerY - 4, rect.w - 12, rect.y + rect.h - footerY - 2);

  const noteStr = v.midiNote > 0 ? midiToNoteName(v.midiNote) : '—';
  const hzStr = v.voicing > 0.05 || v.pitchHz > 0 ? `${Math.round(v.pitchHz)}Hz` : '—';
  const phonemeStr = v.activePhoneme && v.activePhoneme !== 'SIL' ? `/${v.activePhoneme}/` : 'SIL';
  const wordStr = v.activeWord ? v.activeWord.toUpperCase() : '···';

  const padX = rect.x + 12;
  const compact = rect.w < 210;
  const fontBase = compact
    ? clamp(Math.round(rect.h * 0.06), 9, 12)
    : clamp(Math.round(rect.h * 0.048), 11, 16);

  ctx.textBaseline = 'middle';
  const midFooterY = footerY + (rect.y + rect.h - footerY - 4) * 0.5;

  // Left: Sung Word
  ctx.font = `600 ${fontBase}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = v.activeWord ? '#eef5ff' : 'rgba(127, 143, 168, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(wordStr, padX, midFooterY, rect.w * 0.36);

  // Center: Phoneme badge
  ctx.font = `700 ${Math.max(9, fontBase - 1)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = v.activePhoneme !== 'SIL' ? v.color : 'rgba(127, 143, 168, 0.5)';
  ctx.textAlign = 'center';
  ctx.fillText(phonemeStr, rect.x + rect.w * (compact ? 0.56 : 0.52), midFooterY);

  // Right: Pitch Note (+ Hz when space permits)
  ctx.font = `500 ${Math.max(9, fontBase - 2)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = v.voicing > 0.08 ? '#ffb020' : 'rgba(127, 143, 168, 0.6)';
  ctx.textAlign = 'right';
  ctx.fillText(compact ? noteStr : `${noteStr} · ${hzStr}`, rect.x + rect.w - 12, midFooterY);

  ctx.restore();
}

export function renderKaraokeBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  barY: number,
  barH: number,
  state: StageRenderState,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 19, 0.94)';
  ctx.fillRect(0, barY, width, barH);

  // Top hairline border + progress bar
  const progress =
    state.durationSamples > 0 ? clamp(state.samplePosition / state.durationSamples, 0, 1) : 0;
  ctx.fillStyle = 'rgba(148, 179, 214, 0.14)';
  ctx.fillRect(0, barY, width, 2);
  ctx.fillStyle = '#6ea8d9';
  ctx.fillRect(0, barY, width * progress, 2);

  // If no vocal tracks are active, render a clean Instrumental Ensemble footer
  let hasVocal = false;
  for (let i = 0; i < state.voiceCount; i++) {
    const tv = state.voices[i];
    if (tv && (!tv.instrument || tv.instrument === 'vocal')) {
      hasVocal = true;
      break;
    }
  }
  if (!hasVocal && state.voiceCount > 0) {
    const activeNotes: string[] = [];
    for (let i = 0; i < state.voiceCount; i++) {
      const tv = state.voices[i];
      if (tv && !tv.muted && tv.voicing > 0.08 && tv.midiNote > 0) {
        activeNotes.push(`${getInstrumentOption(tv.instrument).shortLabel} ${midiToNoteName(tv.midiNote)}`);
      }
    }
    const labelSize = clamp(Math.round(barH * 0.23), 12, 20);
    ctx.font = `600 ${labelSize}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = '#9ac7ee';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `INSTRUMENTAL ENSEMBLE · ${(state.songTitle ?? 'SCORE').toUpperCase()}`,
      width * 0.5,
      barY + barH * 0.40,
      Math.max(80, width - 24),
    );
    const subSize = clamp(Math.round(barH * 0.17), 10, 14);
    ctx.font = `500 ${subSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(168, 202, 238, 0.65)';
    ctx.fillText(
      activeNotes.length > 0 ? activeNotes.join('  ·  ') : 'READY TO PLAY',
      width * 0.5,
      barY + barH * 0.74,
      Math.max(80, width - 24),
    );
    ctx.restore();
    return;
  }

  // Find active lyric event
  let activeEvent: LyricWordEvent | null = null;
  for (let i = 0; i < state.lyricEvents.length; i++) {
    const ev = state.lyricEvents[i];
    if (state.samplePosition >= ev.startSample && state.samplePosition <= ev.endSample) {
      activeEvent = ev;
      break;
    }
    if (state.samplePosition < ev.startSample) {
      // Show upcoming phrase between phrases
      activeEvent = i > 0 && state.samplePosition - state.lyricEvents[i - 1].endSample < state.sampleRate * 0.6
        ? state.lyricEvents[i - 1]
        : ev;
      break;
    }
  }
  if (!activeEvent && state.lyricEvents.length > 0) {
    activeEvent = state.lyricEvents[state.lyricEvents.length - 1];
  }

  const phraseIdx = activeEvent ? activeEvent.phraseIndex : 0;
  const activeWordIdx =
    activeEvent &&
    state.samplePosition >= activeEvent.startSample &&
    state.samplePosition <= activeEvent.endSample
      ? activeEvent.wordIndexInPhrase
      : -1;

  const words = state.phrases[phraseIdx] ?? [];
  const nextPhraseWords = state.phrases[phraseIdx + 1] ?? [];

  let mainFontSize = clamp(Math.round(barH * 0.31), 15, 28);
  ctx.font = `600 ${mainFontSize}px "Space Grotesk", sans-serif`;
  ctx.textBaseline = 'middle';

  let gap = Math.round(mainFontSize * 0.55);
  let widths = words.map((w) => ctx.measureText(w).width);
  let totalW = widths.reduce((acc, w) => acc + w, 0) + Math.max(0, words.length - 1) * gap;
  const maxLineW = Math.max(80, width - 24);
  if (totalW > maxLineW && totalW > 0) {
    mainFontSize = clamp(Math.floor(mainFontSize * (maxLineW / totalW)), 11, mainFontSize);
    ctx.font = `600 ${mainFontSize}px "Space Grotesk", sans-serif`;
    gap = Math.round(mainFontSize * 0.5);
    widths = words.map((w) => ctx.measureText(w).width);
    totalW = widths.reduce((acc, w) => acc + w, 0) + Math.max(0, words.length - 1) * gap;
  }
  let cursorX = Math.max(12, (width - totalW) * 0.5);
  const textY = nextPhraseWords.length > 0 ? barY + barH * 0.42 : barY + barH * 0.52;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const isActive = i === activeWordIdx;
    const isPast = activeWordIdx >= 0 && i < activeWordIdx;

    if (isActive) {
      ctx.save();
      ctx.fillStyle = '#9ac7ee';
      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
      ctx.fillText(word, cursorX, textY);
      ctx.restore();
    } else {
      ctx.fillStyle = isPast ? 'rgba(230, 237, 247, 0.85)' : 'rgba(127, 143, 168, 0.58)';
      ctx.textAlign = 'left';
      ctx.fillText(word, cursorX, textY);
    }
    cursorX += widths[i] + gap;
  }

  if (nextPhraseWords.length > 0) {
    const subSize = clamp(Math.round(barH * 0.17), 10, 15);
    ctx.font = `400 ${subSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(127, 143, 168, 0.45)';
    ctx.textAlign = 'center';
    ctx.fillText(nextPhraseWords.join(' '), width * 0.5, barY + barH * 0.77, Math.max(60, width - 24));
  }

  ctx.restore();
}

export function renderStageFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: StageRenderState,
): void {
  ctx.save();
  ctx.fillStyle = '#05070a';
  ctx.fillRect(0, 0, width, height);

  // Subtle radial stage glow
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    10,
    width * 0.5,
    height * 0.45,
    Math.max(width, height) * 0.65,
  );
  grad.addColorStop(0, 'rgba(0, 240, 255, 0.045)');
  grad.addColorStop(0.55, 'rgba(255, 46, 147, 0.015)');
  grad.addColorStop(1, 'rgba(5, 7, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const count = clamp(state.voiceCount, 1, 6);
  const { rects, lyricBarY, lyricBarH } = computeHeadGridRects(width, height, count);

  let anySolo = false;
  for (let i = 0; i < count; i++) {
    if (state.voices[i]?.solo) {
      anySolo = true;
      break;
    }
  }

  for (let i = 0; i < count; i++) {
    const v = state.voices[i];
    if (v && rects[i]) {
      renderVoiceHead(ctx, rects[i], v, i, anySolo, state);
    }
  }

  renderKaraokeBar(ctx, width, lyricBarY, lyricBarH, state);

  if (state.forExport) {
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(230, 237, 247, 0.35)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('VOCALWIRE · 48kHz ARTICULATORY CHOIR ENGINE', width - 24, 18);
  }

  ctx.restore();
}

export function renderStage3DHudOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: StageRenderState,
  anchors: BustScreenAnchor[],
): void {
  ctx.save();
  const lyricBarH = Math.max(66, Math.round(height * 0.125));
  const lyricBarY = height - lyricBarH;
  const stageH = lyricBarY;

  // Subtle top/bottom vignette framing over the 3D WebGL stage
  const topVignette = ctx.createLinearGradient(0, 0, 0, Math.min(84, stageH * 0.22));
  topVignette.addColorStop(0, 'rgba(5, 7, 10, 0.58)');
  topVignette.addColorStop(1, 'rgba(5, 7, 10, 0)');
  ctx.fillStyle = topVignette;
  ctx.fillRect(0, 0, width, Math.min(84, stageH * 0.22));

  const botVignetteH = Math.min(92, stageH * 0.24);
  const botVignette = ctx.createLinearGradient(0, lyricBarY - botVignetteH, 0, lyricBarY);
  botVignette.addColorStop(0, 'rgba(5, 7, 10, 0)');
  botVignette.addColorStop(1, 'rgba(5, 7, 10, 0.72)');
  ctx.fillStyle = botVignette;
  ctx.fillRect(0, lyricBarY - botVignetteH, width, botVignetteH);

  const count = clamp(state.voiceCount, 1, 6);
  let anySolo = false;
  for (let i = 0; i < count; i++) {
    if (state.voices[i]?.solo) {
      anySolo = true;
      break;
    }
  }

  // Per-singer floating pedestal HUD pills
  const compact = width < 640;
  const gapX = compact ? 4 : 8;
  const marginX = compact ? 6 : 10;
  const maxSlotW = Math.max(
    46,
    Math.floor((width - marginX * 2 - gapX * Math.max(0, count - 1)) / Math.max(1, count)),
  );
  const desiredW = clamp(Math.round((width / Math.max(2, count)) * 0.78), compact ? 52 : 124, 232);
  const badgeW = Math.min(desiredW, maxSlotW);
  const badgeH = width >= 1200 ? 48 : compact ? 36 : 40;
  const fontPrimary = clamp(Math.round(badgeH * 0.27), 9, 14);
  const fontSecondary = clamp(Math.round(badgeH * 0.24), 8, 12);

  const visiblePills: Array<{
    voiceIndex: number;
    v: VoiceTelemetry;
    anchor: BustScreenAnchor;
    x: number;
    y: number;
  }> = [];

  for (let i = 0; i < count; i++) {
    const v = state.voices[i];
    const anchor = anchors.find((a) => a.voiceIndex === i);
    if (!v || !anchor) continue;
    visiblePills.push({
      voiceIndex: i,
      v,
      anchor,
      x: clamp(anchor.bottomX - badgeW * 0.5, marginX, Math.max(marginX, width - badgeW - marginX)),
      y: clamp(anchor.bottomY + 6, 16, Math.max(16, lyricBarY - badgeH - 8)),
    });
  }

  // Sort left-to-right and run 2-pass de-overlap clamp so pills never collide
  visiblePills.sort((a, b) => a.x - b.x);
  for (let i = 1; i < visiblePills.length; i++) {
    const minX = visiblePills[i - 1].x + badgeW + gapX;
    if (visiblePills[i].x < minX) {
      visiblePills[i].x = minX;
    }
  }
  const maxRightX = Math.max(marginX, width - marginX - badgeW);
  for (let i = visiblePills.length - 1; i >= 0; i--) {
    if (visiblePills[i].x > maxRightX) {
      visiblePills[i].x = maxRightX;
    }
    if (i > 0) {
      const maxPrevX = visiblePills[i].x - badgeW - gapX;
      if (visiblePills[i - 1].x > maxPrevX) {
        visiblePills[i - 1].x = Math.max(marginX, maxPrevX);
      }
    }
  }

  for (const pill of visiblePills) {
    const { v, x: pillX, y: pillY } = pill;
    const isAudible = !v.muted && (!anySolo || v.solo);

    ctx.save();
    ctx.globalAlpha = isAudible ? 1 : 0.45;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, badgeW, badgeH, 8);
    ctx.fillStyle = 'rgba(7, 11, 18, 0.80)';
    ctx.fill();
    ctx.lineWidth = v.solo ? 1.5 : 1;
    ctx.strokeStyle = v.solo
      ? v.color
      : isAudible
        ? 'rgba(148, 179, 214, 0.22)'
        : 'rgba(148, 179, 214, 0.10)';
    ctx.stroke();

    // Clip contents cleanly inside pill bounds
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, badgeW, badgeH, 8);
    ctx.clip();

    // Accent bar on top edge
    ctx.fillStyle = v.color;
    ctx.globalAlpha = isAudible ? 0.78 : 0.28;
    ctx.fillRect(pillX + 6, pillY + 1, Math.max(4, badgeW - 12), 2);
    ctx.globalAlpha = isAudible ? 1 : 0.45;

    const isInstPill = Boolean(v.instrument && v.instrument !== 'vocal');
    const instBadge = isInstPill ? getInstrumentOption(v.instrument).shortLabel : '';
    const noteStr = v.midiNote > 0 ? midiToNoteName(v.midiNote) : '—';
    const hzStr = v.voicing > 0.05 || v.pitchHz > 0 ? `${Math.round(v.pitchHz)}Hz` : '—';
    const phonemeStr = isInstPill ? instBadge : v.activePhoneme && v.activePhoneme !== 'SIL' ? `/${v.activePhoneme}/` : 'SIL';
    const wordStr = isInstPill ? getInstrumentOption(v.instrument).label.split(' ')[0].toUpperCase() : v.activeWord ? v.activeWord.toUpperCase() : '···';

    const row1Y = pillY + badgeH * 0.34;
    const row2Y = pillY + badgeH * 0.72;
    ctx.textBaseline = 'middle';

    if (badgeW < 105) {
      const padIn = 6;
      const shortRole = v.role.slice(0, 4);
      ctx.font = `700 ${fontSecondary}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isAudible ? v.color : 'rgba(127, 143, 168, 0.65)';
      ctx.textAlign = 'left';
      ctx.fillText(shortRole, pillX + padIn, row1Y, badgeW * 0.52);

      ctx.font = `500 ${fontSecondary}px "JetBrains Mono", monospace`;
      ctx.fillStyle = v.voicing > 0.08 ? '#ddb272' : 'rgba(127, 143, 168, 0.7)';
      ctx.textAlign = 'right';
      ctx.fillText(noteStr, pillX + badgeW - padIn, row1Y, badgeW * 0.42);

      if (badgeW >= 82) {
        ctx.font = `600 ${fontPrimary}px "Space Grotesk", sans-serif`;
        ctx.fillStyle = v.activeWord ? '#eef5ff' : 'rgba(127, 143, 168, 0.55)';
        ctx.textAlign = 'left';
        ctx.fillText(wordStr, pillX + padIn, row2Y, badgeW * 0.48);

        ctx.font = `700 ${fontSecondary}px "JetBrains Mono", monospace`;
        ctx.fillStyle = v.activePhoneme !== 'SIL' ? v.color : 'rgba(127, 143, 168, 0.55)';
        ctx.textAlign = 'right';
        ctx.fillText(phonemeStr, pillX + badgeW - padIn, row2Y, badgeW * 0.44);
      } else {
        ctx.font = `700 ${fontSecondary}px "JetBrains Mono", monospace`;
        ctx.fillStyle = v.activePhoneme !== 'SIL' ? v.color : 'rgba(127, 143, 168, 0.55)';
        ctx.textAlign = 'center';
        ctx.fillText(phonemeStr, pillX + badgeW * 0.5, row2Y, badgeW - padIn * 2);
      }
    } else {
      // Top-left: Role & tract scale
      ctx.font = `700 ${fontSecondary}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isAudible ? v.color : 'rgba(127, 143, 168, 0.65)';
      ctx.textAlign = 'left';
      ctx.fillText(`${v.role} ${v.tractLengthScale.toFixed(2)}x`, pillX + 9, row1Y);

      // Top-right: Note & Hz
      ctx.font = `500 ${fontSecondary}px "JetBrains Mono", monospace`;
      ctx.fillStyle = v.voicing > 0.08 ? '#ddb272' : 'rgba(127, 143, 168, 0.7)';
      ctx.textAlign = 'right';
      ctx.fillText(`${noteStr}·${hzStr}`, pillX + badgeW - 9, row1Y);

      // Bottom-left: Sung word
      ctx.font = `600 ${fontPrimary}px "Space Grotesk", sans-serif`;
      ctx.fillStyle = v.activeWord ? '#eef5ff' : 'rgba(127, 143, 168, 0.55)';
      ctx.textAlign = 'left';
      ctx.fillText(wordStr, pillX + 9, row2Y, badgeW * 0.55);

      // Bottom-right: Phoneme chip
      ctx.font = `700 ${fontSecondary}px "JetBrains Mono", monospace`;
      ctx.fillStyle = v.activePhoneme !== 'SIL' ? v.color : 'rgba(127, 143, 168, 0.55)';
      ctx.textAlign = 'right';
      ctx.fillText(phonemeStr, pillX + badgeW - 9, row2Y);
    }

    ctx.restore();
  }

  // Manual Pink Trombone crosshair reticle when dragging a 3D bust while paused
  if (state.manualIndicator && state.manualIndicator.voiceIndex >= 0) {
    const ind = state.manualIndicator;
    ctx.save();
    ctx.strokeStyle = '#ddb272';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ind.canvasX, ind.canvasY, 10, 0, Math.PI * 2);
    ctx.moveTo(ind.canvasX - 15, ind.canvasY);
    ctx.lineTo(ind.canvasX + 15, ind.canvasY);
    ctx.moveTo(ind.canvasX, ind.canvasY - 15);
    ctx.lineTo(ind.canvasX, ind.canvasY + 15);
    ctx.stroke();

    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#ddb272';
    ctx.textAlign = 'left';
    ctx.fillText(
      `IDX ${ind.tongueIndex.toFixed(1)} · D ${ind.tongueDiameter.toFixed(2)}cm · ${ind.pitchHz.toFixed(0)}Hz`,
      clamp(ind.canvasX + 14, 12, width - 210),
      clamp(ind.canvasY - 16, 18, stageH - 12),
    );
    ctx.restore();
  }

  renderKaraokeBar(ctx, width, lyricBarY, lyricBarH, state);

  if (state.forExport) {
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(230, 237, 247, 0.35)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('VOCALWIRE · 48kHz ARTICULATORY CHOIR ENGINE', width - 24, 18);
  }

  ctx.restore();
}
