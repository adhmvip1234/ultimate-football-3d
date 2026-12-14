// main.js — Ultimate Football 3D, stage 1: the stadium, the ball and the
// players. Built for a phone in landscape: touch UI, auto quality, no assets.
import * as THREE from 'three';
import { buildStadium, stadiumLights, PITCH } from './stadium.js';
import { createPlayer, posePlayer } from './player.js';
import { TEAMS, OFFICIALS } from './teams.js';
import { ballTexture } from './textures.js';

const params = new URLSearchParams(location.search);
const startCam = params.get('cam') || 'cine';
const forcedQ = params.get('q');

const app = {
  t: 0,
  mode: startCam,
  players: [],
  ball: null,
  ready: false
};

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: !matchMedia('(max-width: 520px)').matches, powerPreference: 'high-performance'
});
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

let quality = forcedQ || 'auto';
function applyQuality(q) {
  quality = q;
  const pr = window.devicePixelRatio || 1;
  if (q === 'low') {
    renderer.setPixelRatio(Math.min(pr, 1));
    renderer.shadowMap.enabled = false;
  } else if (q === 'medium') {
    renderer.setPixelRatio(Math.min(pr, 1.4));
    renderer.shadowMap.enabled = true;
  } else {
    renderer.setPixelRatio(Math.min(pr, 2));
    renderer.shadowMap.enabled = true;
  }
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
applyQuality(forcedQ || 'medium');

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc3d6e6, 420, 1500);

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 1400);

const lights = stadiumLights(scene);
const stadium = buildStadium(scene, { lowQuality: false });

// ---------------------------------------------------------------- ball
function makeBall() {
  const geo = new THREE.SphereGeometry(0.112, 28, 20);
  const mat = new THREE.MeshStandardMaterial({
    map: ballTexture(), roughness: 0.42, metalness: 0.03
  });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.position.set(0, 0.112, 0);
  scene.add(m);
  return m;
}
app.ball = makeBall();

// ---------------------------------------------------------------- squads
function spawnTeam(team) {
  const out = [];
  team.squad.forEach((p, i) => {
    const isGK = p.role === 'GK';
    const rig = createPlayer({
      kit: isGK ? { ...team.gk, stripes: false } : team.kit,
      number: p.n, skin: p.skin, hair: p.hair, height: p.h
    });
    const [x, z] = team.shape[i];
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = team.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    rig.team = team.id;
    rig.role = p.role;
    rig.name = p.name;
    rig.number = p.n;
    rig.home = new THREE.Vector3(x, 0, z);
    rig.phase = i * 0.7;
    scene.add(rig.root);
    out.push(rig);
  });
  return out;
}
TEAMS.forEach((t) => { app.players.push(...spawnTeam(t)); });

// a few substitutes warming up on the far touchline
function spawnWarmups() {
  const spots = [
    [-16, -PITCH.halfW - 5, 'falcons'], [-11, -PITCH.halfW - 5.5, 'falcons'],
    [16, -PITCH.halfW - 5, 'lions'], [21, -PITCH.halfW - 5.5, 'lions']
  ];
  spots.forEach(([x, z, id], i) => {
    const team = TEAMS.find((t) => t.id === id);
    const p = team.squad[(i + 6) % team.squad.length];
    const rig = createPlayer({
      kit: team.kit, number: p.n + 12, skin: p.skin, hair: p.hair, height: p.h
    });
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = i < 2 ? 0.4 : -0.4;
    rig.mode = 'jog';
    rig.seed = i * 2.3;
    scene.add(rig.root);
    app.players.push(rig);
  });
}
spawnWarmups();

// referee team
function spawnOfficials() {
  const ref = createPlayer({
    kit: OFFICIALS.referee.kit, number: 1, skin: 0xc98a5e, hair: 0x1a1310, height: 1.82
  });
  ref.root.position.set(-6, 0, 8);
  ref.root.rotation.y = Math.PI / 2;
  ref.mode = 'idle';
  scene.add(ref.root);
  app.players.push(ref);

  const a1 = createPlayer({ kit: OFFICIALS.assistants.kit, number: 2, skin: 0xa86b3f, hair: 0x120d09, height: 1.76 });
  a1.root.position.set(0, 0, PITCH.halfW + 2.2);
  a1.root.rotation.y = Math.PI;
  scene.add(a1.root);
  app.players.push(a1);

  const a2 = createPlayer({ kit: OFFICIALS.assistants.kit, number: 3, skin: 0xc98a5e, hair: 0x1a1310, height: 1.75 });
  a2.root.position.set(0, 0, -PITCH.halfW - 2.2);
  a2.root.rotation.y = 0;
  scene.add(a2.root);
  app.players.push(a2);
}
spawnOfficials();

// ---------------------------------------------------------------- cameras
const CINE = [
  { t: 0, pos: [0, 96, 122], look: [0, 2, 0], fov: 46 },
  { t: 4.5, pos: [74, 44, 76], look: [0, 5, 0], fov: 42 },
  { t: 9, pos: [-58, 3.4, 2], look: [0, 2.2, 0], fov: 40 },
  { t: 13.5, pos: [-24, 2.6, 33], look: [-2, 1.4, 4], fov: 38 },
  { t: 17.5, pos: [0, 19, 53], look: [0, 0.5, 0], fov: 32 }
];
const camTarget = { pos: new THREE.Vector3(0, 96, 122), look: new THREE.Vector3(0, 2, 0), fov: 46 };
const camNow = { pos: new THREE.Vector3(0, 96, 122), look: new THREE.Vector3(0, 2, 0), fov: 46 };
let camInit = false;

