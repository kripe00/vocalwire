import * as THREE from 'three';
import { clamp } from '../dsp/types';
import { DisposableAsset } from './blobOutfits';

export interface StageMetronomeRig {
  rootGroup: THREE.Group;
  pendulumPivot: THREE.Group;
  weightMesh: THREE.Mesh;
  lampMesh: THREE.Mesh;
  lampMat: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight;
  disposables: DisposableAsset[];
}

export interface StageMetronomeUpdateOptions {
  visible: boolean;
  isPlaying: boolean;
  samplePosition: number;
  sampleRate: number;
  bpm: number;
  beatsPerMeasure: number;
  dt: number;
}

/**
 * Builds a sculpted vintage mahogany & brass pyramid metronome standing centered
 * behind the choir arc, with a BPM-calibrated sliding weight, swinging pendulum,
 * and beat-synced crystal finial lamp. Zero per-frame allocations.
 */
export function buildStageMetronomeRig(
  bumpMap?: THREE.Texture,
  roughnessMap?: THREE.Texture,
): StageMetronomeRig {
  const disposables: DisposableAsset[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const rootGroup = new THREE.Group();
  rootGroup.position.set(0, -0.78, -1.68);

  const woodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x472518,
      roughness: 0.56,
      metalness: 0.04,
      sheen: 0.35,
      sheenColor: new THREE.Color(0x9a5f3b),
      ...(bumpMap ? { bumpMap, bumpScale: 0.002 } : {}),
      ...(roughnessMap ? { roughnessMap } : {}),
    }),
  );
  const darkWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26140e,
      roughness: 0.62,
      metalness: 0.05,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3b95c,
      roughness: 0.28,
      metalness: 0.80,
    }),
  );
  const facePlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeadfc6,
      roughness: 0.48,
      metalness: 0.12,
    }),
  );
  const lampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: 0xffd666,
      emissiveIntensity: 0.22,
      roughness: 0.22,
      metalness: 0.18,
    }),
  );

  // Dark espresso plinth grounded on stage floor
  const plinthGeo = trackGeo(new THREE.BoxGeometry(1.06, 0.14, 1.06));
  const plinthMesh = new THREE.Mesh(plinthGeo, darkWoodMat);
  plinthMesh.position.y = 0.07;
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  rootGroup.add(plinthMesh);

  // Mahogany pyramid body
  const bodyGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.56, 2.38, 4));
  bodyGeo.rotateY(Math.PI * 0.25);
  const bodyMesh = new THREE.Mesh(bodyGeo, woodMat);
  bodyMesh.position.y = 1.29;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  rootGroup.add(bodyMesh);

  // Front recessed ivory-brass tempo scale plate
  const plateGeo = trackGeo(new THREE.BoxGeometry(0.22, 1.56, 0.04));
  const plateMesh = new THREE.Mesh(plateGeo, facePlateMat);
  plateMesh.position.set(0, 1.32, 0.29);
  plateMesh.rotation.x = -0.095;
  rootGroup.add(plateMesh);

  // Subtle horizontal brass tempo tick bars on the scale plate
  const tickGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.016, 0.048));
  for (let k = 0; k < 7; k++) {
    const tick = new THREE.Mesh(tickGeo, brassMat);
    const ty = 0.72 + k * 0.195;
    tick.position.set(0, ty, 0.29 + (1.32 - ty) * 0.095);
    tick.rotation.x = -0.095;
    rootGroup.add(tick);
  }

  // Polished brass crown collar + top glowing beat-lamp finial
  const capGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.29, 0.08, 4));
  capGeo.rotateY(Math.PI * 0.25);
  const capMesh = new THREE.Mesh(capGeo, brassMat);
  capMesh.position.y = 2.46;
  rootGroup.add(capMesh);

  const lampGeo = trackGeo(new THREE.SphereGeometry(0.095, 16, 12));
  const lampMesh = new THREE.Mesh(lampGeo, lampMat);
  lampMesh.position.y = 2.58;
  rootGroup.add(lampMesh);

  const lampLight = new THREE.PointLight(0xffd666, 0.25, 3.8, 1.6);
  lampLight.position.set(0, 2.62, 0.35);
  rootGroup.add(lampLight);

  // Brass pendulum pivot with tall rod & BPM-sliding trapezoid weight
  const pendulumPivot = new THREE.Group();
  pendulumPivot.position.set(0, 0.44, 0.36);
  rootGroup.add(pendulumPivot);

  const pivotHubGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 14));
  pivotHubGeo.rotateX(Math.PI * 0.5);
  const pivotHub = new THREE.Mesh(pivotHubGeo, brassMat);
  pendulumPivot.add(pivotHub);

  const rodGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 1.92, 10));
  const rodMesh = new THREE.Mesh(rodGeo, brassMat);
  rodMesh.position.y = 0.96;
  rodMesh.castShadow = true;
  pendulumPivot.add(rodMesh);

  const tipGeo = trackGeo(new THREE.SphereGeometry(0.036, 10, 8));
  const tipMesh = new THREE.Mesh(tipGeo, brassMat);
  tipMesh.position.y = 1.93;
  pendulumPivot.add(tipMesh);

  const weightGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.105, 0.16, 4));
  weightGeo.rotateY(Math.PI * 0.25);
  const weightMesh = new THREE.Mesh(weightGeo, brassMat);
  weightMesh.position.y = 1.12;
  weightMesh.castShadow = true;
  pendulumPivot.add(weightMesh);

  return {
    rootGroup,
    pendulumPivot,
    weightMesh,
    lampMesh,
    lampMat,
    lampLight,
    disposables,
  };
}

