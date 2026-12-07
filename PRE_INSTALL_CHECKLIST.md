# 安装与升级前检查清单

在 DSH Desktop 中安装或升级 `dsh-arknights-login` 前，请按以下清单逐项确认，以降低宿主环境冲突风险。

## 1. 环境确认

- [ ] **确认 DSH 版本**：DSH Desktop 为 `0.2.1-rc.2` 或更高版本，且当前可以正常启动并登录工作区。
- [ ] **完全退出 DSH**：在备份与排查前，彻底退出 DSH Desktop（包括系统托盘中的驻留进程）。
- [ ] **确认无冲突开屏插件**：检查官方插件管理器（或 `$DSH_HOME/profiles/desktop/package.json` 与 `cordis.patch.yml`），确保其他启动覆盖层/开屏插件已处于禁用状态，同一时间仅启用一个启动动画插件。

## 2. 备份准备

- [ ] **完整备份 Desktop Profile**：将 `$DSH_HOME/profiles/desktop` 完整复制到独立的本地备份目录（保留符号链接 / junction，不要展开或修改链接目标）。详见 [BACKUP_AND_ROLLBACK.md](BACKUP_AND_ROLLBACK.md)。
- [ ] **备份持久音频目录**（如已自定义音频）：备份 `$DSH_HOME/media/deepseek-wake/`（含 `BGM.*`、`voice/`、`settings.json`）。
- [ ] **记录回滚版本**：保留当前稳定版本的 `.tgz` 安装包，以便需要时通过官方插件管理器快速切回。

> [!NOTE]
> Desktop Profile 备份不包含 Electron `userData` 中的登录会话与认证 Cookie。请勿随意手动删除或覆盖 Electron Cookie/缓存目录。

## 3. 安装包校验

- [ ] **校验安装包完整性**：下载目标版本的 `release/dsh-arknights-login-<VERSION>.tgz` 后，对照 [release/SHA256SUMS.txt](release/SHA256SUMS.txt) 校验 SHA-256 哈希一致。
- [ ] **确认包内不含非预期文件**：本插件 `.tgz` 仅包含纯 JS/CSS/矢量/清单资源，不包含 `audio.generated.js`、外部音视频文件或安装期脚本。

## 4. 安装与验收步骤

1. 启动 DSH Desktop，打开 **插件管理器 → 添加/安装插件**，选择校验通过的 `.tgz` 安装包。
2. 安装完成后，在插件列表中确认图标与版本号正确，手动打开 `dsh-arknights-login` 的启用开关。
3. 按宿主提示完全重启 DSH Desktop。
4. 观察启动流程：确认启动动画、音频播放（若已配置媒体目录）、按 `Esc` 跳过、以及进入工作区后主界面导航均正常。

## 5. 异常止损原则

安装或重启后如遇到以下任一异常，请**立即停止重复冷启动**，优先通过官方插件管理器禁用本插件，或参考 [BACKUP_AND_ROLLBACK.md](BACKUP_AND_ROLLBACK.md) 执行回滚：

- Web 认证失败（`Web authentication failed`）或 HTTP `431` 错误
- Web Boot / Host 启动报错或主窗口白屏卡死
- 覆盖层无法自动关闭，且按 `Esc` 无法跳过