function lerpCine(t) {
  const seq = CINE;
  if (t <= seq[0].t) return seq[0];
  if (t >= seq[seq.length - 1].t) return seq[seq.length - 1];
  for (let i = 0; i < seq.length - 1; i++) {
    const a = seq[i], b = seq[i + 1];
    if (t >= a.t && t <= b.t) {
      const k = (t - a.t) / (b.t - a.t);
      const e = k * k * (3 - 2 * k);
      return {
        pos: [a.pos[0] + (b.pos[0] - a.pos[0]) * e, a.pos[1] + (b.pos[1] - a.pos[1]) * e, a.pos[2] + (b.pos[2] - a.pos[2]) * e],
        look: [a.look[0] + (b.look[0] - a.look[0]) * e, a.look[1] + (b.look[1] - a.look[1]) * e, a.look[2] + (b.look[2] - a.look[2]) * e],
        fov: a.fov + (b.fov - a.fov) * e
      };
    }
  }
  return seq[0];
}

function updateCamera(dt) {
  const t = app.t;
  const ball = app.ball.position;
  if (app.mode === 'cine') {
    if (t > CINE[CINE.length - 1].t + 1.5) app.mode = 'tv';
    const k = lerpCine(t);
    camTarget.pos.set(k.pos[0], k.pos[1], k.pos[2]);
    camTarget.look.set(k.look[0], k.look[1], k.look[2]);
    camTarget.fov = k.fov;
  } else if (app.mode === 'tv') {
    camTarget.pos.set(ball.x * 0.22 + Math.sin(t * 0.16) * 1.2, 20.5, 54);
    camTarget.look.set(ball.x * 0.34, 1.2, 0);
    camTarget.fov = 32;
  } else if (app.mode === 'wide') {
    camTarget.pos.set(Math.sin(t * 0.07) * 8, 60, 96);
    camTarget.look.set(0, 0, 0);
    camTarget.fov = 44;
  } else if (app.mode === 'close') {
    const target = app.players[9] || app.players[0];
    const p = target.root.position;
    const a = t * 0.28;
    camTarget.pos.set(p.x + Math.cos(a) * 5.2, 1.85, p.z + Math.sin(a) * 5.2);
    camTarget.look.set(p.x, 1.25, p.z);
    camTarget.fov = 36;
  } else if (app.mode === 'ball') {
    const a = t * 0.24;
    camTarget.pos.set(ball.x + Math.cos(a) * 7.5, 1.5, ball.z + Math.sin(a) * 7.5);
    camTarget.look.set(ball.x, 0.25, ball.z);
    camTarget.fov = 40;
  }

  if (!camInit) {
    camNow.pos.copy(camTarget.pos);
    camNow.look.copy(camTarget.look);
    camNow.fov = camTarget.fov;
    camInit = true;
  }
  const k = app.mode === 'cine' ? 1 : 1 - Math.pow(0.0015, dt);
  camNow.pos.lerp(camTarget.pos, k);
  camNow.look.lerp(camTarget.look, k);
  camNow.fov += (camTarget.fov - camNow.fov) * k;
  camera.position.copy(camNow.pos);
  camera.lookAt(camNow.look);
  if (Math.abs(camera.fov - camNow.fov) > 0.01) {
    camera.fov = camNow.fov;
    camera.updateProjectionMatrix();
  }
}

// ---------------------------------------------------------------- UI
function setMode(m) {
  app.mode = m;
  app.modeSince = app.t;
  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.classList.toggle('on', b.dataset.cam === m);
  });
}
document.querySelectorAll('[data-cam]').forEach((b) => {
  b.addEventListener('click', () => setMode(b.dataset.cam));
});
setMode(startCam);
window.__uf = {
  scene, camera, THREE, renderer,
  setCam: setMode,
  setTime: (v) => { app.t = v; },
  info: () => ({
    mode: app.mode,
    players: app.players.length,
    calls: renderer.info.render.calls,
    tris: renderer.info.render.triangles
  })
};

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let frames = 0, fpsAcc = 0, fps = 60, probed = false;
const fpsEl = document.getElementById('fps');

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  app.t += dt;

  for (const rig of app.players) posePlayer(rig, app.t + rig.phase * 0.15, dt);
  app.ball.rotation.y += dt * 0.7;
  app.ball.rotation.x += dt * 0.25;

  updateCamera(dt);
  renderer.render(scene, camera);

  frames++;
  fpsAcc += dt;
  if (fpsAcc > 0.5) {
    fps = frames / fpsAcc;
    frames = 0;
    fpsAcc = 0;
    if (fpsEl) fpsEl.textContent = Math.round(fps) + ' FPS';
    if (!probed && app.t > 3) {
      probed = true;
      if (fps < 34 && !forcedQ) applyQuality('low');
      else if (fps > 52 && !forcedQ) applyQuality('high');
    }
  }

  if (!app.ready && app.t > 0.2) {
    app.ready = true;
    document.getElementById('loading').classList.add('gone');
    window.__ready = true;
    window.__dbg = window.__uf.info();
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

// start
document.getElementById('homeName').textContent = TEAMS[0].nameAr;
document.getElementById('awayName').textContent = TEAMS[1].nameAr;
frame();
