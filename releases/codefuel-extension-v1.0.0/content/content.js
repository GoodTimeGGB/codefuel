// ========== CodeFuel Content Script ==========
// 检测编码活动并向 background 报告

(() => {
  // 编码相关网站检测
  const CODING_SITES = [
    'github.com', 'gitlab.com', 'bitbucket.org',
    'stackoverflow.com', 'codepen.io', 'codesandbox.io',
    'replit.com', 'leetcode.com', 'hackerrank.com',
    'vscode.dev', 'vscode-web', 'stackblitz.com',
    'code.visualstudio.com', 'jsfiddle.net',
    'localhost', '127.0.0.1'
  ];

  const currentHost = location.hostname;
  const isCodingSite = CODING_SITES.some(site => currentHost.includes(site));

  // 检测页面是否包含代码编辑器
  function detectCodeEditor() {
    const selectors = [
      '.monaco-editor',           // VS Code / Monaco
      '.CodeMirror',              // CodeMirror
      '.ace_editor',              // ACE Editor
      '[role="textbox"][contenteditable]',
      'textarea',
      '.cm-editor',               // CodeMirror 6
      '.prism-editor',
      '.react-codemirror2'
    ];
    return selectors.some(s => document.querySelector(s));
  }

  // 检测是否在 IDE iframe 中
  function isIDEEnvironment() {
    return isCodingSite || detectCodeEditor();
  }

  // 活动追踪
  let lastActivityTime = 0;
  let activityThrottle = 5000; // 5秒节流
  let keyCount = 0;
  let mouseCount = 0;
  let isActive = false;

  function reportActivity() {
    const now = Date.now();
    if (now - lastActivityTime < activityThrottle) return;
    lastActivityTime = now;

    // 向 background 报告活动
    chrome.runtime.sendMessage({
      type: 'CODING_ACTIVITY',
      url: location.hostname,
      isIDE: isIDEEnvironment(),
      keyCount: keyCount,
      mouseCount: mouseCount
    }).catch(() => {});

    // 重置计数
    keyCount = 0;
    mouseCount = 0;
  }

  // 监听键盘活动
  document.addEventListener('keydown', (e) => {
    // 忽略修饰键单独按下
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)) return;
    keyCount++;
    if (keyCount + mouseCount > 10) {
      reportActivity();
    }
  }, { passive: true });

  // 监听鼠标活动
  document.addEventListener('mousemove', () => {
    mouseCount++;
  }, { passive: true, once: false });

  document.addEventListener('click', () => {
    mouseCount++;
    reportActivity();
  }, { passive: true });

  // 定期报告活动状态
  setInterval(() => {
    if (keyCount > 0 || mouseCount > 5) {
      reportActivity();
    }
  }, 10000);

  // ========== 接收来自 background 的消息 ==========
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'TIMER_STARTED') {
      showInlineReminder('timer-started', message.isBreak);
    } else if (message.type === 'BREAK_STARTED') {
      showInlineReminder('break', message.duration);
    } else if (message.type === 'FOCUS_STARTED') {
      showInlineReminder('focus', message.duration);
    } else if (message.type === 'TIMER_PAUSED') {
      // 静默处理
    } else if (message.type === 'TIMER_RESET') {
      // 静默处理
    }
    sendResponse({ received: true });
  });

  // ========== 内联提醒（柔性提醒，不弹窗打断）==========
  let reminderElement = null;

  function showInlineReminder(type, data) {
    // 移除已有提醒
    removeInlineReminder();

    const messages = {
      'break': { text: `休息时间到！放松 ${data} 分钟`, color: '#00d4ff', icon: '☕' },
      'focus': { text: `开始专注编码 ${data} 分钟`, color: '#00e68a', icon: '🚀' },
      'timer-started': {
        text: data ? '休息开始' : '专注开始',
        color: data ? '#00d4ff' : '#00e68a',
        icon: data ? '☕' : '⌨️'
      }
    };

    const msg = messages[type];
    if (!msg) return;

    // 创建提醒元素
    reminderElement = document.createElement('div');
    reminderElement.id = 'codefuel-reminder';
    reminderElement.style.cssText = `
      position: fixed;
      top: 16px;
      right: 16px;
      z-index: 2147483647;
      background: rgba(17, 24, 39, 0.95);
      backdrop-filter: blur(12px);
      border: 1px solid ${msg.color};
      border-radius: 12px;
      padding: 12px 20px;
      display: flex;
      align-items: center;
      gap: 10px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 13px;
      color: #e2e8f0;
      box-shadow: 0 4px 20px rgba(0,0,0,0.3), 0 0 12px ${msg.color}33;
      animation: codefuel-slide-in 0.3s ease-out;
      max-width: 320px;
      transition: opacity 0.3s, transform 0.3s;
    `;

    reminderElement.innerHTML = `
      <span style="font-size:18px">${msg.icon}</span>
      <span style="font-weight:600">${msg.text}</span>
      <span style="color:#64748b;font-size:11px;margin-left:4px">CodeFuel</span>
    `;

    // 添加动画样式
    if (!document.getElementById('codefuel-style')) {
      const style = document.createElement('style');
      style.id = 'codefuel-style';
      style.textContent = `
        @keyframes codefuel-slide-in {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes codefuel-slide-out {
          from { opacity: 1; transform: translateX(0); }
          to { opacity: 0; transform: translateX(20px); }
        }
        #codefuel-reminder:hover { opacity: 0.7; }
      `;
      document.head.appendChild(style);
    }

    document.body.appendChild(reminderElement);

    // 5秒后自动消失
    setTimeout(() => {
      removeInlineReminder();
    }, 5000);
  }

  function removeInlineReminder() {
    if (reminderElement && reminderElement.parentNode) {
      reminderElement.style.animation = 'codefuel-slide-out 0.3s ease-in';
      setTimeout(() => {
        if (reminderElement && reminderElement.parentNode) {
          reminderElement.parentNode.removeChild(reminderElement);
        }
        reminderElement = null;
      }, 300);
    }
  }

  // 初始检测
  if (isIDEEnvironment()) {
    console.log('[CodeFuel] 编码环境检测到:', currentHost);
  }
})();
