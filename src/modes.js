// modes.js — the match setup screen (mode, club, formation) plus the league
// table and the cup bracket. It builds its own panels, so index.html does not
// have to change, and it keeps a season in localStorage.
const MODES = [
  { id: 'quick', label: 'مباراة سريعة', note: 'شوطان · ٢٫٥ دقيقة لكل شوط' },
  { id: 'long', label: 'مباراة كاملة', note: 'شوطان · ٥ دقائق لكل شوط' },
  { id: 'training', label: 'تدريب', note: 'بدون وقت · من غير مدافعين' },
  { id: 'league', label: 'دوري', note: '٦ جولات · جدول نقاط محفوظ على جهازك' },
  { id: 'cup', label: 'كأس', note: 'نصف النهائي ثم النهائي · خسارة واحدة وتخرج' }
];

// the eleven slots for each formation, in the squad's own order
// (GK, RB, CB, CB, LB, CDM, CM, CM, RW, ST, LW). x is measured from the
// middle of the pitch, and the table is mirrored for the other club.
export const FORMATIONS = {
  '4-3-3': [
    [-48, 0], [-28, 22], [-33, 8], [-33, -8], [-28, -22],
    [-19, 0], [-11, 15], [-9, -15],
    [6, 25], [13, 0], [6, -25]
  ],
  '4-4-2': [
    [-48, 0], [-29, 20], [-33, 7], [-33, -7], [-29, -20],
    [-14, 10], [-13, 22], [-13, -22],
    [-14, -10], [8, 6], [8, -6]
  ],
  '3-5-2': [
    [-48, 0], [-33, 15], [-34, 0], [-33, -15], [-15, 26],
    [-18, 0], [-15, 9], [-15, -9],
    [-15, -26], [8, 7], [8, -7]
  ]
};

// four clubs: the two he can play with and two rivals that only exist in the
// table, so a league means something. Their results are simulated.
const CLUBS = [
  { id: 'falcons', name: 'صقور الفيوم' },
  { id: 'lions', name: 'أسود الوادي' },
  { id: 'nile', name: 'نادي النيل' },
  { id: 'desert', name: 'صحراء سيناء' }
];

const KEY = 'uf3d.season';

function blankRow(id) { return { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }; }

function freshSeason() {
  return {
    league: {
      day: 0,
      rows: CLUBS.reduce((o, c) => { o[c.id] = blankRow(c.id); return o; }, {}),
      results: []
    },
    cup: { round: 'semi', done: false, won: false, log: [] }
  };
}

function loadSeason() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.league && s.cup) return s;
    }
  } catch (err) { /* a fresh season is fine */ }
  return freshSeason();
}
function saveSeason(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (err) {}
}

function simScore() {
  const r = Math.random();
  const g = (p) => (Math.random() < p ? 1 : 0) + (Math.random() < p * 0.45 ? 1 : 0) + (Math.random() < p * 0.18 ? 1 : 0);
  return r < 0.28 ? [g(0.5), g(0.5)] : [g(0.55), g(0.4)];
}

function applyResult(season, homeId, awayId, hg, ag) {
  const H = season.league.rows[homeId], A = season.league.rows[awayId];
  if (!H || !A) return;
  H.p++; A.p++;
  H.gf += hg; H.ga += ag;
  A.gf += ag; A.ga += hg;
  if (hg > ag) { H.w++; A.l++; H.pts += 3; }
  else if (hg < ag) { A.w++; H.l++; A.pts += 3; }
  else { H.d++; A.d++; H.pts++; A.pts++; }
}

const ORDER = (rows) => Object.values(rows).sort((a, b) =>
  b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);

// ---------------------------------------------------------------- the panels
function panel() {
  const old = document.getElementById('setup');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'setup';
  el.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:55', 'direction:rtl',
    'display:flex', 'flex-direction:column', 'align-items:center', 'justify-content:center',
    'gap:8px', 'padding:12px', 'background:rgba(6,12,22,.9)', 'backdrop-filter:blur(7px)',
    'font-family:inherit', 'color:#eaf2ff', 'overflow:auto'
  ].join(';');
  document.body.appendChild(el);
  return el;
}

function chip(label, on, color, size) {
  const b = document.createElement('button');
  b.textContent = label;
  const fs = size || 12.5;
  b.style.cssText = `font-family:inherit;font-weight:800;font-size:${fs}px;padding:8px 14px;border-radius:11px;cursor:pointer;
    border:1px solid ${on ? '#6ea0ff' : 'rgba(255,255,255,.16)'};
    background:${on ? 'linear-gradient(180deg,#2f6df0,#1c46a8)' : 'rgba(255,255,255,.05)'};
    color:${on ? '#fff' : '#b9cbe2'}${color ? `;box-shadow:inset 0 0 0 2px ${color}55` : ''}`;
  return b;
}

