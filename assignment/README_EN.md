# CodeFuel — Programmer's Fuel Station

> Keep coding, keep healthy — A one-stop health companion for developers

CodeFuel is a health management tool designed specifically for programmers, helping you maintain work-life balance during intense coding sessions. It integrates smart timing, health dashboard, relaxation guides, AI suggestions, and cool tech features.

## Origin

This project was built for the **TRAE Creative Competition**, themed "Programmer's Fuel Station — Work-life balance during VibeCoding."

## Two Ways to Use

### Option 1: Single-Page App (Recommended for full experience)

Open `codefuel.html` in any browser — no dependencies needed.

```bash
# Start a local server
python -m http.server 8090
# Visit http://localhost:8090/codefuel.html
```

### Option 2: Browser Extension (For daily use)

Load `codefuel-extension/` as an unpacked extension in Chrome/Edge.

```bash
# Chrome: Navigate to chrome://extensions/
# Edge:   Navigate to edge://extensions/
# 1. Enable "Developer mode"
# 2. Click "Load unpacked"
# 3. Select the codefuel-extension folder
```

## Features

### Core Modules

| Module | Features | Description |
|--------|----------|-------------|
| Smart Timer | Pomodoro 25/5, 52/17 Rule, Custom Mode | Three work rhythms, circular progress visualization, auto-pause on focus completion |
| Health Dashboard | Coding time, break count, fatigue index, health score | Real-time daily stats, weekly chart, water tracking (8 cups), streak days |
| Relax Guide | Eye relaxation, neck stretch, mindful breathing, shoulder/back, hand exercises, waist stretch | 6 guided relaxation courses with step-by-step animation and breathing circle |
| AI Tips | Smart health analysis | Personalized suggestions based on coding duration, break frequency, and water intake |
| Settings | Custom durations, reminder toggles, sound | Mode switching, focus/break duration sliders |

### Tech Lab (11 Cool Features)

| Feature | Tag | Description |
|---------|-----|-------------|
| Neck Yoga Coach | Original | Full-screen immersive neck exercise guide with 6-step routine, page tilts with movements, breathing rhythm and progress tracking |
| Immersive Break Space | NEW | Full-screen starfield/aurora/deep-sea scenes with 80 twinkling stars, breathing guide and countdown |
| Smart Water Reminder | COOL | Animated water drop falls from top, ripple effect on confirmation, auto-triggers every 45 min |
| Sedentary Pulse Alert | HOT | Detects mouse/keyboard activity, red pulsing border warning after 30 min inactivity |
| Pomodoro Garden | NEW | Plant a tree per focus session, bloom after 3 consecutive rounds, unlock forest at 10 trees |
| Eye Care Color Temp | COOL | Auto-adjusts page color temperature based on time, warm filter after 6 PM, deeper after 10 PM |
| Fatigue Blur Filter | NEW | Page gets blurrier the longer you stay — 1h slight, 2h noticeable, 3h red danger warning. Real-time tracking, no timer needed |
| Force Break Lock Screen | COOL | Full-screen breathing guide overlay during breaks, 10s countdown before unlock |
| Particle Celebration | NEW | 60 colorful particles burst from screen center on focus completion + flash effect |
| 3D Parallax Tilt | COOL | Page tilts with mouse movement for 3D depth, cards float in layers |
| Particle Demo | DEMO | One-click particle explosion preview |

### Timer Behavior

```
Focusing (25:00 → 00:00)
  │
  ├─ Time's up → Pause timer → Show break notification
  │              │
  │              ├─ Click "Start Break" → Resume timer → Break countdown (05:00 → 00:00)
  │              ├─ Click "Skip" → Jump to next focus session
  │              └─ Click "×" → Close notification (timer stays paused)
  │
  └─ Break ends → Auto-start next focus session
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Space` | Start / Pause timer |
| `R` | Reset timer |
| `Esc` | Close relax modal |
| `Shift + T` | Run unit tests |

## Unit Tests

Built-in **225 automated unit tests** covering all modules:

| Test Module | Count | Coverage |
|-------------|-------|----------|
| Timer | 21 | Init, start/pause/reset, tick decrement, force skip, mode switch, pause verification |
| Notification | 17 | Show/hide, accept/skip, duplicate prevention, timeout management, display control |
| Dashboard | 17 | Coding time, fatigue index, weekly chart, water tracking, health score, timeline |
| Relax | 15 | Modal toggle, step navigation, 6 program validation |
| AI Tips | 5 | Default suggestions, fatigue warning, water reminder, positive feedback, analysis data |
| Settings | 10 | Save/load, toggle states, range values |
| Data | 13 | Storage/read, clear today/all, empty data safety |
| Edge Cases | 32 | Rapid clicks, negative values, zero division, null data, extreme values, view switching |
| Tech Lab | 85 | Neck yoga, break space, water reminder, sedentary alert, garden, eye care, tilt, fatigue filter, lock screen, particles, parallax |

