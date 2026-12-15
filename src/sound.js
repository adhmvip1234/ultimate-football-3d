// sound.js — every sound is generated in code, so there is nothing to download
// and nothing to wait for: the kick, the whistle, the goal and the crowd.
let ctx = null;
let master = null;
let crowd = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function noiseBuffer(seconds) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function env(gainNode, peak, attack, decay) {
  const t = ctx.currentTime;
  gainNode.gain.cancelScheduledValues(t);
  gainNode.gain.setValueAtTime(0.0001, t);
  gainNode.gain.exponentialRampToValueAtTime(peak, t + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

export const sfx = {
  unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  },
  // the ball being struck: a short low thump plus a tick of noise
  kick(power) {
    if (muted || !ensure()) return;
    const p = Math.max(0.25, Math.min(1, power || 0.6));
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150 + 90 * p, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(48, ctx.currentTime + 0.13);
    env(g, 0.5 * p, 0.004, 0.13);
    o.connect(g).connect(master);
    o.start();
    o.stop(ctx.currentTime + 0.18);

    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(0.09);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900 + 700 * p;
    const ng = ctx.createGain();
    env(ng, 0.22 * p, 0.002, 0.07);
    n.connect(f).connect(ng).connect(master);
    n.start();
  },
  whistle() {
    if (muted || !ensure()) return;
    for (const [freq, at] of [[2350, 0], [2350, 0.16]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, ctx.currentTime + at);
      o.frequency.linearRampToValueAtTime(freq * 0.94, ctx.currentTime + at + 0.13);
      const t = ctx.currentTime + at;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.15);
    }
  },
  goal() {
    if (muted || !ensure()) return;
    // a rising three note shout over a crowd swell
    const notes = [392, 523.25, 659.25];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.11;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      o.connect(lp).connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.6);
    });
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(1.4);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
    n.connect(bp).connect(g).connect(master);
    n.start();
  },
  // a low bed of crowd noise while the match runs
  crowdOn() {
    if (!ensure() || crowd) return;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(4);
    n.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const g = ctx.createGain();
    g.gain.value = muted ? 0 : 0.05;
    n.connect(lp).connect(g).connect(master);
    n.start();
    crowd = { n, g };
  },
  crowdOff() {
    if (!crowd) return;
    try { crowd.n.stop(); } catch (err) {}
    crowd = null;
  },
  setMuted(v) {
    muted = !!v;
    if (master) master.gain.value = muted ? 0 : 0.5;
    try { localStorage.setItem('uf3d.mute', muted ? '1' : '0'); } catch (err) {}
  },
  isMuted() { return muted; }
};

try { muted = localStorage.getItem('uf3d.mute') === '1'; } catch (err) {}
