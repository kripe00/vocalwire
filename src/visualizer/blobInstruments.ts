import * as THREE from 'three';
import { InstrumentType, VoiceTelemetry, clamp } from '../dsp/types';
import { BlobProfile } from './blobGeometry';
import { DisposableAsset } from './blobOutfits';

export interface BlobInstrumentRig {
  instrument: InstrumentType;
  group: THREE.Group;
  assets: DisposableAsset[];
  bowPivot?: THREE.Object3D;
  bellowsGroup?: THREE.Object3D;
  bellowsLeft?: THREE.Object3D;
  bellowsRight?: THREE.Object3D;
  malletL?: THREE.Object3D;
  malletR?: THREE.Object3D;
  keysGroup?: THREE.Object3D;
  stringsGroup?: THREE.Object3D;
  hornGroup?: THREE.Object3D;
  fluteGroup?: THREE.Object3D;
  glowMat?: THREE.MeshStandardMaterial;
  pipeGlowMats?: THREE.MeshStandardMaterial[];
  baseY: number;
  baseZ: number;
  phaseOffset: number;
}

function trackGeo<T extends THREE.BufferGeometry>(assets: DisposableAsset[], geo: T): T {
  assets.push(geo);
  return geo;
}

function trackMat<T extends THREE.Material>(assets: DisposableAsset[], mat: T): T {
  assets.push(mat);
  return mat;
}

