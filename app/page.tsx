import type { CSSProperties } from "react";
import { InfoWidget } from "./info-widget";

const objects = [
  { image: "/objects/trail-shoe.png", alt: "Black technical trail running shoe", x: "0%", y: "0%" },
  { image: "/objects/sony-alpha.png", alt: "Black Sony Alpha mirrorless camera", x: "34%", y: "0%" },
  { image: "/objects/playstation-5.png", alt: "White PlayStation 5 and controller", x: "68%", y: "0%" },
  { image: "/objects/moonswatch.png", alt: "White Omega and Swatch Moonphase wristwatch", x: "16%", y: "50%" },
  { image: "/objects/tp-7.png", alt: "Black Teenage Engineering TP-7 field recorder", x: "46%", y: "50%" },
  { image: "/objects/bunny-iem.png", alt: "Transparent Bunny in-ear monitor", x: "76%", y: "50%" },
];

type PositionStyle = CSSProperties & { "--x": string; "--y": string };

export default function Home() {
  return (
    <main className="object-canvas" aria-label="A collection of six design objects">
      <div className="object-grid">
        {objects.map((object, index) => {
          const style: PositionStyle = { "--x": object.x, "--y": object.y };
          return (
            <figure className="object-tile" style={style} key={object.image}>
              <img
                src={object.image}
                alt={object.alt}
                loading={index > 2 ? "lazy" : "eager"}
                decoding="async"
              />
            </figure>
          );
        })}
      </div>
      <InfoWidget />
    </main>
  );
}
