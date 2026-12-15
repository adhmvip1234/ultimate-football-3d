// stadium.js — the pitch, the markings, the goals, the stands, the lights,
// the tunnel, the dugouts and the big screen. Everything is geometry built
// from primitives so nothing has to be downloaded.
import * as THREE from 'three';
import {
  grassTexture, crowdTexture, concreteTexture, adsTexture,
  scoreboardTexture, skyTexture
} from './textures.js';

export const PITCH = { L: 105, W: 68, halfL: 52.5, halfW: 34 };
const BOWL = { ix: 62, iz: 45, tiers: 24, tierH: 0.55, tierD: 0.95 };

export function mergeGeos(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let count = 0;
  for (const g of parts) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let o = 0;
  for (const g of parts) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos[(o + i) * 3] = p.getX(i);
      pos[(o + i) * 3 + 1] = p.getY(i);
      pos[(o + i) * 3 + 2] = p.getZ(i);
      if (n) {
        nor[(o + i) * 3] = n.getX(i);
        nor[(o + i) * 3 + 1] = n.getY(i);
        nor[(o + i) * 3 + 2] = n.getZ(i);
      }
      if (u) {
        uv[(o + i) * 2] = u.getX(i);
        uv[(o + i) * 2 + 1] = u.getY(i);
      }
    }
    o += p.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// white markings built as flat quads a hair above the grass
