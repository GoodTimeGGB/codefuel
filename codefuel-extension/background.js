// ========== CodeFuel Background Service Worker ==========
// 管理计时器、通知、活动检测、数据存储

const MODES = {
  pomodoro: { focus: 25, break: 5, label: '番茄钟' },
  '5217': { focus: 52, break: 17, label: '52/17 法则' },
  custom: { focus: 25, break: 5, label: '自由模式' }
};

const DEFAULT_STATE = {
  timer: {
    mode: 'pomodoro',
    isRunning: false,
    isBreak: false,
    endTime: 0,        // timestamp when current session ends
    pausedRemaining: 0, // seconds left when paused
    currentRound: 1
  },
  settings: {
    focusMin: 25,
    breakMin: 5,
    waterReminder: true,
    sedentaryReminder: true,
    flexibleMode: true,
    soundEnabled: false,
    autoStartBreak: false,
    autoStartFocus: false
  },
  data: {
    todayFocus: 0,
    todayBreaks: 0,
    todayRounds: 0,
    waterCount: 0,
    timeline: [],
    weekData: [],
    streak: 0,
    lastDate: '',
    lastActivity: 0,
    codingActive: false
  }
};

// ========== Storage Helpers ==========
async function getState() {
  const result = await chrome.storage.local.get('codefuel');
  return result.codefuel || JSON.parse(JSON.stringify(DEFAULT_STATE));
}

async function saveState(state) {
  await chrome.storage.local.set({ codefuel: state });
}

async function updateState(updater) {
  const state = await getState();
  updater(state);
  await saveState(state);
  return state;
}

// ========== Date Check ==========
async function checkDateRoll() {
  const state = await getState();
  const today = new Date().toDateString();
  if (state.data.lastDate !== today) {
    // New day: archive yesterday's data
    if (state.data.lastDate) {
      state.data.weekData = state.data.weekData || [];
      state.data.weekData.push({
        date: state.data.lastDate,
        focus: state.data.todayFocus,
        breaks: state.data.todayBreaks
      });
      if (state.data.weekData.length > 7) state.data.weekData.shift();
      if (state.data.todayFocus > 0) {
        state.data.streak = (state.data.streak || 0) + 1;
      }
    }
    state.data.todayFocus = 0;
    state.data.todayBreaks = 0;
    state.data.todayRounds = 0;
    state.data.waterCount = 0;
    state.data.timeline = [];
    state.data.lastDate = today;
    await saveState(state);
  }
}

// ========== Timer Logic ==========
async function startTimer() {
  await checkDateRoll();
  const state = await getState();
  const focusMin = state.settings.focusMin || MODES[state.timer.mode].focus;
  const breakMin = state.settings.breakMin || MODES[state.timer.mode].break;
  const duration = state.timer.isBreak ? breakMin : focusMin;

  state.timer.isRunning = true;
  state.timer.endTime = Date.now() + duration * 60 * 1000;
  state.timer.pausedRemaining = 0;
  await saveState(state);

  // Set alarm for timer end
  await chrome.alarms.clear('codefuel-timer');
  chrome.alarms.create('codefuel-timer', { delayInMinutes: duration });

  // Update badge
  updateBadge(state);

  // Notify content scripts
  broadcastToContent({ type: 'TIMER_STARTED', isBreak: state.timer.isBreak, duration });
}

async function pauseTimer() {
  const state = await getState();
  if (!state.timer.isRunning) return;

  const remaining = Math.max(0, Math.round((state.timer.endTime - Date.now()) / 1000));
  state.timer.isRunning = false;
  state.timer.pausedRemaining = remaining;
  await saveState(state);

  await chrome.alarms.clear('codefuel-timer');
  updateBadge(state);
  broadcastToContent({ type: 'TIMER_PAUSED' });
}

