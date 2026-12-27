# DeepSeek Harness「开始唤醒」

[![npm version](https://img.shields.io/npm/v/dsh-arknights-login)](https://www.npmjs.com/package/dsh-arknights-login)
[![GitHub repo](https://img.shields.io/badge/GitHub-dsh--arknights--login-181717?logo=github)](https://github.com/Qsualified/dsh-arknights-login)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/Qsualified/dsh-arknights-login/blob/main/LICENSE)

给 **DeepSeek Harness Desktop（DSH）** 加上一个《明日方舟》风格的启动界面：打开软件时先进入熟悉的「开始唤醒」，点击后完成过场加载并过渡到主工作区。

![深度求索「开始唤醒」启动界面预览](https://raw.githubusercontent.com/Qsualified/dsh-arknights-login/main/docs/preview.png)

## 亮点

- **还原原版登录氛围**：排版、字体风格、按钮细节、过场动效和随机小贴士都尽量贴近游戏原版，同时自然融入 DeepSeek Harness 元素。
- **自定义语音与 BGM**：把自备音频放进外部媒体目录就能启用开机随机语音和 BGM 淡入；不放音频也能静音流畅播放，升级卸载不会丢失音源。
- 可以自定义按钮下方的**玩家名**。在欢迎页按 `Enter` 开始唤醒，或点击右下角的「跳过」直接进入工作区。播放中随时可按 `Esc` 跳过。
- **多尺寸窗口适配**支持不同窗口尺寸与高分屏，预留顶部窗口控制栏。兼容目标为 DSH Desktop `0.2.1-rc.2+`，本次重点验证 `0.4.0-rc.1`。
- **欢迎页**可以在独立线程绘制网格和粒子，减少工作台初始化时的停顿。若宿主限制了绘图线程，插件会自动使用主线程。离线预览和系统的“减少动态效果”模式也使用主线程。

## 安装

### 方式一：通过 npm 包安装（推荐）

1. 打开 **DSH Desktop → 插件 → 添加插件**，输入 **`dsh-arknights-login`** 并安装。
2. 在插件列表中开启 **`dsh-arknights-login`**，按提示重启 DSH 即可。

### 方式二：通过 Git 仓库安装

1. 打开 **DSH Desktop → 插件 → 添加插件**，填入 `https://github.com/Qsualified/dsh-arknights-login`。
2. 开启 **`dsh-arknights-login`** 并重启 DSH。

### 方式三：下载 `.tgz` 离线安装

1. 前往 [GitHub Releases](https://github.com/Qsualified/dsh-arknights-login/releases) 下载目标版本的 `dsh-arknights-login-<VERSION>.tgz`（如有提供）。
2. 打开 **DSH Desktop → 插件 → 添加插件**，选择 `.tgz` 文件安装并启用后重启 DSH。

> 请始终通过 DSH 插件管理器安装、升级、禁用或卸载，不要手动覆盖插件目录。

## 自定义语音、BGM 与用户名

默认媒体目录：`$DSH_HOME/media/deepseek-wake/`（未设置 `DSH_HOME` 时为 `~/.dsh/media/deepseek-wake/`）。

- 在目录中放入背景音乐 `BGM.flac`（也支持 `.wav` / `.mp3` / `.ogg` / `.m4a`），在 `voice/` 子目录中放入一段或多段语音，下次启动自动生效。
- 如需调整音量、指定多首 BGM 中的某一首，或自定义按钮下方显示的用户名，可在该目录新建 `settings.json`（参考 `settings.example.json`）：
  - `userName`：自定义用户名（不填时默认使用系统用户名）
  - `voiceEnabled` / `bgmEnabled`：开关语音与背景音乐
  - `voiceVolume`（默认 `0.85`）/ `bgmVolume`（默认 `0.30`）：音量
  - `bgmFile`：存在多个 BGM 时指定文件名
  - `bgmStartOffset`（默认 `0`）/ `bgmFadeInMs`（默认 `800`）：起播偏移与淡入时长

用户名与音频开关、音量、淡入参数等共有字段按 **Host 插件配置 → `settings.json` → 默认值** 取值。媒体目录独立于插件之外，增删音频或修改配置无需重装插件，卸载插件也不会删除你的文件。

## 文档与回滚

- [安装前检查清单](https://github.com/Qsualified/dsh-arknights-login/blob/main/PRE_INSTALL_CHECKLIST.md)
- [备份与回滚指南](https://github.com/Qsualified/dsh-arknights-login/blob/main/BACKUP_AND_ROLLBACK.md)
- [兼容性说明](https://github.com/Qsualified/dsh-arknights-login/blob/main/COMPATIBILITY.md)
- [版本记录](https://github.com/Qsualified/dsh-arknights-login/blob/main/STATUS.md)

## 许可证与声明

本项目为非官方社区插件，与 DeepSeek、鹰角网络（Hypergryph /《明日方舟》）均无官方隶属关系。代码采用 [MIT License](https://github.com/Qsualified/dsh-arknights-login/blob/main/LICENSE)；第三方字体、品牌与图标素材的权利边界见 [THIRD-PARTY-NOTICES.md](https://github.com/Qsualified/dsh-arknights-login/blob/main/plugin/THIRD-PARTY-NOTICES.md)。
