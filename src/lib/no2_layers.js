import * as Cesium from "cesium";
// Outlines from Natural Earth (public domain)
import TAJIKISTAN from "./tajikistan_border.json";

// NASA GIBS serves ready-made tiles from both satellites, with no key.
// Days are counted back because the newest picture is often still incomplete.
const day = (back) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);

const gibs = (layer, time, level, rectangle) =>
  new Cesium.UrlTemplateImageryProvider({
    url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/${time}/GoogleMapsCompatible_Level${level}/{z}/{y}/{x}.png`,
    maximumLevel: level,
    rectangle,
  });

function cutToBorder(image, x, y, level) {
  const canvas = document.createElement("canvas");
  const size = (canvas.width = canvas.height = image.width);
  const ctx = canvas.getContext("2d");
  const tiles = 2 ** level;
  ctx.beginPath();
  for (const outline of TAJIKISTAN) {
    outline.forEach(([lon, lat], i) => {
      const mercator = Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI;
      const px = (((lon + 180) / 360) * tiles - x) * size;
      const py = (((1 - mercator) / 2) * tiles - y) * size;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
  }
  ctx.clip();
  if (image instanceof ImageBitmap) {
    ctx.setTransform(1, 0, 0, -1, 0, size); // Cesium loads bitmaps upside down
  }
  ctx.drawImage(image, 0, 0);
  return canvas;
}

export function northAmerica() {
  // 18:00 UTC is daytime over the whole continent; TEMPO sees nothing at night
  return gibs("TEMPO_L3_NO2_Vertical_Column_Troposphere", `${day(1)}T18:00:00Z`, 7);
}

export function tajikistan() {
  const provider = gibs("TROPOMI_L2_Nitrogen_Dioxide_Tropospheric_Column", day(2), 6,
    Cesium.Rectangle.fromDegrees(67.3, 36.6, 75.1, 41.1));
  const load = provider.requestImage.bind(provider);
  provider.requestImage = (x, y, level, request) =>
    load(x, y, level, request)?.then((image) => cutToBorder(image, x, y, level));
  return provider;
}
