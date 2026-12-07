'use strict';
const $ = s => document.querySelector(s), app = $('#app');
const KEY = 'feelings-forest-v2';
const S = {
  done: [],
  unlocked: [0],
  cur: 0,
  r: 0,
  busy: false,
  wrong: 0,
  scr: 'start',
  tk: 0,
  rewards: {}
};

try {
  const d = JSON.parse(localStorage.getItem(KEY) || '{}');
  S.done = d.done || [];
  S.unlocked = d.unlocked || [0];
  S.rewards = d.rewards || {};
  Snd.muted = !!d.muted;
} catch (e) {}

const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      done: S.done,
      unlocked: S.unlocked,
      rewards: S.rewards,
      muted: Snd.muted
    }));
  } catch (e) {}
};
const wait = (f, ms) => setTimeout(f, ms);

/* ===== مؤثرات صوتية خفيفة للألعاب الـ 2D (بدون ملفات خارجية) ===== */
const SFX = (() => {
  let ctx = null;
  function tone(freq, dur = 0.14, type = 'sine', vol = 0.12) {
    if (Snd.muted) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + dur);
    } catch (e) {}
  }
  return {
    good() { tone(523, 0.1, 'sine'); setTimeout(() => tone(659, 0.14, 'sine'), 70); },
    bad()  { tone(220, 0.18, 'triangle', 0.1); },
    pop()  { tone(440, 0.08, 'sine'); setTimeout(() => tone(587, 0.12, 'sine'), 60); },
    win()  { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'sine', 0.14), i * 100)); }
  };
})();

/* ===== بيانات المراحل ===== */
const M = { happy: 'سعيد', sad: 'حزين', angry: 'غاضب', scared: 'خايف', calm: 'هادي' };

const STAGES = [
  {
    name: 'اكتشف مشاعرك',
    key: 'stage-1',
    node: ['lion', 'happy'],
    reward: '🎨',
    rewardName: 'دفتر الرسم',
    rewardDesc: 'افتح صندوق الألوان وارسم شعورك النهاردة!',
    pos: [80, 38],
    rounds: [
      { c: ['lion'], audio: 'stage-1', opts: [{ m: 'happy', ok: 1 }, { m: 'sad' }, { m: 'angry' }] },
      { c: ['fox'], audio: 'stage-1-2', opts: [{ m: 'angry' }, { m: 'happy' }, { m: 'sad', ok: 1 }] },
      { c: ['elephant'], audio: 'stage-1-3', opts: [{ m: 'angry', ok: 1 }, { m: 'happy' }, { m: 'sad' }] },
      { c: ['bear'], audio: 'stage-1-4', opts: [{ m: 'sad' }, { m: 'happy' }, { m: 'scared', ok: 1 }] }
    ]
  },
  {
    name: 'هدوء فلفول',
    key: 'stage-2',
    node: ['elephant', 'calm'],
    reward: '🫧',
    rewardName: 'صائد فقاعات الهدوء',
    rewardDesc: 'لعبة 2D: حرّك فلفول واجمع فقاعات الهدوء وابعد عن غيوم الغضب!',
    pos: [62, 40],
    after: 'breath',
    rounds: [{
      c: ['elephant', 'angry'],
      opts: [{ ico: '😮‍💨', label: 'نفس هادي', ok: 1 }, { ico: '📢', label: 'نصرخ' }, { ico: '🧸', label: 'نرمي اللعبة' }]
    }]
  },
  {
    name: 'ساعد فلفل',
    key: 'stage-3',
    node: ['fox', 'happy'],
    reward: '🏗️',
    rewardName: 'برج الصداقة',
    rewardDesc: 'لعبة 2D: نزّل المكعبات في الوقت الصح وابني أعلى برج لفلفل!',
    pos: [43, 42],
    after: 'blocks',
    rounds: [{
      c: ['fox', 'sad'],
      opts: [{ ico: '🤗', label: 'نواسيه', ok: 1 }, { ico: '🧱', label: 'نبني معاه', ok: 1 }, { ico: '😜', label: 'نسخر منه' }]
    }]
  },
  {
    name: 'الشجاع توتو',
    key: 'stage-4',
    node: ['bear', 'calm'],
    reward: '🔦',
    rewardName: 'كشاف الشجاعة',
    rewardDesc: 'لعبة 2D: نوّر الغابة بالليل واكتشف إنها مليانة أصحاب لطاف!',
    pos: [25, 44],
    after: 'brave',
    rounds: [{
      c: ['bear', 'scared'],
      opts: [{ ico: '🧑', label: 'نروح لحد كبير', ok: 1 }, { ico: '📦', label: 'نستخبى' }, { ico: '🚶', label: 'نمشي لوحدنا' }]
    }]
  }
];

/* ===== بيانات المكافآت التفاعلية ===== */
const REWARD_ACTIVITIES = {
  0: { type: 'sketch', title: '🎨 دفتر الرسم — ارسم شعورك!', icon: '🎨' },
  1: { type: 'calm-bubbles', title: '🫧 لعبة صائد فقاعات الهدوء', icon: '🫧' },
  2: { type: 'tower-stack', title: '🏗️ لعبة برج الصداقة', icon: '🏗️' },
  3: { type: 'brave-light', title: '🔦 لعبة كشاف الشجاعة', icon: '🔦' }
};

/* ===== أدوات الواجهة ===== */
function show(html, name) {
  S.tk++;
  S.scr = name;
  app.innerHTML = `<section class="screen ${name}">${html}</section>`;
  hud();
}

