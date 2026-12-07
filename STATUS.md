# 项目发布状态与版本记录

当前最新版本：**v1.7.6**（原版视觉复刻与粒子升级版），适用于 DSH Desktop `0.2.1-rc.2+`。

## 当前功能状态

| 模块 | 状态 | 说明 |
|---|---|---|
| 启动动画与黄色线框球体进度 | 稳定 | 连续下降、中央汇合至 100% 后平滑揭幕工作区 |
| 几何三角鲸鱼徽记与主字标 | 稳定 | v1.7.2 起整合统一几何徽记与视觉比例，v1.7.4 新增插件列表图标 |
| 响应式视口与标题栏协调 | 稳定 | 适配多窗口尺寸与高 DPR，顶部预留 Windows 原生标题栏空间 |
| 外部持久音频系统 | 稳定 | 随机语音 → BGM 播放（默认 `bgmStartOffset: 0`）→ 800 ms 淡入；`Esc`/结束/卸载即时清理 |
| Host 注入与单次启动守卫 | 稳定 | 基于 `webserver/index-inject` 与本地 claim/lease，不修改 `app.asar` |
| DSH 版本兼容 | 稳定 | v1.7.3 起移除 `engines.dsh` 版本锁，支持后续 DSH 升级 |

## 版本里程碑

| 版本 | 变更摘要 | 对应安装包 |
|---|---|---|
| **v1.7.6** | 保留锋刃 SVG 主字标，全面切换思源黑体 / 思源宋体 / Bender 字体体系；新增原版斜切 `/用户/ <用户名>` 徽标；黄线回调居中穿框并调圆线框球体；复刻原版流速与密度的中央上升粒子；第三页底部新增 12 条随机小 Tips | [dsh-arknights-login-1.7.6.tgz](release/dsh-arknights-login-1.7.6.tgz) |
| **v1.7.5** | 修复黄色加载条未从窗口左右边缘开始的问题，重构舞台在上下栏之间的等比缩放与居中、百分比防裁切、窄/小窗口自适应、高 DPR 与 `0×0` 最小化防护，并将包名统一为 `dsh-arknights-login` | [dsh-arknights-login-1.7.5.tgz](release/dsh-arknights-login-1.7.5.tgz) |
| **v1.7.4** | 在 `plugin/package.json` 新增 `icon` 字段（`assets/amiya-logo.png`），统一版本号声明，并采用开源 SIL OFL 字体回退构建公开版安装包 | [dsh-deepseek-wake-1.7.4.tgz](release/dsh-deepseek-wake-1.7.4.tgz) |
| **v1.7.3** | 仓库精简整合，移除 `engines.dsh` 精确版本锁，保留统一几何徽记与完整音频/布局实现 | — |
| **v1.7.0 – v1.7.2** | 响应式 HUD 与标题栏协调、BGM 0 秒起点默认配置、主字标更新与几何徽记整合 | — |
| **v1.6.0** | 完整实机验收通过，补充启动安全守卫与只读预检边界 | — |
| **v1.5.1** | 引入外部持久音频目录（`$DSH_HOME/media/deepseek-wake/`）、随机语音与 BGM 淡入 | — |
| **v1.4.0** | 首个标准 `.tgz` 安装包，包含基础启动覆盖层与离线预览页 | — |

## 已知边界与待覆盖项

- **多系统环境**：运行中动态切换系统 DPI、多显示器不同缩放比及长时间托盘唤醒后的表现仍在持续观察中。
- **第三方素材声明**：插件代码采用 MIT 许可，字体、品牌图形、角色图标与音频受各自权利方条款约束，详见 [plugin/THIRD-PARTY-NOTICES.md](plugin/THIRD-PARTY-NOTICES.md)。
- **安装与回滚**：实机安装、升级与回退流程详见 [PRE_INSTALL_CHECKLIST.md](PRE_INSTALL_CHECKLIST.md) 与 [BACKUP_AND_ROLLBACK.md](BACKUP_AND_ROLLBACK.md)。
