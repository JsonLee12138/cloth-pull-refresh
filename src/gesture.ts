export interface GestureCallbacks {
  onStart(): boolean;
  onMove(rawDy: number): void;
  onEnd(): void;
  canStart(): boolean;
  getScrollTop?: () => number;
}

/**
 * Unified Touch + Mouse/Pointer downward pull gesture detector.
 * Only captures the gesture when `scrollElement.scrollTop <= 0` and dragging downward.
 */
export class PullGestureController {
  private readonly target: HTMLElement;
  private readonly callbacks: GestureCallbacks;

  private activePointerId: number | null = null;
  private startX = 0;
  private startY = 0;
  private engaged = false;
  private rejected = false;
  private touchActive = false;

  constructor(target: HTMLElement, callbacks: GestureCallbacks) {
    this.target = target;
    this.callbacks = callbacks;
    this.bind();
  }

  private bind(): void {
    this.target.addEventListener("touchstart", this.handleTouchStart, {
      passive: true,
    });
    this.target.addEventListener("touchmove", this.handleTouchMove, {
      passive: false,
    });
    this.target.addEventListener("touchend", this.handleTouchEnd, {
      passive: true,
    });
    this.target.addEventListener("touchcancel", this.handleTouchEnd, {
      passive: true,
    });

    this.target.addEventListener("pointerdown", this.handlePointerDown);
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerUp);
  }

  private handleTouchStart = (e: TouchEvent): void => {
    if (e.touches.length !== 1) return;
    this.touchActive = true;
    const t = e.touches[0];
    this.beginCandidate(t.clientX, t.clientY);
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (!this.touchActive || e.touches.length !== 1) return;
    const t = e.touches[0];
    const captured = this.updateCandidate(t.clientX, t.clientY);
    if (captured && e.cancelable) {
      e.preventDefault();
    }
  };

  private handleTouchEnd = (): void => {
    if (!this.touchActive) return;
    this.touchActive = false;
    this.endCandidate();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.touchActive || e.pointerType === "touch") return;
    if (e.button !== 0) return;
    this.activePointerId = e.pointerId;
    this.beginCandidate(e.clientX, e.clientY);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    this.updateCandidate(e.clientX, e.clientY);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    this.activePointerId = null;
    this.endCandidate();
  };

  private beginCandidate(x: number, y: number): void {
    this.startX = x;
    this.startY = y;
    this.engaged = false;
    this.rejected = false;
  }

  private updateCandidate(x: number, y: number): boolean {
    if (this.rejected) return false;

    const dx = x - this.startX;
    const dy = y - this.startY;

    if (!this.engaged) {
      if (Math.abs(dy) < 5 && Math.abs(dx) < 5) {
        return false;
      }
      // Reject upward scroll, horizontal swipe, scrolled list, or busy state
      const scrollTop = this.callbacks.getScrollTop
        ? this.callbacks.getScrollTop()
        : this.target.scrollTop;
      if (
        dy <= 0 ||
        Math.abs(dx) > Math.abs(dy) * 1.15 ||
        scrollTop > 1 ||
        !this.callbacks.canStart() ||
        !this.callbacks.onStart()
      ) {
        this.rejected = true;
        return false;
      }
      this.engaged = true;
      this.startY = y;
      return true;
    }

    this.callbacks.onMove(Math.max(0, y - this.startY));
    return true;
  }

  private endCandidate(): void {
    if (this.engaged) {
      this.engaged = false;
      this.callbacks.onEnd();
    }
    this.rejected = false;
  }

  destroy(): void {
    this.target.removeEventListener("touchstart", this.handleTouchStart);
    this.target.removeEventListener("touchmove", this.handleTouchMove);
    this.target.removeEventListener("touchend", this.handleTouchEnd);
    this.target.removeEventListener("touchcancel", this.handleTouchEnd);

    this.target.removeEventListener("pointerdown", this.handlePointerDown);
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerUp);
  }
}
