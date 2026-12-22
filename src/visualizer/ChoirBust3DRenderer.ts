import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { clamp, InstrumentType, VoiceTelemetry } from '../dsp/types';
import { BustScreenAnchor, StageRenderState } from './HeadCanvasRenderer';
import {
  BlobInstrumentRig,
  buildBlobInstrumentRig,
  updateBlobInstrumentRig,
} from './blobInstruments';
import {
  BlobBodyData,
  BlobLipData,
  BlobMood,
  BlobProfile,
  BlobSpringState,
  computeBlobMouthPose,
  computeBlobProfile,
  createBlobBodyData,
  createBlobBrowGeometry,
  createBlobLipData,
  createBlobSpringState,
  deformBlobBody,
  deformBlobLips,
  evaluateBlobRadiusAtHeight,
  evaluateBlobSpineAnchor,
  evaluateBlobSurfaceAnchor,
  stepBlobSpring,
} from './blobGeometry';
import {
  BlobPersonality,
  DisposableAsset,
  ResolvedOutfitTheme,
  buildBlobOutfitMeshes,
  buildPersonalityFaceMeshes,
  getBlobPersonality,
  getThemeStageAtmosphere,
  resolveOutfitTheme,
} from './blobOutfits';
import {
  StageMetronomeRig,
  buildStageMetronomeRig,
  updateStageMetronome,
} from './metronomeMesh';

interface BlobSmoothState {
  jawOpening: number;
  lipAperture: number;
  lipProtrusion: number;
  tongueIndex: number;
  tongueDiameter: number;
  voicing: number;
  glottalEnergy: number;
  turbulenceEnergy: number;
  audibleMix: number;
  lookX: number;
  lookY: number;
  prevVoicing: number;
  prevMidiFloat: number;
  centerMidi: number;
  cheekPuff: number;
  jawBulge: number;
  browLift: number;
  browTilt: number;
  pupilDilation: number;
  smileSquint: number;
}

interface BlobIdleState {
  sleepMix: number;
  boopTimer: number;
  boopDirX: number;
  boingTimer: number;
  yawnTimer: number;
  yawnCooldown: number;
  glanceTargetX: number;
  glanceTargetY: number;
  glanceTimer: number;
  blinkTimer: number;
  blinkProgress: number;
  blinkDuration: number;
  doubleBlinkPending: boolean;
  wakeUpPulse: number;
  jigglePhase: number;
  prevMuted: boolean;
  moteAccum: number;
}

interface ChoirBlobRig {
  voiceIndex: number;
  role: string;
  tractLengthScale: number;
  voiceColor: THREE.Color;
  profile: BlobProfile;
  spring: BlobSpringState;
  rootGroup: THREE.Group;
  bodyData: BlobBodyData;
  bodyMesh: THREE.Mesh;
  faceGroup: THREE.Group;
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  leftPupilMesh: THREE.Mesh;
  rightPupilMesh: THREE.Mesh;
  leftUpperLidMesh: THREE.Mesh;
  rightUpperLidMesh: THREE.Mesh;
  leftLowerLidMesh: THREE.Mesh;
  rightLowerLidMesh: THREE.Mesh;
  leftBrowPivot: THREE.Group;
  rightBrowPivot: THREE.Group;
  browGeo: THREE.BufferGeometry;
  leftBlushMesh: THREE.Mesh;
  rightBlushMesh: THREE.Mesh;
  mouthGroup: THREE.Group;
  lipData: BlobLipData;
  lipRingMesh: THREE.Mesh;
  mouthCavityMesh: THREE.Mesh;
  tongueMesh: THREE.Mesh;
  teethMesh: THREE.Mesh;
  floorRingMesh: THREE.Mesh;
  floorPoolMesh: THREE.Mesh;
  hitProxyMesh: THREE.Mesh;
  bodyMat: THREE.MeshPhysicalMaterial;
  browMat: THREE.MeshPhysicalMaterial;
  irisMat: THREE.MeshStandardMaterial;
  lipMat: THREE.MeshPhysicalMaterial;
  blushMat: THREE.MeshBasicMaterial;
  cavityMat: THREE.MeshStandardMaterial;
  floorRingMat: THREE.MeshBasicMaterial;
  floorPoolMat: THREE.MeshBasicMaterial;
  rimLight: THREE.PointLight;
  baseArcPos: THREE.Vector3;
  personality: BlobPersonality;
  personalityGroup: THREE.Group;
  personalityEyeAnchor: THREE.Group;
  personalityMouthAnchor: THREE.Group;
  personalityDisposables: DisposableAsset[];
  hatGroup: THREE.Group;
  collarGroup: THREE.Group;
  outfitDisposables: DisposableAsset[];
  hatCrownYRatio: number;
  collarYRatio: number;
  animatedHalo: THREE.Object3D | null;
  instrument: InstrumentType;
  instrumentRig: BlobInstrumentRig | null;
  smooth: BlobSmoothState;
  idle: BlobIdleState;
}

export interface BustHitResult {
  voiceIndex: number;
  tongueIndex: number;
  tongueDiameter: number;
  lipAperture: number;
  pitchHz: number;
}

const FLOOR_Y = -0.78;
const MOTE_COUNT = 140;

function createMatteClayTextures(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  blushMap: THREE.CanvasTexture;
  floorPoolMap: THREE.CanvasTexture;
  harmonyAuraMap: THREE.CanvasTexture;
  moteMap: THREE.CanvasTexture;
} {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (bCtx && rCtx) {
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    let seed = 0x91e4a7;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const n = nextRand();
        const soft = Math.sin((x / size) * Math.PI * 8) * Math.cos((y / size) * Math.PI * 8) * 10;
        const val = clamp(Math.round(128 + soft + (n - 0.5) * 16), 40, 220);
        bImg.data[idx] = val;
        bImg.data[idx + 1] = val;
        bImg.data[idx + 2] = val;
        bImg.data[idx + 3] = 255;

        const rVal = clamp(Math.round(196 + (n - 0.5) * 20), 165, 230);
        rImg.data[idx] = rVal;
        rImg.data[idx + 1] = rVal;
        rImg.data[idx + 2] = rVal;
        rImg.data[idx + 3] = 255;
      }
    }
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  const blushCanvas = document.createElement('canvas');
  blushCanvas.width = 128;
  blushCanvas.height = 128;
  const blCtx = blushCanvas.getContext('2d');
  if (blCtx) {
    const grad = blCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 118, 138, 0.92)');
    grad.addColorStop(0.55, 'rgba(255, 102, 128, 0.35)');
    grad.addColorStop(1, 'rgba(255, 102, 128, 0)');
    blCtx.fillStyle = grad;
    blCtx.fillRect(0, 0, 128, 128);
  }
  const blushMap = new THREE.CanvasTexture(blushCanvas);

  const poolCanvas = document.createElement('canvas');
  poolCanvas.width = 128;
  poolCanvas.height = 128;
  const pCtx = poolCanvas.getContext('2d');
  if (pCtx) {
    const grad = pCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 128, 128);
  }
  const floorPoolMap = new THREE.CanvasTexture(poolCanvas);

  const auraCanvas = document.createElement('canvas');
  auraCanvas.width = 128;
  auraCanvas.height = 128;
  const aCtx = auraCanvas.getContext('2d');
  if (aCtx) {
    const grad = aCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 232, 196, 0.46)');
    grad.addColorStop(0.45, 'rgba(255, 200, 155, 0.18)');
    grad.addColorStop(1, 'rgba(255, 200, 155, 0)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, 0, 128, 128);
  }
  const harmonyAuraMap = new THREE.CanvasTexture(auraCanvas);

  const moteCanvas = document.createElement('canvas');
  moteCanvas.width = 64;
  moteCanvas.height = 64;
  const mCtx = moteCanvas.getContext('2d');
  if (mCtx) {
    const grad = mCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.35, 'rgba(255, 250, 240, 0.65)');
    grad.addColorStop(1, 'rgba(255, 250, 240, 0)');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, 0, 64, 64);
  }
  const moteMap = new THREE.CanvasTexture(moteCanvas);

  return { bumpMap, roughnessMap, blushMap, floorPoolMap, harmonyAuraMap, moteMap };
}

