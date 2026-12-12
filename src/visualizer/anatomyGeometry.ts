import { NOSE_SEGMENTS, TRACT_SEGMENTS, VoiceTelemetry, clamp } from '../dsp/types';

export interface Point2D {
  x: number;
  y: number;
}

export interface HeadCellRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SagittalGeometry {
  upperWall: Point2D[];
  lowerWall: Point2D[];
  midline: Point2D[];
  noseRoof: Point2D[];
  noseFloor: Point2D[];
  noseMidline: Point2D[];
  skullOutline: Point2D[];
  jawOutline: Point2D[];
  hingePoint: Point2D;
  glottisLeft: Point2D;
  glottisRight: Point2D;
  velumFlap: Point2D[];
  tractScale: number;
  cx: number;
  cy: number;
  size: number;
}

// Precomputed normalized sagittal centerline anchors (0 = glottis, 43 = lips)
function sampleOralCenterline(i: number, lipProtrusion: number): { x: number; y: number; tx: number; ty: number } {
  const t = i / (TRACT_SEGMENTS - 1); // [0..1]
  let x: number;
  let y: number;

  if (t < 0.36) {
    // Pharynx rising from larynx (0.39, 0.77) to velopharynx (0.41, 0.45)
    const u = t / 0.36;
    x = 0.385 + Math.sin(u * Math.PI * 0.5) * 0.035;
    y = 0.77 - u * 0.32;
  } else if (t < 0.84) {
    // Oral curve sweeping forward over palatal arch to alveolar ridge
    const u = (t - 0.36) / 0.48;
    const arch = Math.sin(u * Math.PI);
    x = 0.42 + u * 0.32;
    y = 0.45 - arch * 0.065 + u * 0.03;
  } else {
    // Lips (0.74 -> 0.80 + lipProtrusion)
    const u = (t - 0.84) / 0.16;
    x = 0.74 + u * (0.055 + lipProtrusion * 0.032);
    y = 0.48 + u * 0.015;
  }

  return { x, y, tx: 0, ty: 0 };
}

function sampleNasalCenterline(j: number): { x: number; y: number } {
  const u = j / (NOSE_SEGMENTS - 1);
  // Branches off velopharynx (0.43, 0.43) up across nasal vault to nostril (0.77, 0.41)
  const arch = Math.sin(u * Math.PI);
  const x = 0.43 + u * 0.335;
  const y = 0.42 - arch * 0.115 - u * 0.01;
  return { x, y };
}

