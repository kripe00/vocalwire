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
  evaluateBlobSurfaceAnchor,
  stepBlobSpring,
} from '../src/visualizer/blobGeometry';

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
});
