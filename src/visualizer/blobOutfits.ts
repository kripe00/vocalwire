import * as THREE from 'three';
import { BlobProfile, evaluateBlobRadiusAtHeight } from './blobGeometry';

export type ResolvedOutfitTheme =
  | 'highland'
  | 'tavern'
  | 'shanty'
  | 'western'
  | 'sacred'
  | 'winter'
  | 'red-army'
  | 'patriot'
  | 'royal'
  | 'nordic'
  | 'tudor'
  | 'retro'
  | 'none';

export type OutfitThemeId = 'auto' | ResolvedOutfitTheme;

export interface DisposableAsset {
  dispose(): void;
}

export const OUTFIT_THEME_OPTIONS: ReadonlyArray<{
  id: OutfitThemeId;
  label: string;
  description: string;
}> = [
  { id: 'auto', label: 'Auto', description: 'Automatically match choir costumes and stage lighting to the active song' },
  { id: 'highland', label: 'Highland', description: 'Scottish Tam o Shanter berets, tartan bands, and draped plaid scarves' },
  { id: 'tavern', label: 'Tavern', description: 'Irish tweed flat caps and warm pub neckerchiefs with brass pins' },
  { id: 'shanty', label: 'Shanty', description: 'Maritime captain caps, sea knit hats, and striped sailor collars' },
  { id: 'western', label: 'Western', description: 'Curved-brim cowboy hats with leather bands and knotted trail bandanas' },
  { id: 'sacred', label: 'Sacred', description: 'Luminous golden floating halos with velvet choir stoles and collars' },
  { id: 'winter', label: 'Winter', description: 'Festive crimson winter Santa caps, golden choir collars, and snowy starlight' },
  { id: 'red-army', label: 'Red Army', description: 'Olive-green winter ushanka fur caps with crimson star badges, gold epaulettes, and ceremonial crimson lighting' },
  { id: 'patriot', label: 'Patriot', description: 'Ceremonial navy top hats with crimson ribbons, golden stars, and red-white-blue stage light' },
  { id: 'royal', label: 'Royal', description: "Tall black King's Guard bearskin hats with brass chinstraps and scarlet ceremonial collars" },
  { id: 'nordic', label: 'Nordic', description: 'Norwegian wool caps, Viking iron-band helms, and bunad silver brooches' },
  { id: 'tudor', label: 'Tudor', description: 'Velvet Tudor berets with plumes, golden circlet, and Elizabethan neck ruffs' },
  { id: 'retro', label: 'Retro', description: '1961 Bell Labs studio headphones, sci-fi antennas, and crisp bowties' },
  { id: 'none', label: 'None', description: 'Bare velvet-clay choir blobs with personality traits only' },
];

const SONG_THEME_MAP: Record<string, ResolvedOutfitTheme> = {
  'auld-lang-syne': 'highland',
  'loch-lomond': 'highland',
  'wild-rover': 'tavern',
  'parting-glass': 'tavern',
  'whiskey-in-the-jar': 'tavern',
  'leave-her-johnny': 'shanty',
  shenandoah: 'western',
  'amazing-grace': 'sacred',
  'deilig-er-den-himmel-bla': 'winter',
  'silent-night': 'winter',
  'o-come-all-ye-faithful': 'winter',
  'state-anthem-ussr': 'red-army',
  'star-spangled-banner': 'patriot',
  'battle-hymn-of-the-republic': 'patriot',
  'god-save-the-queen': 'royal',
  'deilig-er-jorden': 'sacred',
  'nearer-my-god-to-thee': 'sacred',
  'alltid-freidig': 'sacred',
  'vem-kan-segla': 'nordic',
  'mellom-bakkar-og-berg': 'nordic',
  krakevisa: 'nordic',
  'per-spelmann': 'nordic',
  'ievan-polkka': 'nordic',
  'bruremarsj-fra-lodingen': 'nordic',
  greensleeves: 'tudor',
  'daisy-bell': 'retro',
};

/**
 * Resolves the active costume theme from user selection, built-in song ID,
 * or imported MIDI song title keywords.
 */
export function resolveOutfitTheme(
  songId?: string,
  songTitle?: string,
  userTheme: OutfitThemeId = 'auto',
): ResolvedOutfitTheme {
  if (userTheme !== 'auto') {
    return userTheme;
  }
  if (songId && SONG_THEME_MAP[songId]) {
    return SONG_THEME_MAP[songId];
  }
  const title = songTitle ?? '';
  if (/country|road|virginia|cowboy|western|wagon|ranch|texas|saddle|rodeo|tennessee|kentucky|jolene/i.test(title)) {
    return 'western';
  }
  if (/shanty|sailor|sea|ocean|ship|captain|wellerman|drunken|anchor|harbor|harbour/i.test(title)) {
    return 'shanty';
  }
  if (/scot|highland|loch|skye|caledonia|tartan|auld/i.test(title)) {
    return 'highland';
  }
  if (/irish|dublin|whiskey|beer|ale|pint|tavern|pub|rover|molly|galway|finnegan/i.test(title)) {
    return 'tavern';
  }
  if (/silent night|glade jul|christmas|jingle|winter|snow|noel|faithful|adeste|bethlehem|jul\b/i.test(title)) {
    return 'winter';
  }
  if (/soviet|ussr|red army|katyusha|kalinka|polyushko|moscow|russian|kremlin/i.test(title)) {
    return 'red-army';
  }
  if (/star[- ]spangled|battle hymn|republic|america|yankee|patriot|liberty|freedom|banner/i.test(title)) {
    return 'patriot';
  }
  if (/god save|queen|king|royal|britannia|british|london|crown|westminster/i.test(title)) {
    return 'royal';
  }
  if (/grace|hallelujah|alleluia|ave|maria|kyrie|gloria|requiem|hymn|holy|psalm|amen|jorden|nearer|bethany|nærmere|freidig|frejdig|weyse/i.test(title)) {
    return 'sacred';
  }
  if (/norsk|norge|nordic|fjord|viking|vise|spelmann|kråke|seile|segla|bakkar|berg|fjell|bruremarsj|lødingen|lodingen|ievan|polkka|polka|loituma|finnish/i.test(title)) {
    return 'nordic';
  }
  if (/greensleeves|scarborough|medieval|tudor|castle|king|queen|bard|madrigal/i.test(title)) {
    return 'tudor';
  }
  if (/daisy|robot|synth|cyber|space|computer|electric|techno|hal|pixel/i.test(title)) {
    return 'retro';
  }
  return 'sacred';
}

export interface StageAtmosphere {
  hemiSky: number;
  hemiGround: number;
  bounceColor: number;
  haloColor: number;
  backdropColor: number;
  moteTint: number;
}

const THEME_ATMOSPHERES: Record<ResolvedOutfitTheme, StageAtmosphere> = {
  none: {
    hemiSky: 0x7da2d4,
    hemiGround: 0x181312,
    bounceColor: 0xffb48a,
    haloColor: 0xbad4f5,
    backdropColor: 0x101829,
    moteTint: 0xfff3d8,
  },
  highland: {
    hemiSky: 0x6ea0c8,
    hemiGround: 0x101c1a,
    bounceColor: 0xdca878,
    haloColor: 0x90d0e8,
    backdropColor: 0x0e1d26,
    moteTint: 0xd8f0ff,
  },
  tavern: {
    hemiSky: 0x9c7c58,
    hemiGround: 0x1f130c,
    bounceColor: 0xffa85c,
    haloColor: 0xffd296,
    backdropColor: 0x24160e,
    moteTint: 0xffcf87,
  },
  shanty: {
    hemiSky: 0x5c96b8,
    hemiGround: 0x0d1820,
    bounceColor: 0x7ec2d6,
    haloColor: 0x96d8ee,
    backdropColor: 0x0c1c28,
    moteTint: 0xb8f0ff,
  },
  western: {
    hemiSky: 0xb08064,
    hemiGround: 0x20130f,
    bounceColor: 0xff9a66,
    haloColor: 0xffc690,
    backdropColor: 0x261512,
    moteTint: 0xffd8a8,
  },
  sacred: {
    hemiSky: 0x9eaed6,
    hemiGround: 0x1b1610,
    bounceColor: 0xffd28a,
    haloColor: 0xfff0c8,
    backdropColor: 0x1b1a28,
    moteTint: 0xffe9a8,
  },
  winter: {
    hemiSky: 0x74a4d8,
    hemiGround: 0x101c22,
    bounceColor: 0xffca84,
    haloColor: 0xc8e8ff,
    backdropColor: 0x111d30,
    moteTint: 0xf0f8ff,
  },
  'red-army': {
    hemiSky: 0xd47864,
    hemiGround: 0x220d0d,
    bounceColor: 0xffb85c,
    haloColor: 0xff6e54,
    backdropColor: 0x240c10,
    moteTint: 0xffd27a,
  },
  patriot: {
    hemiSky: 0x5c8ad6,
    hemiGround: 0x201018,
    bounceColor: 0xffd89c,
    haloColor: 0x9ec4ff,
    backdropColor: 0x0f182c,
    moteTint: 0xffe6b8,
  },
  royal: {
    hemiSky: 0xc88476,
    hemiGround: 0x220d14,
    bounceColor: 0xffcf78,
    haloColor: 0xffe098,
    backdropColor: 0x220e16,
    moteTint: 0xffe8a8,
  },
  nordic: {
    hemiSky: 0x6ca8c8,
    hemiGround: 0x101622,
    bounceColor: 0x7cd6c4,
    haloColor: 0x9eb8ff,
    backdropColor: 0x0e1a28,
    moteTint: 0xb8ffe8,
  },
  tudor: {
    hemiSky: 0x8e7aa8,
    hemiGround: 0x1d111a,
    bounceColor: 0xe6a870,
    haloColor: 0xd6b0f0,
    backdropColor: 0x1f1224,
    moteTint: 0xf2d6ff,
  },
  retro: {
    hemiSky: 0x64b4c4,
    hemiGround: 0x0d181c,
    bounceColor: 0x68e2cc,
    haloColor: 0x90f0ff,
    backdropColor: 0x0c1e24,
    moteTint: 0x98fff0,
  },
};

export function getThemeStageAtmosphere(theme: ResolvedOutfitTheme): StageAtmosphere {
  return THEME_ATMOSPHERES[theme];
}

export type PersonalityId = 'giant' | 'maestro' | 'jovial' | 'scholar' | 'soulful' | 'diva';
export type PersonalityTraitId =
  | 'beard'
  | 'monocle-stache'
  | 'goatee'
  | 'glasses'
  | 'freckles-lashes'
  | 'diva-lashes';

