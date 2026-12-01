export type Locale = "en" | "zh";

export function resolveLocale(value: unknown): Locale {
  return value === "zh" ? "zh" : "en";
}

export interface PropDocRow {
  name: string;
  type: string;
  defaultVal: string;
  description: Record<Locale, string>;
}

export const PROP_DOCS: PropDocRow[] = [
  {
    name: "loading",
    type: "boolean",
    defaultVal: "—",
    description: {
      en: "Controlled loading state. Transitioning from true to false triggers the hand pinch & cloth-grab retract animation.",
      zh: "受控加载状态。当值从 true 变为 false 时，会触发手部捏合抓布回弹收起动画。",
    },
  },
  {
    name: "onLoadingChange",
    type: "(loading: boolean) => void",
    defaultVal: "—",
    description: {
      en: "Callback emitted when a pull-to-refresh gesture triggers loading in controlled mode.",
      zh: "受控模式下，下拉触发刷新时同步通知外部将 loading 置为 true。",
    },
  },
  {
    name: "onRefresh",
    type: "() => Promise<void> | void",
    defaultVal: "—",
    description: {
      en: "Triggered when pull reaches pullDistance and is released. In uncontrolled mode, returning a Promise holds loading until it settles.",
      zh: "下拉超过 pullDistance 并松手时触发。非受控模式下返回 Promise 会保持加载态直至异步结束自动收起。",
    },
  },
  {
    name: "disabled",
    type: "boolean",
    defaultVal: "false",
    description: {
      en: "Disables pull-to-refresh gesture interactions.",
      zh: "是否禁用下拉刷新手势交互。",
    },
  },
  {
    name: "headHeight",
    type: "number",
    defaultVal: "144",
    description: {
      en: "Resting Y offset (px) of the header stage while loading.",
      zh: "加载期间顶部悬停高度（px）。",
    },
  },
  {
    name: "pullDistance",
    type: "number",
    defaultVal: "128",
    description: {
      en: "Pull distance (px) required to arm and trigger a refresh.",
      zh: "触发下拉刷新所需的拖拽阈值距离（px）。",
    },
  },
  {
    name: "clothOpacity",
    type: "number",
    defaultVal: "1",
    description: {
      en: "Multiply shadow intensity (0..1) for cloth wrinkle folds during the pull-up grab animation.",
      zh: "抓布收起阶段布料褶皱阴影的叠加强度（0..1）。",
    },
  },
  {
    name: "topInset",
    type: "number",
    defaultVal: "0",
    description: {
      en: "Top offset (px) reserved for a status bar, Dynamic Island, or sticky header above the hand stage.",
      zh: "顶部预留高度（px），用于避让状态栏、灵动岛或吸顶导航栏并实现手腕遮挡。",
    },
  },
  {
    name: "renderer",
    type: '"sequence" | "rive"',
    defaultVal: '"sequence"',
    description: {
      en: 'Rendering backend: built-in pre-decoded Canvas 2D sprite sequences ("sequence") or external Rive state machine ("rive").',
      zh: '渲染引擎选择：内置序列帧 Canvas 2D 绘制（"sequence"）或外部 Rive 状态机（"rive"）。',
    },
  },
  {
    name: "riveOptions",
    type: "RiveRendererOptions",
    defaultVal: "—",
    description: {
      en: 'Configuration for the Rive state machine (required when renderer="rive").',
      zh: 'Rive 状态机配置（当 renderer="rive" 时必填，需配合可选依赖 @rive-app/canvas）。',
    },
  },
  {
    name: "onStateChange",
    type: "(telemetry: RefreshTelemetry) => void",
    defaultVal: "—",
    description: {
      en: "Real-time state machine & pull-progress telemetry callback.",
      zh: "状态机实时遥测回调，返回当前阶段 state、pullProgress、contentOffsetY 与 grabProgress。",
    },
  },
  {
    name: "children",
    type: "ReactNode",
    defaultVal: "—",
    description: {
      en: "Scrollable page or list content rendered inside the pull-to-refresh wrapper.",
      zh: "包裹的可滚动页面或列表内容。",
    },
  },
  {
    name: "className",
    type: "string",
    defaultVal: "—",
    description: {
      en: "Optional class name applied to the root wrapper element.",
      zh: "根节点自定义类名。",
    },
  },
  {
    name: "style",
    type: "CSSProperties",
    defaultVal: "—",
    description: {
      en: "Optional inline styles applied to the root wrapper element.",
      zh: "根节点自定义内联样式。",
    },
  },
];

