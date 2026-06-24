const vscode = require('vscode');

// ============================================================
// 全局状态变量
// ============================================================
let statusBarItem;
let timerInterval;
let timeLeft;          // 剩余秒数
let isRunning = false; // 计时器是否运行中
let isFocusMode = true;// true=专注模式, false=休息模式
let waterReminderInterval;
let lastFileChangeTime;
let sedentaryCheckInterval;
let currentPanel;
let currentMode = 'pomodoro'; // pomodoro | 5217 | custom

// 常量
const WATER_INTERVAL_MS = 45 * 60 * 1000;      // 喝水提醒间隔：45 分钟
const SEDENTARY_THRESHOLD_MS = 30 * 60 * 1000;  // 久坐阈值：30 分钟
const SEDENTARY_CHECK_MS = 60 * 1000;            // 久坐检测频率：1 分钟

// ============================================================
// 插件激活入口
// ============================================================
function activate(context) {
    // 读取配置
    const config = vscode.workspace.getConfiguration('codefuel');
    const focusMin = config.get('focusMin', 25);
    timeLeft = focusMin * 60;

    // 从 globalState 恢复状态
    const savedState = context.globalState.get('codefuel.timerState');
    if (savedState) {
        timeLeft = savedState.timeLeft !== undefined ? savedState.timeLeft : timeLeft;
        isFocusMode = savedState.isFocusMode !== undefined ? savedState.isFocusMode : true;
        isRunning = false; // 重启后不自动恢复运行，需手动启动
        currentMode = savedState.currentMode || 'pomodoro';
    }

    // 创建状态栏项
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    statusBarItem.command = 'codefuel.start';
    statusBarItem.tooltip = 'CodeFuel — 点击开始/暂停计时';
    statusBarItem.show();
    updateStatusBar();

    // 注册命令
    context.subscriptions.push(
        vscode.commands.registerCommand('codefuel.start', () => toggleTimer(context)),
        vscode.commands.registerCommand('codefuel.stop', () => stopTimer(context)),
        vscode.commands.registerCommand('codefuel.showPanel', () => showPanel(context))
    );

    // 监听文件修改，用于久坐检测
    lastFileChangeTime = Date.now();
    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument(() => {
            lastFileChangeTime = Date.now();
        }),
        vscode.workspace.onDidSaveTextDocument(() => {
            lastFileChangeTime = Date.now();
        })
    );

    // 启动喝水提醒
    if (config.get('waterReminder', true)) {
        startWaterReminder();
    }

    // 启动久坐检测
    if (config.get('sedentaryAlert', true)) {
        startSedentaryCheck();
    }

    // 监听配置变化
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('codefuel')) {
                handleConfigChange(context);
            }
        })
    );

    context.subscriptions.push(statusBarItem);
}

// ============================================================
// 计时器核心逻辑
// ============================================================
function toggleTimer(context) {
    if (isRunning) {
        pauseTimer(context);
    } else {
        startTimer(context);
    }
}

function startTimer(context) {
    isRunning = true;
    saveState(context);

    timerInterval = setInterval(() => {
        timeLeft--;

        if (timeLeft <= 0) {
            // 模式切换
            isFocusMode = !isFocusMode;
            const config = vscode.workspace.getConfiguration('codefuel');
            timeLeft = isFocusMode
                ? config.get('focusMin', 25) * 60
                : config.get('breakMin', 5) * 60;

            if (!isFocusMode) {
                // 进入休息模式
                vscode.window.showInformationMessage(
                    'CodeFuel: 专注时间结束！该休息一下了 ☕ 起来活动活动吧～'
                );
            } else {
                // 回到专注模式
                vscode.window.showInformationMessage(
                    'CodeFuel: 休息结束！继续加油 ⌨️'
                );
            }
            saveState(context);
        }

        updateStatusBar();
        sendStateToWebview();
    }, 1000);

    updateStatusBar();
    sendStateToWebview();
}

function pauseTimer(context) {
    isRunning = false;
    clearInterval(timerInterval);
    saveState(context);
    updateStatusBar();
    sendStateToWebview();
}

function stopTimer(context) {
    isRunning = false;
    clearInterval(timerInterval);
    const config = vscode.workspace.getConfiguration('codefuel');
    timeLeft = config.get('focusMin', 25) * 60;
    isFocusMode = true;
    saveState(context);
    updateStatusBar();
    sendStateToWebview();
}

