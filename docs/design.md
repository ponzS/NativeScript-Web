# NativeScript Web 设计文档

**让浏览器成为 NativeScript 的第三个运行平台，而不是把 NativeScript 项目转换成另一个 Web 项目。**

开发者在已有项目里运行 `npx ns-web dev` 即可预览，运行 `npx ns-web build` 即可得到静态网站。对于已支持的 NativeScript API，同一份入口、模板和业务逻辑应当同时用于 iOS、Android 和 Web。

[示例](../example/README.md) 覆盖直接调用 Core 的 TypeScript 项目及 Vue、Angular、React、Svelte、Solid 的 NativeScript 集成。[聊天页](../example/chat/README.md) 展示完整应用交互，[原生组件展厅](../example/vue/README.md) 对比控件在三个平台上的默认外观与行为。**没有应用 CSS 时，平台提供可直接使用的控件；有应用样式时，开发者可以逐个属性覆盖默认外观。**

## 1. 设计边界

| 决策 | 理由 |
| --- | --- |
| 复用项目的 NativeScript 渲染器 | 保留各框架的响应式系统、模板语义、元素注册和事件绑定，不按框架重复实现控件。 |
| 实现与框架无关的 Web Core | 框架负责把组件操作映射到 NativeScript API。View、布局和事件逻辑由 Web Core 统一实现，不依赖具体框架。 |
| 直接构建原项目 | 不复制 `src`，不生成第二份 `package.json`，不安装第二套应用依赖，不改写原生构建配置。 |
| 使用 TypeScript、Vite 和 DOM/CSS | 优先利用浏览器已有的文本、输入、滚动、可访问性和渲染能力。 |
| 显式处理平台差异 | 不用正则删除代码，不把未知插件替换为空函数，不承诺任意原生项目都能零修改运行。 |

Web Core 的目标是兼容 NativeScript 的公开行为，不是模拟整个 iOS 或 Android 系统。直接调用 UIKit、Android SDK 或依赖原生二进制的功能，需要浏览器实现或应用提供替代方案。

## 2. 开发者交互

### 2.1 默认工作流

前提是当前目录为使用已接入工具链的 NativeScript 项目，项目自身的依赖已安装。无需 `init`、`add`、选择框架或编写 Web 入口。

```bash
npx ns-web dev
```

1. 从当前目录读取项目配置和依赖，识别框架、入口、样式与资源目录。识别失败时给出原因，不猜测入口覆盖用户代码。
2. 使用 Web 专用的 Vite 配置启动服务，默认仅监听本机。从 `5173` 开始选择可用端口，打印实际地址。
3. 服务就绪后用系统默认浏览器打开一次预览页。无图形环境或打开失败时保留服务并打印地址。
4. 修改源码后自动更新页面。按 `Ctrl+C` 停止服务并释放监听器。

终端输出示例：

```text
  ns-web dev

  Framework   NativeScript Vue 3.1.3
  Entry       src/app.ts
  Renderer    DOM
  Local       http://localhost:5173/

  Press o to open, r to restart, q to quit
```

生产构建使用同一套模块解析、编译规则与运行时：

```bash
npx ns-web build
```

默认输出：

```text
dist/web/
├── index.html
└── assets/
    ├── *.js
    ├── *.css
    └── ...
```

产物可由静态 HTTP 服务直接托管，不需要 NativeScript SDK 或常驻 Node.js 服务。构建只管理自己的输出目录，不能清空整个 `dist/` 或修改原生项目。成功时显示输出路径、耗时和产物大小；失败时返回非零退出码。

npm 包名为 `nativescript-web`，可执行文件名为 `ns-web`。项目通过 `npm install -D nativescript-web` 安装后使用 `npx ns-web dev`，团队和 CI 可通过锁文件固定版本。未安装时可用 `npx nativescript-web dev`。CLI 临时安装位置不能成为应用依赖的解析根目录。

### 2.2 命令选项与配置