async function resetTimer() {
  const state = await getState();
  const focusMin = state.settings.focusMin || MODES[state.timer.mode].focus;
  state.timer.isRunning = false;
  state.timer.isBreak = false;
  state.timer.endTime = 0;
  state.timer.pausedRemaining = focusMin * 60;
  state.timer.currentRound = 1;
  await saveState(state);

  await chrome.alarms.clear('codefuel-timer');
  updateBadge(state);
  broadcastToContent({ type: 'TIMER_RESET' });
}

async function skipSession() {
  await onTimerEnd(true);
}

async function setMode(mode) {
  const state = await getState();
  state.timer.mode = mode;
  const focusMin = state.settings.focusMin || MODES[mode].focus;
  state.timer.isRunning = false;
  state.timer.isBreak = false;
  state.timer.endTime = 0;
  state.timer.pausedRemaining = focusMin * 60;
  await saveState(state);
  await chrome.alarms.clear('codefuel-timer');
  updateBadge(state);
}

async function onTimerEnd(skipped = false) {
  await checkDateRoll();
  const state = await getState();

  if (!state.timer.isBreak) {
    // Focus session ended
    const focusMin = state.settings.focusMin || MODES[state.timer.mode].focus;
    state.data.todayFocus += focusMin;
    state.data.todayRounds++;
    state.data.timeline.push({
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      type: 'focus',
      duration: focusMin
    });

    // Start break
    state.timer.isBreak = true;
    const breakMin = state.settings.breakMin || MODES[state.timer.mode].break;
    state.timer.endTime = Date.now() + breakMin * 60 * 1000;

    if (!skipped) {
      showBreakNotification(breakMin);
    }

    broadcastToContent({ type: 'BREAK_STARTED', duration: breakMin });

    // Auto-start break or wait
    if (state.settings.autoStartBreak || skipped) {
      state.timer.isRunning = true;
      chrome.alarms.create('codefuel-timer', { delayInMinutes: breakMin });
    } else {
      state.timer.isRunning = false;
      state.timer.pausedRemaining = breakMin * 60;
    }
  } else {
    // Break ended
    const breakMin = state.settings.breakMin || MODES[state.timer.mode].break;
    state.data.todayBreaks++;
    state.data.timeline.push({
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      type: 'break',
      duration: breakMin
    });

    // Start next focus
    state.timer.isBreak = false;
    state.timer.currentRound++;
    const focusMin = state.settings.focusMin || MODES[state.timer.mode].focus;
    state.timer.endTime = Date.now() + focusMin * 60 * 1000;

    if (!skipped) {
      showFocusNotification(focusMin);
    }

    broadcastToContent({ type: 'FOCUS_STARTED', duration: focusMin });

    if (state.settings.autoStartFocus || skipped) {
      state.timer.isRunning = true;
      chrome.alarms.create('codefuel-timer', { delayInMinutes: focusMin });
    } else {
      state.timer.isRunning = false;
      state.timer.pausedRemaining = focusMin * 60;
    }
  }

  await saveState(state);
  updateBadge(state);
}

// ========== Get remaining time ==========
async function getRemainingTime() {
  const state = await getState();
  if (state.timer.isRunning) {
    return Math.max(0, Math.round((state.timer.endTime - Date.now()) / 1000));
  }
  return state.timer.pausedRemaining || 0;
}

// ========== Notifications ==========
function showBreakNotification(breakMin) {
  const suggestions = [
    '站起来走动一下，伸展身体',
    '喝杯水，补充水分',
    '远眺窗外，放松眼睛',
    '闭眼休息，深呼吸几次',
    '做几个简单的拉伸动作'
  ];
  chrome.notifications.create('codefuel-break', {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'CodeFuel — 休息时间到！',
    message: suggestions[Math.floor(Math.random() * suggestions.length)],
    contextMessage: `休息 ${breakMin} 分钟，放松一下再继续`,
    priority: 2,
    buttons: [
      { title: '开始休息' },
      { title: '跳过休息' }
    ],
    requireInteraction: true
  });
}

