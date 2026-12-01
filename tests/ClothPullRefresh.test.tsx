// @vitest-environment happy-dom
import { createRef } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { ClothPullRefresh, type ClothPullRefreshRef, type RefreshTelemetry } from "../src/index.ts";
import { getScrollParent, getScrollTop } from "../src/scroll.ts";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      blob: async () => new Blob(),
    })),
  );
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width: 1, height: 1, close: () => {} })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getScrollParent & getScrollTop", () => {
  test("finds nearest overflow-y scrollable ancestor and falls back to window", () => {
    const scroller = document.createElement("div");
    scroller.style.overflowY = "auto";
    const child = document.createElement("div");
    scroller.appendChild(child);
    document.body.appendChild(scroller);

    expect(getScrollParent(child)).toBe(scroller);
    scroller.scrollTop = 42;
    expect(getScrollTop(scroller)).toBe(42);

    document.body.removeChild(scroller);

    const standalone = document.createElement("div");
    document.body.appendChild(standalone);
    expect(getScrollParent(standalone)).toBe(window);
    document.body.removeChild(standalone);
  });
});

describe("ClothPullRefresh React component", () => {
  test("renders children and canvas without external CSS", () => {
    const { container } = render(
      <ClothPullRefresh>
        <div data-testid="feed-child">Hello Feed</div>
      </ClothPullRefresh>,
    );

    expect(screen.getByTestId("feed-child")).toBeTruthy();
    const canvas = container.querySelector("canvas");
    expect(canvas).toBeTruthy();
    expect(canvas?.style.pointerEvents).toBe("none");
  });

  test("uncontrolled onRefresh Promise holds loading until settled", async () => {
    let resolveRefresh!: () => void;
    const onRefresh = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRefresh = resolve;
        }),
    );
    const telemetryEvents: RefreshTelemetry[] = [];
    const ref = createRef<ClothPullRefreshRef>();

    render(
      <ClothPullRefresh
        ref={ref}
        onRefresh={onRefresh}
        onStateChange={(t) => telemetryEvents.push(t)}
      >
        <div>Content</div>
      </ClothPullRefresh>,
    );

    let triggerPromise!: Promise<void>;
    await act(async () => {
      triggerPromise = ref.current!.triggerRefresh();
    });

    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(ref.current?.getState()).toBe("loading");
    expect(telemetryEvents.some((e) => e.state === "loading" && e.isLoading)).toBe(true);

    await act(async () => {
      resolveRefresh();
      await triggerPromise;
    });

    expect(["centering", "grabbing", "settling", "idle"]).toContain(ref.current?.getState());
  });

  test("controlled loading prop transitions enter loading and finish on false", async () => {
    const ref = createRef<ClothPullRefreshRef>();
    const { rerender } = render(
      <ClothPullRefresh ref={ref} loading={false}>
        <div>Controlled</div>
      </ClothPullRefresh>,
    );

    expect(ref.current?.getState()).toBe("idle");

    await act(async () => {
      rerender(
        <ClothPullRefresh ref={ref} loading={true}>
          <div>Controlled</div>
        </ClothPullRefresh>,
      );
    });

    expect(ref.current?.getState()).toBe("loading");

    await act(async () => {
      rerender(
        <ClothPullRefresh ref={ref} loading={false}>
          <div>Controlled</div>
        </ClothPullRefresh>,
      );
    });

    expect(["centering", "grabbing"]).toContain(ref.current?.getState());
  });

  test("disabled prevents pull gesture start", () => {
    const ref = createRef<ClothPullRefreshRef>();
    const { container } = render(
      <ClothPullRefresh ref={ref} disabled>
        <div>Disabled</div>
      </ClothPullRefresh>,
    );

    const root = container.firstElementChild as HTMLElement;
    root.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button: 0,
        pointerId: 1,
        clientX: 50,
        clientY: 10,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointermove", { bubbles: true, pointerId: 1, clientX: 50, clientY: 160 }),
    );
    window.dispatchEvent(
      new PointerEvent("pointerup", { bubbles: true, pointerId: 1, clientX: 50, clientY: 160 }),
    );

    expect(ref.current?.getState()).toBe("idle");
  });
});
