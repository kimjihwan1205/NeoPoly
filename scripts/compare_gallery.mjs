// Compare transparent orthographic GLB renders with the supplied turnarounds.
// node scripts/compare_gallery.mjs wyvern /tmp/wyvern-proof /tmp/wyvern-check
// Use build_<name>.py with --input <glb> --transparent --angles 0,90,-90,180.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";

const [model, input, output] = process.argv.slice(2);
const referenceViews = {
  wyvern: { 0: [45, 8, 745, 263], "-90": [795, 7, 1370, 281], 180: [721, 473, 1382, 715] },
  dinosaur: { 0: [75, 15, 295, 385], 90: [65, 386, 898, 744], 180: [882, 12, 1102, 385] },
  street: { 0: [54, 7, 517, 737], 90: [520, 9, 710, 735], 180: [718, 7, 1154, 741] },
};
const views = referenceViews[model];
assert(views && input && output, "Expected a model name, input folder and output folder");
const name = model[0].toUpperCase() + model.slice(1);
const sheet = await sharp("public/images/Discover_in_" + name + "02.png")
  .removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
assert.equal(sheet.info.width, 1456);
assert.equal(sheet.info.height, 744);
await mkdir(output, { recursive: true });

function bounds(w, h, inside) {
  let l = w, r = -1, t = h, b = -1;
  for (let y = 0; y < h; ++y) {
    for (let x = 0; x < w; ++x) {
      if (!inside(x, y)) continue;
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
  }
  assert(l < r && t < b, "Empty silhouette");
  return { cx: (l + r) / 2, cy: (t + b) / 2, span: Math.max(r - l, b - t) + 1 };
}

for (const [angle, [x0, y0, x1, y1]] of Object.entries(views)) {
  const width = x1 - x0, height = y1 - y0;
  const ref = (x, y) => {
    // Exclude the neighbouring profile that intrudes into the wide wing crop.
    if (model === "wyvern" && angle === "0" && y + y0 > 223 && x + x0 > 550) return false;
    if (model === "wyvern" && angle === "180" && y + y0 < 504 && x + x0 < 812) return false;
    const threshold = model === "street" ? (y + y0 > 615 ? 171 : 218) : 233;
    return sheet.data[(y + y0) * 1456 + x + x0] < threshold;
  };
  const { data: alpha, info } = await sharp(join(input, angle + ".png"))
    .extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
  assert(alpha.includes(0), "Missing background transparency. Render the model with --transparent.");
  const painted = (x, y) => x >= 0 && x < info.width && alpha[y * info.width + x] >= 128;
  const a = bounds(width, height, ref);
  const b = bounds(info.width, info.height, painted);
  // Uniform scale and translation only. Do not stretch proportions to fill a crop.
  const ratio = b.span / a.span;
  const rgb = Buffer.alloc(width * height * 3);
  let intersection = 0, union = 0;
  const colors = [[20, 21, 24], [224, 161, 46], [84, 168, 243], [219, 222, 230]];
  for (let y = 0; y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      const u = Math.round(b.cx + (x - a.cx) * ratio);
      const v = Math.round(b.cy + (y - a.cy) * ratio);
      const code = Number(ref(x, y)) + Number(painted(u, v)) * 2;
      if (code > 0) union++;
      if (code === 3) intersection++;
      rgb.set(colors[code], (y * width + x) * 3);
    }
  }
  await sharp(rgb, { raw: { width, height, channels: 3 } }).png()
    .toFile(join(output, "overlay-" + angle + ".png"));
  console.log(model, angle, "silhouette IoU", (100 * intersection / union).toFixed(1) + "%");
}
