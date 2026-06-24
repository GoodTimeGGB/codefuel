// ========== CodeFuel Popup Logic ==========

const RING_CIRC = 2 * Math.PI * 88;
const MODES = {
  pomodoro: { focus: 25, break: 5 },
  '5217': { focus: 52, break: 17 },
  custom: { focus: 25, break: 5 }
};

let currentState = null;
let currentRemaining = 0;
let updateInterval = null;

// ========== Messaging ==========
function sendMessage(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (response) => resolve(response));
  });
}

// ========== State Sync ==========
async function syncState() {
  const resp = await sendMessage({ type: 'GET_STATE' });
  if (resp && resp.state) {
    currentState = resp.state;
    currentRemaining = resp.remaining || 0;
    renderAll();
  }
}

// ========== Timer Rendering ==========
function renderTimer() {
  if (!currentState) return;
  const t = currentState.timer;
  const total = (t.isBreak ? currentState.settings.breakMin : (MODES[t.mode]?.focus || currentState.settings.focusMin)) * 60;
  const remaining = currentRemaining;
  const progress = total > 0 ? remaining / total : 0;

  const m = Math.floor(remaining / 60);
  const s = remaining % 60;
  document.getElementById('timerDisplay').textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  document.getElementById('timerLabel').textContent = t.isBreak ? '休息中' : '专注编码';
  document.getElementById('timerSession').textContent = `第 ${t.currentRound} 轮 · 今日 ${currentState.data.todayRounds} 次`;

  const ring = document.getElementById('ringProgress');
  ring.style.strokeDashoffset = RING_CIRC * (1 - progress);
  ring.classList.toggle('break', t.isBreak);

  // Play/pause icon
  document.getElementById('playIcon').style.display = t.isRunning ? 'none' : 'block';
  document.getElementById('pauseIcon').style.display = t.isRunning ? 'block' : 'none';

  // Mode tabs
  document.querySelectorAll('.mode-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.mode === t.mode);
  });

  // Quick stats
  const fh = Math.floor(currentState.data.todayFocus / 60);
  const fm = currentState.data.todayFocus % 60;
  document.getElementById('qsFocus').textContent = fh > 0 ? `${fh}h${fm}m` : `${fm}m`;
  document.getElementById('qsRounds').textContent = currentState.data.todayRounds;
  document.getElementById('qsBreaks').textContent = currentState.data.todayBreaks;
}

// ========== Dashboard Rendering ==========
function renderDashboard() {
  if (!currentState) return;
  const d = currentState.data;

  const fh = Math.floor(d.todayFocus / 60);
  const fm = d.todayFocus % 60;
  document.getElementById('dashFocus').textContent = `${fh}h ${fm}m`;
  document.getElementById('dashBreaks').textContent = d.todayBreaks;

  // Fatigue
  const fatigue = calcFatigue(d);
  const fmap = { low:'低', mid:'中', high:'高' };
  document.getElementById('dashFatigue').textContent = fmap[fatigue.level];
  document.getElementById('dashStreak').textContent = d.streak || 0;

  // Week chart
  renderWeekChart(d);

  // Water
  renderWater(d);

  // Health score
  renderScore(d);
}

function calcFatigue(d) {
  const focus = d.todayFocus;
  const breaks = d.todayBreaks;
  const ratio = breaks > 0 ? focus / breaks : focus;
  if (focus === 0) return { level:'low' };
  if (ratio > 60 || focus > 240) return { level:'high' };
  if (ratio > 40 || focus > 120) return { level:'mid' };
  return { level:'low' };
}

function renderWeekChart(d) {
  const days = ['一','二','三','四','五','六','日'];
  let weekData = (d.weekData || []).slice();
  while (weekData.length < 6) weekData.unshift({ focus:0, breaks:0 });
  weekData.push({ focus: d.todayFocus, breaks: d.todayBreaks });

  const maxFocus = Math.max(...weekData.map(w => w.focus), 60);
  const container = document.getElementById('weekChart');
  container.innerHTML = weekData.map((w, i) => {
    const h = (w.focus / maxFocus) * 100;
    const isToday = i === weekData.length - 1;
    return `<div class="wc-col"><div class="wc-bar ${isToday?'today':'work'}" style="height:${Math.max(h,2)}%"></div><span class="wc-label">${days[i]}</span></div>`;
  }).join('');
}