function markings() {
  const quads = [];
  const y = 0.012;
  const push = (ax, az, bx, bz, w) => {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * w / 2, nz = (dx / len) * w / 2;
    quads.push([ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz],
      [ax + nx, az + nz], [bx - nx, bz - nz], [ax - nx, az - nz]);
  };
  const arc = (cx, cz, r, a0, a1, w, seg = 28) => {
    for (let i = 0; i < seg; i++) {
      const t0 = a0 + (a1 - a0) * (i / seg);
      const t1 = a0 + (a1 - a0) * ((i + 1) / seg);
      push(cx + Math.cos(t0) * r, cz + Math.sin(t0) * r,
        cx + Math.cos(t1) * r, cz + Math.sin(t1) * r, w);
    }
  };
  const { halfL: hl, halfW: hw } = PITCH;
  const w = 0.12;
  // touchlines and goal lines
  push(-hl, -hw, hl, -hw, w);
  push(-hl, hw, hl, hw, w);
  push(-hl, -hw, -hl, hw, w);
  push(hl, -hw, hl, hw, w);
  // halfway line + centre circle + spot
  push(0, -hw, 0, hw, w);
  arc(0, 0, 9.15, 0, Math.PI * 2, w, 64);
  // penalty and goal areas
  for (const s of [-1, 1]) {
    const gl = s * hl;
    const pa = gl - s * 16.5;
    push(gl, -20.16, pa, -20.16, w);
    push(gl, 20.16, pa, 20.16, w);
    push(pa, -20.16, pa, 20.16, w);
    const ga = gl - s * 5.5;
    push(gl, -9.16, ga, -9.16, w);
    push(gl, 9.16, ga, 9.16, w);
    push(ga, -9.16, ga, 9.16, w);
    // penalty arc outside the box
    const spot = gl - s * 11;
    const a = Math.acos(5.5 / 9.15);
    arc(spot, 0, 9.15, s > 0 ? -a : Math.PI - a, s > 0 ? a : Math.PI + a, w, 24);
  }
  // corner arcs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * hl, cz = sz * hw;
      const a0 = Math.atan2(-sz, -sx);
      arc(cx, cz, 1, a0, a0 + Math.PI / 2, w, 10);
    }
  }
  const pos = new Float32Array(quads.length * 3);
  quads.forEach((q, i) => {
    pos[i * 3] = q[0]; pos[i * 3 + 1] = y; pos[i * 3 + 2] = q[1];
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const uv = new Float32Array((pos.length / 3) * 2);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function goalNet(dir) {
  // a goal frame with a real net, built from line segments
  const g = new THREE.Group();
  const W = 7.32, H = 2.44, D = 2.0;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf7f7f4, roughness: 0.35, metalness: 0.15 });
  const r = 0.06;
  const post = new THREE.CylinderGeometry(r, r, H, 10);
  for (const sz of [-1, 1]) {
    const m = new THREE.Mesh(post, frameMat);
    m.position.set(0, H / 2, sz * W / 2);
    m.castShadow = true;
    g.add(m);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, W + r * 2, 10), frameMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, H, 0);
  bar.castShadow = true;
  g.add(bar);
  // back stanchions
  const backH = H * 0.55;
  const stan = new THREE.CylinderGeometry(r * 0.7, r * 0.7, backH, 8);
  for (const sz of [-1, 1]) {
    const m = new THREE.Mesh(stan, frameMat);
    m.position.set(-D, backH / 2, sz * W / 2);
    g.add(m);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r * 0.7, Math.hypot(D, H - backH), 8), frameMat);
    top.position.set(-D / 2, (H + backH) / 2, sz * W / 2);
    top.rotation.z = Math.atan2(D, H - backH);
    g.add(top);
  }
  // net: grid of lines over back, sides and roof
  const pts = [];
  const step = 0.14;
  const line = (a, b) => { pts.push(a[0], a[1], a[2], b[0], b[1], b[2]); };
  for (let z = -W / 2; z <= W / 2 + 1e-6; z += step) {
    line([-D, 0, z], [-D, backH, z]);
    line([-D, backH, z], [0, H, z]);
  }
  for (let y = 0; y <= backH + 1e-6; y += step) {
    line([-D, y, -W / 2], [-D, y, W / 2]);
    for (let z = -W / 2; z <= W / 2 + 1e-6; z += step) {
      const t = y / backH;
      line([-D * (1 - t), y, z], [-D * (1 - t), y, z]);
    }
  }
  for (let z = -W / 2; z <= W / 2 + 1e-6; z += step) {
    for (let k = 1; k <= 8; k++) {
      const t0 = (k - 1) / 8, t1 = k / 8;
      line([-D * (1 - t0), backH + (H - backH) * t0, z], [-D * (1 - t1), backH + (H - backH) * t1, z]);
    }
  }
  for (let y = 0; y <= H + 1e-6; y += step) {
    for (const sz of [-1, 1]) {
      const yy = Math.min(y, H);
      const xAt = yy <= backH ? -D : -D * (1 - (yy - backH) / (H - backH));
      line([0, yy, sz * W / 2], [xAt, yy, sz * W / 2]);
    }
  }
  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
  const net = new THREE.LineSegments(netGeo, new THREE.LineBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.34
  }));
  g.add(net);
  // small side nets at the back corners
  g.rotation.y = dir > 0 ? Math.PI : 0;
  g.position.set(dir * PITCH.halfL, 0, 0);
  return g;
}