function showFocusNotification(focusMin) {
  chrome.notifications.create('codefuel-focus', {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'CodeFuel — 专注时间到！',
    message: `开始第 ${0} 轮专注编码，时长 ${focusMin} 分钟`,
    contextMessage: '保持专注，你做得很好！',
    priority: 1,
    buttons: [
      { title: '开始专注' },
      { title: '稍后开始' }
    ],
    requireInteraction: false
  });
}

function showWaterNotification() {
  chrome.notifications.create('codefuel-water', {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'CodeFuel — 该喝水了',
    message: '保持水分摄入，让大脑保持敏捷',
    contextMessage: '点击图标记录饮水',
    priority: 1
  });
}

function showSedentaryNotification() {
  chrome.notifications.create('codefuel-sedentary', {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'CodeFuel — 久坐提醒',
    message: '你已连续编码超过 1 小时，建议站起来活动一下',
    contextMessage: '久坐危害健康，动一动更高效',
    priority: 2
  });
}

// ========== Badge Update ==========
async function updateBadge(state) {
  if (state.timer.isRunning) {
    const remaining = state.timer.isBreak
      ? Math.round((state.timer.endTime - Date.now()) / 60000)
      : Math.round((state.timer.endTime - Date.now()) / 60000);
    if (remaining >= 0) {
      chrome.action.setBadgeText({ text: String(remaining) });
      chrome.action.setBadgeBackgroundColor({
        color: state.timer.isBreak ? '#00d4ff' : '#00e68a'
      });
    }
  } else if (state.timer.pausedRemaining > 0) {
    const remaining = Math.round(state.timer.pausedRemaining / 60);
    chrome.action.setBadgeText({ text: String(remaining) + 'm' });
    chrome.action.setBadgeBackgroundColor({ color: '#64748b' });
  } else {
    chrome.action.setBadgeText({ text: '' });
  }
}

// ========== Activity Detection ==========
let lastActivityCheck = 0;
let continuousCodingStart = 0;

async function onCodingActivity() {
  const state = await getState();
  const now = Date.now();
  state.data.lastActivity = now;
  state.data.codingActive = true;

  // Check sedentary (1 hour continuous)
  if (state.settings.sedentaryReminder) {
    if (continuousCodingStart === 0) {
      continuousCodingStart = now;
    } else if (now - continuousCodingStart > 60 * 60 * 1000) {
      showSedentaryNotification();
      continuousCodingStart = now; // Reset to avoid spam
    }
  }

  await saveState(state);
}

// Check idle state every minute
chrome.idle.onStateChanged.addListener(async (idleState) => {
  if (idleState === 'idle' || idleState === 'locked') {
    const state = await getState();
    state.data.codingActive = false;
    continuousCodingStart = 0;
    await saveState(state);
  } else if (idleState === 'active') {
    continuousCodingStart = 0;
  }
});

// ========== Water Reminder ==========
async function setupWaterReminder() {
  const state = await getState();
  if (state.settings.waterReminder) {
    await chrome.alarms.create('codefuel-water', { periodInMinutes: 30 });
  } else {
    await chrome.alarms.clear('codefuel-water');
  }
}

// ========== Broadcast to Content Scripts ==========
function broadcastToContent(message) {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, message).catch(() => {});
    });
  });
}

// ========== Alarm Handler ==========
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'codefuel-timer') {
    await onTimerEnd(false);
  } else if (alarm.name === 'codefuel-water') {
    const state = await getState();
    if (state.settings.waterReminder && state.data.waterCount < 8) {
      showWaterNotification();
    }
  } else if (alarm.name === 'codefuel-badge-update') {
    const state = await getState();
    if (state.timer.isRunning) {
      updateBadge(state);
    }
  }
});

