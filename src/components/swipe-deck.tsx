import { useEffect, useRef, useState, type CSSProperties, type TouchEventHandler } from "react";

type Axis = "none" | "x" | "y";

export function useSmoothSwipe({
  itemKey,
  canPrev,
  canNext,
  onPrev,
  onNext,
  disabled = false,
  scrollTopOnChange = false,
}: {
  itemKey: string | number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  disabled?: boolean;
  scrollTopOnChange?: boolean;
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

  const onTouchStart: TouchEventHandler<HTMLElement> = (e) => {
    if (disabled || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (!t) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    gesture.current = { x: t.clientX, y: t.clientY, t: Date.now(), axis: "none" };
    setDragging(true);
  };

  const onTouchMove: TouchEventHandler<HTMLElement> = (e) => {
    const g = gesture.current;
    const t = e.touches[0];
    if (!g || !t || disabled) return;

    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;

    if (g.axis === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.axis = Math.abs(dx) > Math.abs(dy) * 1.05 ? "x" : "y";
    }

    if (g.axis !== "x") return;

    const blocked = (dx > 0 && !canPrev) || (dx < 0 && !canNext);
    const visualDx = blocked
      ? dx * 0.22
      : Math.max(-170, Math.min(170, dx * 0.72));
    setDragX(visualDx);
    setOpacity(blocked ? 1 : Math.max(0.45, 1 - Math.abs(visualDx) / 320));
  };

  const resetSpring = () => {
    setDragging(false);
    setDragX(0);
    setOpacity(1);
  };

  const onTouchEnd: TouchEventHandler<HTMLElement> = (e) => {
    const g = gesture.current;
    const t = e.changedTouches[0];
    gesture.current = null;
    if (!g || !t || g.axis !== "x" || disabled) {
      resetSpring();
      return;
    }

    const dx = t.clientX - g.x;
    const dt = Date.now() - g.t;
    const triggered = Math.abs(dx) > 54 || (dt < 260 && Math.abs(dx) > 28);

    if (triggered && dx < 0 && canNext) {
      setDragging(false);
      setDragX(-96);
      setOpacity(0.18);
      enterDir.current = 1;
      timerRef.current = window.setTimeout(() => {
        onNext();
      }, 110);
      return;
    }

    if (triggered && dx > 0 && canPrev) {
      setDragging(false);
      setDragX(96);
      setOpacity(0.18);
      enterDir.current = -1;
      timerRef.current = window.setTimeout(() => {
        onPrev();
      }, 110);
      return;
    }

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
    bind: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: () => {
        gesture.current = null;
        resetSpring();
      },
    },
    style,
  };
}