export interface BlobPersonality {
  id: PersonalityId;
  trait: PersonalityTraitId;
  swayScale: number;
  nodWeight: number;
  leanScale: number;
  asymBrow: number;
  idleLidDrop: number;
  blushBoost: number;
  prideBoost: number;
  cockTilt: number;
  blinkRateScale: number;
}

const PERSONALITY_TABLE: Record<PersonalityId, BlobPersonality> = {
  giant: {
    id: 'giant',
    trait: 'beard',
    swayScale: 0.65,
    nodWeight: 0.62,
    leanScale: 0.65,
    asymBrow: 0.0,
    idleLidDrop: 0.16,
    blushBoost: 0.02,
    prideBoost: 0.0,
    cockTilt: 0.05,
    blinkRateScale: 1.25,
  },
  maestro: {
    id: 'maestro',
    trait: 'monocle-stache',
    swayScale: 0.78,
    nodWeight: 0.75,
    leanScale: 0.85,
    asymBrow: 0.15,
    idleLidDrop: 0.06,
    blushBoost: 0.0,
    prideBoost: 0.03,
    cockTilt: 0.08,
    blinkRateScale: 1.1,
  },
  jovial: {
    id: 'jovial',
    trait: 'goatee',
    swayScale: 1.22,
    nodWeight: 1.28,
    leanScale: 1.08,
    asymBrow: 0.02,
    idleLidDrop: 0.0,
    blushBoost: 0.10,
    prideBoost: 0.02,
    cockTilt: 0.12,
    blinkRateScale: 0.92,
  },
  scholar: {
    id: 'scholar',
    trait: 'glasses',
    swayScale: 1.05,
    nodWeight: 0.95,
    leanScale: 1.32,
    asymBrow: 0.05,
    idleLidDrop: 0.02,
    blushBoost: 0.04,
    prideBoost: 0.02,
    cockTilt: 0.15,
    blinkRateScale: 0.85,
  },
  soulful: {
    id: 'soulful',
    trait: 'freckles-lashes',
    swayScale: 1.15,
    nodWeight: 0.92,
    leanScale: 1.18,
    asymBrow: 0.0,
    idleLidDrop: 0.04,
    blushBoost: 0.09,
    prideBoost: 0.02,
    cockTilt: 0.20,
    blinkRateScale: 0.95,
  },
  diva: {
    id: 'diva',
    trait: 'diva-lashes',
    swayScale: 1.30,
    nodWeight: 1.15,
    leanScale: 1.36,
    asymBrow: 0.06,
    idleLidDrop: 0.0,
    blushBoost: 0.08,
    prideBoost: 0.065,
    cockTilt: 0.16,
    blinkRateScale: 0.88,
  },
};

const FALLBACK_PERSONALITIES: PersonalityId[] = ['maestro', 'jovial', 'scholar', 'diva', 'giant', 'soulful'];

export function getBlobPersonality(role: string, voiceIndex: number): BlobPersonality {
  switch (role) {
    case 'SUB':
      return PERSONALITY_TABLE.giant;
    case 'BASS':
      return PERSONALITY_TABLE.maestro;
    case 'BARI':
      return PERSONALITY_TABLE.jovial;
    case 'TENOR':
      return PERSONALITY_TABLE.scholar;
    case 'ALTO':
      return PERSONALITY_TABLE.soulful;
    case 'LEAD':
      return PERSONALITY_TABLE.diva;
    default: {
      const idx = ((voiceIndex % FALLBACK_PERSONALITIES.length) + FALLBACK_PERSONALITIES.length) % FALLBACK_PERSONALITIES.length;
      return PERSONALITY_TABLE[FALLBACK_PERSONALITIES[idx]];
    }
  }
}

function createClayMaterial(
  colorHex: number,
  bumpMap?: THREE.Texture,
  roughnessMap?: THREE.Texture,
  disposables?: DisposableAsset[],
  options?: {
    roughness?: number;
    metalness?: number;
    sheen?: number;
    sheenColor?: number;
    emissive?: number;
    emissiveIntensity?: number;
    side?: THREE.Side;
  },
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: options?.roughness ?? 0.76,
    metalness: options?.metalness ?? 0.0,
    sheen: options?.sheen ?? 0.65,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(options?.sheenColor ?? 0xffffff).lerp(new THREE.Color(colorHex), 0.35),
    emissive: options?.emissive ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? 0.0,
    side: options?.side ?? THREE.FrontSide,
    ...(bumpMap ? { bumpMap, bumpScale: 0.0022 } : {}),
    ...(roughnessMap ? { roughnessMap } : {}),
  });
  disposables?.push(mat);
  return mat;
}

function trackGeo<T extends THREE.BufferGeometry>(geo: T, disposables?: DisposableAsset[]): T {
  disposables?.push(geo);
  return geo;
}

/**
 * Builds a crisp sculpted 5-pointed star emblem out of tapered clay arms & center boss.
 */
function createFivePointStarMesh(
  radius: number,
  depth: number,
  mat: THREE.Material,
  disposables: DisposableAsset[],
): THREE.Group {
  const starGroup = new THREE.Group();
  const armGeo = trackGeo(new THREE.ConeGeometry(radius * 0.30, radius * 0.92, 4), disposables);
  armGeo.scale(1.0, 1.0, Math.max(0.25, depth / Math.max(0.01, radius * 0.30)));
  for (let p = 0; p < 5; p++) {
    const arm = new THREE.Mesh(armGeo, mat);
    const ang = (p / 5) * Math.PI * 2;
    arm.position.set(Math.sin(ang) * radius * 0.42, Math.cos(ang) * radius * 0.42, 0);
    arm.rotation.z = -ang;
    starGroup.add(arm);
  }
  const coreGeo = trackGeo(new THREE.SphereGeometry(radius * 0.32, 10, 8), disposables);
  const core = new THREE.Mesh(coreGeo, mat);
  core.scale.set(1, 1, 0.45);
  starGroup.add(core);
  return starGroup;
}

export interface PersonalityFaceBuildResult {
  group: THREE.Group;
  eyeAnchorGroup: THREE.Group;
  mouthAnchorGroup: THREE.Group;
}

/**
 * Builds sculpted matte-clay personality facial features (beard, handlebar stache & monocle,
 * goatee, spectacles, freckles, or diva lashes) attached to `faceGroup`.
 */
export function buildPersonalityFaceMeshes(
  personality: BlobPersonality,
  profile: BlobProfile,
  bumpMap: THREE.Texture | undefined,
  roughnessMap: THREE.Texture | undefined,
  disposables: DisposableAsset[],
): PersonalityFaceBuildResult {
  const group = new THREE.Group();
  const eyeAnchorGroup = new THREE.Group();
  const mouthAnchorGroup = new THREE.Group();
  group.add(eyeAnchorGroup);
  group.add(mouthAnchorGroup);

  const rAtEye = evaluateBlobRadiusAtHeight(profile, profile.eyeYRatio);
  const eyeZCurve = -Math.pow(profile.eyeSpacing, 2) / (2 * Math.max(0.22, rAtEye));
  const faceCenterRatio = (profile.eyeYRatio + profile.mouthYRatio) * 0.5;
  const rCenter = evaluateBlobRadiusAtHeight(profile, faceCenterRatio);
  const zDiffEye = rAtEye - rCenter;
  const rAtMouth = evaluateBlobRadiusAtHeight(profile, profile.mouthYRatio);
  const zDiffMouth = rAtMouth - rCenter;

  const hairColor = new THREE.Color(profile.colorHex).multiplyScalar(0.38).getHex();
  const hairMat = createClayMaterial(hairColor, bumpMap, roughnessMap, disposables, { roughness: 0.82 });
  const brassMat = createClayMaterial(0xd9b05b, bumpMap, roughnessMap, disposables, {
    roughness: 0.28,
    metalness: 0.78,
    sheen: 0.2,
  });
  const frameMat = createClayMaterial(0x1f2532, bumpMap, roughnessMap, disposables, {
    roughness: 0.36,
    metalness: 0.35,
  });

  if (personality.trait === 'beard') {
    // Plush wide curved clay beard nestled neatly below lower lip
    const beardGeo = trackGeo(new THREE.SphereGeometry(profile.baseRadius * 0.34, 18, 14), disposables);
    beardGeo.scale(1.18, 0.92, 0.42);
    const beard = new THREE.Mesh(beardGeo, hairMat);
    beard.position.set(0, -0.105, zDiffMouth - 0.008);
    beard.castShadow = true;
    mouthAnchorGroup.add(beard);

    // Side stache puffs flanking mouth corners
    const puffGeo = trackGeo(new THREE.SphereGeometry(0.036, 12, 10), disposables);
    puffGeo.scale(1.45, 0.72, 0.55);
    for (const side of [-1, 1]) {
      const puff = new THREE.Mesh(puffGeo, hairMat);
      puff.position.set(side * 0.058, 0.022, zDiffMouth + 0.012);
      puff.rotation.z = -side * 0.28;
      mouthAnchorGroup.add(puff);
    }
  } else if (personality.trait === 'monocle-stache') {
    // Curled handlebar mustache above upper lip + right-eye brass monocle
    const curlGeo = trackGeo(new THREE.TorusGeometry(0.032, 0.012, 8, 16, Math.PI * 0.95), disposables);
    for (const side of [-1, 1]) {
      const stache = new THREE.Mesh(curlGeo, hairMat);
      stache.position.set(side * 0.044, 0.030, zDiffMouth + 0.016);
      stache.rotation.z = side > 0 ? 0.35 : Math.PI - 0.35;
      stache.scale.set(1.25, 0.85, 0.65);
      mouthAnchorGroup.add(stache);
    }

    const rimRadius = profile.eyeScale * 1.24;
    const monocleGeo = trackGeo(new THREE.TorusGeometry(rimRadius, 0.009, 10, 24), disposables);
    const monocle = new THREE.Mesh(monocleGeo, brassMat);
    monocle.position.set(profile.eyeSpacing, 0, zDiffEye + eyeZCurve + profile.eyeScale * 0.84);
    monocle.rotation.y = 0.14;
    eyeAnchorGroup.add(monocle);

    // Delicate monocle cord descending gently down the cheek
    const cordGeo = trackGeo(new THREE.CylinderGeometry(0.003, 0.003, 0.14, 6), disposables);
    const cord = new THREE.Mesh(cordGeo, brassMat);
    cord.position.set(
      profile.eyeSpacing + rimRadius * 0.88,
      -0.072,
      zDiffEye + eyeZCurve + profile.eyeScale * 0.68,
    );
    cord.rotation.z = -0.18;
    eyeAnchorGroup.add(cord);
  } else if (personality.trait === 'goatee') {
    // Crisp sculpted chin goatee safely beneath lower lip
    const goateeGeo = trackGeo(new THREE.ConeGeometry(0.052, 0.095, 14), disposables);
    goateeGeo.rotateX(Math.PI);
    goateeGeo.scale(1.0, 1.0, 0.45);
    const goatee = new THREE.Mesh(goateeGeo, hairMat);
    goatee.position.set(0, -0.072, zDiffMouth + 0.006);
    mouthAnchorGroup.add(goatee);
  } else if (personality.trait === 'glasses') {
    // Round sculpted spectacles framing eyes cleanly
    const rimRadius = profile.eyeScale * 1.32;
    const rimGeo = trackGeo(new THREE.TorusGeometry(rimRadius, 0.0095, 10, 24), disposables);
    const zFrame = zDiffEye + eyeZCurve + profile.eyeScale * 0.82;
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(rimGeo, frameMat);
      lens.position.set(side * profile.eyeSpacing, 0, zFrame);
      lens.rotation.y = side * 0.16;
      eyeAnchorGroup.add(lens);
    }
    const bridgeGeo = trackGeo(
      new THREE.CylinderGeometry(0.007, 0.007, Math.max(0.04, (profile.eyeSpacing - rimRadius) * 2.1), 8),
      disposables,
    );
    bridgeGeo.rotateZ(Math.PI * 0.5);
    const bridge = new THREE.Mesh(bridgeGeo, frameMat);
    bridge.position.set(0, 0.006, zFrame + 0.012);
    eyeAnchorGroup.add(bridge);
  } else if (personality.trait === 'freckles-lashes') {
    // Soft outer eye lashes + 3 tiny freckles per cheek
    const lashGeo = trackGeo(new THREE.CapsuleGeometry(0.0055, 0.022, 4, 8), disposables);
    const freckleGeo = trackGeo(new THREE.SphereGeometry(0.0065, 8, 6), disposables);
    const freckleMat = createClayMaterial(0xc46874, bumpMap, roughnessMap, disposables, { roughness: 0.85 });
    for (const side of [-1, 1]) {
      const lash = new THREE.Mesh(lashGeo, hairMat);
      lash.position.set(
        side * (profile.eyeSpacing + profile.eyeScale * 0.92),
        profile.eyeScale * 0.45,
        zDiffEye + eyeZCurve + profile.eyeScale * 0.65,
      );
      lash.rotation.z = -side * 0.72;
      eyeAnchorGroup.add(lash);

      const offsets: Array<[number, number]> = [
        [0.0, -0.02],
        [0.024, -0.032],
        [-0.018, -0.040],
      ];
      for (const [ox, oy] of offsets) {
        const dot = new THREE.Mesh(freckleGeo, freckleMat);
        dot.scale.set(1, 1, 0.4);
        dot.position.set(
          side * profile.eyeSpacing * 1.15 + ox,
          oy - profile.eyeScale * 0.75,
          zDiffEye + eyeZCurve + profile.eyeScale * 0.50,
        );
        eyeAnchorGroup.add(dot);
      }
    }
  } else if (personality.trait === 'diva-lashes') {
    // Winged double lashes + tiny cheek beauty mark
    const lashGeo = trackGeo(new THREE.CapsuleGeometry(0.0065, 0.028, 4, 8), disposables);
    const markGeo = trackGeo(new THREE.SphereGeometry(0.008, 8, 6), disposables);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const lash = new THREE.Mesh(lashGeo, frameMat);
        lash.position.set(
          side * (profile.eyeSpacing + profile.eyeScale * (0.86 + k * 0.16)),
          profile.eyeScale * (0.55 - k * 0.24),
          zDiffEye + eyeZCurve + profile.eyeScale * 0.68,
        );
        lash.rotation.z = -side * (0.58 + k * 0.34);
        eyeAnchorGroup.add(lash);
      }
    }
    const mark = new THREE.Mesh(markGeo, frameMat);
    mark.scale.set(1, 1, 0.4);
    mark.position.set(
      profile.eyeSpacing * 1.18,
      -profile.eyeScale * 1.05,
      zDiffEye + eyeZCurve + profile.eyeScale * 0.45,
    );
    eyeAnchorGroup.add(mark);
  }

  return { group, eyeAnchorGroup, mouthAnchorGroup };
}

