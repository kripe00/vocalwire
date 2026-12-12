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
  headFillPoly: Point2D[];
  innerCranium: Point2D[];
  brainSulci: Point2D[][];
  eyeSocket: Point2D[];
  eyeIris: Point2D[];
  earOutline: Point2D[];
  earInner: Point2D[];
  frontalSinus: Point2D[];
  turbinates: Point2D[][];
  vertebrae: Point2D[][];
  hardPalatePoly: Point2D[];
  velumBody: Point2D[];
  tongueBody: Point2D[];
  tongueFibers: Point2D[][];
  upperTooth: Point2D[];
  lowerTooth: Point2D[];
  upperLipBody: Point2D[];
  lowerLipBody: Point2D[];
  epiglottis: Point2D[];
  larynxCartilage: Point2D[];
  tracheaRings: Array<[Point2D, Point2D]>;
  cerebellumOutline: Point2D[];
  cerebellumFolia: Point2D[][];
  brainstemOutline: Point2D[];
  spinalCordPath: Point2D[];
  vertebraProcesses: Point2D[][];
  intervertebralDiscs: Point2D[][];
  sphenoidSinus: Point2D[];
  mandibleBone: Point2D[];
  hyoidBone: Point2D[];
  cricoidCartilage: Point2D[];
  esophagusPath: Point2D[];
  waveguideRibs: Array<[Point2D, Point2D]>;
  constrictionMarker: Point2D;
  tonguePeakMarker: Point2D;
  oralStreamline: Point2D[];
  nasalStreamline: Point2D[];
  hingePoint: Point2D;
  glottisLeft: Point2D;
  glottisRight: Point2D;
  mouthExit: Point2D;
  velumFlap: Point2D[];
  tractScale: number;
  cx: number;
  cy: number;
  size: number;
}

