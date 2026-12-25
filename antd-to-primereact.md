# DOUC 前端组件库迁移指南（方法论版）

> 适用对象：aops_aopc_* / dosm 系列前端（React 18 + @chaoswise/ui）。
> 本文不列"逐文件 diff"，而是给另一台机器上的 AI/人一份可执行的迁移方法：判断现状 → 换库 → 按模式改造代码 → 补回全局行为 → 按口径验证。
> 权威参考（若机器上有该仓库）：`ITSM/dosm-desk-web/docs/antd-to-primereact/`（README、STATUS、manual/04 类名规范、manual/99 偏差记录）。

---

## 0. 背景：两条线的区别

`@chaoswise/ui` 有两条互不兼容的线：

| | 旧线（如 chaoswise-ui-3.1.4.tgz） | 新线（chaoswise-ui-2.7.x，dbs 分支） |
|---|---|---|
| 内核 | antd 整体 vendored 进包内（Antd5/ 目录） | PrimeReact 10.9.7 + 自研外壳，零 antd 运行时 |
| 类名前缀 | `douc-*`（prefixCls='douc'），antd3 风格 DOM | `cw-*`，antd5 风格 DOM |
| 全局副作用 | antd 组件 less 会**顺带注入 antd3 全局 reboot**（html/body 100%、box-sizing、body margin 0 等） | **没有任何全局 reset** |
| 打包方式 | npm 包 | 本地 tarball（`file:xxx.tgz`），由 `chaoswise/aops_web_commons/packages/ui`（dbs 分支）构建 |

迁移的本质是两个动作，缺一不可：

1. **代码对 antd 内部实现/类名/副作用的依赖**，改写成对库公开 API 与 `cw-*` 命名空间的依赖；
2. **库不再提供的全局行为（reboot）**，在业务侧显式补回。

只换包不改代码 → 样式选择器全失效；只改代码不补 reboot → 应用外壳高度链断裂（见 §5.1）。

---

## 1. 先判断目标仓库在哪条线

- `package.json` 里 `@chaoswise/ui` 指向哪个 tgz / 版本；`node_modules/@chaoswise/ui/lib` 下有没有 `Antd5/` 目录。
- `grep -rn "@ant-design/icons" src` 有命中 → 还在旧生态。
- 页面 DOM 里类名是 `douc-*` 还是 `cw-*`。
- `grep -c "boxHeight" node_modules/@chaoswise/ui/lib/CWTable/CWTable.js` → 判断是否已含 2.7.69 的 CWTable 修复（见 §5.2）。

---

## 2. 依赖层：换库

1. 拿到新 tarball（如 `chaoswise-ui-2.7.69.tgz`），放到目标仓库根目录；`package.json` 改为 `"@chaoswise/ui": "file:chaoswise-ui-2.7.69.tgz"`。
2. **安装陷阱（必读）**：npm 对 `file:` 依赖按 spec 路径缓存，**tarball 内容变了但路径没变时，npm 直接复用 lock 里的旧条目，不会重装**。正确处理：
   ```bash
   # 1) 删 lock 里 @chaoswise/ui 条目（lockfileVersion 2 还要删 dependencies 段）
   node -e "const fs=require('fs');const p='package-lock.json';const j=JSON.parse(fs.readFileSync(p,'utf8'));if(j.packages)delete j.packages['node_modules/@chaoswise/ui'];if(j.dependencies)delete j.dependencies['@chaoswise/ui'];fs.writeFileSync(p,JSON.stringify(j,null,2)+'\n')"
   # 2) 删已装目录
   rm -rf node_modules/@chaoswise/ui
   # 3) 重装
   npm install
   # 4) 校验
   node -p "require('./node_modules/@chaoswise/ui/package.json').version"
   ```
   若报 ERESOLVE：一般是仓库历史 peer 冲突（antd3/4 并存、react18 vs react-sortable-hoc、nanoid 等），与换库无关，用 `--legacy-peer-deps`。
