# 备份、升级、卸载与回滚指南

本文档提供面向用户的 DSH Desktop 插件备份、升级、禁用卸载与安全回滚步骤。

## 1. 安装或升级前备份

1. **完全退出 DSH Desktop**（含系统托盘进程）。
2. **备份 Desktop Profile**：
   - 将 `$DSH_HOME/profiles/desktop`（未设置 `DSH_HOME` 时默认 `~/.dsh/profiles/desktop`）完整复制到独立的本地备份目录。
   - 复制时请保留符号链接（symlink / junction）原样，不要解引用或修改外部链接目标。
3. **备份持久音频与配置**（可选但推荐）：
   - 复制 `$DSH_HOME/media/deepseek-wake/`（包含 `BGM.*`、`voice/` 与 `settings.json`）。
   - 该目录位于插件安装路径之外，正常升级与卸载不会改动其中的文件。

> [!IMPORTANT]
> Profile 备份仅覆盖 `$DSH_HOME/profiles/desktop`，**不包含也不能恢复** Electron `userData` 中的认证 Cookie、账号会话或凭据。如遇登录/认证异常，请勿通过反复覆盖旧 Profile 或盲目清空 Cookie 来排障。

## 2. 正常升级

1. 完成上述备份，并对照 [release/SHA256SUMS.txt](release/SHA256SUMS.txt) 校验新版 `.tgz`。
2. 启动 DSH Desktop，打开 **官方插件管理器**，安装新版 `dsh-arknights-login-<VERSION>.tgz`（或先卸载旧版再安装新版）。
3. 确认插件已启用，按宿主提示重启 DSH。
4. 不要直接手工覆盖 `node_modules` 中的插件目录，也不要修改 DSH 主程序（`app.asar`）。

## 3. 禁用与卸载

- **临时禁用**：在官方插件管理器中关闭 `dsh-arknights-login` 开关并重启 DSH。
- **彻底卸载**：在官方插件管理器中仅选择卸载 `dsh-arknights-login`。卸载不会影响其他插件，也不会删除 `$DSH_HOME/media/deepseek-wake/` 下的音频和 `settings.json`。

## 4. 回滚到上一版本

### 方式 A：通过官方插件管理器回滚（首选）

当 DSH Desktop 仍可正常打开插件管理器时，优先采用此方式：

1. 在官方插件管理器中禁用或卸载当前版本的 `dsh-arknights-login`。
2. 重新安装保留的上一稳定版 `.tgz` 安装包并启用。
3. 按提示重启 DSH，确认工作区与启动动画恢复正常。
4. 持久音频目录与 `settings.json` 无需覆盖（如从启用了预裁剪音频且 `bgmStartOffset: 0` 的版本切回依赖偏移量的旧配置，按需检查 `settings.json` 中的 `bgmFile` 与 `bgmStartOffset` 即可）。

### 方式 B：从安装前 Profile 备份恢复（仅在插件管理器不可用时）

1. 完全退出所有 DSH 进程。
2. 先将当前异常的 `$DSH_HOME/profiles/desktop` 移至临时现场目录留存（不要直接删除）。
3. 将安装前新建并校验完整的备份按原链接语义复制回 `$DSH_HOME/profiles/desktop`。
4. 启动一次 DSH 验证是否恢复正常；若恢复后依然出现相同的宿主认证或启动故障，说明问题可能位于宿主/Electron 会话层，请停止反复回滚或重启并排查宿主日志。
