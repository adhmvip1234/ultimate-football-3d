// main.js — Ultimate Football 3D.
// Stage 1: stadium, ball, players. Stage 2: the PlayStation touch controls
// that actually drive a player and the ball.
import * as THREE from 'three';
import { buildStadium, stadiumLights, PITCH } from './stadium.js';
import { createPlayer, posePlayer } from './player.js';
import { TEAMS, OFFICIALS } from './teams.js';
import { ballTexture } from './textures.js';
import { START } from '../art/start.js';
import { MENU as MENU_ART } from '../art/menu.js';
import { ICON as ICON_ART } from '../art/icon.js';

const params = new URLSearchParams(location.search);
const startCam = params.get('cam') || 'cine';
const forcedQ = params.get('q');
const autoPlay = params.get('play') === '1';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- art (AI generated, embedded so nothing has to be downloaded)
try {
  const sp = document.querySelector('#splash .art');
  if (sp) sp.style.backgroundImage = `url(${START})`;
  const mb = document.querySelector('#start .sbg');
  if (mb) mb.style.backgroundImage = `url(${MENU_ART})`;
  const fl = document.querySelector('link[rel="icon"]');
  if (fl) fl.href = ICON_ART;
} catch (err) { /* art is decoration; the game runs without it */ }

const app = {
  t: 0,
  mode: 'menu',      // menu | tour | play
  players: [],
  ball: null,
  ballVel: new THREE.Vector3(),
  score: { h: 0, a: 0 },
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
  const mat = new THREE.MeshStandardMaterial({
    map: ballTexture(), roughness: 0.42, metalness: 0.03
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.112, 28, 20), mat);
  m.castShadow = true;
  m.position.set(0, 0.112, 0);
  scene.add(m);
  return m;
}
app.ball = makeBall();

// glowing ring that marks the player you are controlling
const ringMesh = new THREE.Mesh(
  new THREE.RingGeometry(0.55, 0.78, 32),
  new THREE.MeshBasicMaterial({ color: 0x66e0ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
);
ringMesh.rotation.x = -Math.PI / 2;
ringMesh.position.y = 0.03;
ringMesh.visible = false;
scene.add(ringMesh);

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
    rig.phase = i * 0.7;
    scene.add(rig.root);
    out.push(rig);
  });
  return out;
}
TEAMS.forEach((t) => { app.players.push(...spawnTeam(t)); });

function spawnWarmups() {
  const spots = [
    [-16, -PITCH.halfW - 5, 'falcons'], [-11, -PITCH.halfW - 5.5, 'falcons'],
    [16, -PITCH.halfW - 5, 'lions'], [21, -PITCH.halfW - 5.5, 'lions']
  ];
  spots.forEach(([x, z, id], i) => {
    const team = TEAMS.find((t) => t.id === id);
    const p = team.squad[(i + 6) % team.squad.length];
    const rig = createPlayer({ kit: team.kit, number: p.n + 12, skin: p.skin, hair: p.hair, height: p.h });
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = i < 2 ? 0.4 : -0.4;
    rig.mode = 'jog';
    rig.seed = i * 2.3;
    rig.team = id;
    rig.role = 'SUB';
    scene.add(rig.root);
    app.players.push(rig);
  });
}
spawnWarmups();