3. **每次改库源码都要升版本号再打包**：webpack 的 managedPaths 按包版本缓存模块，不升版本可能继续用旧模块。不要清 webpack 缓存（Node 24 下会崩）。
4. 换库后**必须重启 dev server**；杀进程前先核实 PID 的 cwd 是目标仓库。
5. 打包（在库源码 `chaoswise/aops_web_commons/packages/ui` 中）：
   ```bash
   npm run build                        # gulp es，产物在 lib/
   tar -zcf dbs.tar.gz ./config ./lib ./package.json
   ```
   不要用 `npm run build-tar`（会顺带 scp 上传到服务器）。
6. 排查漂移：tarball 版本、lock 版本、node_modules 实装版本三者必须一致（现实中见过 tarball 2.7.68 / 实装 2.7.63 的漂移）。

---

## 3. 入口与全局装配（app.js / Root.js 层面）

按模式改，不按文件改：

1. **AppHolder 收编**：旧代码
   ```js
   import { message } from '@chaoswise/ui/lib/AppHolder';
   import { modal as Modal } from '@chaoswise/ui/lib/AppHolder';
   ```
   全部改为从主入口导入：`import { message, modal as Modal } from '@chaoswise/ui'`。
   codemod 思路：扫全仓，收集每个文件里来自 AppHolder 的导入名，并入该文件已有的 `'@chaoswise/ui'` import。
   **坑**：文件里已有同名本地别名（`message as AntdMessage`）或同时从主入口导入了别的东西时，合并要按"本地绑定名"去重，而不是按导出名——否则会丢裸 `message` 导入。
2. **Antd5 直通清理**：`@chaoswise/ui/lib/Antd5/locale/*` 等深路径导入全部删除（语言包体系整体不再需要）。
   `ConfigProvider` 只保留新库支持的 props（如 `defaultLocale`、`renderEmpty`）；旧线上的 `hasAppHolder`、`locale`、`theme`、`prefixCls='douc'` 一律删掉，不要留着"以防万一"——新库对不支持的 props 会显式报错。
3. **全局样式入口**：确认应用里"必然挂载"的全局样式注入点（例如 `src/globalStyles/` 里的 `createGlobalStyle`，在 app.js 中渲染）。后续 §5.1 的 reboot 就补在这里。注意 `src/styles/common.less` 这类文件可能早已**没有任何 import**（只有注释引用），不要往死文件里放修复。
4. **cw-style API**：库的 `lib/antd-style` 只是 `lib/cw-style` 的别名，`createStyles/createGlobalStyle` 用法相同（camelCase 样式对象、嵌套选择器、`@` 规则、数字自动 px）。但 **TOKEN 表很小**：只有 `colorPrimary / colorPrimaryBg / colorPrimaryHover / colorPrimaryBorder / colorBorder / colorTextDisabled / colorBgContainer / colorText / boxShadow / borderRadius / prefixCls` 等。引用不存在的 key（如 `colorTextSecondary`、`colorPrimaryActive`）会拿到 `undefined`，改为 CSS 变量兜底（如 `var(--text-color-secondary, rgba(0,0,0,.45))`）或最近的语义 key。

---

## 4. 代码层：按模式迁移（用 codemod，不要手工逐文件）

一次性 Node 脚本对 `src/**` 做正则替换，然后 grep 清残留，是这条迁移的标准打法。

### 4.1 类名与选择器

- 业务里所有 `douc-*` 类名选择器 → `cw-*`；**DOM id 不要动**（如 `douc-root`、`douc-favicon-link`）。codemod 要能区分 `.douc-x` / `"douc-x"`（类名）与 `id="douc-root"`。
- 残留的裸 ant 选择器要逐一映射，包括 **JS 里以字符串形式出现的类名**（`classNames(...)`、`querySelector`、`includes('ant-')` 判断）：
  - `.anticon` → `.cw-icon`
  - `ant-form-*` → `cw-form-*`（如 `cw-form-item-required`、`cw-form-item-control-wrapper`、`cw-form-explain`）
  - `ant-tree-*` → `cw-tree-*`，含 `cw-tree-iconEle`
  - `ant-dropdown-link` 这类纯样式工具类：改为等价 inline style（如 `cursor: 'pointer'`），不存在直接对应