export const REF_DOCS: PropDocRow[] = [
  {
    name: "triggerRefresh()",
    type: "() => Promise<void>",
    defaultVal: "—",
    description: {
      en: "Programmatically enter loading and invoke a refresh cycle.",
      zh: "通过代码直接进入 Loading 状态并执行一次刷新周期。",
    },
  },
  {
    name: "simulatePull(options?)",
    type: "(opts?: SimulatePullOptions) => Promise<void>",
    defaultVal: "—",
    description: {
      en: "Simulate a realistic downward finger drag -> armed -> release -> loading -> cloth grab cycle.",
      zh: "模拟真实手指下拉过程：静止 -> 达到阈值 -> 松手加载 -> 捏合抓布收起。",
    },
  },
  {
    name: "getState()",
    type: "() => PullRefreshState",
    defaultVal: "—",
    description: {
      en: "Returns the current internal state machine phase.",
      zh: "读取当前内部状态机所处阶段。",
    },
  },
];

export const DOCS_COPY = {
  en: {
    title: "ClothPullRefresh",
    subtitle:
      "3D hand & cloth-wrinkle pull-to-refresh component for React with automatic nearest scroll-parent detection, controlled/uncontrolled loading support, and zero external CSS.",
    installHeading: "Installation",
    uncontrolledHeading: "Uncontrolled (Async Promise)",
    uncontrolledDesc:
      "Return a Promise from onRefresh. The swinging hand stays active until the Promise resolves or rejects, then pinches and pulls the cloth back up.",
    controlledHeading: "Controlled Loading",
    controlledDesc:
      "Bind loading and onLoadingChange (or update loading inside onRefresh). Setting loading to false plays the cloth-grab retract sequence.",
    interactiveHeading: "Preview",
    apiHeading: "Props API",
    refHeading: "Imperative Ref Methods",
    colProp: "Prop",
    colMethod: "Method",
    colType: "Type",
    colDefault: "Default",
    colDesc: "Description",
    riveNote:
      'Optional Rive Backend: install @rive-app/canvas and pass renderer="rive" with riveOptions={{ src: "/pull.riv" }} to drive a custom Rive state machine using pullProgress, isLoading, and finish inputs.',
    storiesHeading: "Scenarios & Showcase",
  },
  zh: {
    title: "ClothPullRefresh",
    subtitle:
      "带有 3D 手势摆动与布料褶皱物理回弹效果的 React 下拉刷新组件。内置最近可滚动父级自动检测、受控/异步双模式支持，无需额外引入 CSS 文件。",
    installHeading: "安装引入",
    uncontrolledHeading: "非受控模式（异步 Promise 自动收起）",
    uncontrolledDesc:
      "在 onRefresh 中返回 Promise。动画会持续保持手部摆动，直到 Promise resolve 或 reject 后自动触发捏合抓布收起。",
    controlledHeading: "受控模式",
    controlledDesc:
      "传入 loading 与 onLoadingChange（或在 onRefresh 中更新外部状态），当 loading 从 true 变为 false 时播放抓布收起动画。",
    interactiveHeading: "效果预览",
    apiHeading: "Props 参数说明",
    refHeading: "Ref 命令式方法",
    colProp: "参数",
    colMethod: "方法名",
    colType: "类型",
    colDefault: "默认值",
    colDesc: "说明",
    riveNote:
      '可选 Rive 状态机渲染：安装 @rive-app/canvas 后，传入 renderer="rive" 与 riveOptions={{ src: "/pull.riv" }} 即可驱动自定义 Rive 动画（对接 pullProgress / isLoading / finish 输入）。',
    storiesHeading: "场景示例",
  },
} as const;

export const SHOWCASE_COPY = {
  en: {
    badge: "cloth-pull-refresh · React",
    heading: "3D Cloth Pull-to-Refresh",
    desc: "Powered by Pre-decoded Sequence Frames + Canvas 2D Painter (switchable to Rive). Drag downward inside the phone screen on the left or use the actions below.",
    btnSimulate: "▶ Simulate Full Pull",
    btnLoading: "Trigger Loading",
    latencyLabel: "Simulated Network Latency",
    bgLabel: "Backdrop Tint (Verify Feather Blend)",
    opacityLabel: "Cloth Wrinkle Shadow Opacity",
    telemetryTitle: "State Machine Telemetry",
    refreshes: "refreshes",
    popularFood: "Popular Food",
    viewAll: "view all",
    updatedPrefix: "updated #",
    locationLabel: "location:",
  },
  zh: {
    badge: "cloth-pull-refresh · React",
    heading: "3D 抓布下拉刷新组件",
    desc: "基于 Pre-decoded Sequence Frames + Canvas 2D Painter（可平滑切换 Rive 状态机），直接用鼠标或手指在左侧手机画面内向下拖拽即可体验。",
    btnSimulate: "▶ 演示一次完整下拉刷新",
    btnLoading: "直接触发 Loading",
    latencyLabel: "模拟网络耗时",
    bgLabel: "背景底色（验证无硬边褶皱融合）",
    opacityLabel: "布料褶皱阴影强度",
    telemetryTitle: "状态机实时遥测 (State Machine)",
    refreshes: "刷新次数",
    popularFood: "Popular Food",
    viewAll: "view all",
    updatedPrefix: "已刷新 #",
    locationLabel: "location:",
  },
} as const;