function spawnOfficials() {
  const ref = createPlayer({ kit: OFFICIALS.referee.kit, number: 1, skin: 0xc98a5e, hair: 0x1a1310, height: 1.82 });
  ref.root.position.set(-6, 0, 8);
  ref.root.rotation.y = Math.PI / 2;
  ref.team = 'ref'; ref.role = 'REF';
  scene.add(ref.root);
  app.players.push(ref);
  for (const [x, z, rot] of [[0, PITCH.halfW + 2.2, Math.PI], [0, -PITCH.halfW - 2.2, 0]]) {
    const a = createPlayer({ kit: OFFICIALS.assistants.kit, number: 2, skin: 0xa86b3f, hair: 0x120d09, height: 1.76 });
    a.root.position.set(x, 0, z);
    a.root.rotation.y = rot;
    a.team = 'ref'; a.role = 'AST';
    scene.add(a.root);
    app.players.push(a);
  }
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
  if (app.mode === 'play') {
    const p = play.rig.root.position;
    camTarget.pos.set(p.x * 0.72, 9.6, p.z * 0.62 + 21);
    camTarget.look.set(p.x * 0.82, 0.9, p.z * 0.72);
    camTarget.fov = 40;
  } else if (app.mode === 'cine' || app.mode === 'menu') {
    if (t > CINE[CINE.length - 1].t + 1.5 && app.mode === 'cine') app.mode = 'tv';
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
  const k = app.mode === 'play' ? 1 - Math.pow(0.0004, dt) : (app.mode === 'cine' ? 1 : 1 - Math.pow(0.0015, dt));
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

// ---------------------------------------------------------------- UI helpers
const toastEl = document.getElementById('toast');
let toastT = 0;
function toast(text, secs = 1.6) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  toastT = secs;
}
function updateScore() {
  document.getElementById('scoreTxt').textContent = app.score.h + ' - ' + app.score.a;
}

// ---------------------------------------------------------------- play state
const play = {
  active: false,
  rig: null,
  input: { x: 0, y: 0 },
  sprint: false,
  pressT: 0,
  dash: null,
  outT: 0
};
const keys = Object.create(null);

function startPlay() {
  app.mode = 'play';
  splashGone = true;
  splashEl.classList.add('hidden');
  document.getElementById('start').classList.add('hidden');
  document.getElementById('pad').classList.remove('hidden');
  document.getElementById('cams').classList.add('hidden');
  document.getElementById('card').classList.add('hidden');
  play.active = true;
  ringMesh.visible = true;
  const home = app.players.filter((p) => p.team === 'falcons' && p.role !== 'GK' && p.role !== 'SUB');
  play.rig = home.find((p) => p.role === 'ST') || home[0];
  play.rig.root.position.set(-2, 0, 0);
  play.rig.root.rotation.y = Math.PI / 2;
  resetBall(0.55, 0);
  app.score = { h: 0, a: 0 };
  updateScore();
  toast('يلا بينا!', 1.1);
}

function resetBall(x = 0, z = 0) {
  app.ball.position.set(x, 0.112, z);
  app.ballVel.set(0, 0, 0);
}

function teamOf(rig) { return rig.team; }

function actPass(lead) {
  const rig = play.rig;
  const fx = Math.sin(rig.root.rotation.y), fz = Math.cos(rig.root.rotation.y);
  let best = null, bestScore = 1e9;
  for (const p of app.players) {
    if (p === rig || p.team !== rig.team || p.role === 'GK' || p.role === 'SUB') continue;
    const dx = p.root.position.x - rig.root.position.x;
    const dz = p.root.position.z - rig.root.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 2 || d > 34) continue;
    const dot = (dx * fx + dz * fz) / (d || 1);
    if (dot < 0.1) continue;
    const sc = d - dot * 12;
    if (sc < bestScore) { bestScore = sc; best = p; }
  }
  if (best) {
    const tx = best.root.position.x + fx * (lead ? 7 : 0);
    const tz = best.root.position.z + fz * (lead ? 7 : 0);
    const dx = tx - app.ball.position.x, dz = tz - app.ball.position.z;
    const d = Math.hypot(dx, dz) || 1;
    const sp = lead ? 16 : 19;
    app.ballVel.set(dx / d * sp, lead ? 1.7 : 0.55, dz / d * sp);
    toast(lead ? 'بينية' : 'تمريرة', 0.6);
  } else {
    app.ballVel.set(fx * 15, 1.0, fz * 15);
  }
}