export class ChoirBust3DRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly bumpMap: THREE.CanvasTexture;
  private readonly roughnessMap: THREE.CanvasTexture;
  private readonly blushMap: THREE.CanvasTexture;
  private readonly floorPoolMap: THREE.CanvasTexture;
  private readonly harmonyAuraMap: THREE.CanvasTexture;
  private readonly moteMap: THREE.CanvasTexture;
  private readonly floorGeo: THREE.BufferGeometry;
  private readonly floorMat: THREE.MeshStandardMaterial;
  private readonly floorMesh: THREE.Mesh;
  private readonly harmonyAuraGeo: THREE.BufferGeometry;
  private readonly harmonyAuraMat: THREE.MeshBasicMaterial;
  private readonly harmonyAuraMesh: THREE.Mesh;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly warmStageBounce: THREE.DirectionalLight;
  private readonly backHaloLight: THREE.DirectionalLight;
  private readonly focusSpot: THREE.SpotLight;
  private readonly focusSpotTarget: THREE.Object3D;
  private readonly backdropGeo: THREE.BufferGeometry;
  private readonly backdropMat: THREE.MeshBasicMaterial;
  private readonly scleraGeo: THREE.BufferGeometry;
  private readonly irisGeo: THREE.BufferGeometry;
  private readonly pupilGeo: THREE.BufferGeometry;
  private readonly catchlightGeo: THREE.BufferGeometry;
  private readonly catchlightSmallGeo: THREE.BufferGeometry;
  private readonly upperLidGeo: THREE.BufferGeometry;
  private readonly lowerLidGeo: THREE.BufferGeometry;
  private readonly blushGeo: THREE.BufferGeometry;
  private readonly cavityGeo: THREE.BufferGeometry;
  private readonly tongueGeo: THREE.BufferGeometry;
  private readonly teethGeo: THREE.BufferGeometry;
  private readonly floorRingGeo: THREE.BufferGeometry;
  private readonly floorPoolGeo: THREE.BufferGeometry;
  private readonly scleraMat: THREE.MeshStandardMaterial;
  private readonly pupilMat: THREE.MeshStandardMaterial;
  private readonly catchlightMat: THREE.MeshBasicMaterial;
  private readonly tongueMat: THREE.MeshStandardMaterial;
  private readonly teethMat: THREE.MeshStandardMaterial;
  private readonly hitProxyMat: THREE.MeshBasicMaterial;

  private readonly moteGeo: THREE.BufferGeometry;
  private readonly moteMat: THREE.PointsMaterial;
  private readonly motePoints: THREE.Points;
  private readonly motePositions = new Float32Array(MOTE_COUNT * 3);
  private readonly moteColors = new Float32Array(MOTE_COUNT * 3);
  private readonly moteVelocities = new Float32Array(MOTE_COUNT * 3);
  private readonly moteBaseColors = new Float32Array(MOTE_COUNT * 3);
  private readonly moteAges = new Float32Array(MOTE_COUNT);
  private readonly moteLifetimes = new Float32Array(MOTE_COUNT);
  private moteCursor = 0;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly hoverPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.45);
  private readonly hoverWorldPos = new THREE.Vector3();

  private rigs: ChoirBlobRig[] = [];
  private lastAnchors: BustScreenAnchor[] = [];
  private lastWidth = 0;
  private lastHeight = 0;
  private lastPixelRatio = 1;
  private lastRenderTimeMs = 0;
  private prevIsPlaying = false;
  private prngSeed = 0x51a9c3;
  private hoveredVoiceIndex = -1;
  private readonly isMobile: boolean;
  private activeResolvedTheme: ResolvedOutfitTheme = 'none';
  private outfitsNeedRebuild = true;
  private readonly activeMoteTint = new THREE.Color(0xfff3d8);
  private readonly tmpAtmosColor = new THREE.Color();
  private readonly metronomeRig: StageMetronomeRig;

  private readonly tmpTop = new THREE.Vector3();
  private readonly tmpBottom = new THREE.Vector3();
  private readonly tmpCenter = new THREE.Vector3();
  private readonly tmpLeft = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();
  private readonly tmpHarmonyColor = new THREE.Color();

  constructor(canvas?: HTMLCanvasElement) {
    this.isMobile =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || Boolean(window.matchMedia?.('(pointer: coarse)').matches));
    this.canvas = canvas ?? document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a12);
    this.scene.fog = new THREE.FogExp2(0x070a12, 0.042);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.42;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.2, 45);
    this.camera.position.set(0, 0.26, 6.2);
    this.camera.lookAt(0, -0.14, 0);

    const textures = createMatteClayTextures();
    this.bumpMap = textures.bumpMap;
    this.roughnessMap = textures.roughnessMap;
    this.blushMap = textures.blushMap;
    this.floorPoolMap = textures.floorPoolMap;
    this.harmonyAuraMap = textures.harmonyAuraMap;
    this.moteMap = textures.moteMap;

    // Warm overhead theater spotlight + cool sanctuary sky fill + back rim
    const hemi = new THREE.HemisphereLight(0x7da2d4, 0x181312, 0.78);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    const spotKey = new THREE.DirectionalLight(0xfff0d8, 2.15);
    spotKey.position.set(-2.8, 5.2, 4.8);
    spotKey.castShadow = true;
    const shadowRes = this.isMobile ? 1024 : 2048;
    spotKey.shadow.mapSize.set(shadowRes, shadowRes);
    spotKey.shadow.camera.near = 1.0;
    spotKey.shadow.camera.far = 16.0;
    spotKey.shadow.camera.left = -5.5;
    spotKey.shadow.camera.right = 5.5;
    spotKey.shadow.camera.top = 3.2;
    spotKey.shadow.camera.bottom = -2.2;
    spotKey.shadow.bias = -0.0005;
    this.scene.add(spotKey);

    // Dynamic soloist/focus spotlight that glides smoothly across the choir arc
    this.focusSpotTarget = new THREE.Object3D();
    this.focusSpotTarget.position.set(0, 0.25, 0.1);
    this.scene.add(this.focusSpotTarget);

    this.focusSpot = new THREE.SpotLight(0xffe7c2, 1.8, 16, Math.PI * 0.23, 0.72, 1.2);
    this.focusSpot.position.set(0, 4.4, 3.2);
    this.focusSpot.target = this.focusSpotTarget;
    this.scene.add(this.focusSpot);

    const warmStageBounce = new THREE.DirectionalLight(0xffb48a, 0.65);
    warmStageBounce.position.set(3.2, -0.4, 3.6);
    this.warmStageBounce = warmStageBounce;
    this.scene.add(warmStageBounce);

    const backHaloLight = new THREE.DirectionalLight(0xbad4f5, 0.68);
    backHaloLight.position.set(0, 3.8, -4.4);
    this.backHaloLight = backHaloLight;
    this.scene.add(backHaloLight);

    // Dark matte theater stage floor
    this.floorGeo = new THREE.PlaneGeometry(36, 22);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0x0c1019,
      roughness: 0.72,
      metalness: 0.12,
      bumpMap: this.bumpMap,
      bumpScale: 0.004,
    });
    this.floorMesh = new THREE.Mesh(this.floorGeo, this.floorMat);
    this.floorMesh.rotation.x = -Math.PI * 0.5;
    this.floorMesh.position.y = FLOOR_Y;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    // Shared warm floor harmony aura that blooms when 2+ voices sing together
    this.harmonyAuraGeo = new THREE.PlaneGeometry(8.5, 4.6);
    this.harmonyAuraGeo.rotateX(-Math.PI * 0.5);
    this.harmonyAuraMat = new THREE.MeshBasicMaterial({
      color: 0xffd7a8,
      map: this.harmonyAuraMap,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.harmonyAuraMesh = new THREE.Mesh(this.harmonyAuraGeo, this.harmonyAuraMat);
    this.harmonyAuraMesh.position.set(0, FLOOR_Y + 0.002, 0.25);
    this.scene.add(this.harmonyAuraMesh);

    this.backdropGeo = new THREE.RingGeometry(2.6, 5.8, 64);
    this.backdropMat = new THREE.MeshBasicMaterial({
      color: 0x101829,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const backdropMesh = new THREE.Mesh(this.backdropGeo, this.backdropMat);
    backdropMesh.position.set(0, 0.0, -3.4);
    this.scene.add(backdropMesh);

    // Shared reusable eye, iris, eyelid, mouth, tongue, teeth, and floor pool geometries
    this.scleraGeo = new THREE.SphereGeometry(1, 22, 18);
    this.irisGeo = new THREE.SphereGeometry(0.56, 18, 12);
    this.irisGeo.scale(1, 1, 0.35);
    this.pupilGeo = new THREE.SphereGeometry(0.32, 16, 12);
    this.pupilGeo.scale(1, 1, 0.42);
    this.catchlightGeo = new THREE.SphereGeometry(0.11, 10, 8);
    this.catchlightSmallGeo = new THREE.SphereGeometry(0.06, 8, 6);
    this.upperLidGeo = new THREE.SphereGeometry(1.06, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54);
    this.lowerLidGeo = new THREE.SphereGeometry(
      1.055,
      22,
      12,
      0,
      Math.PI * 2,
      Math.PI * 0.52,
      Math.PI * 0.48,
    );
    this.blushGeo = new THREE.PlaneGeometry(0.17, 0.11);

    this.cavityGeo = new THREE.SphereGeometry(0.48, 22, 16);
    this.cavityGeo.scale(1, 1, 0.48);
    this.tongueGeo = new THREE.SphereGeometry(0.24, 18, 14);
    this.tongueGeo.scale(1.15, 0.65, 0.85);
    this.teethGeo = new THREE.BoxGeometry(0.46, 0.12, 0.10);

    this.floorRingGeo = new THREE.RingGeometry(0.52, 0.56, 48);
    this.floorRingGeo.rotateX(-Math.PI * 0.5);
    this.floorPoolGeo = new THREE.PlaneGeometry(1.65, 1.65);
    this.floorPoolGeo.rotateX(-Math.PI * 0.5);

    this.scleraMat = new THREE.MeshStandardMaterial({
      color: 0xf6f3ed,
      roughness: 0.24,
      metalness: 0.02,
    });
    this.pupilMat = new THREE.MeshStandardMaterial({
      color: 0x0e121a,
      roughness: 0.08,
      metalness: 0.05,
    });
    this.catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.tongueMat = new THREE.MeshStandardMaterial({
      color: 0xe06a7c,
      emissive: 0x42111a,
      emissiveIntensity: 0.35,
      roughness: 0.48,
      metalness: 0.02,
    });
    this.teethMat = new THREE.MeshStandardMaterial({
      color: 0xebe6dd,
      roughness: 0.42,
      metalness: 0.02,
    });
    this.hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });

    // Pre-allocated subtle floating sound/breath motes
    this.motePositions.fill(-999);
    this.moteAges.fill(99);
    this.moteLifetimes.fill(1);
    this.moteGeo = new THREE.BufferGeometry();
    this.moteGeo.setAttribute('position', new THREE.BufferAttribute(this.motePositions, 3));
    this.moteGeo.setAttribute('color', new THREE.BufferAttribute(this.moteColors, 3));
    this.moteMat = new THREE.PointsMaterial({
      size: 0.11,
      map: this.moteMap,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.motePoints = new THREE.Points(this.moteGeo, this.moteMat);
    this.motePoints.frustumCulled = false;
    this.scene.add(this.motePoints);

    // Sculpted mahogany & brass pyramid metronome centered behind the choir
    this.metronomeRig = buildStageMetronomeRig(this.bumpMap, this.roughnessMap);
    this.scene.add(this.metronomeRig.rootGroup);
  }

  private nextRand(): number {
    this.prngSeed = (this.prngSeed * 1664525 + 1013904223) >>> 0;
    return this.prngSeed / 4294967296;
  }

  private spawnMote(x: number, y: number, z: number, color: THREE.Color, speedScale = 1): void {
    const idx = this.moteCursor;
    this.moteCursor = (this.moteCursor + 1) % MOTE_COUNT;
    const p3 = idx * 3;
    this.motePositions[p3] = x + (this.nextRand() - 0.5) * 0.22;
    this.motePositions[p3 + 1] = y + (this.nextRand() - 0.5) * 0.12;
    this.motePositions[p3 + 2] = z + (this.nextRand() - 0.5) * 0.14;

    this.moteVelocities[p3] = (this.nextRand() - 0.5) * 0.22 * speedScale;
    this.moteVelocities[p3 + 1] = (0.34 + this.nextRand() * 0.36) * speedScale;
    this.moteVelocities[p3 + 2] = (this.nextRand() - 0.5) * 0.14 * speedScale;

    this.moteBaseColors[p3] = Math.min(1, (color.r * 0.68 + this.activeMoteTint.r * 0.32) * 0.85 + 0.25);
    this.moteBaseColors[p3 + 1] = Math.min(1, (color.g * 0.68 + this.activeMoteTint.g * 0.32) * 0.85 + 0.25);
    this.moteBaseColors[p3 + 2] = Math.min(1, (color.b * 0.68 + this.activeMoteTint.b * 0.32) * 0.85 + 0.25);

    this.moteAges[idx] = 0;
    this.moteLifetimes[idx] = 1.05 + this.nextRand() * 0.75;
  }

  private updateMotes(dt: number, t: number): void {
    const posAttr = this.moteGeo.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = this.moteGeo.getAttribute('color') as THREE.BufferAttribute;

    for (let i = 0; i < MOTE_COUNT; i++) {
      const p3 = i * 3;
      const age = this.moteAges[i];
      const life = this.moteLifetimes[i];
      if (age >= life) {
        this.moteColors[p3] = 0;
        this.moteColors[p3 + 1] = 0;
        this.moteColors[p3 + 2] = 0;
        continue;
      }

      const nextAge = age + dt;
      this.moteAges[i] = nextAge;
      const u = clamp(nextAge / life, 0, 1);

      this.motePositions[p3] += (this.moteVelocities[p3] + Math.sin(t * 2.4 + i) * 0.08) * dt;
      this.motePositions[p3 + 1] += this.moteVelocities[p3 + 1] * dt;
      this.motePositions[p3 + 2] += this.moteVelocities[p3 + 2] * dt;

      // Soft bell-curve fade in and out
      const alpha = Math.sin(u * Math.PI) * (1 - u * 0.35) * 0.52;
      this.moteColors[p3] = this.moteBaseColors[p3] * alpha;
      this.moteColors[p3 + 1] = this.moteBaseColors[p3 + 1] * alpha;
      this.moteColors[p3 + 2] = this.moteBaseColors[p3 + 2] * alpha;
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  public async ready(): Promise<void> {
    // All velvet clay choir geometries and materials are procedural & immediately ready
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public getAnchors(): BustScreenAnchor[] {
    return this.lastAnchors;
  }

  private clearRigs(): void {
    for (const rig of this.rigs) {
      this.scene.remove(rig.rootGroup);
      rig.bodyData.geometry.dispose();
      rig.browGeo.dispose();
      rig.lipData.geometry.dispose();
      rig.hitProxyMesh.geometry.dispose();
      rig.bodyMat.dispose();
      rig.browMat.dispose();
      rig.irisMat.dispose();
      rig.lipMat.dispose();
      rig.blushMat.dispose();
      rig.cavityMat.dispose();
      rig.floorRingMat.dispose();
      rig.floorPoolMat.dispose();
      for (const item of rig.personalityDisposables) {
        item.dispose();
      }
      for (const item of rig.outfitDisposables) {
        item.dispose();
      }
      if (rig.instrumentRig) {
        for (const item of rig.instrumentRig.assets) {
          item.dispose();
        }
        rig.instrumentRig = null;
      }
    }
    this.rigs = [];
    this.outfitsNeedRebuild = true;
  }

  private syncOutfitTheme(theme: ResolvedOutfitTheme): void {
    if (!this.outfitsNeedRebuild && this.activeResolvedTheme === theme) {
      return;
    }
    this.activeResolvedTheme = theme;
    this.outfitsNeedRebuild = false;

    for (let i = 0; i < this.rigs.length; i++) {
      const rig = this.rigs[i];
      for (const item of rig.outfitDisposables) {
        item.dispose();
      }
      rig.outfitDisposables.length = 0;
      rig.hatGroup.clear();
      rig.collarGroup.clear();
      rig.animatedHalo = null;

      const built = buildBlobOutfitMeshes(
        theme,
        rig.role,
        rig.voiceIndex,
        rig.profile,
        this.bumpMap,
        this.roughnessMap,
        rig.outfitDisposables,
      );
      for (const child of [...built.hatGroup.children]) {
        rig.hatGroup.add(child);
      }
      for (const child of [...built.collarGroup.children]) {
        rig.collarGroup.add(child);
      }
      rig.hatCrownYRatio = built.crownYRatio;
      rig.collarYRatio = built.collarYRatio;
      rig.animatedHalo = built.animatedHalo;
    }
  }

  private needsRebuild(voices: VoiceTelemetry[], count: number): boolean {
    if (this.rigs.length !== count) return true;
    for (let i = 0; i < count; i++) {
      const v = voices[i];
      const r = this.rigs[i];
      if (!v) continue;
      if (r.role !== v.role || Math.abs(r.tractLengthScale - v.tractLengthScale) > 0.06) {
        return true;
      }
    }
    return false;
  }

  private syncVoiceRigs(voices: VoiceTelemetry[], count: number): void {
    if (!this.needsRebuild(voices, count)) {
      return;
    }

    this.clearRigs();
    this.prngSeed = 0x51a9c3 + count * 7919;

    const spacing = count <= 2 ? 2.0 : count === 3 ? 1.72 : count === 4 ? 1.48 : 1.32;
    const halfSpan = ((count - 1) * spacing) * 0.5;

    for (let i = 0; i < count; i++) {
      const v = voices[i];
      const role = v?.role ?? `V${i + 1}`;
      const tractScale = v?.tractLengthScale ?? 1.0;
      const voiceColor = new THREE.Color(v?.color ?? '#00f0ff');
      const profile = computeBlobProfile(tractScale, role, i, count);
      const personality = getBlobPersonality(role, i);

      const norm = count > 1 ? ((i / (count - 1)) * 2 - 1) : 0;
      const posX = norm * halfSpan;
      const posZ = Math.pow(Math.abs(norm), 1.6) * 0.28;
      const yaw = -norm * 0.14;

      const rootGroup = new THREE.Group();
      rootGroup.position.set(posX, FLOOR_Y, posZ);
      rootGroup.rotation.y = yaw;

      // Rich matte velvet clay material
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(profile.colorHex),
        roughness: 0.78,
        metalness: 0.0,
        sheen: 0.72,
        sheenRoughness: 0.68,
        sheenColor: new THREE.Color(profile.sheenHex),
        bumpMap: this.bumpMap,
        bumpScale: 0.0024,
        roughnessMap: this.roughnessMap,
      });

      const browMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(profile.colorHex).multiplyScalar(0.68),
        roughness: 0.72,
        metalness: 0.0,
        sheen: 0.62,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color(profile.sheenHex),
      });

      const irisMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(profile.irisHex),
        roughness: 0.18,
        metalness: 0.06,
      });

      const lipMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(profile.lipHex),
        roughness: 0.72,
        metalness: 0.0,
        sheen: 0.55,
        sheenColor: new THREE.Color(profile.sheenHex),
      });

      const blushMat = new THREE.MeshBasicMaterial({
        map: this.blushMap,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });

      const cavityMat = new THREE.MeshStandardMaterial({
        color: 0x260710,
        emissive: 0x3b0916,
        emissiveIntensity: 0.18,
        roughness: 0.92,
        metalness: 0.0,
      });

      const floorRingMat = new THREE.MeshBasicMaterial({
        color: voiceColor.clone(),
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      });

      const floorPoolMat = new THREE.MeshBasicMaterial({
        color: voiceColor.clone(),
        map: this.floorPoolMap,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      });

      const bodyData = createBlobBodyData(profile);
      const bodyMesh = new THREE.Mesh(bodyData.geometry, bodyMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      rootGroup.add(bodyMesh);

      // Floor spotlight pool + glowing voice ring under each blob
      const floorPoolMesh = new THREE.Mesh(this.floorPoolGeo, floorPoolMat);
      floorPoolMesh.position.y = 0.003;
      rootGroup.add(floorPoolMesh);

      const floorRingMesh = new THREE.Mesh(this.floorRingGeo, floorRingMat);
      floorRingMesh.position.y = 0.005;
      floorRingMesh.scale.setScalar(profile.baseRadius / 0.48);
      rootGroup.add(floorRingMesh);

      // Face assembly anchored dynamically to body surface each frame
      const faceGroup = new THREE.Group();
      rootGroup.add(faceGroup);

      const rAtEye = evaluateBlobRadiusAtHeight(profile, profile.eyeYRatio);
      const eyeZCurve = -Math.pow(profile.eyeSpacing, 2) / (2 * Math.max(0.22, rAtEye));

      const createEyeAssembly = (sideX: number) => {
        const socket = new THREE.Group();
        socket.position.set(sideX, 0.16, eyeZCurve - 0.022);
        socket.scale.setScalar(profile.eyeScale);

        const sclera = new THREE.Mesh(this.scleraGeo, this.scleraMat);
        sclera.castShadow = false;
        socket.add(sclera);

        const pupilPivot = new THREE.Group();
        socket.add(pupilPivot);

        const iris = new THREE.Mesh(this.irisGeo, irisMat);
        iris.position.set(0, 0, 0.80);
        pupilPivot.add(iris);

        const pupilMesh = new THREE.Mesh(this.pupilGeo, this.pupilMat);
        pupilMesh.position.set(0, 0, 0.90);
        pupilPivot.add(pupilMesh);

        const catch1 = new THREE.Mesh(this.catchlightGeo, this.catchlightMat);
        catch1.position.set(0.16, 0.18, 1.04);
        pupilPivot.add(catch1);

        const catch2 = new THREE.Mesh(this.catchlightSmallGeo, this.catchlightMat);
        catch2.position.set(-0.15, -0.14, 1.01);
        pupilPivot.add(catch2);

        const upperLid = new THREE.Mesh(this.upperLidGeo, bodyMat);
        upperLid.rotation.x = -0.82;
        socket.add(upperLid);

        const lowerLid = new THREE.Mesh(this.lowerLidGeo, bodyMat);
        lowerLid.rotation.x = 0.72;
        socket.add(lowerLid);

        faceGroup.add(socket);
        return { pupilPivot, pupilMesh, upperLid, lowerLid };
      };

      const leftEye = createEyeAssembly(-profile.eyeSpacing);
      const rightEye = createEyeAssembly(profile.eyeSpacing);

      // 3D Sculpted clay eyebrows with role-specific thickness & arch
      const browGeo = createBlobBrowGeometry(
        profile.browWidth,
        profile.browThickness,
        profile.browArch,
      );
      const leftBrowPivot = new THREE.Group();
      const leftBrowMesh = new THREE.Mesh(browGeo, browMat);
      leftBrowMesh.castShadow = true;
      leftBrowPivot.add(leftBrowMesh);
      faceGroup.add(leftBrowPivot);

      const rightBrowPivot = new THREE.Group();
      const rightBrowMesh = new THREE.Mesh(browGeo, browMat);
      rightBrowMesh.castShadow = true;
      rightBrowPivot.add(rightBrowMesh);
      faceGroup.add(rightBrowPivot);

      // Soft rosy cheek blush patches below eyes
      const leftBlushMesh = new THREE.Mesh(this.blushGeo, blushMat);
      leftBlushMesh.position.set(-profile.eyeSpacing * 1.18, 0.04, eyeZCurve + 0.012);
      leftBlushMesh.rotation.y = -0.32;
      faceGroup.add(leftBlushMesh);

      const rightBlushMesh = new THREE.Mesh(this.blushGeo, blushMat);
      rightBlushMesh.position.set(profile.eyeSpacing * 1.18, 0.04, eyeZCurve + 0.012);
      rightBlushMesh.rotation.y = 0.32;
      faceGroup.add(rightBlushMesh);

      // Articulated 3D curved lips + mouth cavity seated into the concave facial dimple
      const mouthGroup = new THREE.Group();
      mouthGroup.position.set(0, -0.055, -0.012);
      faceGroup.add(mouthGroup);

      const lipData = createBlobLipData();
      const lipRingMesh = new THREE.Mesh(lipData.geometry, lipMat);
      lipRingMesh.castShadow = true;
      mouthGroup.add(lipRingMesh);

      const mouthCavityMesh = new THREE.Mesh(this.cavityGeo, cavityMat);
      mouthCavityMesh.position.set(0, 0, -0.020);
      mouthGroup.add(mouthCavityMesh);

      const teethMesh = new THREE.Mesh(this.teethGeo, this.teethMat);
      teethMesh.position.set(0, 0.28, -0.010);
      mouthGroup.add(teethMesh);

      const tongueMesh = new THREE.Mesh(this.tongueGeo, this.tongueMat);
      tongueMesh.position.set(0, -0.18, 0.002);
      mouthGroup.add(tongueMesh);

      // Sculpted matte-clay facial personality traits (beard, monocle & stache, glasses, lashes, freckles)
      const personalityDisposables: DisposableAsset[] = [];
      const personalityBuilt = buildPersonalityFaceMeshes(
        personality,
        profile,
        this.bumpMap,
        this.roughnessMap,
        personalityDisposables,
      );
      faceGroup.add(personalityBuilt.group);

      // Anchored outfit containers locked dynamically onto body crown and chest spine
      const hatGroup = new THREE.Group();
      rootGroup.add(hatGroup);
      const collarGroup = new THREE.Group();
      rootGroup.add(collarGroup);

      // Subtle voice-colored rim light behind each blob to separate clay silhouette against dark stage
      const rimLight = new THREE.PointLight(voiceColor, 1.4, 3.2, 1.6);
      rimLight.position.set(norm * 0.32, profile.baseHeight * 0.72, -0.82);
      rootGroup.add(rimLight);

      // Hit proxy cylinder spanning blob height
      const proxyGeo = new THREE.CylinderGeometry(
        profile.baseRadius * 1.05,
        profile.baseRadius * 1.15,
        profile.baseHeight * 1.45,
        12,
      );
      const hitProxyMesh = new THREE.Mesh(proxyGeo, this.hitProxyMat);
      hitProxyMesh.position.set(0, profile.baseHeight * 0.65, 0);
      hitProxyMesh.userData.voiceIndex = i;
      rootGroup.add(hitProxyMesh);

      this.scene.add(rootGroup);

      const initCenterMidi =
        tractScale > 1.10 ? 43 : tractScale > 1.01 ? 50 : tractScale > 0.94 ? 56 : 60;
      this.rigs.push({
        voiceIndex: i,
        role,
        tractLengthScale: tractScale,
        voiceColor,
        profile,
        spring: createBlobSpringState(),
        rootGroup,
        bodyData,
        bodyMesh,
        faceGroup,
        leftEyePivot: leftEye.pupilPivot,
        rightEyePivot: rightEye.pupilPivot,
        leftPupilMesh: leftEye.pupilMesh,
        rightPupilMesh: rightEye.pupilMesh,
        leftUpperLidMesh: leftEye.upperLid,
        rightUpperLidMesh: rightEye.upperLid,
        leftLowerLidMesh: leftEye.lowerLid,
        rightLowerLidMesh: rightEye.lowerLid,
        leftBrowPivot,
        rightBrowPivot,
        browGeo,
        leftBlushMesh,
        rightBlushMesh,
        mouthGroup,
        lipData,
        lipRingMesh,
        mouthCavityMesh,
        tongueMesh,
        teethMesh,
        floorRingMesh,
        floorPoolMesh,
        hitProxyMesh,
        bodyMat,
        browMat,
        irisMat,
        lipMat,
        blushMat,
        cavityMat,
        floorRingMat,
        floorPoolMat,
        rimLight,
        baseArcPos: new THREE.Vector3(posX, FLOOR_Y, posZ),
        personality,
        personalityGroup: personalityBuilt.group,
        personalityEyeAnchor: personalityBuilt.eyeAnchorGroup,
        personalityMouthAnchor: personalityBuilt.mouthAnchorGroup,
        personalityDisposables,
        hatGroup,
        collarGroup,
        outfitDisposables: [],
        hatCrownYRatio: 0.94,
        collarYRatio: 0.35,
        animatedHalo: null,
        instrument: 'vocal',
        instrumentRig: null,
        smooth: {
          jawOpening: 0,
          lipAperture: 0.15,
          lipProtrusion: 0,
          tongueIndex: 22,
          tongueDiameter: 1.5,
          voicing: 0,
          glottalEnergy: 0,
          turbulenceEnergy: 0,
          audibleMix: 1,
          lookX: 0,
          lookY: 0,
          prevVoicing: 0,
          prevMidiFloat: initCenterMidi,
          centerMidi: initCenterMidi,
          cheekPuff: 0,
          jawBulge: 0,
          browLift: 0,
          browTilt: 0,
          pupilDilation: 1,
          smileSquint: 0,
        },
        idle: {
          sleepMix: 0,
          boopTimer: 0,
          boopDirX: 0,
          boingTimer: 0,
          yawnTimer: 0,
          yawnCooldown: 4.5 + i * 2.7 + this.nextRand() * 3.5,
          glanceTargetX: 0,
          glanceTargetY: 0,
          glanceTimer: 1.4 + i * 0.9 + this.nextRand() * 1.8,
          blinkTimer: 1.5 + i * 0.65 + this.nextRand() * 2.0,
          blinkProgress: -1,
          blinkDuration: 0.14,
          doubleBlinkPending: false,
          wakeUpPulse: 0,
          jigglePhase: i * 1.1,
          prevMuted: false,
          moteAccum: 0,
        },
      });
    }
  }

  private updateCameraFraming(width: number, height: number, count: number, forExport = false): void {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    const maxDpr = this.isMobile ? 1.5 : 2;
    const dpr = forExport
      ? 1
      : Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, maxDpr);
    const aspect = safeW / safeH;

    if (this.lastWidth !== safeW || this.lastHeight !== safeH || this.lastPixelRatio !== dpr) {
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(safeW, safeH, false);
      this.lastWidth = safeW;
      this.lastHeight = safeH;
      this.lastPixelRatio = dpr;
    }

    const targetFov = aspect < 1.25 ? clamp(32 + (1.25 - aspect) * 14, 32, 40) : 32;
    this.camera.fov = targetFov;
    this.camera.aspect = aspect;
    const spacing = count <= 2 ? 2.0 : count === 3 ? 1.72 : count === 4 ? 1.48 : 1.32;
    const choirHalfW = ((count - 1) * spacing) * 0.5 + 0.82;
    const halfHNeed = 1.44;

    const vFovRad = (targetFov * Math.PI) / 180;
    const distV = halfHNeed / Math.tan(vFovRad * 0.5);
    const hFovHalfTan = Math.tan(vFovRad * 0.5) * aspect;
    const distH = choirHalfW / Math.max(0.14, hFovHalfTan);

    const camZ = clamp(Math.max(distV, distH) * 1.06, 4.5, 18.0);
    this.camera.position.set(0, 0.36, camZ);
    this.camera.lookAt(0, 0.06, 0);
    this.camera.updateProjectionMatrix();
  }

  public triggerBoop(voiceIndex: number, hitNormX = 0): void {
    const rig = this.rigs[voiceIndex];
    if (!rig) return;
    const clampedX = clamp(hitNormX, -1, 1);
    rig.spring.stretchVel -= 4.6;
    rig.spring.bendVelX -= clampedX * 2.1;
    rig.spring.bendVelZ -= 0.9;
    rig.spring.jiggleVel += 5.6;
    rig.spring.twistVelY += clampedX * 2.4;
    rig.idle.boopTimer = 0.78;
    rig.idle.boopDirX = clampedX;
    rig.idle.yawnTimer = 0;

    const topY = FLOOR_Y + rig.profile.baseHeight * rig.spring.stretchY * 0.92;
    for (let k = 0; k < 10; k++) {
      this.spawnMote(rig.baseArcPos.x, topY, rig.baseArcPos.z + 0.12, rig.voiceColor, 1.35);
    }
  }

  public triggerReleaseBoing(voiceIndex: number): void {
    const rig = this.rigs[voiceIndex];
    if (!rig) return;
    const dir = Math.sign(rig.spring.bendX || 1);
    rig.spring.jiggleVel += 6.2;
    rig.spring.bendVelX -= dir * 1.4;
    rig.spring.twistVelY -= dir * 1.6;
    rig.idle.boingTimer = 0.65;
    rig.idle.blinkProgress = 0;
    rig.idle.blinkDuration = 0.11;
  }

  public hitTestHover(px: number, py: number, width: number, stageH: number): number {
    if (this.rigs.length === 0 || width <= 0 || stageH <= 0 || py > stageH || py < 0) return -1;
    this.pointerNdc.set((px / width) * 2 - 1, -(py / stageH) * 2 + 1);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const proxies = this.rigs.map((r) => r.hitProxyMesh);
    const intersects = this.raycaster.intersectObjects(proxies, false);
    if (intersects.length > 0) {
      const idx = intersects[0].object.userData.voiceIndex;
      if (typeof idx === 'number') {
        return idx;
      }
    }
    return -1;
  }

  public render(state: StageRenderState, width: number, stageH: number): BustScreenAnchor[] {
    const count = clamp(state.voiceCount, 1, 6);
    const voices = state.voices;
    this.syncVoiceRigs(voices, count);
    const resolvedTheme = resolveOutfitTheme(
      state.songId,
      state.songTitle,
      state.outfitTheme ?? 'auto',
    );
    this.syncOutfitTheme(resolvedTheme);
    this.updateCameraFraming(width, stageH, count, Boolean(state.forExport));

    const nowMs = state.timeSeconds * 1000;
    const dt = state.forExport
      ? 1 / 60
      : this.lastRenderTimeMs > 0
        ? clamp((nowMs - this.lastRenderTimeMs) * 0.001, 0.001, 0.05)
        : 1 / 60;
    this.lastRenderTimeMs = nowMs;

    const fastAlpha = 1 - Math.exp(-24 * dt);
    const slowAlpha = 1 - Math.exp(-6.5 * dt);
    const justStartedPlaying = !this.prevIsPlaying && state.isPlaying;
    this.prevIsPlaying = state.isPlaying;

    let anySolo = false;
    let focusVoice = -1;
    let bestFocusScore = -1;
    let activeSingers = 0;
    let harmonyColorWeight = 0;
    this.tmpHarmonyColor.setRGB(0, 0, 0);

    for (let i = 0; i < count; i++) {
      const v = voices[i];
      if (!v) continue;
      if (v.solo) anySolo = true;
    }

    // Identify dragged or loudest singing leader + choir harmony blend
    if (state.manualIndicator && state.manualIndicator.voiceIndex >= 0) {
      focusVoice = state.manualIndicator.voiceIndex;
    }
    for (let i = 0; i < count; i++) {
      const v = voices[i];
      if (!v) continue;
      const isAud = !v.muted && (!anySolo || v.solo);
      if (!isAud || v.voicing < 0.08) continue;
      activeSingers++;
      const w = clamp(v.glottalEnergy * 18 + v.voicing * 0.45, 0.1, 1);
      this.tmpColor.set(v.color);
      this.tmpHarmonyColor.r += this.tmpColor.r * w;
      this.tmpHarmonyColor.g += this.tmpColor.g * w;
      this.tmpHarmonyColor.b += this.tmpColor.b * w;
      harmonyColorWeight += w;

      if (!(state.manualIndicator && state.manualIndicator.voiceIndex >= 0)) {
        const score = v.glottalEnergy * 10 + v.pitchHz * 0.004 + (v.solo ? 2.5 : 0) + (i === count - 1 ? 0.15 : 0);
        if (score > bestFocusScore) {
          bestFocusScore = score;
          focusVoice = i;
        }
      }
    }

    const harmonyLevel = activeSingers >= 2 ? clamp((activeSingers - 1) / Math.max(1, count - 1), 0, 1) : 0;
    if (harmonyColorWeight > 0.001) {
      this.tmpHarmonyColor.multiplyScalar(1 / harmonyColorWeight);
    } else {
      this.tmpHarmonyColor.setHex(0xffd7a8);
    }

    // Optional cursor tracking when not exporting
    const hoverActive = Boolean(
      state.pointerHover?.active &&
        !state.forExport &&
        width > 0 &&
        stageH > 0 &&
        state.pointerHover.y <= stageH,
    );
    if (hoverActive && state.pointerHover) {
      this.pointerNdc.set(
        (state.pointerHover.x / width) * 2 - 1,
        -(state.pointerHover.y / stageH) * 2 + 1,
      );
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      this.raycaster.ray.intersectPlane(this.hoverPlane, this.hoverWorldPos);
      const proxies = this.rigs.map((r) => r.hitProxyMesh);
      const hits = this.raycaster.intersectObjects(proxies, false);
      this.hoveredVoiceIndex =
        hits.length > 0 && typeof hits[0].object.userData.voiceIndex === 'number'
          ? hits[0].object.userData.voiceIndex
          : -1;
    } else {
      this.hoveredVoiceIndex = -1;
    }

    // BPM-synced musical choir groove
    let grooveSway = 0;
    let grooveNod = 0;
    if (state.isPlaying && state.bpm && state.bpm > 0) {
      const beatPhase = (state.samplePosition / Math.max(1, state.sampleRate)) * (state.bpm / 60);
      grooveSway = Math.sin(beatPhase * Math.PI) * 0.042;
      grooveNod = Math.pow(Math.max(0, Math.cos(beatPhase * Math.PI)), 3) * 0.036;
    }

    const t = state.timeSeconds;
    const anchors: BustScreenAnchor[] = [];

    for (let i = 0; i < this.rigs.length; i++) {
      const rig = this.rigs[i];
      const v = voices[i];
      if (!v) continue;

      const sm = rig.smooth;
      const idle = rig.idle;
      const isSleeping = Boolean(v.muted);
      const isAudible = !v.muted && (!anySolo || v.solo);
      const isDragged = state.manualIndicator?.voiceIndex === i;
      const isSinging = isAudible && (v.voicing > 0.06 || v.turbulenceEnergy > 0.03);
      const isHovered = hoverActive && this.hoveredVoiceIndex === i && !isDragged;

      // Wake-up / playback-start perk-up impulses
      if (idle.prevMuted && !isSleeping) {
        rig.spring.stretchVel += 2.8;
        rig.spring.jiggleVel += 2.2;
        idle.wakeUpPulse = 0.55;
      }
      idle.prevMuted = isSleeping;

      if (justStartedPlaying && !isSleeping) {
        rig.spring.stretchVel += 2.2;
        rig.spring.jiggleVel += 1.4;
        idle.yawnTimer = 0;
        idle.wakeUpPulse = Math.max(idle.wakeUpPulse, 0.35);
      }

      idle.sleepMix += ((isSleeping ? 1 : 0) - idle.sleepMix) * (1 - Math.exp(-3.4 * dt));
      idle.boopTimer = Math.max(0, idle.boopTimer - dt);
      idle.boingTimer = Math.max(0, idle.boingTimer - dt);
      idle.wakeUpPulse = Math.max(0, idle.wakeUpPulse - dt);
      idle.yawnTimer = Math.max(0, idle.yawnTimer - dt);
      idle.jigglePhase += dt * 16.0;

      // Idle glances & occasional cute yawn when paused and awake
      if (!state.isPlaying && !isSleeping && !isDragged && idle.boopTimer <= 0) {
        idle.yawnCooldown -= dt;
        if (idle.yawnCooldown <= 0 && !hoverActive && idle.yawnTimer <= 0) {
          idle.yawnTimer = 1.65;
          idle.yawnCooldown = 9.0 + this.nextRand() * 10.0;
          rig.spring.stretchVel += 0.9;
        }
        idle.glanceTimer -= dt;
        if (idle.glanceTimer <= 0) {
          const lookNeighbor = this.rigs.length > 1 && this.nextRand() < 0.62;
          if (lookNeighbor) {
            const offset = i === 0 ? 1 : i === this.rigs.length - 1 ? -1 : this.nextRand() < 0.5 ? -1 : 1;
            idle.glanceTargetX = Math.sign(offset) * (0.24 + this.nextRand() * 0.12);
            idle.glanceTargetY = (this.nextRand() - 0.45) * 0.12;
          } else {
            idle.glanceTargetX = (this.nextRand() - 0.5) * 0.36;
            idle.glanceTargetY = (this.nextRand() - 0.45) * 0.16;
          }
          idle.glanceTimer = 1.6 + this.nextRand() * 2.6;
        }
      } else if (state.isPlaying) {
        idle.yawnTimer = 0;
      }

      // Organic irregular blinking with occasional double-blinks
      if (idle.blinkProgress >= 0) {
        idle.blinkProgress += dt / Math.max(0.08, idle.blinkDuration);
        if (idle.blinkProgress >= 1) {
          idle.blinkProgress = -1;
          if (idle.doubleBlinkPending) {
            idle.doubleBlinkPending = false;
            idle.blinkTimer = 0.08;
          } else {
            idle.blinkTimer = 2.0 + this.nextRand() * 2.9;
            idle.doubleBlinkPending = this.nextRand() < 0.24;
          }
        }
      } else if (!isSleeping) {
        idle.blinkTimer -= dt;
        if (idle.blinkTimer <= 0) {
          idle.blinkProgress = 0;
          idle.blinkDuration = 0.13 + this.nextRand() * 0.04;
        }
      }

      rig.voiceColor.set(v.color);
      rig.rimLight.color.copy(rig.voiceColor);
      rig.floorRingMat.color.copy(rig.voiceColor);
      rig.floorPoolMat.color.copy(rig.voiceColor);

      const mouthIsActive =
        isAudible && (isDragged || v.voicing > 0.05 || (v.activePhoneme && v.activePhoneme !== 'SIL'));
      const targetJaw = mouthIsActive ? v.jawOpening : 0;
      const targetLipAp = mouthIsActive ? v.lipAperture : 0.05;
      const targetLipProt = mouthIsActive ? v.lipProtrusion : 0;
      const targetVoicing = isAudible ? clamp(v.voicing, 0, 1) : 0;
      const targetEnergy = isAudible ? clamp(v.glottalEnergy * 24 + v.voicing * 0.42, 0, 1) : 0;
      const targetTurb = isAudible ? clamp(v.turbulenceEnergy * 18, 0, 1) : 0;

      sm.jawOpening += (targetJaw - sm.jawOpening) * fastAlpha;
      sm.lipAperture += (targetLipAp - sm.lipAperture) * fastAlpha;
      sm.lipProtrusion += (targetLipProt - sm.lipProtrusion) * fastAlpha;
      sm.tongueIndex += (v.tongueIndex - sm.tongueIndex) * fastAlpha;
      sm.tongueDiameter += (v.tongueDiameter - sm.tongueDiameter) * fastAlpha;
      sm.voicing += (targetVoicing - sm.voicing) * fastAlpha;
      sm.glottalEnergy += (targetEnergy - sm.glottalEnergy) * fastAlpha;
      sm.turbulenceEnergy += (targetTurb - sm.turbulenceEnergy) * fastAlpha;
      sm.audibleMix += ((isAudible ? 1 : 0.34) - sm.audibleMix) * slowAlpha;

      // Live melodic pitch tracking & adaptive center register per voice
      const midiFloat =
        v.pitchHz > 40 ? 69 + 12 * Math.log2(v.pitchHz / 440) : v.midiNote > 0 ? v.midiNote : sm.centerMidi;

      // Attack bounce impulse when a note phrase begins
      if (sm.prevVoicing < 0.14 && targetVoicing > 0.36 && isAudible) {
        rig.spring.stretchVel += 2.4;
        rig.spring.jiggleVel += 2.5;
      }
      // Directional melodic interval bounce on pitch transitions & melismas
      if (isSinging && Math.abs(midiFloat - sm.prevMidiFloat) >= 0.85) {
        const delta = midiFloat - sm.prevMidiFloat;
        rig.spring.stretchVel += clamp(delta * 0.58, -3.4, 3.8);
        rig.spring.bendVelX += Math.sin(midiFloat * 1.7 + i) * 0.45;
        rig.spring.jiggleVel += clamp(Math.abs(delta) * 0.42, 0.4, 2.2);
      }
      if (isSinging && v.pitchHz > 40) {
        const centerAdapt = 1 - Math.exp(-0.22 * dt);
        sm.centerMidi += (midiFloat - sm.centerMidi) * centerAdapt;
      }
      sm.prevVoicing = targetVoicing;
      sm.prevMidiFloat = midiFloat;

      const relSemis = isSinging ? midiFloat - sm.centerMidi : 0;

      // Check if adjacent neighbor is belting a loud high note for social reaction
      let beltingNeighborDir = 0;
      let neighborBeltStrength = 0;
      for (const offset of [-1, 1]) {
        const nIdx = i + offset;
        if (nIdx < 0 || nIdx >= this.rigs.length || nIdx === focusVoice) continue;
        const nv = voices[nIdx];
        const nr = this.rigs[nIdx];
        if (!nv || !nr || nv.muted || (anySolo && !nv.solo)) continue;
        const nMidi = nv.pitchHz > 40 ? 69 + 12 * Math.log2(nv.pitchHz / 440) : nr.smooth.centerMidi;
        const nBelt = clamp((nMidi - nr.smooth.centerMidi - 2.5) * 0.18 + nr.smooth.glottalEnergy * 0.5, 0, 1);
        if (nr.smooth.voicing > 0.35 && nBelt > 0.52 && nBelt > neighborBeltStrength) {
          neighborBeltStrength = nBelt;
          beltingNeighborDir = offset;
        }
      }
      if (focusVoice >= 0 && focusVoice !== i && this.rigs[focusVoice]) {
        const fRig = this.rigs[focusVoice];
        const fBelt = clamp(fRig.smooth.glottalEnergy * 0.8, 0, 1);
        if (fBelt > neighborBeltStrength) {
          neighborBeltStrength = fBelt * 0.65;
          beltingNeighborDir = Math.sign(fRig.baseArcPos.x - rig.baseArcPos.x);
        }
      }

      // Expressive Stretch, Lean & Torso Y-Twist Targets shaped by each blob's personality
      const pers = rig.personality;
      const swayPhase = t * 1.55 + i * 1.45;
      let targetStretchY = 1.0 + Math.sin(t * 2.1 + i * 1.1) * 0.008;
      let targetBendX =
        Math.sin(swayPhase) * (isSinging ? 0.088 : 0.014) * pers.swayScale +
        grooveSway * pers.swayScale * (0.75 + 0.25 * Math.cos(i * 1.2));
      let targetBendZ = isSinging
        ? clamp(-relSemis * 0.016 * pers.leanScale, -0.12, 0.12) +
          0.04 * sm.glottalEnergy * pers.leanScale -
          grooveNod * 0.65 * pers.nodWeight
        : -grooveNod * 0.35 * pers.nodWeight;
      let targetTwistY = 0;

      if (isDragged && state.manualIndicator) {
        const ind = state.manualIndicator;
        targetStretchY = clamp(0.62 + ((ind.pitchHz - 75) / 340) * 1.05, 0.58, 1.78);
        targetBendX = clamp(((ind.tongueIndex - 25) / 13) * 0.38, -0.38, 0.38);
        targetBendZ = 0.10;
        targetTwistY = clamp(targetBendX * 0.45, -0.22, 0.22);
      } else if (isSinging) {
        const vibratoPulse = Math.sin(t * 28 + i * 1.3) * 0.024 * sm.glottalEnergy;
        const soloPride = (v.solo ? 0.06 : 0) + pers.prideBoost;
        targetStretchY = clamp(
          1.02 + relSemis * 0.085 + sm.glottalEnergy * 0.10 + vibratoPulse + soloPride - grooveNod * pers.nodWeight,
          0.62,
          1.78,
        );
        if (focusVoice >= 0 && focusVoice !== i && this.rigs[focusVoice]) {
          const dxFocus = this.rigs[focusVoice].baseArcPos.x - rig.baseArcPos.x;
          targetBendX += clamp(dxFocus * 0.036, -0.13, 0.13);
          targetTwistY = clamp(dxFocus * 0.085, -0.26, 0.26);
        }
        if (beltingNeighborDir !== 0 && neighborBeltStrength > 0.55) {
          targetBendX -= beltingNeighborDir * 0.038 * neighborBeltStrength;
        }
      } else if (idle.yawnTimer > 0) {
        const yU = clamp(1 - idle.yawnTimer / 1.65, 0, 1);
        const yEnv = Math.sin(yU * Math.PI);
        targetStretchY = 1.0 + yEnv * 0.13;
        targetBendZ = -yEnv * 0.06;
      } else if (hoverActive && !isSleeping) {
        const dx = this.hoverWorldPos.x - rig.baseArcPos.x;
        const dy = this.hoverWorldPos.y - (FLOOR_Y + rig.profile.baseHeight * 0.65);
        targetTwistY = clamp(dx * 0.12, -0.28, 0.28);
        targetBendX += clamp(dx * 0.032, -0.09, 0.09);
        targetStretchY += isHovered ? 0.045 : clamp(dy * 0.025, -0.03, 0.04);
      } else if (!isAudible && !isSleeping) {
        // Unmuted non-soloist listens attentively to the soloist with a personality head-cock
        targetStretchY = 0.94;
        if (focusVoice >= 0 && focusVoice !== i && this.rigs[focusVoice]) {
          const dxFocus = this.rigs[focusVoice].baseArcPos.x - rig.baseArcPos.x;
          targetTwistY = clamp(dxFocus * 0.11, -0.30, 0.30);
          targetBendX += clamp(dxFocus * 0.028, -0.10, 0.10) + Math.sign(dxFocus || 1) * pers.cockTilt * 0.12;
        }
      } else if (!isSleeping) {
        targetTwistY = clamp(idle.glanceTargetX * 0.36, -0.18, 0.18);
      }

      // Blend gently toward cozy sleepy slump when muted
      if (idle.sleepMix > 0.01) {
        const sleepStretch = 0.84 + Math.sin(t * 1.15 + i * 1.4) * 0.018;
        const sleepBendX = Math.sin(t * 0.65 + i * 2.1) * 0.032;
        const sleepBendZ = 0.085;
        targetStretchY = targetStretchY * (1 - idle.sleepMix) + sleepStretch * idle.sleepMix;
        targetBendX = targetBendX * (1 - idle.sleepMix) + sleepBendX * idle.sleepMix;
        targetBendZ = targetBendZ * (1 - idle.sleepMix) + sleepBendZ * idle.sleepMix;
        targetTwistY *= 1 - idle.sleepMix;
      }

      stepBlobSpring(rig.spring, targetStretchY, targetBendX, targetBendZ, 165, 8.2, dt, targetTwistY);

      // Determine facial mood & compute curved mouth + cheek/jaw pose
      const mood: BlobMood =
        idle.sleepMix > 0.55
          ? 'sleep'
          : idle.boopTimer > 0.36
            ? 'surprise'
            : idle.yawnTimer > 0
              ? 'yawn'
              : harmonyLevel > 0.32 || idle.boingTimer > 0 || idle.wakeUpPulse > 0.1 || isHovered
                ? 'happy'
                : 'neutral';

      const isInstrument = Boolean(v.instrument && v.instrument !== 'vocal');
      if (rig.instrument !== (v.instrument ?? 'vocal')) {
        if (rig.instrumentRig) {
          rig.rootGroup.remove(rig.instrumentRig.group);
          for (const item of rig.instrumentRig.assets) {
            item.dispose();
          }
          rig.instrumentRig = null;
        }
        rig.instrument = v.instrument ?? 'vocal';
        if (rig.instrument !== 'vocal') {
          const builtInst = buildBlobInstrumentRig(
            rig.instrument,
            rig.profile,
            rig.voiceColor,
            rig.tractLengthScale,
            rig.voiceIndex,
          );
          if (builtInst) {
            rig.instrumentRig = builtInst;
            rig.rootGroup.add(builtInst.group);
          }
        }
      }
      updateBlobInstrumentRig(rig.instrumentRig, v, dt, t);

      const mouthPose = computeBlobMouthPose({
        jawOpening: isInstrument ? 0.0 : sm.jawOpening,
        lipAperture: isInstrument ? (rig.instrument === 'flute' || rig.instrument === 'brass' ? 0.22 : 0.06) : sm.lipAperture,
        lipProtrusion: isInstrument && (rig.instrument === 'flute' || rig.instrument === 'brass') ? 0.52 : isInstrument ? 0.04 : sm.lipProtrusion,
        tongueIndex: sm.tongueIndex,
        tongueDiameter: sm.tongueDiameter,
        voicing: isInstrument ? 0.0 : sm.voicing,
        glottalEnergy: isInstrument ? 0.0 : sm.glottalEnergy,
        turbulenceEnergy: isInstrument ? 0.0 : sm.turbulenceEnergy,
        activePhoneme: isInstrument ? 'SIL' : mouthIsActive ? v.activePhoneme : 'SIL',
        mood: isInstrument && isSinging ? 'happy' : mood,
      });

      sm.cheekPuff += (mouthPose.cheekPuff - sm.cheekPuff) * fastAlpha;
      sm.jawBulge += (mouthPose.jawBulge - sm.jawBulge) * fastAlpha;

      const sleepBreath = Math.sin(t * 1.15 + i * 1.4) * 0.032 * idle.sleepMix;
      const yawnBreath =
        idle.yawnTimer > 0 ? Math.sin((1 - idle.yawnTimer / 1.65) * Math.PI) * 0.025 : 0;
      const breathRadiusScale =
        1 +
        Math.sin(swayPhase) * (isSinging ? 0.024 : 0.008) * (1 - idle.sleepMix) +
        sleepBreath +
        yawnBreath;

      const deformExtras = {
        jiggle: rig.spring.jiggle,
        jigglePhase: idle.jigglePhase,
        twistY: rig.spring.twistY,
        cheekPuff: sm.cheekPuff,
        jawBulge: sm.jawBulge,
      };

      deformBlobBody(
        rig.bodyData,
        rig.spring.stretchY,
        rig.spring.bendX,
        rig.spring.bendZ,
        breathRadiusScale,
        deformExtras,
      );

      // Keep face locked onto front surface midway between eyes & mouth
      const faceCenterRatio = (rig.profile.eyeYRatio + rig.profile.mouthYRatio) * 0.5;
      const anchor = evaluateBlobSurfaceAnchor(
        rig.profile,
        faceCenterRatio,
        rig.spring.stretchY,
        rig.spring.bendX,
        rig.spring.bendZ,
        breathRadiusScale,
        deformExtras,
      );
      rig.faceGroup.position.set(anchor.x, anchor.y, anchor.z);
      const faceTiltX = clamp(anchor.tiltX, -0.32, 0.28);
      rig.faceGroup.rotation.set(faceTiltX, anchor.yawY, anchor.tiltZ);

      // Update eye, brow, cheek, & mouth local offsets smoothly while preventing squash sink/collision
      const rawHalfFaceSpan =
        (rig.profile.eyeYRatio - rig.profile.mouthYRatio) *
        0.5 *
        rig.profile.baseHeight *
        rig.spring.stretchY;
      const halfFaceSpan = Math.max(rig.profile.eyeScale * 1.25, rawHalfFaceSpan);
      const invRoot = 1 / Math.sqrt(clamp(rig.spring.stretchY, 0.56, 1.85));
      const eyeSpreadScale = clamp(1 + (invRoot - 1) * 0.42, 0.86, 1.12);
      const actualEyeX = rig.profile.eyeSpacing * eyeSpreadScale;

      const rAtEye = evaluateBlobRadiusAtHeight(rig.profile, rig.profile.eyeYRatio);
      const rAtMouth = evaluateBlobRadiusAtHeight(rig.profile, rig.profile.mouthYRatio);
      const zDiffEye = (rAtEye - evaluateBlobRadiusAtHeight(rig.profile, faceCenterRatio)) * invRoot;
      const zDiffMouth = (rAtMouth - evaluateBlobRadiusAtHeight(rig.profile, faceCenterRatio)) * invRoot;
      const rEyeDeformed = Math.max(0.22, rAtEye * invRoot * breathRadiusScale);
      const eyeZCurve = -Math.pow(actualEyeX, 2) / (2 * rEyeDeformed);
      const tiltCompEyeZ = -halfFaceSpan * Math.sin(faceTiltX);
      const eyeLocalZ = zDiffEye + eyeZCurve + tiltCompEyeZ - 0.012;

      rig.leftEyePivot.parent!.position.set(
        -actualEyeX,
        halfFaceSpan,
        eyeLocalZ,
      );
      rig.rightEyePivot.parent!.position.set(
        actualEyeX,
        halfFaceSpan,
        eyeLocalZ,
      );
      rig.leftBlushMesh.position.set(
        -actualEyeX * 1.15,
        halfFaceSpan * 0.25,
        eyeLocalZ + 0.026,
      );
      rig.rightBlushMesh.position.set(
        actualEyeX * 1.15,
        halfFaceSpan * 0.25,
        eyeLocalZ + 0.026,
      );

      // Eye gaze tracking (focus singer > hover cursor > idle glances)
      let targetLookX = 0;
      let targetLookY = isSinging ? clamp(relSemis * 0.062, -0.32, 0.38) : 0;
      if (isDragged && state.manualIndicator) {
        targetLookX = clamp(rig.spring.bendX * 1.4, -0.36, 0.36);
      } else if (focusVoice >= 0 && focusVoice !== i && this.rigs[focusVoice]) {
        const dir = Math.sign(this.rigs[focusVoice].baseArcPos.x - rig.baseArcPos.x);
        targetLookX = dir * 0.36;
      } else if (hoverActive && !isSleeping && !state.isPlaying) {
        const dx = this.hoverWorldPos.x - rig.baseArcPos.x;
        const dy = this.hoverWorldPos.y - (FLOOR_Y + rig.profile.eyeYRatio * rig.profile.baseHeight);
        targetLookX = clamp(dx * 0.18, -0.38, 0.38);
        targetLookY = clamp(dy * 0.20, -0.24, 0.28);
      } else if (!isSinging && !isSleeping) {
        targetLookX = idle.glanceTargetX;
        targetLookY = idle.glanceTargetY;
      }

      sm.lookX += (targetLookX - sm.lookX) * slowAlpha;
      sm.lookY += (targetLookY - sm.lookY) * slowAlpha;
      rig.leftEyePivot.rotation.set(-sm.lookY, sm.lookX, 0);
      rig.rightEyePivot.rotation.set(-sm.lookY, sm.lookX, 0);

      // Pupil dilation (excited on hover, boop surprise, high notes, solo)
      const targetDilation =
        idle.boopTimer > 0.25
          ? 1.30
          : isHovered
            ? 1.24
            : isSinging
              ? clamp(1.02 + Math.max(0, relSemis) * 0.025 + (v.solo ? 0.14 : 0), 0.92, 1.32)
              : 0.98;
      sm.pupilDilation += (targetDilation - sm.pupilDilation) * slowAlpha;
      rig.leftPupilMesh.scale.set(sm.pupilDilation, sm.pupilDilation, 1);
      rig.rightPupilMesh.scale.set(sm.pupilDilation, sm.pupilDilation, 1);

      // Upper + Lower Eyelids ("smiling eyes", soulful high-note emotion, surprise wide eyes, blinks, & peaceful sleep)
      const blinkPulse = idle.blinkProgress >= 0 ? Math.sin(idle.blinkProgress * Math.PI) : 0;
      const surpriseOpen = idle.boopTimer > 0.34 ? 0.24 : 0;
      const soulfulBelt =
        isSinging && relSemis > 4.0 && sm.glottalEnergy > 0.50
          ? clamp(((relSemis - 4.0) / 5.0) * (sm.glottalEnergy - 0.45) * 1.4, 0, 0.38)
          : 0;
      const highNoteWide = isSinging ? clamp(relSemis * 0.022, -0.06, 0.14) * (1 - soulfulBelt) : 0;
      const awakeUpper =
        -0.84 +
        (!isSinging ? pers.idleLidDrop : 0) -
        surpriseOpen -
        highNoteWide +
        soulfulBelt * 0.48 +
        blinkPulse * 1.65;
      const yawnUpper = idle.yawnTimer > 0 ? Math.sin((1 - idle.yawnTimer / 1.65) * Math.PI) * 1.15 : 0;

      const targetSquint =
        idle.boopTimer > 0 && idle.boopTimer <= 0.34
          ? 0.80
          : idle.boingTimer > 0
            ? 0.72
            : isSinging
              ? clamp(harmonyLevel * 0.65 + sm.glottalEnergy * 0.38 + soulfulBelt * 0.55, 0, 0.96)
              : isHovered
                ? 0.42
                : 0;
      sm.smileSquint += (targetSquint - sm.smileSquint) * slowAlpha;

      const awakeLower = 0.72 - sm.smileSquint * 0.96 - (idle.yawnTimer > 0 ? 0.45 : 0) - surpriseOpen * 0.4;
      const sleepUpper = 0.54;
      const sleepLower = -0.36;

      const boopStartleWake = idle.boopTimer > 0.25 ? 1 - idle.boopTimer / 0.78 : 0;
      const effectiveSleep = clamp(idle.sleepMix * (1 - boopStartleWake * 0.85), 0, 1);

      const upperAngle = (awakeUpper + yawnUpper) * (1 - effectiveSleep) + sleepUpper * effectiveSleep;
      const lowerAngle = awakeLower * (1 - effectiveSleep) + sleepLower * effectiveSleep;

      rig.leftUpperLidMesh.rotation.x = upperAngle;
      rig.rightUpperLidMesh.rotation.x = upperAngle;
      rig.leftLowerLidMesh.rotation.x = lowerAngle;
      rig.rightLowerLidMesh.rotation.x = lowerAngle;

      // 3D Sculpted Eyebrows (expressive yearning lift, bass furrow, onset pop, & harmony lift)
      const baseTemperamentTilt =
        rig.profile.temperament === 'stately' ? -0.07 : rig.profile.temperament === 'bright' ? 0.05 : 0.01;
      const targetBrowLift =
        effectiveSleep > 0.5
          ? -0.028
          : idle.boopTimer > 0.25
            ? 0.054
            : isSinging
              ? clamp(
                  relSemis * 0.0068 +
                    sm.glottalEnergy * 0.024 +
                    Math.min(0.015, Math.abs(rig.spring.jiggle) * 0.06) +
                    harmonyLevel * 0.014,
                  -0.022,
                  0.052,
                )
              : neighborBeltStrength > 0.52
                ? 0.034 * neighborBeltStrength
                : isHovered
                  ? 0.028
                  : 0;
      const targetBrowTilt =
        effectiveSleep > 0.5
          ? -0.05
          : idle.boopTimer > 0.25
            ? 0.22
            : isSinging
              ? baseTemperamentTilt + clamp(relSemis * 0.022 + soulfulBelt * 0.14, -0.16, 0.22)
              : baseTemperamentTilt;

      sm.browLift += (targetBrowLift - sm.browLift) * fastAlpha;
      sm.browTilt += (targetBrowTilt - sm.browTilt) * fastAlpha;

      const browBaseY = halfFaceSpan + rig.profile.eyeScale * 1.46 + sm.browLift;
      const browBaseZ = eyeLocalZ + rig.profile.eyeScale * 0.62;
      const curiousAsym = isHovered && !state.isPlaying ? 0.16 : 0;

      rig.leftBrowPivot.position.set(
        -actualEyeX,
        browBaseY + (curiousAsym > 0 ? 0.014 : 0),
        browBaseZ,
      );
      rig.leftBrowPivot.rotation.set(-0.08, -0.14, sm.browTilt + curiousAsym);

      rig.rightBrowPivot.position.set(
        actualEyeX,
        browBaseY + pers.asymBrow * 0.08,
        browBaseZ,
      );
      rig.rightBrowPivot.rotation.set(
        -0.08,
        0.14,
        -(sm.browTilt - curiousAsym * 0.7 - pers.asymBrow * 0.45),
      );

      // Keep sculpted eye & mouth personality traits alive with brow lift, blink/squint, jaw drop & cheek puff
      rig.personalityEyeAnchor.position.set(
        0,
        halfFaceSpan + sm.browLift * 0.45 - blinkPulse * 0.008 + sm.smileSquint * 0.006,
        tiltCompEyeZ,
      );
      rig.personalityEyeAnchor.scale.set(eyeSpreadScale, 1, 1);
      rig.personalityMouthAnchor.position.set(
        0,
        -halfFaceSpan - mouthPose.height * 0.42,
        mouthPose.protrusion * 0.55,
      );
      rig.personalityMouthAnchor.scale.set(
        1 + sm.cheekPuff * 0.14,
        1 + Math.sin(t * 24 + i) * (isSinging ? 0.03 * sm.glottalEnergy : 0),
        1,
      );

      // Anchor sculpted hat onto crown & scarf/collar onto chest spine
      const crownAnchor = evaluateBlobSpineAnchor(
        rig.profile,
        rig.hatCrownYRatio,
        rig.spring.stretchY,
        rig.spring.bendX,
        rig.spring.bendZ,
        breathRadiusScale,
        deformExtras,
      );
      rig.hatGroup.position.set(crownAnchor.x, crownAnchor.y, crownAnchor.z);
      rig.hatGroup.rotation.set(crownAnchor.tiltX, crownAnchor.yawY, crownAnchor.tiltZ);
      const hatRadScale = clamp(crownAnchor.radialScale, 0.72, 1.32);
      rig.hatGroup.scale.set(hatRadScale, 1, hatRadScale);
      if (rig.animatedHalo) {
        const rCrown = evaluateBlobRadiusAtHeight(rig.profile, rig.hatCrownYRatio);
        rig.animatedHalo.position.y = rCrown * 0.56 + Math.sin(t * 2.4 + i * 1.2) * 0.025;
      }

      const collarAnchor = evaluateBlobSpineAnchor(
        rig.profile,
        rig.collarYRatio,
        rig.spring.stretchY,
        rig.spring.bendX,
        rig.spring.bendZ,
        breathRadiusScale,
        deformExtras,
      );
      rig.collarGroup.position.set(collarAnchor.x, collarAnchor.y, collarAnchor.z);
      rig.collarGroup.rotation.set(collarAnchor.tiltX * 0.5, collarAnchor.yawY, collarAnchor.tiltZ * 0.5);
      const collarRadScale = clamp(collarAnchor.radialScale, 0.72, 1.32);
      rig.collarGroup.scale.set(collarRadScale, clamp(rig.spring.stretchY, 0.85, 1.18), collarRadScale);

      // Cheek blush glow with singing energy, personality boost, harmony & boops
      const boopBlush = idle.boopTimer > 0 ? 0.32 * (idle.boopTimer / 0.78) : 0;
      rig.blushMat.opacity = isAudible
        ? clamp(0.14 + pers.blushBoost + sm.glottalEnergy * 0.36 + harmonyLevel * 0.12 + boopBlush, 0, 0.65)
        : clamp(0.05 + pers.blushBoost * 0.4 + boopBlush * 0.5, 0, 0.3);

      // Curved deformable 3D clay lips + inner oral cavity
      rig.mouthGroup.position.set(0, -halfFaceSpan, zDiffMouth - 0.008 + mouthPose.protrusion);
      deformBlobLips(rig.lipData, mouthPose, 0.018 + rig.profile.baseRadius * 0.010);

      const openScale = clamp((mouthPose.height - 0.032) / 0.045, 0, 1);
      rig.mouthCavityMesh.visible = openScale > 0.05;
      rig.mouthCavityMesh.position.set(0, mouthPose.smileCurve * 0.010, -0.020);
      rig.mouthCavityMesh.scale.set(
        mouthPose.width * 0.86,
        Math.max(0.018, mouthPose.height * 0.84),
        0.52,
      );

      rig.tongueMesh.visible = openScale > 0.08;
      rig.tongueMesh.scale.set(
        mouthPose.width * 0.48,
        Math.max(0.018, mouthPose.height * 0.38),
        0.32,
      );
      const isRolledRR = isSinging && v.activePhoneme === 'RR';
      const rrOsc = isRolledRR ? Math.sin(t * 185 + i) : 0;
      rig.tongueMesh.position.set(
        0,
        -mouthPose.height * 0.22 + mouthPose.tongueLift * mouthPose.height * 0.16 + rrOsc * 0.012,
        -0.011 + mouthPose.tongueForward * 0.014 + (isRolledRR ? 0.010 : 0),
      );
      rig.tongueMesh.rotation.x = rrOsc * 0.35;

      rig.teethMesh.visible = mouthPose.teethReveal > 0.15 && openScale > 0.25;
      rig.teethMesh.scale.set(mouthPose.width * 0.76, mouthPose.teethReveal * 0.44, 0.36);
      rig.teethMesh.position.set(0, mouthPose.height * 0.26, -0.010);

      // Delicate floating sound/breath motes on powerful singing notes
      if (isSinging && sm.glottalEnergy > 0.28 && idle.sleepMix < 0.2) {
        const rate = (sm.glottalEnergy - 0.25) * (v.solo ? 14 : 7) + Math.max(0, relSemis) * 0.55;
        idle.moteAccum += dt * rate;
        while (idle.moteAccum >= 1) {
          idle.moteAccum -= 1;
          const moteY = FLOOR_Y + rig.profile.baseHeight * rig.spring.stretchY * 0.88;
          this.spawnMote(
            rig.baseArcPos.x + rig.spring.bendX * 0.65,
            moteY,
            rig.baseArcPos.z + 0.18,
            rig.voiceColor,
            1.0,
          );
        }
      } else {
        idle.moteAccum = 0;
      }

      // Dimming & elastic breathing floor glow pools
      const soloBoost = v.solo ? 1.45 : 1.0;
      rig.floorRingMesh.scale.setScalar((rig.profile.baseRadius / 0.48) * invRoot);
      rig.rimLight.intensity = (1.15 + sm.glottalEnergy * 1.4) * sm.audibleMix * soloBoost;
      rig.floorRingMat.opacity = clamp((0.32 + sm.glottalEnergy * 0.55) * sm.audibleMix * soloBoost, 0.08, 0.95);
      rig.floorPoolMat.opacity = clamp((0.18 + sm.glottalEnergy * 0.42) * sm.audibleMix * soloBoost, 0.04, 0.75);

      // Subtle color dimming when muted
      rig.bodyMat.color.set(rig.profile.colorHex).multiplyScalar(0.45 + 0.55 * sm.audibleMix);
      rig.browMat.color.set(rig.profile.colorHex).multiplyScalar(0.68 * (0.45 + 0.55 * sm.audibleMix));
      rig.lipMat.color.set(rig.profile.lipHex).multiplyScalar(0.45 + 0.55 * sm.audibleMix);

      // Project screen anchors for floating S/M buttons & HUD cards
      rig.rootGroup.updateMatrixWorld(true);
      const stretchedTop = rig.profile.baseHeight * rig.spring.stretchY;
      this.tmpTop
        .set(rig.spring.bendX, stretchedTop + 0.08, rig.spring.bendZ)
        .applyMatrix4(rig.rootGroup.matrixWorld)
        .project(this.camera);
      this.tmpBottom
        .set(0, -0.04, 0.25)
        .applyMatrix4(rig.rootGroup.matrixWorld)
        .project(this.camera);
      this.tmpCenter
        .set(rig.spring.bendX * 0.4, stretchedTop * 0.5, 0.1)
        .applyMatrix4(rig.rootGroup.matrixWorld)
        .project(this.camera);
      this.tmpLeft
        .set(-rig.profile.baseRadius * 1.15, stretchedTop * 0.45, 0)
        .applyMatrix4(rig.rootGroup.matrixWorld)
        .project(this.camera);
      this.tmpRight
        .set(rig.profile.baseRadius * 1.15, stretchedTop * 0.45, 0)
        .applyMatrix4(rig.rootGroup.matrixWorld)
        .project(this.camera);

      const toPxX = (nx: number) => (nx * 0.5 + 0.5) * width;
      const toPxY = (ny: number) => (-ny * 0.5 + 0.5) * stageH;

      const leftX = toPxX(this.tmpLeft.x);
      const rightX = toPxX(this.tmpRight.x);

      anchors.push({
        voiceIndex: i,
        topX: toPxX(this.tmpTop.x),
        topY: toPxY(this.tmpTop.y),
        bottomX: toPxX(this.tmpBottom.x),
        bottomY: toPxY(this.tmpBottom.y),
        centerX: toPxX(this.tmpCenter.x),
        centerY: toPxY(this.tmpCenter.y),
        width: Math.max(80, Math.abs(rightX - leftX)),
      });
    }

    // Dynamic spotlight target & shared floor harmony aura
    const spotTargetX =
      focusVoice >= 0 && this.rigs[focusVoice] && harmonyLevel < 0.75
        ? this.rigs[focusVoice].baseArcPos.x * (1 - harmonyLevel * 0.55)
        : 0;
    const spotAlpha = 1 - Math.exp(-5.0 * dt);
    this.focusSpotTarget.position.x += (spotTargetX - this.focusSpotTarget.position.x) * spotAlpha;
    this.focusSpot.angle = 0.34 + harmonyLevel * 0.24;
    this.focusSpot.intensity = 1.45 + (focusVoice >= 0 ? 0.85 : 0) + harmonyLevel * 0.55;

    const targetAuraOpacity = harmonyLevel > 0 ? clamp(harmonyLevel * 0.42, 0, 0.48) : 0;
    this.harmonyAuraMat.opacity += (targetAuraOpacity - this.harmonyAuraMat.opacity) * slowAlpha;
    this.harmonyAuraMat.color.lerp(this.tmpHarmonyColor, slowAlpha);

    // Smoothly blend stage atmosphere lighting & ambient motes to match the active song outfit theme
    const atmos = getThemeStageAtmosphere(resolvedTheme);
    this.tmpAtmosColor.setHex(atmos.hemiSky);
    this.hemiLight.color.lerp(this.tmpAtmosColor, slowAlpha);
    this.tmpAtmosColor.setHex(atmos.hemiGround);
    this.hemiLight.groundColor.lerp(this.tmpAtmosColor, slowAlpha);
    this.tmpAtmosColor.setHex(atmos.bounceColor);
    this.warmStageBounce.color.lerp(this.tmpAtmosColor, slowAlpha);
    this.tmpAtmosColor.setHex(atmos.haloColor);
    this.backHaloLight.color.lerp(this.tmpAtmosColor, slowAlpha);
    this.tmpAtmosColor.setHex(atmos.backdropColor);
    this.backdropMat.color.lerp(this.tmpAtmosColor, slowAlpha);
    this.tmpAtmosColor.setHex(atmos.moteTint);
    this.activeMoteTint.lerp(this.tmpAtmosColor, slowAlpha);

    this.updateMotes(dt, t);

    updateStageMetronome(this.metronomeRig, {
      visible: (state.metronomeMode ?? 'visual') !== 'off',
      isPlaying: state.isPlaying,
      samplePosition: state.samplePosition,
      sampleRate: state.sampleRate,
      bpm: state.bpm ?? 90,
      beatsPerMeasure: state.beatsPerMeasure ?? 4,
      dt,
    });

    this.renderer.render(this.scene, this.camera);
    this.lastAnchors = anchors;
    return anchors;
  }

  public hitTestBust(
    px: number,
    py: number,
    width: number,
    stageH: number,
    basePitchForVoice: (voiceIndex: number) => number,
    preferredVoiceIndex = -1,
  ): BustHitResult | null {
    if (this.rigs.length === 0 || width <= 0 || stageH <= 0) return null;

    let hitVoice = preferredVoiceIndex;
    if (hitVoice < 0) {
      this.pointerNdc.set((px / width) * 2 - 1, -(py / stageH) * 2 + 1);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const proxies = this.rigs.map((r) => r.hitProxyMesh);
      const intersects = this.raycaster.intersectObjects(proxies, false);
      if (intersects.length > 0) {
        const idx = intersects[0].object.userData.voiceIndex;
        if (typeof idx === 'number') {
          hitVoice = idx;
        }
      }
    }

    if (hitVoice < 0 && this.lastAnchors.length > 0 && py <= stageH) {
      let bestDist = Infinity;
      for (const a of this.lastAnchors) {
        const d = Math.abs(px - a.centerX);
        if (d < bestDist && d < a.width * 0.9) {
          bestDist = d;
          hitVoice = a.voiceIndex;
        }
      }
    }

    if (hitVoice < 0 || hitVoice >= this.rigs.length) return null;

    const anchor = this.lastAnchors.find((a) => a.voiceIndex === hitVoice);
    const colW = anchor ? anchor.width : Math.max(120, width / this.rigs.length);
    const colTop = anchor ? Math.min(anchor.topY, stageH * 0.16) : stageH * 0.14;
    const colBot = anchor ? Math.max(anchor.bottomY, stageH * 0.85) : stageH * 0.88;
    const centerX = anchor ? anchor.centerX : (hitVoice + 0.5) * (width / this.rigs.length);

    const nx = clamp((px - (centerX - colW * 0.7)) / Math.max(colW * 1.4, 1), 0, 1);
    const ny = clamp((py - colTop) / Math.max(colBot - colTop, 1), 0, 1);

    const tongueIndex = clamp(12.0 + nx * 26.0, 12.0, 38.0);
    const tongueDiameter = clamp(0.45 + Math.sin(nx * Math.PI) * 1.65 + ny * 0.45, 0.35, 2.5);
    const lipAperture = clamp(0.35 + (1 - Math.abs(ny - 0.5) * 1.2) * 1.35, 0.25, 1.9);

    const baseHz = basePitchForVoice(hitVoice);
    const semis = clamp((0.5 - ny) * 16.0, -8, 8);
    const pitchHz = clamp(baseHz * Math.pow(2, semis / 12), 65, 540);

    return {
      voiceIndex: hitVoice,
      tongueIndex,
      tongueDiameter,
      lipAperture,
      pitchHz,
    };
  }

  public dispose(): void {
    this.clearRigs();
    this.envRT.dispose();
    this.bumpMap.dispose();
    this.roughnessMap.dispose();
    this.blushMap.dispose();
    this.floorPoolMap.dispose();
    this.harmonyAuraMap.dispose();
    this.moteMap.dispose();
    this.floorGeo.dispose();
    this.floorMat.dispose();
    this.harmonyAuraGeo.dispose();
    this.harmonyAuraMat.dispose();
    this.backdropGeo.dispose();
    this.backdropMat.dispose();
    this.scleraGeo.dispose();
    this.irisGeo.dispose();
    this.pupilGeo.dispose();
    this.catchlightGeo.dispose();
    this.catchlightSmallGeo.dispose();
    this.upperLidGeo.dispose();
    this.lowerLidGeo.dispose();
    this.blushGeo.dispose();
    this.cavityGeo.dispose();
    this.tongueGeo.dispose();
    this.teethGeo.dispose();
    this.floorRingGeo.dispose();
    this.floorPoolGeo.dispose();
    this.moteGeo.dispose();
    this.moteMat.dispose();
    this.scleraMat.dispose();
    this.pupilMat.dispose();
    this.catchlightMat.dispose();
    this.tongueMat.dispose();
    this.teethMat.dispose();
    this.hitProxyMat.dispose();
    for (const item of this.metronomeRig.disposables) {
      item.dispose();
    }
    this.renderer.dispose();
  }
}