function bigButton(label, primary) {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = `font-family:inherit;font-weight:900;font-size:14px;padding:11px 24px;border-radius:12px;
    border:1px solid ${primary ? '#6ea0ff' : 'rgba(255,255,255,.22)'};
    background:${primary ? 'linear-gradient(180deg,#2f8bff,#1b46b0)' : 'rgba(255,255,255,.06)'};
    color:${primary ? '#fff' : '#cfe0f5'}`;
  return b;
}

function tableHtml(season) {
  const rows = ORDER(season.league.rows).map((r, i) => {
    const club = CLUBS.find((c) => c.id === r.id) || { name: r.id };
    const mine = r.id === season.userTeam;
    return `<tr style="${mine ? 'color:#9fd2ff;font-weight:900' : ''}">
      <td style="padding:3px 6px">${i + 1}</td>
      <td style="padding:3px 8px;text-align:right">${club.name}</td>
      <td style="padding:3px 6px">${r.p}</td>
      <td style="padding:3px 6px">${r.w}</td>
      <td style="padding:3px 6px">${r.d}</td>
      <td style="padding:3px 6px">${r.l}</td>
      <td style="padding:3px 6px">${r.gf}:${r.ga}</td>
      <td style="padding:3px 8px;font-weight:900">${r.pts}</td>
    </tr>`;
  }).join('');
  return `<table style="border-collapse:collapse;font-size:11.5px;direction:rtl">
    <tr style="color:#8ea4bf;font-size:10.5px">
      <td style="padding:2px 6px">#</td><td style="padding:2px 8px">الفريق</td>
      <td style="padding:2px 6px">ل</td><td style="padding:2px 6px">ف</td><td style="padding:2px 6px">ت</td>
      <td style="padding:2px 6px">خ</td><td style="padding:2px 6px">له:عليه</td><td style="padding:2px 8px">نقاط</td>
    </tr>${rows}</table>`;
}

