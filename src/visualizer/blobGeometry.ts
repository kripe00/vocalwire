import * as THREE from 'three';

export interface BlobProfile {
  baseRadius: number;
  baseHeight: number;
  bellyFactor: number;
  colorHex: string;
  sheenHex: string;
  lipHex: string;
  irisHex: string;
  browThickness: number;
  browArch: number;
  browWidth: number;
  temperament: 'stately' | 'warm' | 'bright';
  eyeScale: number;
  eyeSpacing: number;
  eyeYRatio: number;
  mouthYRatio: number;
}

export interface BlobSpringState {
  stretchY: number;
  stretchVel: number;
  bendX: number;
  bendVelX: number;
  bendZ: number;
  bendVelZ: number;
  jiggle: number;
  jiggleVel: number;
  twistY: number;
  twistVelY: number;
}

export type BlobMood = 'neutral' | 'happy' | 'sleep' | 'yawn' | 'surprise';

export interface BlobMouthInput {
  jawOpening: number;
  lipAperture: number;
  lipProtrusion: number;
  tongueIndex: number;
  tongueDiameter: number;
  voicing: number;
  glottalEnergy: number;
  activePhoneme: string;
  turbulenceEnergy?: number;
  mood?: BlobMood;
}

export interface BlobMouthPose {
  width: number;
  height: number;
  roundness: number;
  protrusion: number;
  closedRatio: number;
  tongueLift: number;
  tongueForward: number;
  teethReveal: number;
  smileCurve: number;
  cheekPuff: number;
  jawBulge: number;
}

export interface BlobBodyData {
  geometry: THREE.BufferGeometry;
  basePositions: Float32Array;
  heightNorm: Float32Array;
  thetaArr: Float32Array;
  cosThetaArr: Float32Array;
  profile: BlobProfile;
}

export interface BlobDeformExtras {
  jiggle?: number;
  jigglePhase?: number;
  twistY?: number;
  cheekPuff?: number;
  jawBulge?: number;
}

export interface BlobSurfaceAnchor {
  x: number;
  y: number;
  z: number;
  tiltX: number;
  tiltZ: number;
  yawY: number;
}

export interface BlobSpineAnchor {
  x: number;
  y: number;
  z: number;
  tiltX: number;
  tiltZ: number;
  yawY: number;
  radialScale: number;
}

export interface BlobLipData {
  geometry: THREE.BufferGeometry;
  uAngles: Float32Array;
  vAngles: Float32Array;
}

const SEG_U = 56;
const SEG_V = 42;
const BODY_V_STOP = 38;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function gauss(x: number, center: number, sigma: number): number {
  const d = (x - center) / sigma;
  return Math.exp(-d * d);
}

const ROLE_PALETTE: Record<
  string,
  {
    color: string;
    sheen: string;
    lip: string;
    iris: string;
    browThickness: number;
    browArch: number;
    browWidth: number;
    temperament: 'stately' | 'warm' | 'bright';
  }
> = {
  SUB: {
    color: '#285478',
    sheen: '#6aa3d6',
    lip: '#1c3b55',
    iris: '#b88846',
    browThickness: 0.039,
    browArch: 0.013,
    browWidth: 0.136,
    temperament: 'stately',
  },
  BASS: {
    color: '#2d6f96',
    sheen: '#7ac1ea',
    lip: '#1f4f6b',
    iris: '#5ea6c8',
    browThickness: 0.036,
    browArch: 0.015,
    browWidth: 0.132,
    temperament: 'stately',
  },
  BARI: {
    color: '#2d8e6f',
    sheen: '#7de0bc',
    lip: '#1e634c',
    iris: '#4ea885',
    browThickness: 0.031,
    browArch: 0.021,
    browWidth: 0.126,
    temperament: 'warm',
  },
  TENOR: {
    color: '#d69438',
    sheen: '#ffd287',
    lip: '#a36c1e',
    iris: '#d99b38',
    browThickness: 0.028,
    browArch: 0.023,
    browWidth: 0.123,
    temperament: 'warm',
  },
  ALTO: {
    color: '#c95d74',
    sheen: '#ffa3b7',
    lip: '#933b4e',
    iris: '#c96c9e',
    browThickness: 0.024,
    browArch: 0.027,
    browWidth: 0.118,
    temperament: 'bright',
  },
  LEAD: {
    color: '#d45268',
    sheen: '#ff9eae',
    lip: '#9e3447',
    iris: '#e37a68',
    browThickness: 0.022,
    browArch: 0.029,
    browWidth: 0.115,
    temperament: 'bright',
  },
};