### Run Tests

```bash
# Method 1: URL parameter
http://localhost:8090/codefuel.html?test=1

# Method 2: Press Shift + T in the page
```

## File Structure

```
CodeFuel/
├── codefuel.html              # Main app (single file, all features + 225 unit tests)
├── index.html                 # Competition showcase page
├── codefuel-preview.html      # Extension visual preview page
├── README.md                  # Project documentation (Chinese)
├── README_EN.md               # Project documentation (English)
├── codefuel-extension/        # Chrome/Edge browser extension
│   ├── manifest.json          #   Manifest V3
│   ├── background.js          #   Background service (timer/notification/activity)
│   ├── popup/
│   │   ├── popup.html         #   Popup interface
│   │   ├── popup.css          #   Popup styles
│   │   └── popup.js           #   Popup logic
│   ├── content/
│   │   └── content.js         #   Content script (coding activity detection)
│   ├── options/
│   │   ├── options.html       #   Settings page
│   │   └── options.js         #   Settings logic
│   ├── icons/
│   │   ├── icon16.png         #   16x16 icon
│   │   ├── icon48.png         #   48x48 icon
│   │   └── icon128.png        #   128x128 icon
│   └── README.md              #   Extension installation guide
├── codefuel-vscode/           # VS Code extension
│   ├── package.json           #   Extension manifest
│   ├── extension.js           #   Main logic (status bar timer + Webview panel)
│   └── README.md              #   Installation and usage guide
└── *.jpg                      # Legacy showcase assets
```

## Tech Stack

- **Pure vanilla**: HTML + CSS + JavaScript, zero dependencies, zero frameworks
- **Data persistence**: localStorage (web app) / chrome.storage.local (extension)
- **Design system**: CSS variable-driven dark theme (Neon green #00e68a / Cyan #00d4ff / Purple #a855f7)
- **Fonts**: Noto Sans SC (Chinese) + JetBrains Mono (monospace numbers)
- **Animation**: CSS Transitions / Keyframes + Web Animations API (particles)
- **Testing**: Custom lightweight test framework (TestRunner), no external dependencies
- **i18n**: Built-in Chinese/English translation system

## Design Highlights

### Dark Cyberpunk UI

Dark background + neon colors + glassmorphism + glow shadows for a tech-forward coding atmosphere.

### Responsive Layout

Grid + Flexbox elastic layout, adapts to desktop and mobile.

### Accessibility

- Keyboard shortcut support
- Clear button focus states
- Notifications can be dismissed with × button
- Timer pauses when break notification appears

### Data Security

- All data stored locally, nothing uploaded to any server
- One-click clear today's data / all data
- Auto date rollover (auto-reset at midnight)

## Browser Extension Permissions

| Permission | Purpose |
|------------|---------|
| `storage` | Store timer and health data |
| `alarms` | Background timer scheduling |
| `notifications` | Break/water reminders |
| `tabs` | Inject inline reminders into web pages |
| `idle` | Detect user idle state |
| `scripting` | Content script injection |

## Roadmap

- [x] Light mode (dark/light theme toggle in settings, auto-save preference)
- [x] Data export / import (JSON format, backup and restore)
- [x] Real-time fatigue blur (driven by actual page active time, no timer needed)
- [x] Browser extension tech features (popup tech tab with water reminder/sedentary alert/fatigue filter/eye care)
- [x] More relaxation courses (hand exercises 8 steps + waist stretch 9 steps)
- [x] Internationalization (English) (i18n system, one-click Chinese/English toggle)
- [x] VS Code extension (status bar timer + Webview panel + water/sedentary reminders)

## Target Audience

- Programmers who code for long hours
- VibeCoding / AI-assisted coding users
- Developers who forget to take breaks
- Coders concerned about neck/eye health
- Geeks who love cool tools

## License

MIT

## Acknowledgments

- Inspiration: TRAE Creative Competition
- Neck Yoga Coach: Original design
- Immersive Break Space: Inspired by Calm / Headspace
- Pomodoro Garden: Inspired by Forest

---

> CodeFuel — Keep coding, keep healthy.
