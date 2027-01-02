// Run from the project root with node scripts/compare_rhino.mjs [input.glb] [overlay.png].
// Orthographic intersection over union against the four figures in the provided
// turnaround. This describes projected coverage, not surface or material accuracy.
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";

const [input = "public/models/rhino/warrior.glb", output] = process.argv.slice(2);
const {
  data: grey,
  info: { width, height },
} = await sharp("public/images/Discover_in_Rhino03.png")
  .removeAlpha()
  .greyscale()
  .raw()
  .toBuffer({ resolveWithObject: true });
assert.equal(width, 1456);
assert.equal(height, 744);

// Each figure has its own ground and center registration. The oblique drawing
// appears closer to 51° than 45° when aligned with both the palm and shoulder.
const views = [
  { name: "Front", degrees: 0, left: 0, right: 435, axis: 224 },
  { name: "Oblique", degrees: 51, left: 436, right: 741, axis: 608 },
  { name: "Side", degrees: 90, left: 742, right: 1021, axis: 910 },
  { name: "Back", degrees: 180, left: 1022, right: 1455, axis: 1231 },
];
const ground = 620,
  peak = 159;
const mask = Uint8Array.from(grey, (v) => +(v < 190));
// Exclude the studio shadow between the feet, and give the protruding cuff of
// the second pose its own pixels, separate from the third pose's fingers.
for (let y = 605; y <= ground; y++) {
  mask.fill(0, y * width + 204, y * width + 244);
  mask.fill(0, y * width + 1200, y * width + 1262);
}
function split(y) {
  return y >= 303 && y < 515 ? 776 : 741;
}

const buf = await readFile(input);
assert.equal(buf.toString("ascii", 0, 4), "glTF");
const end = 20 + buf.readUInt32LE(12),
  raw = end + 8;
const doc = JSON.parse(buf.toString("utf8", 20, end));
function read(index) {
  const attr = doc.accessors[index],
    view = doc.bufferViews[attr.bufferView];
  const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
    attr.componentType
  ];
  assert.ok(!view.byteStride && !attr.sparse && Type, "Expected packed geometry from build_rhino.py");
  return new Type(
    buf.buffer,
    buf.byteOffset + raw + (view.byteOffset ?? 0) + (attr.byteOffset ?? 0),
    attr.count * (attr.type === "VEC3" ? 3 : 1),
  );
}
const primitives = doc.nodes
  .filter((node) => node.mesh !== undefined)
  .flatMap((node) => {
    assert.ok(
      !node.matrix && !node.translation && !node.rotation && !node.scale,
      "Apply mesh transforms before measuring",
    );
    return doc.meshes[node.mesh].primitives.map((p) => ({
      points: read(p.attributes.POSITION),
      indices: read(p.indices),
    }));
  });
let top = -Infinity,
  base = Infinity;
for (const { points } of primitives)
  for (let i = 1; i < points.length; i += 3) {
    top = Math.max(top, points[i]);
    base = Math.min(base, points[i]);
  }
const scale = (ground - peak) / (top - base);
function project({ axis, degrees }) {
  const projection = new Uint8Array(mask.length);
  const angle = (degrees * Math.PI) / 180;
  for (const { points, indices } of primitives) {
    const x = [],
      y = [];
    for (let i = 0; i < points.length; i += 3) {
      x.push(axis + scale * (points[i] * Math.cos(angle) - points[i + 2] * Math.sin(angle)));
      y.push(ground - (points[i + 1] - base) * scale);
    }
    // Fill scanlines between the edges of each projected triangle.
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2];
      const last = Math.max(y[a], y[b], y[c]);
      for (let row = Math.ceil(Math.min(y[a], y[b], y[c])); row <= last; row++) {
        const edges = [];
        function edge(u, v) {
          if (y[u] !== y[v] && (y[u] - row) * (y[v] - row) <= 0)
            edges.push(x[u] + ((row - y[u]) * (x[v] - x[u])) / (y[v] - y[u]));
        }
        edge(a, b);
        edge(b, c);
        edge(c, a);
        if (edges.length > 1)
          projection.fill(
            1,
            row * width + Math.max(0, Math.floor(Math.min(...edges))),
            row * width + Math.min(width - 1, Math.ceil(Math.max(...edges))) + 1,
          );
      }
    }
  }
  return projection;
}
// Split the original sheet, not the model. A hand extending past the edge
// of its reference panel is still excess silhouette in that view.
const panels = views.map((view) => {
  const reference = new Uint8Array(mask.length);
  for (let y = peak; y <= ground; y++) {
    const lo = y * width + (view.left === 742 ? split(y) + 1 : view.left);
    const hi = y * width + (view.right === 741 ? split(y) : view.right);
    reference.set(mask.subarray(lo, hi + 1), lo);
  }
  return { ...view, reference, projection: project(view) };
});
function coverage({ name, projection, reference }, start = peak, stop = ground, lo = 0, hi = width - 1) {
  let shared = 0,
    union = 0;
  for (let y = start; y <= stop; y++) {
    for (let x = lo; x <= hi; x++) {
      const i = y * width + x;
      shared += reference[i] & projection[i];
      union += reference[i] | projection[i];
    }
  }
  console.log(name, ((100 * shared) / union).toFixed(1) + "%");
}
for (const view of panels) coverage(view);
coverage({ ...panels[0], name: "Front hand region" }, 395, 505, 360, 435);
coverage({ ...panels[0], name: "Front calf region" }, 525, 586, 224, 346);
if (output) {
  const colors = [
    [20, 21, 24],
    [242, 169, 45],
    [91, 165, 254],
    [220, 222, 228],
  ];
  const panelWidth = 454, outputWidth = panels.length * panelWidth;
  const n = ground - peak + 37,
    rgb = Buffer.alloc(outputWidth * n * 3);
  for (let row = 0; row < n; row++) {
    const y = row + peak - 18;
    const guide = [peak, 295, 405, 493, 515, 548, ground].includes(y);
    for (let x = 0; x < outputWidth; x++) {
      const { axis, reference, projection } = panels[Math.floor(x / panelWidth)];
      const coordinate = axis + (x % panelWidth) - panelWidth / 2;
      const idx = y * width + coordinate,
        pos = (row * outputWidth + x) * 3;
      const value = y > ground || coordinate < 0 || coordinate >= width ? 0 : reference[idx] + 2 * projection[idx];
      rgb.set(!value && guide ? [51, 53, 59] : colors[value], pos);
    }
  }
  await sharp(rgb, { raw: { width: outputWidth, height: n, channels: 3 } })
    .png()
    .toFile(output);
}
