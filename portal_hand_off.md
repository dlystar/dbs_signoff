# portalWeb 迁移改造任务（给 AI 执行）

你正在处理一个 portalWeb 项目。它和参考项目基于同一份代码，但**已经完成了一部分替换，还有一部分没有完成**。

目标：按本文档补齐剩余改动

1. 所有 `antd` / `@ant-design/icons` 引用迁移到 `@chaoswise/ui` 与 `@/components/cwIcons`；
2. 使用迁移后的 `@chaoswise/ui`（`dbs.tar.gz`），主题前缀统一为 `cw`；
3. portalWeb 的专属视觉样式全部放在 portal 自己仓库内，不回写公共组件库；
4. portalWeb 的样式与同平台 dosmWeb 严格隔离（`#singlespa-container` 不在任何 `.portal-scope` 子树内）。

**重要：不要执行浏览器交互/视觉回归验证，不需要写验证脚本。只完成代码改动即可，验证由用户自己进行。**

---

## 硬性约束

- 先扫描当前仓库状态，**已经正确迁移的部分跳过，不要整文件覆盖目标仓库已有业务逻辑**。
- React 版本保持 18，不要升级或降级。
- 不要把 portalWeb 专属视觉样式写进 `@chaoswise/ui`；组件库只保留通用修复。
- `@chaoswise/ui` 必须是迁移后的同一份构建（当前参考版本 `2.7.64`，`dbs.tar.gz`）。如果当前项目依赖的还不是这一版，先向用户确认/获取同一份 `dbs.tar.gz`，不要自行用旧版 antd 版组件库。
- 不要修改 `config/webpack.config.js` 里的 proxy 地址等属于本机环境的配置（除非目标环境确实需要）。
- `#singlespa-container` 在 `#portal-container` 内部，**禁止** 使用 `#portal-container .cw-*` 这类后代选择器写 portal 专属样式；必须使用显式 `.portal-scope` 作用域。
- 保留目标仓库中与本任务无关的页面、组件和业务代码。

---

## 第一步：先审计当前仓库

执行以下检查，确认哪些已经完成、哪些还缺失：

```bash
# 是否还有 antd / @ant-design/icons 直接引用
rg -n "from ['\"]antd|from ['\"]@ant-design|require\(['\"]antd" src config

# 是否还有旧版 @chaoswise/ui 子路径
rg -n "@chaoswise/ui/lib/(Antd5|Antd/|antd-style|AppHolder)" src config

# 依赖与主题前缀
grep -n "@chaoswise/ui\|antd-colorpicker\|babel-plugin-antd-style" package.json
cat .less2cssinjsConfig.js
head -20 config/themes/light.js config/themes/dark.js
rg -n "ant-prefix" src/theme config/themes

# 新增文件是否齐全
ls src/components/cwIcons.js src/utils/portalScope.js src/assets/style/reset.less src/assets/style/portal-parity.less

# 本地旧副本是否已删除/替换
rg -n "components/BasicLayout|MenuEditForm/CWCascader" src

# 隔离标记是否已存在
rg -n "portal-scope|portal-overlay-root|scopeClassName|getPortalOverlayRoot" src
```

---

## 第二步：依赖、构建与主题前缀

### 1. `package.json`

- `"@chaoswise/ui": "file:dbs.tar.gz"`
- 移除依赖 `antd-colorpicker`
- 移除 devDependencies 中的 `babel-plugin-antd-style`
- 保留 React 18

### 2. `.less2cssinjsConfig.js`

- `styleAlias` 改为 `"@chaoswise/ui/lib/cw-style"`
- 删除旧的 `MenuSetting/MenuEditForm/CWCascader` exclude 配置

### 3. 主题前缀

`config/themes/light.js`、`config/themes/dark.js`：

```js
'ant-prefix': 'cw',
'menu-prefix-cls': 'cw-menu',
'table-prefix-cls': 'cw-table',
'layout-prefix-cls': 'cw-layout',
'steps-prefix-cls': 'cw-steps',
```

保留 portal 原有的其他 Less 变量。

`src/theme/light.js`、`src/theme/dark.js`：

```js
"ant-prefix": "cw",
```

---

## 第三步：组件、图标、样式 API 迁移

### 1. antd / @ant-design/icons 统一替换

- `import ... from 'antd'` → `import ... from '@chaoswise/ui'`
- `import ... from '@ant-design/icons'` → `import ... from '@/components/cwIcons'`
- 当前参考项目有 42 个文件通过 `@/components/cwIcons` 引入图标，源码中不再有 `antd` / `@ant-design/icons` 直接引用。
- `src/components/cwIcons.js` 的完整内容见文末「新增文件全文」，请直接创建。

### 2. 旧组件库子路径替换

| 原写法 | 现在写法 |
|---|---|
| `@chaoswise/ui/lib/Antd5/locale/zh_CN` / `zh_TW` / `en_US` | 删除；使用 `ConfigProvider` 的 `defaultLocale={currentLocale}`（`zh_CN` / `zh_TW` / `en_US`） |
| `@chaoswise/ui/lib/Antd5/theme/internal` 的 `genStyleHooks` | 删除；直接用 `@chaoswise/ui` 的 `BasicLayout`；自定义 CSS-in-JS 改用 `createStyles` / `createGlobalStyle`（来自 `@chaoswise/ui/lib/cw-style`） |
| `@chaoswise/ui/lib/antd-style` | `@chaoswise/ui/lib/cw-style` |
| `@chaoswise/ui/lib/AppHolder` 的 `message` / `modal` | 直接从 `@chaoswise/ui` 引入 `message` / `Modal` |

对应修改点：

- `src/components/basic/Language.js`：删除 antd locale import 和旧的 `locale` / `theme` / `customToken` 传参，使用：
  ```jsx
  <CWConfigProvider
    defaultLocale={currentLocale}
    getPopupContainer={() => getPortalOverlayRoot() || document.body}
  >
    {children}
  </CWConfigProvider>
  ```
