'use strict';
const $ = s => document.querySelector(s), app = $('#app');
const KEY = 'feelings-forest-v2';
const S = {
  done: [],
  unlocked: [0],  // المراحل المفتوحة (فهرس المرحلة)
  cur: 0,
  r: 0,
  busy: false,
  wrong: 0,
  scr: 'start',
  tk: 0,
  rewards: {} // المكافآت المفتوحة: { stageIndex: rewardData }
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

/* ===== بيانات المراحل: عدّل الأسئلة والاختيارات من هنا ===== */
const M = { happy: 'سعيد', sad: 'حزين', angry: 'غاضب', scared: 'خايف', calm: 'هادي' };

const STAGES = [
  {
    name: 'اكتشف مشاعرك',
    key: 'stage-1',
    node: ['lion', 'happy'],
    reward: '🎨',
    rewardName: 'أدوات الرسم',
    rewardDesc: 'افتح صندوق الألوان وارسم لوحتك!',
    pos: [80, 38],
    rounds: [
      { c: ['lion'], audio:'stage-1', opts: [{ m: 'happy', ok: 1 }, { m: 'sad' }, { m: 'angry' }] },
      { c: ['fox'],  audio:'stage-1-2', opts: [{ m: 'angry' }, { m: 'happy' }, { m: 'sad', ok: 1 }] },
      { c: ['elephant'], audio:'stage-1-3', opts: [{ m: 'angry', ok: 1 }, { m: 'happy' }, { m: 'sad' }] },
      { c: ['bear'], audio:'stage-1-4', opts: [{ m: 'sad' }, { m: 'happy' }, { m: 'scared', ok: 1 }] }]
  },

  {
    name: 'هدوء فلفول',
    key: 'stage-2',
    node: ['elephant', 'calm'],
    reward: '🦋',
    rewardName: 'حديقة الفراشات',
    rewardDesc: 'فراشات ملونة تزين غابتك!',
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
    reward: '🏰',
    rewardName: 'بناء القلاع',
    rewardDesc: 'ابني قلعتك الخاصة من المكعبات!',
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
    reward: '🎭',
    rewardName: 'مسرح المشاعر',
    rewardDesc: 'العب دور البطل في مسرح الغابة!',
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
  0: { // المرحلة 1 - أدوات الرسم
    type: 'sketch',
    title: '🎨 استوديو الرسم',
    icon: '🎨'
  },
  1: { // المرحلة 2 - حديقة الفراشات
    type: 'butterfly-garden',
    title: '🦋 حديقة الفراشات',
    icon: '🦋'
  },
  2: { // المرحلة 3 - بناء القلاع
    type: 'castle-builder',
    title: '🏰 بناء القلاع',
    icon: '🏰'
  },
  3: { // المرحلة 4 - مسرح المشاعر
    type: 'emotion-theater',
    title: '🎭 مسرح المشاعر',
    icon: '🎭'
  }
};

/* ===== أدوات الواجهة ===== */
function show(html, name) { S.tk++; S.scr = name; app.innerHTML = `<section class="screen ${name}">${html}</section>`; hud(); }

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

  const rewardsHtml = S.done.map(i => `<span class="deco" style="left:${STAGES[i].pos[0] + 120}%;top:${STAGES[i].pos[13] - 19}%">${STAGES[i].reward}</span>`).join('');

  show(`<div class="sign">خريطة الغابة</div><div class="map">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M50 82 C20 76 20 62 28 58 S80 56 68 40 S30 36 40 18" fill="none" stroke="#e9c58b" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:34px"/></svg>
  ${nodesHtml}
  ${rewardsHtml}</div>`, 'map');

  app.querySelectorAll('.node:not(.locked)').forEach(b => b.onclick = () => stage(+b.dataset.i));
}

/* ===== المراحل ===== */
function stage(i) {
  if (!S.unlocked.includes(i)) return; // حماية إضافية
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
  console.log("رقم الجزء:", S.r + 1, "مفتاح الصوت:", key);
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

/* تمرين التنفس: 3 دورات، مع زر تخطي وزر طلب شخص بالغ */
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
    // فتح المرحلة التالية
    const nextIdx = i + 1;
    if (nextIdx < STAGES.length && !S.unlocked.includes(nextIdx)) {
      S.unlocked.push(nextIdx);
    }
    // فتح المكافأة
    S.rewards[i] = { unlocked: true, timestamp: Date.now() };
    save();
  }

  // التحقق إذا كانت هذه أول مرة تكتمل فيها المرحلة
  const rewardActivity = REWARD_ACTIVITIES[i];
  const showRewardActivity = first && rewardActivity;

  show(`<div class="sign">${first ? 'نجمة جديدة!' : 'برافو تاني!'}</div>
  <div class="prize"><span class="bigstar">⭐</span><span class="gift">${st.reward}</span></div>
  <div class="bubble">${first ? `فتحت: ${st.rewardName} — ${st.rewardDesc}` : TXT.reward}</div>
  <button class="btn" id="nx">${showRewardActivity ? 'جرب المكافأة! 🎁' : 'كمّل'}</button>`, 'reward');

  Snd.say('reward');
  $('#nx').onclick = () => {
    if (showRewardActivity) {
      openRewardActivity(i);
    } else if (S.done.length === STAGES.length) {
      win();
    } else {
      map();
    }
  };
}

