# NativeScript Web

[English](README.md) · 简体中文

[![npm 版本](https://img.shields.io/npm/v/ns-web.svg?logo=npm&label=npm)](https://www.npmjs.com/package/ns-web)
[![MIT 许可证](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

让同一份 NativeScript Vue 源码运行在 **iOS、Android 和 Web** 上。保留现有的应用入口、Vue 组件和样式，无需维护第二套 Web 项目。

[![同一聊天页面在 iOS、Android 和 Web 上的运行截图，从左至右依次展示湖景照片与语音消息](docs/images/chat-comparison.png)](example/chat/README.md)

上图是 [Local Chat 聊天示例](example/chat/README.md)的同一个 Vue 页面，分别运行在 iPhone 模拟器、Android 模拟器和 Chromium 浏览器中。你也可以打开[组件展厅](example/components/README.md)，对比 36 个交互示例在三端的表现。

## 安装

在现有 NativeScript Vue 项目的根目录中，将 CLI 安装为开发依赖：

```sh
npm install -D ns-web
```

使用 Node.js 22.12+ 或 24 LTS。已在 `nativescript-vue` 3.1.3 和 `@nativescript/core` 9.1.4 上验证。运行 Web 版本不需要安装移动端 SDK。

## 使用方式

启动开发服务器并在浏览器中打开应用：

```sh
npx ns-web dev
```

CLI 会读取 `package.json` 和 `nativescript.config.ts`，自动定位应用入口。修改 Vue 模板或样式后，浏览器会热更新。无需手写 `index.html` 或 Vite 配置。

构建并预览静态网站：

```sh
npx ns-web build
npx ns-web preview
```

将 `dist/web/` 中的文件部署到 HTTP(S) 服务器即可。默认使用相对资源路径，也能部署到子目录。请为构建产物指定独立目录，构建时不会清空无关文件。

| 命令 | 用途 |
| --- | --- |
| `npx ns-web dev --port 8080 --no-open` | 指定端口，不自动打开浏览器。 |
| `npx ns-web dev --host` | 允许局域网内的其他设备访问。 |
| `npx ns-web build --out-dir dist/site --base /app/` | 指定输出目录和部署路径前缀。 |
| `npx ns-web doctor` | 检查生产构建的模块依赖关系，不写入产物，也不执行原生 API。 |

### 样式

控件默认提供浅色和深色外观。单独覆盖某个属性时，其余默认样式仍然生效。与 `.ns-ios` 和 `.ns-android` 类似，使用 `.ns-web` 就能编写仅在浏览器中生效的样式。

```css
Button { background-color: #3754b5; }
.ns-web .conversation { max-width: 760px; }
.ns-web.ns-dark .incoming { background-color: #292a2f; }
```

支持 Vue 的 `scoped` 样式。`--theme ios` 和 `--theme android` 可以预览不同的控件尺寸和间距，不改变实际运行平台。`--theme unstyled` 移除默认控件外观，保留布局规则。

### 原生插件与配置

如果插件没有浏览器实现，可以把原生依赖放在 `services.ts` 中，并在 `services.web.ts` 中提供相同的接口。共享组件只需导入 `./services`，Web 构建会优先选择 `.web.ts` 文件。可参考[聊天示例中的媒体与 SQLite 适配](example/chat/src/)。

如果项目使用非标准目录结构，可以按需添加 `ns-web.config.ts`：

```ts
import { defineConfig } from 'ns-web'

export default defineConfig({
  entry: 'src/app.ts',
  outDir: 'dist/web',
  base: './',
  theme: 'web',
  server: { port: 5173, open: false },
  aliases: { '@nativescript/example': './src/example.web.ts' }
})
```

## 实现原理

1. **Vite 加载现有应用。** CLI 在内存中提供 HTML 容器和启动模块，不改写业务源码，也不生成第二套项目。
2. **官方 NativeScript Vue 渲染器创建视图。** 原生构建继续使用 NativeScript Core。构建 Web 版本时，Vite 将应用和渲染器中受支持的 `@nativescript/core` 导入统一指向 TypeScript 实现的 Web Core。此时 `__WEB__` 为真，`__IOS__`、`__APPLE__` 和 `__ANDROID__` 为假。
3. **浏览器负责布局和渲染。** `Button` 使用 HTML 按钮，`GridLayout` 使用 CSS Grid，`ListView` 只复用可视区域附近的行。Web 运行时将浏览器事件映射回 `tap`、`textChange` 等 NativeScript 事件。

### 兼容范围

当前运行时支持 NativeScript Core 的部分 API。列表使用固定行高，默认为 48。浏览器历史记录与当前 `Frame` 页面栈同步，刷新后不会自动重建任意 Vue 组件。`HtmlView` 仅支持部分格式标签，`WebView` 使用禁用脚本的沙箱 iframe。仅限原生平台的 SDK 和系统材质效果需要单独提供 Web 替代方案。

更多细节见[设计文档](docs/design.md)和[示例运行说明](example/README.md)。

### 运行仓库测试

```sh
npm ci
npm test
npm --prefix example/components ci
npm --prefix example/chat ci
npx playwright install chromium webkit
npm run test:browser
BROWSER_ENGINE=webkit npm run test:browser
```

浏览器测试会在子目录下运行两个示例的生产构建，并使用临时开发项目验证热更新。录音测试使用模拟音频输入。可以通过 `CHROMIUM_PATH` 指定已有的 Chromium 可执行文件。

## 开源协议

NativeScript Web 采用 [MIT 许可证](LICENSE)。你可以使用、修改和分发本项目，包括用于商业用途，但需保留版权声明和许可声明。软件按原样提供，不附带任何担保。
