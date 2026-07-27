import { InfoWidget } from "./info-widget";
import { ObjectCanvas } from "./object-canvas";
import { TopNavigation } from "./top-navigation";

export default function Home() {
  return (
    <>
      <ObjectCanvas />
      <TopNavigation />
      <InfoWidget />
    </>
  );
}
