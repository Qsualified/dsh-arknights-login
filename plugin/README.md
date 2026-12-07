# DeepSeek「开始唤醒」1.7.6

[![npm version](https://img.shields.io/npm/v/dsh-arknights-login)](https://www.npmjs.com/package/dsh-arknights-login)
[![GitHub repo](https://img.shields.io/badge/GitHub-dsh--arknights--login-181717?logo=github)](https://github.com/Qsualified/dsh-arknights-login)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/Qsualified/dsh-arknights-login/blob/main/LICENSE)

一款为 **DeepSeek Harness Desktop（DSH）** 打造的《明日方舟》风格启动动画插件（标准 DSH Bundle，内置 `cordis.patch.yml` 与预构建 JS 产物）。打开工作区时呈现「开始唤醒」欢迎界面、几何三角鲸鱼徽记、黄色线框球体进度动画与自定义启动语音/BGM，结束后平滑进入主界面。

![深度求索「开始唤醒」启动界面预览](https://raw.githubusercontent.com/Qsualified/dsh-arknights-login/main/docs/preview.png)

## 本版变更（1.7.6）

- **原版视觉还原与字形升级**：保留锋刃 SVG 主字标，中文统一采用**思源黑体**，其中「开始唤醒」按钮与节点卡片「终端」采用细字重**思源宋体（Light 300）**，英文与数字优先使用 **Bender**（回退至内置 `Wake Geometric`）；按钮外圈补齐原版细白亮边，底部左右元素间距外移。
- **复刻 `/用户/ <用户名>` 徽标**：在「开始唤醒」下方新增原版斜切几何暗面「用户」标签与用户名显示（支持通过插件配置或 `settings.json` 中的 `userName` 自定义，默认读取当前系统用户名）。
- **居中穿框黄线与圆润线框球体**：黄色进度条回到 `y=541.5` 居中位置，从窗口最左/最右边缘向内推进并穿过圆润化后的黄色测地线框球体与终端中心框，直至 `100%` 贯通。
- **高速上升粒子与随机小 Tips**：对照原视频实测流速与数量，复刻中央聚焦光柱的高速上升光尘粒子动效；第三页底部新增 12 条融合明日方舟 × DeepSeek Harness 语境的灵动小 Tips，每次启动随机抽选且不连抽重复。

> 图标说明：插件清单 `icon` 字段指向 `assets/amiya-logo.png`（256×256 PNG，145 KB），满足 DSH 插件管理器图标约束（相对路径、不超过 256 KiB）。

## 安装

### 方式一：通过 npm 包安装（推荐）

1. 打开 **DSH Desktop → 插件管理器 → 安装插件**，输入包名 **`dsh-arknights-login`**（或使用 npm 仓库地址安装）。
2. 在插件列表中启用 **`dsh-arknights-login`**，按提示重启 DSH 即可生效。

### 方式二：通过 Git 仓库地址安装

1. 打开 **DSH Desktop → 插件管理器 → 安装插件 → 从 Git 仓库安装**。
2. 填入仓库地址：`https://github.com/Qsualified/dsh-arknights-login`。
3. 启用 **`dsh-arknights-login`** 并重启 DSH。

### 方式三：下载 `.tgz` 离线安装

1. 前往 [GitHub Releases](https://github.com/Qsualified/dsh-arknights-login/releases) 下载 `dsh-arknights-login-1.7.6.tgz`。
2. 打开 **DSH Desktop → 插件管理器 → 安装插件**，选择下载的 `.tgz` 文件。
3. 启用 **`dsh-arknights-login`** 并重启 DSH。

请通过官方插件管理器安装、升级、禁用和卸载，不要直接手动覆盖安装目录。进入欢迎页后按 `Enter` 开始唤醒，播放过程中随时按 `Esc` 可直接跳过。

## 音频

默认持久音频目录：`$DSH_HOME/media/deepseek-wake/`；未设置 `DSH_HOME` 时使用 `~/.dsh/media/deepseek-wake/`。

- 放置一个 `BGM.flac` / `BGM.wav` / `BGM.mp3` / `BGM.ogg`，以及 `voice/` 下的语音文件，下次冷启动自动扫描。
- 存在多个 BGM 时，用 `settings.json` 的 `bgmFile` 选择文件名。
- `settings.example.json` 是默认配置：`voiceVolume` 0.85、`bgmVolume` 0.30、`bgmStartOffset` 0、`bgmFadeInMs` 800。
- `bgmStartOffset` 默认 0，即从音频自身开头播放，不做自动裁剪。
- 标题语音自然结束后才开始 BGM，800 ms 淡入；正常结束约 200 ms 淡出；Esc、移除、dispose、页面退出立即停止。
- 新增或删除语音、更换 BGM 不需要改代码、重新打包或重装。

音频位于插件目录之外，升级和卸载不会删除。

## 兼容性与回滚

- 兼容 **DSH Desktop `0.2.1-rc.2+`**（Node.js `>= 20`，已移除 `engines.dsh` 精确版本锁，纯 ESM，无第三方运行时依赖）。
- 升级前请完整备份 Profile，详细文档见：
  - [安装前检查清单](https://github.com/Qsualified/dsh-arknights-login/blob/main/PRE_INSTALL_CHECKLIST.md)
  - [备份与回滚指南](https://github.com/Qsualified/dsh-arknights-login/blob/main/BACKUP_AND_ROLLBACK.md)
  - [兼容性说明](https://github.com/Qsualified/dsh-arknights-login/blob/main/COMPATIBILITY.md)
  - [发布状态与版本记录](https://github.com/Qsualified/dsh-arknights-login/blob/main/STATUS.md)

## 素材与授权

第三方素材的来源与授权状态见 [THIRD-PARTY-NOTICES.md](https://github.com/Qsualified/dsh-arknights-login/blob/main/plugin/THIRD-PARTY-NOTICES.md)。代码采用 [MIT License](https://github.com/Qsualified/dsh-arknights-login/blob/main/LICENSE)；该许可不覆盖第三方字体、品牌素材与角色图像的权利条件。