function renderWater(d) {
  const count = d.waterCount || 0;
  const container = document.getElementById('waterCups');
  let html = '';
  for (let i = 0; i < 8; i++) {
    html += `<div class="water-cup ${i < count ? 'filled' : ''}" data-idx="${i+1}"></div>`;
  }
  container.innerHTML = html;
  document.getElementById('waterCount').textContent = count;

  container.querySelectorAll('.water-cup').forEach(cup => {
    cup.addEventListener('click', () => {
      sendMessage({ type: 'SET_WATER', count: parseInt(cup.dataset.idx) });
      setTimeout(syncState, 100);
    });
  });
}

function renderScore(d) {
  let score = 0;
  if (d.todayFocus >= 120) score += 40;
  else if (d.todayFocus >= 60) score += 30;
  else if (d.todayFocus >= 25) score += 20;
  else if (d.todayFocus > 0) score += 10;
  if (d.todayBreaks >= 4) score += 25;
  else if (d.todayBreaks >= 2) score += 15;
  else if (d.todayBreaks >= 1) score += 8;
  score += Math.min((d.waterCount || 0) / 8 * 20, 20);
  score += Math.min((d.streak || 0) * 3, 15);
  score = Math.round(score);

  const circ = 2 * Math.PI * 34;
  document.getElementById('scoreRing').style.strokeDashoffset = circ * (1 - score / 100);
  document.getElementById('scoreNum').textContent = score;

  let level, advice;
  if (score >= 80) { level='优秀'; advice='保持节奏，你是榜样！'; }
  else if (score >= 60) { level='良好'; advice='注意补充水分'; }
  else if (score >= 40) { level='一般'; advice='建议增加休息频率'; }
  else { level='需改善'; advice='多休息，多喝水'; }
  document.getElementById('scoreLevel').textContent = level;
  document.getElementById('scoreAdvice').textContent = advice;
}

// ========== AI Rendering ==========
function renderAI() {
  if (!currentState) return;
  const d = currentState.data;
  const hour = new Date().getHours();
  const suggestions = [];

  if (hour >= 14 && hour < 16 && d.todayFocus > 120) {
    suggestions.push({ icon:'☕', title:'午后疲劳期', desc:`已编码 ${d.todayFocus} 分钟，建议做眼部放松` });
  }
  if (hour >= 22) {
    suggestions.push({ icon:'🌙', title:'夜深了', desc:'建议结束编码，保证充足睡眠' });
  }
  if (hour >= 10 && hour < 12 && d.todayFocus === 0) {
    suggestions.push({ icon:'🚀', title:'黄金时段', desc:'上午大脑最活跃，开始第一次专注' });
  }
  if (d.todayFocus > 90 && d.todayBreaks < 2) {
    suggestions.push({ icon:'⏰', title:'休息不足', desc:`编码 ${d.todayFocus} 分钟仅休息 ${d.todayBreaks} 次` });
  }
  if ((d.waterCount || 0) < 4 && d.todayFocus > 60) {
    suggestions.push({ icon:'💧', title:'饮水不足', desc:`今日仅饮水 ${d.waterCount||0} 杯` });
  }
  const fatigue = calcFatigue(d);
  if (fatigue.level === 'high') {
    suggestions.push({ icon:'⚠️', title:'疲劳预警', desc:'疲劳指数偏高，强烈建议立即休息' });
  }
  if (d.todayFocus > 0 && d.todayBreaks >= 3 && (d.waterCount||0) >= 6) {
    suggestions.push({ icon:'✨', title:'状态出色', desc:'休息节奏和饮水量都很理想！' });
  }
  if (suggestions.length === 0) {
    suggestions.push({ icon:'💡', title:'开始编码之旅', desc:'完成第一次专注后获得个性化建议' });
  }

  document.getElementById('aiSuggestions').innerHTML = suggestions.map(s =>
    `<div class="ai-sug"><div class="ai-sug-icon">${s.icon}</div><div class="ai-sug-body"><div class="ai-sug-title">${s.title}</div><div class="ai-sug-desc">${s.desc}</div></div></div>`
  ).join('');

  // Analysis
  const el = (id, val, cls) => {
    const e = document.getElementById(id);
    e.textContent = val;
    e.className = 'ai-val ' + (cls || '');
  };
  el('aiAvgFocus', d.todayFocus > 0 ? `${Math.round(d.todayFocus / Math.max(d.todayRounds,1))}m` : '--', d.todayFocus > 0 ? 'good' : '');
  el('aiBestTime', d.todayFocus > 0 ? (hour < 12 ? '上午' : hour < 14 ? '中午' : hour < 18 ? '下午' : '晚间') : '--', d.todayFocus > 0 ? 'good' : '');
  const reg = d.todayBreaks >= 3 ? '规律' : d.todayBreaks >= 1 ? '一般' : '不规律';
  el('aiRegularity', d.todayFocus > 0 ? reg : '--', d.todayBreaks >= 3 ? 'good' : d.todayBreaks >= 1 ? 'warn' : 'bad');
  el('aiFatigue', fatigue.level === 'low' ? '良好' : fatigue.level === 'mid' ? '注意' : '偏高', fatigue.level === 'low' ? 'good' : fatigue.level === 'mid' ? 'warn' : 'bad');
}