function hud() {
  $('#hud').hidden = S.scr === 'start' || S.scr === 'reward' || S.scr === 'win';
  $('#stars').innerHTML = STAGES.map((_, i) => `<span class="st${S.done.includes(i) ? ' on' : ''}">⭐</span>`).join('');
  $('#fill').style.width = (S.done.length / STAGES.length * 100) + '%';
  $('#bMute').textContent = Snd.muted ? '🔕' : '🔔';
  $('#mMute').textContent = Snd.muted ? 'تشغيل الصوت' : 'كتم الصوت';
}

/* ===== شاشة البداية ===== */
function start() {
  show(`<div class="sign big">عالم المشاعر<small>رحلة في الغابة السعيدة</small></div>
  <div class="row">${['lion', 'elephant', 'fox', 'bear'].map(k => `<div class="pal">${char(k, 'happy')}</div>`).join('')}</div>
  <div class="bubble">${TXT.welcome}</div>
  <div class="row"><button class="hb big" id="hear">🔊</button><button class="btn" id="go">يلا نبدأ!</button></div>`, 'start');
  $('#hear').onclick = () => Snd.say('welcome');
  $('#go').onclick = map;
  Snd.say('welcome');
}

/* ===== خريطة الغابة ===== */
function map() {
  const nxt = STAGES.findIndex((_, i) => !S.done.includes(i));
  const nodesHtml = STAGES.map((s, i) => {
    const isDone = S.done.includes(i);
    const isUnlocked = S.unlocked.includes(i);
    const isNext = i === nxt && !isDone;
    const lockClass = isUnlocked ? '' : ' locked';
    const nextClass = isNext ? ' next' : '';
    const doneClass = isDone ? ' done' : '';

    return `<button class="node${lockClass}${nextClass}${doneClass}" data-i="${i}" style="left:${s.pos[0]}%;top:${s.pos[1]}%" ${!isUnlocked ? 'disabled' : ''}>
      ${char(s.node[0], s.node[1])}
      <b>${i + 1}</b>
      ${isDone ? '<em>✅</em>' : (!isUnlocked ? '<em class="lock-icon">🔒</em>' : '')}
      <span>${s.name}</span>
    </button>`;
  }).join('');

  /* شريط المكافآت المفتوحة للعب في أي وقت */
  const rewardDock = S.done.length ? `
    <div class="reward-dock">
      <span class="dock-title">🎁 ألعابك المفتوحة:</span>
      ${S.done.map(i => `<button class="dock-btn" data-r="${i}" title="${STAGES[i].rewardName}">${STAGES[i].reward} ${STAGES[i].rewardName}</button>`).join('')}
    </div>` : '';

  show(`<div class="sign">خريطة الغابة</div>
  <div class="map">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M50 82 C20 76 20 62 28 58 S80 56 68 40 S30 36 40 18" fill="none" stroke="#e9c58b" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:34px"/></svg>
    ${nodesHtml}
  </div>
  ${rewardDock}`, 'map');

  app.querySelectorAll('.node:not(.locked)').forEach(b => b.onclick = () => stage(+b.dataset.i));
  app.querySelectorAll('.dock-btn').forEach(b => b.onclick = () => openRewardActivity(+b.dataset.r));
}

/* ===== المراحل ===== */
function stage(i) {
  if (!S.unlocked.includes(i)) return;
  S.cur = i;
  S.r = 0;
  round();
}

function round() {
  const st = STAGES[S.cur], r = st.rounds[S.r];
  S.busy = false;
  S.wrong = 0;
  const key = r.audio || st.key;

  show(`<div class="sign">${st.name}</div>
  <div class="row"><div class="actor" id="actor">${char(...r.c)}</div>
  <div class="bubble" id="bub">${TXT[key]}<button class="hb" id="hint" title="تلميح">💡</button></div></div>
  <div class="opts">${r.opts.map((o, n) => `<button class="opt" data-n="${n}">${o.m ? char(r.c[0], o.m, 110) : `<span class="ico">${o.ico}</span>`}<b>${o.m ? M[o.m] : o.label}</b></button>`).join('')}</div>`, 'stage');

  app.querySelectorAll('.opt').forEach(b => b.onclick = () => pick(+b.dataset.n, b));
  $('#hint').onclick = hint;
  Snd.say(key);
}

function hint() {
  const r = STAGES[S.cur].rounds[S.r];
  const b = app.querySelectorAll('.opt')[r.opts.findIndex(o => o.ok)];
  if (b) {
    b.classList.add('hint');
    wait(() => b.classList.remove('hint'), 2500);
  }
}

function pick(n, btn) {
  if (S.busy) return;
  S.busy = true;
  const st = STAGES[S.cur], r = st.rounds[S.r], o = r.opts[n];
  if (!o.ok) {
    btn.classList.add('shake');
    Snd.say('try-again');
    S.wrong++;
    wait(() => { btn.classList.remove('shake'); S.busy = false; }, 900);
    if (S.wrong >= 4) wait(hint, 1000);
    return;
  }
  btn.classList.add('good');
  Snd.say('correct');
  $('#actor').classList.add('cheer');
  const tk = S.tk;
  wait(() => {
    if (tk !== S.tk) return;
    if (st.after) return ({ breath, blocks, brave })[st.after]();
    if (++S.r < st.rounds.length) round(); else finish();
  }, 6000);
}

