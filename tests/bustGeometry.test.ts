import { describe, expect, it } from 'vitest';
import { NOSE_SEGMENTS, TRACT_SEGMENTS, VoiceTelemetry } from '../src/dsp/types';
import { computeSagittalGeometry } from '../src/visualizer/anatomyGeometry';
import {
  computeBlobMouthPose,
  computeBlobProfile,
  createBlobBodyData,
  createBlobBrowGeometry,
  createBlobLipData,
  createBlobSpringState,
  deformBlobBody,
  deformBlobLips,
  evaluateBlobSpineAnchor,
  evaluateBlobSurfaceAnchor,
  stepBlobSpring,
} from '../src/visualizer/blobGeometry';
import {
  DisposableAsset,
  OUTFIT_THEME_OPTIONS,
  ResolvedOutfitTheme,
  buildBlobOutfitMeshes,
  buildPersonalityFaceMeshes,
  getBlobPersonality,
  getThemeStageAtmosphere,
  resolveOutfitTheme,
} from '../src/visualizer/blobOutfits';
import {
  buildStageMetronomeRig,
  updateStageMetronome,
} from '../src/visualizer/metronomeMesh';

describe('3D Velvet Clay Choir Blobs & 2D Anatomical Geometry', () => {
  it('computes distinct Bass vs Lead pear proportions and velvet colors', () => {
    const bass = computeBlobProfile(1.18, 'BASS', 0, 4);
    const lead = computeBlobProfile(0.90, 'LEAD', 3, 4);

    expect(bass.baseRadius).toBeGreaterThan(lead.baseRadius);
    expect(bass.bellyFactor).toBeGreaterThan(lead.bellyFactor);
    expect(lead.baseHeight).toBeGreaterThan(bass.baseHeight);
    expect(bass.colorHex).not.toBe(lead.colorHex);
  });

  it('integrates damped squash-and-stretch spring smoothly toward targets', () => {
    const spring = createBlobSpringState();
    for (let i = 0; i < 90; i++) {
      stepBlobSpring(spring, 1.32, 0.14, 0.05, 125, 12.5, 1 / 60);
    }
    expect(spring.stretchY).toBeGreaterThan(1.24);
    expect(spring.stretchY).toBeLessThan(1.40);
    expect(spring.bendX).toBeGreaterThan(0.10);
    expect(Number.isFinite(spring.stretchVel)).toBe(true);
  });

  it('maps silent, bilabial, open vowel, and rounded vowel phonemes into distinct mouth poses', () => {
    const silent = computeBlobMouthPose({
      jawOpening: 0.05,
      lipAperture: 0.1,
      lipProtrusion: 0,
      tongueIndex: 22,
      tongueDiameter: 1.5,
      voicing: 0,
      glottalEnergy: 0,
      activePhoneme: 'SIL',
    });
    const bilabial = computeBlobMouthPose({
      jawOpening: 0.15,
      lipAperture: 0.05,
      lipProtrusion: 0,
      tongueIndex: 22,
      tongueDiameter: 1.5,
      voicing: 0.9,
      glottalEnergy: 0.6,
      activePhoneme: 'M',
    });
    const openAA = computeBlobMouthPose({
      jawOpening: 1.05,
      lipAperture: 1.2,
      lipProtrusion: 0.1,
      tongueIndex: 18,
      tongueDiameter: 2.2,
      voicing: 1.0,
      glottalEnergy: 0.8,
      activePhoneme: 'AA',
    });
    const roundedUW = computeBlobMouthPose({
      jawOpening: 0.4,
      lipAperture: 0.4,
      lipProtrusion: 0.9,
      tongueIndex: 15,
      tongueDiameter: 1.1,
      voicing: 1.0,
      glottalEnergy: 0.5,
      activePhoneme: 'UW',
    });

    expect(bilabial.closedRatio).toBe(1);
    expect(openAA.height).toBeGreaterThan(silent.height * 4);
    expect(openAA.teethReveal).toBeGreaterThan(0.3);
    expect(roundedUW.roundness).toBeGreaterThan(0.75);
    expect(roundedUW.protrusion).toBeGreaterThan(silent.protrusion);
  });

  it('deforms blob body with volume preservation, floor grounding, and aligned surface anchor', () => {
    const profile = computeBlobProfile(1.02, 'TENOR', 2, 4);
    const body = createBlobBodyData(profile);

    const bounds = () => {
      const arr = body.geometry.getAttribute('position').array as Float32Array;
      let maxY = -Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      for (let i = 0; i < arr.length; i += 3) {
        maxX = Math.max(maxX, Math.abs(arr[i]));
        minY = Math.min(minY, arr[i + 1]);
        maxY = Math.max(maxY, arr[i + 1]);
      }
      return { maxX, minY, maxY };
    };

    deformBlobBody(body, 1.0, 0, 0);
    const rest = bounds();

    deformBlobBody(body, 1.35, 0.12, 0.04);
    const stretched = bounds();

    expect(Math.abs(stretched.minY)).toBeLessThan(0.01);
    expect(stretched.maxY).toBeGreaterThan(rest.maxY * 1.30);
    expect(stretched.maxX).toBeLessThan(rest.maxX + 0.12);

    const anchor = evaluateBlobSurfaceAnchor(profile, profile.eyeYRatio, 1.35, 0.12, 0.04);
    expect(Number.isFinite(anchor.x)).toBe(true);
    expect(Number.isFinite(anchor.y)).toBe(true);
    expect(Number.isFinite(anchor.z)).toBe(true);
    expect(anchor.y).toBeGreaterThan(rest.maxY * 0.75);

    const pos = body.geometry.getAttribute('position').array as Float32Array;
    const norm = body.geometry.getAttribute('normal').array as Float32Array;
    for (let i = 0; i < pos.length; i++) {
      expect(Number.isFinite(pos[i])).toBe(true);
      expect(Number.isFinite(norm[i])).toBe(true);
    }
    body.geometry.dispose();
  });

  it('populates enriched 2D sagittal anatomy strata cleanly with finite coordinates', () => {
    const diameters = new Float32Array(TRACT_SEGMENTS).fill(1.6);
    const noseDiameters = new Float32Array(NOSE_SEGMENTS).fill(0.9);
    const pressures = new Float32Array(TRACT_SEGMENTS).fill(0.2);
    const nosePressures = new Float32Array(NOSE_SEGMENTS).fill(0.1);

    const telemetry: VoiceTelemetry = {
      voiceId: 'lead',
      name: 'Lead',
      role: 'LEAD',
      color: '#ff2e93',
      muted: false,
      solo: false,
      diameters,
      noseDiameters,
      pressures,
      nosePressures,
      velum: 0.25,
      jawOpening: 0.65,
      lipAperture: 0.8,
      lipProtrusion: 0.2,
      tongueIndex: 24,
      tongueDiameter: 1.4,
      constrictionIndex: 28,
      constrictionDiameter: 0.7,
      pitchHz: 220,
      voicing: 0.9,
      tenseness: 0.65,
      glottalEnergy: 0.03,
      turbulenceEnergy: 0.01,
      turbulenceIndex: 35,
      tractLengthScale: 1.02,
      midiNote: 57,
      activePhoneme: 'AA',
      activeSyllable: 'grace',
      activeWord: 'grace',
      instrument: 'vocal',
    };

    const geom = computeSagittalGeometry({ x: 0, y: 0, w: 420, h: 240 }, telemetry);
    expect(geom.cerebellumFolia.length).toBe(3);
    expect(geom.vertebraProcesses.length).toBe(6);
    expect(geom.intervertebralDiscs.length).toBe(5);
    expect(geom.waveguideRibs.length).toBeGreaterThan(20);
    expect(geom.oralStreamline.length).toBeGreaterThan(10);
    expect(geom.nasalStreamline.length).toBeGreaterThan(5);
    expect(geom.mandibleBone.length).toBeGreaterThan(6);
    expect(geom.hyoidBone.length).toBe(4);
    expect(geom.constrictionMarker.x).toBeDefined();
    expect(Number.isFinite(geom.constrictionMarker.x)).toBe(true);
    expect(Number.isFinite(geom.tonguePeakMarker.y)).toBe(true);
  });

  it('assigns role-specific eyebrow traits and iris colors in computeBlobProfile', () => {
    const bass = computeBlobProfile(1.18, 'BASS', 0, 4);
    const lead = computeBlobProfile(0.90, 'LEAD', 3, 4);

    expect(bass.browThickness).toBeGreaterThan(lead.browThickness);
    expect(lead.browArch).toBeGreaterThan(bass.browArch);
    expect(bass.temperament).toBe('stately');
    expect(lead.temperament).toBe('bright');
    expect(bass.irisHex).not.toBe(lead.irisHex);
  });

  it('integrates jiggle and torso Y-twist in stepBlobSpring with bounded finite values', () => {
    const spring = createBlobSpringState();
    spring.jiggleVel = 5.4;
    for (let i = 0; i < 60; i++) {
      stepBlobSpring(spring, 1.12, 0.08, 0.04, 165, 8.2, 1 / 60, 0.24);
    }
    expect(Number.isFinite(spring.jiggle)).toBe(true);
    expect(Number.isFinite(spring.twistY)).toBe(true);
    expect(Math.abs(spring.jiggle)).toBeLessThanOrEqual(0.35);
    expect(spring.twistY).toBeGreaterThan(0.16);
  });

  it('computes smile, sleep, yawn, surprise, and bilabial cheekPuff mouth poses', () => {
    const silent = computeBlobMouthPose({
      jawOpening: 0,
      lipAperture: 0.1,
      lipProtrusion: 0,
      tongueIndex: 22,
      tongueDiameter: 1.5,
      voicing: 0,
      glottalEnergy: 0,
      activePhoneme: 'SIL',
    });
    const sleep = computeBlobMouthPose({
      jawOpening: 0,
      lipAperture: 0.1,
      lipProtrusion: 0,
      tongueIndex: 22,
      tongueDiameter: 1.5,
      voicing: 0,
      glottalEnergy: 0,
      activePhoneme: 'SIL',
      mood: 'sleep',
    });
    const yawn = computeBlobMouthPose({
      jawOpening: 0,
      lipAperture: 0.1,
      lipProtrusion: 0,
      tongueIndex: 22,
      tongueDiameter: 1.5,
      voicing: 0,
      glottalEnergy: 0,
      activePhoneme: 'SIL',
      mood: 'yawn',
    });
    const surprise = computeBlobMouthPose({
      jawOpening: 0,
      lipAperture: 0.1,
      lipProtrusion: 0,
      tongueIndex: 22,
      tongueDiameter: 1.5,
      voicing: 0,
      glottalEnergy: 0,
      activePhoneme: 'SIL',
      mood: 'surprise',
    });
    const plosiveP = computeBlobMouthPose({
      jawOpening: 0.12,
      lipAperture: 0.05,
      lipProtrusion: 0,
      tongueIndex: 22,
      tongueDiameter: 1.5,
      voicing: 0.2,
      glottalEnergy: 0.2,
      activePhoneme: 'P',
    });

    expect(silent.smileCurve).toBeGreaterThan(0.25);
    expect(sleep.closedRatio).toBeGreaterThan(0.7);
    expect(yawn.height).toBeGreaterThan(0.2);
    expect(surprise.roundness).toBeGreaterThan(0.8);
    expect(plosiveP.cheekPuff).toBeGreaterThan(silent.cheekPuff);
  });

  it('deforms clay body with jiggle, twistY, cheekPuff, and jawBulge while keeping base grounded', () => {
    const profile = computeBlobProfile(1.04, 'BARI', 1, 4);
    const body = createBlobBodyData(profile);

    deformBlobBody(body, 1.18, 0.10, 0.05, 1.02, {
      jiggle: 0.22,
      jigglePhase: 1.3,
      twistY: 0.26,
      cheekPuff: 0.5,
      jawBulge: 0.65,
    });

    const pos = body.geometry.getAttribute('position').array as Float32Array;
    const norm = body.geometry.getAttribute('normal').array as Float32Array;
    let minY = Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      minY = Math.min(minY, pos[i + 1]);
      expect(Number.isFinite(pos[i])).toBe(true);
      expect(Number.isFinite(pos[i + 1])).toBe(true);
      expect(Number.isFinite(pos[i + 2])).toBe(true);
      expect(Number.isFinite(norm[i])).toBe(true);
    }
    expect(Math.abs(minY)).toBeLessThan(0.01);

    const anchor = evaluateBlobSurfaceAnchor(profile, profile.eyeYRatio, 1.18, 0.10, 0.05, 1.02, {
      jiggle: 0.22,
      jigglePhase: 1.3,
      twistY: 0.26,
    });
    expect(Number.isFinite(anchor.yawY)).toBe(true);
    expect(anchor.yawY).toBeGreaterThan(0.1);
    body.geometry.dispose();
  });

  it('builds and deforms curved 3D lips and sculpted brow geometry with finite coordinates', () => {
    const lipData = createBlobLipData();
    const smilePose = computeBlobMouthPose({
      jawOpening: 0,
      lipAperture: 0.1,
      lipProtrusion: 0,
      tongueIndex: 22,
      tongueDiameter: 1.5,
      voicing: 0,
      glottalEnergy: 0,
      activePhoneme: 'SIL',
      mood: 'happy',
    });
    const openPose = computeBlobMouthPose({
      jawOpening: 1.1,
      lipAperture: 1.2,
      lipProtrusion: 0.1,
      tongueIndex: 18,
      tongueDiameter: 2.1,
      voicing: 1.0,
      glottalEnergy: 0.8,
      activePhoneme: 'AA',
    });

    deformBlobLips(lipData, smilePose);
    const smileArr = new Float32Array(lipData.geometry.getAttribute('position').array as Float32Array);
    deformBlobLips(lipData, openPose);
    const openArr = lipData.geometry.getAttribute('position').array as Float32Array;

    let maxSmileY = -Infinity;
    let maxOpenY = -Infinity;
    for (let i = 0; i < openArr.length; i += 3) {
      expect(Number.isFinite(smileArr[i + 1])).toBe(true);
      expect(Number.isFinite(openArr[i + 1])).toBe(true);
      maxSmileY = Math.max(maxSmileY, smileArr[i + 1]);
      maxOpenY = Math.max(maxOpenY, openArr[i + 1]);
    }
    expect(maxOpenY).toBeGreaterThan(maxSmileY * 2.5);
    lipData.geometry.dispose();

    const browGeo = createBlobBrowGeometry(0.125, 0.03, 0.022);
    const browPos = browGeo.getAttribute('position').array as Float32Array;
    const browNorm = browGeo.getAttribute('normal').array as Float32Array;
    expect(browPos.length).toBeGreaterThan(100);
    for (let i = 0; i < browPos.length; i++) {
      expect(Number.isFinite(browPos[i])).toBe(true);
      expect(Number.isFinite(browNorm[i])).toBe(true);
    }
    browGeo.dispose();
  });

  it('tracks crown and chest spine anchors cleanly under stretch and bend', () => {
    const profile = computeBlobProfile(1.0, 'TENOR', 2, 4);
    const crownRest = evaluateBlobSpineAnchor(profile, 0.94, 1.0, 0, 0);
    const crownStretched = evaluateBlobSpineAnchor(profile, 0.94, 1.35, 0.16, 0.06);
    const chestStretched = evaluateBlobSpineAnchor(profile, 0.36, 1.35, 0.16, 0.06);

    expect(Number.isFinite(crownStretched.x)).toBe(true);
    expect(Number.isFinite(crownStretched.y)).toBe(true);
    expect(Number.isFinite(crownStretched.radialScale)).toBe(true);
    expect(crownStretched.y).toBeGreaterThan(crownRest.y * 1.30);
    expect(crownStretched.x).toBeGreaterThan(chestStretched.x);
    expect(crownStretched.radialScale).toBeLessThan(1.0);
  });

  it('resolves built-in and imported MIDI outfit themes, blob personalities, and builds clean 3D meshes', () => {
    // 100% English UI labels
    expect(OUTFIT_THEME_OPTIONS).toHaveLength(14);
    for (const opt of OUTFIT_THEME_OPTIONS) {
      expect(/[æøåÆØÅ]/.test(opt.label)).toBe(false);
    }

    // Built-in demo songs
    expect(resolveOutfitTheme('loch-lomond', 'Loch Lomond')).toBe('highland');
    expect(resolveOutfitTheme('auld-lang-syne', 'Auld Lang Syne')).toBe('highland');
    expect(resolveOutfitTheme('wild-rover', 'The Wild Rover')).toBe('tavern');
    expect(resolveOutfitTheme('parting-glass', 'The Parting Glass')).toBe('tavern');
    expect(resolveOutfitTheme('whiskey-in-the-jar', 'Whiskey in the Jar')).toBe('tavern');
    expect(resolveOutfitTheme('leave-her-johnny', 'Leave Her, Johnny')).toBe('shanty');
    expect(resolveOutfitTheme('shenandoah', 'Shenandoah')).toBe('western');
    expect(resolveOutfitTheme('amazing-grace', 'Amazing Grace')).toBe('sacred');
    expect(resolveOutfitTheme('deilig-er-jorden', 'Deilig er jorden')).toBe('sacred');
    expect(resolveOutfitTheme('mellom-bakkar-og-berg', 'Mellom bakkar og berg')).toBe('nordic');
    expect(resolveOutfitTheme('krakevisa', 'Kråkevisa')).toBe('nordic');
    expect(resolveOutfitTheme('per-spelmann', 'Per Spelmann')).toBe('nordic');
    expect(resolveOutfitTheme('vem-kan-segla', 'Hvem kan seile foruten vind')).toBe('nordic');
    expect(resolveOutfitTheme('bruremarsj-fra-lodingen', 'Bruremarsj fra Lødingen')).toBe('nordic');
    expect(resolveOutfitTheme('nearer-my-god-to-thee', 'Nearer, My God, to Thee')).toBe('sacred');
    expect(resolveOutfitTheme('alltid-freidig', 'Alltid freidig når du går')).toBe('sacred');
    expect(resolveOutfitTheme('greensleeves', 'Greensleeves')).toBe('tudor');
    expect(resolveOutfitTheme('daisy-bell', 'Daisy Bell')).toBe('retro');
    expect(resolveOutfitTheme('silent-night', 'Silent Night')).toBe('winter');
    expect(resolveOutfitTheme('o-come-all-ye-faithful', 'O Come, All Ye Faithful')).toBe('winter');
    expect(resolveOutfitTheme('deilig-er-den-himmel-bla', 'Deilig er den himmel blå')).toBe('winter');
    expect(resolveOutfitTheme('state-anthem-ussr', 'State Anthem of the USSR')).toBe('red-army');
    expect(resolveOutfitTheme('star-spangled-banner', 'The Star-Spangled Banner')).toBe('patriot');
    expect(resolveOutfitTheme('god-save-the-queen', 'God Save the Queen')).toBe('royal');

    // Imported MIDI smart keyword detection + manual override
    expect(resolveOutfitTheme('midi-custom-1', 'John Denver - Take Me Home Country Roads')).toBe('western');
    expect(resolveOutfitTheme('midi-custom-2', 'Wellerman Sea Shanty')).toBe('shanty');
    expect(resolveOutfitTheme('midi-custom-3', 'Ave Maria')).toBe('sacred');
    expect(resolveOutfitTheme('shenandoah', 'Shenandoah', 'retro')).toBe('retro');
    expect(resolveOutfitTheme('shenandoah', 'Shenandoah', 'none')).toBe('none');

    // Distinct role personalities
    const roles = ['SUB', 'BASS', 'BARI', 'TENOR', 'ALTO', 'LEAD'];
    const traits = roles.map((r, i) => getBlobPersonality(r, i).trait);
    expect(new Set(traits).size).toBe(6);

    // Headless 3D mesh builders across all 6 personalities and 9 resolved themes
    const disposables: DisposableAsset[] = [];
    const themes: ResolvedOutfitTheme[] = [
      'highland',
      'tavern',
      'shanty',
      'western',
      'sacred',
      'winter',
      'red-army',
      'patriot',
      'royal',
      'nordic',
      'tudor',
      'retro',
      'none',
    ];

    for (let i = 0; i < roles.length; i++) {
      const role = roles[i];
      const profile = computeBlobProfile(1.0, role, i, 6);
      const pers = getBlobPersonality(role, i);
      const faceBuilt = buildPersonalityFaceMeshes(pers, profile, undefined, undefined, disposables);
      expect(faceBuilt.eyeAnchorGroup.children.length + faceBuilt.mouthAnchorGroup.children.length).toBeGreaterThan(0);

      for (const theme of themes) {
        const built = buildBlobOutfitMeshes(theme, role, i, profile, undefined, undefined, disposables);
        const atmos = getThemeStageAtmosphere(theme);
        expect(atmos.hemiSky).toBeGreaterThan(0);
        if (theme === 'none') {
          expect(built.hatGroup.children).toHaveLength(0);
          expect(built.collarGroup.children).toHaveLength(0);
        } else {
          expect(built.hatGroup.children.length).toBeGreaterThan(0);
          expect(built.collarGroup.children.length).toBeGreaterThan(0);
        }
      }
    }

    for (const d of disposables) {
      d.dispose();
    }
  });

  it('builds and animates 3D stage metronome with BPM weight, swing pendulum, and 3/4 vs 4/4 downbeat lamp', () => {
    const rig = buildStageMetronomeRig();
    expect(rig.rootGroup.children.length).toBeGreaterThanOrEqual(4);

    // Weight slides higher at 60 BPM than at 160 BPM
    updateStageMetronome(rig, {
      visible: true,
      isPlaying: true,
      samplePosition: 0,
      sampleRate: 48000,
      bpm: 60,
      beatsPerMeasure: 4,
      dt: 1 / 60,
    });
    const weightY60 = rig.weightMesh.position.y;
    const angleBeat0 = rig.pendulumPivot.rotation.z;
    const downbeatEmissive = rig.lampMat.emissiveIntensity;

    // Beat 1 at 60 BPM (1 second = 48000 samples)
    updateStageMetronome(rig, {
      visible: true,
      isPlaying: true,
      samplePosition: 48000,
      sampleRate: 48000,
      bpm: 60,
      beatsPerMeasure: 4,
      dt: 1 / 60,
    });
    const angleBeat1 = rig.pendulumPivot.rotation.z;
    const offbeatEmissive = rig.lampMat.emissiveIntensity;

    // Beat 2 at 60 BPM (2 seconds = 96000 samples)
    updateStageMetronome(rig, {
      visible: true,
      isPlaying: true,
      samplePosition: 96000,
      sampleRate: 48000,
      bpm: 60,
      beatsPerMeasure: 4,
      dt: 1 / 60,
    });
    const angleBeat2 = rig.pendulumPivot.rotation.z;

    expect(angleBeat0).toBeCloseTo(0.46, 3);
    expect(angleBeat1).toBeCloseTo(-0.46, 3);
    expect(angleBeat2).toBeCloseTo(0.46, 3);
    expect(downbeatEmissive).toBeGreaterThan(offbeatEmissive);

    // 3/4 downbeat at beat 3 at 160 BPM (54000 samples = 3.0 beats)
    updateStageMetronome(rig, {
      visible: true,
      isPlaying: true,
      samplePosition: 54000,
      sampleRate: 48000,
      bpm: 160,
      beatsPerMeasure: 3,
      dt: 1 / 60,
    });
    const weightY160 = rig.weightMesh.position.y;
    expect(weightY60).toBeGreaterThan(weightY160);
    expect(rig.lampMat.emissiveIntensity).toBeCloseTo(downbeatEmissive, 2);

    // Visible false hides rootGroup cleanly
    updateStageMetronome(rig, {
      visible: false,
      isPlaying: false,
      samplePosition: 0,
      sampleRate: 48000,
      bpm: 90,
      beatsPerMeasure: 4,
      dt: 1 / 60,
    });
    expect(rig.rootGroup.visible).toBe(false);

    for (const d of rig.disposables) {
      d.dispose();
    }
  });
});
