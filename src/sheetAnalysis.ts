export type ViewBox = { x: number; y: number; width: number; height: number };

type Outline = { left: number; right: number; top: number; bottom: number; count: number };

// A turnaround has a row of distinct silhouettes sharing a head and ground line.
// Use local contrast instead of a background color so shaded and wireframe renders
// can both be measured on the same small RGBA canvas.
export function detectViews(data: Uint8ClampedArray, width: number, height: number): ViewBox[] {
  if (width < 8 || height < 8 || data.length !== width * height * 4) return [];
  const edges = new Uint8Array(width * height);
  const stride = width * 4;
  let total = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pixel = y * width + x;
      const offset = pixel * 4;
      const threshold = 8 + (data[offset] + data[offset + 1] + data[offset + 2]) / 48;
      for (let i = offset; i < offset + 4; i++) {
        if (Math.abs(data[i - 4] - data[i + 4]) >= threshold ||
            Math.abs(data[i - stride] - data[i + stride]) >= threshold) {
          edges[pixel] = 1;
          total++;
          break;
        }
      }
    }
  }

  // Trace connected edges. The unmarked one-pixel border keeps all neighbors in bounds.
  const stack = new Int32Array(total);
  const outlines: Outline[] = [];
  for (let seed = 0; seed < edges.length; seed++) {
    if (!edges[seed]) continue;
    let left = width, right = 0, top = height, bottom = 0, count = 0, size = 0;
    stack[size++] = seed;
    edges[seed] = 0;
    while (size) {
      const p = stack[--size];
      const x = p % width, y = Math.floor(p / width);
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
      count++;
      for (let row = p - width; row <= p + width; row += width) {
        for (let i = row - 1; i <= row + 1; i++) {
          if (!edges[i]) continue;
          edges[i] = 0;
          stack[size++] = i;
        }
      }
    }
    if (bottom - top >= height * 0.4 && right - left >= width * 0.05) {
      outlines.push({ left, right, top, bottom, count });
    }
  }
  if (outlines.length < 2) return [];

  const main = outlines.reduce((a, b) => a.count >= b.count ? a : b);
  const span = main.bottom - main.top;
  const row = outlines.filter(o =>
    Math.abs(o.top - main.top) <= span * 0.16 && Math.abs(o.bottom - main.bottom) <= span * 0.16
  ).sort((a, b) => a.left - b.left);
  // Ignore standalone props, but reject scattered parts and overlapping scenery.
  if (row.length < 2 || row.length > 6 || row.reduce((sum, o) => sum + o.count, 0) < total * 0.75) return [];
  if (row.some((o, i) => o.right - o.left > width * 0.6 ||
      (i > 0 && row[i - 1].right - o.left > span * 0.08))) return [];

  const top = Math.max(0, Math.min(...row.map(o => o.top)) - span * 0.06);
  const bottom = Math.min(height, Math.max(...row.map(o => o.bottom)) + span * 0.06);
  return row.map(o => {
    // Stop the padding short of other figures and props, without trimming hands or weapons.
    const before = Math.max(0, ...outlines.filter(p => p.left < o.left).map(p => p.right));
    const after = Math.min(width, ...outlines.filter(p => p.right > o.right).map(p => p.left));
    const left = o.left - Math.max(0, Math.min(span * 0.08, (o.left - before) / 2));
    const right = o.right + Math.max(0, Math.min(span * 0.08, (after - o.right) / 2));
    return { x: left / width, y: top / height, width: (right - left) / width, height: (bottom - top) / height };
  });
}
