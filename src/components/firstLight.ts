// The NeoPoly symbol is 42 × 24. The illuminated edge and the resting mark
// use the same outline, mirrored from one quadrant of the header artwork.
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
const pulse = (x: number, r: number) => Math.exp(-((x / r) ** 2));

// Scale at which the expanding symbol first reaches this point.
function reach(x: number, y: number) {
  x = Math.abs(x);
  y = Math.abs(y);
  for (let i = 1; i < quarter.length; i++) {
    const [a, b] = quarter[i - 1], [d, e] = quarter[i];
    if (x * e >= y * d) return (x * (e - b) + y * (a - d)) / (a * e - b * d);
  }
  return 0;
}

function glow(c: Context, rx: number, ry: number, alpha: number, rgb = "255,174,46") {
  c.save();
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(.27, `rgba(${rgb},${.48 * alpha})`);
  g.addColorStop(.67, `rgba(${rgb},${.12 * alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function light(c: Context, mark: Path2D, u: number, diameter: number) {
  const blast = pulse(u - .272, .089);
  const tail = pulse(u - .36, .194);
  const r = 11 + 13 * blast;
  const level = .19 + .68 * tail;
  glow(c, r, r, .23 * level, "239,139,33");
  glow(c, r * .55, r * .55, .52 * level, "255,184,66");
  glow(c, r * .18, r * .18, .89 * level, "255,243,211");
  const settle = ease(.57, .91, u);
  const x = ease(.197, .286, u) * (.95 + .47 * blast);
  const y = ease(.237, .344, u) * (1 + .28 * pulse(u - .343, .058));
  const intensity = (.28 + .72 * tail) * (1 - settle);
  glow(c, 10 + 34 * x, 1 + 5 * blast, .39 * intensity);
  glow(c, 9 + 31 * x, .22 + 1.1 * blast, .87 * intensity, "255,235,180");
  glow(c, .7 + 1.6 * tail, 4 + 16 * y, .3 * tail);
  c.fillStyle = "#fffdfa";
  c.beginPath();
  c.arc(0, 0, .52 + .65 * (1 - ease(.04, .214, u)) + .72 * blast, 0, Math.PI * 2);
  c.fill();
  if (x && y) {
    c.save();
    const resting = settle * 42 / diameter;
    c.scale(x * (1 - settle) + resting, y * (1 - settle) + resting);
    c.fill(mark);
    c.restore();
  }
}

// Density is measured in CSS pixels so a wider viewport adds small facets.
// Rasterize the mesh once. The burst only clips this bitmap and the heartbeat
// reuses it as a translucent stencil, without running a drawing loop.
function paintMesh(c: Context, width: number, height: number) {
  let seed = 736331;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const step = Math.min(24, Math.max(18, Math.min(width, height) / 22));
  const nx = Math.ceil(width / step) + 3, ny = Math.ceil(height / (step * .866)) + 3;
  type Vertex = { x: number; y: number };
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
      row.push({ x, y });
    }
    previous = row;
  }
  c.restore();
}

function makeWave(c: Context, width: number, height: number, diameter: number) {
  const mesh = document.createElement("canvas");
  mesh.width = c.canvas.width;
  mesh.height = c.canvas.height;
  const layer = mesh.getContext("2d")!;
  layer.setTransform(c.getTransform());
  paintMesh(layer, width, height);
  const unit = diameter / 42;
  const hit = Math.min(width / 42, height / 24);
  const limit = reach(width / 2, height / 2);
  const speed = (hit - unit * .62) / .59;
  const acceleration = (limit - hit - 1.34 * speed) / (1.34 ** 2);
  const radius = (t: number) => unit * .62 + speed * t + acceleration * Math.max(0, t - .59) ** 2;
  function outline(r: number) {
    c.moveTo(21 * r, 0);
    for (const [x, y] of contour) c.lineTo(x * r, y * r);
    c.closePath();
  }
  function draw(t: number) {
    if (t <= 0) return;
    const r = radius(t);
    const front = 1 - ease(1.38, 2.02, t);
    c.save();
    c.translate(width / 2, height / 2);
    if (r < limit) {
      c.beginPath();
      outline(r);
      c.lineJoin = "round";
      c.strokeStyle = "#f1cf99";
      c.lineWidth = .86 * Math.max(.68, Math.min(width / 800, height / 450));
      c.globalAlpha = .24 * ease(.035, .184, t) * (1 - .38 * ease(.58, 1.12, t)) * front;
      c.stroke();
      c.clip();
    }
    c.globalAlpha = ease(0, .116, t) * (.42 - .22 * ease(1.46, 2.58, t));
    c.drawImage(mesh, -width / 2, -height / 2, width, height);
    if (front > 0) {
      c.beginPath();
      outline(r);
      outline(radius(Math.max(0, t - .13)));
      c.clip("evenodd");
      c.globalAlpha = .38 * front;
      c.drawImage(mesh, -width / 2, -height / 2, width, height);
    }
    c.restore();
  }
  return { draw, mesh };
}

// Invert alpha just once so the two CSS light rings behind the canvas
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

export function playFirstLight(canvas: HTMLCanvasElement, finish: (phase: "waiting" | "static") => void) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const c = reduced.matches ? null : canvas.getContext("2d");
  if (!c) {
    finish("static");
    return;
  }
  const mark = new Path2D(symbolPath);
  const start = performance.now();
  let visible = false, settled = false, resized = false, frame = 0, last = -Infinity;
  let w = 0, h = 0, diameter = 0, wave: ReturnType<typeof makeWave> | undefined;
  const tick = (now: number) => {
    if (!w || !h) return;
    const progress = Math.max(0, now - start) / 2300;
    if (progress >= 1) {
      c.clearRect(0, 0, w, h);
      if (wave) c.drawImage(wave.mesh, 0, 0, w, h);
      else paintMesh(c, w, h);
      stencil(c, w, h);
      wave = undefined;
      if (!settled) finish("waiting");
      settled = true;
      resized = false;
      return;
    }
    frame = requestAnimationFrame(tick);
    if (now - last < 1000 / 30 - 1) return;
    last = now;
    const u = .1 + progress * .83;
    c.clearRect(0, 0, w, h);
    if (u > .22) {
      wave ??= makeWave(c, w, h, diameter);
      wave.draw(4 * u - .985);
    }
    c.save();
    c.translate(w / 2, h / 2);
    c.scale(diameter / 42, diameter / 42);
    light(c, mark, u, diameter);
    c.restore();
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    const paused = !visible || document.hidden;
    canvas.parentElement?.toggleAttribute("data-paused", paused);
    if (!paused && (!settled || resized)) frame = requestAnimationFrame(tick);
  };
  const resize = new ResizeObserver(([{ contentRect }]) => {
    w = contentRect.width;
    h = contentRect.height;
    if (!w || !h) return;
    const scale = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(720000 / (w * h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    diameter = Math.min(w * .288, h * .49, 178);
    wave = undefined;
    resized = true;
    sync();
  });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const stop = () => finish("static");
  resize.observe(canvas);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", stop);
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    observer.disconnect();
    document.removeEventListener("visibilitychange", sync);
    reduced.removeEventListener("change", stop);
  };
}