- `src/components/Loading/index.js`：根 Loading（`isRoot`）外层包：
  ```jsx
  <ConfigProvider defaultLocale={currentLocale}>
    <Skeleton active />
    <Skeleton active />
    <Skeleton active />
  </ConfigProvider>
  ```
- 删除本地 `src/components/BasicLayout/**`（Breadcrumb/Footer/Nav/Sider/index/style/utils 共 9 个文件）。
- `src/layouts/BasicLayout/index.js` 使用组件库布局：
  ```js
  import { BasicLayout as CWLayout } from '@chaoswise/ui';
  ```
- 删除本地 `src/pages/AppManage/MenuSetting/MenuEditForm/CWCascader/**`，菜单表单改用 `@chaoswise/ui` 的 `Cascader`（参考项目中 `import { Cascader as Cascaders } from '@chaoswise/ui'`）。
- `src/components/antd/message.js` 改为从 `@chaoswise/ui` 引入 `message`。
- `src/components/antd/confirm.js` 改为从 `@chaoswise/ui` 引入 `Modal`，并包装默认 `getContainer`（见下方「浮层挂载」）。
- 所有 `from '@chaoswise/ui/lib/cw-style'` 的 `createStyles` / `createGlobalStyle` 替换原 antd-style 的用法。

---

## 第四步：portalWeb 样式隔离与视觉对齐

### 1. 创建 4 个新增文件

直接使用文末给出的完整内容创建：

- `src/components/cwIcons.js`
- `src/utils/portalScope.js`
- `src/assets/style/reset.less`
- `src/assets/style/portal-parity.less`

`src/index.less` 顶部引入：

```less
@import './assets/style/reset.less';
@import './assets/style/portal-parity.less';
```

### 2. 给 portal 自有 DOM 标记 `.portal-scope`

`src/layouts/BasicLayout/index.js`：

- `<CWLayout>` 增加 `scopeClassName="portal-scope"`（如果目标组件库的 `BasicLayout` 还没有 `scopeClassName`，先确认 `@chaoswise/ui` 是否为迁移版；需要同步组件库通用改动见下方「公共库通用改动」）。
- `<DndHoc>` 内只包裹路由 `{children}`：
  ```jsx
  <DndHoc isUse={!rootStore.showMicro}>
    <div
      className="portal-scope portal-page-scope"
      style={{ display: "contents" }}
    >
      {children}
    </div>
  </DndHoc>
  <SingleSpaContainer />
  ```
  关键：`SingleSpaContainer` 必须保持在 wrapper 外，是兄弟节点；`#singlespa-container` 永远不能位于任何 `.portal-scope` 子树中。

其他需要加 `portal-scope` 的位置：

- `src/layouts/BasicLayout/components/CustomTabs/index.js`：`Tabs` 的 `className` 追加 `portal-scope`。
- `src/layouts/BasicLayout/components/LockModal/index.js`：根节点 `div` 的 className 追加 `portal-scope`。
- `src/components/antd/Tooltip.js`：`overlayClassName` 追加 `portal-scope`，保留 `portal-portal-tooltip`。

### 3. 统一浮层挂载到 portal 专属根节点

`src/utils/portalScope.js` 创建 `#portal-overlay-root.portal-scope.portal-overlay-root`（见文末全文）。

修改以下位置：

1. `src/components/ThemeWrapper/index.js`：
   ```jsx
   import React, { useMemo } from "react";
   import { ThemeProvider } from "@chaoswise/ui";
   import themeVars from "@root/config/themes/light";
   import { getPortalOverlayRoot } from "@/utils/portalScope";

   const ThemeWrapper = ({ children }) => {
     const overlayRoot = useMemo(() => getPortalOverlayRoot(), []);
     return (
       <ThemeProvider
         useMultipleTheme={false}
         themeVars={themeVars}
         overlayRoot={overlayRoot}
       >
         {children}
       </ThemeProvider>
     );
   };
   export default ThemeWrapper;
   ```
2. `src/components/basic/Language.js`：`ConfigProvider` 加
   `getPopupContainer={() => getPortalOverlayRoot() || document.body}`。
3. `src/index.js` 的 `message.config` 加：
   ```js
   getContainer: () => getPortalOverlayRoot() || document.body,
   ```
4. `src/components/antd/Modal.js`：原先未传 `getContainer` 时默认用 `document.getElementById('portal-container')`，改成默认：
   ```js
   _container = () => getPortalOverlayRoot() || document.body;
   ```
5. `src/components/antd/confirm.js`：完整改写为：
   ```js
   import { Modal } from "@chaoswise/ui";
   import { getPortalOverlayRoot } from "@/utils/portalScope";

   const withPortalContainer = (params = {}) => ({
     getContainer: () => getPortalOverlayRoot() || document.body,
     ...params,
   });

   const confirm = (params) => Modal.confirm(withPortalContainer(params));
   confirm.confirm = confirm;
   confirm.info = (params) => Modal.info(withPortalContainer(params));
   confirm.success = (params) => Modal.success(withPortalContainer(params));
   confirm.error = (params) => Modal.error(withPortalContainer(params));
   confirm.warning = (params) => Modal.warning(withPortalContainer(params));

   export default confirm;
   ```
6. `src/pages/WorkbenchManage/WorkbenchCreate/index.js`：直接调用的 `Modal.error({...})` 增加：
   ```js
   getContainer: () => getPortalOverlayRoot() || document.body,
   ```
7. `src/components/antd/Select.js` 的 `getPopupContainer={triggerNode => triggerNode.parentNode}` 可保留（触发器在 portal 页面作用域内）。

### 4. 收窄 portal 全局样式，避免泄漏到 dosmWeb

1. `src/layouts/BasicLayout/index.less`：
   - 原 `* { font-family: Public sans !important; }` 改为：
     ```less
     .portal-scope,
     .portal-scope * {
       font-family: "Public Sans", "Public sans", sans-serif !important;
     }
     ```
   - header 字号规则限定到 `.portal-scope .cw-basic-header-cw-header-out-wrapper ...` 下。