function actShoot() {
  const rig = play.rig;
  const fx = Math.sin(rig.root.rotation.y), fz = Math.cos(rig.root.rotation.y);
  app.ballVel.set(fx * 27, 3.4, fz * 27);
  toast('تسديدة!', 0.7);
}
function actCross() {
  const rig = play.rig;
  const fx = Math.sin(rig.root.rotation.y), fz = Math.cos(rig.root.rotation.y);
  app.ballVel.set(fx * 19, 6.2, fz * 19);
  toast('عرضية', 0.7);
}
function actSwitch() {
  let best = null, bestD = 1e9;
  for (const p of app.players) {
    if (p.team !== play.rig.team || p.role === 'GK' || p.role === 'SUB' || p === play.rig) continue;
    const d = Math.hypot(p.root.position.x - app.ball.position.x, p.root.position.z - app.ball.position.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) {
    play.rig.mode = 'idle';
    play.rig = best;
    play.rig.root.rotation.y = Math.PI / 2;
    toast('تبديل اللاعب', 0.6);
  }
}
function actSkill() {
  const r = play.rig.root.rotation.y;
  const fx = Math.sin(r), fz = Math.cos(r);
  play.dash = { t: 0.22, x: fz, z: -fx };
}
function actPress() { play.pressT = 0.85; }

function doAction(a) {
  if (!play.active) return;
  if (a === 'pass') actPass(false);
  else if (a === 'through') actPass(true);
  else if (a === 'shoot') actShoot();
  else if (a === 'cross') actCross();
  else if (a === 'switch') actSwitch();
  else if (a === 'skill') actSkill();
  else if (a === 'press') actPress();
}

// ---------------------------------------------------------------- ball + play update
function updateBall(dt) {
  const b = app.ball, v = app.ballVel;
  const r = 0.112;
  v.y -= 16 * dt;
  b.position.addScaledVector(v, dt);
  if (b.position.y < r) {
    b.position.y = r;
    if (v.y < -0.6) v.y = -v.y * 0.5;
    else v.y = 0;
    const f = Math.pow(0.06, dt);
    v.x *= f; v.z *= f;
  } else {
    v.x *= Math.pow(0.85, dt);
    v.z *= Math.pow(0.85, dt);
  }
  // rolling look
  b.rotation.x += v.z * dt * 1.6;
  b.rotation.z -= v.x * dt * 1.6;

  if (play.active && play.rig) {
    const p = play.rig.root.position;
    const dx = b.position.x - p.x, dz = b.position.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.35 && b.position.y < 0.9) {
      const rr = play.rig.root.rotation.y;
      const fx = Math.sin(rr), fz = Math.cos(rr);
      const moving = play.rig.mode === 'jog';
      const k = moving ? 16 : 7;
      v.x += (p.x + fx * 0.6 - b.position.x) * k * dt;
      v.z += (p.z + fz * 0.6 - b.position.z) * k * dt;
      const sp = Math.hypot(v.x, v.z);
      const cap = moving ? 9.5 : 4;
      if (sp > cap) { v.x *= cap / sp; v.z *= cap / sp; }
    }
  }

  // goal?
  const inGoalZ = Math.abs(b.position.z) < 3.6 && b.position.y < 2.4;
  if (Math.abs(b.position.x) > PITCH.halfL + 0.15 && inGoalZ) {
    if (b.position.x > 0) { app.score.h++; toast('هدف!', 2.0); }
    else { app.score.a++; toast('هدف عليك!', 2.0); }
    updateScore();
    resetBall(0, 0);
    if (play.active && play.rig) play.rig.root.position.set(-2, 0, 0);
    return;
  }
  // out of play
  if (Math.abs(b.position.x) > PITCH.halfL + 1.5 || Math.abs(b.position.z) > PITCH.halfW + 1.5) {
    play.outT += dt;
    if (play.outT > 1.2) { play.outT = 0; resetBall(0, 0); }
  } else play.outT = 0;
}

