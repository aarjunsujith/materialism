"use client";

import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useRef, useState } from "react";

const objects = [
  { image: "/objects/trail-shoe.png", alt: "Black technical trail running shoe", x: -470, y: -245, size: 215, rotate: -2 },
  { image: "/objects/sony-alpha.png", alt: "Black Sony Alpha mirrorless camera", x: -85, y: -305, size: 190, rotate: 1 },
  { image: "/objects/playstation-5.png", alt: "White PlayStation 5 and controller", x: 350, y: -235, size: 185, rotate: -1 },
  { image: "/objects/moonswatch.png", alt: "White Omega and Swatch Moonphase wristwatch", x: -310, y: 25, size: 168, rotate: 2 },
  { image: "/objects/tp-7.png", alt: "Black Teenage Engineering TP-7 field recorder", x: 65, y: -35, size: 180, rotate: -1 },
  { image: "/objects/bunny-iem.png", alt: "Transparent Bunny in-ear monitor", x: 455, y: 75, size: 155, rotate: 2 },
  { image: "/objects/ray-ban-meta.png", alt: "Transparent Ray-Ban Meta smart glasses", x: -465, y: 315, size: 260, rotate: -2 },
  { image: "/objects/action-camera.png", alt: "Black compact action camera", x: -35, y: 265, size: 178, rotate: 1 },
  { image: "/objects/headphones.png", alt: "Silver over-ear headphones", x: 355, y: 345, size: 205, rotate: -1 },
  { image: "/objects/3d-printer.png", alt: "Bambu Lab 3D printer with multicolor filament system", x: 585, y: -285, size: 215, rotate: 1 },
  { image: "/objects/woven-band.png", alt: "Grey and orange woven wearable band", x: -580, y: 70, size: 155, rotate: -4 },
];

type ObjectStyle = CSSProperties & {
  "--x": string;
  "--y": string;
  "--size": string;
  "--rotate": string;
};

export function ObjectCanvas() {
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const drag = useRef({ pointerX: 0, pointerY: 0, panX: 0, panY: 0 });

  const startDragging = (event: ReactPointerEvent<HTMLElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setIsDragging(true);
  };

  const moveCanvas = (event: ReactPointerEvent<HTMLElement>) => {
    if (!isDragging) return;
    setPan({
      x: drag.current.panX + event.clientX - drag.current.pointerX,
      y: drag.current.panY + event.clientY - drag.current.pointerY,
    });
  };

  const stopDragging = () => setIsDragging(false);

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
      setPan({ x: 0, y: 0 });
      return;
    }

    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    setPan((current) => ({ x: current.x + move.x, y: current.y + move.y }));
  };

  return (
    <main
      className={`object-canvas${isDragging ? " is-dragging" : ""}`}
      aria-label="A pannable collection of eleven design objects"
      tabIndex={0}
      onPointerDown={startDragging}
      onPointerMove={moveCanvas}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onDoubleClick={() => setPan({ x: 0, y: 0 })}
      onKeyDown={moveWithKeyboard}
    >
      <div
        className="object-plane"
        style={{ transform: `translate(-50%, -50%) translate3d(${pan.x}px, ${pan.y}px, 0)` }}
      >
        {objects.map((object, index) => {
          const style: ObjectStyle = {
            "--x": `${object.x}px`,
            "--y": `${object.y}px`,
            "--size": `${object.size}px`,
            "--rotate": `${object.rotate}deg`,
          };
          return (
            <figure className="object-tile" style={style} key={object.image}>
              <img
                src={object.image}
                alt={object.alt}
                draggable={false}
                loading={index > 5 ? "lazy" : "eager"}
                decoding="async"
              />
            </figure>
          );
        })}
      </div>
      <p className="canvas-hint" aria-hidden="true">drag to explore</p>
    </main>
  );
}