// ========== Render All ==========
function renderAll() {
  renderTimer();
  renderDashboard();
  renderAI();
}

// ========== Timer Actions ==========
async function toggleTimer() {
  if (currentState.timer.isRunning) {
    await sendMessage({ type: 'PAUSE_TIMER' });
  } else {
    await sendMessage({ type: 'START_TIMER' });
  }
  setTimeout(syncState, 100);
}

async function resetTimer() {
  await sendMessage({ type: 'RESET_TIMER' });
  setTimeout(syncState, 100);
}

async function skipSession() {
  await sendMessage({ type: 'SKIP_SESSION' });
  setTimeout(syncState, 100);
}

async function changeMode(mode) {
  await sendMessage({ type: 'SET_MODE', mode });
  setTimeout(syncState, 100);
}

// ========== View Switching ==========
function switchView(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + view).classList.add('active');
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
}

// ========== Relax Programs ==========
const RELAX = {
  eye: { title:'眼部放松操', steps:[
    {t:'保持坐姿端正，放松肩膀',d:5},
    {t:'看向6米以外的远处，保持20秒',d:20},
    {t:'眼球向上看，保持3秒',d:3},
    {t:'眼球向下看，保持3秒',d:3},
    {t:'眼球向左看，保持3秒',d:3},
    {t:'眼球向右看，保持3秒',d:3},
    {t:'快速眨眼10次',d:10},
    {t:'双手搓热，轻捂双眼',d:15}
  ]},
  neck: { title:'颈椎拉伸', steps:[
    {t:'坐直身体，双肩放松下沉',d:5},
    {t:'头部缓慢前倾，下巴贴胸口，保持10秒',d:10},
    {t:'头部缓慢后仰，看天花板，保持10秒',d:10},
    {t:'头部向左倾斜，保持10秒',d:10},
    {t:'头部向右倾斜，保持10秒',d:10},
    {t:'头部向左旋转，保持10秒',d:10},
    {t:'头部向右旋转，保持10秒',d:10},
    {t:'双肩上提至耳朵，保持5秒后放松',d:15}
  ]},
  breath: { title:'正念呼吸', steps:[
    {t:'找舒适姿势，闭上眼睛',d:5},
    {t:'用鼻子缓慢吸气4秒',d:4},
    {t:'屏住呼吸7秒',d:7},
    {t:'用嘴缓慢呼气8秒',d:8},
    {t:'再次吸气4秒',d:4},
    {t:'屏住呼吸7秒',d:7},
    {t:'缓慢呼气8秒',d:8},
    {t:'慢慢睁开眼睛',d:5}
  ]},
  shoulder: { title:'肩背活动', steps:[
    {t:'坐直身体，双脚平放',d:5},
    {t:'双肩向前环绕5圈',d:10},
    {t:'双肩向后环绕5圈',d:10},
    {t:'双手交叉前伸，弓背拉伸',d:10},
    {t:'双手在身后交叉，挺胸拉伸',d:10},
    {t:'右手过头摸左耳，拉伸右侧',d:10},
    {t:'左手过头摸右耳，拉伸左侧',d:10}
  ]},
  hand: { title:'手部放松操', steps:[
    {t:'伸出双手，十指用力张开，保持5秒',d:10},
    {t:'缓慢握拳，拇指在外，保持5秒',d:10},
    {t:'双手合十向下压，拉伸手腕内侧，保持10秒',d:15},
    {t:'手背相对向上翻，拉伸手腕外侧，保持10秒',d:15},
    {t:'逐根按摩手指，从指根到指尖',d:20},
    {t:'甩动双手，放松手腕关节',d:15}
  ]},
  waist: { title:'腰部拉伸', steps:[
    {t:'站立或坐直，双脚与肩同宽，放松腰部',d:8},
    {t:'双手上举交叉，向上伸展，保持15秒',d:18},
    {t:'右臂上举向左弯曲，拉伸右侧腰部，保持15秒',d:18},
    {t:'左臂上举向右弯曲，拉伸左侧腰部，保持15秒',d:18},
    {t:'双手叉腰，缓慢顺时针转动腰部5圈',d:20},
    {t:'双手叉腰，缓慢逆时针转动腰部5圈',d:20}
  ]}
};