// ---------------------------------------------------------------- the screen
export function openSetup({ teams, onStart, season, initialMode }) {
  const el = panel();
  const st = { mode: initialMode || 'quick', userTeam: season.userTeam || teams[0].id, formation: '4-3-3' };
  const S = season;

  el.innerHTML = `
    <div style="font-size:10.5px;letter-spacing:.24em;color:#8ea4bf">إعداد المباراة</div>
    <div style="font-size:16px;font-weight:900;margin-bottom:1px">ULTIMATE FOOTBALL 3D</div>
    <div id="stModes" style="display:flex;gap:7px;flex-wrap:wrap;justify-content:center"></div>
    <div id="stBody" style="display:flex;flex-direction:column;align-items:center;gap:6px"></div>
    <div id="stNote" style="font-size:11px;color:#9fd2ff;min-height:15px;text-align:center"></div>
    <div style="display:flex;gap:9px;margin-top:2px">
      <button id="stStart" style="font-family:inherit;font-weight:900;font-size:14px;padding:11px 26px;border-radius:12px;border:1px solid #6ea0ff;background:linear-gradient(180deg,#2f8bff,#1b46b0);color:#fff">ابدأ</button>
      <button id="stBack" style="font-family:inherit;font-weight:800;font-size:13px;padding:11px 20px;border-radius:12px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);color:#cfe0f5">رجوع</button>
    </div>
  `;

  function draw() {
    const modes = el.querySelector('#stModes');
    modes.innerHTML = '';
    MODES.forEach((m) => {
      const b = chip(m.label, st.mode === m.id);
      b.onclick = () => { st.mode = m.id; draw(); };
      modes.appendChild(b);
    });
    const body = el.querySelector('#stBody');
    body.innerHTML = '';
    const note = el.querySelector('#stNote');
    const startBtn = el.querySelector('#stStart');
    startBtn.style.display = '';

    if (st.mode === 'league') {
      note.textContent = 'الجولة ' + Math.min(S.league.day + 1, 6) + ' من ٦ · نتائج باقي الفرق محسوبة تلقائياً';
      const wrap = document.createElement('div');
      wrap.innerHTML = tableHtml({ league: S.league, userTeam: st.userTeam });
      body.appendChild(wrap);
      if (S.league.day >= 6) {
        const top = ORDER(S.league.rows)[0];
        const club = CLUBS.find((c) => c.id === top.id);
        startBtn.style.display = 'none';
        const msg = document.createElement('div');
        msg.style.cssText = 'font-size:12.5px;font-weight:900;color:#ffd35c';
        msg.textContent = 'الموسم خلص · البطل: ' + club.name;
        body.appendChild(msg);
        const again = bigButton('موسم جديد', true);
        again.onclick = () => { S.league = freshSeason().league; saveSeason(S); draw(); };
        body.appendChild(again);
      }
    } else if (st.mode === 'cup') {
      const c = S.cup;
      note.textContent = c.done
        ? (c.won ? 'كأس الأبطال في خزانتك' : 'خرجت من الكأس · تقدر تبدأ من جديد')
        : (c.round === 'semi' ? 'نصف النهائي · خصمك ' + clubName(c.semiOpp || 'lions') : 'النهائي · خصمك ' + clubName(c.finalOpp || 'nile'));
      const rowsHtml = [
        ['نصف النهائي', c.semiScore || '—'],
        ['النهائي', c.finalScore || '—']
      ].map(([k, v]) => `<div style="display:flex;gap:10px;justify-content:space-between;width:190px;font-size:12px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.08)"><span>${k}</span><span style="font-weight:900;color:#9fd2ff">${v}</span></div>`).join('');
      const wrap = document.createElement('div');
      wrap.innerHTML = rowsHtml;
      body.appendChild(wrap);
      if (c.done) {
        startBtn.style.display = 'none';
        const again = bigButton('كأس جديد', true);
        again.onclick = () => { S.cup = freshSeason().cup; saveSeason(S); draw(); };
        body.appendChild(again);
      }
    } else {
      note.textContent = (MODES.find((x) => x.id === st.mode) || {}).note || '';
      const tRow = document.createElement('div');
      tRow.style.cssText = 'display:flex;gap:7px';
      teams.forEach((t) => {
        const b = chip(t.nameAr, st.userTeam === t.id, t.color);
        b.onclick = () => { st.userTeam = t.id; draw(); };
        tRow.appendChild(b);
      });
      body.appendChild(tRow);
      const fRow = document.createElement('div');
      fRow.style.cssText = 'display:flex;gap:7px';
      Object.keys(FORMATIONS).forEach((f) => {
        const b = chip(f, st.formation === f);
        b.onclick = () => { st.formation = f; draw(); };
        fRow.appendChild(b);
      });
      body.appendChild(fRow);
    }
  }
  draw();

  function clubName(id) {
    const c = CLUBS.find((x) => x.id === id);
    return c ? c.name : id;
  }

  el.querySelector('#stStart').onclick = () => {
    S.userTeam = st.userTeam;
    let opts = { mode: st.mode, userTeam: st.userTeam, formation: st.formation };
    if (st.mode === 'league') {
      // his club against the other real club, home and away on alternate days
      const other = st.userTeam === 'falcons' ? 'lions' : 'falcons';
      opts.opponent = other;
      opts.home = S.league.day % 2 === 0;
    } else if (st.mode === 'cup') {
      if (S.cup.round === 'semi') {
        const opp = st.userTeam === 'falcons' ? 'lions' : 'falcons';
        S.cup.semiOpp = opp;
        opts.opponent = opp;
        opts.home = true;
      } else if (S.cup.round === 'final') {
        const opp = S.cup.finalOpp || 'nile';
        opts.opponent = opp;
        opts.home = true;
      }
    }
    el.remove();
    onStart(opts);
  };
  el.querySelector('#stBack').onclick = () => el.remove();
  return el;
}

// called when a league or cup match finishes
export function recordResult(season, opts, hg, ag) {
  const userGoals = opts.home ? hg : ag;
  const oppGoals = opts.home ? ag : hg;
  if (opts.mode === 'league') {
    const homeId = opts.home ? season.userTeam : opts.opponent;
    const awayId = opts.home ? opts.opponent : season.userTeam;
    applyResult(season, homeId, awayId, opts.home ? hg : ag, opts.home ? ag : hg);
    // the other fixture of the round
    const rest = CLUBS.map((c) => c.id).filter((id) => id !== 'falcons' && id !== 'lions');
    const [h, a] = simScore();
    applyResult(season, rest[0], rest[1], h, a);
    season.league.day++;
    season.league.results.push([homeId, awayId, opts.home ? hg : ag, opts.home ? ag : hg]);
  } else if (opts.mode === 'cup') {
    if (season.cup.round === 'semi') {
      season.cup.semiScore = userGoals + ' - ' + oppGoals;
      if (userGoals > oppGoals) {
        // the other real club wins its semi against a simulated rival
        season.cup.finalOpp = opts.opponent;
        season.cup.round = 'final';
      } else {
        season.cup.done = true;
        season.cup.won = false;
      }
    } else if (season.cup.round === 'final') {
      season.cup.finalScore = userGoals + ' - ' + oppGoals;
      season.cup.done = true;
      season.cup.won = userGoals > oppGoals;
    }
  }
  saveSeason(season);
  return season;
}

export function loadState() { return loadSeason(); }
export function saveState(s) { saveSeason(s); }