export function buildBlobInstrumentRig(
  instrument: InstrumentType,
  profile: BlobProfile,
  voiceColor: THREE.Color,
  tractLengthScale: number,
  voiceIndex: number,
): BlobInstrumentRig | null {
  if (instrument === 'vocal') return null;

  const assets: DisposableAsset[] = [];
  const group = new THREE.Group();
  const r = profile.baseRadius;
  const h = profile.baseHeight;
  const frontZ = r * 0.94 + 0.14;
  const chestY = h * 0.36;
  const mouthY = h * profile.mouthYRatio;

  const woodMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0x5c3622, roughness: 0.62, metalness: 0.08 }),
  );
  const darkWoodMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.72, metalness: 0.05 }),
  );
  const brassMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.24, metalness: 0.88 }),
  );
  const silverMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xd6dee8, roughness: 0.18, metalness: 0.92 }),
  );
  const ivoryMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.42, metalness: 0.02 }),
  );
  const ebonyMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.36, metalness: 0.15 }),
  );
  const accentMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({
      color: voiceColor.clone().multiplyScalar(0.85),
      emissive: voiceColor.clone(),
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.25,
    }),
  );

  const rig: BlobInstrumentRig = {
    instrument,
    group,
    assets,
    baseY: chestY,
    baseZ: frontZ,
    phaseOffset: voiceIndex * 1.37,
  };

  switch (instrument) {
    case 'piano': {
      const standW = r * 1.75;
      const bodyGeo = trackGeo(assets, new THREE.BoxGeometry(standW, 0.14, 0.34));
      const body = new THREE.Mesh(bodyGeo, darkWoodMat);
      body.position.set(0, chestY, frontZ + 0.10);
      group.add(body);

      const legsGeo = trackGeo(assets, new THREE.BoxGeometry(0.04, chestY, 0.04));
      const legL = new THREE.Mesh(legsGeo, darkWoodMat);
      legL.position.set(-standW * 0.42, chestY * 0.5, frontZ + 0.08);
      const legR = new THREE.Mesh(legsGeo, darkWoodMat);
      legR.position.set(standW * 0.42, chestY * 0.5, frontZ + 0.08);
      group.add(legL, legR);

      const keysGroup = new THREE.Group();
      keysGroup.position.set(0, chestY + 0.075, frontZ + 0.15);
      const keyW = (standW * 0.88) / 9;
      const whiteGeo = trackGeo(assets, new THREE.BoxGeometry(keyW * 0.88, 0.032, 0.18));
      const blackGeo = trackGeo(assets, new THREE.BoxGeometry(keyW * 0.54, 0.042, 0.11));
      for (let k = 0; k < 9; k++) {
        const kx = (k - 4) * keyW;
        const wk = new THREE.Mesh(whiteGeo, ivoryMat);
        wk.position.set(kx, 0, 0);
        keysGroup.add(wk);
        if (k !== 2 && k !== 6 && k < 8) {
          const bk = new THREE.Mesh(blackGeo, ebonyMat);
          bk.position.set(kx + keyW * 0.5, 0.022, -0.035);
          keysGroup.add(bk);
        }
      }
      group.add(keysGroup);
      rig.keysGroup = keysGroup;
      rig.glowMat = accentMat;

      const stripGeo = trackGeo(assets, new THREE.BoxGeometry(standW * 0.9, 0.018, 0.02));
      const strip = new THREE.Mesh(stripGeo, accentMat);
      strip.position.set(0, chestY + 0.055, frontZ + 0.27);
      group.add(strip);
      break;
    }

    case 'strings': {
      const sScale = clamp(tractLengthScale * 0.95, 0.85, 1.38);
      const strGroup = new THREE.Group();
      strGroup.position.set(-r * 0.12, chestY + 0.08, frontZ + 0.04);
      strGroup.rotation.set(0.18, 0.22, -0.58);
      strGroup.scale.setScalar(sScale);

      const lowerBout = new THREE.Mesh(
        trackGeo(assets, new THREE.CylinderGeometry(0.15, 0.15, 0.075, 18)),
        woodMat,
      );
      lowerBout.rotation.x = Math.PI * 0.5;
      lowerBout.position.y = -0.10;
      const upperBout = new THREE.Mesh(
        trackGeo(assets, new THREE.CylinderGeometry(0.115, 0.115, 0.075, 18)),
        woodMat,
      );
      upperBout.rotation.x = Math.PI * 0.5;
      upperBout.position.y = 0.08;
      const neck = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.036, 0.34, 0.032)),
        darkWoodMat,
      );
      neck.position.set(0, 0.30, 0.01);
      const scroll = new THREE.Mesh(
        trackGeo(assets, new THREE.SphereGeometry(0.032, 10, 10)),
        darkWoodMat,
      );
      scroll.position.set(0, 0.48, 0.01);
      const bridge = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.09, 0.015, 0.03)),
        ivoryMat,
      );
      bridge.position.set(0, -0.02, 0.045);

      strGroup.add(lowerBout, upperBout, neck, scroll, bridge);

      const bowPivot = new THREE.Group();
      bowPivot.position.set(0.02, 0.0, 0.07);
      const bowStick = new THREE.Mesh(
        trackGeo(assets, new THREE.CylinderGeometry(0.008, 0.008, 0.62, 6)),
        woodMat,
      );
      bowStick.rotation.z = Math.PI * 0.5;
      const bowHair = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.56, 0.006, 0.012)),
        ivoryMat,
      );
      bowHair.position.y = -0.014;
      bowPivot.add(bowStick, bowHair);
      strGroup.add(bowPivot);

      group.add(strGroup);
      rig.stringsGroup = strGroup;
      rig.bowPivot = bowPivot;
      break;
    }

    case 'organ': {
      // Majestic golden pipe rank behind the blob + compact console in front
      const pipeGroup = new THREE.Group();
      pipeGroup.position.set(0, 0, -r * 0.92 - 0.14);
      const pipeCount = 7;
      const pipeMats: THREE.MeshStandardMaterial[] = [];
      for (let p = 0; p < pipeCount; p++) {
        const norm = Math.abs((p - (pipeCount - 1) * 0.5) / ((pipeCount - 1) * 0.5));
        const pH = h * (1.28 - norm * 0.44);
        const pR = 0.052 - norm * 0.012;
        const pMat = trackMat(
          assets,
          new THREE.MeshStandardMaterial({
            color: 0xd9b36c,
            emissive: voiceColor.clone(),
            emissiveIntensity: 0.08,
            roughness: 0.22,
            metalness: 0.9,
          }),
        );
        pipeMats.push(pMat);
        const pipe = new THREE.Mesh(
          trackGeo(assets, new THREE.CylinderGeometry(pR, pR * 0.85, pH, 12)),
          pMat,
        );
        pipe.position.set((p - (pipeCount - 1) * 0.5) * 0.14, pH * 0.5 + 0.08, 0);
        pipeGroup.add(pipe);
      }
      const rackBar = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(1.06, 0.10, 0.12)),
        darkWoodMat,
      );
      rackBar.position.set(0, 0.20, 0);
      pipeGroup.add(rackBar);
      group.add(pipeGroup);

      // Small organ console manual in front
      const consoleW = r * 1.45;
      const manual = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(consoleW, 0.09, 0.22)),
        darkWoodMat,
      );
      manual.position.set(0, chestY, frontZ + 0.06);
      const keys = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(consoleW * 0.88, 0.03, 0.15)),
        ivoryMat,
      );
      keys.position.set(0, chestY + 0.05, frontZ + 0.09);
      group.add(manual, keys);
      rig.keysGroup = keys;
      rig.pipeGlowMats = pipeMats;
      break;
    }

    case 'plucked': {
      // Stylized acoustic guitar / mini lute angled across the chest
      const gGroup = new THREE.Group();
      gGroup.position.set(0.02, chestY + 0.04, frontZ + 0.04);
      gGroup.rotation.set(0.14, -0.1, -0.42);

      const bodyLow = new THREE.Mesh(
        trackGeo(assets, new THREE.CylinderGeometry(0.175, 0.175, 0.085, 20)),
        woodMat,
      );
      bodyLow.rotation.x = Math.PI * 0.5;
      bodyLow.position.y = -0.11;
      const bodyHigh = new THREE.Mesh(
        trackGeo(assets, new THREE.CylinderGeometry(0.128, 0.128, 0.085, 20)),
        woodMat,
      );
      bodyHigh.rotation.x = Math.PI * 0.5;
      bodyHigh.position.y = 0.08;
      const hole = new THREE.Mesh(
        trackGeo(assets, new THREE.CircleGeometry(0.062, 16)),
        ebonyMat,
      );
      hole.position.set(0, -0.02, 0.045);
      const neck = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.044, 0.42, 0.03)),
        darkWoodMat,
      );
      neck.position.set(0, 0.34, 0.015);
      const head = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.068, 0.10, 0.028)),
        darkWoodMat,
      );
      head.position.set(0, 0.58, 0.015);
      const strings = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.032, 0.56, 0.006)),
        silverMat,
      );
      strings.position.set(0, 0.20, 0.049);

      gGroup.add(bodyLow, bodyHigh, hole, neck, head, strings);
      group.add(gGroup);
      rig.stringsGroup = gGroup;
      break;
    }

    case 'flute': {
      const fGroup = new THREE.Group();
      fGroup.position.set(0.24, mouthY - 0.04, frontZ - 0.02);
      fGroup.rotation.set(0.08, -0.18, -0.12);

      const tube = new THREE.Mesh(
        trackGeo(assets, new THREE.CylinderGeometry(0.020, 0.018, 0.72, 12)),
        silverMat,
      );
      tube.rotation.z = Math.PI * 0.5;
      fGroup.add(tube);

      const keyGeo = trackGeo(assets, new THREE.CylinderGeometry(0.012, 0.012, 0.015, 8));
      for (let k = 0; k < 6; k++) {
        const key = new THREE.Mesh(keyGeo, brassMat);
        key.position.set(-0.14 + k * 0.07, 0.02, 0.008);
        fGroup.add(key);
      }
      group.add(fGroup);
      rig.fluteGroup = fGroup;
      break;
    }

    case 'brass': {
      const hGroup = new THREE.Group();
      hGroup.position.set(0, mouthY - 0.05, frontZ + 0.04);
      hGroup.rotation.set(-0.18, 0, 0);

      const leadPipe = new THREE.Mesh(
        trackGeo(assets, new THREE.CylinderGeometry(0.022, 0.028, 0.42, 12)),
        brassMat,
      );
      leadPipe.rotation.x = Math.PI * 0.5;
      leadPipe.position.z = 0.14;

      const bell = new THREE.Mesh(
        trackGeo(assets, new THREE.ConeGeometry(0.115, 0.22, 18, 1, true)),
        brassMat,
      );
      bell.rotation.x = -Math.PI * 0.5;
      bell.position.z = 0.42;

      const valveGeo = trackGeo(assets, new THREE.CylinderGeometry(0.018, 0.018, 0.08, 10));
      for (let v = 0; v < 3; v++) {
        const valve = new THREE.Mesh(valveGeo, silverMat);
        valve.position.set(0, 0.05, 0.14 + v * 0.055);
        hGroup.add(valve);
      }

      hGroup.add(leadPipe, bell);
      group.add(hGroup);
      rig.hornGroup = hGroup;
      break;
    }

    case 'accordion': {
      const accGroup = new THREE.Group();
      accGroup.position.set(0, chestY + 0.05, frontZ + 0.08);
      accGroup.rotation.set(0.10, 0, -0.05);

      const leftBox = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.14, 0.28, 0.18)),
        accentMat,
      );
      leftBox.position.x = -0.18;

      const rightBox = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.14, 0.28, 0.18)),
        accentMat,
      );
      rightBox.position.x = 0.18;

      const keyStrip = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.055, 0.24, 0.19)),
        ivoryMat,
      );
      keyStrip.position.set(0.16, 0, 0.02);

      const bellowsGroup = new THREE.Group();
      const pleatGeo = trackGeo(assets, new THREE.BoxGeometry(0.22, 0.25, 0.15));
      const pleatA = new THREE.Mesh(pleatGeo, ebonyMat);
      const pleatStripe = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(0.03, 0.255, 0.155)),
        ivoryMat,
      );
      const pleatStripeL = pleatStripe.clone();
      pleatStripeL.position.x = -0.06;
      const pleatStripeR = pleatStripe.clone();
      pleatStripeR.position.x = 0.06;
      bellowsGroup.add(pleatA, pleatStripe, pleatStripeL, pleatStripeR);

      accGroup.add(bellowsGroup, leftBox, rightBox, keyStrip);
      group.add(accGroup);
      rig.bellowsGroup = bellowsGroup;
      rig.bellowsLeft = leftBox;
      rig.bellowsRight = rightBox;
      rig.glowMat = accentMat;
      break;
    }

    case 'synth': {
      const sW = r * 1.65;
      const chassis = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(sW, 0.13, 0.30)),
        ebonyMat,
      );
      chassis.position.set(0, chestY, frontZ + 0.12);
      chassis.rotation.x = 0.24;
      group.add(chassis);

      const glowStrip = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(sW * 0.92, 0.022, 0.022)),
        accentMat,
      );
      glowStrip.position.set(0, chestY + 0.068, frontZ + 0.22);
      group.add(glowStrip);

      const knobGeo = trackGeo(assets, new THREE.CylinderGeometry(0.02, 0.022, 0.028, 10));
      for (let k = 0; k < 4; k++) {
        const knob = new THREE.Mesh(knobGeo, silverMat);
        knob.position.set(-sW * 0.30 + k * (sW * 0.20), chestY + 0.072, frontZ + 0.04);
        knob.rotation.x = 0.24;
        group.add(knob);
      }

      const keyBed = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(sW * 0.88, 0.028, 0.12)),
        ivoryMat,
      );
      keyBed.position.set(0, chestY + 0.046, frontZ + 0.16);
      keyBed.rotation.x = 0.24;
      group.add(keyBed);

      rig.keysGroup = keyBed;
      rig.glowMat = accentMat;
      break;
    }

    case 'bells': {
      const bW = r * 1.55;
      const frame = new THREE.Mesh(
        trackGeo(assets, new THREE.BoxGeometry(bW, 0.08, 0.28)),
        darkWoodMat,
      );
      frame.position.set(0, chestY, frontZ + 0.10);
      group.add(frame);

      const barCount = 6;
      const barSpan = (bW * 0.88) / barCount;
      for (let b = 0; b < barCount; b++) {
        const barLen = 0.24 - b * 0.02;
        const bar = new THREE.Mesh(
          trackGeo(assets, new THREE.BoxGeometry(barSpan * 0.78, 0.026, barLen)),
          b % 2 === 0 ? brassMat : accentMat,
        );
        bar.position.set((b - (barCount - 1) * 0.5) * barSpan, chestY + 0.056, frontZ + 0.10);
        group.add(bar);
      }

      const makeMallet = (side: number) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.22, chestY + 0.18, frontZ + 0.24);
        const stick = new THREE.Mesh(
          trackGeo(assets, new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6)),
          woodMat,
        );
        stick.rotation.x = Math.PI * 0.44;
        stick.position.set(0, -0.02, -0.10);
        const head = new THREE.Mesh(
          trackGeo(assets, new THREE.SphereGeometry(0.028, 10, 10)),
          ivoryMat,
        );
        head.position.set(0, -0.05, -0.22);
        pivot.add(stick, head);
        group.add(pivot);
        return pivot;
      };

      rig.malletL = makeMallet(-1);
      rig.malletR = makeMallet(1);
      rig.glowMat = accentMat;
      break;
    }
  }

  return rig;
}

