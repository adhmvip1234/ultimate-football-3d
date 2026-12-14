// player.js — a real 3D footballer: head with a face, hair, shirt with a
// number, shorts, socks, boots, and a rig that can idle, jog and celebrate.
import * as THREE from 'three';
import { jerseyTexture, faceTexture } from './textures.js';
import { mergeGeos } from './stadium.js';

const GEO = {};
function capsule(r, len) {
  const k = `c${r}_${len}`;
  if (!GEO[k]) GEO[k] = new THREE.CapsuleGeometry(r, len, 4, 10);
  return GEO[k];
}
function cyl(rt, rb, h, seg = 12) {
  const k = `y${rt}_${rb}_${h}_${seg}`;
  if (!GEO[k]) GEO[k] = new THREE.CylinderGeometry(rt, rb, h, seg);
  return GEO[k];
}

// forearm + hand merged so one mesh does both
function forearmGeo() {
  if (!GEO.fore) {
    const a = new THREE.CapsuleGeometry(0.045, 0.20, 4, 10);
    const b = new THREE.SphereGeometry(0.05, 8, 6);
    b.translate(0, -0.135, 0);
    GEO.fore = mergeGeos([a, b]);
  }
  return GEO.fore;
}

const skinCache = new Map();
function skinMat(hex) {
  if (!skinCache.has(hex)) {
    skinCache.set(hex, new THREE.MeshStandardMaterial({
      color: hex, roughness: 0.62, metalness: 0.02
    }));
  }
  return skinCache.get(hex);
}
const faceCache = new Map();
function faceMat(hex) {
  if (!faceCache.has(hex)) {
    faceCache.set(hex, new THREE.MeshStandardMaterial({
      map: faceTexture(hex), roughness: 0.6, metalness: 0.02
    }));
  }
  return faceCache.get(hex);
}

