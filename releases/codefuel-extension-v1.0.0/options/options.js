// ========== CodeFuel Options Page Logic ==========

function sendMessage(msg) {
  return new Promise(resolve => chrome.runtime.sendMessage(msg, resolve));
}

async function getState() {
  const resp = await sendMessage({ type: 'GET_STATE' });
  return resp?.state;
}

async function init() {
  const state = await getState();
  if (!state) return;
  const s = state.settings;

  // Set values
  document.getElementById('setMode').value = state.timer.mode;
  document.getElementById('setFocus').value = s.focusMin;
  document.getElementById('focusVal').textContent = s.focusMin + 'm';
  document.getElementById('setBreak').value = s.breakMin;
  document.getElementById('breakVal').textContent = s.breakMin + 'm';
  document.getElementById('setAutoBreak').classList.toggle('on', s.autoStartBreak);
  document.getElementById('setAutoFocus').classList.toggle('on', s.autoStartFocus);
  document.getElementById('setWater').classList.toggle('on', s.waterReminder);
  document.getElementById('setSedentary').classList.toggle('on', s.sedentaryReminder);
  document.getElementById('setFlexible').classList.toggle('on', s.flexibleMode);
  document.getElementById('setSound').classList.toggle('on', s.soundEnabled);
}

async function saveSettings() {
  const settings = {
    focusMin: parseInt(document.getElementById('setFocus').value),
    breakMin: parseInt(document.getElementById('setBreak').value),
    autoStartBreak: document.getElementById('setAutoBreak').classList.contains('on'),
    autoStartFocus: document.getElementById('setAutoFocus').classList.contains('on'),
    waterReminder: document.getElementById('setWater').classList.contains('on'),
    sedentaryReminder: document.getElementById('setSedentary').classList.contains('on'),
    flexibleMode: document.getElementById('setFlexible').classList.contains('on'),
    soundEnabled: document.getElementById('setSound').classList.contains('on')
  };
  await sendMessage({ type: 'UPDATE_SETTINGS', settings });

  // Also update mode
  const mode = document.getElementById('setMode').value;
  await sendMessage({ type: 'SET_MODE', mode });
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
  init();

  // Toggle switches
  document.querySelectorAll('.toggle').forEach(t => {
    t.addEventListener('click', async () => {
      t.classList.toggle('on');
      await saveSettings();
    });
  });

  // Range inputs
  document.getElementById('setFocus').addEventListener('input', e => {
    document.getElementById('focusVal').textContent = e.target.value + 'm';
  });
  document.getElementById('setFocus').addEventListener('change', saveSettings);
  document.getElementById('setBreak').addEventListener('input', e => {
    document.getElementById('breakVal').textContent = e.target.value + 'm';
  });
  document.getElementById('setBreak').addEventListener('change', saveSettings);

  // Mode select
  document.getElementById('setMode').addEventListener('change', saveSettings);

  // Data management
  document.getElementById('clearToday').addEventListener('click', async () => {
    if (confirm('确定清空今日所有数据吗？')) {
      await sendMessage({ type: 'CLEAR_TODAY' });
      alert('今日数据已清空');
    }
  });

  document.getElementById('clearAll').addEventListener('click', async () => {
    if (confirm('确定删除所有数据吗？此操作不可恢复！')) {
      await sendMessage({ type: 'CLEAR_ALL' });
      alert('所有数据已删除');
    }
  });
});
