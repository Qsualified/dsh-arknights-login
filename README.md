# DeepSeek Harness「开始唤醒」

[![npm version](https://img.shields.io/npm/v/dsh-arknights-login)](https://www.npmjs.com/package/dsh-arknights-login)
[![GitHub release](https://img.shields.io/github/v/release/Qsualified/dsh-arknights-login)](https://github.com/Qsualified/dsh-arknights-login/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

给 **DeepSeek Harness Desktop（DSH）** 加上一个《明日方舟》风格的启动界面：打开软件时先进入熟悉的「开始唤醒」，点击后完成一段完整的过场加载，再自然过渡到主工作区。

![深度求索「开始唤醒」启动界面预览](docs/preview.png)

## 亮点

- **高度还原原版氛围**：界面排版、字体风格、按钮细节、过场动效和底部小贴士都尽量贴近游戏原版登录界面，同时自然融入了 DeepSeek Harness 的元素。
- **自定义语音与 BGM**：把自备的语音和背景音乐放进指定文件夹就能生效，每次启动随机播一段语音再淡入 BGM；不放音频也能直接静音运行。
- **支持显示用户名 & 随时跳过**：按钮下方可显示当前用户名（支持在配置里自定义），按 `Enter` 开始唤醒，播放途中随时按 `Esc` 即可直接跳过。
- **多窗口与高分屏友好**：无论是全屏还是小窗口都能自动适配，不会遮挡顶部窗口控制栏。
- **安全可卸载**：通过 DSH 官方插件机制加载，不改主程序，升级或卸载插件也不会删掉你的本地音频和配置。

---

## 快速安装

### 方式一：通过 npm 包安装（推荐）

1. 打开 **DSH Desktop → 插件 → 添加插件**。
2. 输入包名 **`dsh-arknights-login`** 并点击安装。
3. 在插件列表中打开 **`dsh-arknights-login`** 开关，按提示重启 DSH 即可生效。

### 方式二：通过 Git 仓库安装

1. 打开 **DSH Desktop → 插件 → 添加插件**。
2. 填入仓库地址：`https://github.com/Qsualified/dsh-arknights-login` 并确认安装。
3. 打开 **`dsh-arknights-login`** 开关并重启 DSH。

### 方式三：下载 `.tgz` 离线安装

1. 前往 **[Releases](https://github.com/Qsualified/dsh-arknights-login/releases/tag/v1.7.6)** 下载 `dsh-arknights-login-1.7.6.tgz`（也可直接从仓库 [release/](release/) 获取）。
2. 打开 **DSH Desktop → 插件 → 添加插件**，选择下载的 `.tgz` 文件。
3. 启用 **`dsh-arknights-login`** 并重启 DSH。

> **快捷键**：进入欢迎页后按 `Enter` 开始唤醒，播放过程中随时按 `Esc` 跳过。

---

## 自定义语音、BGM 与用户名

出于版权考虑，本插件**不内置任何音频文件**。如果想加上启动语音和背景音乐，或者想改掉按钮下方显示的用户名，把文件放到下面这个目录即可（下次启动自动生效，无需重装插件）：

```text
$DSH_HOME/media/deepseek-wake/        # 未设置 DSH_HOME 时默认为 ~/.dsh/media/deepseek-wake/
├── BGM.flac                          # 背景音乐（支持 .flac / .mp3 / .wav / .ogg / .m4a）
├── settings.json                     # 可选配置，可复制 plugin/settings.example.json 修改
└── voice/                            # 语音目录，每次启动随机播放其中一段
    ├── voice-01.wav
    └── voice-02.mp3
```

在 `settings.json` 里可以按需微调：

- `userName`：自定义按钮下方显示的用户名（不填时默认使用系统用户名）
- `voiceEnabled` / `bgmEnabled`：分别开关语音与背景音乐
- `voiceVolume`（默认 `0.85`）/ `bgmVolume`（默认 `0.30`）：音量大小
- `bgmStartOffset`（默认 `0`）/ `bgmFadeInMs`（默认 `800`）：BGM 起播位置与淡入时长

---

## 本地预览

安装前想先在浏览器里看看效果的话，克隆仓库后直接双击打开 [`plugin/preview/index.html`](plugin/preview/index.html) 即可（可在地址栏加 `?user=你的名字` 预览自定义用户名）。

---

## 升级与卸载

- **升级 / 禁用 / 卸载**：请直接在 DSH 插件管理器里操作，不要手动覆盖插件目录。
- **避免冲突**：如果之前装过其他开屏/启动动画插件，请先在插件管理器里关闭，避免叠加显示。
- **备份与回滚**：升级前如想稳妥备份，可参考 [安装前检查](PRE_INSTALL_CHECKLIST.md) 与 [备份与回滚指南](BACKUP_AND_ROLLBACK.md)。

---

<details>
<summary>开发者信息与详细文档</summary>

- **环境要求**：DSH Desktop `0.2.1-rc.2+`，Node.js `>= 20`，纯 ESM，无第三方运行时依赖。
- **构建内嵌资源**：
  ```bash
  node build-assets.cjs
  ```
  只有修改原始素材时才需要重新烘焙：字标和字体运行 `python prepare-offline-assets.py`，过场背景运行 `node build-transition-background.cjs`，再重新构建内嵌资源。开发依赖、浏览器与 `--check` 用法见各脚本开头；安装和预览无需这些工具。
- **打包本地 `.tgz` 与校验文件**：
  ```bash
  python package-release.py
  ```
- **更多文档**：[兼容性说明](COMPATIBILITY.md) · [版本记录](STATUS.md) · [SHA-256 校验清单](release/SHA256SUMS.txt)

</details>

---

## 许可证与声明

- 本项目为非官方社区插件，与 DeepSeek、鹰角网络（Hypergryph /《明日方舟》）均无官方隶属关系。
- 插件代码与自制矢量资源采用 [MIT License](LICENSE)；第三方字体、品牌与图标素材的权利说明见 [THIRD-PARTY-NOTICES.md](plugin/THIRD-PARTY-NOTICES.md)。