const FALLBACK_PALETTE = [
  ROLE_PALETTE.BASS,
  ROLE_PALETTE.BARI,
  ROLE_PALETTE.TENOR,
  ROLE_PALETTE.LEAD,
  ROLE_PALETTE.SUB,
  ROLE_PALETTE.ALTO,
];

/**
 * Computes pear proportions and rich velvet clay palette + facial personality traits for a voice track.
 */
export function computeBlobProfile(
  tractLengthScale: number,
  role: string,
  voiceIndex = 0,
  voiceCount = 4,
): BlobProfile {
  const s = clamp(tractLengthScale, 0.72, 1.35);
  const norm = clamp((s - 0.84) / (1.20 - 0.84), 0, 1); // 1 = wide deep Bass, 0 = slender tall Lead

  const upperRole = role.toUpperCase();
  let pal = FALLBACK_PALETTE[voiceIndex % FALLBACK_PALETTE.length];
  for (const [key, entry] of Object.entries(ROLE_PALETTE)) {
    if (upperRole.includes(key)) {
      pal = entry;
      break;
    }
  }

  // Gently vary height silhouette if multiple voices share similar tract scale
  const countBias = voiceCount > 1 ? (voiceIndex / (voiceCount - 1) - 0.5) * 0.04 : 0;

  return {
    baseRadius: 0.43 + norm * 0.14,
    baseHeight: clamp(1.36 - norm * 0.19 + countBias, 1.12, 1.44),
    bellyFactor: 0.22 + norm * 0.15,
    colorHex: pal.color,
    sheenHex: pal.sheen,
    lipHex: pal.lip,
    irisHex: pal.iris,
    browThickness: pal.browThickness,
    browArch: pal.browArch,
    browWidth: pal.browWidth,
    temperament: pal.temperament,
    eyeScale: 0.094 + norm * 0.011,
    eyeSpacing: 0.152 + norm * 0.022,
    eyeYRatio: 0.695 - norm * 0.025,
    mouthYRatio: 0.505 - norm * 0.02,
  };
}

export function createBlobSpringState(): BlobSpringState {
  return {
    stretchY: 1,
    stretchVel: 0,
    bendX: 0,
    bendVelX: 0,
    bendZ: 0,
    bendVelZ: 0,
    jiggle: 0,
    jiggleVel: 0,
    twistY: 0,
    twistVelY: 0,
  };
}

/**
 * Steps a 2nd-order damped harmonic spring for squash-and-stretch, body lean, jelly jiggle & torso twist.
 */