| 命令 | 行为 |
| --- | --- |
| `npx ns-web dev --no-open` | 禁止自动打开浏览器。 |
| `npx ns-web dev --port 8080` | 指定端口。显式指定的端口被占用时提示如何处理。 |
| `npx ns-web dev --host` | 允许局域网设备访问，打印网络地址。 |
| `npx ns-web dev --theme ios` | 预览 iOS 外观，也可指定 `android`。仅改变外观。 |
| `npx ns-web preview` | 在本地预览最近一次生产构建，不启动源码开发服务器。 |
| `npx ns-web doctor` | 检查版本、入口、插件及可静态识别的平台依赖，列出兼容性问题。 |

非标准项目可提供 `ns-web.config.ts`，配置入口、基础路径、输出目录、主题、服务端口和插件映射等。优先级为 **CLI 参数 > 显式 Web 配置 > 自动检测与默认值**。正常项目不需要创建该文件。

### 2.3 热更新与错误反馈

- **样式变更**：替换受影响的样式，尽量保留组件、滚动位置和输入焦点。
- **模板变更**：编译器支持局部热更新时保留组件实例与局部状态（例如 Vue 模板）；否则重新加载应用，不跨框架假定 HMR 语义。
- **脚本或根节点变更**：必要时重建组件或调用根视图重置流程；无法安全恢复时整页刷新，并说明原因。
- **配置变更**：按需重启开发服务器，不重复打开浏览器窗口。
- **错误恢复**：开发时在终端和浏览器错误层显示原始文件、位置、依赖链与建议。修复后自动恢复，不要求重新生成项目。

热更新后一次点击只能触发一次回调。旧根节点、事件监听、计时器和观察器必须正确释放。

## 3. 实现原理

我们不转换用户的 NativeScript 项目，而是用 TypeScript 实现一个浏览器版本的 @nativescript/core。
Web 构建在模块解析阶段切换 Core 的平台实现。框架或应用直接调用 NativeScript API，Web Core 使用 DOM 和 CSS 呈现视图。原生构建仍使用原始依赖。

### 3.1 替换平台实现，保留项目的渲染器

Core 不依赖框架。直接调用 `Application.run({ create })` 的项目不需要组件编译器。框架项目继续使用已有的 NativeScript 集成：Vue 编译单文件组件，Angular 加载 JIT 编译器，React 使用其协调器，Svelte 使用独立于浏览器 DOM 的渲染环境，Solid 使用 universal JSX 编译。框架的编译和启动方式仍需分别验证，不能由 Core 的兼容性推导出任意项目均可运行。

```text
                  同一份 NativeScript 应用
                            │
            直接使用 Core 或使用框架的原有渲染器
                            │
                 @nativescript/core API
                  ┌─────────┼─────────┐
                  │         │         │
              Android      iOS     Web Core
                  │         │         │
             原生 View    UIKit    DOM Renderer
                                      │
                                 浏览器布局与绘制
```

应用、渲染器和插件对 `@nativescript/core` 的引用必须指向同一组构造函数。**应用或框架决定哪些 View 要发生变化，Web Core 决定如何把这些变化显示在浏览器中。** Web Core 不再维护一棵用于差异比较的虚拟 DOM。颜色、XML、属性和样式解析等可移植实现直接复用项目安装的 Core 模块，依赖边界由构建插件显式控制。

### 3.2 以 Vue 聊天页为例：一条消息怎样出现在屏幕上

1. 三端从同一个 `createApp(Chat).start()` 启动。NativeScript Vue 创建 `Page`、`ActionBar`、消息列表、`TextView` 与 `Button` 等节点；`Application.run()` 将根 View 交给当前平台。
2. Web Core 维护 View 的父子关系、属性与事件。DOM Renderer 将多行输入映射到 `textarea`，操作按钮映射到 `button`，不需要聊天专用的渲染逻辑。
3. 用户输入文字，输入事件通过 View 更新 Vue 草稿状态。空草稿对应语音操作，有正文或附件时对应发送。中文输入法选词期间的回车不能发送。
4. 点击发送或使用 Web 快捷键，进入同一个发送方法。一次操作只产生一条本地消息。Vue 更新消息列表和草稿，保留输入节点、焦点和不相关的消息节点。
5. 存储适配器将消息写入 SQLite。提交成功后，刷新页面可恢复消息；写入失败时保留消息并提供重试入口，不显示为已保存。

NativeScript Vue 节点上的 `nativeView` 在这里应指向 **Web Core 的 View 实例**，不能简单替换成 `HTMLElement`。上层还会调用 View 方法、设置样式、判断类身份。真实 DOM 节点由渲染后端持有。

