import { useEffect, useState } from "react";
import { analysisSource, imageDimensions } from "./responsiveImage";
import { detectViews, type ViewBox } from "./sheetAnalysis";

export type SheetViews = Record<string, ViewBox[]>;

// The multi-row creature illustrations have overlapping rows and independent
// camera angles. Their art-directed windows use the 345 × 176 reference layout.
function illustratedViews(src: string) {
  const windows = /\/Discover_in_Wyvern0[23]\.png$/.test(src)
    ? [[3, 0, 177, 59], [188, 0, 148, 64], [116, 54, 119, 59], [163, 112, 178, 63], [3, 60, 168, 116]]
    : /\/Discover_in_Dinosaur0[23]\.png$/.test(src)
      ? [[15, 3, 56, 93], [69, 3, 140, 89], [207, 2, 56, 94], [16, 91, 195, 85], [260, 0, 57, 175]]
      : null;
  return windows?.map(([x,y,width,height]) => ({x:x/345, y:y/176, width:width/345, height:height/176}));
}

const cache = new Map<string, Promise<ViewBox[]>>();

async function measure(src: string): Promise<ViewBox[]> {
  const custom = illustratedViews(src);
  if (custom) return custom;
  const { width, height } = imageDimensions(src);
  if (!width || !height || width <= height) return [];
  const image = new Image();
  image.src = analysisSource(src);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = Math.round(480 * height / width);
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return detectViews(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
}

// A failed detection must never hide a photo or prevent publishing.
export function useGalleryAnalysis(images: string[]): SheetViews {
  const key = JSON.stringify(images);
  const [results, setResults] = useState<SheetViews>({});
  useEffect(() => {
    const sources: string[] = JSON.parse(key);
    if (!sources.length) return;
    let active = true;
    void Promise.all(sources.map(async src => {
      if (!cache.has(src)) cache.set(src, measure(src).catch(() => { cache.delete(src); return []; }));
      return [src, await cache.get(src)] as const;
    })).then(entries => { if (active) setResults(Object.fromEntries(entries)); });
    return () => { active = false; };
  }, [key]);
  return results;
}
