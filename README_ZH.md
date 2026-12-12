# NativeScript Web

[English](README.md) · 简体中文

[![npm 版本](https://img.shields.io/npm/v/nativescript-web.svg?logo=npm&label=npm)](https://www.npmjs.com/package/nativescript-web)
[![MIT 许可证](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

让同一份 NativeScript 源码运行在 **iOS、Android 和 Web** 上。保留现有入口、视图和样式，无需维护第二套 Web 项目。

[![同一段包含湖泊照片和语音的本地聊天，从左到右为 iOS、Android 和 Web](docs/images/chat-comparison.png)](example/chat/README.md)

[本地聊天](example/chat/README.md)分别运行在 iPhone 模拟器、Android 模拟器和 Chromium 中。iOS 26 及以上版本的顶部控件和输入栏使用原生 Liquid Glass，其他平台使用普通布局容器。

## 安装

在已安装依赖的 NativeScript 项目根目录执行：

```sh
npm install -D nativescript-web
```

使用 Node.js 22.12+ 或 24 LTS。Web 构建不需要移动端 SDK。Core 参考版本为 `@nativescript/core` 9.1.4。

## 使用方式

```sh
npx ns-web dev       # 启动 Vite 并打开浏览器
npx ns-web build     # 将静态站点构建到 dist/web/
npx ns-web preview   # 本地预览生产构建
npx ns-web doctor    # 检查模块依赖图，不执行应用
```

CLI 读取 `package.json` 和 `nativescript.config.ts`，无需手写 `index.html`、Web 入口或 Vite 配置。`dev --port 8080 --no-open` 指定端口并禁止自动打开浏览器；`dev --host` 允许局域网访问。使用 HTTP(S) 托管 `dist/web/`。默认使用相对路径，可通过 `build --out-dir dist/site --base /app/` 修改输出目录和部署前缀。

### 示例

[示例项目](example/README.md)使用真实的 NativeScript 框架集成。[TypeScript](example/typescript) 直接调用 Core；[Angular](example/angular)、[React](example/react)、[Svelte](example/svelte) 和 [Solid](example/solid) 分别实现同一组交互控件。[Vue 组件展厅](example/vue/README.md)提供 36 个示例，包括布局、导航和对话框。每个项目都有自己的依赖锁文件。示例验证的是具体的编译器和渲染器组合，不代表所有模板和插件均兼容。

### 覆盖内置 CSS

**所有内置 CSS 都允许重新声明和覆盖。** `base.css` 提供布局和状态规则，`controls.css` 提供控件的浅色和深色默认外观。它们使用具名级联层 `ns-layout`、`ns-theme`、`ns-state`。在 `app.css` 或组件样式中编写普通的、**不放入 `@layer` 的规则**，匹配后就能覆盖内置声明，无需 `!important`。没有重新声明的属性继续使用原来的默认值。

```css
.ns-root { --ns-accent: #3754b5; --ns-corner: 12px; }
Button { border-radius: 18px; }
.ns-web .conversation { max-width: 760px; }
.ns-web.ns-dark .incoming { background-color: #292a2f; }
```

`.ns-web` 的用法与 `.ns-ios`、`.ns-android` 一致。全局规则放在应用样式表，作用域样式只影响对应组件。`--theme unstyled` 移除控件主题但保留布局；`--theme ios` 和 `--theme android` 仅预览不同尺寸，不改变平台判断。应用显式设置的视图属性和内联样式遵循内联优先级。覆盖布局、隐藏状态或虚拟列表行尺寸可能改变交互行为。

### Web 兼容层

**同目录、同文件名，在扩展名前插入 `.web`。** 对应用源码目录内的模块，开发和生产构建都优先选择 Web 文件。共享代码保持原有导入方式，找不到 Web 变体时再使用通用文件。

| 共享导入或入口 | Web 优先选择 | 通用文件 |
| --- | --- | --- |
| `./services` | `services.web.ts` | `services.ts` |
| `./homepage` 或 `./homepage.tsx` | `homepage.web.tsx` | `homepage.tsx` |
| `./home.vue` | `home.web.vue` | `home.vue` |
| `./Controls.svelte` | `Controls.web.svelte` | `Controls.svelte` |
| `./feature`（目录） | `feature/index.web.ts` | `feature/index.ts` |
| 应用样式表 | `app.web.css` | `app.css` |

`home.web.vue` **不会**替换 `homepage.vue`。同样的命名规则适用于 `.js`、`.jsx`、`.mjs`、`.css` 和 `.scss` 导入。同名组件存在歧义时请写明扩展名。Web 变体替换整个模块，不做逐行合并，需要提供相同的对外接口。例如[聊天应用](example/chat/src)只导入 `./services`，原生 SQLite 和音频依赖不进入 `services.web.ts`。

如果依赖库直接导入 Core，可以在可选的 `ns-web.config.ts` 中替换指定导出。要替换整个插件或特定模块路径，使用 `aliases`：

```ts
import { defineConfig } from 'nativescript-web'

export default defineConfig({
  core: { NativeWindow: './src/window.web.ts' },
  aliases: { '@nativescript/example': './src/example.web.ts' }
})
```

`window.web.ts` 必须提供名为 `NativeWindow` 的**具名导出**，实现应用实际使用的操作，不要再从 Core 导入同一个替代项。别名文件需要提供业务代码使用的插件导出。两种配置都不影响原生构建。先用 `doctor` 检查缺失的静态导入，再在浏览器中验证运行时调用。

## 实现原理

Vite 在内存中提供 HTML 外壳，加载现有入口。应用既可以直接构造视图，也可以继续使用原来的 NativeScript 渲染器。Web 构建将 Core 导入解析到共享的 TypeScript 运行时。它复用可移植的 Core 模块，把平台操作映射到浏览器 API。`Button` 使用原生 HTML 按钮，`GridLayout` 使用 CSS Grid，`ListView` 复用可见行。浏览器输入通过 `tap`、`textChange` 等 NativeScript 事件传回应用。`__WEB__` 为真，`__IOS__`、`__APPLE__` 和 `__ANDROID__` 为假。

### 兼容范围

详见 [Core 导出清单](docs/core-api.md)和[设计文档](docs/design.md)。存在同名导出不代表所有方法和行为都已等价。

- `Http` 使用 Fetch，受 CORS 限制。`Connectivity` 提供在线和离线状态；在线但无法识别连接类型时回退为 Wi-Fi。
- `File` 和 `Folder` 使用按源隔离的虚拟文件系统，适合小文件，受浏览器存储配额限制，不能访问任意设备路径。打包资源请异步读取，图像解码后再获取尺寸。
- 列表使用固定行高，默认 48。浏览器历史记录跟随当前的 `Frame` 栈，刷新后不能还原任意组件。`HtmlView` 仅支持有限的格式标签，`WebView` 在禁用脚本的沙箱中运行。
- UIKit、Android SDK 对象和原生二进制需要 [Web 兼容层](#web-兼容层)。布局降级保留内容，不仿造系统材质。框架专属编译、路由和插件需要单独验证。

### 运行仓库测试

```sh
npm ci
npm run check
npm test
for app in typescript vue angular react svelte solid chat; do npm --prefix example/$app ci; done
npx playwright install chromium webkit
npm run test:browser
BROWSER_ENGINE=webkit npm run test:browser
```

测试覆盖子目录生产部署、开发服务器、平台文件、CSS 覆盖、Core 服务、热更新和模拟麦克风输入。可设置 `CHROMIUM_PATH` 使用已有的 Chromium 可执行文件。

## 开源协议

本项目采用 [MIT 许可证](LICENSE)。保留版权和许可声明即可使用、修改和分发，包括商业用途。软件按原样提供，不附带担保。