export function stepBlobSpring(
  state: BlobSpringState,
  targetStretchY: number,
  targetBendX: number,
  targetBendZ: number,
  stiffness: number,
  damping: number,
  dt: number,
  targetTwistY = 0,
): void {
  const safeDt = clamp(dt, 0.0005, 0.04);

  const ay = (targetStretchY - state.stretchY) * stiffness - state.stretchVel * damping;
  state.stretchVel += ay * safeDt;
  state.stretchY = clamp(state.stretchY + state.stretchVel * safeDt, 0.56, 1.85);

  const ax = (targetBendX - state.bendX) * (stiffness * 0.85) - state.bendVelX * (damping * 0.92);
  state.bendVelX += ax * safeDt;
  state.bendX = clamp(state.bendX + state.bendVelX * safeDt, -0.55, 0.55);

  const az = (targetBendZ - state.bendZ) * (stiffness * 0.85) - state.bendVelZ * (damping * 0.92);
  state.bendVelZ += az * safeDt;
  state.bendZ = clamp(state.bendZ + state.bendVelZ * safeDt, -0.45, 0.45);

  const aj = -state.jiggle * (stiffness * 1.65) - state.jiggleVel * (damping * 0.52);
  state.jiggleVel += aj * safeDt;
  state.jiggle = clamp(state.jiggle + state.jiggleVel * safeDt, -0.35, 0.35);

  const at = (targetTwistY - state.twistY) * (stiffness * 0.65) - state.twistVelY * (damping * 0.85);
  state.twistVelY += at * safeDt;
  state.twistY = clamp(state.twistY + state.twistVelY * safeDt, -0.45, 0.45);
}

/**
 * Maps VoiceTelemetry articulators, active phoneme, and mood into expressive Pixar/Blob Opera 3D mouth kinematics.
 */
export function computeBlobMouthPose(params: BlobMouthInput): BlobMouthPose {
  const ph = (params.activePhoneme || 'SIL').toUpperCase();
  const jawRaw = clamp(params.jawOpening, 0, 1.4);
  const lipAp = clamp(params.lipAperture, 0, 1.6);
  const prot = clamp(params.lipProtrusion, 0, 1.4);
  const voicing = clamp(params.voicing, 0, 1);
  const energy = clamp(params.glottalEnergy, 0, 1);
  const turb = clamp(params.turbulenceEnergy ?? 0, 0, 1);
  const mood = params.mood ?? 'neutral';
  const tFront = clamp((params.tongueIndex - 12) / 26, 0, 1);
  const tHeight = clamp(1 - (params.tongueDiameter - 0.4) / 2.2, 0, 1);

  if (mood === 'sleep') {
    return {
      width: 0.11,
      height: 0.028,
      roundness: 0.65,
      protrusion: 0.008,
      closedRatio: 0.78,
      tongueLift: 0.1,
      tongueForward: 0.25,
      teethReveal: 0,
      smileCurve: 0.08,
      cheekPuff: 0.12,
      jawBulge: 0,
    };
  }

  if (mood === 'yawn') {
    return {
      width: 0.19,
      height: 0.25,
      roundness: 0.92,
      protrusion: 0.028,
      closedRatio: 0,
      tongueLift: 0.2,
      tongueForward: 0.35,
      teethReveal: 0.25,
      smileCurve: -0.05,
      cheekPuff: 0.25,
      jawBulge: 0.65,
    };
  }

  if (mood === 'surprise') {
    return {
      width: 0.15,
      height: 0.15,
      roundness: 0.88,
      protrusion: 0.035,
      closedRatio: 0.1,
      tongueLift: 0.18,
      tongueForward: 0.35,
      teethReveal: 0.18,
      smileCurve: 0.15,
      cheekPuff: 0.2,
      jawBulge: 0.35,
    };
  }

  const isSilent = ph === 'SIL' && voicing < 0.04 && jawRaw < 0.16;
  const isBilabial = ph === 'M' || ph === 'P' || ph === 'B';
  const isPlosive = ph === 'P' || ph === 'B';
  const isRounded =
    ph === 'UW' || ph === 'UU' || ph === 'OW' || ph === 'OO' || ph === 'AO' || ph === 'W';
  const isSpread = ph === 'IY' || ph === 'IH' || ph === 'EY' || ph === 'EH';

  if (isSilent) {
    return {
      width: 0.175,
      height: 0.024,
      roundness: 0.18,
      protrusion: 0.0,
      closedRatio: 0.92,
      tongueLift: 0.1,
      tongueForward: 0.3,
      teethReveal: 0,
      smileCurve: mood === 'happy' ? 0.55 : 0.38,
      cheekPuff: 0,
      jawBulge: 0,
    };
  }

  if (isBilabial || (lipAp < 0.16 && jawRaw < 0.26)) {
    return {
      width: 0.205,
      height: 0.018,
      roundness: 0.08,
      protrusion: 0.022,
      closedRatio: 1.0,
      tongueLift: 0.15,
      tongueForward: 0.4,
      teethReveal: 0,
      smileCurve: 0.14,
      cheekPuff: isPlosive ? 0.68 : 0.34,
      jawBulge: 0.06,
    };
  }

  const openFactor = clamp((jawRaw - 0.08) * 0.78 + Math.max(0, lipAp - 0.22) * 0.28, 0.08, 1.0);
  let width = 0.21 + openFactor * 0.10;
  let height = 0.06 + openFactor * 0.285;
  let roundness = clamp(prot * 0.85, 0, 1);
  let protrusion = clamp(prot * 0.058, 0, 0.08);
  let smileCurve = mood === 'happy' ? 0.32 : 0.16;

  if (isRounded || prot > 0.38) {
    width = 0.125 + openFactor * 0.072;
    height = 0.125 + openFactor * 0.175;
    roundness = clamp(Math.max(roundness, 0.86), 0, 1);
    protrusion = Math.max(protrusion, 0.056);
    smileCurve = 0.04;
  } else if (isSpread || (tFront > 0.52 && prot < 0.25)) {
    width = 0.285 + openFactor * 0.10;
    height = 0.06 + openFactor * 0.135;
    roundness = 0.20;
    smileCurve = mood === 'happy' ? 0.52 : 0.39;
  }

  const cheekPuff = clamp(energy * 0.38 + turb * 0.38 + (mood === 'happy' ? 0.12 : 0), 0, 0.62);
  const jawBulge = clamp((height - 0.08) * 2.8 + energy * 0.22, 0, 0.9);

  return {
    width,
    height,
    roundness,
    protrusion,
    closedRatio: clamp(1 - height / 0.11, 0, 0.85),
    tongueLift: tHeight,
    tongueForward: tFront,
    teethReveal: clamp((height - 0.14) * 3.8, 0, 0.85),
    smileCurve,
    cheekPuff,
    jawBulge,
  };
}