function updatePlay(dt) {
  if (!play.active) return;
  const rig = play.rig;
  let ix = play.input.x, iy = play.input.y;
  if (keys.ArrowLeft || keys.KeyA) ix -= 1;
  if (keys.ArrowRight || keys.KeyD) ix += 1;
  if (keys.ArrowUp || keys.KeyW) iy += 1;
  if (keys.ArrowDown || keys.KeyS) iy -= 1;
  let mag = Math.hypot(ix, iy);
  if (mag > 1) { ix /= mag; iy /= mag; mag = 1; }
  let dirX = ix, dirZ = -iy;
  let sprinting = play.sprint || !!keys.ShiftLeft || !!keys.ShiftRight;

  if (play.pressT > 0) {
    play.pressT -= dt;
    const b = app.ball.position;
    const dx = b.x - rig.root.position.x, dz = b.z - rig.root.position.z;
    const d = Math.hypot(dx, dz) || 1;
    dirX = dx / d; dirZ = dz / d;
    sprinting = true;
  }
  let speed = sprinting ? 8.4 : 5.4;
  if (play.dash) {
    play.dash.t -= dt;
    dirX = play.dash.x; dirZ = play.dash.z;
    speed = 10.5;
    if (play.dash.t <= 0) play.dash = null;
  }
  const moving = Math.hypot(dirX, dirZ) > 0.06;
  if (moving) {
    const L = Math.hypot(dirX, dirZ);
    const nx = dirX / L, nz = dirZ / L;
    rig.root.position.x = clamp(rig.root.position.x + nx * speed * dt, -PITCH.halfL + 1, PITCH.halfL - 1);
    rig.root.position.z = clamp(rig.root.position.z + nz * speed * dt, -PITCH.halfW + 1, PITCH.halfW - 1);
    rig.root.rotation.y = Math.atan2(nx, nz);
    rig.mode = 'jog';
  } else {
    rig.mode = 'idle';
  }
}

// ---------------------------------------------------------------- controls
const pad = document.getElementById('pad');
const stick = document.getElementById('stick');
const knob = document.getElementById('stickKnob');
let stickId = null;
const stickCenter = { x: 0, y: 0 };
let stickRadius = 60;

function stickStart(e) {
  const r = stick.getBoundingClientRect();
  stickCenter.x = r.left + r.width / 2;
  stickCenter.y = r.top + r.height / 2;
  stickRadius = r.width * 0.34;
  stickId = e.pointerId;
  stick.setPointerCapture(e.pointerId);
  stickMove(e);
}
function stickMove(e) {
  if (e.pointerId !== stickId) return;
  let dx = e.clientX - stickCenter.x;
  let dy = e.clientY - stickCenter.y;
  const len = Math.hypot(dx, dy);
  const max = stickRadius;
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  play.input.x = dx / max;
  play.input.y = -dy / max;
}
function stickEnd(e) {
  if (e.pointerId !== stickId) return;
  stickId = null;
  knob.style.transform = 'translate(0,0)';
  play.input.x = 0;
  play.input.y = 0;
}
stick.addEventListener('pointerdown', stickStart);
stick.addEventListener('pointermove', stickMove);
stick.addEventListener('pointerup', stickEnd);
stick.addEventListener('pointercancel', stickEnd);

document.querySelectorAll('[data-act]').forEach((btn) => {
  const act = btn.dataset.act;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.classList.add('down');
    if (act === 'sprint') play.sprint = true;
    else doAction(act);
  });
  const up = () => {
    btn.classList.remove('down');
    if (act === 'sprint') play.sprint = false;
  };
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
});

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!play.active) return;
  if (e.code === 'Space') { e.preventDefault(); actShoot(); }
  if (e.code === 'KeyX') actPass(false);
  if (e.code === 'KeyC') actCross();
  if (e.code === 'KeyV') actPass(true);
  if (e.code === 'Tab') { e.preventDefault(); actSwitch(); }
  if (e.code === 'KeyQ') actSkill();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// ---------------------------------------------------------------- screens