### 3.3 与 NativeScript 渲染器的兼容契约

模块别名决定加载哪个包。Web Core 和构建插件共同保证官方渲染器依赖的运行时行为。

- **模块加载**：渲染器初始化时可能引用当前页面没有使用的 `Frame` 或 `ListView`。Web Core 区分元素注册所需的导出和实际可用的功能；调用不支持的能力时明确报错。
- **实例身份**：应用与框架使用同一份 Web Core 构造函数和同一套框架运行时，避免 `instanceof`、响应式或依赖注入失效。
- **节点行为**：View 支持属性设置与恢复、子节点插入和移除、事件订阅与释放、样式赋值及根节点重置。
- **模板编译**：保留项目的组件解析、运行时辅助函数和事件语义（如 Vue 的 `@tap`），不将原生模板转换成普通 HTML 组件。
- **构建一致性**：开发预构建和生产压缩都保留元素注册所依赖的类名、模块单例、动态引用和平台分支语义。

## 4. 工程架构

项目对外发布一个 npm 包 `nativescript-web`。CLI、构建插件、运行时、平台适配器和示例的程序逻辑统一使用 TypeScript。源码按职责分目录，不为每个目录单独发布包。模板、JSX 或直接构造 View 的代码描述页面结构，CSS 描述控件预设和应用外观。

```text
NativeScript-Web/
├── src/
│   ├── cli/                # 命令、项目识别、配置、诊断、服务生命周期
│   ├── vite/               # 虚拟入口、模块解析、SFC、资源、平台常量、HMR
│   ├── runtime/            # Web Core：View、属性、事件、布局与导航语义
│   ├── platform/           # DOM 渲染、浏览器事件与 Web 能力适配
│   ├── styles/             # 布局基础样式和控件预设
│   └── index.ts            # 公开入口
├── example/
│   ├── chat/               # 单页私聊：应用交互与本地能力
│   ├── vue/                # 原生组件展厅：三端默认行为与差异
│   ├── typescript/         # 直接调用 Core
│   ├── angular/ react/ svelte/ solid/  # 独立的框架示例
│   └── shared/             # 基础示例的样式和原生资源
├── tests/
│   ├── compatibility/      # API 契约、运行时与构建集成
│   ├── visual/             # 真机或模拟器与浏览器的视觉对照
│   └── performance/        # 启动、更新、滚动、内存与包体积
├── docs/
│   └── design.md
├── package.json
└── tsconfig.json
```

CLI 负责组织构建，不参与浏览器运行。Core 定义最小宿主接口，DOM Renderer 实现它，Web 启动入口在应用执行前连接两者。Core 不导入 Vue、Angular 或 Vite，DOM Renderer 不解析 `.vue` 文件。宿主接口只描述 View 所需的操作，不包含通用图形引擎。

### 4.1 构建流程

```text
项目根目录 → 项目识别 → Web 专用 Vite 配置 → 虚拟 HTML / 启动模块
                                                   │
                                  安装 DOM 后端 → 加载原应用入口
                                                   │
                                  dev：模块服务与 HMR / build：静态产物
```

- 根据 `package.json`、`nativescript.config.ts` 和实际源目录确定入口，保留项目路径别名。不要直接执行面向 Android/iOS 的打包流程。
- Vite 插件在内存中提供 HTML 容器与启动模块。确保后端初始化先于应用入口的顶层代码；不通过改写 `app.ts` 插入启动逻辑。
- 对 Core 根导入和已支持的深层导入使用明确映射；未知子路径直接诊断，不能回落到原生实现。依赖预构建也必须遵守同一规则。
- 按项目选择 NativeScript 渲染器和匹配的编译、运行时依赖。按项目需要处理全局样式、单文件组件样式、字体、图片和 Tailwind 等预处理链路。
- `dev` 与 `build` 共享解析和转换逻辑。保留源码映射，让报错定位到用户文件而非虚拟模块。

### 4.2 Web Core 与 DOM 的职责

