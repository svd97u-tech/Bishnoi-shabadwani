import { useEffect, useRef, useState, type CSSProperties, type TouchEventHandler } from "react";

type Axis = "none" | "x" | "y";
type TouchPoint = { clientX: number; clientY: number };
type TouchPointList = { length: number; [index: number]: TouchPoint | undefined };

export function useSmoothSwipe({
  itemKey,
  canPrev,
  canNext,
  onPrev,
  onNext,
  disabled = false,
  scrollTopOnChange = false,
  fullScreen = false,
}: {
  itemKey: string | number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  disabled?: boolean;
  scrollTopOnChange?: boolean;
  fullScreen?: boolean;
}) {
  const gesture = useRef<{
    x: number;
    y: number;
    t: number;
    axis: Axis;
  } | null>(null);
  const enterDir = useRef<1 | -1 | 0>(0);
  const timerRef = useRef<number | null>(null);

  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [opacity, setOpacity] = useState(1);

  const stateRef = useRef({ canPrev, canNext, onPrev, onNext, disabled });
  stateRef.current = { canPrev, canNext, onPrev, onNext, disabled };

  useEffect(() => {
    const dir = enterDir.current;
    if (dir === 0) {
      setDragX(0);
      setOpacity(1);
      setDragging(false);
      return;
    }
    enterDir.current = 0;
    setDragging(true);
    setDragX(dir * 42);
    setOpacity(0.25);

    if (scrollTopOnChange && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setDragging(false);
        setDragX(0);
        setOpacity(1);
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [itemKey, scrollTopOnChange]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const resetSpring = () => {
    setDragging(false);
    setDragX(0);
    setOpacity(1);
  };

  const handleStart = (touches: TouchPointList, target: EventTarget | null) => {
    if (stateRef.current.disabled || touches.length !== 1) return;
    if (
      target instanceof HTMLElement &&
      target.closest('input, textarea, select, [role="slider"], [data-no-swipe]')
    ) {
      return;
    }
    const t = touches[0];
    if (!t) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    gesture.current = { x: t.clientX, y: t.clientY, t: Date.now(), axis: "none" };
  };

  const handleMove = (touches: TouchPointList) => {
    const g = gesture.current;
    const t = touches[0];
    const { canPrev: prevOk, canNext: nextOk, disabled: isOff } = stateRef.current;
    if (!g || !t || isOff) return;

    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;

    if (g.axis === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.axis = Math.abs(dx) > Math.abs(dy) * 1.05 ? "x" : "y";
    }

    if (g.axis !== "x") return;

    setDragging(true);

    const blocked = (dx > 0 && !prevOk) || (dx < 0 && !nextOk);
    const visualDx = blocked
      ? dx * 0.22
      : Math.max(-170, Math.min(170, dx * 0.72));
    setDragX(visualDx);
    setOpacity(blocked ? 1 : Math.max(0.45, 1 - Math.abs(visualDx) / 320));
  };

  const handleEnd = (changedTouches: TouchPointList) => {
    const g = gesture.current;
    const t = changedTouches[0];
    gesture.current = null;
    const { canPrev: prevOk, canNext: nextOk, onPrev: goPrev, onNext: goNext, disabled: isOff } =
      stateRef.current;

    if (!g || !t || g.axis !== "x" || isOff) {
      resetSpring();
      return;
    }

    const dx = t.clientX - g.x;
    const dt = Date.now() - g.t;
    const triggered = Math.abs(dx) > 54 || (dt < 260 && Math.abs(dx) > 28);

    if (triggered && dx < 0 && nextOk) {
      setDragging(false);
      setDragX(-96);
      setOpacity(0.18);
      enterDir.current = 1;
      timerRef.current = window.setTimeout(() => {
        goNext();
      }, 110);
      return;
    }

    if (triggered && dx > 0 && prevOk) {
      setDragging(false);
      setDragX(96);
      setOpacity(0.18);
      enterDir.current = -1;
      timerRef.current = window.setTimeout(() => {
        goPrev();
      }, 110);
      return;
    }

    resetSpring();
  };

  useEffect(() => {
    if (!fullScreen || typeof window === "undefined") return;
    const onWinTouchStart = (e: TouchEvent) => handleStart(e.touches, e.target);
    const onWinTouchMove = (e: TouchEvent) => handleMove(e.touches);
    const onWinTouchEnd = (e: TouchEvent) => handleEnd(e.changedTouches);
    const onWinTouchCancel = () => {
      gesture.current = null;
      resetSpring();
    };

    window.addEventListener("touchstart", onWinTouchStart, { passive: true });
    window.addEventListener("touchmove", onWinTouchMove, { passive: true });
    window.addEventListener("touchend", onWinTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onWinTouchCancel, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onWinTouchStart);
      window.removeEventListener("touchmove", onWinTouchMove);
      window.removeEventListener("touchend", onWinTouchEnd);
      window.removeEventListener("touchcancel", onWinTouchCancel);
    };
  }, [fullScreen]);

  const onTouchStart: TouchEventHandler<HTMLElement> = (e) => {
    if (fullScreen) return;
    handleStart(e.touches, e.target);
  };

  const onTouchMove: TouchEventHandler<HTMLElement> = (e) => {
    if (fullScreen) return;
    handleMove(e.touches);
  };

  const onTouchEnd: TouchEventHandler<HTMLElement> = (e) => {
    if (fullScreen) return;
    handleEnd(e.changedTouches);
  };

  const onTouchCancel: TouchEventHandler<HTMLElement> = () => {
    if (fullScreen) return;
    gesture.current = null;
    resetSpring();
  };

  const style: CSSProperties = {
    transform: dragX !== 0 ? `translate3d(${dragX}px, 0, 0)` : undefined,
    opacity,
    transition: dragging
      ? "none"
      : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out",
    willChange: dragging || dragX !== 0 ? "transform, opacity" : undefined,
  };

  return {
    bind: fullScreen
      ? {}
      : {
          onTouchStart,
          onTouchMove,
          onTouchEnd,
          onTouchCancel,
        },
    style,
  };
}
