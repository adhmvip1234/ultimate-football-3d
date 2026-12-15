// modes.js — the match setup screen: the mode, the club you control, and the
// formation. It builds its own panel so index.html does not have to change.
const MODES = [
  { id: 'quick', label: 'مباراة سريعة', note: 'شوطان · ٢٫٥ دقيقة لكل شوط' },
  { id: 'long', label: 'مباراة كاملة', note: 'شوطان · ٥ دقائق لكل شوط' },
  { id: 'training', label: 'تدريب', note: 'بدون وقت · من غير مدافعين' }
];

// the eleven slots for each formation, in the squad's own order
// (GK, RB, CB, CB, LB, CDM, CM, CM, RW, ST, LW). x is measured from the
// middle of the pitch, and the whole table is mirrored for the other club.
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

export function openSetup({ teams, onStart }) {
  const old = document.getElementById('setup');
  if (old) old.remove();

  const st = { mode: 'quick', userTeam: teams[0].id, formation: '4-3-3' };

  const el = document.createElement('div');
  el.id = 'setup';
  el.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:55', 'direction:rtl',
    'display:flex', 'flex-direction:column', 'align-items:center', 'justify-content:center',
    'gap:9px', 'padding:14px', 'background:rgba(6,12,22,.9)', 'backdrop-filter:blur(7px)',
    'font-family:inherit', 'color:#eaf2ff', 'overflow:auto'
  ].join(';');

  el.innerHTML = `
    <div style="font-size:11px;letter-spacing:.24em;color:#8ea4bf">إعداد المباراة</div>
    <div style="font-size:17px;font-weight:900;margin-bottom:2px">ULTIMATE FOOTBALL 3D</div>
    <div class="row" id="stModes" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"></div>
    <div style="font-size:11px;color:#8ea4bf;margin-top:4px">الفريق اللي تتحكم فيه</div>
    <div class="row" id="stTeams" style="display:flex;gap:8px"></div>
    <div style="font-size:11px;color:#8ea4bf;margin-top:4px">الخطة</div>
    <div class="row" id="stForms" style="display:flex;gap:8px"></div>
    <div id="stNote" style="font-size:11px;color:#9fd2ff;min-height:15px;text-align:center"></div>
    <div style="display:flex;gap:9px;margin-top:4px">
      <button id="stStart" style="font-family:inherit;font-weight:900;font-size:14px;padding:11px 26px;border-radius:12px;border:1px solid #6ea0ff;background:linear-gradient(180deg,#2f8bff,#1b46b0);color:#fff">ابدأ</button>
      <button id="stBack" style="font-family:inherit;font-weight:800;font-size:13px;padding:11px 20px;border-radius:12px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);color:#cfe0f5">رجوع</button>
    </div>
  `;
  document.body.appendChild(el);

  const chip = (label, on, color) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `font-family:inherit;font-weight:800;font-size:12.5px;padding:8px 14px;border-radius:11px;cursor:pointer;
      border:1px solid ${on ? '#6ea0ff' : 'rgba(255,255,255,.16)'};
      background:${on ? 'linear-gradient(180deg,#2f6df0,#1c46a8)' : 'rgba(255,255,255,.05)'};
      color:${on ? '#fff' : '#b9cbe2'}${color ? `;box-shadow:inset 0 0 0 2px ${color}55` : ''}`;
    return b;
  };

  function draw() {
    const modes = el.querySelector('#stModes');
    modes.innerHTML = '';
    MODES.forEach((m) => {
      const b = chip(m.label, st.mode === m.id);
      b.onclick = () => { st.mode = m.id; draw(); };
      modes.appendChild(b);
    });
    const tms = el.querySelector('#stTeams');
    tms.innerHTML = '';
    teams.forEach((t) => {
      const b = chip(t.nameAr, st.userTeam === t.id, t.color);
      b.onclick = () => { st.userTeam = t.id; draw(); };
      tms.appendChild(b);
    });
    const fm = el.querySelector('#stForms');
    fm.innerHTML = '';
    Object.keys(FORMATIONS).forEach((f) => {
      const b = chip(f, st.formation === f);
      b.onclick = () => { st.formation = f; draw(); };
      fm.appendChild(b);
    });
    const m = MODES.find((x) => x.id === st.mode);
    el.querySelector('#stNote').textContent = m ? m.note : '';
  }
  draw();

  el.querySelector('#stStart').onclick = () => {
    el.remove();
    onStart({ mode: st.mode, userTeam: st.userTeam, formation: st.formation });
  };
  el.querySelector('#stBack').onclick = () => el.remove();
  return el;
}
