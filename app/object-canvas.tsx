"use client";

import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from "react";
import { useEffect, useRef, useState } from "react";

const MIN_ZOOM = .1;
const DEFAULT_ZOOM = 1;
const MAX_ZOOM = 2.5;

const objects = [
  { image: "/objects/trail-shoe.png", alt: "Black technical trail running shoe", name: "Nike ACG Zegama", brand: "Nike", days: 20, x: -470, y: -245, size: 215, rotate: -2 },
  { image: "/objects/sony-alpha.png", alt: "Black Sony Alpha mirrorless camera", name: "Sony FX5", brand: "Sony", days: 552, x: -85, y: -305, size: 190, rotate: 1 },
  { image: "/objects/playstation-5.png", alt: "White PlayStation 5 and controller", name: "PS5", brand: "Sony", days: 66, x: 350, y: -235, size: 185, rotate: -1 },
  { image: "/objects/moonswatch.png", alt: "White Omega and Swatch Moonphase wristwatch", name: "MoonSwatch Omega", brand: "Omega", days: 174, x: -310, y: 25, size: 168, rotate: 2 },
  { image: "/objects/tp-7.png", alt: "Black Teenage Engineering TP-7 field recorder", name: "TP-7 Black", brand: "Teenage Engineering", days: 180, x: 65, y: -35, size: 180, rotate: -1 },
  { image: "/objects/bunny-iem.png", alt: "Transparent Bunny in-ear monitor", name: "TANCHJIM Bunny", brand: "Bunny", days: 4, x: 455, y: 75, size: 155, rotate: 2 },
  { image: "/objects/ray-ban-meta.png", alt: "Transparent Ray-Ban Meta smart glasses", name: "Wayfarer (Gen 2)", brand: "Ray-Ban Meta", days: 55, x: -465, y: 315, size: 260, rotate: -2 },
  { image: "/objects/action-camera.png", alt: "Black compact action camera", name: "DJI Osmo Action 6", brand: "DJI", days: 75, x: -35, y: 265, size: 178, rotate: 1 },
  { image: "/objects/headphones.png", alt: "Silver over-ear headphones", name: "Headphone (1)", brand: "Nothing", days: 27, x: 355, y: 345, size: 205, rotate: -1 },
  { image: "/objects/3d-printer.png", alt: "Bambu Lab 3D printer with multicolor filament system", name: "Bambu Lab H2D AMS Combo", brand: "Bambu Lab", days: 360, x: 585, y: -285, size: 215, rotate: 1 },
  { image: "/objects/woven-band.png", alt: "Grey and orange woven wearable band", name: "Google Fitbit", brand: "Fitbit", days: 27, x: -580, y: 70, size: 155, rotate: -4 },
  { image: "/objects/vr-headset.png", alt: "Transparent mixed-reality headset with black strap", name: "Bigscreen Beyond 2", brand: "Bigscreen", days: 123, x: -765, y: -235, size: 220, rotate: 3 },
  { image: "/objects/ultrahuman-ring.png", alt: "Black Ultrahuman smart ring", name: "Diesel Ultrahuman Ring", brand: "Ultrahuman", days: 53, x: 750, y: 15, size: 145, rotate: -3 },
  { image: "/objects/vision-pro.png", alt: "Apple Vision Pro spatial computer", name: "Apple Vision Pro", brand: "Apple", days: 444, x: -700, y: 475, size: 225, rotate: -2 },
  { image: "/objects/marshall-speaker.png", alt: "Black Marshall wireless speaker", name: "Acton III", brand: "Marshall", days: 34, x: 710, y: 380, size: 205, rotate: 2 },
];

type ObjectStyle = CSSProperties & {
  "--x": string;
  "--y": string;
  "--size": string;
  "--rotate": string;
};

export function ObjectCanvas() {
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [isDragging, setIsDragging] = useState(false);
  const [minimumFeedback, setMinimumFeedback] = useState(false);
  const drag = useRef({ pointerX: 0, pointerY: 0, panX: 0, panY: 0 });
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    };
  }, []);

  const updatePan = (nextPan: { x: number; y: number }) => {
    panRef.current = nextPan;
    setPan(nextPan);
  };

  const showMinimumFeedback = () => {
    setMinimumFeedback(true);
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setMinimumFeedback(false), 900);
  };

  const zoomAroundPoint = (nextZoom: number, anchorX = 0, anchorY = 0) => {
    const currentZoom = zoomRef.current;
    const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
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
    updatePan({ x: 0, y: 0 });
    zoomRef.current = DEFAULT_ZOOM;
    setZoom(DEFAULT_ZOOM);
  };

  const startDragging = (event: ReactPointerEvent<HTMLElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      panX: panRef.current.x,
      panY: panRef.current.y,
    };
    setIsDragging(true);
  };

  const moveCanvas = (event: ReactPointerEvent<HTMLElement>) => {
    if (!isDragging) return;
    updatePan({
      x: drag.current.panX + event.clientX - drag.current.pointerX,
      y: drag.current.panY + event.clientY - drag.current.pointerY,
    });
  };

  const stopDragging = () => setIsDragging(false);

  const zoomCanvas = (event: ReactWheelEvent<HTMLElement>) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const anchorX = event.clientX - rect.left - rect.width / 2;
    const anchorY = event.clientY - rect.top - rect.height / 2;
    const nextZoom = zoomRef.current * Math.exp(-event.deltaY * .0015);

    if (nextZoom < MIN_ZOOM) showMinimumFeedback();
    zoomAroundPoint(nextZoom, anchorX, anchorY);
  };

  const moveWithKeyboard = (event: ReactKeyboardEvent<HTMLElement>) => {
    const distance = event.shiftKey ? 120 : 48;
    const moves: Record<string, { x: number; y: number }> = {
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
    updatePan({
      x: panRef.current.x + move.x,
      y: panRef.current.y + move.y,
    });
  };

  return (
    <main
      className={`object-canvas${isDragging ? " is-dragging" : ""}`}
      aria-label="A pannable and zoomable collection of fifteen design objects"
      tabIndex={0}
      onPointerDown={startDragging}
      onPointerMove={moveCanvas}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onWheel={zoomCanvas}
      onDoubleClick={resetView}
      onKeyDown={moveWithKeyboard}
    >
      <div
        className="object-plane"
        style={{ transform: `translate(-50%, -50%) translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})` }}
      >
        {objects.map((object, index) => {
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
              key={object.image}
              tabIndex={0}
              aria-label={`${object.name}, ${object.brand}, ${object.days} days`}
            >
              <img
                src={object.image}
                alt={object.alt}
                draggable={false}
                loading={index > 5 ? "lazy" : "eager"}
                decoding="async"
              />
              <figcaption
                className={`object-info ${object.y < -120 ? "is-below" : "is-above"}`}
                aria-hidden="true"
              >
                <span className="object-info-name">{object.name}</span>
                <span className="object-info-brand">{object.brand}</span>
                <span className="object-info-time">
                  <strong>{object.days}</strong>
                  <span>days</span>
                </span>
              </figcaption>
            </figure>
          );
        })}
      </div>
      <p className="canvas-hint" aria-hidden="true">drag to explore · scroll to zoom</p>
      <div
        className={`zoom-readout${minimumFeedback ? " is-minimum" : ""}`}
        role="status"
        aria-live="polite"
      >
        <span>{Math.round(zoom * 100)}%</span>
        {minimumFeedback ? <span className="zoom-limit">minimum</span> : null}
      </div>
    </main>
  );
}