function showStart() {
  app.mode = 'menu';
  document.getElementById('start').classList.remove('hidden');
  document.getElementById('pad').classList.add('hidden');
  document.getElementById('cams').classList.add('hidden');
  document.getElementById('card').classList.remove('hidden');
  play.active = false;
  app.t = 0;
}
function showTour() {
  app.mode = 'cine';
  app.t = 0;
  document.getElementById('start').classList.add('hidden');
  document.getElementById('cams').classList.remove('hidden');
  document.getElementById('card').classList.remove('hidden');
  document.getElementById('pad').classList.add('hidden');
  play.active = false;
}
const splashEl = document.getElementById('splash');
let splashGone = false;
function enterMenu() {
  if (splashGone) return;
  splashGone = true;
  splashEl.style.opacity = '0';
  setTimeout(() => splashEl.classList.add('hidden'), 520);
  document.getElementById('start').classList.remove('hidden');
  document.getElementById('cams').classList.add('hidden');
  document.getElementById('card').classList.remove('hidden');
}
splashEl.addEventListener('pointerdown', enterMenu);
document.getElementById('splashTap').addEventListener('click', enterMenu);
document.getElementById('btnKickoff').addEventListener('click', startPlay);
document.getElementById('btnTour').addEventListener('click', showTour);

const settingsEl = document.getElementById('settings');
document.getElementById('btnSettings').addEventListener('click', () => settingsEl.classList.remove('hidden'));
document.getElementById('sClose').addEventListener('click', () => settingsEl.classList.add('hidden'));
const sSize = document.getElementById('sSize'), sAlpha = document.getElementById('sAlpha');
function applyPadSettings() {
  const sz = sSize.value, al = sAlpha.value;
  pad.style.setProperty('--bs', (11.6 * sz / 100).toFixed(2) + 'vmin');
  pad.style.setProperty('--alpha', (al / 100).toFixed(2));
  document.getElementById('vSize').textContent = sz + '%';
  document.getElementById('vAlpha').textContent = al + '%';
  try {
    localStorage.setItem('uf3d.pad', JSON.stringify({ size: sz, alpha: al }));
  } catch (err) {}
}
sSize.addEventListener('input', applyPadSettings);
sAlpha.addEventListener('input', applyPadSettings);
try {
  const saved = JSON.parse(localStorage.getItem('uf3d.pad') || 'null');
  if (saved) { sSize.value = saved.size; sAlpha.value = saved.alpha; }
} catch (err) {}
applyPadSettings();

document.querySelectorAll('[data-cam]').forEach((b) => {
  b.addEventListener('click', () => {
    app.mode = b.dataset.cam;
    document.querySelectorAll('[data-cam]').forEach((x) => x.classList.toggle('on', x === b));
  });
});
document.querySelector('[data-cam="cine"]').classList.add('on');

// ---------------------------------------------------------------- debug hooks
window.__uf = {
  scene, camera, THREE, renderer,
  startPlay, showStart, showTour,
  setCam: (m) => { app.mode = m; },
  setTime: (v) => { app.t = v; },
  input: (x, y) => { play.input.x = x; play.input.y = y; },
  act: (a) => doAction(a),
  info: () => ({
    mode: app.mode,
    players: app.players.length,
    calls: renderer.info.render.calls,
    tris: renderer.info.render.triangles,
    ball: [+app.ball.position.x.toFixed(2), +app.ball.position.y.toFixed(2), +app.ball.position.z.toFixed(2)],
    player: play.rig ? [+play.rig.root.position.x.toFixed(2), +play.rig.root.position.z.toFixed(2)] : null,
    score: app.score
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
  updatePlay(dt);
  updateBall(dt);
  if (toastT > 0) {
    toastT -= dt;
    if (toastT <= 0) toastEl.classList.remove('show');
  }

  if (play.active && play.rig) {
    const p = play.rig.root.position;
    ringMesh.position.set(p.x, 0.03, p.z);
    ringMesh.rotation.z += dt * 0.8;
    ringMesh.material.opacity = 0.6 + Math.sin(app.t * 3) * 0.2;
  }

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

document.getElementById('homeName').textContent = TEAMS[0].nameAr;
document.getElementById('awayName').textContent = TEAMS[1].nameAr;
if (autoPlay) { splashGone = true; splashEl.classList.add('hidden'); startPlay(); }
frame();
