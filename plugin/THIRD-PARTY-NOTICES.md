# 第三方素材声明与权利边界（Third-Party Notices）

本项目是一个面向 DeepSeek Harness Desktop 的非官方社区启动动画插件，与 DeepSeek、鹰角网络（Hypergryph /《明日方舟》）均无官方隶属或商业合作关系。

## 1. 本项目代码与自制资源（MIT）

以下由本项目作者编写的源码、脚本与自制视觉资源采用根目录及本目录的 [LICENSE](LICENSE)（MIT 许可证）：

- 运行时与构建代码：`index.js`、`overlay.js`、`overlay.css`、`audio.js`、`audio-catalog.js`、`media.js`、`preview/index.html`、根目录 `build-assets.cjs`、`build-transition-background.cjs`、`prepare-offline-assets.py`、`package-release.py`
- 自制视觉资源：`assets/deepseek-emblem.svg`、`assets/deepseek-blade-title.webp`、`assets/transition-background.webp`。

MIT 许可证**仅适用于上述本项目代码与自制资源**，不替代或覆盖以下第三方素材各自的版权、商标权与许可条款。

## 2. 开源字体

- **`assets/Montserrat-Regular.woff2`**
  - 字体：Montserrat（© The Montserrat Project Authors / Julieta Ulanovsky）
  - 许可证：**SIL Open Font License 1.1**，完整许可全文见 `assets/Montserrat-OFL.txt`，上游仓库：<https://github.com/JulietaUla/Montserrat>。
  - 英文和数字优先使用本机 Bender，缺少时使用内置的 Montserrat 子集 `Wake Geometric`；原版 TTF 仅在源码仓库供离线烘焙。中文使用本机思源黑体或 Noto Sans SC，再回退到微软雅黑等系统无衬线字体。Bender 与中文字体均通过系统字体名称引用，安装包只随附上述字体子集与许可。

## 3. 第三方品牌与角色素材

- **`assets/deepseek-official-logo.svg`**
  - 用作启动页底部的指示性品牌角标，来源为 DeepSeek 官网（<https://www.deepseek.com/>），仅做等比缩放与单色处理。DeepSeek 名称与商标权利归其权利人所有，不纳入 MIT 许可。
- **`assets/amiya-logo.png`**
  - 用作插件管理器列表图标，《明日方舟》相关角色与美术权利归鹰角网络（Hypergryph）及其权利人所有，不纳入 MIT 许可。
- **`assets.js`**
  - 由 `build-assets.cjs` 根据 `assets/` 目录生成的离线 data URL 封装文件；其内嵌资源分别沿用各自原文件的许可与权利边界。

## 4. 音频素材

- 本仓库与插件安装包（`.tgz`）**均不包含任何音频文件**。
- 运行时从插件目录之外的持久媒体目录（`$DSH_HOME/media/deepseek-wake/`）读取用户自行放置的 BGM 与语音文件；未配置音频时插件自动静音运行，不影响启动动画。请用户确保自行放置的音频符合相关版权规定。

## 5. 权利人联系

如权利人认为本仓库中存在任何不适宜公开展示的第三方素材，请通过 GitHub Issue 联系仓库维护者，核实后将及时移除或替换。
