"use client";

import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { OBJECTS, type CanvasObject } from "./object-data";

const MIN_ZOOM = .1;
const DEFAULT_ZOOM = 1;
const MAX_ZOOM = 2.5;
const VIEW_STORAGE_KEY = "materialism.canvas.view.v1";
const TOOLTIP_WIDTH = 182;
const TOOLTIP_HEIGHT = 112;

type Point = { x: number; y: number };
type TooltipPosition = { left: number; top: number };
type ObjectStyle = CSSProperties & {
  "--x": string;
  "--y": string;
  "--size": string;
  "--rotate": string;
};

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value));

const distanceBetween = (first: Point, second: Point) =>
  Math.hypot(second.x - first.x, second.y - first.y);

const midpoint = (first: Point, second: Point): Point => ({
  x: (first.x + second.x) / 2,
  y: (first.y + second.y) / 2,
});

export function ObjectCanvas() {
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [viewport, setViewport] = useState({ width: 2400, height: 1600 });
  const [isDragging, setIsDragging] = useState(false);
  const [minimumFeedback, setMinimumFeedback] = useState(false);
  const [activeObject, setActiveObject] = useState<CanvasObject | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<TooltipPosition>({ left: 12, top: 12 });

  const canvasRef = useRef<HTMLElement | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  const pointers = useRef(new Map<number, Point>());
  const dragStart = useRef({ pointerX: 0, pointerY: 0, panX: 0, panY: 0 });
  const lastPointer = useRef({ x: 0, y: 0, time: 0 });
  const velocity = useRef<Point>({ x: 0, y: 0 });
  const pinch = useRef<{ distance: number; center: Point } | null>(null);
  const dragMoved = useRef(false);
  const momentumFrame = useRef<number | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydrated = useRef(false);

  const updatePan = (nextPan: Point) => {
    panRef.current = nextPan;
    setPan(nextPan);
  };

  const cancelMomentum = () => {
    if (momentumFrame.current !== null) cancelAnimationFrame(momentumFrame.current);
    momentumFrame.current = null;
  };

  const showMinimumFeedback = () => {
    setMinimumFeedback(true);
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setMinimumFeedback(false), 900);
  };

  const zoomAroundPoint = (nextZoom: number, anchorX = 0, anchorY = 0) => {
    const currentZoom = zoomRef.current;
    const clampedZoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
    const currentPan = panRef.current;
    const worldX = (anchorX - currentPan.x) / currentZoom;
    const worldY = (anchorY - currentPan.y) / currentZoom;

    updatePan({
      x: anchorX - worldX * clampedZoom,
      y: anchorY - worldY * clampedZoom,
    });
    zoomRef.current = clampedZoom;
    setZoom(clampedZoom);
  };

  const resetView = () => {
    cancelMomentum();
    updatePan({ x: 0, y: 0 });
    zoomRef.current = DEFAULT_ZOOM;
    setZoom(DEFAULT_ZOOM);
  };

  const positionTooltip = (element = anchorRef.current) => {
    if (!element) return;
    if (!element.isConnected) {
      anchorRef.current = null;
      setActiveObject(null);
      return;
    }
    const rect = element.getBoundingClientRect();
    const padding = 10;
    const gap = 4;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const centeredLeft = rect.left + rect.width / 2 - TOOLTIP_WIDTH / 2;
    const left = clamp(centeredLeft, padding, viewportWidth - TOOLTIP_WIDTH - padding);
    const fitsAbove = rect.top >= TOOLTIP_HEIGHT + gap + padding;
    const preferredTop = fitsAbove
      ? rect.top - TOOLTIP_HEIGHT - gap
      : rect.bottom + gap;
    const top = clamp(preferredTop, padding, viewportHeight - TOOLTIP_HEIGHT - padding);
    setTooltipPosition({ left, top });
  };

  const showObjectInfo = (object: CanvasObject, element: HTMLElement) => {
    anchorRef.current = element;
    setActiveObject(object);
    positionTooltip(element);
  };

  const hideObjectInfo = (id: string) => {
    setActiveObject((current) => current?.id === id ? null : current);
  };

  const startMomentum = () => {
    cancelMomentum();
    const animate = () => {
      velocity.current = {
        x: velocity.current.x * .91,
        y: velocity.current.y * .91,
      };
      if (Math.hypot(velocity.current.x, velocity.current.y) < .08) {
        momentumFrame.current = null;
        return;
      }
      updatePan({
        x: panRef.current.x + velocity.current.x * 16,
        y: panRef.current.y + velocity.current.y * 16,
      });
      momentumFrame.current = requestAnimationFrame(animate);
    };
    momentumFrame.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    const updateViewport = () => setViewport({
      width: window.innerWidth,
      height: window.innerHeight,
    });
    updateViewport();
    window.addEventListener("resize", updateViewport);

    try {
      const saved = window.localStorage.getItem(VIEW_STORAGE_KEY);
      if (saved) {
        const view = JSON.parse(saved) as { pan?: Point; zoom?: number };
        if (
          Number.isFinite(view.pan?.x) &&
          Number.isFinite(view.pan?.y) &&
          Number.isFinite(view.zoom)
        ) {
          const restoredPan = { x: view.pan!.x, y: view.pan!.y };
          const restoredZoom = clamp(view.zoom!, MIN_ZOOM, MAX_ZOOM);
          panRef.current = restoredPan;
          zoomRef.current = restoredZoom;
          setPan(restoredPan);
          setZoom(restoredZoom);
        }
      }
    } catch {
      window.localStorage.removeItem(VIEW_STORAGE_KEY);
    }
    hydrated.current = true;

    return () => {
      window.removeEventListener("resize", updateViewport);
      cancelMomentum();
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    const saveTimer = setTimeout(() => {
      try {
        window.localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify({ pan, zoom }));
      } catch {
        // The canvas remains fully usable when browser storage is unavailable.
      }
    }, 160);
    return () => clearTimeout(saveTimer);
  }, [pan, zoom]);

  useLayoutEffect(() => {
    if (!activeObject) return;
    const frame = requestAnimationFrame(() => positionTooltip());
    return () => cancelAnimationFrame(frame);
  }, [activeObject, pan, zoom, viewport]);

  const startDragging = (event: ReactPointerEvent<HTMLElement>) => {
    cancelMomentum();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setActiveObject(null);
    dragMoved.current = false;
    velocity.current = { x: 0, y: 0 };

    if (pointers.current.size === 1) {
      dragStart.current = {
        pointerX: event.clientX,
        pointerY: event.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      lastPointer.current = { x: event.clientX, y: event.clientY, time: performance.now() };
      setIsDragging(true);
      return;
    }

    if (pointers.current.size === 2) {
      const [first, second] = Array.from(pointers.current.values());
      pinch.current = {
        distance: distanceBetween(first, second),
        center: midpoint(first, second),
      };
    }
  };

  const moveCanvas = (event: ReactPointerEvent<HTMLElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size >= 2) {
      const [first, second] = Array.from(pointers.current.values());
      const nextDistance = distanceBetween(first, second);
      const nextCenter = midpoint(first, second);
      if (pinch.current && pinch.current.distance > 0) {
        updatePan({
          x: panRef.current.x + nextCenter.x - pinch.current.center.x,
          y: panRef.current.y + nextCenter.y - pinch.current.center.y,
        });
        const rect = event.currentTarget.getBoundingClientRect();
        const anchorX = nextCenter.x - rect.left - rect.width / 2;
        const anchorY = nextCenter.y - rect.top - rect.height / 2;
        const nextZoom = zoomRef.current * nextDistance / pinch.current.distance;
        if (nextZoom < MIN_ZOOM) showMinimumFeedback();
        zoomAroundPoint(nextZoom, anchorX, anchorY);
      }
      pinch.current = { distance: nextDistance, center: nextCenter };
      dragMoved.current = true;
      return;
    }

    const nextPan = {
      x: dragStart.current.panX + event.clientX - dragStart.current.pointerX,
      y: dragStart.current.panY + event.clientY - dragStart.current.pointerY,
    };
    if (Math.hypot(nextPan.x - dragStart.current.panX, nextPan.y - dragStart.current.panY) > 4) {
      dragMoved.current = true;
    }
    const now = performance.now();
    const elapsed = Math.max(8, now - lastPointer.current.time);
    velocity.current = {
      x: (event.clientX - lastPointer.current.x) / elapsed,
      y: (event.clientY - lastPointer.current.y) / elapsed,
    };
    lastPointer.current = { x: event.clientX, y: event.clientY, time: now };
    updatePan(nextPan);
  };

  const stopDragging = (event: ReactPointerEvent<HTMLElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 1) {
      const remaining = Array.from(pointers.current.values())[0];
      dragStart.current = {
        pointerX: remaining.x,
        pointerY: remaining.y,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      pinch.current = null;
      return;
    }
    if (pointers.current.size === 0) {
      pinch.current = null;
      setIsDragging(false);
      if (dragMoved.current) startMomentum();
    }
  };

  const zoomCanvas = (event: ReactWheelEvent<HTMLElement>) => {
    event.preventDefault();
    cancelMomentum();
    const rect = event.currentTarget.getBoundingClientRect();
    const anchorX = event.clientX - rect.left - rect.width / 2;
    const anchorY = event.clientY - rect.top - rect.height / 2;
    const nextZoom = zoomRef.current * Math.exp(-event.deltaY * .0015);
    if (nextZoom < MIN_ZOOM) showMinimumFeedback();
    zoomAroundPoint(nextZoom, anchorX, anchorY);
  };

  const moveWithKeyboard = (event: ReactKeyboardEvent<HTMLElement>) => {
    const distance = event.shiftKey ? 120 : 48;
    const moves: Record<string, Point> = {
      ArrowLeft: { x: distance, y: 0 },
      ArrowRight: { x: -distance, y: 0 },
      ArrowUp: { x: 0, y: distance },
      ArrowDown: { x: 0, y: -distance },
    };

    if (event.key === "Home") {
      event.preventDefault();
      resetView();
      return;
    }
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomAroundPoint(zoomRef.current * 1.15);
      return;
    }
    if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      const nextZoom = zoomRef.current / 1.15;
      if (nextZoom < MIN_ZOOM) showMinimumFeedback();
      zoomAroundPoint(nextZoom);
      return;
    }

    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    updatePan({ x: panRef.current.x + move.x, y: panRef.current.y + move.y });
  };

  const selectObject = (object: CanvasObject, event: ReactMouseEvent<HTMLElement>) => {
    event.stopPropagation();
    if (!dragMoved.current) showObjectInfo(object, event.currentTarget);
  };

  const visibleObjects = OBJECTS.filter((object) => {
    const margin = 420;
    const screenX = object.x * zoom + pan.x;
    const screenY = object.y * zoom + pan.y;
    const radius = object.size * zoom / 2;
    return (
      Math.abs(screenX) <= viewport.width / 2 + radius + margin &&
      Math.abs(screenY) <= viewport.height / 2 + radius + margin
    );
  });

  return (
    <main
      ref={canvasRef}
      className={`object-canvas${isDragging ? " is-dragging" : ""}`}
      aria-label={`A pannable and zoomable collection of ${OBJECTS.length} design objects`}
      tabIndex={0}
      onPointerDown={startDragging}
      onPointerMove={moveCanvas}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onWheel={zoomCanvas}
      onDoubleClick={resetView}
      onKeyDown={moveWithKeyboard}
      onClick={() => setActiveObject(null)}
    >
      <div
        className="object-plane"
        style={{ transform: `translate(-50%, -50%) translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})` }}
      >
        {visibleObjects.map((object, index) => {
          const style: ObjectStyle = {
            "--x": `${object.x}px`,
            "--y": `${object.y}px`,
            "--size": `${object.size}px`,
            "--rotate": `${object.rotate}deg`,
          };
          return (
            <figure
              className="object-tile"
              style={style}
              key={object.id}
              tabIndex={0}
              aria-label={`${object.name}, ${object.brand}, ${object.days} days`}
              onPointerEnter={(event) => showObjectInfo(object, event.currentTarget)}
              onPointerLeave={() => hideObjectInfo(object.id)}
              onFocus={(event) => showObjectInfo(object, event.currentTarget)}
              onBlur={() => hideObjectInfo(object.id)}
              onClick={(event) => selectObject(object, event)}
            >
              <img
                src={object.image}
                alt={object.alt}
                draggable={false}
                loading={index > 4 ? "lazy" : "eager"}
                decoding="async"
              />
            </figure>
          );
        })}
      </div>

      {activeObject ? (
        <aside
          className="object-info is-visible"
          style={{ left: tooltipPosition.left, top: tooltipPosition.top }}
          aria-hidden="true"
        >
          <span className="object-info-name">{activeObject.name}</span>
          <span className="object-info-brand">{activeObject.brand}</span>
          <span className="object-info-time">
            <strong>{activeObject.days}</strong>
            <span>days</span>
          </span>
        </aside>
      ) : null}

      <p className="canvas-hint" aria-hidden="true">drag to explore · scroll or pinch to zoom</p>
      <button
        className={`zoom-readout${minimumFeedback ? " is-minimum" : ""}`}
        type="button"
        aria-label={`Reset canvas view. Current zoom ${Math.round(zoom * 100)} percent`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          resetView();
        }}
      >
        <span>{Math.round(zoom * 100)}%</span>
        {minimumFeedback ? <span className="zoom-limit">minimum</span> : null}
      </button>
    </main>
  );
}