// ============================================================
// 状态栏更新
// ============================================================
function updateStatusBar() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    const icon = isFocusMode ? '⌨️' : '☕';
    const status = isRunning ? '' : ' ⏸';
    statusBarItem.text = `${timeStr} ${icon}${status}`;
    statusBarItem.tooltip = `CodeFuel — ${isFocusMode ? '专注' : '休息'}模式 — 点击${isRunning ? '暂停' : '开始'}`;
}

// ============================================================
// 状态持久化
// ============================================================
function saveState(context) {
    context.globalState.update('codefuel.timerState', {
        timeLeft,
        isFocusMode,
        isRunning,
        currentMode
    });
}

// ============================================================
// 喝水提醒
// ============================================================
function startWaterReminder() {
    waterReminderInterval = setInterval(() => {
        vscode.window.showInformationMessage(
            'CodeFuel: 该喝水了！💧 保持水分摄入有助于提高专注力。'
        );
    }, WATER_INTERVAL_MS);
}

// ============================================================
// 久坐检测
// ============================================================
function startSedentaryCheck() {
    sedentaryCheckInterval = setInterval(() => {
        const idleTime = Date.now() - lastFileChangeTime;
        if (idleTime >= SEDENTARY_THRESHOLD_MS) {
            vscode.window.showWarningMessage(
                'CodeFuel: 你已经 30 分钟没有活动了！🧘 站起来伸展一下吧～'
            );
            // 重置时间避免重复提醒
            lastFileChangeTime = Date.now();
        }
    }, SEDENTARY_CHECK_MS);
}

// ============================================================
// 配置变化处理
// ============================================================
function handleConfigChange(context) {
    const config = vscode.workspace.getConfiguration('codefuel');

    // 喝水提醒开关
    if (config.get('waterReminder', true)) {
        if (!waterReminderInterval) {
            startWaterReminder();
        }
    } else {
        clearInterval(waterReminderInterval);
        waterReminderInterval = undefined;
    }

    // 久坐提醒开关
    if (config.get('sedentaryAlert', true)) {
        if (!sedentaryCheckInterval) {
            startSedentaryCheck();
        }
    } else {
        clearInterval(sedentaryCheckInterval);
        sedentaryCheckInterval = undefined;
    }

    // 如果计时器未运行，更新默认时间
    if (!isRunning) {
        timeLeft = isFocusMode
            ? config.get('focusMin', 25) * 60
            : config.get('breakMin', 5) * 60;
        updateStatusBar();
        sendStateToWebview();
    }
}

// ============================================================
// Webview 面板
// ============================================================
function showPanel(context) {
    if (currentPanel) {
        currentPanel.reveal(vscode.ViewColumn.One);
        return;
    }

    currentPanel = vscode.window.createWebviewPanel(
        'codefuelPanel',
        'CodeFuel — 程序员加油站',
        vscode.ViewColumn.One,
        {
            enableScripts: true,
            retainContextWhenHidden: true
        }
    );

    currentPanel.webview.html = getWebviewContent();

    // 接收来自 webview 的消息
    currentPanel.webview.onDidReceiveMessage(
        message => {
            switch (message.command) {
                case 'start':
                    startTimer(context);
                    break;
                case 'pause':
                    pauseTimer(context);
                    break;
                case 'reset':
                    stopTimer(context);
                    break;
                case 'setMode':
                    handleSetMode(context, message.mode);
                    break;
                case 'getState':
                    sendStateToWebview();
                    break;
            }
        },
        undefined,
        context.subscriptions
    );

    currentPanel.onDidDispose(
        () => {
            currentPanel = undefined;
        },
        undefined,
        context.subscriptions
    );

    // 发送初始状态
    setTimeout(() => sendStateToWebview(), 200);
}

// ============================================================
// 模式切换
// ============================================================
function handleSetMode(context, mode) {
    const config = vscode.workspace.getConfiguration('codefuel');
    let focusMin, breakMin;

    switch (mode) {
        case 'pomodoro':
            focusMin = 25;
            breakMin = 5;
            break;
        case '5217':
            focusMin = 52;
            breakMin = 17;
            break;
        case 'custom':
            focusMin = config.get('focusMin', 25);
            breakMin = config.get('breakMin', 5);
            break;
        default:
            return;
    }

    currentMode = mode;
    isFocusMode = true;
    isRunning = false;
    clearInterval(timerInterval);
    timeLeft = focusMin * 60;
    saveState(context);
    updateStatusBar();
    sendStateToWebview();
}

// ============================================================
// 向 webview 发送状态
// ============================================================
function sendStateToWebview() {
    if (currentPanel) {
        const config = vscode.workspace.getConfiguration('codefuel');
        currentPanel.webview.postMessage({
            command: 'stateUpdate',
            timeLeft: timeLeft,
            isRunning: isRunning,
            isFocusMode: isFocusMode,
            focusMin: config.get('focusMin', 25),
            breakMin: config.get('breakMin', 5),
            currentMode: currentMode
        });
    }
}

