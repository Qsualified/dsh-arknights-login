# DSH 兼容性说明

本文档说明 `dsh-arknights-login` 插件与 DeepSeek Harness Desktop（DSH）的宿主接口契约、已验证版本与已知限制。

## 兼容版本

| 项目 | 要求 / 已验证状态 |
|---|---|
| **DSH Desktop** | 兼容目标为 `0.2.1-rc.2+`，v1.7.11 在 Windows 的 `0.4.0-rc.1` Host 和前端上验证。未设置 `engines.dsh` 版本锁 |
| **Node.js** | `>= 20` |
| **插件形态** | ES Module 入口，共享配置同时支持 Node 和浏览器经典脚本；无第三方 npm 运行时依赖，无安装期脚本 |

## 宿主接口与运行机制

| 能力 | 宿主接口 | 插件实现方式 |
|---|---|---|
| 页面注入 | `webserver/index-inject`（同步事件 `collectIndexInjections`） | 使用 Cordis 的 `prepend` 选项，让开屏请求与后续脚本下载并行。保持同步注入，不修改 DSH 主程序（`app.asar`） |
| HTTP 路由 | `dsh-host-webserver` `register`（`exact` / `prefix` 匹配，要求无尾斜线） | 通过认证的本地路由提供音频、claim/lease、绘图脚本及五个固定的图片与字体文件。由 `ctx.effect` 在卸载时移除路由 |
| 安装包结构 | Git 仓库根 / npm 或离线 `.tgz` | Git 根 manifest 指向 `./plugin/index.js` 和 `./plugin/cordis.patch.yml`；npm / 离线包使用 `plugin/package.json`，在 `package/` 根下使用 `./index.js` 和 `./cordis.patch.yml` |
| 单次启动控制 | Host 进程内状态 + 浏览器 `sessionStorage` | 同一 Host 进程只确认一次开屏；确认后 F5 刷新跳过；等待和播放期间每秒轮询本地 `/lease`，检测到插件卸载后自动退出并清理资源 |
| 媒体隔离 | `$DSH_HOME/media/deepseek-wake/`（缺省 `~/.dsh/media/deepseek-wake/`） | 音频放在插件目录之外，升级/卸载插件不删除用户音频与 `settings.json` |

启动租约在 `idle`（空闲）、`pending`（准备中）和 `shown`（已显示）之间切换。确认和释放请求通过 `X-DeepSeek-Wake-Claim` 请求头提交令牌。

- `POST <base>/claim`：成功取得播放资格时返回 `200 { token }`，进入 `pending`。资格被占用时返回 `409`（`Cache-Control: no-store`）：`{ state: 'pending', retryAfterMs }` 表示仍可见的窗口可有限重试，无需刷新；`{ state: 'shown' }` 表示停止重试、不重复播放。无法识别的 `409` 也不播放。
- `POST <base>/claim/confirm`：首帧可见并开始渲染后，凭有效令牌确认，返回 `204` 并锁定为 `shown`。
- `POST <base>/claim/release`：确认前失败、取消或销毁时，凭有效令牌释放资格，返回 `204` 并回到 `idle`。未主动释放的 `pending` 租约会在 5,000 ms 后失效，由后续请求回收。

## v1.7.11 与 DSH Desktop 0.4.0-rc.1

- Desktop 在 Host 就绪时收集注入表，前端按顺序执行，遇到 `script-src` 会等待下载。插件尽早申请播放资格，只有拿到令牌的可见窗口才初始化 DOM 和绘图资源。刷新时即使 Desktop 复用了注入表，已确认的窗口也会通过 `sessionStorage` 跳过开屏。
- 图片、字体、音频和 `scene.js` 均使用同源相对路径。Desktop 通过 `dsh-app://app` 转发，插件使用 Host 的 `auth: 'required'` 路由。播放资格、确认或租约请求返回 401 或 403 时立即退出。
- 欢迎页首帧由主线程绘制。Worker 成功画出第一帧后才接管画布，点击开始时按相同的旋转速度交还主线程。缩放窗口时暂时使用主线程，尺寸稳定 160 ms 后再启动 Worker。后台暂停、退出和卸载会终止 Worker。
- Windows 隔离测试使用官方 Desktop 安装包中的 Host 和前端、同版本 Electron 44.11.5 测试窗口、Desktop 的页面服务与请求转发函数。使用临时配置及测试会话，未覆盖正式安装。原生标题栏按钮、真实账号登录、插件管理器界面和跨平台行为未在此测试中验证。

## v1.7.8 本地验证范围

- 在 Windows 上使用本机的 `@deepseek-ai/cordis` 和 `@deepseek-ai/dsh-host-webserver` 启动独立的回环服务，验证资源请求、二次打开、跳过、音频分段读取和热卸载。Edge 直接打开 `preview/index.html` 也可离线运行。
- 在浏览器里测试了标题栏预留和窗口缩放。未向 DSH Desktop 的个人配置安装插件，也未验证原生窗口按钮。

## v1.7.7 / PR 5 验证范围

- 已在 Windows / Node.js 24 上验证将本地 Git 工作树路径和离线 `.tgz` 分别安装后，Node 可加载入口，且 DSH 补丁与图标路径有效。未访问远端仓库，也未在 DSH Desktop 的插件管理器中安装。
- 已在 Edge 的 `file://` 页面验证完整动画、默认静音和窄窗口 / DPR 2 布局；测试音源验证语音到 BGM 的播放顺序及退出清理。模拟 Host 验证内联注入与 lease 失效后自动退出；浏览器标题栏预留测试不等同于 DSH Desktop 原生标题栏实测。

## 安全边界与已知限制

- **无主程序修改**：不修改 `app.asar`、Electron 主进程或宿主内置插件；全部样式与标题栏协调带仅存在于覆盖层 DOM 内，覆盖层结束后即完整移除。
- **配置边界**：Host 与 `settings.json` 各自保留字段白名单；共有的用户名与音频参数按 Host → `settings.json` → 默认值逐字段解析。`bgmFile` 仍来自 `settings.json`，品牌、启用状态与媒体目录仍由 Host 配置。Host 校验后转义序列化，展示文本通过 `textContent` 写入。
- **独立欢迎页**：DSH 原生独立 welcome 窗口不在 Web 工作区 `index-inject` 注入范围内；动画仅在主工作区页面生效。
- **Windows 标题栏预留**：布局已为 Windows 原生窗口控制按钮预留顶部空间（约 40 DIP），但在不同系统 DPI 缩放或自定义标题栏主题下仍建议实机确认显示效果。
- **启动覆盖层互斥**：如果此前安装过其他启动动画/开屏覆盖层插件（例如 `dsh-boot-cinematic`、`dsh-splash-animation` 等），请先在官方插件管理器中将其禁用，保持同一时间仅启用一个启动覆盖层，避免叠加冲突。
- **多尺寸与高 DPI**：此前版本已在常见窗口尺寸及 DPR 条件下完成离线与实机验证；运行中动态切换系统 DPI、长时间驻留托盘恢复等边界场景如遇异常，请按 [BACKUP_AND_ROLLBACK.md](BACKUP_AND_ROLLBACK.md) 禁用插件并反馈。
