export type PullRefreshState =
  | "idle"
  | "pulling"
  | "armed"
  | "loading"
  | "centering"
  | "grabbing"
  | "settling";

export interface SpriteGridSpec {
  url: string;
  frameCount: number;
  columns: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
}

export interface SequenceAssetConfig {
  /** Reference stage width in logical pixels (default: 480) */
  stageWidth: number;
  /** Reference stage height in logical pixels (default: 290) */
  stageHeight: number;
  /** Bounding rect of the hand crop inside the logical stage */
  handRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  /** Loop frames for pendulum swing (frame 0 is vertical rest pose) */
  handSwing: SpriteGridSpec;
  /** Fist clench -> pinch -> pull-up frames */
  handGrab: SpriteGridSpec;
  /** Grayscale multiply cloth fold frames synchronized 1:1 with handGrab */
  clothFolds: SpriteGridSpec;
}

export interface FrameRenderState {
  state: PullRefreshState;
  /** Normalized pull progress (0 at rest, 1 at trigger threshold, >1 on overscroll) */
  pullProgress: number;
  /** Whether a refresh is actively running (true during loading) */
  isLoading: boolean;
  /** True on the first frame entering grab/pull-up (maps to Rive `finish` trigger) */
  finishTriggered: boolean;
  /** Current content translation in CSS pixels */
  contentOffsetY: number;
  /** Continuous pendulum swing phase in [0, 1) */
  swingPhase: number;
  /** Discrete frame index in handSwing sprite */
  swingFrameIndex: number;
  /** Normalized progress through grab & pull-up sequence in [0, 1] */
  grabProgress: number;
  /** Discrete frame index in handGrab / clothFolds sprite */
  grabFrameIndex: number;
  /** Cloth multiply layer opacity multiplier in [0, 1] */
  clothOpacity: number;
}

export interface RefreshRenderer {
  /** Mount onto the target canvas element */
  mount(canvas: HTMLCanvasElement): Promise<void> | void;
  /** Notify renderer of container size or DPR changes */
  resize(width: number, height: number, dpr: number): void;
  /** Render the current state machine snapshot */
  render(frame: FrameRenderState): void;
  /** Release GPU/canvas resources */
  destroy(): void;
}

export interface RiveInputInstance {
  name: string;
  value?: number | boolean;
  fire?: () => void;
}

export interface RiveInstanceLike {
  stateMachineInputs(name: string): RiveInputInstance[] | undefined;
  resizeDrawingSurfaceToCanvas?(): void;
  cleanup(): void;
}

export interface RiveConstructorLike {
  new (params: {
    src: string;
    canvas: HTMLCanvasElement;
    stateMachines?: string | string[];
    autoplay?: boolean;
    onLoad?: () => void;
    onLoadError?: (err: unknown) => void;
  }): RiveInstanceLike;
}

export interface RiveModuleLike {
  Rive: RiveConstructorLike;
}

export interface RiveRendererOptions {
  /** URL or bundled path to the .riv animation file */
  src: string;
  /** Name of the Rive State Machine containing pullProgress, isLoading, finish */
  stateMachine?: string;
  /** Custom input names if your .riv uses different identifiers */
  inputNames?: {
    pullProgress?: string;
    isLoading?: string;
    finish?: string;
  };
  /** Multiplier applied to pullProgress (e.g. 100 if Rive expects 0..100 instead of 0..1) */
  pullProgressScale?: number;
  /** Optional pre-imported `@rive-app/canvas` module (otherwise imported dynamically) */
  riveModule?: RiveModuleLike;
  /** Callback when Rive fails to load */
  onError?: (error: unknown) => void;
}

export interface SequencePainterOptions {
  /** Custom sprite sheet bundle; defaults to built-in 3D hand & cloth sprites */
  assets?: SequenceAssetConfig;
  /** Multiply opacity for cloth wrinkle shading (0..1, default: 1) */
  clothOpacity?: number;
  /** Feather edge ratio (default: 0.14) */
  featherRatio?: number;
  /** Maximum logical scale width for the hand stage on tablets/desktop (default: 430) */
  maxStageWidth?: number;
}

export interface RefreshTelemetry {
  state: PullRefreshState;
  pullProgress: number;
  isLoading: boolean;
  contentOffsetY: number;
  grabProgress: number;
}

export type RefreshHandler = () => Promise<void> | void;

export interface ClothPullRefreshOptions {
  /** Raw/damped pull distance in px needed to arm refresh (default: 96) */
  threshold?: number;
  /** Maximum damped pull distance in px (default: 156) */
  maxPull?: number;
  /** Content resting Y offset while loading (default: 96) */
  holdHeight?: number;
  /** Rubber-band resistance factor in (0, 1] (default: 0.52) */
  resistance?: number;
  /** Top inset in px reserved for status bar / Dynamic Island occlusion (default: 0) */
  topInset?: number;
  /** Cloth fold multiply opacity in [0, 1] (default: 1) */
  clothOpacity?: number;
  /** Disable pull-to-refresh gesture interactions (default: false) */
  disabled?: boolean;
  /** Controlled mode: external `loading` prop drives completion instead of auto-finishing */
  controlled?: boolean;
  /** Renderer selection: 'sequence' (default), 'rive', or a custom RefreshRenderer instance */
  renderer?: "sequence" | "rive" | RefreshRenderer;
  /** Options forwarded when renderer === 'sequence' */
  sequenceOptions?: SequencePainterOptions;
  /** Options required when renderer === 'rive' */
  riveOptions?: RiveRendererOptions;
  /** Async refresh callback; animation holds in loading until resolved/rejected */
  onRefresh?: RefreshHandler;
  /** Internal callback invoked when a pull refresh is triggered in controlled mode */
  onPullRefreshTriggered?: () => void;
  /** State change / telemetry listener */
  onStateChange?: (telemetry: RefreshTelemetry) => void;
}