2. `src/globalStyles/assets_style_index.style.js`：
   - `#portal-container` 只保留 `width/height/position`；把字体、`.portal-form-*`、`.cw-input-circle`、`.cw-select-dropdown.dark`、`.cw-icon:before`、header-dropdown、`color-picker-dropdown`、wangeditor 等规则都放进 `.portal-scope { ... }` 下。
   - notification、tabs-tab-btn 选择器加 `.portal-scope` 前缀。
3. `src/assets/style/common.less`、`src/assets/style/index.less`：
   - `#portal-container` 只保留宽高/定位，内部 `.portal-form*`、`.portal-portal-modal`、`.portal-portal-tooltip`、`.cw-input-circle`、`.cw-select-dropdown` 等规则放进 `.portal-scope { ... }`。
   - 移除全局 `.cw-icon:before { display: block }` 与 `body .cw-header-dropdown...` 这类无作用域规则。

### 5. 公共库通用改动（如果目标 `dbs.tar.gz` 已包含可跳过）

公共组件库只保留以下通用能力（不带 portal 专属样式）：

- `components/_prime/overlay/index.js`：新增 `setOverlayRoot`；`getOverlayRoot` 检查 `isConnected`；`initOverlay(doc, rootOverride)` 支持传入根节点。
- `components/_prime/provider/index.js`：`PrimeProvider` 支持 `overlayRoot` prop；`createPrimeConfig(overlayRoot)`。
- `components/ThemeProvider/index.js`：透传 `overlayRoot`。
- `components/BasicLayout/index.js` + `Sider.js`：支持 `scopeClassName`，应用在 Header 容器和 `Layout.Sider` 根节点。
- `components/Modal/Modal.js`：默认容器 `getOverlayRoot() || document.body`。
- `components/_prime/table/index.js`：表格筛选浮层挂 `getOverlayRoot() || document.body`。
- `components/message/index.js`：自定义 `prefixCls` 时同时附加 `cw-message-*` 通用类。

如果当前项目已有迁移版 `@chaoswise/ui`，不要重新做组件库迁移。

### 6. ESLint（如目标仓库本地启动仍有历史 error）

参考项目已清理历史 error：

- `.eslintignore` 忽略：
  ```text
  src/pages/SingleSpa/singleSpa/single-spa.dev.js
  src/pages/SingleSpa/system/
  src/public/iconfont/
  src/components/CustomIcon/iconfont.js
  src/vendors/styled-jsx/
  ```
- `.eslintrc.js` 为 `src/store/rootStore.js` 增加 `@babel/eslint-parser` override（`@babel/plugin-proposal-decorators` legacy + class-properties）。
- 修复旧代码：`location` → `window.location`、全局 `history` → `useHistory()`、`System.import` → `window.System.import`、`util.js` 补 `import { StroeIdInfoTool } from '../store/utils'`、`componentManageStore.js` 的编辑 effect 用 `addComponentApi`、Module Federation `load-module.js` 加 `/* global __webpack_init_sharing__, __webpack_share_scopes__ */`。

（目标仓库如果没有这些历史问题则跳过；不要全局关闭 lint 规则。）

---

## 完成后

改完代码后直接汇报修改的文件和内容即可；**不需要运行浏览器验证/截图对比/隔离断言**，用户会自行验证。

---

## 新增文件全文

### `src/components/cwIcons.js`

```js
import React from 'react';
import { Icon } from '@chaoswise/ui';

const createNamedIcon = (type, defaultTheme) => {
  const NamedIcon = React.forwardRef(({ theme, ...rest }, ref) => (
    <Icon
      ref={ref}
      type={type}
      theme={theme || defaultTheme}
      {...rest}
    />
  ));
  NamedIcon.displayName = `CwIcon(${type})`;
  return NamedIcon;
};

export const ArrowsAltOutlined = createNamedIcon('arrows-alt');
export const BoldOutlined = createNamedIcon('bold');
export const CaretDownOutlined = createNamedIcon('caret-down');
export const CloseOutlined = createNamedIcon('close');
export const DeleteOutlined = createNamedIcon('delete');
export const DownOutlined = createNamedIcon('down');
export const DragOutlined = createNamedIcon('drag');
export const EditOutlined = createNamedIcon('edit');
export const EllipsisOutlined = createNamedIcon('ellipsis');
export const FontColorsOutlined = createNamedIcon('font-colors');
export const InfoCircleOutlined = createNamedIcon('info-circle');
export const ItalicOutlined = createNamedIcon('italic');
export const LeftOutlined = createNamedIcon('left');
export const LockOutlined = createNamedIcon('lock');
export const MenuFoldOutlined = createNamedIcon('menu-fold');
export const MenuUnfoldOutlined = createNamedIcon('menu-unfold');
export const MinusCircleFilled = createNamedIcon('minus-circle', 'filled');
export const MinusCircleOutlined = createNamedIcon('minus-circle');
export const MoreOutlined = createNamedIcon('more');
export const PlusCircleOutlined = createNamedIcon('plus-circle');
export const PlusOutlined = createNamedIcon('plus');
export const PoweroffOutlined = createNamedIcon('poweroff');
export const RightCircleOutlined = createNamedIcon('right-circle');
export const RightOutlined = createNamedIcon('right');
export const ShrinkOutlined = createNamedIcon('shrink');
export const SoundFilled = createNamedIcon('sound', 'filled');
export const UpOutlined = createNamedIcon('up');
export const UploadOutlined = createNamedIcon('upload');
export const UserOutlined = createNamedIcon('user');

export default Icon;
```

### `src/utils/portalScope.js`

```js
export const PORTAL_OVERLAY_ROOT_ID = "portal-overlay-root";

/**
 * portalWeb 专属浮层挂载节点。
 * 挂到 body 下并带 portal-scope 标识，避免与同页的 dosmWeb（#singlespa-container）互相影响。
 */
export function getPortalOverlayRoot() {
  if (typeof document === "undefined") return null;
  let el = document.getElementById(PORTAL_OVERLAY_ROOT_ID);
  if (!el) {
    el = document.createElement("div");
    el.id = PORTAL_OVERLAY_ROOT_ID;
    el.className = "portal-scope portal-overlay-root";
    document.body.appendChild(el);
  }
  return el;
}
```

