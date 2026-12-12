import {
  LyricWordEvent,
  NOSE_SEGMENTS,
  TRACT_SEGMENTS,
  VoiceTelemetry,
  clamp,
} from '../dsp/types';
import { midiToNoteName } from '../sequencer/ChoirScheduler';
import { HeadCellRect, Point2D, computeSagittalGeometry } from './anatomyGeometry';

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

function strokeSmoothSpline(ctx: CanvasRenderingContext2D, pts: Point2D[]): void {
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
  ctx.stroke();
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

function renderVoiceHead(
  ctx: CanvasRenderingContext2D,
  rect: HeadCellRect,
  v: VoiceTelemetry,
  voiceIndex: number,
  anySolo: boolean,
  state: StageRenderState,
): void {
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

  // Faint anatomical reticle circle behind cranium
  ctx.beginPath();
  ctx.arc(geom.cx, geom.cy - size * 0.04, size * 0.39, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(148, 179, 214, 0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 1. Acoustic Pressure Heatmap inside Oral & Nasal Cavities
  const pScale = 1.15;
  renderAirwayHeatmap(ctx, geom.upperWall, geom.lowerWall, v.pressures, TRACT_SEGMENTS, pScale);
  if (v.velum > 0.07) {
    renderAirwayHeatmap(ctx, geom.noseRoof, geom.noseFloor, v.nosePressures, NOSE_SEGMENTS, pScale * 1.4);
  }

  // 2. Standing Wave Oscilloscope Midline Ribbon pulsing with glottal energy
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
  ctx.beginPath();
  ctx.moveTo(geom.glottisLeft.x, geom.glottisLeft.y);
  ctx.lineTo(geom.glottisRight.x, geom.glottisRight.y);
  ctx.strokeStyle = glottisGlow > 0.2 ? '#ff2e93' : 'rgba(148, 179, 214, 0.4)';
  ctx.shadowColor = '#ff2e93';
  ctx.shadowBlur = glottisGlow * 14;
  ctx.lineWidth = Math.max(2.2, size * (0.008 + glottisGlow * 0.009));
  ctx.stroke();
  ctx.restore();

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
  const fontBase = clamp(Math.round(rect.h * 0.048), 11, 16);

  ctx.textBaseline = 'middle';
  const midFooterY = footerY + (rect.y + rect.h - footerY - 4) * 0.5;

  // Left: Sung Word
  ctx.font = `600 ${fontBase}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = v.activeWord ? '#eef5ff' : 'rgba(127, 143, 168, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(wordStr, padX, midFooterY);

  // Center: Phoneme badge
  ctx.font = `700 ${Math.max(10, fontBase - 1)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = v.activePhoneme !== 'SIL' ? v.color : 'rgba(127, 143, 168, 0.5)';
  ctx.textAlign = 'center';
  ctx.fillText(phonemeStr, rect.x + rect.w * 0.52, midFooterY);

  // Right: Pitch Note + Hz
  ctx.font = `500 ${Math.max(10, fontBase - 2)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = v.voicing > 0.08 ? '#ffb020' : 'rgba(127, 143, 168, 0.6)';
  ctx.textAlign = 'right';
  ctx.fillText(`${noteStr} · ${hzStr}`, rect.x + rect.w - 12, midFooterY);

  ctx.restore();
}

function renderKaraokeBar(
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
  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(0, barY, width * progress, 2);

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

  const mainFontSize = clamp(Math.round(barH * 0.31), 15, 28);
  ctx.font = `600 ${mainFontSize}px "Space Grotesk", sans-serif`;
  ctx.textBaseline = 'middle';

  const gap = Math.round(mainFontSize * 0.55);
  const widths = words.map((w) => ctx.measureText(w).width);
  const totalW = widths.reduce((acc, w) => acc + w, 0) + Math.max(0, words.length - 1) * gap;
  let cursorX = (width - totalW) * 0.5;
  const textY = nextPhraseWords.length > 0 ? barY + barH * 0.42 : barY + barH * 0.52;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const isActive = i === activeWordIdx;
    const isPast = activeWordIdx >= 0 && i < activeWordIdx;

    if (isActive) {
      ctx.save();
      ctx.fillStyle = '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 14;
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
    ctx.fillText(nextPhraseWords.join(' '), width * 0.5, barY + barH * 0.77);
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