| 能力 | Web Core 负责 | 浏览器侧实现 |
| --- | --- | --- |
| `Application`、`View` | 启动、挂载、卸载、属性变化、生命周期 | 根容器、DOM 插入与释放 |
| `Label`、`Image` | 文本、换行、尺寸、资源语义 | 文本节点、`span`、`img` |
| `Button`、`TextField`、`TextView` | 可用状态、`tap`、值变化、焦点事件 | `button`、`input`、`textarea` |
| `StackLayout`、`FlexboxLayout` | 排列方向、对齐、尺寸约束 | CSS Flexbox，必要时修正默认伸缩规则 |
| `GridLayout`、`AbsoluteLayout` | 行列定义、跨行列、位置约束 | CSS Grid、定位或显式布局结果 |
| `ScrollView`、`ListView` | 滚动方向、位置、列表可见范围与复用 | 浏览器滚动、虚拟列表 |
| 手势、动画 | NativeScript 事件对象、取消、完成回调 | Pointer Events、语义化点击、Web Animations API |
| `Frame`、`Page`、`ActionBar` | 页面栈、返回、页面生命周期 | 页面容器、转场、History API 协调 |

简单 View 尽量只生成一个宿主元素。输入法、文本选择、键盘激活、焦点和辅助技术优先使用浏览器原生能力；同时处理指针和点击事件时要避免重复派发 `tap`。

导航保留 `$navigateTo`、`$navigateBack` 和 `Frame` 的调用语义，不把组件变量名改写为 URL。`Frame` 页面栈与浏览器历史记录同步，一次浏览器返回只触发一次出栈。深链和刷新后的页面恢复需要显式的可序列化路由信息，不从文件名猜测。

## 5. UI 还原策略

三端共享布局约束和交互语义，控件外观遵循各自平台的习惯。例如，同一个 `ActionBar` 在 iOS 上可以居中显示标题，在 Android 上可以将标题放在起始端。

### 5.1 浏览器布局优先，差异由 Core 补齐

1. **常规场景使用 CSS。** Stack 使用 Flexbox，Grid 使用 CSS Grid，滚动使用 `overflow`。以 1 DIP 对应 1 CSS 像素，区分设备物理像素、资源密度与逻辑尺寸。
2. **按约束分配剩余空间。** 例如 `rows="auto, *, 60"` 在高度受限时，固定行占 60 DIP，自动行按内容测量，星号行分配剩余空间。滚动容器在该方向上可能不设上限，不能一律把 `*` 替换成 `1fr`。
3. **必要时补充测量与布局。** 对无法准确表达的约束，用 NativeScript 的 `measure` / `layout` 语义计算尺寸和位置。优先复用可独立运行的平台无关逻辑。一个子树内明确尺寸由哪一方决定，避免 CSS 和 JavaScript 反复互相改写。
4. **局部失效。** 属性变化只标记受影响的节点和必要祖先，分批读取尺寸与提交样式，避免逐节点交替读写触发同步布局。

### 5.2 不写应用 CSS 也可用

原生控件即使没有应用 CSS，也会从系统取得字体、尺寸、颜色与状态。Web 端也应提供这份默认值，但不应该替应用决定品牌或业务布局。按以下三层划分职责：

| 层次 | 归属 | 示例 |
| --- | --- | --- |
| 布局和行为 | Web Core 与 DOM 后端 | `Page` 占用可用视口、`GridLayout` 分配行列、输入法组合事件、滚动与安全区域。移除外观后这些行为仍然成立。 |
| 控件预设 | DOM 后端的低优先级样式 | 系统字体、前景与表面色、按钮内边距、输入框边界、标题层级、焦点、按下和禁用状态。支持明暗两种配色。 |
| 应用设计 | 用户项目 | 消息分组、气泡色、头像、图片裁切和语音波形等。运行时不内置 `ChatBubble` 或识别 MoxChat。 |

预设随 Web 入口在首屏前加载。`base.css` 提供 `ns-layout` 和 `ns-state`，`controls.css` 提供 `ns-theme`，普通声明按 `ns-layout`、`ns-theme`、`ns-state`、未分层应用样式的顺序生效。所有内置 CSS 都允许应用重新声明和覆盖，不用行内样式或 `!important` 锁死默认值。比如在 `app.css` 中写 `Button { border-radius: 18px; }` 只会覆盖圆角。运行时计算的可视区域高度和虚拟行位置通过变量交给布局层。应用显式设置的视图属性与行内样式仍遵循行内优先级。