- 结构性差异（新库是 antd5 风格 DOM，与 antd3 不同，**不能只替换前缀**）：
  - Select：`cw-select` / `-selector` / `-selection-item` / `-selection-placeholder` / `-selection-overflow-item` / `-item-option(-selected/-active)` / `-dropdown`
  - TreeSelect：`cw-tree-select-*`
  - Tabs：`cw-tabs-nav` / `-tabpane` / `-tab` / `-ink-bar` / `-extra-content`。**没有** `-bar`、`-top-bar`、`-card-bar`、`-top-content`、`-content-animated`、`-tab-prev-icon-target`；翻页图标是 `cw-tabs-tab-prev-icon` / `-next-icon`
  - Table：`cw-table-thead` / `-tbody` / `-expanded-row` / `-row-expand-icon-cell`
- 清残留：`grep -rnE "ant-|anticon|douc-" src` 应收敛到注释/无关字符串；页面 DOM 审计见 §6。

### 4.2 图标

- 删除 `@ant-design/icons` 的全部使用，改库内 `Icon`：
  ```jsx
  <Icon type="close-circle" theme="filled" />   // 对应 CloseCircleFilled
  <Icon type="plus-circle" />                    // 对应 PlusCircleOutlined 等
  <Icon component={CustomSvg} />                 // 传自定义组件
  ```
- 图标库 map 里没有的（如 pause）→ 写内联 SVG 组件，不要为单个图标保留 `@ant-design/icons` 依赖。
- codemod 思路：先 grep 出全部导入名 → 建立 `名字 → (type, theme)` 映射表（Outlined→无 theme；Filled→theme="filled"；TwoTone 按需）→ 替换 JSX → 每文件保留一个 `Icon` 导入。

### 4.3 对 antd 内部约定的依赖

- antd3 表单会向子节点注入 `data-__meta.originalProps`；新库不注入。若包装组件从这个对象读 `type / placeholder / accountScope` 等，会直接 `Cannot read properties of undefined` 崩掉。改为直接读组件自身 props（`resProps.type || props.type`…）。`grep -rn "data-__meta" src` 找全部命中点。

### 4.4 包装组件的 rest props

- 新库有手写渲染节点吞 props 的前科（如 Collapse.Panel 吞 `id` 导致目录锚点失效）。业务侧凡是自绘 DOM 的包装组件，必须 `{...rest}` 透传；验收时抽查 `id`、`data-*` 是否落到 DOM。
- 行为以"业务实际用法"验收：新库对 props 类型更严格（如 `expandedRowKeys` 期望数组、`components` 期望单个元素），控制台 propTypes 警告是线索，按业务用法判断是否阻塞。

---

## 5. 库不再提供、必须显式补回的全局行为

### 5.1 antd3 全局 reboot（html/body 100% 高度链）【必做】

- **症状**：应用外壳填不满视口（下方露出大片空白）；或外壳高度爆炸、内容容器不可滚动；`body` 出现浏览器默认 8px margin。
- **原因**：旧线的 antd 组件 less 副作用会把 reboot 注入全局：
  ```css
  html, body { width: 100%; height: 100%; }
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; color: rgba(0,0,0,.85); font-size: 14px; font-family: ...; line-height: 1.5715; background: #fff; ... }
  ```
  新线一条都不提供（antd 组件样式不再全局注入）。
- **修法**：在应用必挂载的全局样式入口（aops 是 `src/globalStyles/common.styles.js` 的 `createGlobalStyle`）补回完整 reboot。取值直接对照旧库编译产物 `config/theme/style/index.css`（body 颜色/字号/行高/字体、h1-h6、p、ol/ul/dl、a（含 hover/active/disabled）、img、table、input/button/select/textarea 归一化、`[hidden]`、`[tabindex='-1']:focus`）。
  参考实现：dosm `src/assets/style/index.less` 的 `:global { ... }` 块；aops `src/globalStyles/common.styles.js` 的 createGlobalStyle 版本。