let relaxState = { program:null, step:0, timer:null, timeLeft:0 };

function startRelax(type) {
  relaxState.program = RELAX[type];
  relaxState.step = 0;
  document.getElementById('relaxModal').classList.add('show');
  document.getElementById('relaxTitle').textContent = relaxState.program.title;
  showRelaxStep();
}

function showRelaxStep() {
  const step = relaxState.program.steps[relaxState.step];
  document.getElementById('relaxStepNum').textContent = `步骤 ${relaxState.step+1} / ${relaxState.program.steps.length}`;
  document.getElementById('relaxStepText').textContent = step.t;
  relaxState.timeLeft = step.d;
  updateRelaxVisual();
  updateRelaxTimer();

  if (relaxState.timer) clearInterval(relaxState.timer);
  relaxState.timer = setInterval(() => {
    relaxState.timeLeft--;
    updateRelaxTimer();
    if (relaxState.timeLeft <= 0) {
      clearInterval(relaxState.timer);
      if (relaxState.step < relaxState.program.steps.length - 1) {
        relaxNext();
      } else {
        closeRelax();
        // Count as a break
        sendMessage({ type: 'SKIP_SESSION' });
      }
    }
  }, 1000);
}

function updateRelaxVisual() {
  const v = document.getElementById('relaxVisual');
  const title = relaxState.program.title;
  if (title === '正念呼吸') {
    const step = relaxState.program.steps[relaxState.step];
    const txt = step.t.includes('吸气') ? '吸气' : step.t.includes('呼气') ? '呼气' : step.t.includes('屏') ? '屏息' : '放松';
    v.innerHTML = `<div class="breath-circle animate"><div class="bc-outer"></div><div class="bc-inner"></div><div class="breath-text">${txt}</div></div>`;
  } else if (title === '眼部放松操') {
    const step = relaxState.program.steps[relaxState.step];
    let tf = 'translate(0,0)';
    if (step.t.includes('上')) tf = 'translate(0,-20px)';
    else if (step.t.includes('下')) tf = 'translate(0,20px)';
    else if (step.t.includes('左')) tf = 'translate(-20px,0)';
    else if (step.t.includes('右')) tf = 'translate(20px,0)';
    v.innerHTML = `<div class="eye-ball" style="transform:${tf}"><div class="pupil"></div></div>`;
  } else {
    v.innerHTML = `<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="var(--accent-purple)" stroke-width="1.5" opacity="0.5"><circle cx="12" cy="5" r="3"/><path d="M12 8v8m-4 0h8"/></svg>`;
  }
}