覆盖以**单个属性**为单位。例如用户只设置 `Button` 的背景色，不能因此丢掉默认字体、内边距与焦点提示。移除背景色后回到当前预设。`Label` 即使映射为 `span`，也必须能被应用的 `Label` 选择器命中。使用系统字体和可继承的颜色，避免给每个子节点写死一套值。

| 控件 | 未指定应用样式时的默认行为 |
| --- | --- |
| `Page`、`ActionBar` | 页面、标题、内容有清晰层次；标题过长时不挤掉操作按钮，安全区域不重复计算。 |
| `Label` | 文本可读，遵循 `textWrap`、对齐与截断属性；布局容器不擅自添加装饰性间距。 |
| `Button`、`ActionItem` | 操作可识别，保留按下、键盘焦点和禁用反馈；移动端目标触控区至少 44 × 44 逻辑单位，Android 以 48 dp 为基准。 |
| `TextField`、`TextView` | 输入边界、占位、光标、选区可见；支持键盘和输入法，不压住最后一条消息。 |

### 5.3 平台实现与外观预览分开

- **实际运行平台**决定控件和能力。iOS 和 Android 使用各自的 NativeScript 原生 View；Web 默认使用独立的 `web` 预设和浏览器语义控件。不要根据浏览器 User-Agent 切换原生代码。
- **外观预设**只提供默认值。`--theme ios` 和 `--theme android` 用于在 Web 上预览尺寸、间距和颜色差异。预览时仍使用 Web 平台文件和浏览器权限模型，`__IOS__`、`isAndroid` 等平台判断保持不变。
- **例外控件**按需适配。`Switch`、`DatePicker` 等优先使用可访问的宿主控件；有明确差异再补充专门行为，不为每个框架重写一套。聊天页的顶部栏和输入栏优先用同一组 NativeScript 控件，只有平台的能力或结构确实不同时才拆局部实现。

### 5.4 Web Only：`.ns-web` 平台选择器

**`.ns-web` 与 NativeScript 的 `.ns-ios`、`.ns-android` 遵循同一套平台选择器约定。** 在现有样式表中把 `.ns-web` 写在目标选择器前，规则就只在 Web 上匹配。无需导入 API、修改模板、配置构建插件或引入专用样式语法。

例如，聊天页三端共用消息样式，只在 Web 端限制阅读宽度，并在深色模式下调整来信背景：

```css
.message-bubble {
  padding: 12;
  border-radius: 20;
}

.ns-web .chat-container {
  width: 100%;
  max-width: 960px;
  margin-inline: auto;
}

.ns-web.ns-dark .message-incoming {
  background-color: #262629;
}
```

**运行时约定**

- DOM Renderer 在首次挂载前为应用根容器设置 `class="ns-root ns-web ns-light"`。深色模式下将 `ns-light` 替换为 `ns-dark`，保留 `ns-web`。两个类位于同一节点，所以组合写作 `.ns-web.ns-dark`，中间没有空格。
- 平台类不挂到宿主网页的 `body`，也不逐个添加到 View。弹窗等脱离主视图树的内容须挂在同一应用根容器内，或由独立挂载容器同步平台和明暗标记。
- `.ns-web` 表示运行平台，不表示当前主题。浏览器预览 iOS 或 Android 外观时仍匹配 `.ns-web`，不激活 `.ns-ios` 或 `.ns-android`。

**样式编译和覆盖**

- 平台选择器属于共享 CSS 约定，不依赖 Vue、Angular 或其他框架的模板语法。转换 `.ns-web Button` 时只映射 `Button` 到对应的 View 类型标记，保留平台前缀。
- Vue `<style scoped>` 中，平台前缀匹配应用根，目标元素仍受组件作用域限制。例如 `.ns-web .message` 编译后应等价于 `.ns-web .message[data-v-xxx]`。不能要求应用根持有组件的作用域标记，也不能把整条规则变成全局样式。
- `.ns-web` 是普通类选择器，不是额外的高优先级样式层。它与通用应用样式按 CSS 层叠、选择器权重和声明顺序逐属性合并，不强制覆盖行内值。未指定的属性继续使用通用样式或控件预设。