// ========== Notification Button Handler ==========
chrome.notifications.onButtonClicked.addListener(async (notificationId, buttonIndex) => {
  if (notificationId === 'codefuel-break') {
    if (buttonIndex === 0) {
      // Start break
      await startTimer();
    } else {
      // Skip break
      await skipSession();
    }
    chrome.notifications.clear(notificationId);
  } else if (notificationId === 'codefuel-focus') {
    if (buttonIndex === 0) {
      await startTimer();
    }
    chrome.notifications.clear(notificationId);
  } else if (notificationId === 'codefuel-water') {
    // Increment water count
    await updateState(state => {
      state.data.waterCount = Math.min(8, state.data.waterCount + 1);
    });
    chrome.notifications.clear(notificationId);
  }
});

// ========== Message Handler (from popup & content) ==========
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    switch (message.type) {
      case 'GET_STATE':
        await checkDateRoll();
        const state = await getState();
        const remaining = await getRemainingTime();
        sendResponse({ state, remaining });
        break;

      case 'START_TIMER':
        await startTimer();
        sendResponse({ success: true });
        break;

      case 'PAUSE_TIMER':
        await pauseTimer();
        sendResponse({ success: true });
        break;

      case 'RESET_TIMER':
        await resetTimer();
        sendResponse({ success: true });
        break;

      case 'SKIP_SESSION':
        await skipSession();
        sendResponse({ success: true });
        break;

      case 'SET_MODE':
        await setMode(message.mode);
        sendResponse({ success: true });
        break;

      case 'UPDATE_SETTINGS':
        await updateState(s => {
          Object.assign(s.settings, message.settings);
        });
        await setupWaterReminder();
        sendResponse({ success: true });
        break;

      case 'ADD_WATER':
        await updateState(s => {
          s.data.waterCount = Math.min(8, s.data.waterCount + (message.count || 1));
        });
        sendResponse({ success: true });
        break;

      case 'SET_WATER':
        await updateState(s => {
          s.data.waterCount = Math.max(0, Math.min(8, message.count));
        });
        sendResponse({ success: true });
        break;

      case 'CLEAR_TODAY':
        await updateState(s => {
          s.data.todayFocus = 0;
          s.data.todayBreaks = 0;
          s.data.todayRounds = 0;
          s.data.waterCount = 0;
          s.data.timeline = [];
        });
        sendResponse({ success: true });
        break;

      case 'CLEAR_ALL':
        await chrome.storage.local.remove('codefuel');
        sendResponse({ success: true });
        break;

      case 'CODING_ACTIVITY':
        await onCodingActivity();
        sendResponse({ success: true });
        break;

      case 'GET_REMAINING':
        const rem = await getRemainingTime();
        sendResponse({ remaining: rem });
        break;

      default:
        sendResponse({ error: 'Unknown message type' });
    }
  })();
  return true; // Keep channel open for async response
});

// ========== Keyboard Shortcuts ==========
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-timer') {
    const state = await getState();
    if (state.timer.isRunning) {
      await pauseTimer();
    } else {
      await startTimer();
    }
  } else if (command === 'skip-session') {
    await skipSession();
  }
});

// ========== Initialize ==========
chrome.runtime.onInstalled.addListener(async () => {
  console.log('CodeFuel installed');
  await checkDateRoll();

  // Set default state if none exists
  const state = await getState();
  if (!state.timer.pausedRemaining) {
    state.timer.pausedRemaining = (state.settings.focusMin || 25) * 60;
    await saveState(state);
  }

  // Setup periodic badge update
  chrome.alarms.create('codefuel-badge-update', { periodInMinutes: 1 });

  // Setup water reminder
  await setupWaterReminder();

  // Set idle detection threshold (15 seconds)
  chrome.idle.setDetectionInterval(15);

  // Open welcome page
  chrome.tabs.create({ url: 'options/options.html' });
});

chrome.runtime.onStartup.addListener(async () => {
  await checkDateRoll();
  chrome.alarms.create('codefuel-badge-update', { periodInMinutes: 1 });
  await setupWaterReminder();
  chrome.idle.setDetectionInterval(15);
});