export function updateBlobInstrumentRig(
  rig: BlobInstrumentRig | null,
  v: VoiceTelemetry,
  _dt: number,
  timeSeconds: number,
): void {
  if (!rig) return;
  const energy = clamp(v.glottalEnergy * 3.2, 0, 1);
  const playing = clamp(v.voicing, 0, 1);
  const ph = timeSeconds * 7.5 + rig.phaseOffset;

  if (rig.bowPivot) {
    rig.bowPivot.position.x = Math.sin(ph * 0.9) * (0.04 + playing * 0.14);
    rig.bowPivot.rotation.z = Math.sin(ph * 0.45) * 0.06 * playing;
  }

  if (rig.stringsGroup && rig.instrument === 'plucked') {
    rig.stringsGroup.rotation.z = -0.42 + Math.sin(ph * 1.4) * 0.04 * energy;
  }

  if (rig.bellowsGroup && rig.bellowsLeft && rig.bellowsRight) {
    const squeeze = 1.0 + Math.sin(timeSeconds * 3.2 + rig.phaseOffset) * (0.05 + playing * 0.24);
    rig.bellowsGroup.scale.x = squeeze;
    rig.bellowsLeft.position.x = -0.18 - (squeeze - 1.0) * 0.11;
    rig.bellowsRight.position.x = 0.18 + (squeeze - 1.0) * 0.11;
  }

  if (rig.malletL && rig.malletR) {
    const hitL = Math.max(0, Math.sin(ph * 1.6)) * (0.12 + energy * 0.45);
    const hitR = Math.max(0, Math.sin(ph * 1.6 + Math.PI)) * (0.12 + energy * 0.45);
    rig.malletL.rotation.x = hitL;
    rig.malletR.rotation.x = hitR;
  }

  if (rig.keysGroup) {
    rig.keysGroup.position.y =
      rig.instrument === 'organ'
        ? rig.baseY + 0.05 - Math.abs(Math.sin(ph)) * 0.01 * energy
        : rig.instrument === 'synth'
          ? rig.baseY + 0.046 - Math.abs(Math.sin(ph)) * 0.008 * energy
          : rig.baseY + 0.075 - Math.abs(Math.sin(ph)) * 0.012 * energy;
  }

  if (rig.hornGroup) {
    rig.hornGroup.rotation.x = -0.18 - energy * 0.12;
  }

  if (rig.fluteGroup) {
    rig.fluteGroup.rotation.z = -0.12 + Math.sin(ph * 0.65) * 0.05 * playing;
  }

  if (rig.glowMat) {
    rig.glowMat.emissiveIntensity = 0.2 + energy * 1.15;
  }

  if (rig.pipeGlowMats) {
    for (let i = 0; i < rig.pipeGlowMats.length; i++) {
      const wave = 0.5 + 0.5 * Math.sin(timeSeconds * 4.5 + i * 0.7 + rig.phaseOffset);
      rig.pipeGlowMats[i].emissiveIntensity = 0.05 + energy * (0.35 + 0.55 * wave);
    }
  }
}
