# DeepSeek「开始唤醒」1.7.4

DeepSeek Harness 启动动画插件。中央中文主字标、几何三角鲸鱼徽记、黄色球体进度、响应式 HUD 与音频系统沿用 1.7.3 已验收实现。

## 本版变更

- 新增插件清单 `icon` 字段，指向 `assets/amiya-logo.png`，插件管理器的插件列表显示该图标。
- 启动动画、徽记、字标、进度、音频与持久媒体管理均未改动。
- 版本号统一为 1.7.4（此前 `package.json` 内存在重复的 `version` 键，已合并为一处）。

图标约束来自 DSH 插件元信息读取逻辑：必须是清单目录内的相对路径，格式限 SVG/PNG/JPEG/WebP，单文件不超过 256 KiB。当前图标为 256×256 PNG，145 KB。

## 安装

1. 下载 `release/dsh-deepseek-wake-<VERSION>.tgz`。
2. 打开 DSH Desktop → 插件管理器 → 安装该包。
3. 启用 `dsh-deepseek-wake`。

请通过官方插件管理器安装、升级、禁用和卸载，不要直接覆盖安装目录。

## 音频

默认持久音频目录：`$DSH_HOME/media/deepseek-wake/`；未设置 `DSH_HOME` 时使用 `~/.dsh/media/deepseek-wake/`。

- 放置一个 `BGM.flac` / `BGM.wav` / `BGM.mp3` / `BGM.ogg`，以及 `voice/` 下的语音文件，下次冷启动自动扫描。
- 存在多个 BGM 时，用 `settings.json` 的 `bgmFile` 选择文件名。
- `settings.example.json` 是默认配置：`voiceVolume` 0.85、`bgmVolume` 0.30、`bgmStartOffset` 0、`bgmFadeInMs` 800。
- `bgmStartOffset` 默认 0，即从音频自身开头播放，不做自动裁剪。
- 标题语音自然结束后才开始 BGM，800 ms 淡入；正常结束约 200 ms 淡出；Esc、移除、dispose、页面退出立即停止。
- 新增或删除语音、更换 BGM 不需要改代码、重新打包或重装。

音频位于插件目录之外，升级和卸载不会删除。

## 回滚

升级前请完整备份 Profile，并保留上一版安装包用于回滚。备份与回滚步骤见仓库根目录 `BACKUP_AND_ROLLBACK.md`，安装前检查见 `PRE_INSTALL_CHECKLIST.md`。

## 素材与授权

第三方素材的来源与授权状态见 `THIRD-PARTY-NOTICES.md`。代码采用本目录 `LICENSE`；该许可不覆盖第三方字体、品牌素材与角色图像的权利条件。