function breath() {
  show(`<div class="sign">نتنفس مع فلفول</div><div class="row"><div class="actor">${char('elephant', 'angry')}</div>
  <div class="bubble" id="word">${TXT.breathing}</div></div>
  <div class="orb" id="orb">🌸</div>
  <div class="row"><button class="btn small" id="skip">تخطّي ⏭️</button><button class="btn small ok" id="adult">أنادي حد كبير 🧑</button></div>`, 'breath');
  Snd.say('breathing');
  const tk = S.tk, orb = $('#orb'), word = $('#word'), act = app.querySelector('.actor');
  let n = 0;
  const step = () => {
    if (tk !== S.tk) return;
    if (n >= 3) { act.innerHTML = char('elephant', 'calm'); word.textContent = 'برافو! فلفول بقى هادي'; return wait(() => tk === S.tk && finish(), 2200); }
    word.textContent = 'شهيق... 🌬️'; orb.style.transform = 'scale(1.9)';
    wait(() => { if (tk !== S.tk) return; word.textContent = 'زفير... 💨'; orb.style.transform = 'scale(1)'; n++; wait(step, 4000); }, 4000);
  };
  wait(step, 3500);
  $('#skip').onclick = () => { act.innerHTML = char('elephant', 'calm'); finish(); };
  $('#adult').onclick = () => { $('#adult').disabled = true; word.textContent = 'قول لماما أو بابا أو المدرّسة: أنا متضايق'; act.innerHTML = char('elephant', 'calm'); wait(() => tk === S.tk && finish(), 3000); };
}

function blocks() {
  const cols = ['#ff6b6b', '#ffd93b', '#4cc9f0', '#80ed99', '#c77dff'];
  show(`<div class="sign">نبني البرج تاني</div><div class="row"><div class="actor" id="actor">${char('fox', 'sad')}</div>
  <div class="tower">${cols.map((c, i) => `<i class="blk" style="background:${c};animation-delay:${i * .7}s"></i>`).join('')}</div></div>
  <div class="bubble">${TXT.blocks}</div>`, 'blocks');
  Snd.say('blocks');
  const tk = S.tk;
  wait(() => { if (tk === S.tk) { $('#actor').innerHTML = char('fox', 'happy'); $('#actor').classList.add('cheer'); } }, 3800);
  wait(() => tk === S.tk && finish(), 6500);
}

function brave() {
  show(`<div class="sign">الشجاع توتو</div><div class="row"><div class="actor" id="actor">${char('bear', 'calm')}</div><div class="adult">${adult()}</div></div>
  <div class="bubble">طلب المساعدة تصرف شجاع! 💪 قول لحد كبير بتثق فيه لو خايف.</div>`, 'brave');
  Snd.say('brave');
  const tk = S.tk;
  wait(() => tk === S.tk && finish(), 9000);
}

/* ===== مكافأة وفوز ===== */
function finish() {
  const i = S.cur, st = STAGES[i], first = !S.done.includes(i);
  if (first) {
    S.done.push(i);
    const nextIdx = i + 1;
    if (nextIdx < STAGES.length && !S.unlocked.includes(nextIdx)) {
      S.unlocked.push(nextIdx);
    }
    S.rewards[i] = { unlocked: true, timestamp: Date.now() };
    save();
  }

  show(`<div class="sign">${first ? 'نجمة جديدة!' : 'برافو تاني!'}</div>
  <div class="prize"><span class="bigstar">⭐</span><span class="gift">${st.reward}</span></div>
  <div class="bubble">${first ? `فتحت: ${st.rewardName} — ${st.rewardDesc}` : `تقدر تلعب ${st.rewardName} تاني دلوقتي!`}</div>
  <div class="row">
    <button class="btn" id="playReward">العب المكافأة! 🎁</button>
    <button class="btn ok small" id="nx">${S.done.length === STAGES.length ? 'الاحتفال النهائي 🎉' : 'الخريطة 🗺️'}</button>
  </div>`, 'reward');

  Snd.say('reward');
  $('#playReward').onclick = () => openRewardActivity(i);
  $('#nx').onclick = () => S.done.length === STAGES.length ? win() : map();
}

function openRewardActivity(stageIndex) {
  const activity = REWARD_ACTIVITIES[stageIndex];
  if (!activity) { map(); return; }

  let html = '';
  switch (activity.type) {
    case 'sketch': html = getSketchPadHTML(); break;
    case 'calm-bubbles': html = getCalmBubblesHTML(); break;
    case 'tower-stack': html = getTowerStackHTML(); break;
    case 'brave-light': html = getBraveLightHTML(); break;
  }

  show(`<div class="sign">${activity.title}</div>${html}
  <div class="row"><button class="btn small" id="backToMap">العودة للخريطة 🗺️</button></div>`, `reward-${activity.type}`);

  initRewardActivity(activity.type);
  $('#backToMap').onclick = () => { Snd.stop(); map(); };
}

function initRewardActivity(type) {
  switch (type) {
    case 'sketch': initSketchPad(); break;
    case 'calm-bubbles': initCalmBubbles(); break;
    case 'tower-stack': initTowerStack(); break;
    case 'brave-light': initBraveLight(); break;
  }
}

/* =====================================================================
   المكافأة 1: 🎨 دفتر الرسم (Sketch Pad)
   ===================================================================== */
function getSketchPadHTML() {
  return `
  <div class="sketch-container">
    <div class="sketch-toolbar">
      <div class="color-palette" id="colorPalette"></div>
      <div class="tool-buttons">
        <button class="tool-btn active" data-tool="brush" title="فرشاة">🖌️</button>
        <button class="tool-btn" data-tool="eraser" title="ممحاة">🧽</button>
        <button class="tool-btn" data-tool="clear" title="مسح الكل">🗑️</button>
        <button class="tool-btn" data-tool="save" title="حفظ الرسم">💾</button>
      </div>
      <div class="brush-size">
        <label>الحجم: <span id="sizeValue">6</span></label>
        <input type="range" id="brushSize" min="2" max="30" value="6">
      </div>
    </div>
    <canvas id="sketchCanvas" class="sketch-canvas"></canvas>
  </div>`;
}

