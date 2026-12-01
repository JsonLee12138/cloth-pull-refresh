import {
  type CSSProperties,
  forwardRef,
  type ReactNode,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { ClothPullRefreshController, type SimulatePullOptions } from "./cloth-pull-refresh.ts";
import type {
  PullRefreshState,
  RefreshHandler,
  RefreshTelemetry,
  RiveRendererOptions,
} from "./types.ts";

export interface ClothPullRefreshProps {
  /**
   * Controlled loading state.
   * When provided, setting `loading` from `true` to `false` triggers the cloth-grab retract animation.
   * When omitted, the component resolves loading automatically when the `onRefresh` Promise settles.
   */
  loading?: boolean;
  /**
   * Callback invoked when a pull-to-refresh gesture triggers a loading state change in controlled mode.
   */
  onLoadingChange?: (loading: boolean) => void;
  /**
   * Refresh callback invoked when pull distance reaches `pullDistance` and is released.
   * In uncontrolled mode, returning a Promise holds the loading animation until it settles.
   */
  onRefresh?: RefreshHandler;
  /**
   * Whether to disable pull-to-refresh gestures.
   * @default false
   */
  disabled?: boolean;
  /**
   * Resting height (px) of the header stage while loading.
   * @default 144
   */
  headHeight?: number;
  /**
   * Pull distance (px) required to arm and trigger a refresh.
   * @default 128
   */
  pullDistance?: number;
  /**
   * Multiply shadow opacity for cloth wrinkle folds during the pull-up grab animation (`0..1`).
   * @default 1
   */
  clothOpacity?: number;
  /**
   * Top inset (px) reserved for a fixed status bar, Dynamic Island, or sticky header above the hand stage.
   * @default 0
   */
  topInset?: number;
  /**
   * Renderer backend: built-in pre-decoded Canvas 2D sequence frames (`"sequence"`) or `"rive"` state machine.
   * @default "sequence"
   */
  renderer?: "sequence" | "rive";
  /**
   * Configuration for the Rive state machine renderer (required when `renderer="rive"`).
   */
  riveOptions?: RiveRendererOptions;
  /**
   * State machine and pull-progress telemetry listener.
   */
  onStateChange?: (telemetry: RefreshTelemetry) => void;
  /**
   * Scrollable page or list content rendered inside the pull-to-refresh wrapper.
   */
  children?: ReactNode;
  /**
   * Optional class name applied to the root wrapper element.
   */
  className?: string;
  /**
   * Optional inline styles applied to the root wrapper element.
   */
  style?: CSSProperties;
}

export interface ClothPullRefreshRef {
  /** Programmatically enter loading and run a refresh cycle. */
  triggerRefresh: () => Promise<void>;
  /** Simulate a realistic finger pull from rest -> armed -> loading -> cloth grab. */
  simulatePull: (options?: SimulatePullOptions) => Promise<void>;
  /** Read the current state machine phase (`idle`, `pulling`, `armed`, `loading`, etc.). */
  getState: () => PullRefreshState;
}

const DEFAULT_HEAD_HEIGHT = 144;
const DEFAULT_PULL_DISTANCE = 128;
const DEFAULT_RESISTANCE = 0.88;

function computeMaxPull(pullDistance: number, headHeight: number): number {
  return Math.max(220, pullDistance * 1.6, headHeight * 1.4);
}

/**
 * Interactive 3D hand + cloth-wrinkle pull-to-refresh React component.
 */
export const ClothPullRefresh = forwardRef<ClothPullRefreshRef, ClothPullRefreshProps>(
  function ClothPullRefresh(props, ref) {
    const {
      loading,
      onLoadingChange,
      onRefresh,
      disabled = false,
      headHeight = DEFAULT_HEAD_HEIGHT,
      pullDistance = DEFAULT_PULL_DISTANCE,
      clothOpacity = 1,
      topInset = 0,
      renderer = "sequence",
      riveOptions,
      onStateChange,
      children,
      className,
      style,
    } = props;

    const rootRef = useRef<HTMLDivElement | null>(null);
    const contentRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const controllerRef = useRef<ClothPullRefreshController | null>(null);
    const guardRafRef = useRef<number | null>(null);

    const isControlled = loading !== undefined;
    const prevLoadingRef = useRef<boolean | undefined>(loading);

    const latestPropsRef = useRef({
      loading,
      isControlled,
      onLoadingChange,
      onRefresh,
      onStateChange,
      riveOptions,
    });
    latestPropsRef.current = {
      loading,
      isControlled,
      onLoadingChange,
      onRefresh,
      onStateChange,
      riveOptions,
    };

    const scheduleControlledGuard = () => {
      if (guardRafRef.current !== null) {
        cancelAnimationFrame(guardRafRef.current);
      }
      guardRafRef.current = requestAnimationFrame(() => {
        guardRafRef.current = null;
        if (latestPropsRef.current.isControlled && latestPropsRef.current.loading === false) {
          controllerRef.current?.finishLoading();
        }
      });
    };

    const handleControlledTrigger = () => {
      latestPropsRef.current.onLoadingChange?.(true);
      void latestPropsRef.current.onRefresh?.();
      scheduleControlledGuard();
    };

    // Instantiate imperative controller once per renderer backend selection
    useEffect(() => {
      const rootEl = rootRef.current;
      const contentEl = contentRef.current;
      const canvasEl = canvasRef.current;
      if (!rootEl || !contentEl || !canvasEl) return;

      const maxPull = computeMaxPull(pullDistance, headHeight);
      const controller = new ClothPullRefreshController(
        {
          scrollElement: rootEl,
          contentElement: contentEl,
          canvasElement: canvasEl,
        },
        {
          threshold: pullDistance,
          maxPull,
          holdHeight: headHeight,
          resistance: DEFAULT_RESISTANCE,
          topInset,
          clothOpacity,
          disabled,
          controlled: latestPropsRef.current.isControlled,
          renderer,
          riveOptions: latestPropsRef.current.riveOptions,
          onRefresh: () => latestPropsRef.current.onRefresh?.(),
          onPullRefreshTriggered: handleControlledTrigger,
          onStateChange: (telemetry) => latestPropsRef.current.onStateChange?.(telemetry),
        },
      );

      controllerRef.current = controller;

      if (latestPropsRef.current.loading === true) {
        controller.startLoading();
      }

      return () => {
        if (guardRafRef.current !== null) {
          cancelAnimationFrame(guardRafRef.current);
          guardRafRef.current = null;
        }
        controller.destroy();
        controllerRef.current = null;
      };
    }, [renderer, riveOptions?.src, riveOptions?.stateMachine]);

    // Synchronize declarative props without remounting the canvas or interrupting animations
    useEffect(() => {
      const controller = controllerRef.current;
      if (!controller) return;
      controller.setOptions({
        threshold: pullDistance,
        maxPull: computeMaxPull(pullDistance, headHeight),
        holdHeight: headHeight,
        resistance: DEFAULT_RESISTANCE,
        topInset,
        clothOpacity,
        disabled,
        controlled: isControlled,
      });
    }, [pullDistance, headHeight, topInset, clothOpacity, disabled, isControlled]);

    // Synchronize controlled `loading` prop transitions
    useEffect(() => {
      const controller = controllerRef.current;
      const prev = prevLoadingRef.current;
      prevLoadingRef.current = loading;

      if (!controller || loading === undefined) return;

      if (loading && prev !== true) {
        controller.startLoading();
      } else if (!loading && prev === true) {
        controller.finishLoading();
      }
    }, [loading]);

    useImperativeHandle(
      ref,
      () => ({
        triggerRefresh: async () => {
          const controller = controllerRef.current;
          if (!controller) return;
          if (latestPropsRef.current.isControlled) {
            controller.startLoading();
            handleControlledTrigger();
            return;
          }
          await controller.triggerRefresh();
        },
        simulatePull: async (options?: SimulatePullOptions) => {
          await controllerRef.current?.simulatePull(options);
        },
        getState: () => controllerRef.current?.state ?? "idle",
      }),
      [],
    );

    const rootStyle: CSSProperties = {
      position: "relative",
      overflow: "hidden",
      touchAction: "pan-y",
      WebkitUserSelect: "none",
      userSelect: "none",
      ...style,
    };

    const canvasStyle: CSSProperties = {
      position: "absolute",
      left: 0,
      right: 0,
      top: topInset,
      pointerEvents: "none",
      zIndex: 1,
    };

    const contentStyle: CSSProperties = {
      position: "relative",
      zIndex: 2,
      willChange: "transform",
    };

    return (
      <div ref={rootRef} className={className} style={rootStyle}>
        <canvas ref={canvasRef} style={canvasStyle} aria-hidden="true" />
        <div ref={contentRef} style={contentStyle}>
          {children}
        </div>
      </div>
    );
  },
);

ClothPullRefresh.displayName = "ClothPullRefresh";