**兼容边界**：只在 Web 上匹配，不等于只由 Web 解析。原生构建仍可能读取共享样式表。共享样式表中的 `margin-inline`、`:hover`、媒体查询等浏览器语法必须能被原生工具链安全忽略。原生工具链无法解析的规则只放在 Web 入口单独加载的样式表中。Web 构建不负责改写原生构建流程。

## 6. 平台代码和插件

按以下顺序处理平台差异：

1. **平台文件**：应用内导入优先解析同路径、同名的 Web 变体，再回退到通用文件。例如 `./camera` 优先加载 `camera.web.ts`，`./home.vue` 优先加载 `home.web.vue`，`./homepage.tsx` 优先加载 `homepage.web.tsx`。原生 SDK 的导入应留在通用或原生文件中。
2. **平台常量**：Web 构建中 `__WEB__ = true`，`__ANDROID__`、`__IOS__`、`__APPLE__` 均为 `false`。Core 的平台判断与这些常量保持一致。可安全消除的分支交给编译器处理。
3. **Web 实现**：优先采用插件自己提供的 Web 入口，否则使用已注册的适配器。比如 `ApplicationSettings` 可用浏览器存储实现，网络请求可用 `fetch`，定位可用 Geolocation API。须处理权限、安全上下文、跨域和能力差异。
4. **明确失败**：无实现的必要依赖在生产构建时尽早报错。无法静态判断的动态访问在实际调用时给出清楚的运行时错误。开发模拟必须显式启用，并标注与真实功能的区别。

平台判断不会自动阻止顶层静态导入被解析或执行。若插件在模块加载时就访问原生全局变量，应把导入隔离到平台文件中，或提供 Web 入口，不能只在使用处包一层 `if`。

诊断示例：

```text
NSWEB_UNSUPPORTED_PLUGIN  @example/nativescript-bluetooth
  Imported by src/services/device.ts:3
  No Web implementation was found.
  Add src/services/device.web.ts or register a Web adapter.
```

### 6.1 Core 能力与替代实现

兼容目标覆盖 NativeScript Core 的公开 API。按实际行为区分直接复用、浏览器实现、降级和应用适配。不能把空实现、同名导出或者构建成功当作行为等价。[导出清单](core-api.md) 用于核对入口名称，行为由集成测试验证。HTTP 受同源和 CORS 约束；文件系统提供源隔离的虚拟目录，不访问任意设备路径；玻璃容器保留布局和内容，仅支持相应能力的原生平台提供系统材质。

如依赖直接导入某个 Core 导出，`ns-web.config.ts` 的 `core` 可将该名称映射到应用提供的同名导出，例如 `core: { NativeWindow: './src/window.web.ts' }`。替换整个依赖模块使用 `aliases`。适配器不得通过同一个名称循环调用自身。原生构建不加载这些配置。

### 6.2 相册、麦克风与本地存储

聊天页通过统一接口访问平台能力。适配器封装平台 API，向页面提供一致的返回值、取消和错误语义。兼容范围以插件版本和适配的方法为准，示例专用的 `.web.ts` 实现不代表整个插件都可用。

| 能力 | Web 实现 | 平台行为与限制 |
| --- | --- | --- |
| 相册 | 用户点击后打开 `input[type=file]` 的图片选择器 | 浏览器由系统决定弹出相册或文件选择器。仅读取已选文件，取消不清空草稿，不假设能枚举整个相册。 |
| 麦克风 | `getUserMedia({audio:true})` + `MediaRecorder`，按浏览器检测录音格式 | 在 HTTPS 或 localhost 上由用户主动触发。拒绝、取消、不支持、页面退出都要处理；结束后关闭媒体轨道。局域网 HTTP 不保证可录音。 |
| SQLite | 按需加载 SQLite WASM，在 Worker 内优先使用 OPFS 持久化 | SQLite 负责建表、参数绑定、写入和查询。所选虚拟文件系统（VFS）决定安全上下文、跨源隔离和 HTTP 响应头要求。 |

SQLite WASM 是可选的数据库依赖，不参与 UI 渲染。OPFS 不可用时，适配器可选用其他持久化 VFS，但不以普通 IndexedDB 增删改查替代 SQLite 的 SQL 语义。只能在内存中运行时，界面明确提示“本次会话有效”。附件使用可跨会话读取的数据或稳定文件标识，数据库不保存临时 `blob:` URL。