/**
 * Shared profile curve: maps normalized height h in [0, 1] -> radial profile radius (prior to stretchY).
 */
export function evaluateBlobRadiusAtHeight(profile: BlobProfile, hNorm: number): number {
  const h = clamp(hNorm, 0, 1);
  // Smooth lovable pear envelope: full rounded head dome -> plump belly -> flat-ish cozy base
  const baseEllipsoid = Math.sqrt(Math.max(0.0001, 1 - Math.pow(h * 2 - 1, 2)));
  const pearTaper =
    0.72 +
    (1 - h) * 0.34 +
    profile.bellyFactor * Math.sin((1 - h) * Math.PI * 0.88) +
    gauss(h, 0.78, 0.18) * 0.14;
  return profile.baseRadius * baseEllipsoid * pearTaper;
}

/**
 * Generates a smooth, pear-shaped 3D clay body BufferGeometry grounded at y = 0,
 * with a concave facial mouth dimple so the articulated inner mouth cavity never Z-fights.
 */
export function createBlobBodyData(profile: BlobProfile): BlobBodyData {
  const cols = SEG_U + 1;
  const rows = SEG_V + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const basePositions = new Float32Array(vertCount * 3);
  const heightNorm = new Float32Array(vertCount);
  const thetaArr = new Float32Array(vertCount);
  const cosThetaArr = new Float32Array(vertCount);

  for (let j = 0; j <= SEG_V; j++) {
    let h: number;
    let rProfile: number;

    if (j <= BODY_V_STOP) {
      const s = j / BODY_V_STOP; // 0 (crown) .. 1 (base fillet near floor)
      // Cosine vertical spacing concentrates resolution cleanly near top crown and floor corner
      const rawH = 0.5 + 0.5 * Math.cos(s * Math.PI * 0.94);
      h = clamp((rawH - 0.008) / 0.992, 0.015, 1.0);
      rProfile = evaluateBlobRadiusAtHeight(profile, h);
    } else {
      // Smooth rounded bottom contact pad closing to (r=0, y=0)
      const f = (j - BODY_V_STOP) / (SEG_V - BODY_V_STOP); // 0..1
      const edgeH = 0.015;
      const edgeR = evaluateBlobRadiusAtHeight(profile, edgeH);
      h = edgeH * (1 - f) * (1 - f * 0.5);
      rProfile = edgeR * Math.cos(f * Math.PI * 0.5);
    }

    const y = h * profile.baseHeight;

    for (let i = 0; i <= SEG_U; i++) {
      const idx = j * cols + i;
      const u = i / SEG_U;
      const theta = (u - 0.5) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let x = rProfile * sinT;
      let z = rProfile * cosT;

      // Subtle concave pocket behind mouth center so inner oral cavity & lip torus seat cleanly
      if (cosT > 0.25 && j <= BODY_V_STOP) {
        const mouthDimple =
          gauss(h, profile.mouthYRatio, 0.085) * gauss(theta, 0, 0.26) * Math.max(0, cosT);
        z -= mouthDimple * 0.042;
      }

      heightNorm[idx] = h;
      thetaArr[idx] = theta;
      cosThetaArr[idx] = cosT;
      const p3 = idx * 3;
      positions[p3] = x;
      positions[p3 + 1] = y;
      positions[p3 + 2] = z;
      basePositions[p3] = x;
      basePositions[p3 + 1] = y;
      basePositions[p3 + 2] = z;
    }
  }

  const indices: number[] = [];
  for (let j = 0; j < SEG_V; j++) {
    for (let i = 0; i < SEG_U; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = (j + 1) * cols + i;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return {
    geometry,
    basePositions,
    heightNorm,
    thetaArr,
    cosThetaArr,
    profile,
  };
}

/**
 * In-place zero-allocation volume-preserving squash-and-stretch, parabolic spine bend,
 * secondary jelly jiggle wave, torso Y-twist, and live cheek-puff / jaw-bulge clay morphs anchored to y = 0.
 */
export function deformBlobBody(
  body: BlobBodyData,
  stretchY: number,
  bendX: number,
  bendZ: number,
  breathRadiusScale = 1.0,
  extras?: BlobDeformExtras,
): void {
  const posAttr = body.geometry.getAttribute('position') as THREE.BufferAttribute;
  const pos = posAttr.array as Float32Array;
  const base = body.basePositions;
  const hArr = body.heightNorm;
  const thetaArr = body.thetaArr;
  const cosThetaArr = body.cosThetaArr;

  const sy = clamp(stretchY, 0.56, 1.85);
  const invRoot = 1 / Math.sqrt(sy);
  const radialScale = invRoot * breathRadiusScale;

  const jiggle = extras?.jiggle ?? 0;
  const jigglePhase = extras?.jigglePhase ?? 0;
  const twistY = extras?.twistY ?? 0;
  const cheekPuff = extras?.cheekPuff ?? 0;
  const jawBulge = extras?.jawBulge ?? 0;
  const mouthY = body.profile.mouthYRatio;
  const hasTwist = Math.abs(twistY) > 1e-4;
  const hasFacialMorph = cheekPuff > 1e-3 || jawBulge > 1e-3;
  const hasJiggle = Math.abs(jiggle) > 1e-4;

  const vertCount = hArr.length;
  for (let i = 0; i < vertCount; i++) {
    const p3 = i * 3;
    const h = hArr[i];
    const h2 = h * h;

    // Keep bottom base slightly less horizontally compressed for cozy grounded feel
    let rScale = radialScale * (1 + (1 - h) * (1 - invRoot) * 0.25);

    if (hasJiggle && h > 0.001) {
      const jiggleWave = jiggle * Math.sin(h * Math.PI * 1.85 - jigglePhase) * Math.pow(h, 0.75);
      rScale *= 1 + jiggleWave * 0.28;
    }

    let x = base[p3] * rScale;
    let y = base[p3 + 1] * sy;
    let z = base[p3 + 2] * rScale;

    if (hasFacialMorph && h > 0.02 && cosThetaArr[i] > 0.15) {
      const cosT = cosThetaArr[i];
      const theta = thetaArr[i];
      if (cheekPuff > 1e-3) {
        const cheekH = gauss(h, mouthY + 0.065, 0.075);
        const cheekL = gauss(theta, -0.46, 0.22);
        const cheekR = gauss(theta, 0.46, 0.22);
        const puff = (cheekL + cheekR) * cheekH * cheekPuff * 0.048 * cosT;
        x += Math.sin(theta) * puff;
        z += cosT * puff;
      }
      if (jawBulge > 1e-3) {
        const jawMask = gauss(h, mouthY - 0.105, 0.072) * gauss(theta, 0, 0.28) * cosT;
        const bulge = jawMask * jawBulge * 0.032;
        z += bulge * 0.85;
        y = Math.max(0, y - bulge * 0.55 * Math.min(1, h * 4));
      }
    }

    if (hasJiggle && h > 0.001) {
      x += jiggle * Math.sin(h * Math.PI * 1.4) * 0.05;
    }

    if (hasTwist && h > 0.001) {
      const twistAngle = twistY * Math.pow(h, 1.15);
      const cTw = Math.cos(twistAngle);
      const sTw = Math.sin(twistAngle);
      const rx = x * cTw + z * sTw;
      const rz = -x * sTw + z * cTw;
      x = rx;
      z = rz;
    }

    pos[p3] = x + bendX * h2;
    pos[p3 + 1] = y;
    pos[p3 + 2] = z + bendZ * h2;
  }

  posAttr.needsUpdate = true;
  body.geometry.computeVertexNormals();
}

/**
 * Evaluates the exact deformed front surface anchor (position + local bend/twist angles)
 * so eyes, eyelids, eyebrows, cheeks, and mouth stay locked onto the bending/twisting clay body.
 */
export function evaluateBlobSurfaceAnchor(
  profile: BlobProfile,
  yRatio: number,
  stretchY: number,
  bendX: number,
  bendZ: number,
  breathRadiusScale = 1.0,
  extras?: BlobDeformExtras,
): BlobSurfaceAnchor {
  const h = clamp(yRatio, 0.1, 0.95);
  const sy = clamp(stretchY, 0.56, 1.85);
  const invRoot = 1 / Math.sqrt(sy);
  const jiggle = extras?.jiggle ?? 0;
  const jigglePhase = extras?.jigglePhase ?? 0;
  const twistY = extras?.twistY ?? 0;

  const jiggleWave = jiggle * Math.sin(h * Math.PI * 1.85 - jigglePhase) * Math.pow(h, 0.75);
  const rScale = invRoot * breathRadiusScale * (1 + (1 - h) * (1 - invRoot) * 0.25) * (1 + jiggleWave * 0.28);

  const r = evaluateBlobRadiusAtHeight(profile, h);
  const localX = jiggle * Math.sin(h * Math.PI * 1.4) * 0.05;
  const localZ = r * rScale;

  const yawY = twistY * Math.pow(h, 1.15);
  const cTw = Math.cos(yawY);
  const sTw = Math.sin(yawY);
  const rotX = localX * cTw + localZ * sTw;
  const rotZ = -localX * sTw + localZ * cTw;

  const x = rotX + bendX * h * h;
  const y = h * profile.baseHeight * sy;
  const z = rotZ + bendZ * h * h;

  // Approximate surface tangent slope from height differential
  const dh = 0.025;
  const h2 = clamp(h + dh, 0.1, 0.98);
  const r2 = evaluateBlobRadiusAtHeight(profile, h2);
  const jiggleWave2 = jiggle * Math.sin(h2 * Math.PI * 1.85 - jigglePhase) * Math.pow(h2, 0.75);
  const rScale2 =
    invRoot * breathRadiusScale * (1 + (1 - h2) * (1 - invRoot) * 0.25) * (1 + jiggleWave2 * 0.28);
  const dy = (h2 - h) * profile.baseHeight * sy;
  const dx = bendX * (h2 * h2 - h * h);
  const dz = r2 * rScale2 + bendZ * h2 * h2 - (localZ + bendZ * h * h);

  const tiltX = Math.atan2(dz, Math.max(0.01, dy)) * 0.45;
  const tiltZ = -Math.atan2(dx, Math.max(0.01, dy)) * 0.85;

  return { x, y, z, tiltX, tiltZ, yawY };
}

/**
 * Evaluates the centerline spine anchor (x, y, z, tilt, yaw, radialScale) at normalized height `yRatio`
 * so sculpted matte-clay hats lock onto the crown and collars/scarves lock onto the chest without floating.
 */
export function evaluateBlobSpineAnchor(
  profile: BlobProfile,
  yRatio: number,
  stretchY: number,
  bendX: number,
  bendZ: number,
  breathRadiusScale = 1.0,
  extras?: BlobDeformExtras,
): BlobSpineAnchor {
  const h = clamp(yRatio, 0.05, 1.0);
  const sy = clamp(stretchY, 0.56, 1.85);
  const invRoot = 1 / Math.sqrt(sy);
  const jiggle = extras?.jiggle ?? 0;
  const jigglePhase = extras?.jigglePhase ?? 0;
  const twistY = extras?.twistY ?? 0;

  const jiggleWave = jiggle * Math.sin(h * Math.PI * 1.85 - jigglePhase) * Math.pow(h, 0.75);
  const radialScale =
    invRoot * breathRadiusScale * (1 + (1 - h) * (1 - invRoot) * 0.25) * (1 + jiggleWave * 0.28);

  const localX = jiggle * Math.sin(h * Math.PI * 1.4) * 0.05;
  const yawY = twistY * Math.pow(h, 1.15);
  const cTw = Math.cos(yawY);

  const x = localX * cTw + bendX * h * h;
  const y = profile.baseHeight * h * sy;
  const z = -localX * Math.sin(yawY) + bendZ * h * h;

  const tiltZ = -Math.atan2(2 * bendX * h, Math.max(0.25, profile.baseHeight * sy));
  const tiltX = Math.atan2(2 * bendZ * h, Math.max(0.25, profile.baseHeight * sy));

  return { x, y, z, tiltX, tiltZ, yawY, radialScale };
}

const LIP_SEG_U = 36;
const LIP_SEG_V = 10;

/**
 * Builds a closed parametric 3D clay lip ring that deforms cleanly into smiles, round vowels, yawns, and bilabials.
 */
export function createBlobLipData(): BlobLipData {
  const cols = LIP_SEG_U + 1;
  const rows = LIP_SEG_V + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const uAngles = new Float32Array(vertCount);
  const vAngles = new Float32Array(vertCount);

  for (let i = 0; i <= LIP_SEG_U; i++) {
    const u = (i / LIP_SEG_U) * Math.PI * 2;
    for (let j = 0; j <= LIP_SEG_V; j++) {
      const idx = i * rows + j;
      uAngles[idx] = u;
      vAngles[idx] = (j / LIP_SEG_V) * Math.PI * 2;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < LIP_SEG_U; i++) {
    for (let j = 0; j < LIP_SEG_V; j++) {
      const a = i * rows + j;
      const b = (i + 1) * rows + j;
      const c = i * rows + (j + 1);
      const d = (i + 1) * rows + (j + 1);
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);

  deformBlobLips(
    { geometry, uAngles, vAngles },
    computeBlobMouthPose({
      jawOpening: 0,
      lipAperture: 0.1,
      lipProtrusion: 0,
      tongueIndex: 22,
      tongueDiameter: 1.5,
      voicing: 0,
      glottalEnergy: 0,
      activePhoneme: 'SIL',
    }),
  );

  return { geometry, uAngles, vAngles };
}

/**
 * Updates deformable 3D clay lip ring vertices in-place from a BlobMouthPose.
 */
export function deformBlobLips(
  lipData: BlobLipData,
  pose: BlobMouthPose,
  thickness = 0.021,
): void {
  const posAttr = lipData.geometry.getAttribute('position') as THREE.BufferAttribute;
  const pos = posAttr.array as Float32Array;
  const uArr = lipData.uAngles;
  const vArr = lipData.vAngles;

  const halfW = Math.max(0.032, pose.width * 0.46);
  const halfH = Math.max(0.008, pose.height * 0.46);
  const smileOffset = pose.smileCurve * 0.038;
  const zCurve = 0.022;
  const plumpness = 1 + pose.roundness * 0.22 + pose.closedRatio * 0.12;
  const vertCount = uArr.length;

  for (let idx = 0; idx < vertCount; idx++) {
    const u = uArr[idx];
    const v = vArr[idx];
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);

    // Centerline of lip loop around the face curvature
    const cx = cosU * halfW;
    const cy = sinU * halfH + smileOffset * (cosU * cosU - 0.42);
    const cz = -zCurve * cosU * cosU;

    // Tangent in XY plane so tube normal stays perpendicular to lip loop
    const tx = -sinU * halfW;
    const ty = cosU * halfH - smileOffset * 2 * cosU * sinU;
    const tLen = Math.hypot(tx, ty) || 1;
    const nx = ty / tLen;
    const ny = -tx / tLen;

    // Subtle corner taper for Pixar sculpted clay lips
    const tubeR = thickness * plumpness * (0.72 + 0.28 * Math.abs(sinU));
    const cosV = Math.cos(v);
    const sinV = Math.sin(v);

    const p3 = idx * 3;
    pos[p3] = cx + nx * cosV * tubeR;
    pos[p3 + 1] = cy + ny * cosV * tubeR;
    pos[p3 + 2] = cz + sinV * tubeR * 0.85;
  }

  posAttr.needsUpdate = true;
  lipData.geometry.computeVertexNormals();
}

/**
 * Creates a smooth rounded sculpted clay eyebrow mesh (capsule-tapered quadratic arch).
 */
export function createBlobBrowGeometry(
  width: number,
  thickness: number,
  arch: number,
): THREE.BufferGeometry {
  const segU = 20;
  const segV = 10;
  const rows = segV + 1;
  const vertCount = (segU + 1) * rows;
  const positions = new Float32Array(vertCount * 3);
  const halfW = Math.max(0.04, width * 0.5);

  for (let i = 0; i <= segU; i++) {
    const s = i / segU; // 0..1
    const t = s * 2 - 1; // -1..1
    const cx = t * halfW;
    const cy = arch * (1 - t * t);
    const cz = -0.012 * t * t;

    // Tangent for tube cross-section orientation
    const tx = halfW;
    const ty = -2 * arch * t;
    const tLen = Math.hypot(tx, ty) || 1;
    const nx = -ty / tLen;
    const ny = tx / tLen;

    // Smooth capsule dome taper at both ends so ends close seamlessly
    const endCap = Math.sqrt(Math.max(0, 1 - Math.pow(t, 6)));
    const r = thickness * 0.5 * endCap * (0.88 + 0.16 * (1 - t * t));

    for (let j = 0; j <= segV; j++) {
      const v = (j / segV) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);
      const p3 = (i * rows + j) * 3;
      positions[p3] = cx + nx * cosV * r;
      positions[p3 + 1] = cy + ny * cosV * r;
      positions[p3 + 2] = cz + sinV * r * 0.85;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * rows + j;
      const b = (i + 1) * rows + j;
      const c = i * rows + (j + 1);
      const d = (i + 1) * rows + (j + 1);
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
