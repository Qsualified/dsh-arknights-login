# DeepSeek「开始唤醒」1.7.5

DeepSeek Harness 启动动画插件。中央中文主字标、几何三角鲸鱼徽记、黄色球体进度、响应式 HUD 与音频系统沿用已验收实现，并进一步优化边缘进度条与多尺寸窗口适配。

## 本版变更

- 修复黄色加载进度条未从窗口左右边缘开始的问题：左右进度线改为从视口最左/最右缘（`0` 与 `vw`）向中央汇合，并在 `100%` 时连为一条贯通全宽的连续黄线，同时为百分比文字保留安全边距避免起点裁切。
- 全面优化多尺寸与多宽高比窗口适配：舞台在顶部标题栏/页眉与底部页脚之间的可视区域内等比缩放与居中；解除窄窗口最小缩放下限；画布改为全视口直铺并完善信息卡背景 cover、高 DPR `device-pixel-content-box` 监听与 `0×0` 最小化防护。
- 版本号升级为 `1.7.5`。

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
