// ai.js — the match engine.
// Stage 3: passing and shooting with real power and direction.
// Stage 4: both teams actually play (support runs, pressing, marking) and a
// keeper that dives and saves.
// Stage 5: the match itself — clock, halves, kickoffs, throw-ins, corners,
// goal kicks, celebrations and a result screen.
import * as THREE from 'three';
import { PITCH } from './stadium.js';
import { FORMATIONS } from './modes.js';
import { sfx } from './sound.js';

const HL = PITCH.halfL, HW = PITCH.halfW, GOAL_HW = 3.66;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const len2 = (x, z) => Math.hypot(x, z);
const other = (t) => (t === 'falcons' ? 'lions' : 'falcons');
const dirOf = (t) => (t === 'falcons' ? 1 : -1);       // +1 attacks +x
const goalXOf = (t) => dirOf(t) * HL;                   // the goal they attack
const ownXOf = (t) => -dirOf(t) * HL;

export function createMatch(ctx) {
  const { app, play, keys, toast, updateScore } = ctx;
  const halfLen = 150; // seconds per half

  const M = {
    on: false, phase: 'idle', clock: 0, half: 1, pauseT: 0,
    carrier: null, lastTouch: null, kickoffTeam: 'falcons',
    restart: null, autoCd: 0, tackleCd: 0, noPick: null, t: 0, lastMove: -9, onEnd: null, onContinue: null,
    shotCd: { falcons: 0, lions: 0 },
    userTeam: 'falcons', halfLen, stats: { shots: 0, saves: 0, passes: 0 },
    mode: 'quick', training: false
  };

  const field = [];                       // the 22 players, no subs or officials
  const byTeam = { falcons: [], lions: [] };
  const gk = { falcons: null, lions: null };
  let referee = null;

  // ---------------------------------------------------------------- setup
  function init() {
    for (const rig of app.players) {
      if (rig.role === 'REF') { referee = rig; continue; }
      if (rig.role === 'AST' || rig.role === 'SUB') continue;
      if (!rig.home) rig.home = { x: rig.root.position.x, z: rig.root.position.z };
      rig.cool = 0; rig.vx = 0; rig.vz = 0; rig.dive = null; rig.saveT = 0;
      field.push(rig);
      if (byTeam[rig.team]) byTeam[rig.team].push(rig);
      if (rig.role === 'GK') gk[rig.team] = rig;
    }
    buildHud();
  }

  // ---------------------------------------------------------------- hud
  let clockEl = null, fullEl = null;
  function buildHud() {
    const mid = document.getElementById('scoreTxt');
    // the score reads home - away even in a right-to-left page
    if (mid) mid.style.direction = 'ltr';
    if (!mid || document.getElementById('clock')) { clockEl = document.getElementById('clock'); return; }
    clockEl = document.createElement('div');
    clockEl.id = 'clock';
    clockEl.textContent = '00:00';
    clockEl.style.cssText = 'direction:ltr;font-size:11px;font-weight:800;color:#9fd2ff;letter-spacing:.06em;margin-top:1px;text-align:center';
    mid.parentNode.appendChild(clockEl);
  }
  function hud() {
    if (!clockEl) return;
    if (M.training) { clockEl.textContent = 'تدريب'; return; }
    const total = M.half === 1 ? M.clock : M.halfLen + M.clock;
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(Math.floor(total % 60)).padStart(2, '0');
    clockEl.textContent = mm + ':' + ss;
  }
  function showFull() {
    if (fullEl) fullEl.remove();
    fullEl = document.createElement('div');
    fullEl.id = 'fulltime';
    fullEl.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(6,12,22,.86);backdrop-filter:blur(6px);direction:rtl';
    const h = app.score.h, a = app.score.a;
    const line = h > a ? 'فوز صقور الفيوم' : h < a ? 'فوز أسود الوادي' : 'تعادل';
    fullEl.innerHTML = `<div style="font-size:12px;letter-spacing:.22em;color:#8ea4bf">نهاية المباراة</div>
      <div style="direction:ltr;font-size:44px;font-weight:900;color:#fff">${h} - ${a}</div>
      <div style="font-size:15px;font-weight:800;color:#9fd2ff">${line}</div>`;
    const b = document.createElement('button');
    b.textContent = M.onContinue ? 'متابعة' : 'مباراة جديدة';
    b.style.cssText = 'margin-top:8px;font-family:inherit;font-weight:800;font-size:14px;padding:12px 26px;border-radius:12px;border:1px solid #6ea0ff;background:linear-gradient(180deg,#2f8bff,#1b46b0);color:#fff';
    b.addEventListener('click', () => {
      fullEl.remove();
      fullEl = null;
      if (M.onContinue) M.onContinue();
      else start();
    });
    fullEl.appendChild(b);
    document.body.appendChild(fullEl);
    if (M.onEnd) {
      try { M.onEnd({ h, a, userTeam: M.userTeam, mode: M.mode }); } catch (err) {}
    }
  }

  // ---------------------------------------------------------------- helpers
  function nearestOpponent(rig, maxD) {
    let best = null, bd = maxD || 1e9;
    for (const o of field) {
      if (o.team === rig.team) continue;
      const d = len2(o.root.position.x - rig.root.position.x, o.root.position.z - rig.root.position.z);
      if (d < bd) { bd = d; best = o; }
    }
    return best ? { rig: best, d: bd } : null;
  }
  function nearestTo(team, x, z) {
    let best = null, bd = 1e9;
    for (const r of byTeam[team]) {
      const d = len2(r.root.position.x - x, r.root.position.z - z);
      if (d < bd) { bd = d; best = r; }
    }
    return best;
  }
  function ballPos() { return app.ball.position; }

  function moveTo(rig, tx, tz, speed, dt) {
    const p = rig.root.position;
    const dx = tx - p.x, dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.28) {
      rig.mode = 'idle';
      rig.vx *= 0.6; rig.vz *= 0.6;
      rig.speedNow = 0;
      return;
    }
    const sp = Math.min(speed, d * 4.2);
    const nx = dx / d, nz = dz / d;
    p.x = clamp(p.x + nx * sp * dt, -HL + 1.2, HL - 1.2);
    p.z = clamp(p.z + nz * sp * dt, -HW + 1.2, HW - 1.2);
    rig.vx = nx * sp; rig.vz = nz * sp;
    rig.speedNow = sp;
    const want = Math.atan2(nx, nz);
    let diff = want - rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.root.rotation.y += diff * Math.min(1, dt * 12);
    rig.mode = sp > 1.4 ? 'jog' : 'idle';
  }

  function face(rig, x, z, dt) {
    const p = rig.root.position;
    const want = Math.atan2(x - p.x, z - p.z);
    let diff = want - rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.root.rotation.y += diff * Math.min(1, dt * 10);
  }

  // ---------------------------------------------------------------- the ball
  function kick(rig, tx, tz, speed, lift) {
    const b = ballPos();
    const dx = tx - b.x, dz = tz - b.z;
    const d = Math.hypot(dx, dz) || 1;
    app.ballVel.set(dx / d * speed, lift || 0, dz / d * speed);
    M.carrier = null;
    M.lastTouch = rig;
    M.noPick = { rig, t: 0.32 };
    sfx.kick(Math.min(1, speed / 26));
    if (rig) face(rig, tx, tz, 0.4);
  }

  function passOptions(rig) {
    const out = [];
    const b = ballPos();
    const gx = goalXOf(rig.team);
    for (const t of byTeam[rig.team]) {
      if (t === rig || t.role === 'GK') continue;
      const d = len2(t.root.position.x - b.x, t.root.position.z - b.z);
      if (d < 4 || d > 36) continue;
      const opp = nearestOpponent(t, 6);
      const space = opp ? Math.min(1, opp.d / 5) : 1;
      const progress = (t.root.position.x - b.x) * dirOf(rig.team);
      const goalSide = Math.abs(t.root.position.x - gx);
      out.push({ rig: t, d, score: progress * 1.7 + space * 10 - d * 0.2 - goalSide * 0.15 });
    }
    out.sort((a, b2) => b2.score - a.score);
    return out;
  }

  function doPass(rig, lead) {
    const opts = passOptions(rig);
    if (!opts.length) { kick(rig, ballPos().x + dirOf(rig.team) * 12, ballPos().z, 14, 0.6); return; }
    const o = opts[0].rig;
    const d = opts[0].d;
    const sp = clamp(d * 1.05 + 6, 10, 24);
    kick(rig, o.root.position.x + (lead ? dirOf(rig.team) * 6 : 0), o.root.position.z, sp, lead ? 2.2 : 0.5);
    if (rig === play.rig) toast(lead ? 'بينية' : 'تمريرة', 0.6);
    M.stats.passes++;
  }

  function doShoot(rig) {
    if (M.shotCd[rig.team] > 0) return;
    M.shotCd[rig.team] = 1.6;
    const gx = goalXOf(rig.team);
    const b = ballPos();
    const d = Math.hypot(gx - b.x, b.z);
    // the further out, the looser the shot: close range hits the target,
    // a 30 metre effort can fly wide
    const spread = 1.7 + d * 0.22;
    const aimZ = (Math.random() - 0.5) * 2 * spread * (0.6 + Math.random() * 0.8);
    const sp = clamp(31 - d * 0.2, 20, 31);
    kick(rig, gx, aimZ, sp, clamp(0.9 + d * 0.04, 0.9, 2.4));
    if (rig === play.rig) toast('تسديدة!', 0.7);
    M.stats.shots++;
  }

  function doCross(rig) {
    const gx = goalXOf(rig.team);
    const b = ballPos();
    kick(rig, gx, (Math.random() - 0.5) * 6, 18, 6.4);
    if (rig === play.rig) toast('عرضية', 0.7);
  }

  // ---------------------------------------------------------------- ai brains
  function carrierBrain(rig, dt) {
    const p = rig.root.position;
    const gx = goalXOf(rig.team);
    const dGoal = Math.hypot(gx - p.x, p.z);
    const press = nearestOpponent(rig, 9);
    rig.cool = (rig.cool || 0) - dt;

    // the keeper clears it
    if (rig.role === 'GK') {
      if (rig.cool <= 0) {
        const opts = passOptions(rig);
        const t = opts.length ? opts[0].rig : null;
        if (t) kick(rig, t.root.position.x, t.root.position.z, 26, 5.5);
        else kick(rig, p.x + dirOf(rig.team) * 30, (Math.random() - 0.5) * 20, 26, 6);
        rig.cool = 1.4;
      }
      return;
    }
    // shoot when in range
    if (dGoal < 26 && Math.abs(p.z) < 22 && rig.cool <= 0 && (!press || press.d > 1.05 || dGoal < 16)) {
      doShoot(rig); rig.cool = 1.1; return;
    }
    // pass when really closed down
    if (press && press.d < 1.25 && rig.cool <= 0) {
      const opts = passOptions(rig);
      if (opts.length) { doPass(rig, opts[0].score > 6 && Math.random() < 0.4); rig.cool = 0.85; return; }
    }
    // now and then, a longer ball to a better placed teammate
    if (rig.cool <= 0 && Math.random() < 0.12 * dt) {
      const opts = passOptions(rig);
      if (opts.length && opts[0].score > 1) { doPass(rig, Math.random() < 0.35); rig.cool = 1.2; return; }
    }
    // otherwise carry it at goal, steering around the man in front
    const drift = Math.sin(app.t * 0.7 + rig.seed) * 2.4;
    let tz = clamp(p.z * 0.72 + drift, -11, 11);
    if (press && press.d < 3.4) {
      const away = p.z - press.rig.root.position.z;
      tz = clamp(p.z + (away >= 0 ? 3.4 : -3.4), -HW + 4, HW - 4);
    }
    moveTo(rig, gx - dirOf(rig.team) * 2.5, tz, 8.3, dt);
  }

  function aiOutfield(rig, dt) {
    const p = rig.root.position;
    const b = ballPos();
    const team = rig.team;
    const opp = other(team);
    const ownerTeam = M.carrier ? M.carrier.team : null;
    const chaser = nearestTo(team, b.x, b.z);
    rig.cool = (rig.cool || 0) - dt;

    if (M.carrier === rig) { carrierBrain(rig, dt); return; }

    // the ball is loose or the other team has it: defend
    if (ownerTeam !== team) {
      if (rig === chaser && len2(b.x - p.x, b.z - p.z) < 32) {
        // close the ball down, aiming slightly ahead of it
        const px = b.x + app.ballVel.x * 0.18, pz = b.z + app.ballVel.z * 0.18;
        moveTo(rig, px, pz, 6.9, dt);
        return;
      }
      // mark the nearest opponent inside our half, else hold shape and slide
      const midX = (rig.home.x + b.x) * 0.5;
      const midZ = (rig.home.z + b.z) * 0.5;
      const mark = nearestOpponent(rig, 9);
      if (mark && (mark.rig.root.position.x - ownXOf(team)) * -dirOf(team) < 26) {
        moveTo(rig, (mark.rig.root.position.x + midX) * 0.5, (mark.rig.root.position.z + midZ) * 0.5, 6.2, dt);
      } else {
        moveTo(rig, clamp(rig.home.x * 0.62 + b.x * 0.3, -HL + 3, HL - 3), clamp(rig.home.z * 0.7 + b.z * 0.3, -HW + 3, HW - 3), 5.4, dt);
      }
      return;
    }

    // we have the ball: make the pitch big, run in behind, offer an option
    const push = rig.role === 'ST' ? 26 : rig.role === 'CB' ? -4
      : rig.role === 'RB' || rig.role === 'LB' ? 6
      : rig.role === 'RW' || rig.role === 'LW' ? 16 : 9;
    const lane = rig.role === 'RW' || rig.role === 'LB' ? 1 : rig.role === 'LW' || rig.role === 'RB' ? -1 : 0;
    let tx = rig.home.x + dirOf(team) * push;
    let tz = rig.home.z + lane * 2;
    if (rig === chaser) { // support the ball
      tx = b.x + dirOf(team) * 8;
      tz = b.z + (rig.home.z > 0 ? 6 : -6);
    }
    moveTo(rig, clamp(tx, -HL + 3, HL - 3), clamp(tz, -HW + 3, HW - 3), 6.4, dt);
  }

  function stepKeeper(rig, dt) {
    const p = rig.root.position;
    const b = ballPos();
    const team = rig.team;
    const own = ownXOf(team);
    const inward = dirOf(team);

    // a dive in progress
    if (rig.dive) {
      rig.dive.t += dt;
      const k = clamp(rig.dive.t / rig.dive.dur, 0, 1);
      p.z += (rig.dive.tz - p.z) * Math.min(1, dt * 9);
      p.x += (rig.dive.tx - p.x) * Math.min(1, dt * 6);
      rig.root.position.y = Math.sin(k * Math.PI) * 0.62;
      rig.body.rotation.z = rig.dive.dir * Math.sin(k * Math.PI * 0.9) * 1.25;
      rig.arms.L.sh.rotation.z = 1.9;
      rig.arms.R.sh.rotation.z = -1.9;
      rig.arms.L.sh.rotation.x = -0.5;
      rig.arms.R.sh.rotation.x = -0.5;
      rig.mode = 'idle';
      // a hand to the ball
      const bb = ballPos(), v = app.ballVel;
      if (Math.hypot(bb.x - p.x, bb.z - p.z) < 2.6 && Math.hypot(v.x, v.z) > 5) {
        v.x = -v.x * 0.4;
        v.z = v.z * 0.4 + (Math.random() - 0.5) * 7;
        v.y = 2.4;
        M.stats.saves++;
        M.lastTouch = rig;
        M.noPick = { rig, t: 0.5 };
        toast('تصدي!', 0.9);
      }
      if (k >= 1) {
        rig.dive = null;
        rig.root.position.y = 0;
        rig.body.rotation.z = 0;
      }
      return;
    }

    // the ball is coming at our goal fast: predict and dive
    const toward = (b.x - own) * inward;              // >0 when the ball is in front of the goal
    const speedX = app.ballVel.x * inward;            // >0 when travelling at our goal
    if (!M.carrier && toward > 0 && toward < 15 && speedX > 5) {
      const tHit = Math.max(0.05, toward / Math.max(speedX, 0.1));
      const predZ = b.z + app.ballVel.z * tHit;
      if (Math.abs(predZ) < GOAL_HW + 3.2) {
        const reach = Math.abs(predZ - p.z);
        rig.dive = {
          t: 0, dur: clamp(0.35 + reach * 0.12, 0.4, 0.75), dir: predZ > p.z ? 1 : -1,
          tz: clamp(predZ, -GOAL_HW - 1.2, GOAL_HW + 1.2), tx: own + inward * 1.1
        };
        return;
      }
    }

    // normal keeping: hold the line, follow the ball, come out for loose balls
    const theirs = M.carrier && M.carrier.team !== team;
    const inBox = (b.x - own) * inward > 0 && (b.x - own) * inward < 16 && Math.abs(b.z) < 20;
    let tx = own + inward * 1.1;
    let tz = clamp(b.z * (Math.abs(b.x) > HL * 0.45 ? 0.8 : 0.6), -GOAL_HW + 0.3, GOAL_HW - 0.3);
    // come off the line only for a loose ball or a man running through, never
    // so far that he cannot get back for the shot
    if (inBox && Math.abs(b.z) < 12 && (!M.carrier || theirs)) {
      tx = own + inward * (theirs ? 2.0 : 3.4);
      tz = clamp(b.z * 0.85, -8, 8);
    }
    moveTo(rig, tx, tz, inBox ? 7.2 : 5.6, dt);
    face(rig, b.x, b.z, dt);
  }

  // ---------------------------------------------------------------- the user
  function userInput(dt) {
    const rig = play.rig;
    if (!rig) return;
    const p = rig.root.position;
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
      const b = ballPos();
      const dx = b.x - p.x, dz = b.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      dirX = dx / d; dirZ = dz / d;
      sprinting = true;
    }
    let speed = sprinting ? 8.4 : 5.6;
    if (play.dash) {
      play.dash.t -= dt;
      dirX = play.dash.x; dirZ = play.dash.z;
      speed = 10.6;
      if (play.dash.t <= 0) play.dash = null;
    }
    const moving = Math.hypot(dirX, dirZ) > 0.06;
    if (moving) M.lastMove = M.t;
    if (moving) {
      const L = Math.hypot(dirX, dirZ);
      const nx = dirX / L, nz = dirZ / L;
      p.x = clamp(p.x + nx * speed * dt, -HL + 1.2, HL - 1.2);
      p.z = clamp(p.z + nz * speed * dt, -HW + 1.2, HW - 1.2);
      rig.root.rotation.y = Math.atan2(nx, nz);
      rig.mode = 'jog';
      rig.vx = nx * speed; rig.vz = nz * speed; rig.speedNow = speed;
    } else {
      rig.mode = 'idle';
      rig.vx *= 0.5; rig.vz *= 0.5; rig.speedNow = 0;
    }
  }

  function pickUserRig() {
    const b = ballPos();
    let best = null, bd = 1e9;
    for (const r of byTeam[M.userTeam]) {
      if (r.role === 'GK') continue;
      const d = len2(r.root.position.x - b.x, r.root.position.z - b.z);
      if (d < bd) { bd = d; best = r; }
    }
    if (best) setUserRig(best);
  }
  function setUserRig(rig) {
    if (play.rig && play.rig !== rig) play.rig.mode = 'idle';
    play.rig = rig;
    if (ctx.ringMesh) ctx.ringMesh.visible = true;
  }

  function action(a) {
    if (!M.on) return;
    const rig = play.rig;
    if (!rig) return;
    const b = ballPos();
    const near = len2(b.x - rig.root.position.x, b.z - rig.root.position.z) < 2.3;
    const has = M.carrier === rig || near;
    if (a === 'switch') {
      const cand = byTeam[M.userTeam].filter((r) => r !== rig && r.role !== 'GK');
      cand.sort((x, y) => len2(x.root.position.x - b.x, x.root.position.z - b.z) - len2(y.root.position.x - b.x, y.root.position.z - b.z));
      if (cand[0]) { setUserRig(cand[0]); toast('تبديل اللاعب', 0.5); }
      return;
    }
    if (a === 'press') { play.pressT = 0.9; return; }
    if (a === 'skill') { const r = rig.root.rotation.y; play.dash = { t: 0.22, x: Math.cos(r), z: -Math.sin(r) }; return; }
    if (!has) return;
    if (M.carrier !== rig) M.carrier = rig;
    if (a === 'pass') doPass(rig, false);
    else if (a === 'through') doPass(rig, true);
    else if (a === 'shoot') doShoot(rig);
    else if (a === 'cross') doCross(rig);
  }

  // ---------------------------------------------------------------- ball step
  function stepBall(dt) {
    const b = app.ball, v = app.ballVel;
    const r = 0.112;

    if (M.noPick) { M.noPick.t -= dt; if (M.noPick.t <= 0) M.noPick = null; }

    if (M.carrier) {
      const c = M.carrier;
      const fx = Math.sin(c.root.rotation.y), fz = Math.cos(c.root.rotation.y);
      const ahead = 0.4 + Math.min(0.45, (c.speedNow || 0) * 0.05);
      const tx = c.root.position.x + fx * ahead;
      const tz = c.root.position.z + fz * ahead;
      const k = 1 - Math.pow(0.00002, dt);
      b.position.x += (tx - b.position.x) * k;
      b.position.z += (tz - b.position.z) * k;
      b.position.y = r;
      v.set(c.vx || 0, 0, c.vz || 0);
      b.rotation.x += (c.vz || 0) * dt * 1.4;
      b.rotation.z -= (c.vx || 0) * dt * 1.4;
    } else {
      v.y -= 16 * dt;
      b.position.addScaledVector(v, dt);
      if (b.position.y < r) {
        b.position.y = r;
        if (v.y < -0.6) v.y = -v.y * 0.52; else v.y = 0;
        const f = Math.pow(0.62, dt);
        v.x *= f; v.z *= f;
      } else {
        v.x *= Math.pow(0.9, dt);
        v.z *= Math.pow(0.9, dt);
      }
      b.rotation.x += v.z * dt * 1.5;
      b.rotation.z -= v.x * dt * 1.5;

      // who gets it
      if (b.position.y < 1.35) {
        let best = null, bd = 1.25;
        for (const rig of field) {
          if (M.noPick && M.noPick.rig === rig) continue;
          const d = len2(rig.root.position.x - b.position.x, rig.root.position.z - b.position.z);
          if (d < bd) { bd = d; best = rig; }
        }
        if (best) {
          const spd = Math.hypot(v.x, v.z);
          if (best.role === 'GK' && spd > 13) {
            // a keeper gathers a fast ball only if it is close to him
            if (bd < 1.45) { M.carrier = best; M.lastTouch = best; M.stats.saves++; toast('تصدي!', 0.7); }
          } else {
            M.carrier = best;
            M.lastTouch = best;
            best.cool = Math.max(best.cool || 0, 0.55);
            if (best.role === 'GK' && spd > 8) { M.stats.saves++; toast('تصدي!', 0.7); }
          }
        }
      }
    }

    // tackles
    if (M.carrier && M.carrier.role !== 'GK') {
      M.tackleCd -= dt;
      if (M.tackleCd <= 0) {
        const opp = nearestOpponent(M.carrier, 0.7);
        if (opp && Math.random() < 1.0 * dt) {
          const won = opp.rig;
          M.carrier = won;
          M.lastTouch = won;
          won.cool = 0.4;
          M.tackleCd = 0.5;
          if (won === play.rig) toast('استحوذت على الكرة', 0.6);
        }
      }
    }

    // goals
    const inMouth = Math.abs(b.position.z) < GOAL_HW && b.position.y < 2.44;
    // the keeper's body is in the way of anything within reach of him
    if (Math.abs(b.position.x) > HL - 0.5 && inMouth && !M.carrier) {
      const defTeam = b.position.x > 0 ? 'lions' : 'falcons';
      const kp = gk[defTeam];
      if (kp && Math.abs(kp.root.position.z - b.position.z) < 1.35
          && Math.abs(kp.root.position.x - b.position.x) < 4.6) {
        if (Math.abs(kp.root.position.z - b.position.z) < 0.85) {
          // right at him: he gathers it and holds on
          M.carrier = kp;
          M.lastTouch = kp;
          kp.cool = 0.6;
          v.set(0, 0, 0);
          M.stats.saves++;
          toast('تصدي!', 0.9);
          return;
        }
        v.x = -Math.abs(v.x) * 0.45 * (b.position.x > 0 ? 1 : -1);
        v.z = (Math.random() - 0.5) * 9;
        v.y = 2.6;
        M.stats.saves++;
        M.lastTouch = kp;
        M.noPick = { rig: kp, t: 0.45 };
        toast('تصدي!', 0.9);
        b.position.x = (b.position.x > 0 ? 1 : -1) * (HL - 4.5);
        return;
      }
    }
    if (Math.abs(b.position.x) > HL + 0.1 && inMouth) {
      const homeGoal = b.position.x > 0;   // falcons attack +x, so a ball in +x is a falcons goal
      if (homeGoal) app.score.h++; else app.score.a++;
      updateScore();
      const scorer = M.lastTouch && M.lastTouch.team === (homeGoal ? 'falcons' : 'lions') ? M.lastTouch : null;
      celebrate(scorer, homeGoal ? 'falcons' : 'lions');
      return;
    }

    // out of play
    if (Math.abs(b.position.z) > HW + 0.2) {
      const team = M.lastTouch ? other(M.lastTouch.team) : 'lions';
      setRestart('throw', clamp(b.position.x, -HL + 2, HL - 2), b.position.z > 0 ? HW - 0.4 : -HW + 0.4, team);
      return;
    }
    if (Math.abs(b.position.x) > HL + 0.2) {
      const side = b.position.x > 0 ? 1 : -1;
      const defender = side > 0 ? 'lions' : 'falcons';     // the team defending that goal line
      const attacker = other(defender);
      const last = M.lastTouch ? M.lastTouch.team : defender;
      if (last === defender) {
        setRestart('corner', side * (HL - 0.6), b.position.z > 0 ? HW - 0.6 : -HW + 0.6, attacker);
      } else {
        setRestart('gk', side * (HL - 5.5), 0, defender);
      }
      return;
    }
  }

  // ---------------------------------------------------------------- phases
  function setRestart(kind, x, z, team) {
    M.phase = 'restart';
    M.pauseT = 1.0;
    M.restart = { kind, x, z, team };
    M.carrier = null;
    app.ballVel.set(0, 0, 0);
    app.ball.position.set(x, 0.112, z);
    toast(kind === 'throw' ? 'رمية تماس' : kind === 'corner' ? 'ضربة ركنية' : 'ضربة مرمى', 0.9);
  }

  function celebrate(scorer, team) {
    M.phase = 'goal';
    M.pauseT = 2.6;
    M.carrier = null;
    app.ballVel.set(0, 0, 0);
    sfx.goal();
    toast(team === M.userTeam ? 'هدف!' : 'هدف عليك!', 2.2);
    for (const r of byTeam[team]) {
      r.mode = 'celebrate';
      r.celebrateT = 2.6;
    }
    if (scorer) { scorer.mode = 'celebrate'; scorer.celebrateT = 2.6; }
  }

  function endHalf() {
    if (M.half === 1) {
      M.phase = 'half';
      M.pauseT = 2.5;
      sfx.whistle();
      toast('نهاية الشوط الأول', 2.0);
    } else {
      M.phase = 'full';
      sfx.whistle();
      M.carrier = null;
      app.ballVel.set(0, 0, 0);
      showFull();
    }
  }

  function placeForKickoff() {
    for (const rig of field) {
      rig.root.position.set(rig.home.x, 0, rig.home.z);
      rig.root.rotation.y = dirOf(rig.team) > 0 ? Math.PI / 2 : -Math.PI / 2;
      rig.mode = 'idle';
      rig.vx = 0; rig.vz = 0; rig.speedNow = 0;
      rig.cool = 0; rig.dive = null; rig.celebrateT = 0;
      rig.body.rotation.z = 0;
      rig.root.position.y = 0;
    }
    const k = M.kickoffTeam;
    const st = byTeam[k].find((r) => r.role === 'ST') || byTeam[k][9];
    if (st) st.root.position.set(-dirOf(k) * 0.9, 0, 0.8);
    // the team not kicking off must stay out of the circle
    for (const r of byTeam[other(k)]) {
      if (Math.abs(r.root.position.x) < 10 && Math.abs(r.root.position.z) < 10) {
        r.root.position.x -= dirOf(k) * 6;
      }
    }
    app.ball.position.set(0, 0.112, 0);
    app.ballVel.set(0, 0, 0);
    M.carrier = null;
    M.restart = null;
    M.noPick = null;
    pickUserRig();
    return st;
  }

  function beginPhase() {
    if (M.phase === 'kickoff') {
      const k = M.kickoffTeam;
      const st = byTeam[k].find((r) => r.role === 'ST') || byTeam[k][9];
      M.carrier = st || null;
      M.phase = 'play';
    } else if (M.phase === 'restart' && M.restart) {
      const { kind, x, z, team } = M.restart;
      const taker = kind === 'gk' ? gk[team] : nearestTo(team, x, z);
      if (taker) {
        taker.root.position.set(x - dirOf(team) * 0.7, 0, z + (z > 0 ? -0.5 : 0.5));
        face(taker, x, z, 1);
        M.carrier = taker;
        M.lastTouch = taker;
        if (taker.role === 'GK') M.carrier = taker;
      }
      M.restart = null;
      M.phase = 'play';
    } else if (M.phase === 'goal') {
      placeForKickoff();
      M.kickoffTeam = other(M.kickoffTeam);
      M.phase = 'kickoff';
      M.pauseT = 1.2;
    } else if (M.phase === 'half') {
      M.half = 2;
      M.clock = 0;
      M.kickoffTeam = other(M.kickoffTeam);
      placeForKickoff();
      M.phase = 'kickoff';
      M.pauseT = 1.4;
      toast('الشوط الثاني', 1.4);
    }
  }

  function applyFormation(team, formation) {
    const slots = FORMATIONS[formation];
    if (!slots || !byTeam[team]) return;
    const d = dirOf(team);
    byTeam[team].forEach((rig, i) => {
      const sl = slots[i] || slots[slots.length - 1];
      rig.home = { x: sl[0] * d, z: sl[1] * d };
    });
  }

  function start(opts) {
    const o = opts || {};
    M.mode = o.mode || 'quick';
    M.training = M.mode === 'training';
    M.halfLen = M.mode === 'long' ? 300 : 150;
    if (o.userTeam && byTeam[o.userTeam]) M.userTeam = o.userTeam;
    if (o.formation) applyFormation(M.userTeam, o.formation);
    M.on = true;
    M.half = 1;
    M.clock = 0;
    M.kickoffTeam = M.userTeam;
    M.stats = { shots: 0, saves: 0, passes: 0 };
    app.score.h = 0; app.score.a = 0;
    updateScore();
    placeForKickoff();
    M.phase = 'kickoff';
    M.pauseT = 1.5;
    sfx.unlock();
    sfx.crowdOn();
    sfx.whistle();
    toast('يلا بينا!', 1.2);
  }

  function stop() { M.on = false; M.phase = 'idle'; M.carrier = null; sfx.crowdOff(); }

  // ---------------------------------------------------------------- the loop
  function update(dt) {
    if (!M.on) return;

    if (M.phase === 'play') {
      if (!M.training) {
        M.clock += dt;
        if (M.clock >= M.halfLen) endHalf();
      }
    } else if (M.phase !== 'full') {
      if (M.pauseT > 0) {
        M.pauseT -= dt;
        if (M.pauseT <= 0) beginPhase();
      }
    }

    const playing = M.phase === 'play' || M.phase === 'restart';

    // celebrations keep running even while the clock is stopped
    for (const rig of field) {
      if (rig.celebrateT > 0) {
        rig.celebrateT -= dt;
        if (rig.celebrateT <= 0 && rig.mode === 'celebrate') rig.mode = 'idle';
      }
    }

    if (playing) {
      M.t += dt;
      M.shotCd.falcons = Math.max(0, M.shotCd.falcons - dt);
      M.shotCd.lions = Math.max(0, M.shotCd.lions - dt);
      // auto switch to the player nearest the ball when we have not got it
      M.autoCd -= dt;
      const b = ballPos();
      if (M.autoCd <= 0 && M.carrier !== play.rig) {
        const mine = play.rig ? len2(play.rig.root.position.x - b.x, play.rig.root.position.z - b.z) : 1e9;
        const near = nearestTo(M.userTeam, b.x, b.z);
        if (near && near !== play.rig && near.role !== 'GK') {
          const nd = len2(near.root.position.x - b.x, near.root.position.z - b.z);
          if (nd + 5 < mine) { setUserRig(near); M.autoCd = 1.6; }
        }
      }
      // the player's own man is left to him, unless he has stopped touching the
      // stick: then the AI keeps him moving so the match never stalls
      const userAwake = M.t - M.lastMove < 1.2 || play.pressT > 0 || !!play.dash;
      for (const rig of field) {
        if (rig === play.rig && M.phase === 'play' && userAwake) continue;
        if (M.training && rig.team !== M.userTeam && rig.role !== 'GK') continue;
        if (rig.role === 'GK' && M.carrier !== rig) stepKeeper(rig, dt);
        else aiOutfield(rig, dt);
      }
      if (M.phase === 'play') userInput(dt);
      if (referee) {
        // the referee jogs about ten metres behind the ball
        const b2 = ballPos();
        moveTo(referee, b2.x - 9 + Math.sin(app.t * 0.3) * 4, b2.z + 7, 4.6, dt);
      }
      stepBall(dt);
      hud();
    }
  }

  return {
    init, start, stop, update, action,
    get onEnd() { return M.onEnd; },
    set onEnd(fn) { M.onEnd = fn; },
    get onContinue() { return M.onContinue; },
    set onContinue(fn) { M.onContinue = fn; },
    state: M,
    info: () => ({
      phase: M.phase, half: M.half, clock: +M.clock.toFixed(1), mode: M.mode, userTeam: M.userTeam,
      carrier: M.carrier ? (M.carrier.name || M.carrier.team) : null,
      user: play.rig ? (play.rig.name || '') : null,
      score: { ...app.score }, stats: { ...M.stats }
    })
  };
      }
