# @chaoswise/ui 2.7.66 缺陷报告：Form shim 不触发整表重渲染 + Radio 丢失原始 value 类型

> 来源：aops_aopc_portal_web antd→PrimeReact 迁移联调（2026-12-24）
> 影响：所有 `Form.create()(observer(Comp))` + `getFieldValue()` 驱动条件渲染的表单页面，以及所有 `Radio`/`Radio.Button` 受控用法。

---

## 缺陷 1：FieldConnector 的 forceUpdate 被 observer 的 React.memo 拦截，getFieldValue 驱动的条件 UI 冻结

### 现象

antd3 写法的表单组件，字段变化后依赖 `getFieldValue(name)` 的条件区块**完全不刷新**（单选按钮自身高亮会动，因为 FieldConnector 子树经 useWatch 自行更新，但兄弟节点全部冻结）。

复现页面：portal「菜单设置 → 新建菜单」弹窗，切换"菜单类型"后，视图类型/菜单来源/展示方式等区块不出现也不消失。

### 最小复现

```jsx
const FormComponent = ({ form }) => {
  const { getFieldDecorator, getFieldValue } = form;
  return (
    <Form>
      <Form.Item>
        {getFieldDecorator('t', { initialValue: 1 })(
          <Radio.Group>
            <Radio.Button value={1}>目录</Radio.Button>
            <Radio.Button value={4}>视图</Radio.Button>
          </Radio.Group>,
        )}
      </Form.Item>
      {getFieldValue('t') === 4 && <div>视图区块（切换后永远不出现）</div>}
    </Form>
  );
};
export default Form.create()(observer(FormComponent)); // ← 加 observer 即复现
```

### 根因

`lib/_prime/form/createForm.js` + `lib/_prime/form/FieldConnector.js`：

1. antd3 rc-form 的语义是**字段变化时重渲染整个被包装组件**——`createForm.js` 第 87-91 行的注释也明确承认这一点（"antd3 whole-form re-render semantics are driven from FieldConnector on real value changes"），且业务代码正是依赖该语义在 render 期间读 `getFieldValue()`。
2. `FieldConnector` 的 trigger 里调用的是 **FormHoc 的 `forceUpdate`**（useReducer），它重渲染的是 `Form.create` 外层 HOC。
3. 但当业务组件被 `observer()`（mobx-react-lite，内部是 `React.memo`）包装时，`FormHoc` 重渲染产生的 `<WrappedComponent {...rest} form={form} />` 因 props 浅相等（form 实例不变、父组件未重渲染、其余 props 引用不变）被 **memo bail-out**，重渲染不会传播到业务组件。
4. 结果：`getFieldValue` 在 render 期间读到的永远是旧值，条件 UI 冻结。Form.create 与 observer 组合是存量业务代码的常见写法，属于 shim 必须兼容的场景。

### 建议修复

任选其一（推荐 a）：

a. `createForm.js` 给 `WrappedComponent` 注入一个随 forceUpdate 递增的 prop（如 `__formVersion={count}`），memo 比较必然失配，重渲染得以传播：

```js
const [version, bump] = React.useReducer(c => c + 1, 0);
const forceUpdate = bump; // FieldConnector 调用的 __forceUpdate 即此 bump
...
<WrappedComponent {...rest} form={form} __formVersion={version} ref={wrappedComponentRef} />
```

b. `FieldConnector` 除 forceUpdate 外，通过 FormContext 提供的订阅机制让业务组件可挂钩（需业务侧配合，不推荐）。

注意修复后不要破坏 `createForm.js` 注释里提到的"mounting a field with defaultValue would re-render the form → Maximum update depth"约束：注入的 version 只在 **真实值变化** 路径（FieldConnector trigger / setFieldsValue 已有 forceUpdate 的路径）递增，不要在 render 或 mount 时递增。

---

## 缺陷 2：Radio/RadioButton 透传 DOM 事件，event.target.value 退化为字符串（与 antd3 行为回归）

### 现象

`Radio.Button value={4}`（数字），点击后业务 onChange 与经 `getFieldDecorator` 存入表单的值都是 **字符串 `'4'`** 而非数字 `4`。与 antd3 行为不一致，导致业务代码里大量的严格比较（`getFieldValue('x') === 4`）静默失效。

### 根因

`lib/Radio/Radio.js`：

- `Radio.onChange`（第 43-51 行）与 `RadioButton.handleChange`（第 170-174 行）把原生 `<input>` 的 DOM 事件原样上抛。DOM input 的 `value` 恒为字符串。
- antd3（rc-component radio）在 onChange 里会用 **组件的原始 `props.value`** 重建事件对象再上抛：

```js
// antd3 Radio.js 的做法（应当对齐）
const paramEventObj = {
  ...event,
  target: { ...event.target, value: this.props.value },
  stopPropagation() {},
  preventDefault() {},
};
this.props.onChange(paramEventObj);
```

当前实现（2.7.66）：

```js
var handleChange = function handleChange(event) {
  if (checkedProp === undefined && !group) setInnerChecked(event.target.checked);
  if (onChange) onChange(event);                 // ← 透传原始 DOM event
  if (group && group.onChange) group.onChange(event); // ← Group.onRadioChange 再透传
};
```

### 建议修复

在 `Radio.onChange` 与 `RadioButton.handleChange` 里上抛前重建事件对象（对齐 antd3），`value` 用 `props.value`：

```js
if (onChange || (group && group.onChange)) {
  const paramEventObj = {
    ...event,
    target: { ...event.target, value: props.value },
    stopPropagation() { event.stopPropagation && event.stopPropagation(); },
    preventDefault() { event.preventDefault && event.preventDefault(); },
  };
  if (onChange) onChange(paramEventObj);
  if (group && group.onChange) group.onChange(paramEventObj);
}
```

同时检查 `Group.onRadioChange` 的 `value !== lastValue` 判断：修复后 value 恢复原始类型，与受控值的比较语义也一并恢复（当前靠 `String()` 兜底的 `isGroupValueChecked` 可保留，兼容 undefined 匹配场景）。

---

## 影响面与回归验证建议

- 影响面：本仓库内 `Form.create()` + `observer()` 组合约数十处；`Radio.Button` / 受控 `Radio.Group` 广泛使用。
- 回归验证用例：
  1. `Form.create()(observer(Comp))`：切换 Radio 后 `getFieldValue` 驱动的条件区块立即显隐；
  2. 同场景下 `onValuesChange`、`validateFields`、`setFieldsValue`、`destroyOnClose` 重挂载不回归（注意 createForm.js 注释中的 Maximum update depth 场景——动态 guid 字段名、带 defaultValue 的字段 mount）；
  3. `Radio.Button value={数字}` 点击后，`onChange` 收到的 `event.target.value` 是数字；经 `getFieldDecorator` 存入的值是数字；
  4. `Radio value={undefined}`（"Unset" demo 选项）选中行为不回归；
  5. 非 observer 的 `Form.create()(Comp)` 及非受控 `Radio.Group`（defaultValue + type="radio_"）不回归。
