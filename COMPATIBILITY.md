# DSH 兼容性说明

本文档说明 `dsh-arknights-login` 插件与 DeepSeek Harness Desktop（DSH）的宿主接口契约、已验证版本与已知限制。

## 兼容版本

| 项目 | 要求 / 已验证状态 |
|---|---|
| **DSH Desktop** | `0.2.1-rc.2+`（v1.7.3 起已移除 `engines.dsh` 精确版本锁，未来小版本升级无需重新打包） |
| **Node.js** | `>= 20` |
| **插件形态** | 纯 ES Module（无第三方 npm 运行时依赖，无安装期脚本） |

## 宿主接口与运行机制

| 能力 | 宿主接口 | 插件实现方式 |
|---|---|---|
| 页面注入 | `webserver/index-inject`（同步事件 `collectIndexInjections`） | `apply` 阶段通过 `ctx.on` 同步注册内联样式与脚本，不修改 DSH 主程序（`app.asar`） |
| HTTP 路由 | `dsh-host-webserver` `register`（`exact` / `prefix` 匹配，要求无尾斜线） | 注册本地 loopback 受控音频路由与启动 claim/lease 路由，通过 `ctx.effect` 自动清理 |
| 安装包结构 | 官方插件管理器 `.tgz`（`package/` 根布局） | `package.json` 声明 `dsh.bundle.patch: ./cordis.patch.yml`，`exports["."]` 指向 `./index.js` |
| 单次启动控制 | Host 进程内状态 + 浏览器 `sessionStorage` | 主窗口首次可见后 `POST` claim 返回 `204` 才播放；同进程重复窗口返回 `409` 自动跳过；F5 刷新跳过；每秒轮询本地 lease，插件卸载后自动退出并清理 DOM、RAF 与监听器 |
| 媒体隔离 | `$DSH_HOME/media/deepseek-wake/`（缺省 `~/.dsh/media/deepseek-wake/`） | 音频放在插件目录之外，升级/卸载插件不删除用户音频与 `settings.json` |

## 安全边界与已知限制

- **无主程序修改**：不修改 `app.asar`、Electron 主进程或宿主内置插件；全部样式与标题栏协调带仅存在于覆盖层 DOM 内，覆盖层结束后即完整移除。
- **配置边界**：仅接收受限的 `enabled`、`brandCN`、`brandEN`、`startText` 字段；Host 侧校验后转义序列化，前端通过 `textContent` 写入，避免 HTML 注入。
- **独立欢迎页**：DSH 原生独立 welcome 窗口不在 Web 工作区 `index-inject` 注入范围内；动画仅在主工作区页面生效。
- **Windows 标题栏预留**：布局已为 Windows 原生窗口控制按钮预留顶部空间（约 40 DIP），但在不同系统 DPI 缩放或自定义标题栏主题下仍建议实机确认显示效果。
- **启动覆盖层互斥**：如果此前安装过其他启动动画/开屏覆盖层插件（例如 `dsh-boot-cinematic`、`dsh-splash-animation` 等），请先在官方插件管理器中将其禁用，保持同一时间仅启用一个启动覆盖层，避免叠加冲突。
- **多尺寸与高 DPI**：已在常见窗口尺寸及 DPR 条件下完成离线与实机验证；运行中动态切换系统 DPI、长时间驻留托盘恢复等边界场景如遇异常，请按 [BACKUP_AND_ROLLBACK.md](BACKUP_AND_ROLLBACK.md) 禁用插件并反馈。