export interface BlobOutfitBuildResult {
  hatGroup: THREE.Group;
  collarGroup: THREE.Group;
  crownYRatio: number;
  collarYRatio: number;
  animatedHalo: THREE.Object3D | null;
}

/**
 * Builds sculpted matte-clay 3D headwear + chest collar/scarf tailored to the song's outfit theme
 * and the singer's voice role, using exact disposable tracking for zero WebGL leaks.
 */
export function buildBlobOutfitMeshes(
  theme: ResolvedOutfitTheme,
  role: string,
  voiceIndex: number,
  profile: BlobProfile,
  bumpMap: THREE.Texture | undefined,
  roughnessMap: THREE.Texture | undefined,
  disposables: DisposableAsset[],
): BlobOutfitBuildResult {
  const hatGroup = new THREE.Group();
  const collarGroup = new THREE.Group();
  let animatedHalo: THREE.Object3D | null = null;
  const crownYRatio = 0.94;
  const collarYRatio = 0.35;

  if (theme === 'none') {
    return { hatGroup, collarGroup, crownYRatio, collarYRatio, animatedHalo };
  }

  const rCrown = evaluateBlobRadiusAtHeight(profile, crownYRatio);
  const rCollar = evaluateBlobRadiusAtHeight(profile, collarYRatio);
  const isDeep = role === 'SUB' || role === 'BASS';
  const isHigh = role === 'LEAD' || role === 'ALTO';

  const makeMat = (hex: number, opts?: Parameters<typeof createClayMaterial>[4]) =>
    createClayMaterial(hex, bumpMap, roughnessMap, disposables, opts);

  if (theme === 'highland') {
    const tartanColors = [0x1c5c4a, 0x264872, 0x8f2836, 0x5d2c4b, 0x1e4e5c, 0xa83840];
    const capColor = tartanColors[voiceIndex % tartanColors.length];
    const capMat = makeMat(capColor, { roughness: 0.80 });
    const bandMat = makeMat(0xb82e3b, { roughness: 0.78 });
    const pomMat = makeMat(0xe63b4b, { roughness: 0.85 });
    const silverMat = makeMat(0xdce2ec, { roughness: 0.25, metalness: 0.78 });
    const featherMat = makeMat(0xf4efe4, { roughness: 0.72 });
    const goldMat = makeMat(0xe2b856, { roughness: 0.28, metalness: 0.74 });

    // Tam o' Shanter beret + tartan band + silver clan badge & miniature upright feather
    const discGeo = trackGeo(new THREE.SphereGeometry(rCrown * 1.18, 20, 14), disposables);
    discGeo.scale(1.06, 0.32, 1.06);
    const disc = new THREE.Mesh(discGeo, capMat);
    disc.position.y = rCrown * 0.22;
    disc.rotation.z = (voiceIndex % 2 === 0 ? 1 : -1) * 0.14;
    disc.castShadow = true;
    hatGroup.add(disc);

    const bandGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.84, rCrown * 0.10, 10, 24), disposables);
    bandGeo.rotateX(Math.PI * 0.5);
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = rCrown * 0.04;
    hatGroup.add(band);

    const pomGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.22, 12, 10), disposables);
    const pom = new THREE.Mesh(pomGeo, pomMat);
    pom.position.set(0, rCrown * 0.42, 0);
    hatGroup.add(pom);

    const badgeGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.15, rCrown * 0.15, rCrown * 0.05, 14), disposables);
    badgeGeo.rotateX(Math.PI * 0.5);
    const badge = new THREE.Mesh(badgeGeo, silverMat);
    badge.position.set(-rCrown * 0.78, rCrown * 0.12, rCrown * 0.46);
    badge.rotation.y = -0.85;
    hatGroup.add(badge);

    const featherGeo = trackGeo(new THREE.CapsuleGeometry(rCrown * 0.055, rCrown * 0.38, 6, 10), disposables);
    const feather = new THREE.Mesh(featherGeo, featherMat);
    feather.position.set(-rCrown * 0.82, rCrown * 0.34, rCrown * 0.44);
    feather.rotation.set(-0.08, -0.35, 0.28);
    hatGroup.add(feather);

    // Draped plaid scarf + hanging chest tail with criss-cross tartan stripes, tassels & gold kilt pin
    const scarfMat = makeMat(voiceIndex % 2 === 0 ? 0x1c5c4a : 0x9b2d3b, { roughness: 0.82 });
    const stripeMat = makeMat(0xecd696, { roughness: 0.78 });
    const scarfRingGeo = trackGeo(
      new THREE.TorusGeometry(rCollar * 0.99, rCollar * 0.105, 12, 28),
      disposables,
    );
    scarfRingGeo.rotateX(Math.PI * 0.5);
    const scarfRing = new THREE.Mesh(scarfRingGeo, scarfMat);
    scarfRing.castShadow = true;
    collarGroup.add(scarfRing);

    const tailGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.26, rCollar * 0.44, rCollar * 0.07), disposables);
    const tail = new THREE.Mesh(tailGeo, bandMat);
    tail.position.set(rCollar * 0.22, -rCollar * 0.22, rCollar * 0.96);
    tail.rotation.set(-0.22, 0.2, 0.15);
    collarGroup.add(tail);

    const hStripeGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.27, rCollar * 0.035, rCollar * 0.082), disposables);
    const vStripeGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.035, rCollar * 0.43, rCollar * 0.082), disposables);
    const hStripe = new THREE.Mesh(hStripeGeo, stripeMat);
    hStripe.position.set(0, -0.04 * rCollar, 0);
    tail.add(hStripe);
    const vStripe = new THREE.Mesh(vStripeGeo, stripeMat);
    vStripe.position.set(-rCollar * 0.04, 0, 0);
    tail.add(vStripe);

    const tasselGeo = trackGeo(new THREE.CapsuleGeometry(rCollar * 0.022, rCollar * 0.08, 4, 8), disposables);
    for (let tIdx = -1; tIdx <= 1; tIdx++) {
      const tassel = new THREE.Mesh(tasselGeo, stripeMat);
      tassel.position.set(tIdx * rCollar * 0.075, -rCollar * 0.27, 0);
      tail.add(tassel);
    }

    const pinGeo = trackGeo(new THREE.CapsuleGeometry(rCollar * 0.016, rCollar * 0.12, 4, 8), disposables);
    pinGeo.rotateZ(Math.PI * 0.35);
    const kiltPin = new THREE.Mesh(pinGeo, goldMat);
    kiltPin.position.set(rCollar * 0.06, -rCollar * 0.10, rCollar * 0.045);
    tail.add(kiltPin);
  } else if (theme === 'tavern') {
    const tweedColors = [0x4c4034, 0x3b4d3e, 0x62442f, 0x52353d, 0x38424d, 0x6d563c];
    const tweedMat = makeMat(tweedColors[voiceIndex % tweedColors.length], { roughness: 0.84 });
    const peakMat = makeMat(0x2a231e, { roughness: 0.78 });
    const leatherMat = makeMat(0x3a2416, { roughness: 0.62 });
    const neckMat = makeMat(isHigh ? 0xc26c3a : 0x8f342d, { roughness: 0.80 });
    const shamrockMat = makeMat(0x2d9c4b, { roughness: 0.62 });
    const brassMat = makeMat(0xd9b05b, { roughness: 0.30, metalness: 0.72 });

    // Irish flat cap + front brim + crown button + 3-leaf shamrock pin
    const domeGeo = trackGeo(new THREE.SphereGeometry(rCrown * 1.06, 20, 14), disposables);
    domeGeo.scale(1.02, 0.42, 1.15);
    const dome = new THREE.Mesh(domeGeo, tweedMat);
    dome.position.set(0, rCrown * 0.16, rCrown * 0.08);
    dome.rotation.x = 0.08;
    dome.castShadow = true;
    hatGroup.add(dome);

    const brimGeo = trackGeo(
      new THREE.CylinderGeometry(rCrown * 0.96, rCrown * 1.04, rCrown * 0.06, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      disposables,
    );
    brimGeo.scale(0.95, 1.0, 0.65);
    const brim = new THREE.Mesh(brimGeo, peakMat);
    brim.position.set(0, rCrown * 0.04, rCrown * 0.56);
    brim.rotation.x = 0.12;
    hatGroup.add(brim);

    const btnGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.10, 10, 8), disposables);
    const btn = new THREE.Mesh(btnGeo, peakMat);
    btn.scale.set(1, 0.5, 1);
    btn.position.set(0, rCrown * 0.39, 0.02);
    hatGroup.add(btn);

    // Sculpted 3-leaf emerald shamrock helper placed on hat side & neckerchief pin
    const buildShamrock = (scale: number): THREE.Group => {
      const sGroup = new THREE.Group();
      const leafGeo = trackGeo(new THREE.SphereGeometry(scale, 8, 8), disposables);
      const offsets: Array<[number, number]> = [
        [0, scale * 0.95],
        [-scale * 0.88, -scale * 0.32],
        [scale * 0.88, -scale * 0.32],
      ];
      for (const [lx, ly] of offsets) {
        const leaf = new THREE.Mesh(leafGeo, shamrockMat);
        leaf.scale.set(1, 1, 0.45);
        leaf.position.set(lx, ly, 0);
        sGroup.add(leaf);
      }
      const stemGeo = trackGeo(new THREE.CylinderGeometry(scale * 0.22, scale * 0.16, scale * 1.15, 6), disposables);
      const stem = new THREE.Mesh(stemGeo, shamrockMat);
      stem.position.set(0, -scale * 0.95, 0);
      stem.rotation.z = 0.16;
      sGroup.add(stem);
      return sGroup;
    };
    const hatShamrock = buildShamrock(rCrown * 0.085);
    hatShamrock.position.set(rCrown * 0.88, rCrown * 0.18, rCrown * 0.48);
    hatShamrock.rotation.y = 0.85;
    hatGroup.add(hatShamrock);

    // Rolled tavern neckerchief + folded V-flap + shamrock pin + suspender straps w/ brass buckles
    const kerchiefGeo = trackGeo(
      new THREE.TorusGeometry(rCollar * 0.98, rCollar * 0.085, 10, 26),
      disposables,
    );
    kerchiefGeo.rotateX(Math.PI * 0.5);
    const kerchief = new THREE.Mesh(kerchiefGeo, neckMat);
    collarGroup.add(kerchief);

    const flapGeo = trackGeo(new THREE.ConeGeometry(rCollar * 0.24, rCollar * 0.30, 4), disposables);
    flapGeo.rotateY(Math.PI * 0.25);
    flapGeo.rotateX(Math.PI);
    flapGeo.scale(1.05, 1.0, 0.28);
    const flap = new THREE.Mesh(flapGeo, neckMat);
    flap.position.set(0, -rCollar * 0.14, rCollar * 0.98);
    flap.rotation.x = -0.22;
    collarGroup.add(flap);

    const chestShamrock = buildShamrock(rCollar * 0.048);
    chestShamrock.position.set(0, -rCollar * 0.02, rCollar * 1.05);
    collarGroup.add(chestShamrock);

    const strapGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.10, rCollar * 0.34, rCollar * 0.06), disposables);
    const buckleGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.125, rCollar * 0.08, rCollar * 0.075), disposables);
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(strapGeo, leatherMat);
      strap.position.set(side * rCollar * 0.48, -rCollar * 0.14, rCollar * 0.84);
      strap.rotation.set(-0.2, side * 0.38, -side * 0.08);
      collarGroup.add(strap);

      const buckle = new THREE.Mesh(buckleGeo, brassMat);
      buckle.position.set(side * rCollar * 0.48, -rCollar * 0.22, rCollar * 0.87);
      buckle.rotation.set(-0.2, side * 0.38, -side * 0.08);
      collarGroup.add(buckle);
    }
  } else if (theme === 'shanty') {
    const navyMat = makeMat(0x1b2d4a, { roughness: 0.74 });
    const goldMat = makeMat(0xe2b74f, { roughness: 0.32, metalness: 0.68 });
    const oilskinMat = makeMat(0xd99e26, { roughness: 0.64 });
    const whiteMat = makeMat(0xece9df, { roughness: 0.78 });
    const crimsonMat = makeMat(0xb82e3b, { roughness: 0.76 });

    if (isDeep) {
      // Captain's peaked navy cap with gold anchor crest & captain shoulder boards
      const capGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 1.04, rCrown * 0.92, rCrown * 0.34, 20), disposables);
      const cap = new THREE.Mesh(capGeo, navyMat);
      cap.position.y = rCrown * 0.22;
      cap.castShadow = true;
      hatGroup.add(cap);

      const bandGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.93, rCrown * 0.06, 8, 22), disposables);
      bandGeo.rotateX(Math.PI * 0.5);
      const band = new THREE.Mesh(bandGeo, goldMat);
      band.position.y = rCrown * 0.08;
      hatGroup.add(band);

      // Sculpted gold anchor crest on front of captain cap
      const anchorGroup = new THREE.Group();
      anchorGroup.position.set(0, rCrown * 0.24, rCrown * 0.99);
      const shankGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.025, rCrown * 0.025, rCrown * 0.22, 8), disposables);
      anchorGroup.add(new THREE.Mesh(shankGeo, goldMat));
      const crossGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.02, rCrown * 0.02, rCrown * 0.14, 8), disposables);
      crossGeo.rotateZ(Math.PI * 0.5);
      const cross = new THREE.Mesh(crossGeo, goldMat);
      cross.position.y = rCrown * 0.06;
      anchorGroup.add(cross);
      const flukeGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.09, rCrown * 0.024, 6, 14, Math.PI), disposables);
      flukeGeo.rotateZ(Math.PI);
      const fluke = new THREE.Mesh(flukeGeo, goldMat);
      fluke.position.y = -rCrown * 0.03;
      anchorGroup.add(fluke);
      hatGroup.add(anchorGroup);

      const visorGeo = trackGeo(
        new THREE.CylinderGeometry(rCrown * 0.95, rCrown * 1.05, rCrown * 0.06, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
        disposables,
      );
      const visor = new THREE.Mesh(visorGeo, makeMat(0x101620, { roughness: 0.42 }));
      visor.position.set(0, rCrown * 0.04, rCrown * 0.45);
      visor.rotation.x = 0.16;
      hatGroup.add(visor);

      const boardGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.30, rCollar * 0.075, rCollar * 0.17), disposables);
      const barGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.045, rCollar * 0.085, rCollar * 0.18), disposables);
      for (const side of [-1, 1]) {
        const board = new THREE.Mesh(boardGeo, navyMat);
        board.position.set(side * rCollar * 0.86, rCollar * 0.06, 0.02);
        board.rotation.z = -side * 0.22;
        collarGroup.add(board);
        const bar = new THREE.Mesh(barGeo, goldMat);
        bar.position.set(side * rCollar * 0.92, rCollar * 0.05, 0.02);
        bar.rotation.z = -side * 0.22;
        collarGroup.add(bar);
      }
    } else {
      // Yellow sou'wester / deck hat + ribbed wool cuff
      const domeGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.96, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), disposables);
      const dome = new THREE.Mesh(domeGeo, oilskinMat);
      dome.position.y = rCrown * 0.02;
      dome.castShadow = true;
      hatGroup.add(dome);

      const cuffGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.94, rCrown * 0.085, 10, 24), disposables);
      cuffGeo.rotateX(Math.PI * 0.5);
      const cuff = new THREE.Mesh(cuffGeo, navyMat);
      cuff.position.y = rCrown * 0.05;
      hatGroup.add(cuff);

      const brimGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.94, rCrown * 1.28, rCrown * 0.14, 22, 1, true), disposables);
      const brimMat = makeMat(0xd99e26, { roughness: 0.64, side: THREE.DoubleSide });
      const brim = new THREE.Mesh(brimGeo, brimMat);
      brim.position.set(0, rCrown * 0.02, -rCrown * 0.06);
      brim.rotation.x = -0.14;
      hatGroup.add(brim);
    }

    // Striped sailor collar + knotted neckerchief & hanging tails
    const collarGeo = trackGeo(
      new THREE.TorusGeometry(rCollar * 1.01, rCollar * 0.085, 10, 26),
      disposables,
    );
    collarGeo.rotateX(Math.PI * 0.5);
    const collar = new THREE.Mesh(collarGeo, navyMat);
    collarGroup.add(collar);

    const stripeGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.03, rCollar * 0.024, 8, 26), disposables);
    stripeGeo.rotateX(Math.PI * 0.5);
    const stripe1 = new THREE.Mesh(stripeGeo, whiteMat);
    stripe1.position.y = rCollar * 0.052;
    collarGroup.add(stripe1);
    const stripe2 = new THREE.Mesh(stripeGeo, whiteMat);
    stripe2.position.y = -rCollar * 0.036;
    collarGroup.add(stripe2);

    const knotGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.085, 10, 8), disposables);
    const knot = new THREE.Mesh(knotGeo, isDeep ? goldMat : crimsonMat);
    knot.position.set(0, -rCollar * 0.04, rCollar * 1.05);
    collarGroup.add(knot);

    const nTailGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.095, rCollar * 0.26, rCollar * 0.045), disposables);
    for (const side of [-1, 1]) {
      const nTail = new THREE.Mesh(nTailGeo, isDeep ? navyMat : crimsonMat);
      nTail.position.set(side * rCollar * 0.075, -rCollar * 0.18, rCollar * 1.02);
      nTail.rotation.set(-0.22, side * 0.12, -side * 0.24);
      collarGroup.add(nTail);
    }
  } else if (theme === 'western') {
    const hatColors = [0x6e472b, 0x4b3324, 0x8a5c38, 0x2f2826, 0x7d4e2d, 0x9c6e46];
    const feltColor = hatColors[voiceIndex % hatColors.length];
    const feltMat = makeMat(feltColor, { roughness: 0.82 });
    const leatherMat = makeMat(0x2c1a12, { roughness: 0.55 });
    const buckleMat = makeMat(0xe4b855, { roughness: 0.28, metalness: 0.78 });
    const bandanaMat = makeMat(voiceIndex % 2 === 0 ? 0xb53434 : 0x2c6085, { roughness: 0.80 });
    const trimMat = makeMat(0xf4e8cb, { roughness: 0.78 });

    // Cowboy hat with curled side brim + tall pinched crown + band + buckle
    const brimGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 1.48, rCrown * 1.54, rCrown * 0.06, 24), disposables);
    brimGeo.scale(1.08, 1.0, 0.94);
    const brim = new THREE.Mesh(brimGeo, feltMat);
    brim.position.y = rCrown * 0.06;
    brim.castShadow = true;
    hatGroup.add(brim);

    // Upturned side-brim curls for authentic western silhouette
    const sideCurlGeo = trackGeo(
      new THREE.TorusGeometry(rCrown * 0.56, rCrown * 0.045, 8, 16, Math.PI * 0.55),
      disposables,
    );
    for (const side of [-1, 1]) {
      const curl = new THREE.Mesh(sideCurlGeo, feltMat);
      curl.position.set(side * rCrown * 1.24, rCrown * 0.13, 0);
      curl.rotation.y = Math.PI * 0.5;
      curl.rotation.x = side * 0.45;
      hatGroup.add(curl);
    }

    const crownGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.72, rCrown * 0.90, rCrown * 0.56, 18), disposables);
    const crown = new THREE.Mesh(crownGeo, feltMat);
    crown.position.y = rCrown * 0.34;
    crown.castShadow = true;
    hatGroup.add(crown);

    const bandGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.88, rCrown * 0.055, 8, 22), disposables);
    bandGeo.rotateX(Math.PI * 0.5);
    const band = new THREE.Mesh(bandGeo, leatherMat);
    band.position.y = rCrown * 0.14;
    hatGroup.add(band);

    const buckleGeo = trackGeo(new THREE.BoxGeometry(rCrown * 0.22, rCrown * 0.14, rCrown * 0.07), disposables);
    const buckle = new THREE.Mesh(buckleGeo, buckleMat);
    buckle.position.set(0, rCrown * 0.14, rCrown * 0.91);
    hatGroup.add(buckle);

    // Knotted western bandana on chest + knot + trim beads + gold sheriff star
    const neckGeo = trackGeo(new THREE.TorusGeometry(rCollar * 0.98, rCollar * 0.075, 10, 26), disposables);
    neckGeo.rotateX(Math.PI * 0.5);
    const neck = new THREE.Mesh(neckGeo, bandanaMat);
    collarGroup.add(neck);

    const bibGeo = trackGeo(new THREE.ConeGeometry(rCollar * 0.36, rCollar * 0.42, 4), disposables);
    bibGeo.rotateY(Math.PI * 0.25);
    bibGeo.rotateX(Math.PI);
    bibGeo.scale(1.1, 1.0, 0.28);
    const bib = new THREE.Mesh(bibGeo, bandanaMat);
    bib.position.set(0, -rCollar * 0.19, rCollar * 0.96);
    bib.rotation.x = -0.24;
    collarGroup.add(bib);

    const bKnotGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.082, 10, 8), disposables);
    const bKnot = new THREE.Mesh(bKnotGeo, bandanaMat);
    bKnot.position.set(0, -rCollar * 0.02, rCollar * 1.05);
    collarGroup.add(bKnot);

    const sheriffStar = createFivePointStarMesh(rCollar * 0.125, rCollar * 0.035, buckleMat, disposables);
    sheriffStar.position.set(-rCollar * 0.46, -rCollar * 0.14, rCollar * 0.88);
    sheriffStar.rotation.y = -0.45;
    collarGroup.add(sheriffStar);

    const beadGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.028, 6, 6), disposables);
    for (let b = -2; b <= 2; b++) {
      const bead = new THREE.Mesh(beadGeo, trimMat);
      bead.position.set(b * rCollar * 0.065, -rCollar * (0.28 - Math.abs(b) * 0.035), rCollar * 1.01);
      collarGroup.add(bead);
    }
  } else if (theme === 'sacred') {
    const haloMat = makeMat(0xf7d074, {
      roughness: 0.22,
      metalness: 0.72,
      emissive: 0xd99b26,
      emissiveIntensity: 0.45,
    });
    const robeMat = makeMat(isDeep ? 0x3b264d : isHigh ? 0x7b2236 : 0x26446b, { roughness: 0.78 });
    const trimMat = makeMat(0xe2b961, { roughness: 0.42, metalness: 0.45 });
    const surpliceMat = makeMat(0xf4f0e8, { roughness: 0.82 });

    // Floating double golden halo + 4 tiny orbiting star sparks
    const haloAnchor = new THREE.Group();
    haloAnchor.position.set(0, rCrown * 0.56, -rCrown * 0.06);
    const haloGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.88, rCrown * 0.08, 12, 28), disposables);
    haloGeo.rotateX(Math.PI * 0.44);
    haloAnchor.add(new THREE.Mesh(haloGeo, haloMat));

    const outerHaloGeo = trackGeo(new THREE.TorusGeometry(rCrown * 1.06, rCrown * 0.028, 8, 28), disposables);
    outerHaloGeo.rotateX(Math.PI * 0.44);
    haloAnchor.add(new THREE.Mesh(outerHaloGeo, haloMat));

    const sparkGeo = trackGeo(new THREE.OctahedronGeometry(rCrown * 0.075, 0), disposables);
    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
      const spark = new THREE.Mesh(sparkGeo, haloMat);
      spark.position.set(
        Math.cos(ang) * rCrown * 1.16,
        Math.sin(ang) * rCrown * 0.16,
        Math.sin(ang) * rCrown * 0.95,
      );
      haloAnchor.add(spark);
    }
    hatGroup.add(haloAnchor);
    animatedHalo = haloAnchor;

    // Sacred velvet choir collar + crisp white pleated surplice inner rim + gold cross stole
    const collarGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.01, rCollar * 0.09, 10, 26), disposables);
    collarGeo.rotateX(Math.PI * 0.5);
    const collar = new THREE.Mesh(collarGeo, robeMat);
    collarGroup.add(collar);

    const surpGeo = trackGeo(new THREE.TorusGeometry(rCollar * 0.99, rCollar * 0.045, 8, 26), disposables);
    surpGeo.rotateX(Math.PI * 0.5);
    const surp = new THREE.Mesh(surpGeo, surpliceMat);
    surp.position.y = rCollar * 0.07;
    collarGroup.add(surp);

    const stoleGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.28, rCollar * 0.46, rCollar * 0.06), disposables);
    const stole = new THREE.Mesh(stoleGeo, trimMat);
    stole.position.set(0, -rCollar * 0.20, rCollar * 0.98);
    stole.rotation.x = -0.22;
    collarGroup.add(stole);

    const crossVGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.045, rCollar * 0.20, rCollar * 0.04), disposables);
    const crossHGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.14, rCollar * 0.045, rCollar * 0.04), disposables);
    const crossV = new THREE.Mesh(crossVGeo, haloMat);
    crossV.position.set(0, -rCollar * 0.20, rCollar * 1.02);
    crossV.rotation.x = -0.22;
    collarGroup.add(crossV);
    const crossH = new THREE.Mesh(crossHGeo, haloMat);
    crossH.position.set(0, -rCollar * 0.15, rCollar * 1.025);
    crossH.rotation.x = -0.22;
    collarGroup.add(crossH);
  } else if (theme === 'nordic') {
    const steelMat = makeMat(0x7c8696, { roughness: 0.36, metalness: 0.68 });
    const brassMat = makeMat(0xd4ad5a, { roughness: 0.35, metalness: 0.65 });
    const hornMat = makeMat(0xefe6d2, { roughness: 0.55 });
    const furMat = makeMat(0x3b2f28, { roughness: 0.92 });
    const woolMat = makeMat(voiceIndex % 2 === 0 ? 0xb52b2b : 0x1e4a78, { roughness: 0.88 });
    const bunadMat = makeMat(voiceIndex % 2 === 0 ? 0x1d2638 : 0x6e1f2c, { roughness: 0.82 });
    const creamMat = makeMat(0xf0ece0, { roughness: 0.86 });
    const silverMat = makeMat(0xd4dce8, { roughness: 0.25, metalness: 0.82 });

    if (isDeep) {
      // Nordic iron helm + riveted brow band & nose guard + two-segment horns w/ brass collars
      const helmGeo = trackGeo(
        new THREE.SphereGeometry(rCrown * 0.98, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
        disposables,
      );
      const helm = new THREE.Mesh(helmGeo, steelMat);
      helm.position.y = rCrown * 0.02;
      helm.castShadow = true;
      hatGroup.add(helm);

      const bandGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.96, rCrown * 0.06, 8, 24), disposables);
      bandGeo.rotateX(Math.PI * 0.5);
      const band = new THREE.Mesh(bandGeo, brassMat);
      band.position.y = rCrown * 0.04;
      hatGroup.add(band);

      const ridgeGeo = trackGeo(new THREE.BoxGeometry(rCrown * 0.14, rCrown * 0.55, rCrown * 1.94), disposables);
      const ridge = new THREE.Mesh(ridgeGeo, brassMat);
      ridge.position.y = rCrown * 0.22;
      hatGroup.add(ridge);

      const nasalGeo = trackGeo(new THREE.BoxGeometry(rCrown * 0.14, rCrown * 0.22, rCrown * 0.08), disposables);
      const nasal = new THREE.Mesh(nasalGeo, steelMat);
      nasal.position.set(0, -rCrown * 0.05, rCrown * 0.99);
      hatGroup.add(nasal);

      const hornBaseGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.13, rCrown * 0.16, rCrown * 0.34, 10), disposables);
      const hornTipGeo = trackGeo(new THREE.ConeGeometry(rCrown * 0.13, rCrown * 0.36, 10), disposables);
      const ringGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.16, rCrown * 0.035, 6, 12), disposables);
      for (const side of [-1, 1]) {
        const hornGroup = new THREE.Group();
        hornGroup.position.set(side * rCrown * 0.96, rCrown * 0.24, 0);
        hornGroup.rotation.z = -side * 0.85;
        const hBase = new THREE.Mesh(hornBaseGeo, hornMat);
        hBase.position.y = rCrown * 0.14;
        hornGroup.add(hBase);
        const hTip = new THREE.Mesh(hornTipGeo, hornMat);
        hTip.position.set(-side * rCrown * 0.08, rCrown * 0.42, 0);
        hTip.rotation.z = side * 0.48;
        hornGroup.add(hTip);
        const hRing = new THREE.Mesh(ringGeo, brassMat);
        hRing.rotation.x = Math.PI * 0.5;
        hornGroup.add(hRing);
        hatGroup.add(hornGroup);
      }
    } else {
      // Norwegian knit wool topplue with beaded cuff & fluffy cream pom-pom
      const coneGeo = trackGeo(new THREE.ConeGeometry(rCrown * 0.95, rCrown * 0.92, 18), disposables);
      const hat = new THREE.Mesh(coneGeo, woolMat);
      hat.position.set(0, rCrown * 0.38, -rCrown * 0.06);
      hat.rotation.set(-0.22, 0, (voiceIndex % 2 === 0 ? 1 : -1) * 0.14);
      hat.castShadow = true;
      hatGroup.add(hat);

      const cuffGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.92, rCrown * 0.12, 10, 24), disposables);
      cuffGeo.rotateX(Math.PI * 0.5);
      const cuff = new THREE.Mesh(cuffGeo, creamMat);
      cuff.position.y = rCrown * 0.02;
      hatGroup.add(cuff);

      const beadGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.06, 8, 6), disposables);
      for (let b = 0; b < 8; b++) {
        const ang = (b / 8) * Math.PI * 2;
        const bead = new THREE.Mesh(beadGeo, woolMat);
        bead.position.set(Math.sin(ang) * rCrown * 1.02, rCrown * 0.03, Math.cos(ang) * rCrown * 1.02);
        hatGroup.add(bead);
      }

      const pomGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.22, 12, 10), disposables);
      const pom = new THREE.Mesh(pomGeo, creamMat);
      pom.position.set((voiceIndex % 2 === 0 ? -1 : 1) * rCrown * 0.12, rCrown * 0.80, -rCrown * 0.24);
      hatGroup.add(pom);
    }

    // Bunad collar (or fur cloak trim for Viking deep voices) + ornate 3-drop silver sølje brooch + chest lapels
    const collarGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.0, rCollar * 0.088, 10, 26), disposables);
    collarGeo.rotateX(Math.PI * 0.5);
    const collar = new THREE.Mesh(collarGeo, isDeep ? furMat : creamMat);
    collarGroup.add(collar);

    const lapelGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.16, rCollar * 0.30, rCollar * 0.05), disposables);
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(lapelGeo, isDeep ? brassMat : bunadMat);
      lapel.position.set(side * rCollar * 0.22, -rCollar * 0.14, rCollar * 0.96);
      lapel.rotation.set(-0.22, side * 0.22, -side * 0.28);
      collarGroup.add(lapel);
    }

    const soljeGeo = trackGeo(new THREE.CylinderGeometry(rCollar * 0.12, rCollar * 0.12, rCollar * 0.04, 14), disposables);
    soljeGeo.rotateX(Math.PI * 0.5);
    const solje = new THREE.Mesh(soljeGeo, silverMat);
    solje.position.set(0, -rCollar * 0.03, rCollar * 1.03);
    collarGroup.add(solje);

    const dropGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.035, 8, 6), disposables);
    for (const dx of [-0.06, 0, 0.06]) {
      const drop = new THREE.Mesh(dropGeo, silverMat);
      drop.scale.set(0.85, 1.35, 0.45);
      drop.position.set(dx * rCollar, -rCollar * 0.17, rCollar * 1.02);
      collarGroup.add(drop);
    }
  } else if (theme === 'tudor') {
    const velvetMat = makeMat(isDeep ? 0x5c1d34 : 0x2c4a38, { roughness: 0.78 });
    const crownCapMat = makeMat(0x7c1c30, { roughness: 0.80 });
    const goldMat = makeMat(0xebb955, { roughness: 0.24, metalness: 0.76 });
    const pearlMat = makeMat(0xf8f4ec, { roughness: 0.22, metalness: 0.12 });
    const featherMat = makeMat(0xf4eee4, { roughness: 0.72 });
    const ruffMat = makeMat(0xf2efe6, { roughness: 0.80 });

    if (isHigh) {
      // Golden Tudor royal circlet with crimson velvet cap inset + pearl-tipped spires
      const circletGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.88, rCrown * 0.075, 10, 24), disposables);
      circletGeo.rotateX(Math.PI * 0.5);
      const circlet = new THREE.Mesh(circletGeo, goldMat);
      circlet.position.y = rCrown * 0.14;
      hatGroup.add(circlet);

      const insetGeo = trackGeo(
        new THREE.SphereGeometry(rCrown * 0.84, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
        disposables,
      );
      const inset = new THREE.Mesh(insetGeo, crownCapMat);
      inset.position.y = rCrown * 0.12;
      inset.scale.set(1, 0.52, 1);
      hatGroup.add(inset);

      const spireGeo = trackGeo(new THREE.ConeGeometry(rCrown * 0.11, rCrown * 0.28, 6), disposables);
      const pearlGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.06, 8, 8), disposables);
      for (let s = 0; s < 5; s++) {
        const ang = (s / 5) * Math.PI * 2;
        const sx = Math.sin(ang) * rCrown * 0.86;
        const sz = Math.cos(ang) * rCrown * 0.86;
        const spire = new THREE.Mesh(spireGeo, goldMat);
        spire.position.set(sx, rCrown * 0.28, sz);
        hatGroup.add(spire);

        const pearl = new THREE.Mesh(pearlGeo, pearlMat);
        pearl.position.set(sx, rCrown * 0.43, sz);
        hatGroup.add(pearl);
      }
    } else {
      // Velvet Tudor flat cap + gold hat medallion + fuller two-part sweeping feather plume
      const beretGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 1.18, rCrown * 0.90, rCrown * 0.26, 20), disposables);
      const beret = new THREE.Mesh(beretGeo, velvetMat);
      beret.position.y = rCrown * 0.16;
      beret.rotation.z = (voiceIndex % 2 === 0 ? 1 : -1) * 0.12;
      beret.castShadow = true;
      hatGroup.add(beret);

      const medGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.14, rCrown * 0.14, rCrown * 0.05, 14), disposables);
      medGeo.rotateX(Math.PI * 0.5);
      const med = new THREE.Mesh(medGeo, goldMat);
      med.position.set(rCrown * 0.65, rCrown * 0.16, rCrown * 0.72);
      med.rotation.y = 0.72;
      hatGroup.add(med);

      const plumeGeo = trackGeo(new THREE.CapsuleGeometry(rCrown * 0.10, rCrown * 0.62, 6, 10), disposables);
      const plume1 = new THREE.Mesh(plumeGeo, featherMat);
      plume1.position.set(rCrown * 0.68, rCrown * 0.36, -rCrown * 0.12);
      plume1.rotation.set(-0.25, 0.2, -0.78);
      hatGroup.add(plume1);

      const plume2 = new THREE.Mesh(plumeGeo, featherMat);
      plume2.scale.set(0.82, 0.82, 0.82);
      plume2.position.set(rCrown * 0.62, rCrown * 0.44, -rCrown * 0.20);
      plume2.rotation.set(-0.32, 0.28, -0.58);
      hatGroup.add(plume2);
    }

    // Scalloped Elizabethan pleated lace ruff (14 overlapping clay lobes) + gold chain of office
    const ruffGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.04, rCollar * 0.085, 10, 24), disposables);
    ruffGeo.rotateX(Math.PI * 0.5);
    collarGroup.add(new THREE.Mesh(ruffGeo, ruffMat));

    const lobeGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.13, 10, 8), disposables);
    lobeGeo.scale(1.0, 0.58, 1.35);
    for (let l = 0; l < 14; l++) {
      const ang = (l / 14) * Math.PI * 2;
      const lobe = new THREE.Mesh(lobeGeo, ruffMat);
      lobe.position.set(Math.sin(ang) * rCollar * 1.07, 0, Math.cos(ang) * rCollar * 1.07);
      lobe.rotation.y = ang;
      collarGroup.add(lobe);
    }

    const linkGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.045, 8, 6), disposables);
    for (let c = -3; c <= 3; c++) {
      const ang = c * 0.28;
      const link = new THREE.Mesh(linkGeo, goldMat);
      link.position.set(Math.sin(ang) * rCollar * 1.05, -rCollar * (0.14 - Math.abs(c) * 0.025), Math.cos(ang) * rCollar * 1.05);
      collarGroup.add(link);
    }
  } else if (theme === 'retro') {
    const chromeMat = makeMat(0xc8d2df, { roughness: 0.28, metalness: 0.72 });
    const cushionMat = makeMat(0x1f2836, { roughness: 0.68 });
    const glowMat = makeMat(0x52e5cc, {
      roughness: 0.25,
      emissive: 0x26b8a0,
      emissiveIntensity: 0.55,
    });
    const bowMat = makeMat(isHigh ? 0xd94b64 : 0x2e7aa8, { roughness: 0.72 });

    // Vintage Bell Labs studio headphones + metallic ear-cup trim rings + boom mic arm
    const bandGeo = trackGeo(
      new THREE.TorusGeometry(profile.baseRadius * 0.88, profile.baseRadius * 0.075, 10, 22, Math.PI),
      disposables,
    );
    const band = new THREE.Mesh(bandGeo, chromeMat);
    band.position.y = -rCrown * 0.05;
    hatGroup.add(band);

    const cupGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.36, rCrown * 0.36, rCrown * 0.18, 16), disposables);
    cupGeo.rotateZ(Math.PI * 0.5);
    const cupRingGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.32, rCrown * 0.036, 8, 18), disposables);
    cupRingGeo.rotateY(Math.PI * 0.5);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(cupGeo, cushionMat);
      cup.position.set(side * profile.baseRadius * 0.90, -rCrown * 0.12, 0);
      hatGroup.add(cup);

      const cupRing = new THREE.Mesh(cupRingGeo, chromeMat);
      cupRing.position.set(side * (profile.baseRadius * 0.90 + side * rCrown * 0.095), -rCrown * 0.12, 0);
      hatGroup.add(cupRing);
    }

    // Studio headset boom microphone extending cleanly along the right cheek without blocking face
    const boomGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.025, rCrown * 0.025, rCrown * 0.95, 8), disposables);
    boomGeo.rotateX(Math.PI * 0.5);
    const boom = new THREE.Mesh(boomGeo, chromeMat);
    boom.position.set(profile.baseRadius * 0.92, -rCrown * 0.52, rCrown * 0.36);
    boom.rotation.y = -0.32;
    hatGroup.add(boom);

    const foamGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.10, 10, 8), disposables);
    foamGeo.scale(0.85, 0.85, 1.35);
    const foam = new THREE.Mesh(foamGeo, cushionMat);
    foam.position.set(profile.baseRadius * 0.72, -rCrown * 0.56, rCrown * 0.80);
    hatGroup.add(foam);

    if (isHigh) {
      // Twin glowing retro computer antenna orbs on top
      const stalkGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.015, rCrown * 0.45, 8), disposables);
      const orbGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.13, 12, 10), disposables);
      for (const side of [-1, 1]) {
        const stalk = new THREE.Mesh(stalkGeo, chromeMat);
        stalk.position.set(side * rCrown * 0.45, rCrown * 0.42, 0);
        stalk.rotation.z = -side * 0.25;
        hatGroup.add(stalk);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(side * rCrown * 0.56, rCrown * 0.64, 0);
        hatGroup.add(orb);
      }
    }

    // Crisp clay bowtie on chest + glowing retro VU chest badge
    const wingGeo = trackGeo(new THREE.ConeGeometry(rCollar * 0.16, rCollar * 0.26, 4), disposables);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, bowMat);
      wing.position.set(side * rCollar * 0.14, 0, rCollar * 1.03);
      wing.rotation.z = side * Math.PI * 0.5;
      wing.scale.set(1, 1, 0.45);
      collarGroup.add(wing);
    }
    const knotGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.075, 10, 8), disposables);
    const knot = new THREE.Mesh(knotGeo, bowMat);
    knot.position.set(0, 0, rCollar * 1.05);
    collarGroup.add(knot);

    const vuFrameGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.18, rCollar * 0.12, rCollar * 0.04), disposables);
    const vuFrame = new THREE.Mesh(vuFrameGeo, cushionMat);
    vuFrame.position.set(-rCollar * 0.48, -rCollar * 0.14, rCollar * 0.88);
    vuFrame.rotation.y = -0.42;
    collarGroup.add(vuFrame);

    const vuGlowGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.12, rCollar * 0.06, rCollar * 0.048), disposables);
    const vuGlow = new THREE.Mesh(vuGlowGeo, glowMat);
    vuGlow.position.set(-rCollar * 0.48, -rCollar * 0.14, rCollar * 0.89);
    vuGlow.rotation.y = -0.42;
    collarGroup.add(vuGlow);
  } else if (theme === 'winter') {
    const crimsonMat = makeMat(0xb8242e, { roughness: 0.78 });
    const furMat = makeMat(0xf5f2ea, { roughness: 0.90 });
    const goldMat = makeMat(0xe5ba59, { roughness: 0.28, metalness: 0.72 });
    const hollyMat = makeMat(0x1f6b36, { roughness: 0.65 });
    const berryMat = makeMat(0xd62432, { roughness: 0.42 });

    // Festive crimson winter Santa cap + fluffy fur cuff + tipped pom-pom + holly leaf sprig & berries
    const coneGeo = trackGeo(new THREE.ConeGeometry(rCrown * 0.98, rCrown * 1.18, 20), disposables);
    const cap = new THREE.Mesh(coneGeo, crimsonMat);
    const leanSign = voiceIndex % 2 === 0 ? 1 : -1;
    cap.position.set(leanSign * rCrown * 0.08, rCrown * 0.44, -rCrown * 0.12);
    cap.rotation.set(-0.28, 0, -leanSign * 0.22);
    cap.castShadow = true;
    hatGroup.add(cap);

    const cuffGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.95, rCrown * 0.14, 12, 26), disposables);
    cuffGeo.rotateX(Math.PI * 0.5);
    const cuff = new THREE.Mesh(cuffGeo, furMat);
    cuff.position.y = rCrown * 0.04;
    hatGroup.add(cuff);

    const pomGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.23, 12, 10), disposables);
    const pom = new THREE.Mesh(pomGeo, furMat);
    pom.position.set(leanSign * rCrown * 0.24, rCrown * 0.92, -rCrown * 0.34);
    hatGroup.add(pom);

    const leafGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.14, 8, 8), disposables);
    leafGeo.scale(1.4, 0.55, 0.35);
    for (const dir of [-1, 1]) {
      const leaf = new THREE.Mesh(leafGeo, hollyMat);
      leaf.position.set(-leanSign * rCrown * 0.58 + dir * rCrown * 0.09, rCrown * 0.11, rCrown * 0.84);
      leaf.rotation.set(-0.15, -leanSign * 0.55, dir * 0.45);
      hatGroup.add(leaf);
    }
    const berryGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.055, 8, 6), disposables);
    for (const [bx, by] of [[0, 0.02], [-0.05, -0.02], [0.05, -0.02]]) {
      const berry = new THREE.Mesh(berryGeo, berryMat);
      berry.position.set(-leanSign * rCrown * 0.58 + bx * rCrown, rCrown * (0.11 + by), rCrown * 0.90);
      hatGroup.add(berry);
    }

    // Velvet crimson collar + golden jingle bell clasp + twin festive scarf tails
    const collarGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.01, rCollar * 0.095, 10, 26), disposables);
    collarGeo.rotateX(Math.PI * 0.5);
    const collar = new THREE.Mesh(collarGeo, crimsonMat);
    collarGroup.add(collar);

    const claspGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.095, 12, 10), disposables);
    const clasp = new THREE.Mesh(claspGeo, goldMat);
    clasp.position.set(0, -rCollar * 0.05, rCollar * 1.06);
    collarGroup.add(clasp);

    const wTailGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.12, rCollar * 0.30, rCollar * 0.05), disposables);
    for (const side of [-1, 1]) {
      const wTail = new THREE.Mesh(wTailGeo, furMat);
      wTail.position.set(side * rCollar * 0.12, -rCollar * 0.20, rCollar * 0.99);
      wTail.rotation.set(-0.22, side * 0.15, -side * 0.18);
      collarGroup.add(wTail);
    }
  } else if (theme === 'red-army') {
    const oliveMat = makeMat(0x4b5838, { roughness: 0.84 });
    const furMat = makeMat(0x2c2a28, { roughness: 0.94 });
    const leatherMat = makeMat(0x3b2214, { roughness: 0.56 });
    const crimsonMat = makeMat(0xba1e28, { roughness: 0.62 });
    const brassMat = makeMat(0xe2b74c, { roughness: 0.28, metalness: 0.78 });

    // Sculpted olive-drab Ushanka wool crown + rounded dome
    const crownGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.88, rCrown * 0.98, rCrown * 0.56, 24), disposables);
    const crown = new THREE.Mesh(crownGeo, oliveMat);
    crown.position.y = rCrown * 0.28;
    crown.castShadow = true;
    hatGroup.add(crown);

    const domeGeo = trackGeo(
      new THREE.SphereGeometry(rCrown * 0.88, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      disposables,
    );
    const dome = new THREE.Mesh(domeGeo, oliveMat);
    dome.position.y = rCrown * 0.54;
    dome.scale.set(1, 0.38, 1);
    hatGroup.add(dome);

    // Plush dark-charcoal fur front visor flap
    const visorGeo = trackGeo(new THREE.BoxGeometry(rCrown * 1.18, rCrown * 0.48, rCrown * 0.24), disposables);
    const visor = new THREE.Mesh(visorGeo, furMat);
    visor.position.set(0, rCrown * 0.24, rCrown * 0.88);
    visor.rotation.x = -0.10;
    visor.castShadow = true;
    hatGroup.add(visor);

    // Sculpted fur ear-flaps + tiny tied cords on left & right
    const flapGeo = trackGeo(new THREE.CapsuleGeometry(rCrown * 0.24, rCrown * 0.54, 6, 12), disposables);
    const cordGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.022, rCrown * 0.022, rCrown * 0.26, 6), disposables);
    for (const side of [-1, 1]) {
      const flap = new THREE.Mesh(flapGeo, furMat);
      flap.position.set(side * rCrown * 0.98, rCrown * 0.14, -rCrown * 0.04);
      flap.scale.set(0.55, 1.0, 0.95);
      flap.rotation.z = -side * 0.22;
      flap.castShadow = true;
      hatGroup.add(flap);

      const cord = new THREE.Mesh(cordGeo, furMat);
      cord.position.set(side * rCrown * 1.06, -rCrown * 0.22, -rCrown * 0.04);
      cord.rotation.z = -side * 0.15;
      hatGroup.add(cord);
    }

    // Brass wreath cockade + crisp 5-pointed crimson star medallion centered on front visor
    const discGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.20, rCrown * 0.20, rCrown * 0.06, 16), disposables);
    discGeo.rotateX(Math.PI * 0.5);
    const brassRim = new THREE.Mesh(discGeo, brassMat);
    brassRim.position.set(0, rCrown * 0.28, rCrown * 1.01);
    hatGroup.add(brassRim);

    const star = createFivePointStarMesh(rCrown * 0.18, rCrown * 0.05, crimsonMat, disposables);
    star.position.set(0, rCrown * 0.28, rCrown * 1.05);
    hatGroup.add(star);

    // Olive-green greatcoat collar + crimson collar tabs + Sam Browne leather chest strap + medal ribbons
    const collarGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.01, rCollar * 0.10, 10, 26), disposables);
    collarGeo.rotateX(Math.PI * 0.5);
    const collar = new THREE.Mesh(collarGeo, oliveMat);
    collarGroup.add(collar);

    const tabGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.14, rCollar * 0.08, rCollar * 0.05), disposables);
    for (const side of [-1, 1]) {
      const tab = new THREE.Mesh(tabGeo, crimsonMat);
      tab.position.set(side * rCollar * 0.30, 0, rCollar * 1.01);
      tab.rotation.y = side * 0.28;
      collarGroup.add(tab);
    }

    const beltGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.02, rCollar * 0.042, 8, 28), disposables);
    beltGeo.rotateX(Math.PI * 0.5);
    beltGeo.rotateZ(0.32);
    const samBrowne = new THREE.Mesh(beltGeo, leatherMat);
    samBrowne.position.y = -rCollar * 0.10;
    collarGroup.add(samBrowne);

    const medalBarGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.16, rCollar * 0.06, rCollar * 0.04), disposables);
    const medal1 = new THREE.Mesh(medalBarGeo, crimsonMat);
    medal1.position.set(rCollar * 0.44, -rCollar * 0.14, rCollar * 0.90);
    medal1.rotation.y = 0.42;
    collarGroup.add(medal1);
    const medal2 = new THREE.Mesh(medalBarGeo, brassMat);
    medal2.position.set(rCollar * 0.44, -rCollar * 0.22, rCollar * 0.89);
    medal2.rotation.y = 0.42;
    collarGroup.add(medal2);

    const epauletteGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.32, rCollar * 0.08, rCollar * 0.18), disposables);
    for (const side of [-1, 1]) {
      const ep = new THREE.Mesh(epauletteGeo, brassMat);
      ep.position.set(side * rCollar * 0.88, rCollar * 0.06, 0.02);
      ep.rotation.z = -side * 0.24;
      collarGroup.add(ep);
    }

    const btnGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.08, 12, 10), disposables);
    const btn = new THREE.Mesh(btnGeo, brassMat);
    btn.scale.set(1, 1, 0.5);
    btn.position.set(0, -rCollar * 0.02, rCollar * 1.05);
    collarGroup.add(btn);
  } else if (theme === 'patriot') {
    const navyMat = makeMat(0x1f3664, { roughness: 0.78 });
    const crimsonMat = makeMat(0xc42834, { roughness: 0.72 });
    const ivoryMat = makeMat(0xf4f0e8, { roughness: 0.85 });
    const goldMat = makeMat(0xebd168, { roughness: 0.28, metalness: 0.72 });

    // Ceremonial navy top hat + ribbon band + 5-point gold star crest + red-white-blue rosette cockade
    const brimGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 1.32, rCrown * 1.32, rCrown * 0.08, 28), disposables);
    const brim = new THREE.Mesh(brimGeo, navyMat);
    brim.position.y = rCrown * 0.06;
    brim.castShadow = true;
    hatGroup.add(brim);

    const crownGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.96, rCrown * 0.88, rCrown * 0.92, 24), disposables);
    const crown = new THREE.Mesh(crownGeo, navyMat);
    crown.position.y = rCrown * 0.54;
    crown.castShadow = true;
    hatGroup.add(crown);

    const bandGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.89, rCrown * 0.09, 10, 26), disposables);
    bandGeo.rotateX(Math.PI * 0.5);
    const band = new THREE.Mesh(bandGeo, crimsonMat);
    band.position.y = rCrown * 0.20;
    hatGroup.add(band);

    const crestStar = createFivePointStarMesh(rCrown * 0.21, rCrown * 0.055, goldMat, disposables);
    crestStar.position.set(0, rCrown * 0.36, rCrown * 0.92);
    hatGroup.add(crestStar);

    // Side tricolor cockade rosette on hatband
    const cockadeOuterGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.16, rCrown * 0.16, rCrown * 0.04, 16), disposables);
    cockadeOuterGeo.rotateX(Math.PI * 0.5);
    const cockadeMidGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.11, rCrown * 0.11, rCrown * 0.05, 16), disposables);
    cockadeMidGeo.rotateX(Math.PI * 0.5);
    const cockadeCoreGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.06, rCrown * 0.06, rCrown * 0.06, 16), disposables);
    cockadeCoreGeo.rotateX(Math.PI * 0.5);
    const rosette = new THREE.Group();
    rosette.position.set(-rCrown * 0.72, rCrown * 0.28, rCrown * 0.56);
    rosette.rotation.y = -0.88;
    rosette.add(new THREE.Mesh(cockadeOuterGeo, navyMat));
    rosette.add(new THREE.Mesh(cockadeMidGeo, ivoryMat));
    rosette.add(new THREE.Mesh(cockadeCoreGeo, crimsonMat));
    hatGroup.add(rosette);

    // Ceremonial navy collar + ivory shirt V-front + crimson cravat + 2 brass coat buttons + gold shoulder stars
    const collarGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.01, rCollar * 0.095, 10, 26), disposables);
    collarGeo.rotateX(Math.PI * 0.5);
    const collar = new THREE.Mesh(collarGeo, navyMat);
    collarGroup.add(collar);

    const vShirtGeo = trackGeo(new THREE.ConeGeometry(rCollar * 0.24, rCollar * 0.32, 4), disposables);
    vShirtGeo.rotateY(Math.PI * 0.25);
    vShirtGeo.rotateX(Math.PI);
    vShirtGeo.scale(1.0, 1.0, 0.25);
    const vShirt = new THREE.Mesh(vShirtGeo, ivoryMat);
    vShirt.position.set(0, -rCollar * 0.14, rCollar * 0.99);
    vShirt.rotation.x = -0.22;
    collarGroup.add(vShirt);

    const tieGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.15, rCollar * 0.24, rCollar * 0.07), disposables);
    const tie = new THREE.Mesh(tieGeo, crimsonMat);
    tie.position.set(0, -rCollar * 0.10, rCollar * 1.03);
    collarGroup.add(tie);

    const claspGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.068, 10, 8), disposables);
    for (const [bx, by] of [[-0.24, -0.08], [0.24, -0.08], [-0.22, -0.22], [0.22, -0.22]]) {
      const btn = new THREE.Mesh(claspGeo, goldMat);
      btn.scale.set(1, 1, 0.5);
      btn.position.set(bx * rCollar, by * rCollar, rCollar * 0.98);
      collarGroup.add(btn);
    }

    const starGeo = trackGeo(new THREE.OctahedronGeometry(rCollar * 0.11, 0), disposables);
    for (const side of [-1, 1]) {
      const shStar = new THREE.Mesh(starGeo, goldMat);
      shStar.scale.set(0.95, 0.95, 0.42);
      shStar.position.set(side * rCollar * 0.85, rCollar * 0.08, 0.02);
      collarGroup.add(shStar);
    }
  } else if (theme === 'royal') {
    const bearskinMat = makeMat(0x18171a, { roughness: 0.96 });
    const scarletMat = makeMat(0xbd1d2c, { roughness: 0.74 });
    const sashMat = makeMat(0xf4f0e8, { roughness: 0.80 });
    const brassMat = makeMat(0xe6be54, { roughness: 0.26, metalness: 0.78 });

    // Tall King's Guard bearskin hat + domed crown + multi-tuft scarlet plume + brass chinstrap
    const furBodyGeo = trackGeo(new THREE.CylinderGeometry(rCrown * 0.94, rCrown * 1.02, rCrown * 1.15, 24), disposables);
    const furBody = new THREE.Mesh(furBodyGeo, bearskinMat);
    furBody.position.y = rCrown * 0.52;
    furBody.castShadow = true;
    hatGroup.add(furBody);

    const furDomeGeo = trackGeo(
      new THREE.SphereGeometry(rCrown * 0.94, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      disposables,
    );
    const furDome = new THREE.Mesh(furDomeGeo, bearskinMat);
    furDome.position.y = rCrown * 1.08;
    furDome.scale.set(1, 0.52, 1);
    hatGroup.add(furDome);

    const chinGeo = trackGeo(new THREE.TorusGeometry(rCrown * 0.96, rCrown * 0.045, 8, 22, Math.PI * 0.85), disposables);
    const chin = new THREE.Mesh(chinGeo, brassMat);
    chin.position.set(0, rCrown * 0.05, rCrown * 0.28);
    chin.rotation.x = Math.PI * 0.65;
    chin.rotation.z = Math.PI * 0.075;
    hatGroup.add(chin);

    const plumeGeo = trackGeo(new THREE.CapsuleGeometry(rCrown * 0.11, rCrown * 0.56, 6, 10), disposables);
    const plume = new THREE.Mesh(plumeGeo, scarletMat);
    plume.position.set(-rCrown * 0.98, rCrown * 0.58, rCrown * 0.08);
    hatGroup.add(plume);

    const tuftGeo = trackGeo(new THREE.SphereGeometry(rCrown * 0.13, 10, 8), disposables);
    const tuft = new THREE.Mesh(tuftGeo, scarletMat);
    tuft.position.set(-rCrown * 0.98, rCrown * 0.92, rCrown * 0.08);
    hatGroup.add(tuft);

    // Scarlet ceremonial tunic collar + white ceremonial cross-belt w/ brass plate + double-row brass buttons & gold braid
    const collarGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.01, rCollar * 0.10, 10, 26), disposables);
    collarGeo.rotateX(Math.PI * 0.5);
    const collar = new THREE.Mesh(collarGeo, scarletMat);
    collarGroup.add(collar);

    const beltGeo = trackGeo(new THREE.TorusGeometry(rCollar * 1.02, rCollar * 0.055, 8, 28), disposables);
    beltGeo.rotateX(Math.PI * 0.5);
    beltGeo.rotateZ(-0.34);
    const sashBelt = new THREE.Mesh(beltGeo, sashMat);
    sashBelt.position.y = -rCollar * 0.10;
    collarGroup.add(sashBelt);

    const plateGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.20, rCollar * 0.14, rCollar * 0.06), disposables);
    const plate = new THREE.Mesh(plateGeo, brassMat);
    plate.position.set(-rCollar * 0.32, -rCollar * 0.16, rCollar * 0.94);
    plate.rotation.y = -0.32;
    collarGroup.add(plate);

    const epGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.30, rCollar * 0.075, rCollar * 0.17), disposables);
    for (const side of [-1, 1]) {
      const ep = new THREE.Mesh(epGeo, brassMat);
      ep.position.set(side * rCollar * 0.88, rCollar * 0.06, 0.02);
      ep.rotation.z = -side * 0.22;
      collarGroup.add(ep);
    }

    const btnGeo = trackGeo(new THREE.SphereGeometry(rCollar * 0.055, 10, 8), disposables);
    const braidGeo = trackGeo(new THREE.BoxGeometry(rCollar * 0.18, rCollar * 0.028, rCollar * 0.04), disposables);
    for (const yOff of [-0.02, -0.18]) {
      for (const xOff of [-0.11, 0.11]) {
        const btn = new THREE.Mesh(btnGeo, brassMat);
        btn.scale.set(1, 1, 0.5);
        btn.position.set(xOff * rCollar, rCollar * yOff, rCollar * 1.04);
        collarGroup.add(btn);
      }
      const braid = new THREE.Mesh(braidGeo, brassMat);
      braid.position.set(0, rCollar * yOff, rCollar * 1.03);
      collarGroup.add(braid);
    }
  }

  return { hatGroup, collarGroup, crownYRatio, collarYRatio, animatedHalo };
}
