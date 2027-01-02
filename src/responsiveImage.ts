import catalog from "./imageVariants.json";

const images: Record<string, (string | number)[]> = catalog;
const cardSizes = "(min-width: 1536px) 20vw, (min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

// The original src stays stable for saved references, dragging and older project data.
// Browser-selected WebP renditions are strictly for display.
export function responsiveImage(src: string | undefined, sizes: string = cardSizes) {
  if (typeof src !== "string" || !src.startsWith("/images/")) return { src };
  const key = src.replaceAll(" ", "%20");
  const entry = images[key];
  if (!entry) return { src };
  const [name, width] = entry;
  const full = Number(width);
  // Tiny thumbnail rails should not fetch a 480px file on a 3x display.
  const limit = sizes === "72px" || sizes === "48px" ? 160 : sizes === cardSizes ? 864 : full;
  const widths = [160, 480, 864, full].filter(size => size <= limit && size <= full);
  const unique = [...new Set(widths)];
  const srcSet = unique.map(size => {
    const url = size === full && key.endsWith(".webp") ? key : `/webp/${name}-${size}.webp`;
    return `${url} ${size}w`;
  }).join(", ");
  return { src, sizes, srcSet };
}

export function imageDimensions(src: string) {
  const entry = images[src.replaceAll(" ", "%20")];
  return entry ? { width: Number(entry[1]), height: Number(entry[2]) } : {};
}

/** A fixed analysis size keeps segmentation consistent across screen densities. */
export function analysisSource(src: string) {
  const entry = images[src.replaceAll(" ", "%20")];
  return entry && Number(entry[1]) > 480 ? `/webp/${entry[0]}-480.webp` : src;
}
