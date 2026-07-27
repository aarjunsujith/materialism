export type CanvasObject = {
  id: string;
  image: string;
  alt: string;
  name: string;
  brand: string;
  days: number;
  x: number;
  y: number;
  size: number;
  rotate: number;
  priceMinor?: number;
  zIndex?: number;
};

export const OBJECTS: CanvasObject[] = [
  { id: "nike-acg-zegama", image: "/objects/trail-shoe.png", alt: "Black technical trail running shoe", name: "Nike ACG Zegama", brand: "Nike", days: 20, priceMinor: 1599500, x: -470, y: -245, size: 215, rotate: -2 },
  { id: "sony-fx5", image: "/objects/sony-alpha.png", alt: "Black Sony Alpha mirrorless camera", name: "Sony FX5", brand: "Sony", days: 552, x: -85, y: -305, size: 190, rotate: 1 },
  { id: "sony-ps5", image: "/objects/playstation-5.png", alt: "White PlayStation 5 and controller", name: "PS5", brand: "Sony", days: 66, x: 350, y: -235, size: 185, rotate: -1 },
  { id: "omega-moonswatch", image: "/objects/moonswatch.png", alt: "White Omega and Swatch Moonphase wristwatch", name: "MoonSwatch Omega", brand: "Omega", days: 174, x: -310, y: 25, size: 168, rotate: 2 },
  { id: "teenage-engineering-tp7", image: "/objects/tp-7.png", alt: "Black Teenage Engineering TP-7 field recorder", name: "TP-7 Black", brand: "Teenage Engineering", days: 180, x: 65, y: -35, size: 180, rotate: -1 },
  { id: "tanchjim-bunny", image: "/objects/bunny-iem.png", alt: "Transparent Bunny in-ear monitor", name: "TANCHJIM Bunny", brand: "Bunny", days: 4, x: 455, y: 75, size: 155, rotate: 2 },
  { id: "rayban-wayfarer-gen2", image: "/objects/ray-ban-meta.png", alt: "Transparent Ray-Ban Meta smart glasses", name: "Wayfarer (Gen 2)", brand: "Ray-Ban Meta", days: 55, x: -465, y: 315, size: 260, rotate: -2 },
  { id: "dji-osmo-action6", image: "/objects/action-camera.png", alt: "Black compact action camera", name: "DJI Osmo Action 6", brand: "DJI", days: 75, x: -35, y: 265, size: 178, rotate: 1 },
  { id: "nothing-headphone1", image: "/objects/headphones.png", alt: "Silver over-ear headphones", name: "Headphone (1)", brand: "Nothing", days: 27, x: 355, y: 345, size: 205, rotate: -1 },
  { id: "bambu-h2d", image: "/objects/3d-printer.png", alt: "Bambu Lab 3D printer with multicolor filament system", name: "Bambu Lab H2D AMS Combo", brand: "Bambu Lab", days: 360, x: 585, y: -285, size: 215, rotate: 1 },
  { id: "google-fitbit-band", image: "/objects/woven-band.png", alt: "Grey and orange woven wearable band", name: "Google Fitbit", brand: "Fitbit", days: 27, x: -580, y: 70, size: 155, rotate: -4 },
  { id: "bigscreen-beyond2", image: "/objects/vr-headset.png", alt: "Transparent mixed-reality headset with black strap", name: "Bigscreen Beyond 2", brand: "Bigscreen", days: 123, x: -765, y: -235, size: 220, rotate: 3 },
  { id: "ultrahuman-ring", image: "/objects/ultrahuman-ring.png", alt: "Black Ultrahuman smart ring", name: "Diesel Ultrahuman Ring", brand: "Ultrahuman", days: 53, x: 750, y: 15, size: 145, rotate: -3 },
  { id: "apple-vision-pro", image: "/objects/vision-pro.png", alt: "Apple Vision Pro spatial computer", name: "Apple Vision Pro", brand: "Apple", days: 444, x: -700, y: 475, size: 225, rotate: -2 },
  { id: "marshall-acton3", image: "/objects/marshall-speaker.png", alt: "Black Marshall wireless speaker", name: "Acton III", brand: "Marshall", days: 34, x: 710, y: 380, size: 205, rotate: 2 },
];

export const MONTHLY_WANTS_BUDGET_MINOR = 2_500_000;