// Precomputed normalized sagittal centerline anchors (0 = glottis, 43 = lips)
function sampleOralCenterline(
  i: number,
  lipProtrusion: number,
): { x: number; y: number; tx: number; ty: number } {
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
    // Posterior/palatal outward normal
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

  // Velum flap curve & fleshy soft palate + uvula teardrop
  const velumDrop = clamp(telemetry.velum, 0.01, 0.9) * 0.055;
  const velumFlap: Point2D[] = [
    toCanvas(0.505, 0.388),
    toCanvas(0.455, 0.398 + velumDrop * 0.45),
    toCanvas(0.415 - velumDrop * 0.15, 0.422 + velumDrop),
  ];

  const velumBody: Point2D[] = [
    toCanvas(0.512, 0.376),
    toCanvas(0.505, 0.392),
    toCanvas(0.460, 0.402 + velumDrop * 0.45),
    toCanvas(0.418 - velumDrop * 0.12, 0.428 + velumDrop),
    toCanvas(0.408 - velumDrop * 0.16, 0.418 + velumDrop),
    toCanvas(0.422 - velumDrop * 0.10, 0.402 + velumDrop * 0.72),
    toCanvas(0.464, 0.384 + velumDrop * 0.3),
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

  // Nasal turbinates (superior & inferior conchae inside nasal vault)
  const turbinates: Point2D[][] = [[], []];
  for (let j = 6; j <= 21; j++) {
    const t = (j - 6) / 15;
    const arch = Math.sin(t * Math.PI);
    const base = noseMidline[j];
    turbinates[0].push({ x: base.x, y: base.y - size * 0.011 * arch });
    turbinates[1].push({ x: base.x, y: base.y + size * 0.008 * arch });
  }

  // Hard palate bony maxilla wedge between nasal floor & oral roof
  const hardPalatePoly: Point2D[] = [];
  for (let j = 6; j <= 25; j += 2) {
    hardPalatePoly.push(noseFloor[j]);
  }
  for (let i = 36; i >= 22; i -= 2) {
    hardPalatePoly.push(upperWall[i]);
  }

  // Refined human sagittal silhouette (cranium, brow, nose, philtrum, upper lip, nape)
  const noseTipX = 0.842;
  const upperLipPt = upperWall[TRACT_SEGMENTS - 1];
  const skullOutline: Point2D[] = [
    toCanvas(0.255, 0.87), // back neck base
    toCanvas(0.235, 0.70), // nape
    toCanvas(0.185, 0.53), // occipital curve
    toCanvas(0.175, 0.36), // back cranium
    toCanvas(0.245, 0.21), // posterior parietal
    toCanvas(0.39, 0.115), // crown back
    toCanvas(0.56, 0.105), // vertex
    toCanvas(0.70, 0.16), // forehead
    toCanvas(0.755, 0.255), // glabella / brow ridge
    toCanvas(0.762, 0.308), // nasal bridge
    toCanvas(noseTipX, 0.402), // nose tip
    toCanvas(0.818, 0.428), // columella / nostril base
    toCanvas(0.785, 0.442), // philtrum
    { x: upperLipPt.x + size * 0.022, y: upperLipPt.y - size * 0.004 },
  ];

  // Articulated lower jaw & chin hinged near TMJ (0.46, 0.47)
  const hingeNorm: Point2D = { x: 0.46, y: 0.47 };
  const hingePoint = toCanvas(hingeNorm.x, hingeNorm.y);
  const lowerLipPt = lowerWall[TRACT_SEGMENTS - 1];
  const chinAngle = clamp(telemetry.jawOpening, 0.05, 1.2) * 0.21;
  const rotateNormAroundHinge = (nx: number, ny: number): Point2D => {
    const rx = nx - hingeNorm.x;
    const ry = ny - hingeNorm.y;
    const cosA = Math.cos(chinAngle);
    const sinA = Math.sin(chinAngle);
    return toCanvas(hingeNorm.x + rx * cosA - ry * sinA, hingeNorm.y + rx * sinA + ry * cosA);
  };

  const jawOutline: Point2D[] = [
    { x: lowerLipPt.x + size * 0.020, y: lowerLipPt.y + size * 0.008 },
    rotateNormAroundHinge(0.782, 0.585), // labiomental groove
    rotateNormAroundHinge(0.802, 0.648), // chin apex
    rotateNormAroundHinge(0.750, 0.692), // chin underside
    rotateNormAroundHinge(0.620, 0.688), // submental floor
    rotateNormAroundHinge(0.535, 0.678), // mandible angle
    toCanvas(0.478, 0.735), // anterior neck / thyroid prominence
    toCanvas(0.490, 0.87), // front neck base
  ];

  // Closed head silhouette for radial gradient interior shading
  const headFillPoly: Point2D[] = [
    ...skullOutline,
    upperWall[TRACT_SEGMENTS - 1],
    lowerWall[TRACT_SEGMENTS - 1],
    ...jawOutline,
  ];

  // Inner cranial vault + cerebral sulci folds
  const innerCranium: Point2D[] = [
    toCanvas(0.228, 0.46),
    toCanvas(0.218, 0.33),
    toCanvas(0.285, 0.215),
    toCanvas(0.42, 0.142),
    toCanvas(0.565, 0.138),
    toCanvas(0.68, 0.188),
    toCanvas(0.695, 0.262),
    toCanvas(0.56, 0.292),
    toCanvas(0.425, 0.335),
    toCanvas(0.325, 0.415),
  ];

  const brainSulci: Point2D[][] = [
    [toCanvas(0.31, 0.25), toCanvas(0.44, 0.195), toCanvas(0.59, 0.21)],
    [toCanvas(0.28, 0.33), toCanvas(0.39, 0.265), toCanvas(0.54, 0.265)],
    [toCanvas(0.38, 0.305), toCanvas(0.49, 0.265), toCanvas(0.61, 0.275)],
    // Corpus callosum arch
    [toCanvas(0.37, 0.34), toCanvas(0.455, 0.298), toCanvas(0.535, 0.312)],
  ];

  // Orbital eye socket & iris profile
  const eyeSocket: Point2D[] = [
    toCanvas(0.695, 0.272),
    toCanvas(0.732, 0.258),
    toCanvas(0.752, 0.276),
    toCanvas(0.730, 0.294),
  ];
  const eyeIris: Point2D[] = [
    toCanvas(0.734, 0.263),
    toCanvas(0.747, 0.276),
    toCanvas(0.734, 0.288),
  ];

  // Frontal sinus behind glabella
  const frontalSinus: Point2D[] = [
    toCanvas(0.718, 0.215),
    toCanvas(0.746, 0.245),
    toCanvas(0.736, 0.274),
    toCanvas(0.708, 0.252),
  ];

  // External ear / pinna near TMJ
  const earOutline: Point2D[] = [
    toCanvas(0.388, 0.415),
    toCanvas(0.352, 0.410),
    toCanvas(0.336, 0.455),
    toCanvas(0.352, 0.505),
    toCanvas(0.384, 0.500),
  ];
  const earInner: Point2D[] = [
    toCanvas(0.376, 0.432),
    toCanvas(0.354, 0.448),
    toCanvas(0.360, 0.484),
  ];

  // 6 cervical vertebrae (C1..C6) aligned behind posterior pharyngeal wall
  const vertebrae: Point2D[][] = [];
  for (let v = 0; v < 6; v++) {
    const y0 = 0.475 + v * 0.062;
    const y1 = y0 + 0.046;
    const xL = 0.278 - v * 0.002;
    const xR = 0.334 - v * 0.001;
    vertebrae.push([
      toCanvas(xL, y0),
      toCanvas(xR, y0 + 0.003),
      toCanvas(xR - 0.003, y1),
      toCanvas(xL + 0.002, y1 - 0.002),
    ]);
  }

  // Fleshed-out upper & lower lip silhouettes
  const upperLipBody: Point2D[] = [
    toCanvas(0.785, 0.442),
    { x: upperLipPt.x + size * 0.024, y: upperLipPt.y - size * 0.006 },
    { x: upperLipPt.x + size * 0.015, y: upperLipPt.y + size * 0.010 },
    upperWall[TRACT_SEGMENTS - 3],
    upperWall[TRACT_SEGMENTS - 5],
  ];

  const lowerLipFront = rotateNormAroundHinge(0.782, 0.585);
  const lowerLipBody: Point2D[] = [
    lowerWall[TRACT_SEGMENTS - 5],
    lowerWall[TRACT_SEGMENTS - 3],
    { x: lowerLipPt.x + size * 0.016, y: lowerLipPt.y - size * 0.006 },
    { x: lowerLipPt.x + size * 0.023, y: lowerLipPt.y + size * 0.009 },
    lowerLipFront,
  ];

  // Upper & lower incisors (lower rotates live with jawOpening)
  const uToothAnchor = upperWall[38];
  const upperTooth: Point2D[] = [
    { x: uToothAnchor.x - size * 0.008, y: uToothAnchor.y },
    { x: uToothAnchor.x + size * 0.008, y: uToothAnchor.y + size * 0.002 },
    { x: uToothAnchor.x + size * 0.004, y: uToothAnchor.y + size * 0.026 },
    { x: uToothAnchor.x - size * 0.006, y: uToothAnchor.y + size * 0.022 },
  ];

  const lToothBaseL = rotateNormAroundHinge(0.734, 0.555);
  const lToothBaseR = rotateNormAroundHinge(0.750, 0.554);
  const lToothTipL = rotateNormAroundHinge(0.736, 0.530);
  const lToothTipR = rotateNormAroundHinge(0.747, 0.531);
  const lowerTooth: Point2D[] = [lToothBaseL, lToothTipL, lToothTipR, lToothBaseR];

  // Volumetric muscular tongue polygon bounded on top by live waveguide lowerWall[7..38]
  const tongueRootHyoid = toCanvas(0.445, 0.685);
  const tongueJawFloorBack = rotateNormAroundHinge(0.555, 0.655);
  const tongueJawFloorFront = rotateNormAroundHinge(0.675, 0.588);
  const tongueUnderTip = {
    x: lowerWall[38].x - size * 0.010,
    y: lowerWall[38].y + size * 0.024,
  };

  const tongueBody: Point2D[] = [];
  for (let i = 7; i <= 38; i++) {
    tongueBody.push(lowerWall[i]);
  }
  tongueBody.push(tongueUnderTip, tongueJawFloorFront, tongueJawFloorBack, tongueRootHyoid);

  // Fan-shaped genioglossus muscle fiber curves inside the tongue
  const fiberOrigin = toCanvas(0.495, 0.625);
  const fiberTargets = [13, 20, 27, 34];
  const tongueFibers: Point2D[][] = fiberTargets.map((idx) => {
    const dst = lowerWall[idx];
    const mid = {
      x: (fiberOrigin.x + dst.x) * 0.5 - size * 0.012,
      y: (fiberOrigin.y + dst.y) * 0.5 - size * 0.015,
    };
    return [fiberOrigin, mid, dst];
  });

  // Leaf-shaped epiglottis at base of tongue & thyroid/larynx cartilage
  const epiglottis: Point2D[] = [
    toCanvas(0.422, 0.675),
    toCanvas(0.410, 0.618),
    toCanvas(0.402, 0.578),
    toCanvas(0.414, 0.585),
    toCanvas(0.426, 0.645),
  ];

  const larynxCartilage: Point2D[] = [
    toCanvas(0.432, 0.720),
    toCanvas(0.456, 0.745),
    toCanvas(0.454, 0.788),
    toCanvas(0.434, 0.818),
  ];

  // Subglottal tracheal rings descending from larynx
  const tracheaRings: Array<[Point2D, Point2D]> = [];
  for (let r = 0; r < 4; r++) {
    const ry = 0.794 + r * 0.022;
    tracheaRings.push([toCanvas(0.364, ry), toCanvas(0.418, ry)]);
  }

  // Cerebellum (arbor vitae) & brainstem/spinal cord descending behind C1-C6
  const cerebellumOutline: Point2D[] = [
    toCanvas(0.315, 0.382),
    toCanvas(0.248, 0.392),
    toCanvas(0.215, 0.438),
    toCanvas(0.242, 0.482),
    toCanvas(0.305, 0.472),
    toCanvas(0.328, 0.432),
  ];
  const cerebellumFolia: Point2D[][] = [
    [toCanvas(0.298, 0.435), toCanvas(0.262, 0.408), toCanvas(0.236, 0.416)],
    [toCanvas(0.298, 0.435), toCanvas(0.254, 0.438), toCanvas(0.228, 0.454)],
    [toCanvas(0.298, 0.435), toCanvas(0.270, 0.464), toCanvas(0.246, 0.474)],
  ];

  const brainstemOutline: Point2D[] = [
    toCanvas(0.395, 0.345),
    toCanvas(0.368, 0.368),
    toCanvas(0.346, 0.422),
    toCanvas(0.335, 0.472),
    toCanvas(0.312, 0.475),
    toCanvas(0.326, 0.410),
    toCanvas(0.354, 0.348),
  ];

  const spinalCordPath: Point2D[] = [
    toCanvas(0.324, 0.468),
    toCanvas(0.308, 0.560),
    toCanvas(0.298, 0.680),
    toCanvas(0.290, 0.855),
  ];

  // Posterior vertebral spinous processes & intervertebral discs for C1..C6
  const vertebraProcesses: Point2D[][] = [];
  const intervertebralDiscs: Point2D[][] = [];
  for (let v = 0; v < 6; v++) {
    const y0 = 0.475 + v * 0.062;
    const y1 = y0 + 0.046;
    const xL = 0.278 - v * 0.002;
    const xR = 0.334 - v * 0.001;
    vertebraProcesses.push([
      toCanvas(xL, y0 + 0.008),
      toCanvas(xL - 0.036, y0 + 0.028),
      toCanvas(xL - 0.032, y1 + 0.006),
      toCanvas(xL + 0.002, y1 - 0.004),
    ]);
    if (v < 5) {
      intervertebralDiscs.push([
        toCanvas(xL + 0.004, y1 + 0.002),
        toCanvas(xR - 0.004, y1 + 0.003),
        toCanvas(xR - 0.004, y1 + 0.012),
        toCanvas(xL + 0.004, y1 + 0.011),
      ]);
    }
  }

  // Secondary sphenoid sinus pocket behind posterior nasal vault
  const sphenoidSinus: Point2D[] = [
    toCanvas(0.455, 0.326),
    toCanvas(0.502, 0.318),
    toCanvas(0.515, 0.352),
    toCanvas(0.472, 0.362),
  ];

  // Live-rotating mandibular bone cross-section & floating hyoid bone
  const mandibleBone: Point2D[] = [
    rotateNormAroundHinge(0.754, 0.568),
    rotateNormAroundHinge(0.778, 0.592),
    rotateNormAroundHinge(0.775, 0.652),
    rotateNormAroundHinge(0.735, 0.662),
    rotateNormAroundHinge(0.605, 0.656),
    rotateNormAroundHinge(0.512, 0.625),
    rotateNormAroundHinge(0.476, 0.515),
    rotateNormAroundHinge(0.495, 0.505),
    rotateNormAroundHinge(0.535, 0.606),
    rotateNormAroundHinge(0.728, 0.628),
  ];

  const hyoidShiftX = ((telemetry.tongueIndex - 22) / 16) * 0.014;
  const hyoidShiftY = clamp(telemetry.jawOpening, 0, 1.2) * 0.016;
  const hyoidBone: Point2D[] = [
    toCanvas(0.432 + hyoidShiftX, 0.676 + hyoidShiftY),
    toCanvas(0.468 + hyoidShiftX, 0.672 + hyoidShiftY),
    toCanvas(0.472 + hyoidShiftX, 0.690 + hyoidShiftY),
    toCanvas(0.434 + hyoidShiftX, 0.692 + hyoidShiftY),
  ];

  // Cricoid cartilage ring & posterior esophageal wall
  const cricoidCartilage: Point2D[] = [
    toCanvas(0.356, 0.774),
    toCanvas(0.428, 0.772),
    toCanvas(0.428, 0.788),
    toCanvas(0.356, 0.788),
  ];
  const esophagusPath: Point2D[] = [
    toCanvas(0.352, 0.625),
    toCanvas(0.350, 0.745),
    toCanvas(0.348, 0.870),
  ];

  // Cross-sectional 44-segment waveguide ribs & active constriction/tongue markers
  const waveguideRibs: Array<[Point2D, Point2D]> = [];
  for (let i = 0; i < TRACT_SEGMENTS; i += 2) {
    waveguideRibs.push([upperWall[i], lowerWall[i]]);
  }
  const cIdx = clamp(Math.round(telemetry.constrictionIndex), 0, TRACT_SEGMENTS - 1);
  const tIdx = clamp(Math.round(telemetry.tongueIndex), 0, TRACT_SEGMENTS - 1);
  const constrictionMarker = midline[cIdx];
  const tonguePeakMarker = lowerWall[tIdx];

  // Continuous laminar oral & nasal airflow streamlines (trachea -> glottis -> oral/nasal exits)
  const oralStreamline: Point2D[] = [
    toCanvas(0.391, 0.865),
    toCanvas(0.391, 0.805),
    ...midline.filter((_, idx) => idx % 3 === 0 || idx === TRACT_SEGMENTS - 1),
  ];
  const nasalStreamline: Point2D[] = [
    midline[14],
    ...noseMidline.filter((_, idx) => idx % 3 === 0 || idx === NOSE_SEGMENTS - 1),
  ];

  const glottisLeft = toCanvas(basePts[0].x - 0.028, basePts[0].y);
  const glottisRight = toCanvas(basePts[0].x + 0.028, basePts[0].y);
  const mouthExit: Point2D = {
    x: (upperLipPt.x + lowerLipPt.x) * 0.5 + size * 0.022,
    y: (upperLipPt.y + lowerLipPt.y) * 0.5,
  };

  return {
    upperWall,
    lowerWall,
    midline,
    noseRoof,
    noseFloor,
    noseMidline,
    skullOutline,
    jawOutline,
    headFillPoly,
    innerCranium,
    brainSulci,
    eyeSocket,
    eyeIris,
    earOutline,
    earInner,
    frontalSinus,
    turbinates,
    vertebrae,
    hardPalatePoly,
    velumBody,
    tongueBody,
    tongueFibers,
    upperTooth,
    lowerTooth,
    upperLipBody,
    lowerLipBody,
    epiglottis,
    larynxCartilage,
    tracheaRings,
    cerebellumOutline,
    cerebellumFolia,
    brainstemOutline,
    spinalCordPath,
    vertebraProcesses,
    intervertebralDiscs,
    sphenoidSinus,
    mandibleBone,
    hyoidBone,
    cricoidCartilage,
    esophagusPath,
    waveguideRibs,
    constrictionMarker,
    tonguePeakMarker,
    oralStreamline,
    nasalStreamline,
    hingePoint,
    glottisLeft,
    glottisRight,
    mouthExit,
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