function openRewardActivity(stageIndex) {
  const activity = REWARD_ACTIVITIES[stageIndex];
  if (!activity) { map(); return; }

  let html = '';

  switch(activity.type) {
    case 'sketch':
      html = getSketchPadHTML();
      break;
    case 'butterfly-garden':
      html = getButterflyGardenHTML();
      break;
    case 'castle-builder':
      html = getCastleBuilderHTML();
      break;
    case 'emotion-theater':
      html = getEmotionTheaterHTML();
      break;
  }

  show(`<div class="sign">${activity.title}</div>${html}
  <div class="row"><button class="btn" id="backToMap">العودة للخريطة</button></div>`, `reward-${activity.type}`);

  initRewardActivity(activity.type);
  $('#backToMap').onclick = map;
}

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
        <label>الحجم: <span id="sizeValue">5</span></label>
        <input type="range" id="brushSize" min="1" max="30" value="5">
      </div>
    </div>
    <canvas id="sketchCanvas" class="sketch-canvas"></canvas>
  </div>`;
}

function getButterflyGardenHTML() {
  return `
  <div class="garden-container">
    <div class="garden-toolbar">
      <button class="btn small" id="addButterfly">➕ أضف فراشة</button>
      <button class="btn small" id="clearGarden">🗑️ تفريغ الحديقة</button>
    </div>
    <div class="garden-canvas" id="gardenCanvas"></div>
  </div>`;
}

function getCastleBuilderHTML() {
  return `
  <div class="castle-container">
    <div class="castle-toolbar">
      <div class="block-palette" id="blockPalette"></div>
      <button class="btn small" id="clearCastle">🗑️ هدم القلعة</button>
    </div>
    <div class="castle-canvas" id="castleCanvas"></div>
  </div>`;
}

function getEmotionTheaterHTML() {
  return `
  <div class="theater-container">
    <div class="theater-toolbar">
      <div class="character-select" id="characterSelect"></div>
      <div class="emotion-select" id="emotionSelect"></div>
    </div>
    <div class="theater-stage" id="theaterStage"></div>
    <div class="theater-controls">
      <button class="btn small" id="playScene">▶️ تمثيل</button>
      <button class="btn small" id="clearStage">🗑️ مسح المسرح</button>
    </div>
  </div>`;
}

function initRewardActivity(type) {
  switch(type) {
    case 'sketch': initSketchPad(); break;
    case 'butterfly-garden': initButterflyGarden(); break;
    case 'castle-builder': initCastleBuilder(); break;
    case 'emotion-theater': initEmotionTheater(); break;
  }
}

/* ===== أدوات الرسم (Sketch Pad) ===== */
function initSketchPad() {
  const canvas = $('#sketchCanvas');
  const ctx = canvas.getContext('2d');
  const container = canvas.parentElement;

  // تعيين حجم الكانفاس
  function resizeCanvas() {
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = (rect.height - 80) * dpr; // طرح ارتفاع شريط الأدوات
    canvas.style.width = rect.width + 'px';
    canvas.style.height = (rect.height - 80) + 'px';
    ctx.scale(dpr, dpr);
    // إعادة رسم المحتوى المحفوظ إن وجد
    redrawSavedStrokes();
  }

  let strokes = [];
  let currentStroke = null;
  let isDrawing = false;
  let currentTool = 'brush';
  let currentColor = '#ff0000';
  let currentSize = 5;

  // ألوان الرسم
  const colors = [
    '#ff0000', '#ff7f00', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#7f00ff',
    '#ff00ff', '#ff69b4', '#8b4513', '#000000', '#ffffff'
  ];

  // إنشاء لوحة الألوان
  const palette = $('#colorPalette');
  colors.forEach((color, i) => {
    const btn = document.createElement('button');
    btn.className = 'color-btn' + (i === 0 ? ' active' : '');
    btn.style.background = color;
    btn.dataset.color = color;
    btn.title = color === '#ffffff' ? 'ممحاة (أبيض)' : '';
    btn.onclick = () => {
      document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentColor = color;
      currentTool = color === '#ffffff' ? 'eraser' : 'brush';
      updateToolButtons();
    };
    palette.appendChild(btn);
  });

  // أزرار الأدوات
  function updateToolButtons() {
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    const toolBtn = $(`.tool-btn[data-tool="${currentTool}"]`);
    if (toolBtn) toolBtn.classList.add('active');
  }

  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.onclick = () => {
      const tool = btn.dataset.tool;
      if (tool === 'clear') {
        if (confirm('مسح الرسم بالكامل؟')) {
          strokes = [];
          redrawCanvas();
        }
      } else if (tool === 'save') {
        saveSketch();
      } else {
        currentTool = tool;
        currentColor = tool === 'eraser' ? '#ffffff' : currentColor;
        updateToolButtons();
        // تحديث اللون المحدد في اللوحة
        document.querySelectorAll('.color-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.color === currentColor);
        });
      }
    };
  });

  // شريط حجم الفرشاة
  $('#brushSize').oninput = (e) => {
    currentSize = +e.target.value;
    $('#sizeValue').textContent = currentSize;
  };

  // رسم السكتشات المحفوظة
  function redrawSavedStrokes() {
    // في نسخة كاملة يمكن تحميل من localStorage
  }

  function redrawCanvas() {
    const rect = container.getBoundingClientRect();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, rect.width, rect.height - 80);

    strokes.forEach(stroke => {
      drawStroke(stroke);
    });

    if (currentStroke) {
      drawStroke(currentStroke);
    }
  }

  function drawStroke(stroke) {
    if (stroke.points.length < 2) return;
    ctx.beginPath();
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
  }

  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }

  // أحداث الرسم
  canvas.onmousedown = startDrawing;
  canvas.onmousemove = draw;
  canvas.onmouseup = stopDrawing;
  canvas.onmouseleave = stopDrawing;
  canvas.ontouchstart = (e) => { e.preventDefault(); startDrawing(e); };
  canvas.ontouchmove = (e) => { e.preventDefault(); draw(e); };
  canvas.ontouchend = stopDrawing;

  function startDrawing(e) {
    isDrawing = true;
    const pos = getCanvasPos(e);
    currentStroke = {
      color: currentColor,
      size: currentSize,
      tool: currentTool,
      points: [{ x: pos.x, y: pos.y }]
    };
  }

  function draw(e) {
    if (!isDrawing || !currentStroke) return;
    const pos = getCanvasPos(e);
    currentStroke.points.push({ x: pos.x, y: pos.y });

    // رسم فوري للخط الحالي
    ctx.beginPath();
    ctx.strokeStyle = currentStroke.color;
    ctx.lineWidth = currentStroke.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const pts = currentStroke.points;
    ctx.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  }

  function stopDrawing() {
    if (isDrawing && currentStroke && currentStroke.points.length > 1) {
      strokes.push(currentStroke);
      saveSketchToStorage();
    }
    isDrawing = false;
    currentStroke = null;
  }

  function saveSketchToStorage() {
    try {
      const data = strokes.map(s => ({
        color: s.color,
        size: s.size,
        points: s.points
      }));
      localStorage.setItem('feelings-forest-sketch', JSON.stringify(data));
    } catch (e) {}
  }

  function saveSketch() {
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = 'my-drawing.png';
      link.href = dataUrl;
      link.click();
      alert('تم حفظ الرسم! 🎨');
    } catch (e) {
      alert('حدث خطأ في الحفظ');
    }
  }

  // تحميل الرسم المحفوظ
  function loadSavedSketch() {
    try {
      const saved = localStorage.getItem('feelings-forest-sketch');
      if (saved) {
        strokes = JSON.parse(saved);
        redrawCanvas();
      }
    } catch (e) {}
  }

  // تهيئة
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  loadSavedSketch();
}

/* ===== حديقة الفراشات ===== */
function initButterflyGarden() {
  const canvas = $('#gardenCanvas');
  let butterflies = [];

  // إنشاء فراشات محفوظة
  try {
    const saved = localStorage.getItem('feelings-forest-butterflies');
    if (saved) butterflies = JSON.parse(saved);
  } catch (e) {}

  function render() {
    canvas.innerHTML = '';
    butterflies.forEach((b, i) => {
      const el = document.createElement('div');
      el.className = 'butterfly';
      el.style.left = b.x + '%';
      el.style.top = b.y + '%';
      el.style.transform = `rotate(${b.rotation}deg) scale(${b.scale})`;
      el.innerHTML = b.emoji;
      el.onclick = () => {
        // تأثير طيران عند النقر
        el.style.animation = 'flutter 0.5s ease-in-out';
        wait(() => el.style.animation = '', 500);
      };
      canvas.appendChild(el);
    });
  }

  function save() {
    try {
      localStorage.setItem('feelings-forest-butterflies', JSON.stringify(butterflies));
    } catch (e) {}
  }

  $('#addButterfly').onclick = () => {
    const emojis = ['🦋', '🦋', '🦋', '🦋', '🐦', '🐝', '🐞'];
    butterflies.push({
      x: Math.random() * 80 + 10,
      y: Math.random() * 70 + 15,
      rotation: Math.random() * 360 - 180,
      scale: 0.8 + Math.random() * 0.6,
      emoji: emojis[Math.floor(Math.random() * emojis.length)]
    });
    save();
    render();
  };

  $('#clearGarden').onclick = () => {
    if (confirm('تفريغ الحديقة بالكامل؟')) {
      butterflies = [];
      save();
      render();
    }
  };

  // إضافة أنيميشن للطيران
  const style = document.createElement('style');
  style.textContent = `
    @keyframes flutter {
      0%, 100% { transform: rotate(var(--r, 0deg)) scale(var(--s, 1)) translate(0, 0); }
      25% { transform: rotate(var(--r, 0deg)) scale(var(--s, 1)) translate(20px, -15px); }
      50% { transform: rotate(var(--r, 0deg)) scale(var(--s, 1)) translate(40px, 5px); }
      75% { transform: rotate(var(--r, 0deg)) scale(var(--s, 1)) translate(15px, 20px); }
    }
    .butterfly { position: absolute; font-size: 40px; cursor: pointer; transition: transform 0.3s; user-select: none; }
    .butterfly:hover { transform: scale(1.3) rotate(10deg) !important; }
    .garden-canvas { position: relative; width: 100%; height: 300px; background: linear-gradient(180deg, #e8f5e9 0%, #c8e6c9 100%); border-radius: 20px; overflow: hidden; border: 3px solid #81c784; }
    .garden-toolbar { display: flex; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
  `;
  document.head.appendChild(style);

  render();
}

/* ===== بناء القلاع ===== */
function initCastleBuilder() {
  const canvas = $('#castleCanvas');
  let blocks = [];

  try {
    const saved = localStorage.getItem('feelings-forest-castle');
    if (saved) blocks = JSON.parse(saved);
  } catch (e) {}

  const blockTypes = [
    { color: '#ff6b6b', name: 'أحمر' },
    { color: '#ffd93b', name: 'أصفر' },
    { color: '#4cc9f0', name: 'أزرق' },
    { color: '#80ed99', name: 'أخضر' },
    { color: '#c77dff', name: 'بنفسجي' },
    { color: '#ff9f43', name: 'برتقالي' },
    { color: '#00d2d3', name: 'فيروزي' },
    { color: '#f368e0', name: 'وردي' }
  ];

  let selectedBlockType = 0;

  function renderPalette() {
    const palette = $('#blockPalette');
    palette.innerHTML = '';
    blockTypes.forEach((b, i) => {
      const btn = document.createElement('button');
      btn.className = 'block-btn' + (i === selectedBlockType ? ' active' : '');
      btn.style.background = b.color;
      btn.title = b.name;
      btn.onclick = () => {
        selectedBlockType = i;
        renderPalette();
      };
      palette.appendChild(btn);
    });
  }

  function render() {
    canvas.innerHTML = '';
    blocks.forEach((b, i) => {
      const el = document.createElement('div');
      el.className = 'castle-block';
      el.style.left = b.x + '%';
      el.style.bottom = b.y + '%';
      el.style.background = b.color;
      el.style.width = b.w + '%';
      el.style.height = b.h + '%';
      el.style.zIndex = b.y; // الكتل الأعلى فوق
      el.onclick = () => {
        if (confirm('إزالة هذه الكتلة؟')) {
          blocks.splice(i, 1);
          save();
          render();
        }
      };
      canvas.appendChild(el);
    });
  }

  function save() {
    try {
      localStorage.setItem('feelings-forest-castle', JSON.stringify(blocks));
    } catch (e) {}
  }

  canvas.onclick = (e) => {
    if (e.target === canvas) {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((rect.bottom - e.clientY) / rect.height) * 100;

      blocks.push({
        x: Math.max(0, Math.min(90, x)),
        y: Math.max(0, Math.min(85, y)),
        w: 12,
        h: 18,
        color: blockTypes[selectedBlockType].color
      });
      save();
      render();
    }
  };

  $('#clearCastle').onclick = () => {
    if (confirm('هدم القلعة بالكامل؟')) {
      blocks = [];
      save();
      render();
    }
  };

  const style = document.createElement('style');
  style.textContent = `
    .castle-canvas { position: relative; width: 100%; height: 350px; background: linear-gradient(180deg, #e3f2fd 0%, #bbdefb 60%, #fff9c4 100%); border-radius: 20px; border: 3px solid #ffb74d; overflow: hidden; }
    .castle-block { position: absolute; border-radius: 8px; border: 2px solid rgba(0,0,0,0.1); box-shadow: 2px -2px 5px rgba(0,0,0,0.1), inset -2px 2px 5px rgba(255,255,255,0.3); cursor: pointer; transition: transform 0.2s; }
    .castle-block:hover { transform: translateY(-4px) scale(1.05); box-shadow: 4px -4px 10px rgba(0,0,0,0.2), inset -2px 2px 5px rgba(255,255,255,0.3); }
    .castle-toolbar { display: flex; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; align-items: center; }
    .block-palette { display: flex; gap: 6px; }
    .block-btn { width: 36px; height: 36px; border-radius: 8px; border: 3px solid transparent; cursor: pointer; transition: transform 0.2s; }
    .block-btn.active { border-color: #3b2a14; transform: scale(1.2); }
    .block-btn:hover { transform: scale(1.15); }
  `;
  document.head.appendChild(style);

  renderPalette();
  render();
}

/* ===== مسرح المشاعر ===== */
function initEmotionTheater() {
  const stage = $('#theaterStage');
  let actors = [];

  const characters = [
    { key: 'lion', name: 'الأسد', emoji: '🦁' },
    { key: 'elephant', name: 'فلفول', emoji: '🐘' },
    { key: 'fox', name: 'فلفل', emoji: '🦊' },
    { key: 'bear', name: 'توتو', emoji: '🐻' }
  ];

  const emotions = [
    { key: 'happy', name: 'سعيد', emoji: '😊' },
    { key: 'sad', name: 'حزين', emoji: '😢' },
    { key: 'angry', name: 'غاضب', emoji: '😠' },
    { key: 'scared', name: 'خايف', emoji: '😨' },
    { key: 'calm', name: 'هادي', emoji: '😌' }
  ];

  let selectedChar = 0;
  let selectedEmotion = 0;

  function renderCharacterSelect() {
    const sel = $('#characterSelect');
    sel.innerHTML = '';
    characters.forEach((c, i) => {
      const btn = document.createElement('button');
      btn.className = 'char-btn' + (i === selectedChar ? ' active' : '');
      btn.innerHTML = `<span>${c.emoji}</span><span>${c.name}</span>`;
      btn.onclick = () => { selectedChar = i; renderCharacterSelect(); renderEmotionSelect(); };
      sel.appendChild(btn);
    });
  }

  function renderEmotionSelect() {
    const sel = $('#emotionSelect');
    sel.innerHTML = '';
    emotions.forEach((e, i) => {
      const btn = document.createElement('button');
      btn.className = 'emotion-btn' + (i === selectedEmotion ? ' active' : '');
      btn.innerHTML = `<span>${e.emoji}</span><span>${e.name}</span>`;
      btn.onclick = () => { selectedEmotion = i; renderEmotionSelect(); };
      sel.appendChild(btn);
    });
  }

  function renderStage() {
    stage.innerHTML = '';
    actors.forEach((a, i) => {
      const el = document.createElement('div');
      el.className = 'theater-actor';
      el.style.left = a.x + '%';
      el.style.bottom = a.y + '%';
      el.innerHTML = `
        <div class="actor-char">${characters[a.char].emoji}</div>
        <div class="actor-emotion">${emotions[a.emotion].emoji}</div>
        <div class="actor-label">${characters[a.char].name} - ${emotions[a.emotion].name}</div>
      `;
      el.onclick = () => {
        if (confirm('إزالة هذا الممثل؟')) {
          actors.splice(i, 1);
          renderStage();
        }
      };
      stage.appendChild(el);
    });
  }

  $('#playScene').onclick = () => {
    if (actors.length === 0) {
      alert('أضف ممثلين أولاً!');
      return;
    }
    // تمثيل المشهد
    actors.forEach((a, i) => {
      wait(() => {
        const el = stage.querySelectorAll('.theater-actor')[i];
        if (el) {
          el.classList.add('acting');
          wait(() => el.classList.remove('acting'), 2000);
        }
      }, i * 800);
    });
    Snd.say('reward');
  };

  stage.onclick = (e) => {
    if (e.target === stage || e.target.classList.contains('theater-stage-bg')) {
      const rect = stage.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((rect.bottom - e.clientY) / rect.height) * 100;

      actors.push({
        char: selectedChar,
        emotion: selectedEmotion,
        x: Math.max(5, Math.min(85, x)),
        y: Math.max(5, Math.min(80, y))
      });
      renderStage();
    }
  };

  $('#clearStage').onclick = () => {
    if (confirm('مسح المسرح بالكامل؟')) {
      actors = [];
      renderStage();
    }
  };

  const style = document.createElement('style');
  style.textContent = `
    .theater-stage { position: relative; width: 100%; height: 300px; background: linear-gradient(180deg, #fff3e0 0%, #ffe0b2 50%, #ffccbc 100%); border-radius: 20px; border: 3px solid #ffb74d; overflow: hidden; }
    .theater-actor { position: absolute; transform: translateX(-50%); cursor: pointer; transition: all 0.3s; text-align: center; }
    .theater-actor:hover { transform: translateX(-50%) scale(1.2); z-index: 10; }
    .actor-char { font-size: 60px; animation: bounce 2s ease-in-out infinite; }
    .actor-emotion { font-size: 36px; margin-top: -15px; }
    .actor-label { font-size: 12px; color: #3b2a14; white-space: nowrap; margin-top: 4px; background: rgba(255,255,255,0.8); padding: 2px 8px; border-radius: 10px; }
    .theater-actor.acting .actor-char { animation: jump 0.8s ease-in-out 3; }
    @keyframes bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
    @keyframes jump { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-30px) rotate(-5deg); } }
    .theater-toolbar { display: flex; gap: 15px; margin-bottom: 10px; flex-wrap: wrap; justify-content: center; }
    .character-select, .emotion-select { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
    .char-btn, .emotion-btn { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 16px; border-radius: 20px; border: 3px solid #fff; background: #fff9; font-weight: bold; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 0 #0002; }
    .char-btn:hover, .emotion-btn:hover { transform: scale(1.1); }
    .char-btn.active, .emotion-btn.active { border-color: #ff8a1f; background: #fff3e0; }
    .char-btn span:first-child, .emotion-btn span:first-child { font-size: 28px; }
    .theater-controls { display: flex; gap: 10px; margin-top: 10px; justify-content: center; flex-wrap: wrap; }
  `;
  document.head.appendChild(style);

  renderCharacterSelect();
  renderEmotionSelect();
  renderStage();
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