function initSketchPad() {
  const tk = S.tk;
  const canvas = $('#sketchCanvas');
  const ctx = canvas.getContext('2d');
  const container = canvas.parentElement;

  let strokes = [];
  let currentStroke = null;
  let isDrawing = false;
  let currentTool = 'brush';
  let currentColor = '#ff0000';
  let currentSize = 6;

  function resizeCanvas() {
    if (tk !== S.tk) { window.removeEventListener('resize', resizeCanvas); return; }
    const rect = container.getBoundingClientRect();
    const toolbarH = container.querySelector('.sketch-toolbar').offsetHeight || 70;
    const h = Math.max(200, rect.height - toolbarH);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = h * dpr;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redrawCanvas();
  }

  const colors = [
    '#ff0000', '#ff7f00', '#ffd93b', '#2ecc71', '#00bcd4', '#2196f3',
    '#9c27b0', '#ff69b4', '#8b4513', '#222222', '#ffffff'
  ];

  const palette = $('#colorPalette');
  colors.forEach((color, i) => {
    const btn = document.createElement('button');
    btn.className = 'color-btn' + (i === 0 ? ' active' : '');
    btn.style.background = color;
    btn.dataset.color = color;
    btn.onclick = () => {
      palette.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentColor = color;
      currentTool = color === '#ffffff' ? 'eraser' : 'brush';
      updateToolButtons();
    };
    palette.appendChild(btn);
  });

  function updateToolButtons() {
    app.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    const toolBtn = app.querySelector(`.tool-btn[data-tool="${currentTool}"]`);
    if (toolBtn) toolBtn.classList.add('active');
  }

  app.querySelectorAll('.tool-btn').forEach(btn => {
    btn.onclick = () => {
      const tool = btn.dataset.tool;
      if (tool === 'clear') {
        if (confirm('مسح الرسم بالكامل؟')) { strokes = []; saveSketchToStorage(); redrawCanvas(); }
      } else if (tool === 'save') {
        try {
          const link = document.createElement('a');
          link.download = 'feelings-drawing.png';
          link.href = canvas.toDataURL('image/png');
          link.click();
        } catch (e) {}
      } else {
        currentTool = tool;
        if (tool === 'eraser') currentColor = '#ffffff';
        else if (currentColor === '#ffffff') currentColor = '#ff0000';
        updateToolButtons();
      }
    };
  });

  $('#brushSize').oninput = e => {
    currentSize = +e.target.value;
    $('#sizeValue').textContent = currentSize;
  };

  function redrawCanvas() {
    const w = parseFloat(canvas.style.width) || canvas.width;
    const h = parseFloat(canvas.style.height) || canvas.height;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    strokes.forEach(drawStroke);
    if (currentStroke) drawStroke(currentStroke);
  }

  function drawStroke(s) {
    if (s.points.length < 2) return;
    ctx.beginPath();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(s.points[0].x, s.points[0].y);
    for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i].x, s.points[i].y);
    ctx.stroke();
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: cx - rect.left, y: cy - rect.top };
  }

  const startDraw = e => {
    isDrawing = true;
    const p = getPos(e);
    currentStroke = { color: currentColor, size: currentSize, points: [p] };
  };
  const moveDraw = e => {
    if (!isDrawing || !currentStroke) return;
    const p = getPos(e);
    const pts = currentStroke.points;
    pts.push(p);
    ctx.beginPath();
    ctx.strokeStyle = currentStroke.color;
    ctx.lineWidth = currentStroke.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };
  const endDraw = () => {
    if (isDrawing && currentStroke && currentStroke.points.length > 1) {
      strokes.push(currentStroke);
      saveSketchToStorage();
    }
    isDrawing = false;
    currentStroke = null;
  };

  canvas.onmousedown = startDraw;
  canvas.onmousemove = moveDraw;
  canvas.onmouseup = endDraw;
  canvas.onmouseleave = endDraw;
  canvas.ontouchstart = e => { e.preventDefault(); startDraw(e); };
  canvas.ontouchmove = e => { e.preventDefault(); moveDraw(e); };
  canvas.ontouchend = endDraw;

  function saveSketchToStorage() {
    try { localStorage.setItem('feelings-forest-sketch', JSON.stringify(strokes)); } catch (e) {}
  }
  try {
    const saved = localStorage.getItem('feelings-forest-sketch');
    if (saved) strokes = JSON.parse(saved);
  } catch (e) {}

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
}

/* =====================================================================
   المكافأة 2: 🫧 لعبة 2D — صائد فقاعات الهدوء (Calm Bubbles Catcher)
   ===================================================================== */
function getCalmBubblesHTML() {
  return `
  <div class="mini2d-wrap">
    <div class="mini2d-bar">
      <span>🫧 الهدوء: <b id="cbScore">0</b> / 12</span>
      <span id="cbMsg">حرّك فلفول واجمع الفقاعات وابعد عن الغيوم!</span>
      <button class="btn small ok" id="cbRestart" hidden>العب تاني 🔄</button>
    </div>
    <canvas id="cbCanvas" class="mini2d-canvas" width="640" height="360"></canvas>
  </div>`;
}