### `src/assets/style/reset.less`

```less
/* stylelint-disable */
/* 仅作用于 portalWeb 自身作用域（.portal-scope，不含 #singlespa-container 内的 dosmWeb）。 */
html,
body {
  width: 100%;
  height: 100%;
}
body {
  margin: 0;
}
@-ms-viewport {
  width: device-width;
}

:global {
  .portal-scope {
    box-sizing: border-box;
    font-family: "Public Sans", "Public sans", sans-serif;
    font-size: 14px;
    line-height: 1.5714285714285714;
    color: #172733;
    font-feature-settings: normal;
    -webkit-text-size-adjust: 100%;
    -ms-text-size-adjust: 100%;
    -ms-overflow-style: scrollbar;
    -webkit-tap-highlight-color: rgba(0, 0, 0, 0);

    *,
    *::before,
    *::after {
      box-sizing: border-box;
    }

    input::-ms-clear,
    input::-ms-reveal {
      display: none;
    }

    a {
      color: #1890ff;
      text-decoration: none;
      outline: none;
      cursor: pointer;
      transition: color 0.3s;

      &:hover {
        color: #40a9ff;
      }
      &:active {
        color: #096dd9;
      }
      &:focus {
        text-decoration: underline;
        text-decoration-skip-ink: auto;
      }
    }

    [tabindex='-1']:focus {
      outline: none;
    }
    hr {
      box-sizing: content-box;
      height: 0;
      overflow: visible;
    }
    h1,
    h2,
    h3,
    h4,
    h5,
    h6 {
      margin-top: 0;
      margin-bottom: 0.5em;
      font-weight: 500;
    }
    p {
      margin-top: 0;
      margin-bottom: 1em;
    }
    abbr[title],
    abbr[data-original-title] {
      -webkit-text-decoration: underline dotted;
      text-decoration: underline;
      text-decoration: underline dotted;
      border-bottom: 0;
      cursor: help;
    }
    address {
      margin-bottom: 1em;
      font-style: normal;
      line-height: inherit;
    }
    input[type='text'],
    input[type='password'],
    input[type='number'],
    textarea {
      -webkit-appearance: none;
    }
    ol,
    ul,
    dl {
      margin-top: 0;
      margin-bottom: 1em;
    }
    ol ol,
    ul ul,
    ol ul,
    ul ol {
      margin-bottom: 0;
    }
    dt {
      font-weight: 500;
    }
    dd {
      margin-bottom: 0.5em;
      margin-left: 0;
    }
    blockquote {
      margin: 0 0 1em;
    }
    dfn {
      font-style: italic;
    }
    b,
    strong {
      font-weight: bolder;
    }
    small {
      font-size: 80%;
    }
    sub,
    sup {
      position: relative;
      font-size: 75%;
      line-height: 0;
      vertical-align: baseline;
    }
    sub {
      bottom: -0.25em;
    }
    sup {
      top: -0.5em;
    }
    pre,
    code,
    kbd,
    samp {
      font-size: 1em;
      font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace;
    }
    pre {
      margin-top: 0;
      margin-bottom: 1em;
      overflow: auto;
    }
    figure {
      margin: 0 0 1em;
    }
    img {
      vertical-align: middle;
      border-style: none;
    }
    a,
    area,
    button,
    [role='button'],
    input:not([type='range']),
    label,
    select,
    summary,
    textarea {
      touch-action: manipulation;
    }
    table {
      border-collapse: collapse;
    }
    caption {
      padding-top: 0.75em;
      padding-bottom: 0.3em;
      text-align: left;
      caption-side: bottom;
    }
    input,
    button,
    select,
    optgroup,
    textarea {
      margin: 0;
      color: inherit;
      font-size: inherit;
      font-family: inherit;
      line-height: inherit;
    }
    button,
    input {
      overflow: visible;
    }
    button,
    select {
      text-transform: none;
    }
    button,
    [type='button'],
    [type='reset'],
    [type='submit'] {
      -webkit-appearance: button;
    }
    button::-moz-focus-inner,
    [type='button']::-moz-focus-inner,
    [type='reset']::-moz-focus-inner,
    [type='submit']::-moz-focus-inner {
      padding: 0;
      border-style: none;
    }
    input[type='radio'],
    input[type='checkbox'] {
      box-sizing: border-box;
      padding: 0;
    }
    input[type='date'],
    input[type='time'],
    input[type='datetime-local'],
    input[type='month'] {
      -webkit-appearance: listbox;
    }
    textarea {
      overflow: auto;
      resize: vertical;
    }
    fieldset {
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      display: block;
      width: 100%;
      max-width: 100%;
      margin-bottom: 0.5em;
      padding: 0;
      color: inherit;
      font-size: 1.5em;
      line-height: inherit;
      white-space: normal;
    }
    progress {
      vertical-align: baseline;
    }
    [type='number']::-webkit-inner-spin-button,
    [type='number']::-webkit-outer-spin-button {
      height: auto;
    }
    [type='search'] {
      outline-offset: -2px;
      -webkit-appearance: none;
    }
    [type='search']::-webkit-search-cancel-button,
    [type='search']::-webkit-search-decoration {
      -webkit-appearance: none;
    }
    ::-webkit-file-upload-button {
      font: inherit;
      -webkit-appearance: button;
    }
    output {
      display: inline-block;
    }
    summary {
      display: list-item;
    }
    template {
      display: none;
    }
    [hidden] {
      display: none !important;
    }
    mark {
      padding: 0.2em;
      background-color: #feffe6;
    }
  }
}
```

### `src/assets/style/portal-parity.less`

