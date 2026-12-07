# DeepSeek Harness「开始唤醒」· v1.7.4

DeepSeek Harness 启动动画插件，提供优雅的欢迎界面、统一徽记、响应式进度显示和音频系统。

## 最新版本

**v1.7.4** - 插件图标版
- ✅ 插件管理器列表显示自定义图标（`assets/amiya-logo.png`）
- ✅ 启动动画、徽记、字标、进度与音频保持 v1.7.3 已验收状态
- ✅ 清单版本号统一为单处 1.7.4
- ✅ 兼容未来 DSH 升级（无 DSH 版本锁定）

[查看安装包](release/dsh-deepseek-wake-1.7.4.tgz) · [插件源码](plugin/) · [兼容性](COMPATIBILITY.md) · [安装清单](PRE_INSTALL_CHECKLIST.md) · [备份回滚](BACKUP_AND_ROLLBACK.md)

---

## 主要功能

| 特性 | 描述 |
|------|------|
| **插件图标** | 插件管理器列表显示自定义图标 |
| **徽记动画** | 统一几何三角鲸形，淡入效果 |
| **进度显示** | 黄色球体连续下降，中央汇合至 100% |
| **音频系统** | 随机语音 → BGM 播放 → 800ms 淡入 |
| **响应式布局** | 支持多尺寸窗口和 DPR |
| **持久媒体** | 外部音频目录，无需重装即可更新音源 |

---

## 快速开始

### 离线预览

直接打开 [`plugin/preview/index.html`](plugin/preview/index.html)，或运行：
```bash
node build-assets.cjs && open plugin/preview/index.html
```

按 `Enter` 开始，`Esc` 跳过，刷新重播。

---

## 在 DSH 中使用

### 安装

1. 下载最新版 [.tgz 安装包](release/)
2. 打开 DSH Desktop → 插件管理器 → 安装插件
3. 启用 `dsh-deepseek-wake`

### 音频配置

本仓库与 `.tgz` 安装包**不内置音频文件**（未放置音频时动画照常静音运行）。如需启用启动语音与背景音乐，请将自备音频放入持久音频目录：`$DSH_HOME/media/deepseek-wake/`

- 放置 `BGM.flac` / `BGM.mp3` / `BGM.wav` / `BGM.ogg` 作为背景音乐
- 在 `voice/` 目录放入语音文件（每次启动随机播放一段）
- 可参考 `plugin/settings.example.json` 创建 `settings.json` 控制音量、偏移与淡入时长

详见 [插件使用说明](plugin/README.md)。

---

## 构建发布包

```bash
python package-release.py
```

版本号取自 `plugin/package.json`，生成 `release/dsh-deepseek-wake-<VERSION>.tgz` 并更新 `release/SHA256SUMS.txt`。脚本会校验清单字段、文件清单与实际打包字节一致。

---

## 技术细节

- **版本**: 1.7.4 (无 DSH 版本锁定)
- **Node.js**: >= 20
- **DSH 兼容**: 0.2.1-rc.2+（未来版本无需重新打包）
- **源码**: ES Module, 纯 JavaScript
- **许可证**: [MIT](LICENSE)（第三方素材权利边界见 [THIRD-PARTY-NOTICES.md](plugin/THIRD-PARTY-NOTICES.md)）

---

## 版本记录

| 版本 | 说明 | 安装包 |
|------|------|--------|
| v1.7.4 | 插件管理器图标、公开版开源字体回退与无锁定构建 | [tgz](release/dsh-deepseek-wake-1.7.4.tgz) |
| v1.7.3 | 精简稳定版，移除 DSH 版本锁 | — |
| v1.6.0 | 稳定实机验收版 | — |
| v1.5.1 | 外部持久音频系统 | — |
| v1.4.0 | 首个打包版 | — |

历史旧版本安装包不再随仓库分发；当前安装校验见 [release/SHA256SUMS.txt](release/SHA256SUMS.txt)。

---

## 项目结构

```
.
├── plugin/          # 插件源码（生产代码）
├── release/         # 发布的 .tgz 包
├── build-assets.cjs # 资源构建脚本
├── package-release.py # 打包发布脚本
├── COMPATIBILITY.md   # DSH 兼容性说明
├── PRE_INSTALL_CHECKLIST.md # 安装前检查
├── BACKUP_AND_ROLLBACK.md # 备份与回滚指南
└── README.md        # 本文档
```

---

## 安全与备份

安装或升级前请执行：
1. 完整备份 Profile 与持久音频目录（参考 [BACKUP_AND_ROLLBACK.md](BACKUP_AND_ROLLBACK.md)）
2. 禁用其他冲突的启动覆盖层插件，并对照 [release/SHA256SUMS.txt](release/SHA256SUMS.txt) 校验安装包
3. 备份前确保当前 DSH 完全退出（含系统托盘）

详见 [PRE_INSTALL_CHECKLIST.md](PRE_INSTALL_CHECKLIST.md) 与 [STATUS.md](STATUS.md)。
