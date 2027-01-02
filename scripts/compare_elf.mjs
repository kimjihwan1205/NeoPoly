// From the project root: node scripts/compare_elf.mjs <render directory> [overlay directory]
// Use build_elf.py --preview <dir> --scale 745 --center 0,0,350 --angles 0,90,180.
// IoU measures projected silhouettes, not surface detail, color or material accuracy.
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { join } from "node:path";
import sharp from "sharp";

const [input, output] = process.argv.slice(2);
assert(input, "Provide a folder containing Blender's 0.png, 90.png and 180.png previews");
const { data: sheet, info } = await sharp("public/images/Discover_in_elf03.png")
  .removeAlpha()
  .greyscale()
  .raw()
  .toBuffer({ resolveWithObject: true });
assert.deepEqual([info.width, info.height], [1456, 744]);

// Reference positions are fixed, independent of the current model. The 3/4
// figure faces the opposite way from the +45 preview, so do not score it.
const views = [
  { name: "Front", angle: 0, left: 0, right: 444, axis: 225 },
  { name: "Side", angle: 90, left: 788, right: 1020, axis: 925 },
  { name: "Back", angle: 180, left: 1021, right: 1455, axis: 1230 },
];
const ground = 730, scale = 745, centerZ = 350;
const width = 462, height = info.height;
const index = (x, y) => y * width + x + width / 2;

// Restore small islands of metal highlights or gray-on-gray material inside
// the silhouettes. Preserve the slim gaps between arrows near the head.
function closeHighlights(mask) {
  const visited = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (visited[i] || mask[i]) continue;
    const region = [i];
    visited[i] = 1;
    let exterior = false;
    for (let j = 0; j < region.length; j++) {
      const p = region[j];
      if (p % width === 0 || p % width === width - 1 || p < width || p >= mask.length - width) {
        exterior = true;
        continue;
      }
      for (const q of [p - 1, p + 1, p - width, p + width]) {
        if (visited[q] || mask[q]) continue;
        region.push(q);
        visited[q] = 1;
      }
    }
    const limit = i < width * 140 ? 35 : 250;
    if (!exterior && region.length <= limit) for (const p of region) mask[p] = 1;
  }
  for (let i = width; i < mask.length - width; i++) {
    if (mask[i] && !mask[i-1] && !mask[i+1] && !mask[i-width] && !mask[i+width]) mask[i] = 0;
  }
}

async function compare(view) {
  const { data: pixels, info: { width: size, height: h } } = await sharp(join(input, view.angle + ".png"))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(size, h, "Expected square orthographic renders");
  const reference = new Uint8Array(width * height);
  const model = new Uint8Array(width * height);
  const bow = new Uint8Array(width * height);
  const background = pixels.subarray(0, 3);
  const px = (offset) => Math.floor(size * (0.5 + offset / scale));
  for (let y = 0; y < height; y++) {
    // The sheet's contact shadows get darker near the floor.
    const threshold = y < 600 ? 229 : y < 684 ? 193 : 141;
    for (let x = -width / 2; x < width / 2; x++) {
      const i = index(x, y), sx = x + view.axis;
      if (sx >= view.left && sx <= view.right && y <= ground) {
        reference[i] = +(sheet[y * info.width + sx] < threshold);
      }
      const u = px(x + 0.5), v = px(y + 0.5 - ground + centerZ);
      if (u >= 0 && u < size && v >= 0 && v < h) {
        const p = (v * size + u) * 4;
        // Cycles dithers the solid backdrop by a few levels per channel.
        const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
        model[i] = pixels[3] < 128 ? +(pixels[p + 3] >= 128)
          : +(Math.max(r, g, b) - Math.min(r, g, b) >= 4 ||
              background.some((value, channel) => Math.abs(pixels[p + channel] - value) > 7));
      }
      // The freestanding bow is absent in the side drawing. Measure it
      // independently at front and back without clipping the archer's hands.
      const lateral = view.angle === 180 ? -x : x;
      bow[i] = +(y >= 340 && lateral >= (view.angle === 90 ? 85 : 111) && (y > 381 || lateral < 171));
    }
  }
  closeHighlights(reference);
  closeHighlights(model);
  return { ...view, reference, model, bow };
}

function iou({ model, reference, bow }, begin = 0, end = height, accessory = 0, halfWidth = width / 2) {
  let intersection = 0, union = 0;
  for (let i = begin * width; i < end * width; i++) {
    if (bow[i] !== accessory || Math.abs((i % width) - width / 2) > halfWidth) continue;
    intersection += model[i] & reference[i];
    union += model[i] | reference[i];
  }
  return union ? (100 * intersection / union).toFixed(1) + "%" : "—";
}

const panels = await Promise.all(views.map(compare));
console.table(panels.map(view => ({
  view: view.name, archer: iou(view), "head region": iou(view, 0, 130, 0, 44),
  "head / arrows": iou(view, 0, 130),
  "torso / arms": iou(view, 130, 303), "hips / hands": iou(view, 303, 390),
  "legs / pouch": iou(view, 390, 554), boots: iou(view, 554),
  bow: view.angle === 90 ? "—" : iou(view, 0, height, 1),
})));

if (output) {
  await mkdir(output, { recursive: true });
  // Dark = empty. Gold = reference only. Blue = model only. Pale gray = shared.
  // In the side panel the extra bow is dimmed because no counterpart exists.
  const colors = [[20, 21, 24], [242, 169, 45], [91, 165, 254], [220, 222, 228]];
  const guide = new Set([31, 130, 303, 390, 554, ground]);
  const rgb = Buffer.alloc(width * height * 3 * panels.length);
  for (const [k, view] of panels.entries()) {
    for (let i = 0; i < view.model.length; i++) {
      const y = Math.floor(i / width), x = i % width;
      const coverage = view.reference[i] + 2 * view.model[i];
      let color = colors[coverage];
      if (coverage && view.angle === 90 && view.bow[i]) color = [68, 72, 82];
      if (!coverage && (guide.has(y) || x === width / 2)) color = [45, 48, 55];
      rgb.set(color, (y * panels.length * width + k * width + x) * 3);
    }
  }
  const image = sharp(rgb, { raw: { width: width * panels.length, height, channels: 3 } });
  await image.clone().png().toFile(join(output, "comparison.png"));
  for (const [k, view] of panels.entries()) {
    await image.clone().extract({ left: k * width, top: 0, width, height }).png()
      .toFile(join(output, "overlay-" + view.angle + ".png"));
  }
  console.log("Gold = reference only, blue = model only, light gray = overlap. The side bow is unscored.");
}