export function computeSagittalGeometry(
  rect: HeadCellRect,
  telemetry: VoiceTelemetry,
): SagittalGeometry {
  // Reserve bottom strip for label telemetry
  const drawH = rect.h * 0.84;
  const size = Math.min(rect.w * 0.92, drawH * 0.96);
  const ox = rect.x + (rect.w - size) * 0.5;
  const oy = rect.y + (drawH - size) * 0.5 + rect.h * 0.02;

  const toCanvas = (nx: number, ny: number): Point2D => ({
    x: ox + nx * size,
    y: oy + ny * size,
  });

  // Base oral centerline points in normalized [0..1] space
  const basePts: Point2D[] = new Array(TRACT_SEGMENTS);
  for (let i = 0; i < TRACT_SEGMENTS; i++) {
    const p = sampleOralCenterline(i, telemetry.lipProtrusion);
    basePts[i] = { x: p.x, y: p.y };
  }

  const upperWall: Point2D[] = new Array(TRACT_SEGMENTS);
  const lowerWall: Point2D[] = new Array(TRACT_SEGMENTS);
  const midline: Point2D[] = new Array(TRACT_SEGMENTS);

  const diamToNorm = 0.033;
  const jawRot = clamp(telemetry.jawOpening, 0.05, 1.2) * 0.055;

  for (let i = 0; i < TRACT_SEGMENTS; i++) {
    const prev = basePts[Math.max(0, i - 1)];
    const next = basePts[Math.min(TRACT_SEGMENTS - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Outward (posterior/palatal) normal = (-dy, dx) for our upward-then-rightward curve!
    // Check: pharynx goes up (dx=0, dy=-1) -> (-dy, dx) = (1, 0) = right/anterior! Wait:
    // We want upper/posterior wall to stay on BACK of throat & ROOF of palate:
    // Along pharynx (upward: dx≈0, dy<0), posterior is LEFT (-1, 0) = (dy, -dx)!
    // Along palate (rightward: dx>0, dy≈0), roof is UP (0, -1) = (dy, -dx)!
    const nx = dy / len;
    const ny = -dx / len;

    const diam = clamp(telemetry.diameters[i] || 1.2, 0.02, 3.6) * diamToNorm;
    const c = basePts[i];

    // Anchor back/roof wall anatomically, with velum droop around i=15..20 when velum opens
    let roofOffset = 0.024;
    if (i >= 14 && i <= 21) {
      const vWeight = Math.sin(((i - 14) / 7) * Math.PI);
      roofOffset += telemetry.velum * 0.035 * vWeight;
    } else if (i >= 39) {
      // Upper lip rises slightly with wide lip aperture
      roofOffset += diam * 0.35;
    }

    const ux = c.x + nx * roofOffset;
    const uy = c.y + ny * roofOffset;

    // Lower/tongue/lip wall moves opposite the outward normal by exact live waveguide diameter
    const jawDrop = i >= 22 ? jawRot * ((i - 22) / 21) : 0;
    const lx = ux - nx * diam;
    const ly = uy - ny * diam + jawDrop * 0.32;

    upperWall[i] = toCanvas(ux, uy);
    lowerWall[i] = toCanvas(lx, ly);
    midline[i] = toCanvas((ux + lx) * 0.5, (uy + ly) * 0.5);
  }

  // Velum flap curve from hard palate rear (i=21) toward posterior pharyngeal wall (i=15)
  const velumDrop = clamp(telemetry.velum, 0.01, 0.9) * 0.055;
  const velumFlap: Point2D[] = [
    toCanvas(0.505, 0.388),
    toCanvas(0.455, 0.398 + velumDrop * 0.45),
    toCanvas(0.415 - velumDrop * 0.15, 0.422 + velumDrop),
  ];

  // Nasal cavity roof & floor from live 28-segment noseDiameters
  const noseBase: Point2D[] = new Array(NOSE_SEGMENTS);
  for (let j = 0; j < NOSE_SEGMENTS; j++) {
    const p = sampleNasalCenterline(j);
    noseBase[j] = { x: p.x, y: p.y };
  }

  const noseRoof: Point2D[] = new Array(NOSE_SEGMENTS);
  const noseFloor: Point2D[] = new Array(NOSE_SEGMENTS);
  const noseMidline: Point2D[] = new Array(NOSE_SEGMENTS);
  const noseScale = 0.024;

  for (let j = 0; j < NOSE_SEGMENTS; j++) {
    const prev = noseBase[Math.max(0, j - 1)];
    const next = noseBase[Math.min(NOSE_SEGMENTS - 1, j + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len;
    const ny = -dx / len;
    const nd = clamp(telemetry.noseDiameters[j] || 0.5, 0.02, 2.2) * noseScale;
    const c = noseBase[j];

    const fx = c.x - nx * 0.012;
    const fy = c.y - ny * 0.012;
    const rx = fx + nx * nd;
    const ry = fy + ny * nd;

    noseFloor[j] = toCanvas(fx, fy);
    noseRoof[j] = toCanvas(rx, ry);
    noseMidline[j] = toCanvas((fx + rx) * 0.5, (fy + ry) * 0.5);
  }

  // Stylized head silhouette (cranium, brow, nose, upper lip, back of head & neck)
  const noseTipX = 0.835;
  const upperLipPt = upperWall[TRACT_SEGMENTS - 1];
  const skullOutline: Point2D[] = [
    toCanvas(0.32, 0.86), // back neck base
    toCanvas(0.28, 0.68), // nape
    toCanvas(0.20, 0.50), // occiput
    toCanvas(0.21, 0.30), // posterior parietal
    toCanvas(0.34, 0.14), // crown back
    toCanvas(0.55, 0.11), // vertex
    toCanvas(0.71, 0.17), // forehead
    toCanvas(0.76, 0.27), // brow ridge
    toCanvas(0.765, 0.31), // nasal bridge
    toCanvas(noseTipX, 0.405), // nose tip
    toCanvas(0.785, 0.435), // philtrum base
    { x: upperLipPt.x + size * 0.018, y: upperLipPt.y - size * 0.006 },
  ];

  // Articulated lower jaw & chin hinged near TMJ (0.46, 0.47)
  const hingeNorm: Point2D = { x: 0.46, y: 0.47 };
  const hingePoint = toCanvas(hingeNorm.x, hingeNorm.y);
  const lowerLipPt = lowerWall[TRACT_SEGMENTS - 1];
  const chinAngle = clamp(telemetry.jawOpening, 0.05, 1.2) * 0.21;
  const rotateAroundHinge = (nx: number, ny: number): Point2D => {
    const rx = nx - hingeNorm.x;
    const ry = ny - hingeNorm.y;
    const cosA = Math.cos(chinAngle);
    const sinA = Math.sin(chinAngle);
    return toCanvas(hingeNorm.x + rx * cosA - ry * sinA, hingeNorm.y + rx * sinA + ry * cosA);
  };

  const jawOutline: Point2D[] = [
    { x: lowerLipPt.x + size * 0.016, y: lowerLipPt.y + size * 0.008 },
    rotateAroundHinge(0.785, 0.59), // lower lip base
    rotateAroundHinge(0.79, 0.66), // chin apex
    rotateAroundHinge(0.72, 0.70), // submental curve
    rotateAroundHinge(0.56, 0.69), // mandible body
    toCanvas(0.49, 0.73), // anterior neck / thyroid cartilage
    toCanvas(0.495, 0.86), // front neck base
  ];

  const glottisLeft = toCanvas(basePts[0].x - 0.028, basePts[0].y);
  const glottisRight = toCanvas(basePts[0].x + 0.028, basePts[0].y);

  return {
    upperWall,
    lowerWall,
    midline,
    noseRoof,
    noseFloor,
    noseMidline,
    skullOutline,
    jawOutline,
    hingePoint,
    glottisLeft,
    glottisRight,
    velumFlap,
    tractScale: telemetry.tractLengthScale,
    cx: ox + size * 0.5,
    cy: oy + size * 0.5,
    size,
  };
}

/**
 * Inverse-map a canvas pointer coordinate inside a head cell into manual Pink Trombone
 * articulatory targets (tongueIndex, tongueDiameter, lipAperture, pitchHz).
 */
export function hitTestVocalTract(
  rect: HeadCellRect,
  px: number,
  py: number,
  basePitchHz = 146.83,
): {
  tongueIndex: number;
  tongueDiameter: number;
  lipAperture: number;
  pitchHz: number;
  normX: number;
  normY: number;
} {
  const drawH = rect.h * 0.84;
  const size = Math.min(rect.w * 0.92, drawH * 0.96);
  const ox = rect.x + (rect.w - size) * 0.5;
  const oy = rect.y + (drawH - size) * 0.5 + rect.h * 0.02;

  const nx = clamp((px - ox) / Math.max(size, 1), 0.05, 0.95);
  const ny = clamp((py - oy) / Math.max(size, 1), 0.05, 0.95);

  // Horizontal across oral cavity maps pharynx (12) -> lips (38)
  const tongueIndex = clamp(12.0 + ((nx - 0.35) / 0.45) * 26.0, 12.0, 38.0);
  // Vertical inside mouth cavity maps constriction (0.35) -> wide open (2.4)
  const tongueDiameter = clamp(0.32 + ((ny - 0.36) / 0.34) * 2.1, 0.3, 2.5);
  // Lip aperture opens wider when pointer is lower/forward
  const lipAperture =
    nx > 0.72
      ? clamp(0.2 + ((ny - 0.42) / 0.24) * 1.8, 0.15, 2.1)
      : clamp(0.65 + ((ny - 0.36) / 0.34) * 1.1, 0.35, 1.9);

  // Gentle pitch expression mapped from lower throat / vertical extreme while keeping musical base
  const pitchOffsetSemis = clamp((0.52 - ny) * 14.0, -7, 7);
  const pitchHz = clamp(basePitchHz * Math.pow(2, pitchOffsetSemis / 12), 65, 520);

  return {
    tongueIndex,
    tongueDiameter,
    lipAperture,
    pitchHz,
    normX: nx,
    normY: ny,
  };
}