```less
/* stylelint-disable */
/*
 * portalWeb 专属视觉对齐样式。
 *
 * 背景：portalWeb 迁移到 @chaoswise/ui（dbs）后，需要保持与迁移前 antd 5 形态一致的视觉。
 * 约定：这些样式只属于 portalWeb，不写回公共组件库，避免影响同平台的 dosmWeb。
 * 隔离：所有规则只作用于 .portal-scope（portalWeb 自身的布局/页面/浮层根节点）；
 *       #singlespa-container（dosmWeb 挂载点）不在任何 .portal-scope 子树内。
 */
:global {
  #portal-root .portal-scope,
  #portal-overlay-root {
    /* ============================ Header ============================ */
    .cw-basic-header-cw-header-out-wrapper .cw-header-left .cw-header-home .cw-icon {
      width: 16px;
      min-width: 16px;
      height: 16px;
      font-size: 16px;
    }

    .cw-basic-header-cw-header-out-wrapper .cw-header-left .cw-header-home svg {
      width: 100%;
      height: 100%;
    }

    .cw-basic-header-cw-header-out-wrapper .cw-header-left .cw-header-dropdown-link {
      height: 56px;
      line-height: 56px;
    }

    .cw-basic-header-cw-header-out-wrapper .cw-header-left .cw-header-dropdown-link .cw-icon-caret-down {
      margin-left: 0;
    }

    /* ============================ Button ============================ */
    .cw-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      height: 32px;
      padding: 4px 11px;
      font-size: 14px;
      font-weight: 400;
      line-height: 22px;
      border-radius: 4px;
      border: 1px solid transparent;
      background: #fff;
      color: #172733;
      box-shadow: none;
      text-shadow: none;
    }

    .cw-btn-sm {
      height: 24px;
      padding: 1px 7px;
      font-size: 12px;
      line-height: 20px;
    }

    .cw-btn-lg {
      height: 48px;
      padding: 6px 15px;
      font-size: 16px;
      line-height: 22px;
    }

    .cw-btn-default {
      color: #172733 !important;
      background: #fff !important;
      border-color: rgb(221, 227, 231) !important;
    }

    .cw-btn-default:hover,
    .cw-btn-default:focus {
      color: #172733 !important;
      background: rgb(238, 242, 245) !important;
      border-color: rgb(176, 185, 192) !important;
    }

    .cw-btn-default:active,
    .cw-btn-default.active {
      color: #172733 !important;
      background: rgb(221, 227, 231) !important;
      border-color: rgb(69, 143, 255) !important;
    }

    .cw-btn-default[disabled],
    .cw-btn-default.disabled {
      color: rgba(0, 0, 0, 0.25) !important;
      background: #EEF2F5 !important;
      border-color: #EEF2F5 !important;
    }

    .cw-btn-primary {
      color: #fff !important;
      background-color: #0077CC !important;
      border-color: transparent !important;
    }

    .cw-btn-primary:hover,
    .cw-btn-primary:focus {
      color: #fff !important;
      background-color: #0061A6 !important;
      border-color: transparent !important;
    }

    .cw-btn-primary:active,
    .cw-btn-primary.active {
      color: #fff !important;
      background-color: #004B80 !important;
      border-color: transparent !important;
    }

    .cw-btn-primary.cw-btn-loading {
      opacity: 1;
      color: #fff !important;
      background-color: #004B80 !important;
      border-color: transparent !important;
    }

    .cw-btn-primary[disabled],
    .cw-btn-primary.disabled {
      color: #5C5E6B !important;
      background: rgba(0, 0, 0, 0.04) !important;
      border-color: #EEF2F5 !important;
    }

    .cw-btn-link,
    .cw-btn-text_link {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: max-content;
      height: 20px;
      padding: 0;
      font-size: 14px;
      font-weight: 400;
      line-height: 20px;
      border: 0;
      background: transparent;
    }

    .cw-btn-link {
      color: #1890ff;
    }

    .cw-btn-link:hover,
    .cw-btn-link:focus {
      color: #40a9ff;
      background: transparent;
      border-color: transparent;
    }

    .cw-btn-link:active {
      color: #096dd9;
      background: transparent;
      border-color: transparent;
    }

    .cw-btn-link[disabled],
    .cw-btn-link.disabled {
      color: rgba(0, 0, 0, 0.25);
      background: transparent;
      border-color: transparent;
    }

    .cw-button-main,
    .cw-modal-footer .cw-btn {
      padding: 0 23px !important;
    }

    /* ============================ Table / CWTable ============================ */
    .cw-table {
      line-height: 20px;
      color: #172733;
      background: #fff;
      border-radius: 4px 4px 0 0;
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-table colgroup > col.cw-table-selection-col {
      width: 48px !important;
      min-width: 48px !important;
    }

    .cw-table .cw-checkbox-wrapper {
      display: inline-flex;
      align-items: center;
      height: 22px !important;
      line-height: 22px !important;
    }

    .cw-table .cw-checkbox-wrapper .cw-checkbox {
      display: block;
      top: 0;
      line-height: 18px !important;
    }

    .cw-table .cw-checkbox-wrapper .cw-checkbox .cw-checkbox-inner {
      border-radius: 4px;
      border: 2px solid #69737B;
      width: 18px !important;
      height: 18px !important;
    }

    .cw-table .cw-checkbox-wrapper.cw-checkbox-wrapper-checked .cw-checkbox .cw-checkbox-inner {
      border: 2px solid #00AB61;
    }

    .cw-table .cw-table-thead > tr > th {
      color: #69737B;
      font-weight: 400;
      border-color: #DDE3E7;
      line-height: inherit;
    }

    .cw-table .cw-table-thead > tr > th .cw-table-header-column {
      display: block;
      width: 100%;
    }

    .cw-table .cw-table-thead > tr > th .cw-table-header-column .cw-table-column-sorters {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
    }

    .cw-table .cw-table-thead > tr > th .cw-table-header-column .cw-table-column-sorters > .cw-table-column-title {
      display: inline-block;
    }

    .cw-table .cw-table-header {
      border-top-right-radius: 2px;
      border-top-left-radius: 2px;
      line-height: 18px;
    }

    .cw-table .cw-table-thead > tr > th.cw-table-selection-column,
    .cw-table .cw-table-tbody > tr > td.cw-table-selection-column {
      padding: 16px 8px;
    }

    .cw-table .cw-table-thead > tr > th.cw-table-selection-column .cw-table-header-column,
    .cw-table .cw-table-thead > tr > th.cw-table-selection-column .cw-table-header-column > div,
    .cw-table .cw-table-thead > tr > th.cw-table-selection-column .cw-table-column-title {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 22px;
      vertical-align: top;
    }

    .cw-table .cw-table-thead > tr > th.cw-table-selection-column .cw-table-selection {
      display: inline-flex;
      align-items: center;
      height: 22px;
    }

    .cw-searchbar-form .cw-form-item:not(:has(.cw-form-item-label)) .cw-form-item-control-wrapper,
    .cw-searchbar-form .cw-form-item:not(:has(.cw-form-item-label)) .cw-form-item-control {
      min-height: 32px;
    }

    .cw-pagination {
      margin: 0;
    }

    /* ============================ Menu / SiderMenu ============================ */
    .cw-menu {
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-sider-menu-cw-menu-box {
      background-color: transparent;
      border-right: 0;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) {
      display: block;
      width: 100%;
      padding: 0;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu {
      width: 100%;
      border-right: 0;
      border-radius: 0;
      color: #455057;
      font-size: 16px;
      background: #fff;
      box-shadow: none;
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-item,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu li.cw-menu-submenu > .cw-menu-submenu-title {
      display: flex;
      align-items: center;
      width: auto;
      height: 40px;
      margin: 4px 8px;
      padding: 0 16px 0 12px;
      color: #455057;
      font-size: 16px;
      line-height: 40px;
      border-radius: 4px;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-item.cw-menu-item-root,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-submenu.cw-submenu-root > .cw-menu-submenu-title {
      color: #172733;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-item:hover,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-submenu > .cw-menu-submenu-title:hover {
      color: #303C44;
      background-color: #F6F7F8;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-item.cw-menu-item-root:hover {
      color: #303C44;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-item.cw-menu-item-selected,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-item.cw-menu-item-selected:hover,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-item.cw-menu-item-active,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-item.cw-menu-item-active:hover,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu > li.cw-menu-submenu.cw-menu-submenu-selected > .cw-menu-submenu-title {
      color: #172733;
      background-color: #F6F7F8;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu li.cw-menu-item::after,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu .cw-menu-submenu-title::after {
      display: none;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu li > span.cw-menu-item,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu .cw-menu-submenu-title > span.cw-menu-item {
      display: block;
      flex: 1 1 auto;
      min-width: 0;
      width: auto;
      height: 40px;
      margin: 0;
      padding: 0;
      overflow: hidden;
      color: inherit;
      font-size: 16px;
      line-height: 40px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu .cw-menu-item-title {
      color: inherit;
      font-size: 16px;
      line-height: 40px;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu li.cw-menu-submenu:not(.cw-submenu-root) .cw-menu-item,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu li.cw-menu-submenu:not(.cw-submenu-root) > .cw-menu-submenu-title {
      height: 32px;
      line-height: 32px;
    }

    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu li.cw-menu-submenu:not(.cw-submenu-root) .cw-menu-item > span.cw-menu-item,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu li.cw-menu-submenu:not(.cw-submenu-root) > .cw-menu-submenu-title > span.cw-menu-item,
    .cw-sider-menu-cw-menu-box:not(.cw-sider-menu-cw-menu-box-collapsed) .cw-menu li.cw-menu-submenu:not(.cw-submenu-root) .cw-menu-item-title {
      height: 32px;
      line-height: 32px;
    }

    /* ============================ Form ============================ */
    .cw-form-item-typography-label {
      color: rgba(0, 0, 0, 0.65);
    }

    .cw-form-item {
      color: #172733;
      line-height: 22px;
    }

    .cw-form-item-control {
      line-height: 22px;
    }

    .cw-form {
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-form-item,
    .cw-form-item-control,
    .cw-form-item-label,
    .cw-form-item-label label,
    .cw-form-item-typography-label,
    .cw-form-item-extra,
    .cw-form-explain {
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-form-extra {
      line-height: 22px;
    }

    .cw-form-item .cw-switch {
      margin: 5px 0 0;
    }

    .cw-form-item .cw-radio-group:not(.cw-radio-group-radio_):not(:has(.cw-radio-button-wrapper)):has(.cw-radio-wrapper) {
      margin-top: 5px;
      font-size: 0;
      line-height: 0;
    }

    .cw-form-item-label {
      color: #172733;
      line-height: 22px;
    }

    .cw-form-item-label label,
    .cw-form-item-typography-label {
      color: rgba(0, 0, 0, 0.65);
    }

    /* ============================ Radio ============================ */
    .cw-radio {
      top: 0;
      display: block;
      line-height: 22px;
    }

    .cw-radio + span {
      display: block;
      height: 22px;
      line-height: 22px;
    }

    .cw-radio-wrapper:not(.cw-radio-radio_-wrapper) {
      display: inline-flex;
      align-items: center;
      height: 22px;
      margin-right: 8px;
      color: #172733;
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
      line-height: 22px;
    }

    .cw-radio-radio_-wrapper .cw-radio-content {
      padding: 0 8px;
    }

    /* ============================ Switch ============================ */
    .cw-switch {
      min-width: 44px;
      height: 22px;
      line-height: 22px;
      border: 0;
      color: #172733;
      background-color: rgba(0, 0, 0, 0.25);
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-switch::after {
      top: 2px;
      left: 2px;
      width: 18px;
      height: 18px;
      border-radius: 18px;
      background-color: #fff;
      box-shadow: 0 2px 4px 0 rgba(0, 35, 11, 0.2);
    }

    .cw-switch-checked {
      background-color: #0077CC;
    }

    .cw-switch-checked::after {
      left: 100%;
      margin-left: -2px;
      transform: translateX(-100%);
    }

    .cw-switch:not(.cw-switch-disabled):active::before,
    .cw-switch:not(.cw-switch-disabled):active::after {
      width: 24px;
    }

    .cw-switch-disabled {
      opacity: 0.35;
    }

    .cw-switch-disabled:not(.cw-switch-checked):not(.cw-switch-loading) {
      background-color: rgba(0, 0, 0, 0.25);
      opacity: 0.35;
    }

    .cw-switch-disabled:not(.cw-switch-checked):not(.cw-switch-loading)::after {
      opacity: 1;
    }

    .cw-switch:not(.cw-switch-disabled):not(.cw-switch-loading)[aria-checked="true"]:hover {
      background-color: #0061A6;
    }

    .cw-switch:not(.cw-switch-disabled):not(.cw-switch-loading)[aria-checked="false"]:hover {
      background-color: rgba(0, 0, 0, 0.35);
    }

    /* ============================ Input ============================ */
    .cw-input,
    .cw-input-affix-wrapper,
    .cw-input > input,
    .cw-input-affix-wrapper > input {
      color: #172733;
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    /* ============================ Select / CWSelect ============================ */
    .cw-select-dropdown {
      padding: 4px;
    }

    .cw-select-dropdown .cw-select-dropdown-list {
      padding: 0;
    }

    .cw-select-dropdown .cw-select-item {
      min-height: 32px;
      padding: 5px 10px;
      color: #172733;
      line-height: 22px;
    }

    .cw-select-dropdown .cw-select-item-option:not(.cw-select-item-option-disabled) .cw-select-item-option-content {
      color: #172733;
    }

    .cw-select-dropdown .cw-select-item-option-active:not(.cw-select-item-option-disabled),
    .cw-select-dropdown .cw-select-item-option-selected:not(.cw-select-item-option-disabled) {
      color: #172733;
      background-color: #B0E8D0;
    }

    .cw-select,
    .cw-select-selector,
    .cw-select-selection-item,
    .cw-select-selection-placeholder,
    .cw-select-selection-search-input {
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-select,
    .cw-select-selection-item {
      color: #172733;
    }

    .cw-select-dropdown:not(.cw-select-dropdown-multiple) .cw-select-item-option.cw-select-item-option-active:not(.cw-select-item-option-disabled) {
      color: #172733;
      background-color: #B0E8D0;
    }

    .cw-select-dropdown:not(.cw-select-dropdown-multiple) .cw-select-item-option.cw-select-item-option-active:not(.cw-select-item-option-disabled):hover {
      background-color: #B0E8D0 !important;
    }

    .cw-select-dropdown .cw-select-item,
    .cw-select-dropdown .cw-select-item-empty {
      min-height: 32px;
      line-height: 22px;
    }

    .cw-select-dropdown .cw-select-item-option-active:not(.cw-select-item-option-disabled) {
      color: #172733;
      background-color: #B0E8D0;
    }

    /* ============================ Upload ============================ */
    .cw-upload-picture-card-wrapper {
      display: block;
      width: 100%;
    }

    .cw-upload-select-picture-card .cw-icon-plus {
      color: #172733;
    }

    /* ============================ Modal / Message ============================ */
    .cw-modal {
      color: #172733;
      line-height: 22px;
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-modal-header,
    .cw-modal-title {
      color: #172733;
    }

    .cw-modal-footer .cw-btn {
      padding: 0 23px !important;
    }

    .cw-message-root {
      position: fixed;
      top: 8px;
      left: 0;
      right: 0;
      z-index: 2010;
      padding: 8px 0;
      color: #172733;
      font-size: 14px;
      line-height: 22px;
      text-align: center;
      pointer-events: none;
    }

    .cw-message-notice {
      display: block;
      margin: 0;
      padding: 0;
      pointer-events: auto;
    }

    .cw-message-notice:first-child {
      margin-top: 0;
    }

    .cw-message-notice-content {
      display: inline-block;
      padding: 9px 16px;
      background: #fff;
      border-radius: 4px;
      box-shadow: 0 3px 6px -4px rgba(0, 0, 0, 0.12),
        0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 9px 28px 8px rgba(0, 0, 0, 0.05);
    }

    .cw-message-notice-content .cw-message-wrapper {
      max-width: none;
      margin: 0 !important;
      padding: 0 !important;
    }

    /* ============================ DatePicker ============================ */
    .cw-picker {
      padding: 4px 9px;
      line-height: 14px;
      color: #172733;
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-picker-input {
      height: 22px;
      line-height: 14px;
      color: #172733;
    }

    .cw-picker-input > input {
      width: 100%;
      height: 22px;
      line-height: 22px;
      color: #172733;
    }

    .cw-picker-range .cw-picker-input {
      flex: 1 1 0;
      min-width: 0;
      width: auto;
    }

    .cw-picker-range-separator {
      height: 16px;
      color: #172733;
    }

    .cw-picker-suffix {
      display: flex;
      align-items: center;
      width: 14px;
      height: 14px;
      margin-left: 4px;
      color: #9BA4AB;
      font-size: 14px;
      line-height: 14px;
    }

    .cw-picker-range .cw-picker-suffix {
      margin-left: 4px;
    }

    .cw-picker-suffix .cw-icon {
      width: 14px;
      height: 14px;
      font-size: 14px;
    }

    .cw-picker-active-bar {
      margin-left: 0;
    }

    .cw-picker-dropdown {
      line-height: 22px;
      color: #172733;
      font-feature-settings: normal;
      font-variant: normal;
      font-variant-numeric: normal;
    }

    .cw-picker-dropdown-range {
      padding: 10.6667px 0;
    }

    .cw-picker-date-panel {
      min-width: 288px;
    }

    .cw-picker-date-panel .cw-picker-body {
      padding: 8px 18px;
      text-align: center;
    }

    .cw-picker-header {
      height: 41px;
      padding: 0 8px;
      line-height: 22px;
      align-items: center;
      color: #172733;
      text-align: center;
      border-bottom: 1px solid rgba(0, 0, 0, 0.06);
    }

    .cw-picker-header button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 40px;
      line-height: 40px;
    }

    .cw-picker-header-view {
      flex: 1 1 auto;
      color: #172733;
      font-weight: 600;
      line-height: 40px;
      text-align: center;
    }

    .cw-picker-content th {
      height: 36px !important;
      padding: 0 !important;
      color: #172733;
      font-weight: 400;
      line-height: 22px !important;
    }

    .cw-picker-content tr {
      line-height: 22px !important;
    }

    .cw-picker-content td,
    .cw-picker-cell {
      padding: 6px 0 !important;
      color: #9BA4AB;
      line-height: 22px !important;
    }

    .cw-picker-cell.cw-picker-cell-in-view {
      color: #172733;
    }

    .cw-picker-dropdown .cw-picker-cell:not(.cw-picker-cell-in-view) .cw-picker-cell-inner {
      color: #9BA4AB;
    }

    .cw-picker-dropdown .cw-picker-cell.cw-picker-cell-in-view .cw-picker-cell-inner {
      color: #172733;
    }

    .cw-picker-time-panel {
      height: 309px;
    }

    .cw-picker-time-panel .cw-picker-header {
      height: 41px;
      padding: 0 8px;
      border-bottom: 1px solid rgba(0, 0, 0, 0.06);
    }

    .cw-picker-time-panel-column {
      height: 260px;
      margin: 4px 0;
      overflow: hidden;
    }

    .cw-picker-time-panel-column > li {
      margin: 0 4px;
    }

    .cw-picker-time-panel-cell .cw-picker-time-panel-cell-inner {
      width: 48px;
      height: 28px;
      padding: 0 0 0 14px;
      color: #172733;
      line-height: 28px;
    }

    .cw-picker-panel-container .cw-picker-panel {
      border-bottom: 0;
    }

    .cw-picker-footer.cw-picker-footer-time {
      height: 43px;
      padding: 0;
      border-top: 1px solid rgba(0, 0, 0, 0.06);
      box-sizing: border-box;
    }

    .cw-picker-footer.cw-picker-footer-time .cw-picker-ranges {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 42px;
      margin: 0;
      padding: 0 12px;
      line-height: 22px;
      list-style: none;
    }

    .cw-picker-footer.cw-picker-footer-time .cw-picker-ranges > li {
      display: inline-block;
      line-height: 38px;
    }

    .cw-picker-footer.cw-picker-footer-time .cw-picker-ranges .cw-picker-ok {
      margin-left: auto;
      padding: 2px 0;
      float: none;
    }

    .cw-picker-footer.cw-picker-footer-time .cw-picker-ok > button {
      min-width: 0;
      height: 24px;
      padding: 1px 7px;
      font-size: 12px;
      font-weight: 400;
      line-height: 20px;
      border-radius: 4px;
    }

    .cw-picker-footer.cw-picker-footer-time .cw-picker-ok > button[disabled],
    .cw-picker-footer.cw-picker-footer-time .cw-picker-ok > button[disabled]:hover {
      color: #5C5E6B !important;
      background: rgba(0, 0, 0, 0.04) !important;
      border-color: #EEF2F5 !important;
    }

    .cw-picker-dropdown .cw-picker-content th {
      color: #172733;
      text-align: center;
    }

    .cw-picker-dropdown .cw-picker-cell .cw-picker-cell-inner {
      border-radius: 4px;
    }

    .cw-picker-dropdown .cw-picker-cell:not(.cw-picker-cell-in-view) .cw-picker-cell-inner {
      color: rgba(0, 0, 0, 0.25);
    }

    .cw-picker-dropdown .cw-picker-cell-today .cw-picker-cell-inner {
      border: 0;
    }

    .cw-picker-dropdown .cw-picker-cell-in-view.cw-picker-cell-today .cw-picker-cell-inner::before {
      border-color: #0077CC;
      border-radius: 4px;
    }

    .cw-picker-dropdown .cw-picker-cell-in-view.cw-picker-cell-today .cw-picker-cell-inner,
    .cw-picker-dropdown .cw-picker-cell-in-view.cw-picker-cell-selected .cw-picker-cell-inner {
      font-weight: 500;
    }

    .cw-picker-time-panel-cell .cw-picker-time-panel-cell-inner {
      color: rgba(0, 0, 0, 0.65);
    }

    .cw-picker-dropdown:not(.cw-picker-dropdown-range) {
      padding: 0;
    }

    .cw-picker-dropdown-range {
      padding: 10.6667px 0;
    }

    .cw-picker-focused {
      border-color: #0077CC;
    }

    .cw-picker-dropdown-single .cw-picker-footer {
      height: 44px;
    }

    .cw-picker-dropdown-range .cw-picker-footer-time {
      height: 43px;
      border-top: 0;
    }

    .cw-picker-footer .cw-picker-ok > button {
      height: 24px;
      line-height: 20px;
      padding: 1px 7px;
      font-size: 12px;
      font-weight: 400;
      background: #0077CC;
      border-color: #0077CC;
    }

    .cw-picker-footer .cw-picker-ok > button:hover,
    .cw-picker-footer .cw-picker-ok > button:focus {
      background: #2393d9;
      border-color: #2393d9;
    }

    .cw-picker-footer .cw-picker-ok > button:active {
      background: #005ba6;
      border-color: #005ba6;
    }

    .cw-picker-footer .cw-picker-ok > button[disabled],
    .cw-picker-footer .cw-picker-ok > button[disabled]:hover {
      background: rgba(0, 0, 0, 0.04);
      border-color: rgba(0, 0, 0, 0.15);
      color: rgba(0, 0, 0, 0.25);
      cursor: not-allowed;
    }

    .cw-picker-range-separator {
      color: inherit;
    }

    .cw-picker-range-separator .cw-picker-separator {
      color: rgba(0, 0, 0, 0.85);
    }

    .cw-picker-range-separator .cw-icon {
      width: 16px;
      height: 16px;
      font-size: 16px;
    }
  }
}
```
