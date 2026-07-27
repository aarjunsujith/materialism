"use client";

import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { OBJECTS, type CanvasObject } from "./object-data";

const MIN_ZOOM = .1;
const DEFAULT_ZOOM = 1;
const MAX_ZOOM = 2.5;
const TOOLTIP_WIDTH = 182;
const TOOLTIP_HEIGHT = 112;

type Point = { x: number; y: number };
type TooltipPosition = { left: number; top: number };
type ObjectStyle = CSSProperties & {
  "--x": string;
  "--y": string;
  "--size": string;
  "--rotate": string;
  "--layer": number;
};

type ObjectCanvasProps = {
  objects?: CanvasObject[];
  editable?: boolean;
  storageKey?: string;
  selectedId?: string | null;
  onSelect?: (object: CanvasObject | null) => void;
  onObjectChange?: (object: CanvasObject) => void;
  onViewportChange?: (view: { pan: Point; zoom: number }) => void;
  onLoadProgress?: (progress: number) => void;
};

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value));
const distanceBetween = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function ObjectCanvas({
  objects = OBJECTS,
  editable = false,
  storageKey = "materialism.canvas.view.v2",
  selectedId = null,
  onSelect,
  onObjectChange,
  onViewportChange,
  onLoadProgress,
}: ObjectCanvasProps) {
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [viewport, setViewport] = useState({ width: 2400, height: 1600 });
  const [isDragging, setIsDragging] = useState(false);
  const [minimumFeedback, setMinimumFeedback] = useState(false);
  const [activeObject, setActiveObject] = useState<CanvasObject | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<TooltipPosition>({ left: 12, top: 12 });
  const [loadedImages, setLoadedImages] = useState(new Set<string>());

  const anchorRef = useRef<HTMLElement | null>(null);
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  const pointers = useRef(new Map<number, Point>());
  const dragStart = useRef({ pointerX: 0, pointerY: 0, panX: 0, panY: 0 });
  const objectDrag = useRef<{ id: string; pointerX: number; pointerY: number; x: number; y: number } | null>(null);
  const lastPointer = useRef({ x: 0, y: 0, time: 0 });
  const velocity = useRef<Point>({ x: 0, y: 0 });
  const pinch = useRef<{ distance: number; center: Point } | null>(null);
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
    updatePan({ x: anchorX - worldX * clampedZoom, y: anchorY - worldY * clampedZoom });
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
    if (!element?.isConnected) return;
    const rect = element.getBoundingClientRect();
    const padding = 10;
    const gap = 4;
    const left = clamp(rect.left + rect.width / 2 - TOOLTIP_WIDTH / 2, padding, window.innerWidth - TOOLTIP_WIDTH - padding);
    const top = clamp(
      rect.top >= TOOLTIP_HEIGHT + gap + padding ? rect.top - TOOLTIP_HEIGHT - gap : rect.bottom + gap,
      padding,
      window.innerHeight - TOOLTIP_HEIGHT - padding,
    );
    setTooltipPosition({ left, top });
  };
  const showObjectInfo = (object: CanvasObject, element: HTMLElement) => {
    if (objectDrag.current) return;
    anchorRef.current = element;
    setActiveObject(object);
    positionTooltip(element);
  };

  useEffect(() => {
    const updateViewport = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    updateViewport();
    window.addEventListener("resize", updateViewport);
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const view = JSON.parse(saved) as { pan?: Point; zoom?: number };
        if (Number.isFinite(view.pan?.x) && Number.isFinite(view.pan?.y) && Number.isFinite(view.zoom)) {
          const restoredPan = { x: view.pan!.x, y: view.pan!.y };
          const restoredZoom = clamp(view.zoom!, MIN_ZOOM, MAX_ZOOM);
          panRef.current = restoredPan;
          zoomRef.current = restoredZoom;
          requestAnimationFrame(() => {
            setPan(restoredPan);
            setZoom(restoredZoom);
          });
        }
      }
    } catch { localStorage.removeItem(storageKey); }
    hydrated.current = true;
    return () => {
      window.removeEventListener("resize", updateViewport);
      cancelMomentum();
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    };
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated.current) return;
    const timer = setTimeout(() => {
      try { localStorage.setItem(storageKey, JSON.stringify({ pan, zoom })); } catch { /* preference only */ }
    }, 160);
    onViewportChange?.({ pan, zoom });
    return () => clearTimeout(timer);
  }, [pan, zoom, storageKey, onViewportChange]);

  useEffect(() => {
    onLoadProgress?.(objects.length ? Math.round(loadedImages.size / objects.length * 100) : 100);
  }, [loadedImages, objects.length, onLoadProgress]);

  useLayoutEffect(() => {
    if (!activeObject) return;
    const frame = requestAnimationFrame(() => positionTooltip());
    return () => cancelAnimationFrame(frame);
  }, [activeObject, pan, zoom, viewport]);

  const startMomentum = () => {
    cancelMomentum();
    const animate = () => {
      velocity.current = { x: velocity.current.x * .91, y: velocity.current.y * .91 };
      if (Math.hypot(velocity.current.x, velocity.current.y) < .08) return;
      updatePan({ x: panRef.current.x + velocity.current.x * 16, y: panRef.current.y + velocity.current.y * 16 });
      momentumFrame.current = requestAnimationFrame(animate);
    };
    momentumFrame.current = requestAnimationFrame(animate);
  };

  const startDragging = (event: ReactPointerEvent<HTMLElement>) => {
    if (objectDrag.current) return;
    cancelMomentum();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setActiveObject(null);
    velocity.current = { x: 0, y: 0 };
    if (pointers.current.size === 1) {
      dragStart.current = { pointerX: event.clientX, pointerY: event.clientY, panX: panRef.current.x, panY: panRef.current.y };
      lastPointer.current = { x: event.clientX, y: event.clientY, time: performance.now() };
      setIsDragging(true);
    } else if (pointers.current.size === 2) {
      const [first, second] = Array.from(pointers.current.values());
      pinch.current = { distance: distanceBetween(first, second), center: midpoint(first, second) };
    }
  };
  const moveCanvas = (event: ReactPointerEvent<HTMLElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size >= 2) {
      const [first, second] = Array.from(pointers.current.values());
      const nextDistance = distanceBetween(first, second);
      const nextCenter = midpoint(first, second);
      if (pinch.current?.distance) {
        updatePan({ x: panRef.current.x + nextCenter.x - pinch.current.center.x, y: panRef.current.y + nextCenter.y - pinch.current.center.y });
        const rect = event.currentTarget.getBoundingClientRect();
        zoomAroundPoint(zoomRef.current * nextDistance / pinch.current.distance, nextCenter.x - rect.left - rect.width / 2, nextCenter.y - rect.top - rect.height / 2);
      }
      pinch.current = { distance: nextDistance, center: nextCenter };
      return;
    }
    const nextPan = { x: dragStart.current.panX + event.clientX - dragStart.current.pointerX, y: dragStart.current.panY + event.clientY - dragStart.current.pointerY };
    const now = performance.now();
    const elapsed = Math.max(8, now - lastPointer.current.time);
    velocity.current = { x: (event.clientX - lastPointer.current.x) / elapsed, y: (event.clientY - lastPointer.current.y) / elapsed };
    lastPointer.current = { x: event.clientX, y: event.clientY, time: now };
    updatePan(nextPan);
  };
  const stopDragging = (event: ReactPointerEvent<HTMLElement>) => {
    pointers.current.delete(event.pointerId);
    if (!pointers.current.size) {
      pinch.current = null;
      setIsDragging(false);
      startMomentum();
    }
  };
  const zoomCanvas = (event: ReactWheelEvent<HTMLElement>) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const nextZoom = zoomRef.current * Math.exp(-event.deltaY * .0015);
    if (nextZoom < MIN_ZOOM) showMinimumFeedback();
    zoomAroundPoint(nextZoom, event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
  };
  const moveWithKeyboard = (event: ReactKeyboardEvent<HTMLElement>) => {
    const distance = event.shiftKey ? 120 : 48;
    const moves: Record<string, Point> = { ArrowLeft: { x: distance, y: 0 }, ArrowRight: { x: -distance, y: 0 }, ArrowUp: { x: 0, y: distance }, ArrowDown: { x: 0, y: -distance } };
    if (event.key === "Home") { event.preventDefault(); resetView(); return; }
    if (event.key === "+" || event.key === "=") { event.preventDefault(); zoomAroundPoint(zoomRef.current * 1.15); return; }
    if (event.key === "-" || event.key === "_") { event.preventDefault(); zoomAroundPoint(zoomRef.current / 1.15); return; }
    if (moves[event.key]) { event.preventDefault(); updatePan({ x: panRef.current.x + moves[event.key].x, y: panRef.current.y + moves[event.key].y }); }
  };

  const visibleObjects = useMemo(() => objects.filter((object) => {
    const margin = 420;
    const screenX = object.x * zoom + pan.x;
    const screenY = object.y * zoom + pan.y;
    const radius = object.size * zoom / 2;
    return Math.abs(screenX) <= viewport.width / 2 + radius + margin && Math.abs(screenY) <= viewport.height / 2 + radius + margin;
  }), [objects, pan, viewport, zoom]);

  const beginObjectDrag = (event: ReactPointerEvent<HTMLElement>, object: CanvasObject) => {
    if (!editable) return;
    event.preventDefault();
    event.stopPropagation();
    cancelMomentum();
    event.currentTarget.setPointerCapture(event.pointerId);
    objectDrag.current = { id: object.id, pointerX: event.clientX, pointerY: event.clientY, x: object.x, y: object.y };
    onSelect?.(object);
    setActiveObject(null);
  };
  const moveObject = (event: ReactPointerEvent<HTMLElement>, object: CanvasObject) => {
    const drag = objectDrag.current;
    if (!editable || !drag || drag.id !== object.id) return;
    event.stopPropagation();
    onObjectChange?.({ ...object, x: drag.x + (event.clientX - drag.pointerX) / zoomRef.current, y: drag.y + (event.clientY - drag.pointerY) / zoomRef.current });
  };
  const endObjectDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if (!objectDrag.current) return;
    event.stopPropagation();
    objectDrag.current = null;
  };

  return (
    <main
      className={`object-canvas${isDragging ? " is-dragging" : ""}${editable ? " is-editable" : ""}`}
      aria-label={`A pannable and zoomable collection of ${objects.length} design objects`}
      tabIndex={0}
      onPointerDown={startDragging}
      onPointerMove={moveCanvas}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onWheel={zoomCanvas}
      onDoubleClick={resetView}
      onKeyDown={moveWithKeyboard}
      onClick={() => { setActiveObject(null); onSelect?.(null); }}
    >
      <div className="object-plane" style={{ transform: `translate(-50%, -50%) translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})` }}>
        {visibleObjects.map((object, index) => {
          const style: ObjectStyle = { "--x": `${object.x}px`, "--y": `${object.y}px`, "--size": `${object.size}px`, "--rotate": `${object.rotate}deg`, "--layer": object.zIndex ?? 1 };
          return (
            <figure
              className={`object-tile${selectedId === object.id ? " is-selected" : ""}`}
              style={style}
              key={object.id}
              tabIndex={0}
              aria-label={`${object.name}, ${object.brand}, ${object.days} days${editable ? ". Drag to move" : ""}`}
              onPointerDown={(event) => beginObjectDrag(event, object)}
              onPointerMove={(event) => moveObject(event, object)}
              onPointerUp={endObjectDrag}
              onPointerCancel={endObjectDrag}
              onPointerEnter={(event) => showObjectInfo(object, event.currentTarget)}
              onPointerLeave={() => setActiveObject((current) => current?.id === object.id ? null : current)}
              onFocus={(event) => showObjectInfo(object, event.currentTarget)}
              onBlur={() => setActiveObject(null)}
              onClick={(event) => { event.stopPropagation(); onSelect?.(object); }}
            >
              <span className="object-placeholder" aria-hidden="true" />
              <img
                src={object.image}
                alt={object.alt}
                draggable={false}
                loading={index > 5 ? "lazy" : "eager"}
                decoding="async"
                onLoad={() => setLoadedImages((current) => new Set(current).add(object.id))}
                onError={() => setLoadedImages((current) => new Set(current).add(object.id))}
              />
            </figure>
          );
        })}
      </div>

      {activeObject ? (
        <aside className="object-info is-visible" style={{ left: tooltipPosition.left, top: tooltipPosition.top }} aria-hidden="true">
          <span className="object-info-name">{activeObject.name}</span>
          <span className="object-info-brand">{activeObject.brand}</span>
          <span className="object-info-time"><strong>{activeObject.days}</strong><span>days</span></span>
        </aside>
      ) : null}

      <p className="canvas-hint" aria-hidden="true">{editable ? "drag objects to arrange · drag space to explore" : "drag to explore · scroll or pinch to zoom"}</p>
      <button className={`zoom-readout${minimumFeedback ? " is-minimum" : ""}`} type="button" aria-label={`Reset canvas view. Current zoom ${Math.round(zoom * 100)} percent`} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); resetView(); }}>
        <span>{Math.round(zoom * 100)}%</span>
        {minimumFeedback ? <span className="zoom-limit">minimum</span> : null}
      </button>
    </main>
  );
}
