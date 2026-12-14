// textures.js — every texture is drawn procedurally on a canvas, so the game
// carries no image files and loads instantly on a phone.
import * as THREE from 'three';

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function toTexture(c, { repeat = [1, 1], aniso = 4, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// deterministic pseudo random so the pitch looks the same every load
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function grassTexture() {
  const W = 1024, H = 664;
  const c = cv(W, H), g = c.getContext('2d');
  const R = rng(9);
  g.fillStyle = '#275a1f';
  g.fillRect(0, 0, W, H);
  // mowing bands across the pitch
  const bands = 16, bw = W / bands;
  for (let i = 0; i < bands; i++) {
    g.fillStyle = i % 2 ? '#26551d' : '#2f6b24';
    g.fillRect(Math.floor(i * bw), 0, Math.ceil(bw) + 1, H);
  }
  // fine grass speckle
  for (let i = 0; i < 34000; i++) {
    const x = R() * W, y = R() * H, light = R() > 0.52;
    g.fillStyle = light
      ? `rgba(${96 + R() * 40},${150 + R() * 40},${70 + R() * 30},${0.05 + R() * 0.11})`
      : `rgba(${20 + R() * 20},${58 + R() * 30},${18 + R() * 18},${0.06 + R() * 0.14})`;
    g.fillRect(x, y, 1 + R() * 2, 1 + R() * 2);
  }
  // worn patches
  for (let i = 0; i < 70; i++) {
    const x = R() * W, y = R() * H, r = 24 + R() * 110;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(126,116,64,0.10)');
    grd.addColorStop(1, 'rgba(126,116,64,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // slight darkening at the far edges so the pitch reads as a lit surface
  const vg = g.createLinearGradient(0, 0, W, 0);
  vg.addColorStop(0, 'rgba(0,0,0,0.16)');
  vg.addColorStop(0.12, 'rgba(0,0,0,0)');
  vg.addColorStop(0.88, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return toTexture(c, { repeat: [1, 1], aniso: 8 });
}

export function crowdTexture() {
  const W = 512, H = 256;
  const c = cv(W, H), g = c.getContext('2d');
  const R = rng(31);
  g.fillStyle = '#0d1118';
  g.fillRect(0, 0, W, H);
  const palette = ['#c9342f', '#e8e2d8', '#2f4d8f', '#f0c53a', '#191d26',
    '#8b3f8f', '#2f8f5a', '#d97a2b', '#f2f2f2', '#9aa3b2', '#5b2c2c', '#1f4d6b'];
  const rows = 13, cols = 40;
  const cw = W / cols, ch = H / rows;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      if (R() < 0.06) continue; // empty seat
      const x = (i + 0.5) * cw + (R() - 0.5) * cw * 0.5;
      const y = (r + 0.5) * ch + (R() - 0.5) * ch * 0.3;
      const col = palette[(R() * palette.length) | 0];
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y + ch * 0.18, cw * 0.36, ch * 0.30, 0, 0, 7);
      g.fill();
      // head
      g.fillStyle = R() > 0.4 ? '#d9b18d' : '#b98a63';
      g.beginPath();
      g.arc(x, y - ch * 0.18, cw * 0.16, 0, 7);
      g.fill();
      // darken deep rows a touch
      g.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.1})`;
      g.fillRect(x - cw * 0.4, y - ch * 0.4, cw * 0.8, ch * 0.8);
    }
  }
  return toTexture(c, { repeat: [1, 1] });
}

export function concreteTexture() {
  const W = 256, H = 256;
  const c = cv(W, H), g = c.getContext('2d');
  const R = rng(5);
  g.fillStyle = '#5a5f68';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 6000; i++) {
    g.fillStyle = `rgba(${R() > 0.5 ? 255 : 0},${R() > 0.5 ? 255 : 0},255,${R() * 0.06})`;
    g.fillRect(R() * W, R() * H, 2, 2);
  }
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(0, i * H / 4); g.lineTo(W, i * H / 4); g.stroke();
  }
  return toTexture(c, { repeat: [8, 2] });
}

// advertising boards: each panel gets a sponsor name
export function adsTexture(lines) {
  const W = 1024, H = 128;
  const c = cv(W, H), g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#10131a');
  grad.addColorStop(0.5, '#1b2130');
  grad.addColorStop(1, '#0c0f15');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const n = lines.length;
  for (let i = 0; i < n; i++) {
    const x = i * (W / n);
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
    g.fillStyle = i % 2 ? '#f5d23a' : '#7fe0ff';
    g.font = 'bold 52px "Segoe UI", Tahoma, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(lines[i], x + W / (2 * n), H / 2);
  }
  return toTexture(c, { repeat: [1, 1] });
}

export function scoreboardTexture(home, away, homeColor, awayColor) {
  const W = 1024, H = 576;
  const c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#05070c';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(20,30,50,0.6)';
  g.fillRect(12, 12, W - 24, H - 24);
  // header
  g.fillStyle = '#f5d23a';
  g.font = 'bold 46px "Segoe UI", Tahoma, sans-serif';
  g.textAlign = 'center';
  g.fillText('ULTIMATE FOOTBALL 3D', W / 2, 86);
  // score
  g.fillStyle = '#ffffff';
  g.font = 'bold 150px "Segoe UI", Tahoma, sans-serif';
  g.fillText('0 - 0', W / 2, 268);
  // teams
  g.font = 'bold 54px "Segoe UI", Tahoma, sans-serif';
  g.fillStyle = homeColor;
  g.textAlign = 'right';
  g.fillText(home, W / 2 - 170, 400);
  g.fillStyle = awayColor;
  g.textAlign = 'left';
  g.fillText(away, W / 2 + 170, 400);
  // footer
  g.fillStyle = '#9fb2cc';
  g.font = 'bold 40px "Segoe UI", Tahoma, sans-serif';
  g.textAlign = 'center';
  g.fillText('المرحلة الأولى — الملعب والكرة واللاعبون', W / 2, 500);
  return toTexture(c, { repeat: [1, 1] });
}

export function skyTexture() {
  const W = 1024, H = 512;
  const c = cv(W, H), g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, '#0d3a72');
  grad.addColorStop(0.35, '#3d7fc4');
  grad.addColorStop(0.62, '#8fc0e8');
  grad.addColorStop(0.82, '#d8e6ef');
  grad.addColorStop(1.0, '#c9d3d8');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // soft clouds
  const R = rng(77);
  for (let i = 0; i < 90; i++) {
    const x = R() * W, y = H * (0.12 + R() * 0.42), r = 40 + R() * 160;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(255,255,255,${0.05 + R() * 0.14})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return toTexture(c, { repeat: [1, 1], aniso: 1 });
}

// classic football: 12 black pentagons at the icosahedron vertices,
// with the horizontal stretch compensated so they stay round on the sphere
export function ballTexture() {
  const W = 1024, H = 512;
  const c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#f2f1ec';
  g.fillRect(0, 0, W, H);
  const R = rng(3);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(0,0,0,${R() * 0.035})`;
    g.fillRect(R() * W, R() * H, 2, 2);
  }
  const t = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t],
    [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const n = Math.hypot(1, t, 0);
  for (const v of V) {
    const x = v[0] / n, y = v[1] / n, z = v[2] / n;
    const u = (Math.atan2(z, x) / (2 * Math.PI) + 0.5) * W;
    const theta = Math.acos(Math.max(-1, Math.min(1, y)));
    const vv = (theta / Math.PI) * H;
    const sx = 1 / Math.max(Math.sin(theta), 0.22);
    for (const [rad, fill] of [[0.085, '#141414'], [0.115, '#9a9a96']]) {
      g.save();
      g.translate(u, vv);
      g.scale(sx, 1);
      g.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + k * (Math.PI * 2 / 5);
        const px = Math.cos(a) * rad * W, py = Math.sin(a) * rad * W;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.restore();
    }
  }
  // seams
  g.strokeStyle = 'rgba(90,90,88,0.35)';
  g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = R() * W, y = R() * H, r = 30 + R() * 40;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  }
  return toTexture(c, { repeat: [1, 1], aniso: 8 });
}