/**
 * Updates the 3D metronome pendulum angle, BPM-calibrated weight position,
 * and 3/4 or 4/4 downbeat lamp pulse deterministically each frame.
 */
export function updateStageMetronome(
  rig: StageMetronomeRig,
  opts: StageMetronomeUpdateOptions,
): void {
  rig.rootGroup.visible = opts.visible;
  if (!opts.visible) return;

  const bpmNorm = clamp((200 - opts.bpm) / 150, 0, 1);
  rig.weightMesh.position.y = 0.62 + bpmNorm * 0.92;

  if (opts.isPlaying && opts.bpm > 0) {
    const beatFloat = (opts.samplePosition / Math.max(1, opts.sampleRate)) * (opts.bpm / 60);
    rig.pendulumPivot.rotation.z = Math.cos(beatFloat * Math.PI) * 0.46;

    const beatIdx = Math.floor(beatFloat);
    const beatFrac = beatFloat - beatIdx;
    const pulse = Math.exp(-beatFrac * 7.5);
    const safeBeats = Math.max(1, Math.round(opts.beatsPerMeasure));
    const isDownbeat = ((beatIdx % safeBeats) + safeBeats) % safeBeats === 0;

    if (isDownbeat) {
      rig.lampMat.emissive.setHex(0xffd666);
      rig.lampMat.emissiveIntensity = 0.25 + 1.85 * pulse;
      rig.lampLight.color.setHex(0xffd666);
      rig.lampLight.intensity = 0.3 + 2.2 * pulse;
      rig.lampMesh.scale.setScalar(1 + 0.18 * pulse);
    } else {
      rig.lampMat.emissive.setHex(0xffe5ad);
      rig.lampMat.emissiveIntensity = 0.20 + 0.85 * pulse;
      rig.lampLight.color.setHex(0xffe5ad);
      rig.lampLight.intensity = 0.2 + 0.9 * pulse;
      rig.lampMesh.scale.setScalar(1 + 0.08 * pulse);
    }
  } else {
    const dt = clamp(opts.dt, 0, 0.1);
    rig.pendulumPivot.rotation.z *= Math.exp(-6.5 * dt);
    rig.lampMat.emissive.setHex(0xffd666);
    rig.lampMat.emissiveIntensity = 0.22;
    rig.lampLight.color.setHex(0xffd666);
    rig.lampLight.intensity = 0.25;
    rig.lampMesh.scale.setScalar(1);
  }
}
