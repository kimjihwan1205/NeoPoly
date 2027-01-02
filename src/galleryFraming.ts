import { imageDimensions } from "./responsiveImage";
import subjects from "./subjectBounds.json";

export const FRAME_RATIOS = { desktop: 3, mobile: 16 / 10 };
export type CoverDevice = keyof typeof FRAME_RATIOS;
export type ImageFrame = { x: number; y: number; zoom: number; fit?: boolean };
export type CoverFrames = Partial<Record<CoverDevice, ImageFrame>>;

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

// Position is a fraction of the available travel, independent of screen pixels.
export function imageFrame(frame?: ImageFrame): ImageFrame {
  return {
    x: Number.isFinite(frame?.x) ? clamp(frame.x, 0, 1) : 0.5,
    y: Number.isFinite(frame?.y) ? clamp(frame.y, 0, 1) : 0.5,
    zoom: Number.isFinite(frame?.zoom) ? clamp(frame.zoom, 1, 3) : 1,
    ...(frame?.fit === true && { fit: true }),
  };
}

export function frameStyle(frame?: ImageFrame) {
  if (frame?.fit) return { objectFit: "contain" as const };
  const { x, y, zoom } = imageFrame(frame);
  const position = `${x * 100}% ${y * 100}%`;
  return { objectPosition: position, transformOrigin: position, transform: `scale(${zoom})` };
}

export function moveFrame(frame: ImageFrame, ratio: number, width: number, height: number, dx: number, dy: number) {
  const extraX = Math.max(width, height * ratio) * frame.zoom - width;
  const extraY = Math.max(height, width / ratio) * frame.zoom - height;
  return imageFrame({
    x: extraX > 1 ? frame.x - dx / extraX : frame.x,
    y: extraY > 1 ? frame.y - dy / extraY : frame.y,
    zoom: frame.zoom,
  });
}

export function imageRatio(src: string, fallback = FRAME_RATIOS.mobile) {
  const { width, height } = imageDimensions(src);
  return width && height ? width / height : fallback;
}

// Wide banners need more source pixels than their viewport width when cropped.
export function frameSizes(src: string, ratio: number, frame?: ImageFrame) {
  if (frame?.fit) return "100vw";
  return Math.ceil(100 * Math.max(1, imageRatio(src, ratio) / ratio) * imageFrame(frame).zoom) + "vw";
}

export function subjectBounds(src: string): number[] | undefined {
  return (subjects as Record<string, number[]>)[src.replaceAll(" ", "%20")];
}

// Vision measurements are generated locally at authoring time. Keep the head
// near the top of a portrait crop and leave room around the wider silhouette.
export function recommendFrame(src: string, device: CoverDevice, category: string, sheet = false): ImageFrame {
  const ratio = imageRatio(src);
  const target = FRAME_RATIOS[device];
  const subject = subjectBounds(src);
  const character = category === "캐릭터" || category === "크리처";
  if (sheet || (!character && ratio < target * 0.6)) return { ...imageFrame(), fit: true };
  if (!subject || !character) return imageFrame();
  const [left, top, width, height] = subject;
  const zoom = device === "mobile" && ratio >= 1.58
    ? Math.round(clamp(Math.min(0.96 / height, 0.92 / width), 1, 1.14) * 100) / 100
    : 1;
  const scaleX = Math.max(1, ratio / target) * zoom;
  const scaleY = Math.max(1, target / ratio) * zoom;
  const center = (extent: number, focus: number) => extent > 1.001 ? (focus * extent - 0.5) / (extent - 1) : 0.5;
  const topLimit = scaleY > 1 ? (top * scaleY - 0.045) / (scaleY - 1) : 1;
  return imageFrame({
    x: center(scaleX, left + width / 2),
    y: Math.min(topLimit, center(scaleY, top + height / 2)),
    zoom,
  });
}