export function buildStadium(scene, opts = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const lowQuality = !!opts.lowQuality;

  // sky dome
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(600, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, depthWrite: false, fog: false })
  );
  sky.renderOrder = -10;
  sky.name = 'sky';
  group.add(sky);

  // grass: pitch + apron
  const grass = grassTexture();
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.L, PITCH.W),
    new THREE.MeshStandardMaterial({ map: grass, roughness: 0.96, metalness: 0 })
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  group.add(pitch);

  const apronTex = grass.clone();
  apronTex.repeat.set(1.15, 1.15);
  apronTex.needsUpdate = true;
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(126, 88),
    new THREE.MeshStandardMaterial({ map: apronTex, color: 0xa9b79a, roughness: 1 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  group.add(apron);

  // markings
  const marks = new THREE.Mesh(markings(), new THREE.MeshStandardMaterial({
    color: 0xf2f6f2, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2
  }));
  marks.receiveShadow = true;
  group.add(marks);
  // centre and penalty spots
  const spotGeo = new THREE.CircleGeometry(0.14, 12);
  const spotMat = new THREE.MeshStandardMaterial({ color: 0xf2f6f2, roughness: 0.85 });
  for (const [x, z] of [[0, 0], [PITCH.halfL - 11, 0], [-PITCH.halfL + 11, 0]]) {
    const s = new THREE.Mesh(spotGeo, spotMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, 0.014, z);
    group.add(s);
  }

  // goals
  const goals = [goalNet(1), goalNet(-1)];
  goals.forEach((g) => group.add(g));

  // corner flags
  const flagPole = new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.6 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xf5d23a, roughness: 0.8, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(flagPole, poleMat);
      p.position.set(sx * PITCH.halfL, 0.75, sz * PITCH.halfW);
      group.add(p);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), flagMat);
      f.position.set(sx * PITCH.halfL, 1.34, sz * PITCH.halfW);
      group.add(f);
    }
  }

  // advertising boards around the pitch
  const ads = adsTexture(['7ADHM STUDIOS', 'ULTIMATE FOOTBALL 3D', 'ادهم ياسر', 'KORA 26']);
  const adMat = new THREE.MeshStandardMaterial({
    map: ads, roughness: 0.5, metalness: 0.1,
    emissive: 0x223044, emissiveIntensity: 0.5
  });
  const board = (w, x, z, rotY) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.95, 0.12), adMat);
    m.position.set(x, 0.5, z);
    m.rotation.y = rotY;
    group.add(m);
  };
  board(112, 0, PITCH.halfW + 3.2, 0);
  board(112, 0, -PITCH.halfW - 3.2, 0);
  board(76, PITCH.halfL + 3.2, 0, Math.PI / 2);
  board(76, -PITCH.halfL - 3.2, 0, Math.PI / 2);

  // the bowl: merged stepped tiers covered in a crowd texture
  const crowd = crowdTexture();
  const conc = concreteTexture();
  const tierGeos = [], concGeos = [];
  const { ix, iz, tiers, tierH, tierD } = BOWL;
  for (let t = 0; t < tiers; t++) {
    const ox = ix + t * tierD, oz = iz + t * tierD;
    const y = (t + 0.5) * tierH;
    const boxes = [
      [tierD, tierH, oz * 2, ox + tierD / 2, y, 0],
      [tierD, tierH, oz * 2, -ox - tierD / 2, y, 0],
      [ox * 2, tierH, tierD, 0, y, oz + tierD / 2],
      [ox * 2, tierH, tierD, 0, y, -oz - tierD / 2],
      [tierD, tierH, tierD, ox + tierD / 2, y, oz + tierD / 2],
      [tierD, tierH, tierD, -ox - tierD / 2, y, oz + tierD / 2],
      [tierD, tierH, tierD, ox + tierD / 2, y, -oz - tierD / 2],
      [tierD, tierH, tierD, -ox - tierD / 2, y, -oz - tierD / 2]
    ];
    for (const b of boxes) {
      const g = new THREE.BoxGeometry(b[0], b[1], b[2]);
      g.translate(b[3], b[4], b[5]);
      (t === 0 ? concGeos : tierGeos).push(g);
    }
  }
  // crowd UVs: project by world position so the people keep one size
  const crowdGeo = mergeGeos(tierGeos);
  {
    const p = crowdGeo.attributes.position, n = crowdGeo.attributes.normal;
    const uv = new Float32Array(p.count * 2);
    const S = 18.0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
      let u;
      if (ny > 0.7) u = (x + z) / S;
      else if (nx > nz) u = z / S;
      else u = x / S;
      uv[i * 2] = u;
      uv[i * 2 + 1] = y / S;
    }
    crowdGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  const crowdMesh = new THREE.Mesh(crowdGeo, new THREE.MeshStandardMaterial({
    map: crowd, roughness: 1, metalness: 0
  }));
  crowdMesh.name = 'crowd';
  group.add(crowdMesh);

  // a few hundred flags and scarves that actually move, so the crowd is not
  // a photograph. One instanced draw call.
  {
    const N = 150;
    const flagGeo = new THREE.PlaneGeometry(0.62, 0.4);
    const flagMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true });
    const flags = new THREE.InstancedMesh(flagGeo, flagMat, N);
    flags.name = 'crowdFlags';
    flags.frustumCulled = false;
    const data = [];
    const col = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const t = 1 + (i % 8);
      const side = i % 4;
      const ox = ix + t * tierD + 0.1, oz = iz + t * tierD + 0.1;
      const y = (t + 0.5) * tierH + 0.34;
      const r = ((i * 9301 + 49297) % 233280) / 233280;
      let x = 0, z = 0, ry = 0;
      if (side === 0) { x = ox; z = (r * 2 - 1) * oz * 0.92; ry = -Math.PI / 2; }
      else if (side === 1) { x = -ox; z = (r * 2 - 1) * oz * 0.92; ry = Math.PI / 2; }
      else if (side === 2) { z = oz; x = (r * 2 - 1) * ox * 0.92; ry = Math.PI; }
      else { z = -oz; x = (r * 2 - 1) * ox * 0.92; ry = 0; }
      data.push({ x, y, z, ry, rx: 0, rz: 0, p: r * 6.28, s: r });
      const teamish = i % 5;
      col.setHex(teamish === 0 ? 0xe0483f : teamish === 1 ? 0x3f7fe0 : teamish === 2 ? 0xf5d23a : teamish === 3 ? 0xf2f2ee : 0x9fd2ff);
      flags.setColorAt(i, col);
    }
    if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
    group.add(flags);
    group.userData.crowdFlags = { mesh: flags, data };
  }

  const concMesh = new THREE.Mesh(mergeGeos(concGeos), new THREE.MeshStandardMaterial({
    map: conc, roughness: 0.9, color: 0x8d949e
  }));
  concMesh.name = 'concrete';
  concMesh.receiveShadow = true;
  group.add(concMesh);

  const topX = ix + tiers * tierD, topZ = iz + tiers * tierD;
  // the bowl is open above the back wall; the floodlights carry the skyline
  const roofY = tiers * tierH + 4.5;

  // floodlight pylons in the four corners
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,250,225,1)');
    grd.addColorStop(0.35, 'rgba(255,244,200,0.45)');
    grd.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xfff3cf, emissiveIntensity: 2.2, roughness: 0.4
  });
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x3a4152, roughness: 0.7, metalness: 0.5 });
  const towerX = topX + 10, towerZ = topZ + 10, towerH = 46;
  const lights = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * towerX, pz = sz * towerZ;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.6, towerH, 8), towerMat);
      t.position.set(px, towerH / 2, pz);
      group.add(t);
      const head = new THREE.Mesh(new THREE.BoxGeometry(8, 3.6, 1.1), towerMat);
      head.name = 'towerhead';
      head.position.set(px, towerH, pz);
      head.lookAt(0, 0, 0);
      group.add(head);
      // lamp faces on the pitch side and the outside, so the pylon reads as a light from every angle
      for (const sgn of [1, -1]) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 3.1), lampMat);
        panel.position.copy(head.position);
        panel.lookAt(0, 0, 0);
        panel.translateZ(sgn * 0.62);
        if (sgn < 0) panel.rotateY(Math.PI);
        group.add(panel);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex, transparent: true, blending: THREE.AdditiveBlending,
          depthWrite: false, opacity: sgn > 0 ? 0.9 : 0.55
        }));
        glow.scale.set(30, 30, 1);
        glow.position.copy(panel.position);
        glow.translateZ(sgn * 0.8);
        group.add(glow);
      }
      const spot = new THREE.SpotLight(0xfff2d0, 2.2, 240, 0.6, 0.65, 1.1);
      spot.position.set(px, towerH, pz);
      spot.target.position.set(0, 0, 0);
      group.add(spot);
      group.add(spot.target);
      lights.push(spot);
    }
  }

  // tunnel mouth in the south stand: dark recess + light frame
  const tunnel = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 1 });
  const recess = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.6, 7.2), darkMat);
  recess.position.set(-(ix + 1.2), 1.8, 0);
  tunnel.add(recess);
  const frameMat2 = new THREE.MeshStandardMaterial({ color: 0xb9c2cf, roughness: 0.7, metalness: 0.2 });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 8.3), frameMat2);
  lintel.position.set(-(ix - 0.55), 3.85, 0);
  tunnel.add(lintel);
  for (const sz of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.9, 0.55), frameMat2);
    pillar.position.set(-(ix - 0.55), 1.95, sz * 3.9);
    tunnel.add(pillar);
  }
  tunnel.name = 'tunnel';
  group.add(tunnel);

  // dugouts along the near touchline
  const dugout = (x) => {
    const d = new THREE.Group();
    const roof = new THREE.Mesh(new THREE.BoxGeometry(11, 0.25, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x1d2430, roughness: 0.7, metalness: 0.3 }));
    roof.position.y = 2.5;
    d.add(roof);
    const back = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x8b93a3, roughness: 0.8 }));
    back.position.set(0, 1.2, -1.2);
    d.add(back);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.12, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x2f7f4f, roughness: 0.8 }));
    bench.position.set(0, 0.5, -0.5);
    d.add(bench);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x39414f, metalness: 0.4, roughness: 0.6 }));
      leg.position.set(sx * 5.2, 1.25, 1.1);
      d.add(leg);
    }
    d.position.set(x, 0, PITCH.halfW + 6.5);
    return d;
  };
  group.add(dugout(-14));
  group.add(dugout(14));

  // big screen on the north roof
  const screen = new THREE.Group();
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 9),
    new THREE.MeshStandardMaterial({
      map: scoreboardTexture('صقور الفيوم', 'أسود الوادي', '#ff8a80', '#8fd8ff'),
      emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.4
    })
  );
  panel.position.set(0, roofY + 4.2, -topZ + 1.5);
  screen.add(panel);
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(16.8, 9.8, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x14171e, roughness: 0.7, metalness: 0.3 })
  );
  bezel.position.set(0, roofY + 4.2, -topZ + 1.2);
  screen.add(bezel);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x2a3040, metalness: 0.4, roughness: 0.6 }));
    leg.position.set(sx * 6, tiers * tierH + 2.3, -topZ + 1.2);
    screen.add(leg);
  }
  screen.name = 'screen';
  group.add(screen);

  return { group, pitch, goals, lights, bowl: { topX, topZ, roofY }, sky };
}