// jersey: front sponsor, back number, collar and side trim
export function jerseyTexture(kit, number) {
  const W = 512, H = 512;
  const c = cv(W, H), g = c.getContext('2d');
  const base = '#' + new THREE.Color(kit.shirt).getHexString();
  const trim = '#' + new THREE.Color(kit.trim).getHexString();
  const num = '#' + new THREE.Color(kit.number).getHexString();
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  if (kit.stripes) {
    // vertical stripes: 8 around the body
    g.fillStyle = '#' + new THREE.Color(kit.shirt2).getHexString();
    for (let i = 0; i < 8; i += 2) g.fillRect(i * W / 8, 0, W / 8, H);
  }
  if (kit.hoops) {
    g.fillStyle = '#' + new THREE.Color(kit.shirt2).getHexString();
    for (let i = 1; i < 6; i += 2) g.fillRect(0, i * H / 6, W, H / 6);
  }
  // subtle fabric shading
  const sh = g.createLinearGradient(0, 0, 0, H);
  sh.addColorStop(0, 'rgba(255,255,255,0.08)');
  sh.addColorStop(0.55, 'rgba(0,0,0,0.05)');
  sh.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  // collar band
  g.fillStyle = trim;
  g.fillRect(0, 0, W, 16);
  // number on the back (u = 0.5 is the back of the cylinder)
  g.save();
  g.translate(W * 0.5, H * 0.42);
  g.fillStyle = num;
  g.font = 'bold 210px "Arial Black", Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(number), 0, 0);
  g.restore();
  // sponsor on the front (u = 0)
  g.save();
  g.fillStyle = num;
  g.font = 'bold 44px "Segoe UI", Tahoma, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('7ADHM', 0, H * 0.42);
  g.fillText('7ADHM', W, H * 0.42);
  g.restore();
  return toTexture(c, { repeat: [1, 1] });
}