export function createPlayer(cfg) {
  const {
    kit, number = 9, skin = 0xc98a5e, hair = 0x1a1310, height = 1.8,
    boot = 0x111318, name = ''
  } = cfg;
  const s = height / 1.8;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shirtMat = new THREE.MeshStandardMaterial({
    map: jerseyTexture(kit, number), roughness: 0.72, metalness: 0.02
  });
  const shortsMat = new THREE.MeshStandardMaterial({ color: kit.shorts, roughness: 0.75 });
  const sockMat = new THREE.MeshStandardMaterial({ color: kit.socks, roughness: 0.8 });
  const bootMat = new THREE.MeshStandardMaterial({ color: boot, roughness: 0.45, metalness: 0.1 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.85 });

  const add = (parent, geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // hips / shorts
  const hips = new THREE.Group();
  hips.position.y = 0.92 * s;
  body.add(hips);
  const shorts = add(hips, cyl(0.165 * s, 0.185 * s, 0.30 * s, 12), shortsMat);
  shorts.position.y = -0.03 * s;
  shorts.scale.z = 0.82;

  // torso
  const torso = new THREE.Group();
  torso.position.y = 0.10 * s;
  hips.add(torso);
  const chest = add(torso, cyl(0.195 * s, 0.155 * s, 0.46 * s, 14), shirtMat);
  chest.position.y = 0.23 * s;
  chest.scale.z = 0.76;

  // neck + head
  const headGrp = new THREE.Group();
  headGrp.position.y = 0.47 * s;
  torso.add(headGrp);
  const neck = add(headGrp, cyl(0.052 * s, 0.06 * s, 0.10 * s, 8), skinMat(skin));
  neck.position.y = 0.03 * s;
  const head = add(headGrp, new THREE.SphereGeometry(0.105 * s, 16, 12), faceMat(skin));
  head.position.y = 0.14 * s;
  head.scale.set(1, 1.12, 1.02);
  head.rotation.y = Math.PI / 2; // face texture sits at u=0.5 -> turn it forward
  const hairMesh = add(headGrp, new THREE.SphereGeometry(0.109 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairMesh.position.y = 0.148 * s;
  hairMesh.scale.set(1, 1.1, 1.04);
  if (hair === 0x000000 || cfg.bald) hairMesh.visible = false;

  // arms
  const arms = {};
  for (const side of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(side * 0.205 * s, 0.40 * s, 0);
    torso.add(sh);
    const upper = add(sh, capsule(0.052 * s, 0.20 * s), shirtMat);
    upper.position.y = -0.12 * s;
    const elbow = new THREE.Group();
    elbow.position.y = -0.24 * s;
    sh.add(elbow);
    const fore = add(elbow, forearmGeo(), skinMat(skin));
    fore.position.y = -0.11 * s;
    fore.scale.setScalar(s);
    arms[side < 0 ? 'L' : 'R'] = { sh, elbow };
  }

  // legs
  const legs = {};
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095 * s, -0.06 * s, 0);
    hips.add(hip);
    const thigh = add(hip, capsule(0.078 * s, 0.30 * s), skinMat(skin));
    thigh.position.y = -0.19 * s;
    const knee = new THREE.Group();
    knee.position.y = -0.40 * s;
    hip.add(knee);
    const shin = add(knee, capsule(0.058 * s, 0.26 * s), sockMat);
    shin.position.y = -0.17 * s;
    const ankle = new THREE.Group();
    ankle.position.y = -0.33 * s;
    knee.add(ankle);
    const foot = add(ankle, new THREE.BoxGeometry(0.10 * s, 0.075 * s, 0.25 * s), bootMat);
    foot.position.set(0, -0.035 * s, 0.055 * s);
    legs[side < 0 ? 'L' : 'R'] = { hip, knee, ankle };
  }

  // warm-up / idle animation state
  const rig = {
    root, body, hips, torso, headGrp, arms, legs,
    seed: Math.random() * 10,
    baseHipY: 0.92 * s,
    mode: 'idle',
    weight: 0
  };
  return rig;
}

// pose the rig for time t. mode idle | jog | celebrate | walk
export function posePlayer(rig, t, dt) {
  const { body, hips, torso, headGrp, arms, legs } = rig;
  const ph = t * 1.0 + rig.seed;
  const breathe = Math.sin(ph * 1.6) * 0.5 + 0.5;

  let legSwing = 0, kneeBend = 0.12, armSwing = 0, elbow = 0.18, lean = 0.02, bob = 0;
  let mode = rig.mode;

  if (mode === 'jog') {
    const f = t * 8.2 + rig.seed;
    legSwing = Math.sin(f) * 0.75;
    kneeBend = 0.25 + Math.max(0, Math.sin(f + 1.2)) * 0.9;
    armSwing = -Math.sin(f) * 0.85;
    elbow = 0.9;
    lean = 0.12;
    bob = Math.abs(Math.sin(f)) * 0.05;
  } else if (mode === 'celebrate') {
    const f = t * 6 + rig.seed;
    legSwing = Math.sin(f) * 0.25;
    kneeBend = 0.2;
    armSwing = 0;
    elbow = 0.25;
    lean = -0.06;
    bob = Math.abs(Math.sin(f)) * 0.06;
  } else {
    // idle: weight shift, small sway, arms hanging with a light bend
    legSwing = Math.sin(ph * 0.9) * 0.05;
    kneeBend = 0.1 + breathe * 0.05;
    armSwing = Math.sin(ph * 0.9 + 0.4) * 0.06;
    elbow = 0.22 + breathe * 0.05;
    lean = 0.02 + Math.sin(ph * 0.6) * 0.02;
    bob = Math.sin(ph * 1.6) * 0.008;
  }

  body.position.y = bob;
  hips.position.y = rig.baseHipY + bob;
  torso.rotation.x = lean;
  torso.rotation.z = Math.sin(ph * 0.7) * 0.02;
  headGrp.rotation.y = Math.sin(ph * 0.45) * 0.35;
  headGrp.rotation.x = Math.sin(ph * 0.8) * 0.06;

  legs.L.hip.rotation.x = legSwing;
  legs.R.hip.rotation.x = -legSwing;
  legs.L.knee.rotation.x = -kneeBend;
  legs.R.knee.rotation.x = -kneeBend * 0.85;
  legs.L.ankle.rotation.x = kneeBend * 0.35;
  legs.R.ankle.rotation.x = kneeBend * 0.3;

  if (mode === 'celebrate') {
    arms.L.sh.rotation.z = 2.5 + Math.sin(t * 8 + rig.seed) * 0.12;
    arms.R.sh.rotation.z = -2.5 - Math.sin(t * 8 + rig.seed) * 0.12;
    arms.L.sh.rotation.x = 0;
    arms.R.sh.rotation.x = 0;
    arms.L.elbow.rotation.x = -0.2;
    arms.R.elbow.rotation.x = -0.2;
  } else {
    arms.L.sh.rotation.x = armSwing;
    arms.R.sh.rotation.x = -armSwing;
    arms.L.sh.rotation.z = 0.14;
    arms.R.sh.rotation.z = -0.14;
    arms.L.elbow.rotation.x = -elbow;
    arms.R.elbow.rotation.x = -elbow;
  }
}
