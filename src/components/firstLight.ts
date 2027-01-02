// The logo uses the original 42 × 24 viewBox at a constant 1.3× display size.
const quarter = [
  [21, 0], [16.5, .56], [12.5, 1], [8.5, 1.43], [5.4, 1.72], [4.2, 1.8],
  [3.65, 1.94], [3.05, 2.26], [2.56, 2.77], [2.06, 3.42], [1.56, 4.41],
  [1.1, 6.7], [.55, 9.5], [0, 12],
];
const contour = [0, 1, 2, 3].flatMap(q =>
  (q % 2 ? [...quarter].reverse() : quarter).slice(0, -1)
    .map(([x, y]) => [q === 1 || q === 2 ? -x : x, q > 1 ? -y : y]));
export const symbolPath = "M" + contour.join("L") + "Z";

type Context = CanvasRenderingContext2D;
const ease = (a: number, b: number, t: number) => {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
export const BURST_MS = 1800;
export const DISSOLVE_MS = 550;
type Vertex = { x: number; y: number };

// Group neighbouring triangles by their reveal time. The extra paths only
// exist for timed Studio generations, never for normal model downloads.
function createFacets(width: number, height: number) {
  const buckets = Array.from({ length: 64 }, (_, i) => ({ path: new Path2D(), at: i / 63 * .86 }));
  const diagonal = Math.hypot(width / 2, height / 2);
  function add(a: Vertex, b: Vertex, c: Vertex) {
    const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3;
    const distance = Math.min(1, Math.hypot(x - width / 2, y - height / 2) / diagonal);
    const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    const jitter = (seed - Math.floor(seed) - .5) * (.07 + .14 * Math.sin(Math.PI * distance));
    const t = Math.max(0, Math.min(1, .018 + .91 * distance + jitter));
    const { path } = buckets[Math.round(t * (buckets.length - 1))];
    path.moveTo(a.x, a.y);
    path.lineTo(b.x, b.y);
    path.lineTo(c.x, c.y);
    path.closePath();
  }
  // Erase only the loading layer. The result underneath stays in place.
  function draw(c: Context, mesh: HTMLCanvasElement, p: number) {
    c.clearRect(0, 0, width, height);
    if (p >= 1) return;
    c.save();
    c.fillStyle = "#101113";
    c.fillRect(0, 0, width, height);
    c.globalAlpha = .24;
    c.drawImage(mesh, 0, 0, width, height);
    const front = p * (1.24 - .24 * p);
    const clear = new Path2D();
    c.fillStyle = "#efb75a";
    c.strokeStyle = "#ffdc96";
    c.lineWidth = .8;
    for (const { path, at } of buckets) {
      const lag = front - at;
      if (lag < -.075) break;
      if (lag >= .14) {
        clear.addPath(path);
        continue;
      }
      const shine = ease(-.075, .012, lag) * (1 - ease(.015, .135, lag)) *
        ease(0, .11, p) * (1 - ease(.83, 1, p));
      c.globalAlpha = shine * .13;
      c.fill(path);
      c.globalAlpha = shine * .26;
      c.stroke(path);
      if (lag > 0) {
        c.globalCompositeOperation = "destination-out";
        c.globalAlpha = ease(0, .14, lag);
        c.fill(path);
        c.globalCompositeOperation = "source-over";
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "destination-out";
    c.fill(clear);
    c.restore();
  }
  return { add, draw };
}

// Density is measured in CSS pixels so a wider viewport adds small facets.
// The first flash and the following heartbeats illuminate the same fixed mesh.
function paintMesh(c: Context, width: number, height: number, facets?: ReturnType<typeof createFacets>) {
  let seed = 736331;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const step = Math.min(24, Math.max(18, Math.min(width, height) / 22));
  const nx = Math.ceil(width / step) + 3, ny = Math.ceil(height / (step * .866)) + 3;
  let previous: Vertex[] = [];
  c.save();
  c.lineCap = "round";
  c.strokeStyle = "#ffd798";
  c.fillStyle = "#ffe7b5";
  for (let j = 0; j < ny; j++) {
    const row: Vertex[] = [];
    for (let i = 0; i < nx; i++) {
      const x = (i - 1 + (j & 1) * .5 + .67 * (random() - .5)) * step;
      const y = ((j - 1) * .866 + .56 * (random() - .5)) * step;
      for (const end of [row[i - 1], previous[i], previous[i + (j & 1 ? 1 : -1)]]) {
        if (!end) continue;
        c.globalAlpha = .18 + .12 * random();
        c.lineWidth = .42 + .32 * random();
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(end.x, end.y);
        c.stroke();
      }
      if (random() > .56) {
        c.globalAlpha = .14 + .26 * random();
        c.beginPath();
        c.arc(x, y, .45 + .48 * random(), 0, Math.PI * 2);
        c.fill();
      }
      const point = { x, y };
      if (facets && j) {
        const k = i - 1 + (j & 1);
        if (i) facets.add(point, row[i - 1], previous[k]);
        if (k >= 0 && previous[k + 1]) facets.add(point, previous[k], previous[k + 1]);
      }
      row.push(point);
    }
    previous = row;
  }
  c.restore();
}

function drawStencil(c: Context, width: number, height: number, timed: boolean) {
  const mesh = document.createElement("canvas");
  mesh.width = c.canvas.width;
  mesh.height = c.canvas.height;
  const layer = mesh.getContext("2d")!;
  layer.setTransform(c.getTransform());
  const facets = timed ? createFacets(width, height) : undefined;
  paintMesh(layer, width, height, facets);
  c.drawImage(mesh, 0, 0, width, height);
  stencil(c, width, height);
  return { mesh, facets };
}

// Invert alpha just once so the CSS light waves behind the canvas
// can only shine through the edges and vertices of the original mesh.
function stencil(c: Context, width: number, height: number) {
  c.save();
  c.globalCompositeOperation = "source-out";
  c.scale(width, height * 1.1);
  const y = .45 / 1.1;
  const g = c.createRadialGradient(.5, y, 0, .5, y, Math.SQRT1_2);
  g.addColorStop(0, "#141518");
  g.addColorStop(.76, "#0b0c0e");
  c.fillStyle = g;
  c.fillRect(0, 0, 1, 1);
  c.restore();
}

export function playFirstLight(
  canvas: HTMLCanvasElement,
  finish: (phase: "waiting" | "static" | "dissolve") => void,
  generation?: { duration: number; isReady: () => boolean },
) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const c = reduced.matches ? null : canvas.getContext("2d");
  if (!c) {
    finish("static");
    return;
  }
  const revealAt = generation ? performance.now() + generation.duration - DISSOLVE_MS : Infinity;
  let revealing = false, visible = false, frame = 0, last = -Infinity;
  let layer: ReturnType<typeof drawStencil> | undefined;

  // Only the final dissolve needs frame-by-frame canvas work.
  const tick = (now: number) => {
    if (!layer?.facets) return;
    const p = Math.max(0, (now - revealAt) / DISSOLVE_MS);
    if (p < 1) frame = requestAnimationFrame(tick);
    if (p < 1 && now - last < 1000 / 30 - 1) return;
    last = now;
    layer.facets.draw(c, layer.mesh, p);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    const paused = !visible || document.hidden;
    canvas.parentElement?.toggleAttribute("data-paused", paused);
    if (!paused && revealing) frame = requestAnimationFrame(tick);
  };
  const resize = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!width || !height) return;
    const scale = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(720000 / (width * height)));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const painted = drawStencil(c, width, height, !!generation);
    if (generation) layer = painted;
    canvas.toggleAttribute("data-mesh", true);
    sync();
  });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const stop = () => finish("static");
  const beatTimer = window.setTimeout(() => finish("waiting"), BURST_MS);
  const revealTimer = generation && window.setTimeout(() => {
    if (!generation.isReady() || reduced.matches) return;
    revealing = true;
    last = -Infinity;
    finish("dissolve");
    sync();
  }, generation.duration - DISSOLVE_MS);
  resize.observe(canvas);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", stop);
  return () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(beatTimer);
    window.clearTimeout(revealTimer);
    resize.disconnect();
    observer.disconnect();
    document.removeEventListener("visibilitychange", sync);
    reduced.removeEventListener("change", stop);
  };
}