## 7. TypeScript 运行时与性能

**自研代码统一使用 TypeScript，不自建 Rust 或 WASM 引擎。** TypeScript 直接表达 NativeScript 的类继承、属性绑定和事件回调。构建插件负责静态样式与选择器转换；运行时只处理动态更新和浏览器无法直接表达的布局约束。

浏览器负责文本排版、表单、滚动、常规布局、绘制与合成。一次属性变化只更新对应的宿主节点；涉及尺寸的更新分批测量和提交，不让 TypeScript 与浏览器重复计算同一棵布局树。

第三方依赖的内部实现不受自研语言限制。构建工具可以调用已有的原生解析器，聊天示例可以通过 TypeScript 适配器调用现成的 SQLite WASM。两者都不要求用户安装 Rust 工具链，Web UI 也不依赖 WASM 启动。

优先减少多余组件、DOM 节点和布局次数。长列表使用虚拟化；动画优先更新 `transform` 和 `opacity`；复杂控件和插件尽可能按需加载。元素注册与资源初始化分离，未使用的控件不应在启动时创建宿主节点或加载大型依赖。例如，只有使用 SQLite 的应用才需要加载数据库 WASM。

## 8. 示例应用

[`example/`](../example/README.md) 中的应用各自拥有入口、配置和依赖，均通过公开 API 运行。开发者进入任一项目目录即可使用 `ns run ios`、`ns run android`、`npx ns-web dev` 或 `npx ns-web build`。TypeScript、Angular、React、Svelte、Solid 示例共享样式和原生资源，分别实现输入、开关、滑块与进度条联动、计数和重置。所有示例的界面、数据、内置语音、辅助功能标签、权限说明和使用文档统一使用英语。系统键盘、系统弹窗和日期格式遵循设备语言设置。

### 8.1 [单页私聊](../example/chat/README.md)

打开应用直接进入一段预置对话，无需登录或连接聊天服务。用户可以回复文字、选择照片、录制和回放语音。消息和附件只保存在本机，重置对话可恢复初始画面。

页面由顶部栏、可滚动的消息流和底部输入栏组成。三端共享页面结构和消息状态。顶部栏与输入控件采用平台默认交互，桌面浏览器通过 `.ns-web` 限制阅读宽度。软键盘弹出时输入栏保持可见；用户向上翻阅历史时，新消息不会强制把视口拉回底部。

移除应用外观样式后，用户仍能区分发言者、阅读、输入和发送。MoxChat 风格的头像、气泡、图片裁切和语音波形由示例自身提供，不属于 Web Core 的默认外观。

### 8.2 [三端原生组件展厅](../example/vue/README.md)

展厅按类别展示 NativeScript Core 的全部公开 UI 组件，包括布局容器、独立控件和依赖父组件的子项。三端使用同一份示例模板、数据和初始属性，在各自平台运行。Web 使用浏览器真实控件或 Web Core 的对应实现，不能用切换主题冒充 iOS 或 Android 原生运行。

用户可以按名称搜索组件，打开详情直接操作，观察属性值、事件和三端差异。默认示例不向被展示的控件注入应用外观样式；切换到局部覆盖示例时，仅修改指明的属性。对某个平台没有等价实现的能力，保留目录入口并说明限制或替代行为，不用静态图片冒充可交互控件。

## 9. 参考资料

- [NativeScript Vue 3.1.3 发布包](https://www.npmjs.com/package/nativescript-vue/v/3.1.3) 与 [上游仓库](https://github.com/nativescript-vue/nativescript-vue)
- [Vue 自定义渲染器 API](https://vuejs.org/api/custom-renderer.html)
- [NativeScript 布局文档](https://docs.nativescript.org/ui/layouts/)
- [Vite 插件 API 与虚拟模块](https://vite.dev/guide/api-plugin.html)
- [Vite HMR API](https://vite.dev/guide/api-hmr.html)
- [SQLite WASM 持久化选项](https://sqlite.org/wasm/doc/trunk/persistence.md)
- [浏览器麦克风访问](https://developer.mozilla.org/docs/Web/API/MediaDevices/getUserMedia) 与 [MediaRecorder](https://developer.mozilla.org/docs/Web/API/MediaRecorder)