function initCalmBubbles() {
  const tk = S.tk;
  const canvas = $('#cbCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const GOAL = 12;

  let score = 0, won = false, shake = 0, spawnT = 0;
  let player = { x: W / 2, y: H - 46, r: 34, targetX: W / 2 };
  let items = [], parts = [], floats = [];
  let keys = { left: false, right: false };

  const goodIcons = ['🫧', '🌸', '⭐', '🦋'];
  const badIcons = ['⛈️', '⚡'];

  function reset() {
    score = 0; won = false; shake = 0; spawnT = 0;
    items = []; parts = []; floats = [];
    player.x = player.targetX = W / 2;
    $('#cbScore').textContent = '0';
    $('#cbMsg').textContent = 'حرّك فلفول واجمع الفقاعات وابعد عن الغيوم!';
    $('#cbRestart').hidden = true;
  }

  $('#cbRestart').onclick = reset;

  function setTargetFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const x = ((cx - rect.left) / rect.width) * W;
    player.targetX = Math.max(40, Math.min(W - 40, x));
  }

  canvas.addEventListener('mousemove', setTargetFromEvent);
  canvas.addEventListener('touchstart', e => { e.preventDefault(); setTargetFromEvent(e); }, { passive: false });
  canvas.addEventListener('touchmove', e => { e.preventDefault(); setTargetFromEvent(e); }, { passive: false });

  const onKeyDown = e => {
    if (tk !== S.tk) return;
    if (e.key === 'ArrowLeft') keys.left = true;
    if (e.key === 'ArrowRight') keys.right = true;
  };
  const onKeyUp = e => {
    if (e.key === 'ArrowLeft') keys.left = false;
    if (e.key === 'ArrowRight') keys.right = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function burst(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.5 + Math.random() * 3;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color });
    }
  }

  function loop() {
    if (tk !== S.tk) {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      return;
    }

    // حركة اللاعب
    if (keys.left) player.targetX = Math.max(40, player.targetX - 7);
    if (keys.right) player.targetX = Math.min(W - 40, player.targetX + 7);
    player.x += (player.targetX - player.x) * 0.22;

    // توليد العناصر
    if (!won) {
      spawnT++;
      if (spawnT >= 42) {
        spawnT = 0;
        const isBad = Math.random() < 0.28;
        items.push({
          x: 40 + Math.random() * (W - 80),
          y: -25,
          vy: 2.1 + Math.random() * 1.6,
          vx: (Math.random() - 0.5) * 0.8,
          bad: isBad,
          ico: isBad ? badIcons[Math.floor(Math.random() * badIcons.length)]
                     : goodIcons[Math.floor(Math.random() * goodIcons.length)],
          r: 22
        });
      }
    }

    // تحديث العناصر والتصادم
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.y += it.vy;
      it.x += it.vx;
      if (it.x < 25 || it.x > W - 25) it.vx *= -1;

      const dist = Math.hypot(it.x - player.x, it.y - player.y);
      if (!won && dist < player.r + it.r - 4) {
        if (it.bad) {
          score = Math.max(0, score - 1);
          shake = 12;
          SFX.bad();
          burst(it.x, it.y, '#ff6b6b');
          floats.push({ x: player.x, y: player.y - 35, txt: 'خد نفس هادي! 😮‍💨', color: '#d32f2f', life: 1 });
          $('#cbMsg').textContent = 'اووبس! خد نفس هادي وابعد عن الغيوم 😮‍💨';
        } else {
          score++;
          SFX.good();
          burst(it.x, it.y, '#4cc9f0');
          floats.push({ x: player.x, y: player.y - 35, txt: '+1 ✨', color: '#2e7d32', life: 1 });
          $('#cbMsg').textContent = 'برافو! فلفول بيهدى أكتر 🫧';
          if (score >= GOAL) {
            won = true;
            SFX.win();
            burst(W / 2, H / 2, '#ffd93b');
            burst(W / 3, H / 2, '#4cd964');
            burst(W * 2 / 3, H / 2, '#ff69b4');
            $('#cbMsg').textContent = '🎉 عاش يا بطل! فلفول بقى هادي وسعيد جدًا!';
            $('#cbRestart').hidden = false;
          }
        }
        $('#cbScore').textContent = score;
        items.splice(i, 1);
        continue;
      }
      if (it.y > H + 40) items.splice(i, 1);
    }

    // الرسم
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      shake *= 0.85;
      if (shake < 0.5) shake = 0;
    }

    // خلفية سماء وعشب
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#c8f0ff');
    grad.addColorStop(0.78, '#e8f9ff');
    grad.addColorStop(0.79, '#76d275');
    grad.addColorStop(1, '#4caf50');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // شريط التقدم داخل اللعبة
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(20, 14, W - 40, 12);
    ctx.fillStyle = '#34b84a';
    ctx.fillRect(20, 14, (W - 40) * Math.min(1, score / GOAL), 12);

    // رسم العناصر المتساقطة
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    items.forEach(it => {
      ctx.beginPath();
      ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
      ctx.fillStyle = it.bad ? 'rgba(255,107,107,0.28)' : 'rgba(255,255,255,0.55)';
      ctx.fill();
      ctx.font = '30px Segoe UI Emoji, sans-serif';
      ctx.fillText(it.ico, it.x, it.y + 2);
    });

    // رسم فلفول اللاعب
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fillStyle = won ? 'rgba(255, 217, 59, 0.45)' : 'rgba(255, 255, 255, 0.65)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = won ? '#ff9800' : '#4cc9f0';
    ctx.stroke();
    ctx.font = '46px Segoe UI Emoji, sans-serif';
    ctx.fillText('🐘', player.x, player.y + 4);

    // جزيئات الاحتفال
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy; p.life -= 0.03;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // النصوص الطائرة
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.y -= 1.2; f.life -= 0.02;
      if (f.life <= 0) { floats.splice(i, 1); continue; }
      ctx.globalAlpha = f.life;
      ctx.fillStyle = f.color;
      ctx.font = 'bold 18px Tahoma, sans-serif';
      ctx.fillText(f.txt, f.x, f.y);
      ctx.globalAlpha = 1;
    }

    if (won) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillRect(W / 2 - 190, H / 2 - 50, 380, 90);
      ctx.strokeStyle = '#ff8a1f';
      ctx.lineWidth = 4;
      ctx.strokeRect(W / 2 - 190, H / 2 - 50, 380, 90);
      ctx.fillStyle = '#3b2a14';
      ctx.font = 'bold 24px Tahoma, sans-serif';
      ctx.fillText('🎉 برافو! فلفول بقى هادي! 🐘', W / 2, H / 2 - 12);
      ctx.font = '16px Tahoma, sans-serif';
      ctx.fillText('الهدوء والتنفس بيساعدونا دايمًا 💚', W / 2, H / 2 + 20);
    }

    ctx.restore();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

