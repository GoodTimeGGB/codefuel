# CodeFuel — 程序员加油站 (浏览器插件)

## 安装方法

### Chrome / Edge 加载未打包插件

1. 打开浏览器，地址栏输入：
   - Chrome: `chrome://extensions/`
   - Edge: `edge://extensions/`

2. 打开右上角的 **"开发者模式"** 开关

3. 点击 **"加载已解压的扩展程序"** 按钮

4. 选择 `codefuel-extension` 文件夹

5. 插件图标出现在工具栏，点击即可使用

### 使用方法

- **点击工具栏图标** — 打开计时器弹窗
- **Ctrl+Shift+Space** — 开始/暂停计时器（全局快捷键）
- **Ctrl+Shift+S** — 跳过当前会话
- **右键图标 → 选项** — 打开设置页面

### 功能模块

| 模块 | 功能 |
|------|------|
| 智能计时器 | 番茄钟 25/5、52/17 法则、自由模式 |
| 健康看板 | 编码时长、休息次数、疲劳指数、健康评分、饮水追踪 |
| 放松教程 | 眼部放松、颈椎拉伸、正念呼吸、肩背活动 |
| AI 建议 | 基于编码行为的智能健康建议 |
| 后台运行 | 关闭弹窗后计时器持续运行，到时自动通知 |
| 活动检测 | 自动检测编码网站和编辑器活动 |
| 通知提醒 | 系统级通知 + 网页内联柔性提醒 |

### 权限说明

- `storage` — 存储计时器和健康数据
- `alarms` — 后台计时器调度
- `notifications` — 休息/饮水提醒通知
- `tabs` — 向网页注入内联提醒
- `idle` — 检测用户空闲状态
- `scripting` — 内容脚本注入

### 文件结构

```
codefuel-extension/
├── manifest.json        # 插件清单 (Manifest V3)
├── background.js        # 后台服务 (计时器/通知/活动检测)
├── popup/
│   ├── popup.html       # 弹窗界面
│   ├── popup.css        # 弹窗样式
│   └── popup.js         # 弹窗逻辑
├── content/
│   └── content.js       # 内容脚本 (编码活动检测+内联提醒)
├── options/
│   ├── options.html     # 设置页面
│   └── options.js       # 设置逻辑
└── icons/
    ├── icon16.png       # 16x16 图标
    ├── icon48.png       # 48x48 图标
    └── icon128.png      # 128x128 图标
```
