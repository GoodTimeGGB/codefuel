# CodeFuel — 程序员加油站

> 程序员健康伴侣：番茄钟计时器、喝水提醒、久坐预警，三合一。

## 简介

CodeFuel 是一款专为程序员设计的 VS Code 健康辅助扩展。它集成了番茄工作法计时器、定时喝水提醒和久坐检测功能，帮助你在长时间编码中保持健康的工作节奏。

### 核心功能

- **番茄钟计时器** — 状态栏实时显示倒计时，专注/休息自动切换
- **喝水提醒** — 每 45 分钟提醒你补充水分
- **久坐预警** — 30 分钟无文件操作时发出警告，提醒起身活动
- **可视化面板** — 圆形进度条计时器，支持番茄钟(25/5)、52/17 法则、自定义三种模式
- **状态持久化** — 计时器状态通过 globalState 保存，重启不丢失

## 安装

### 方式一：从源码安装（开发模式）

1. 将 `codefuel-vscode` 文件夹用 VS Code 打开
2. 按 `Ctrl+Shift+B` 或在终端执行：
   ```bash
   npm install
   ```
3. 按 `F5` 启动扩展开发宿主窗口（Extension Development Host）
4. 扩展将自动激活，状态栏左下角出现计时器

### 方式二：打包安装

1. 全局安装打包工具：
   ```bash
   npm install -g @vscode/vsce
   ```
2. 在扩展目录下执行打包：
   ```bash
   vsce package
   ```
3. 生成 `.vsix` 文件后，在 VS Code 中执行命令：
   ```
   Extensions: Install from VSIX...
   ```
   选择生成的 `.vsix` 文件即可

## 使用方法

### 状态栏计时器

- 扩展启动后，状态栏左下角会显示 `25:00 ⌨️`
- **单击状态栏**即可开始/暂停计时
- 专注模式显示 ⌨️ 图标，休息模式显示 ☕ 图标
- 暂停状态显示 ⏸ 标记

### 命令

按 `Ctrl+Shift+P` 打开命令面板，输入 `CodeFuel`：

| 命令 | 说明 |
|------|------|
| `CodeFuel: Start Timer` | 开始/暂停计时器 |
| `CodeFuel: Stop Timer` | 停止并重置计时器 |
| `CodeFuel: Show Panel` | 打开可视化计时面板 |

### 可视化面板

执行 `CodeFuel: Show Panel` 打开面板，功能包括：

- **圆形进度条** — 直观显示剩余时间
- **开始/暂停/重置** — 完整的计时控制
- **模式切换**：
  - 番茄钟 25/5 — 专注 25 分钟，休息 5 分钟
  - 52/17 法则 — 专注 52 分钟，休息 17 分钟
  - 自定义 — 使用配置中的专注/休息时长
- **统计信息** — 显示完成番茄数和专注总时长

### 配置项

在 VS Code 设置中搜索 `CodeFuel`，或编辑 `settings.json`：

| 配置项 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `codefuel.focusMin` | number | 25 | 专注时长（分钟），范围 1-120 |
| `codefuel.breakMin` | number | 5 | 休息时长（分钟），范围 1-60 |
| `codefuel.waterReminder` | boolean | true | 启用喝水提醒（每 45 分钟） |
| `codefuel.sedentaryAlert` | boolean | true | 启用久坐提醒（30 分钟无操作） |

#### 配置示例

```json
{
  "codefuel.focusMin": 30,
  "codefuel.breakMin": 10,
  "codefuel.waterReminder": true,
  "codefuel.sedentaryAlert": true
}
```

## 技术细节

- **激活时机**：`onStartupFinished` — VS Code 启动完成后自动激活
- **状态存储**：使用 `globalState` 持久化计时器状态
- **久坐检测**：监听 `onDidChangeTextDocument` 和 `onDidSaveTextDocument` 事件
- **Webview**：自包含 HTML，内联 CSS 和 JS，深色主题适配 VS Code

## 环境要求

- VS Code 1.80.0 或更高版本

## 许可证

MIT