export function faceTexture(skin) {
  const S = 256;
  const c = cv(S, S), g = c.getContext('2d');
  const base = '#' + new THREE.Color(skin).getHexString();
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  // cheeks and jaw shading
  const grd = g.createRadialGradient(S * 0.5, S * 0.45, S * 0.1, S * 0.5, S * 0.5, S * 0.55);
  grd.addColorStop(0, 'rgba(255,255,255,0.10)');
  grd.addColorStop(1, 'rgba(0,0,0,0.22)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  // eyes at u=0.5 (front of the sphere after the head rotation)
  for (const cx of [S * 0.5 - 26, S * 0.5 + 26]) {
    g.fillStyle = '#f6f3ef';
    g.beginPath(); g.ellipse(cx, S * 0.44, 13, 8, 0, 0, 7); g.fill();
    g.fillStyle = '#2a2118';
    g.beginPath(); g.arc(cx, S * 0.44, 5.5, 0, 7); g.fill();
    // brow
    g.strokeStyle = 'rgba(30,22,16,0.85)';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(cx - 14, S * 0.37);
    g.quadraticCurveTo(cx, S * 0.345, cx + 14, S * 0.37);
    g.stroke();
  }
  // nose shadow + mouth
  g.fillStyle = 'rgba(0,0,0,0.16)';
  g.beginPath(); g.ellipse(S * 0.5, S * 0.55, 6, 12, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(90,40,35,0.75)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(S * 0.5 - 15, S * 0.66);
  g.quadraticCurveTo(S * 0.5, S * 0.695, S * 0.5 + 15, S * 0.66);
  g.stroke();
  return toTexture(c, { repeat: [1, 1] });
}

export function shadowBlobTexture() {
  const S = 128;
  const c = cv(S, S), g = c.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  return toTexture(c, { repeat: [1, 1], srgb: true });
}