/* =====================================================================
   المكافأة 3: 🏗️ لعبة 2D — برج الصداقة (Tower Stacker)
   ===================================================================== */
function getTowerStackHTML() {
  return `
  <div class="mini2d-wrap">
    <div class="mini2d-bar">
      <span>🧱 الأدوار: <b id="tsScore">0</b> / 8</span>
      <span id="tsMsg">اضغط على الشاشة أو المسطرة عشان تنزّل المكعب فوق البرج!</span>
      <button class="btn small ok" id="tsRestart" hidden>ابني تاني 🔄</button>
    </div>
    <canvas id="tsCanvas" class="mini2d-canvas" width="640" height="360"></canvas>
  </div>`;
}

function initTowerStack() {
  const tk = S.tk;
  const canvas = $('#tsCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const GOAL = 8;
  const COLORS = ['#ff6b6b', '#ffd93b', '#4cc9f0', '#80ed99', '#c77dff', '#ff9f43', '#f368e0', '#00d2d3'];

  let stack = [], mover = null, falling = null, parts = [];
  let score = 0, won = false, camY = 0, targetCamY = 0, cheerT = 0;

  function spawnMover() {
    const top = stack[stack.length - 1];
    const w = Math.max(78, top.w);
    const speed = 2.4 + score * 0.25;
    mover = {
      x: 120,
      y: top.y - 130,
      w: w,
      h: 28,
      vx: speed,
      color: COLORS[score % COLORS.length],
      dropping: false,
      vy: 0
    };
  }

  function reset() {
    score = 0; won = false; camY = 0; targetCamY = 0; cheerT = 0;
    falling = null; parts = [];
    stack = [{ x: W / 2 - 90, y: H - 48, w: 180, h: 28, color: '#a8712f' }];
    spawnMover();
    $('#tsScore').textContent = '0';
    $('#tsMsg').textContent = 'اضغط على الشاشة أو المسطرة عشان تنزّل المكعب!';
    $('#tsRestart').hidden = true;
  }

  $('#tsRestart').onclick = reset;

  function dropBlock() {
    if (won || !mover || mover.dropping) return;
    mover.dropping = true;
    mover.vy = 7;
    SFX.pop();
  }

  canvas.addEventListener('mousedown', dropBlock);
  canvas.addEventListener('touchstart', e => { e.preventDefault(); dropBlock(); }, { passive: false });

  const onKey = e => {
    if (tk !== S.tk) return;
    if (e.code === 'Space' || e.key === 'ArrowDown') { e.preventDefault(); dropBlock(); }
  };
  window.addEventListener('keydown', onKey);

  function burst(x, y, color) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 3;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color });
    }
  }

  reset();

  function loop() {
    if (tk !== S.tk) {
      window.removeEventListener('keydown', onKey);
      return;
    }

    camY += (targetCamY - camY) * 0.1;
    if (cheerT > 0) cheerT--;

    // تحديث المكعب المتحرك
    if (mover && !won) {
      if (!mover.dropping) {
        mover.x += mover.vx;
        if (mover.x < 70 || mover.x + mover.w > W - 70) mover.vx *= -1;
      } else {
        mover.y += mover.vy;
        mover.vy += 0.65;
        const top = stack[stack.length - 1];
        if (mover.y + mover.h >= top.y) {
          const overlapL = Math.max(mover.x, top.x);
          const overlapR = Math.min(mover.x + mover.w, top.x + top.w);
          const overlap = overlapR - overlapL;

          if (overlap >= mover.w * 0.25) {
            // نجاح في وضع المكعب
            const newW = Math.max(76, overlap);
            const newX = overlapL;
            const placed = { x: newX, y: top.y - mover.h, w: newW, h: mover.h, color: mover.color };
            stack.push(placed);
            score++;
            cheerT = 35;
            SFX.good();
            burst(newX + newW / 2, placed.y, placed.color);
            $('#tsScore').textContent = score;

            if (score >= 4) targetCamY = (score - 3) * 28;

            if (score >= GOAL) {
              won = true;
              mover = null;
              SFX.win();
              $('#tsMsg').textContent = '🏰 عاش يا مهندس! بنيت أحلى برج لفلفل!';
              $('#tsRestart').hidden = false;
            } else {
              $('#tsMsg').textContent = 'برافو! كمل وابني أعلى 🧱';
              spawnMover();
            }
          } else {
            // وقع برا البرج — تشجيع بدون خسارة البرج
            falling = { ...mover, rot: 0 };
            SFX.bad();
            $('#tsMsg').textContent = 'قربت جدًا! حاول تاني يا بطل 💪';
            spawnMover();
          }
        }
      }
    }

    if (falling) {
      falling.y += 8;
      falling.rot += 0.12;
      if (falling.y > H + 100) falling = null;
    }

    // الرسم
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#9be2ff');
    grad.addColorStop(0.85, '#e8f7ff');
    grad.addColorStop(0.86, '#76d275');
    grad.addColorStop(1, '#4caf50');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(0, camY);

    // فلفل بيشجع على الجنب
    ctx.font = '50px Segoe UI Emoji, sans-serif';
    ctx.textAlign = 'center';
    const jumpOffset = cheerT > 0 ? Math.abs(Math.sin(cheerT * 0.3)) * 18 : 0;
    ctx.fillText('🦊', 85, H - 45 - jumpOffset);

    // رسم البرج
    stack.forEach((b, idx) => {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      // لمعة خفيفة
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(b.x + 4, b.y + 3, b.w - 8, 6);
      if (idx === stack.length - 1 && won) {
        ctx.font = '32px Segoe UI Emoji, sans-serif';
        ctx.fillText('🚩', b.x + b.w / 2, b.y - 16);
      }
    });

    // رسم المكعب المتعلق
    if (mover) {
      if (!mover.dropping) {
        ctx.strokeStyle = '#6d4c41';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(mover.x + mover.w / 2, mover.y - 250);
        ctx.lineTo(mover.x + mover.w / 2, mover.y);
        ctx.stroke();
      }
      ctx.fillStyle = mover.color;
      ctx.fillRect(mover.x, mover.y, mover.w, mover.h);
      ctx.strokeStyle = '#3b2a14';
      ctx.lineWidth = 2;
      ctx.strokeRect(mover.x, mover.y, mover.w, mover.h);
    }

    // المكعب اللي وقع
    if (falling) {
      ctx.save();
      ctx.translate(falling.x + falling.w / 2, falling.y + falling.h / 2);
      ctx.rotate(falling.rot);
      ctx.fillStyle = falling.color;
      ctx.fillRect(-falling.w / 2, -falling.h / 2, falling.w, falling.h);
      ctx.restore();
    }

    // الجزيئات
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy; p.life -= 0.03;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    if (won) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(W / 2 - 190, 30, 380, 82);
      ctx.strokeStyle = '#4cd964';
      ctx.lineWidth = 4;
      ctx.strokeRect(W / 2 - 190, 30, 380, 82);
      ctx.fillStyle = '#3b2a14';
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px Tahoma, sans-serif';
      ctx.fillText('🎉 برافو! بنيت برج الصداقة! 🦊', W / 2, 62);
      ctx.font = '15px Tahoma, sans-serif';
      ctx.fillText('المساعدة والتعاون بيخلوا كل حاجة أجمل 💚', W / 2, 90);
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

/* =====================================================================
   المكافأة 4: 🔦 لعبة 2D — كشاف الشجاعة (Brave Flashlight)
   ===================================================================== */
function getBraveLightHTML() {
  return `
  <div class="mini2d-wrap">
    <div class="mini2d-bar">
      <span>🔦 الأصحاب: <b id="blScore">0</b> / 6</span>
      <span id="blMsg">حرّك الكشاف في الغابة واكتشف مين مستخبي في الضلمة!</span>
      <button class="btn small ok" id="blRestart" hidden>العب تاني 🔄</button>
    </div>
    <canvas id="blCanvas" class="mini2d-canvas" width="640" height="360"></canvas>
  </div>`;
}

function initBraveLight() {
  const tk = S.tk;
  const canvas = $('#blCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  // طبقة الظلام لعمل تأثير الكشاف الحقيقي
  const darkCanvas = document.createElement('canvas');
  darkCanvas.width = W; darkCanvas.height = H;
  const dctx = darkCanvas.getContext('2d');

  const FRIENDS_DATA = [
    { x: 110, y: 110, ico: '🦉', msg: 'بومة لطيفة بتقولك تصبح على خير! 🦉' },
    { x: 520, y: 105, ico: '✨', msg: 'فراشات مضيئة بتنور السما! ✨' },
    { x: 170, y: 270, ico: '🐰', msg: 'أرنوب صغير بيلعب في العشب! 🐰' },
    { x: 330, y: 185, ico: '🧸', msg: 'دبدوب توتو الحلو! 🧸' },
    { x: 480, y: 265, ico: '🦌', msg: 'غزالة هادية وجميلة! 🦌' },
    { x: 320, y: 300, ico: '🧑', msg: 'ماما وبابا دايمًا جنبك وبيحموك! ❤️' }
  ];

  let friends = [], light = { x: W / 2, y: H / 2 }, foundCount = 0, won = false;
  let stars = Array.from({ length: 30 }, () => ({ x: Math.random() * W, y: Math.random() * 140, r: 1 + Math.random() * 2, p: Math.random() * 6 }));

  function reset() {
    friends = FRIENDS_DATA.map(f => ({ ...f, found: false, prog: 0 }));
    foundCount = 0; won = false;
    light = { x: W / 2, y: H / 2 };
    $('#blScore').textContent = '0';
    $('#blMsg').textContent = 'حرّك الكشاف في الغابة واكتشف مين مستخبي في الضلمة!';
    $('#blRestart').hidden = true;
  }

  $('#blRestart').onclick = reset;

  function moveLight(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    light.x = Math.max(0, Math.min(W, ((cx - rect.left) / rect.width) * W));
    light.y = Math.max(0, Math.min(H, ((cy - rect.top) / rect.height) * H));
  }

  canvas.addEventListener('mousemove', moveLight);
  canvas.addEventListener('touchstart', e => { e.preventDefault(); moveLight(e); }, { passive: false });
  canvas.addEventListener('touchmove', e => { e.preventDefault(); moveLight(e); }, { passive: false });

  reset();

  function loop(t) {
    if (tk !== S.tk) return;

    // 1) رسم الغابة الليلية
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, won ? '#3b5998' : '#141e3c');
    sky.addColorStop(0.65, won ? '#6a89cc' : '#243b6b');
    sky.addColorStop(0.66, '#235c3a');
    sky.addColorStop(1, '#1a472a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // النجوم والقمر
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath(); ctx.arc(570, 52, 24, 0, Math.PI * 2); ctx.fill();
    stars.forEach(s => {
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.002 + s.p));
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // أشجار بسيطة في الخلفية
    ctx.fillStyle = '#1b4d2e';
    [60, 240, 420, 590].forEach(tx => {
      ctx.beginPath(); ctx.arc(tx, 210, 42, 0, Math.PI * 2); ctx.fill();
    });

    // 2) تحديث ورسم الأصحاب
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    friends.forEach(f => {
      const dist = Math.hypot(light.x - f.x, light.y - f.y);
      if (!f.found && dist < 72) {
        f.prog += 0.04;
        if (f.prog >= 1) {
          f.found = true;
          foundCount++;
          SFX.good();
          $('#blScore').textContent = foundCount;
          $('#blMsg').textContent = f.msg;
          if (foundCount >= friends.length) {
            won = true;
            SFX.win();
            $('#blMsg').textContent = '🌟 عاش يا شجاع! الضلمة مش مخيفة لما ننوّرها!';
            $('#blRestart').hidden = false;
          }
        }
      } else if (!f.found) {
        f.prog = Math.max(0, f.prog - 0.02);
      }

      if (f.found) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, 34, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 241, 118, 0.35)';
        ctx.fill();
        ctx.font = '42px Segoe UI Emoji, sans-serif';
        ctx.fillText(f.ico, f.x, f.y + 2);
      } else {
        ctx.font = '40px Segoe UI Emoji, sans-serif';
        ctx.fillText(f.ico, f.x, f.y + 2);
        if (f.prog > 0) {
          ctx.beginPath();
          ctx.arc(f.x, f.y, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f.prog);
          ctx.strokeStyle = '#ffd93b';
          ctx.lineWidth = 5;
          ctx.stroke();
        }
      }
    });

    // 3) طبقة الظلام + فتحة الكشاف
    if (!won) {
      dctx.clearRect(0, 0, W, H);
      dctx.fillStyle = 'rgba(10, 15, 32, 0.92)';
      dctx.fillRect(0, 0, W, H);

      dctx.globalCompositeOperation = 'destination-out';

      // إضاءة الأصحاب المكتشفين
      friends.forEach(f => {
        if (!f.found) return;
        const g = dctx.createRadialGradient(f.x, f.y, 10, f.x, f.y, 58);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = g;
        dctx.beginPath(); dctx.arc(f.x, f.y, 58, 0, Math.PI * 2); dctx.fill();
      });

      // شعاع الكشاف الرئيسي
      const beam = dctx.createRadialGradient(light.x, light.y, 18, light.x, light.y, 92);
      beam.addColorStop(0, 'rgba(0,0,0,1)');
      beam.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = beam;
      dctx.beginPath(); dctx.arc(light.x, light.y, 92, 0, Math.PI * 2); dctx.fill();

      dctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(darkCanvas, 0, 0);

      // عيون لطيفة بتلمع في الضلمة للأصحاب اللي لسه ما اتكشفوش
      friends.forEach(f => {
        if (f.found) return;
        const dist = Math.hypot(light.x - f.x, light.y - f.y);
        if (dist > 75) {
          ctx.font = '20px Segoe UI Emoji, sans-serif';
          ctx.fillText('👀', f.x, f.y);
        }
      });
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(W / 2 - 200, 24, 400, 80);
      ctx.strokeStyle = '#ffd93b';
      ctx.lineWidth = 4;
      ctx.strokeRect(W / 2 - 200, 24, 400, 80);
      ctx.fillStyle = '#3b2a14';
      ctx.font = 'bold 22px Tahoma, sans-serif';
      ctx.fillText('🎉 عاش يا توتو الشجاع! 🐻🔦', W / 2, 54);
      ctx.font = '15px Tahoma, sans-serif';
      ctx.fillText('الضلمة مليانة أصحاب لطاف وماما وبابا دايمًا معانا ❤️', W / 2, 82);
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

/* ===== الفوز النهائي ===== */
function win() {
  show(`<div class="sign big">عاش يا بطل! 🎉</div>
  <div class="row">${['lion', 'elephant', 'fox', 'bear'].map(k => `<div class="pal cheer">${char(k, 'happy')}</div>`).join('')}</div>
  <div class="bubble">${TXT.finish}</div>
  <div class="row"><button class="btn" id="again">العب من جديد</button><button class="btn ok" id="tomap">العودة إلى خريطة الغابة</button></div>`, 'win');
  Snd.say('finish');
  $('#again').onclick = newGame;
  $('#tomap').onclick = map;
}

function newGame() {
  if (confirm('نبدأ مغامرة جديدة؟ النجوم والمكافآت هتتمسح.')) {
    S.done = [];
    S.unlocked = [0];
    S.rewards = {};
    save();
    Snd.stop();
    map();
  }
}

/* ===== أزرار الأعلى والإعدادات ===== */
const toggleMute = () => { Snd.muted = !Snd.muted; if (Snd.muted) Snd.stop(); save(); hud(); };
$('#bMap').onclick = () => { Snd.stop(); map(); };
$('#bSay').onclick = () => Snd.replay();
$('#bMute').onclick = toggleMute;
$('#mMute').onclick = toggleMute;
$('#bSet').onclick = () => { $('#modal').hidden = false; };
$('#mClose').onclick = () => { $('#modal').hidden = true; };
$('#mSay').onclick = () => { $('#modal').hidden = true; Snd.replay(); };
$('#mReset').onclick = () => { if (confirm('نبدأ مغامرة جديدة؟ النجوم هتتمسح.')) { $('#modal').hidden = true; newGame(); } };
try { speechSynthesis.getVoices(); } catch (e) {}
start();