- **验证**：`html / body / #root / .cw-layout-wrapper` 的 rect 高度全部等于 `innerHeight`，应用底边与视口底边差 0，`body` margin 0。

### 5.2 CWTable autoHeight 亚像素反馈环【库 2.7.69 已修，先确认版本】

- **症状**：autoHeight 表格高度每秒稳定增长一个小数（实测 +0.3125px/s），表格越来越长；控制台刷屏 `ResizeObserver loop completed with undelivered notifications`。
- **根因**：库内 RO 回调中外层容器用 `contentRect.height`（小数 content-box），搜索栏/分页等用 `offsetHeight`（取整整数）。迁移后的输入框/搜索栏实际渲染 49.3125px，取整残差每次回写容器高度，形成反馈环。旧库组件恰好都是整数高度所以不发作。
- **确认是否已修**：`grep -c boxHeight node_modules/@chaoswise/ui/lib/CWTable/CWTable.js`（应命中；或版本 ≥ 2.7.69）。修复做法：四个被观察元素统一用 `entry.target.getBoundingClientRect().height`。
- **不改库时的诊断法**：对 `.cw-common-table` / `-table-wrapper-main` / `-table-body` 连续采样 rect 高度 N 秒，看是否线性增长；再把疑似分数高度元素临时取整（如 `.cw-searchbar-form { height: 49px }`），增长停止即可锁定参与反馈环的元素。

---

## 6. 验证口径（每步可观测）

1. **构建**：`npm run build` 绿。
2. **bundle 审计**：入口/懒加载 chunk 中不应再有 antd 模块；`grep -c "anticon" dist/**` 为 0。
3. **DOM 审计**（浏览器 console）：
   ```js
   document.querySelectorAll('[class*="ant-"], .anticon, [class*="douc-"]').length  // 应为 0
   ```
4. **页面走查清单**（至少）：登录 → 列表页（表格/搜索栏/分页/批量操作）→ 新建/编辑弹窗（表单校验、开关、选择）→ 下拉/树选择/日期范围 → Tabs/折叠面板 → 上传 → message / Modal.confirm。每类交互过一遍。
5. **高度稳定采样**：含 autoHeight 的表格页，采样 outer/wrapper/body 高度 ≥10s 必须恒定；再用 MutationObserver 数 `style` 变更（修复后 3s 内应为 0，证明反馈环停止而不只是收敛）。
6. **控制台口径**：
   - `ResizeObserver loop ...` 刷屏 = §5.2 反馈环，修复后应完全消失；
   - React 18 的 `ReactDOM.render`、`defaultProps`、`findDOMNode` 警告是既有噪声，不算回归；
   - 只把 `Uncaught / TypeError / ReferenceError` 和新增 propTypes 错误当阻塞项。
7. **视口**：用 1440×900 验收；预览窗口过窄会造成"布局崩"假象。

---

## 7. 症状 → 根因 → 修法 速查

| 症状 | 根因 | 修法 |
|---|---|---|
| 换包后大量样式失效 | 业务选择器还是 douc-/ant- 前缀 | §4.1 全量映射 + grep 清残留 |
| 图标全空 / JSX 报错 | @ant-design/icons 已不在依赖里 | §4.2 换库内 Icon |
| 页面白屏，报 `originalProps of undefined` | 依赖 antd3 `data-__meta` 注入 | §4.3 直接读组件 props |
| 应用填不满视口 / 外壳高度异常 / body 有 8px 边 | 新库无全局 reboot | §5.1 补回 reboot |
| 表格高度每秒慢慢变高 | CWTable 亚像素反馈环 | §5.2 升级 ≥2.7.69 |
| 装完版本没变 | npm 对 file: 依赖按路径缓存 | §2.2 删 lock 条目 + 删 node_modules 再装 |
| 换库后模块还是旧的 | webpack managedPaths 按版本缓存 | §2.3 升版本号，勿清缓存；重启 dev |
| config 组件上某些深色主题色没生效 | token 表缺 key | §3.4 换 key 或 CSS 变量兜底 |