// ============================================================
// Webview HTML 内容（自包含，内联 CSS + JS）
// ============================================================
function getWebviewContent() {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CodeFuel — 程序员加油站</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            background-color: #1e1e1e;
            color: #d4d4d4;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            padding: 20px;
        }
        .container {
            text-align: center;
            max-width: 520px;
            width: 100%;
        }
        h1 {
            color: #00e68a;
            font-size: 28px;
            margin-bottom: 6px;
            letter-spacing: 1px;
        }
        .subtitle {
            color: #808080;
            font-size: 13px;
            margin-bottom: 32px;
        }
        /* 模式标签 */
        .mode-tabs {
            display: flex;
            justify-content: center;
            gap: 10px;
            margin-bottom: 36px;
            flex-wrap: wrap;
        }
        .mode-tab {
            background: #2d2d2d;
            color: #d4d4d4;
            border: 1px solid #3c3c3c;
            padding: 8px 18px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 13px;
            transition: all 0.2s ease;
        }
        .mode-tab:hover {
            background: #3c3c3c;
            border-color: #00e68a;
        }
        .mode-tab.active {
            background: #00e68a;
            color: #1e1e1e;
            border-color: #00e68a;
            font-weight: 600;
        }
        /* 圆形计时器 */
        .timer-circle {
            position: relative;
            width: 280px;
            height: 280px;
            margin: 0 auto 36px;
        }
        .timer-circle svg {
            transform: rotate(-90deg);
        }
        .bg-circle {
            fill: none;
            stroke: #2d2d2d;
            stroke-width: 8;
        }
        .progress-circle {
            fill: none;
            stroke: #00e68a;
            stroke-width: 8;
            stroke-linecap: round;
            transition: stroke-dashoffset 0.95s linear, stroke 0.3s ease;
        }
        .timer-text {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            text-align: center;
        }
        .timer-text .time {
            font-size: 52px;
            font-weight: 300;
            color: #d4d4d4;
            font-variant-numeric: tabular-nums;
            letter-spacing: 2px;
        }
        .timer-text .mode-label {
            font-size: 14px;
            color: #00e68a;
            margin-top: 6px;
            transition: color 0.3s ease;
        }
        /* 控制按钮 */
        .controls {
            display: flex;
            justify-content: center;
            gap: 16px;
            margin-bottom: 36px;
        }
        .btn {
            background: #2d2d2d;
            color: #d4d4d4;
            border: 1px solid #3c3c3c;
            padding: 12px 36px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 15px;
            transition: all 0.2s ease;
            min-width: 110px;
        }
        .btn:hover {
            background: #3c3c3c;
            border-color: #00e68a;
        }
        .btn-primary {
            background: #00e68a;
            color: #1e1e1e;
            border-color: #00e68a;
            font-weight: 600;
        }
        .btn-primary:hover {
            background: #00cc7a;
            border-color: #00cc7a;
        }
        /* 统计信息 */
        .stats {
            display: flex;
            justify-content: center;
            gap: 50px;
            margin-top: 8px;
            padding-top: 24px;
            border-top: 1px solid #2d2d2d;
        }
        .stat {
            text-align: center;
        }
        .stat-value {
            font-size: 24px;
            color: #00e68a;
            font-weight: 600;
        }
        .stat-label {
            font-size: 12px;
            color: #808080;
            margin-top: 6px;
        }
        /* 健康提示 */
        .tips {
            margin-top: 28px;
            padding: 14px 20px;
            background: #252526;
            border: 1px solid #3c3c3c;
            border-radius: 8px;
            font-size: 12px;
            color: #888;
            line-height: 1.8;
        }
        .tips strong {
            color: #00e68a;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>CodeFuel</h1>
        <p class="subtitle">程序员加油站 · 健康编程伴侣</p>

        <div class="mode-tabs">
            <button class="mode-tab active" data-mode="pomodoro">番茄钟 25/5</button>
            <button class="mode-tab" data-mode="5217">52/17 法则</button>
            <button class="mode-tab" data-mode="custom">自定义</button>
        </div>

        <div class="timer-circle">
            <svg width="280" height="280">
                <circle class="bg-circle" cx="140" cy="140" r="130"></circle>
                <circle class="progress-circle" cx="140" cy="140" r="130" id="progressCircle"></circle>
            </svg>
            <div class="timer-text">
                <div class="time" id="timeDisplay">25:00</div>
                <div class="mode-label" id="modeLabel">专注模式</div>
            </div>
        </div>

        <div class="controls">
            <button class="btn btn-primary" id="startBtn">开始</button>
            <button class="btn" id="resetBtn">重置</button>
        </div>

        <div class="stats">
            <div class="stat">
                <div class="stat-value" id="completedSessions">0</div>
                <div class="stat-label">完成番茄数</div>
            </div>
            <div class="stat">
                <div class="stat-value" id="totalFocusTime">0m</div>
                <div class="stat-label">专注总时长</div>
            </div>
        </div>

        <div class="tips">
            <strong>健康提示</strong><br>
            每 45 分钟记得喝水 💧 · 久坐 30 分钟请起身活动 🧘 · 劳逸结合效率更高
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        const RADIUS = 130;
        const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

        // 当前状态
        let state = {
            timeLeft: 1500,
            isRunning: false,
            isFocusMode: true,
            focusMin: 25,
            breakMin: 5,
            currentMode: 'pomodoro',
            totalTime: 1500
        };

        let completedSessions = 0;
        let totalFocusMinutes = 0;

        // DOM 元素
        const progressCircle = document.getElementById('progressCircle');
        const timeDisplay = document.getElementById('timeDisplay');
        const modeLabel = document.getElementById('modeLabel');
        const startBtn = document.getElementById('startBtn');
        const resetBtn = document.getElementById('resetBtn');
        const modeTabs = document.querySelectorAll('.mode-tab');
        const completedEl = document.getElementById('completedSessions');
        const totalFocusEl = document.getElementById('totalFocusTime');

        // 初始化圆形进度条
        progressCircle.style.strokeDasharray = CIRCUMFERENCE;
        progressCircle.style.strokeDashoffset = 0;

        // 格式化时间
        function formatTime(seconds) {
            const m = Math.floor(seconds / 60);
            const s = seconds % 60;
            return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        }

        // 更新显示
        function updateDisplay() {
            timeDisplay.textContent = formatTime(state.timeLeft);
            modeLabel.textContent = state.isFocusMode ? '专注模式' : '休息模式';
            startBtn.textContent = state.isRunning ? '暂停' : '开始';

            // 计算进度
            const progress = state.totalTime > 0 ? state.timeLeft / state.totalTime : 0;
            const offset = CIRCUMFERENCE * (1 - progress);
            progressCircle.style.strokeDashoffset = offset;

            // 根据模式切换颜色
            if (state.isFocusMode) {
                progressCircle.style.stroke = '#00e68a';
                modeLabel.style.color = '#00e68a';
            } else {
                progressCircle.style.stroke = '#4fc3f7';
                modeLabel.style.color = '#4fc3f7';
            }

            // 更新模式标签高亮
            modeTabs.forEach(tab => {
                if (tab.dataset.mode === state.currentMode) {
                    tab.classList.add('active');
                } else {
                    tab.classList.remove('active');
                }
            });
        }

        // 开始/暂停按钮
        startBtn.addEventListener('click', () => {
            if (state.isRunning) {
                vscode.postMessage({ command: 'pause' });
            } else {
                vscode.postMessage({ command: 'start' });
            }
        });

        // 重置按钮
        resetBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'reset' });
        });

        // 模式切换
        modeTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                modeTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                vscode.postMessage({ command: 'setMode', mode: tab.dataset.mode });
            });
        });

        // 接收来自扩展的消息
        window.addEventListener('message', event => {
            const message = event.data;
            if (message.command === 'stateUpdate') {
                const wasFocusMode = state.isFocusMode;

                state = {
                    timeLeft: message.timeLeft,
                    isRunning: message.isRunning,
                    isFocusMode: message.isFocusMode,
                    focusMin: message.focusMin,
                    breakMin: message.breakMin,
                    currentMode: message.currentMode,
                    totalTime: message.isFocusMode
                        ? message.focusMin * 60
                        : message.breakMin * 60
                };

                // 检测从专注切换到休息，统计完成数
                if (wasFocusMode && !message.isFocusMode) {
                    completedSessions++;
                    totalFocusMinutes += message.focusMin;
                    completedEl.textContent = completedSessions;
                    totalFocusEl.textContent = totalFocusMinutes + 'm';
                }

                updateDisplay();
            }
        });

        // 请求初始状态
        vscode.postMessage({ command: 'getState' });
        updateDisplay();
    </script>
</body>
</html>`;
}

// ============================================================
// 插件停用
// ============================================================
function deactivate() {
    clearInterval(timerInterval);
    clearInterval(waterReminderInterval);
    clearInterval(sedentaryCheckInterval);
}

module.exports = { activate, deactivate };