// a simple stand-in for the stands' ambient bounce light
export function stadiumLights(scene) {
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3d5a2a, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.35);
  sun.position.set(70, 110, 55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -78;
  sun.shadow.camera.right = 78;
  sun.shadow.camera.top = 52;
  sun.shadow.camera.bottom = -52;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x9fc4ff, 0.45);
  fill.position.set(-60, 40, -70);
  scene.add(fill);
  return { hemi, sun, fill };
}

// wave the flags in the crowd. Called once per frame by the game loop.
const _fm = new THREE.Matrix4();
const _fq = new THREE.Quaternion();
const _fe = new THREE.Euler();
const _fv = new THREE.Vector3();
const _fs = new THREE.Vector3(1, 1, 1);
export function animateCrowd(stadium, t) {
  const g = stadium && (stadium.userData ? stadium : stadium.group);
  const f = g && g.userData && g.userData.crowdFlags;
  if (!f) return;
  const d = f.data;
  for (let i = 0; i < d.length; i++) {
    const o = d[i];
    const w = Math.sin(t * (1.4 + o.s * 1.6) + o.p) * 0.5 + 0.5;
    _fe.set(o.rx, o.ry + w * 0.55, o.rz + w * 0.3);
    _fq.setFromEuler(_fe);
    _fv.set(o.x, o.y + w * 0.16, o.z);
    _fm.compose(_fv, _fq, _fs);
    f.mesh.setMatrixAt(i, _fm);
  }
  f.mesh.instanceMatrix.needsUpdate = true;
    }
