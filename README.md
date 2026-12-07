# DeepSeek Harness「开始唤醒」

[![npm version](https://img.shields.io/npm/v/dsh-arknights-login)](https://www.npmjs.com/package/dsh-arknights-login)
[![GitHub release](https://img.shields.io/github/v/release/Qsualified/dsh-arknights-login)](https://github.com/Qsualified/dsh-arknights-login/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

一款为 **DeepSeek Harness Desktop（DSH）** 打造的《明日方舟》风格启动动画插件：打开工作区时呈现「开始唤醒」欢迎界面、几何三角鲸鱼徽记、黄色线框球体进度动画与自定义启动语音/BGM，结束后平滑进入主界面。

![深度求索「开始唤醒」启动界面预览](docs/preview.png)

## 主要特性

- **经典启动演出**：锋刃中文字标、几何三角鲸鱼徽记、黄色线框球体连续下降并汇合至 `100%`，随后平滑揭幕工作区。
- **自定义音频系统**：支持启动随机语音 → 背景音乐平滑淡入；未放置音频时自动静音运行，不影响动画。
- **外部持久媒体目录**：音频与配置保存在插件目录之外，升级或卸载插件都不会丢失你的音源。
- **响应式与高分屏适配**：适配多窗口尺寸与高 DPI 显示，预留 Windows 顶部原生标题栏区域。
- **安全无侵入**：不修改 DSH 主程序（`app.asar`），支持按 `Enter` 开始、`Esc` 随时跳过；已移除 DSH 精确版本锁，兼容 `0.2.1-rc.2+`。

---

## 快速安装

### 方式一：通过 npm 包安装（推荐）

本插件已作为标准 DSH Bundle 发布至 npm：**[`dsh-arknights-login`](https://www.npmjs.com/package/dsh-arknights-login)**。

1. 打开 **DSH Desktop → 插件管理器 → 安装插件**，填入包名 `dsh-arknights-login` 并确认安装。
2. 在插件列表中打开 **`dsh-arknights-login`** 开关，按提示重启 DSH 即可生效。

### 方式二：通过 Git 仓库地址安装

1. 打开 **DSH Desktop → 插件管理器 → 安装插件 → 从 Git 仓库安装**。
2. 填入仓库地址：`https://github.com/Qsualified/dsh-arknights-login` 并确认安装。
3. 在插件列表中打开 **`dsh-arknights-login`** 开关，按提示重启 DSH 即可生效。

### 方式三：下载 `.tgz` 离线安装

1. 前往 **[Releases](https://github.com/Qsualified/dsh-arknights-login/releases/tag/v1.7.5)** 下载 `dsh-arknights-login-1.7.5.tgz`（也可直接从仓库 [release/](release/) 获取）。
2. 打开 **DSH Desktop → 插件管理器 → 安装插件**，选择下载的 `.tgz` 文件。
3. 启用 **`dsh-arknights-login`** 并按提示重启 DSH。

> **快捷键**：进入欢迎页后按 `Enter` 开始唤醒，播放过程中随时按 `Esc` 可直接跳过。

---

## 自定义启动语音与 BGM

出于版权考虑，本仓库与安装包**不内置音频文件**。如需开启语音和背景音乐，只需把自备音频放入以下目录（默认位置，下次启动自动生效，无需重装插件）：

```text
$DSH_HOME/media/deepseek-wake/        # 未设置 DSH_HOME 时为 ~/.dsh/media/deepseek-wake/
├── BGM.flac                          # 背景音乐（支持 .flac / .mp3 / .wav / .ogg）
├── settings.json                     # 可选配置，可复制 plugin/settings.example.json 修改
└── voice/                            # 语音目录，每次启动随机播放其中一段
    ├── voice-01.wav
    └── voice-02.mp3
```

- 常用配置项（`settings.json`）：`voiceEnabled`、`bgmEnabled`、`voiceVolume`（默认 `0.85`）、`bgmVolume`（默认 `0.30`）、`bgmStartOffset`（默认 `0`）、`bgmFadeInMs`（默认 `800`）。
- 完整音频配置说明见 [plugin/README.md](plugin/README.md)。

---

## 离线预览效果

安装前如果想先在浏览器里预览动画，克隆仓库后直接双击打开 [`plugin/preview/index.html`](plugin/preview/index.html) 即可。

---

## 升级与卸载

- **升级 / 禁用 / 卸载**：请始终通过 DSH 官方插件管理器操作，不要直接手动覆盖插件目录。
- **避免冲突**：如之前安装过其他开屏/启动动画插件，请先在插件管理器中将其禁用，同一时间仅启用一个启动覆盖层。
- **备份与回滚**：安装或升级前建议先退出 DSH 并备份 Profile，详细步骤见 [安装前检查](PRE_INSTALL_CHECKLIST.md) 与 [备份与回滚指南](BACKUP_AND_ROLLBACK.md)。

---

<details>
<summary>开发者信息：本地构建与详细文档</summary>

- **运行环境**：Node.js >= 20，纯 ES Module，无第三方 npm 运行时依赖。
- **重新构建资源模块**：
  ```bash
  node build-assets.cjs
  ```
- **打包发布 `.tgz` 并更新校验和**：
  ```bash
  python package-release.py
  ```
- **更多文档**：[兼容性说明](COMPATIBILITY.md) · [发布状态与版本记录](STATUS.md) · [校验清单](release/SHA256SUMS.txt)

</details>

---

## 许可证与声明

- 本项目为非官方社区插件，与 DeepSeek、鹰角网络（Hypergryph /《明日方舟》）均无官方隶属关系。
- 插件代码与自制矢量资源采用 [MIT License](LICENSE)；内置开源字体（Montserrat，SIL OFL 1.1）及其他第三方品牌/图标素材的权利边界详见 [THIRD-PARTY-NOTICES.md](plugin/THIRD-PARTY-NOTICES.md)。