function updateRelaxTimer() {
  const m = Math.floor(relaxState.timeLeft / 60);
  const s = relaxState.timeLeft % 60;
  document.getElementById('relaxTimer').textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

function relaxNext() {
  if (relaxState.step < relaxState.program.steps.length - 1) {
    relaxState.step++;
    showRelaxStep();
  } else closeRelax();
}

function relaxPrev() {
  if (relaxState.step > 0) { relaxState.step--; showRelaxStep(); }
}

function closeRelax() {
  document.getElementById('relaxModal').classList.remove('show');
  if (relaxState.timer) clearInterval(relaxState.timer);
}

// ========== Tech (黑科技) Features ==========
const TECH_KEYS = ['water', 'sedentary', 'fatigue', 'eye'];
let techState = { water: false, sedentary: false, fatigue: false, eye: false };
let fatigueTracker = null;
let popupOpenTime = Date.now();

async function loadTechState() {
  const res = await chrome.storage.local.get('codefuel-tech');
  const saved = res['codefuel-tech'];
  if (saved) Object.assign(techState, saved);
  TECH_KEYS.forEach(k => {
    const el = document.querySelector(`.toggle[data-tech="${k}"]`);
    if (el) el.classList.toggle('on', techState[k]);
  });
  applyFatigueFilter();
  applyEyeCare();
  // Restore background alarms for active features
  if (techState.water) setupWaterReminder(true);
  if (techState.sedentary) setupSedentaryAlert(true);
}

async function saveTechState() {
  await chrome.storage.local.set({ 'codefuel-tech': techState });
}

function toggleTech(key) {
  techState[key] = !techState[key];
  const el = document.querySelector(`.toggle[data-tech="${key}"]`);
  if (el) el.classList.toggle('on', techState[key]);
  saveTechState();
  switch (key) {
    case 'water': setupWaterReminder(techState[key]); break;
    case 'sedentary': setupSedentaryAlert(techState[key]); break;
    case 'fatigue': applyFatigueFilter(); break;
    case 'eye': applyEyeCare(); break;
  }
}

// 智能水滴提醒：每 45 分钟 chrome.alarms + 通知
function setupWaterReminder(on) {
  if (on) {
    chrome.alarms.create('tech-water', { periodInMinutes: 45 });
  } else {
    chrome.alarms.clear('tech-water');
  }
}

// 久坐脉冲警报：chrome.idle 检测状态，30 分钟后通知
function setupSedentaryAlert(on) {
  if (on) {
    chrome.alarms.create('tech-sedentary', { periodInMinutes: 30 });
  } else {
    chrome.alarms.clear('tech-sedentary');
  }
}

// 疲劳渐变滤镜：按弹窗开启时长给 body 加色调
function applyFatigueFilter() {
  if (fatigueTracker) { clearInterval(fatigueTracker); fatigueTracker = null; }
  document.body.classList.remove('fatigue-mild', 'fatigue-high');
  if (!techState.fatigue) return;
  const update = () => {
    document.body.classList.remove('fatigue-mild', 'fatigue-high');
    const mins = (Date.now() - popupOpenTime) / 60000;
    if (mins >= 15) document.body.classList.add('fatigue-high');
    else if (mins >= 5) document.body.classList.add('fatigue-mild');
  };
  update();
  fatigueTracker = setInterval(update, 30000);
}

// 护眼色温模式：18:00 后给 body 加暖色
function applyEyeCare() {
  document.body.classList.remove('eye-care-warm');
  if (!techState.eye) return;
  const hour = new Date().getHours();
  if (hour >= 18) document.body.classList.add('eye-care-warm');
}

// 黑科技闹钟处理（弹窗开启期间生效）
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'tech-water') {
    chrome.notifications.create('tech-water-notif', {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title: 'CodeFuel 黑科技 — 智能水滴提醒',
      message: '已连续 45 分钟，该补充水分了',
      contextMessage: '保持水分摄入，让大脑保持敏捷',
      priority: 1
    });
  } else if (alarm.name === 'tech-sedentary') {
    chrome.idle.queryState(60, (state) => {
      const stateLabel = state === 'active' ? '活跃' : state === 'idle' ? '空闲' : '锁定';
      chrome.notifications.create('tech-sedentary-notif', {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon128.png'),
        title: 'CodeFuel 黑科技 — 久坐脉冲警报',
        message: '已连续久坐 30 分钟，站起来活动一下！',
        contextMessage: `当前状态：${stateLabel}`,
        priority: 2
      });
    });
  }
});

// ========== Init ==========
document.addEventListener('DOMContentLoaded', () => {
  // Tab switching
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => switchView(tab.dataset.view));
  });

  // Timer controls
  document.getElementById('startBtn').addEventListener('click', toggleTimer);
  document.getElementById('resetBtn').addEventListener('click', resetTimer);
  document.getElementById('skipBtn').addEventListener('click', skipSession);

  // Mode tabs
  document.querySelectorAll('.mode-tab').forEach(tab => {
    tab.addEventListener('click', () => changeMode(tab.dataset.mode));
  });

  // Settings
  document.getElementById('settingsBtn').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // Tech (黑科技) toggles
  document.querySelectorAll('.toggle[data-tech]').forEach(t => {
    t.addEventListener('click', () => toggleTech(t.dataset.tech));
  });
  loadTechState();

  // Initial sync
  syncState();

  // Update timer display every second
  updateInterval = setInterval(async () => {
    if (currentState && currentState.timer.isRunning) {
      currentRemaining = Math.max(0, Math.round((currentState.timer.endTime - Date.now()) / 1000));
      renderTimer();
      // Check if timer ended
      if (currentRemaining <= 0) {
        await syncState();
      }
    }
  }, 1000);

  // Sync state every 5 seconds
  setInterval(syncState, 5000);
});
