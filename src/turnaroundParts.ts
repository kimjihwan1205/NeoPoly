import { equipmentFor } from "./turnaroundEquipment";
import { kitItem } from "./studioKits";
import { studioCharacter, studioRenderImage, studioSource, type StudioId } from "./studioCharacters";

// Logical coordinates for all Studio source images, including the illustrations.
export const ORC_WIDTH = 850;
export const ORC_HEIGHT = 670;
export type Point = [number, number];
export type Part = {
  id: string;
  label: string;
  kind: "scan" | "recommendation" | "drawn";
  paths: Point[][];
  pin?: Point;
};

export const orcVariant = (index: number) => Number.isInteger(index) && index >= 0 ? index % 4 : 0;
export const orcSource = (index: number) => `/images/orc/orc_create0${orcVariant(index) + 1}.png`;

export function getStudioParts(id: StudioId, index: number): Part[] {
  const parts = id === 2 ? getOrcParts(index) : equipmentFor(id, orcVariant(index));
  const number = (index % studioCharacter(id).concepts.length) + 1;
  if (number <= 4) return parts;

  // The extra drawings use the same equipment slots, but the outlines of
  // some accessories sit outside their original scan masks.
  return parts.map((part): Part => {
    if (id === 1 && part.id === "bow") return { ...part, paths: [part.paths[0]] };
    if (id === 5 && part.id === "pouch") {
      return { ...part, label: "카고 포켓", paths: [[[385,385],[416,383],[428,459],[387,468]]] };
    }
    let offsets: Point[] | undefined;
    if (id === 1 && number === 10 && part.id === "arm-guard") offsets = [[32,0]];
    if (id === 2 && part.id === "skull" && (number === 8 || number === 9)) offsets = [[40,0]];
    if (id === 3 && part.id === "talons") {
      if (number === 7) offsets = [[-46,-10],[-42,-12]];
      if (number === 8) offsets = [[-12,-24],[-12,-52]];
      if (number === 10) offsets = [[0,36],[-87,40]];
    }
    if (!offsets) return part;
    return {
      ...part,
      pin: undefined,
      paths: part.paths.map((path, i) => {
        const [dx, dy] = offsets[i] ?? [0, 0];
        return path.map(([x, y]) => [x + dx, y + dy]);
      }),
    };
  });
}

type PartPreview = { src: string; mask?: Part; label: string };

// Only known, unmodified shapes have an independent illustration. A lasso
// selection stays on its original artwork, even when changing the outfit.
export function setPartPreview(id: StudioId, sourceIndex: number, part: Part, setIndex?: number): PartPreview {
  const source = studioSource(id, sourceIndex);
  const original = { src: source, mask: part, label: part.label };
  const { slug } = studioCharacter(id);
  if (slug === "orc" || part.kind === "drawn") return original;
  const index = orcVariant(sourceIndex);
  const preset = getStudioParts(id, index).find(p => p.id === part.id && p.kind === part.kind);
  if (!preset) return original;
  if (setIndex === undefined) {
    return { src: `/studio/${slug}/gear-${index + 1}-${preset.id}.webp`, label: part.label };
  }
  const gear = kitItem(slug, orcVariant(setIndex), part.id);
  if (!gear) return original;
  return part.label === preset.label ? gear : { ...gear, label: part.label };
}

export function renderedPartPreview(id: StudioId, sourceIndex: number, part: Part, setIndex?: number): PartPreview {
  // Reuse the same slot and user label. A custom polygon is projected on
  // the matching pose of the source render, never an unrelated set item.
  const preview = setPartPreview(id, sourceIndex, part, setIndex);
  return { ...preview, src: studioRenderImage(preview.src) };
}

export function getOrcParts(index: number) {
  const variant = orcVariant(index);
  const tusked = variant === 1;
  const dx = [0, 0, 3, -11][variant];
  const axis = tusked ? 328 : 336;
  const shift = (path: Point[]) => path.map(([x, y]): Point => [x + dx, y]);
  const pair = (path: Point[]) => [shift(path), shift(path.map(([x, y]) => [2 * axis - x, y]))];
  const single = (path: Point[]) => [shift(path)];
  const parts: Part[] = [
    {
      id: "shoulder", label: "어깨 갑옷", kind: "scan",
      paths: pair(tusked
        ? [[150,174],[161,171],[175,146],[175,126],[200,118],[207,73],[218,106],[226,90],[232,108],[246,97],[256,102],[248,133],[253,163],[232,183],[209,183],[203,177],[191,190],[157,181]]
        : [[184,179],[186,143],[192,115],[218,112],[221,93],[226,103],[234,61],[245,113],[255,112],[244,168],[236,180],[204,184]]),
    },
    {
      id: "arm-guard", label: "팔 보호대", kind: "scan",
      paths: pair(tusked
        ? [[44,363],[51,347],[41,327],[56,332],[61,316],[53,302],[67,305],[69,287],[65,264],[79,272],[86,256],[78,249],[75,222],[99,240],[108,219],[120,223],[140,251],[165,279],[174,296],[150,312],[114,343],[108,355],[87,351],[80,363]]
        : [[68,313],[80,305],[91,289],[77,284],[96,278],[104,263],[87,258],[106,246],[128,254],[158,275],[175,301],[154,317],[121,343],[104,327]]),
    },
    {
      id: "belt", label: "허리 장식", kind: "scan",
      paths: single(tusked
        ? [[274,342],[293,337],[290,297],[309,319],[345,319],[355,297],[368,314],[362,338],[383,345],[364,373],[365,403],[348,419],[350,386],[326,402],[303,387],[306,419],[291,404],[295,375]]
        : [[298,319],[317,327],[336,318],[355,327],[373,319],[368,344],[375,363],[365,389],[337,397],[308,389],[298,371],[298,345]]),
    },
    {
      id: "leg-guard", label: "다리 보호대", kind: "scan",
      paths: pair(tusked
        ? [[211,463],[241,451],[286,469],[313,463],[307,523],[300,567],[287,575],[279,604],[212,609],[230,564],[218,524]]
        : [[220,461],[246,477],[275,480],[319,466],[316,514],[312,533],[318,543],[310,553],[303,551],[300,582],[283,605],[223,609],[242,582],[239,552],[230,526]]),
    },
    {
      id: "weapon", label: "무기", kind: "scan",
      paths: single(tusked
        ? [[671,95],[685,81],[703,95],[716,74],[742,75],[751,104],[782,96],[788,120],[813,146],[790,157],[797,177],[789,204],[798,210],[782,235],[788,263],[769,285],[752,473],[744,609],[727,613],[704,609],[703,477],[685,287],[665,260],[676,232],[657,205],[668,173],[659,151],[642,145],[672,118]]
        : [[677,95],[692,81],[710,95],[722,75],[749,75],[756,104],[783,96],[792,107],[787,184],[820,203],[786,207],[776,285],[759,446],[751,604],[734,613],[712,610],[704,434],[689,271],[664,249],[689,248],[686,227],[624,211],[685,199],[684,176],[670,172],[682,165]]),
    },
    {
      id: tusked ? "fang" : "skull", label: tusked ? "송곳니 장식" : "해골 장식", kind: "recommendation",
      paths: single(tusked
        ? [[215,370],[227,349],[245,352],[236,374],[225,385],[237,423],[218,407]]
        : [[193,337],[198,323],[207,317],[220,319],[226,326],[221,354],[212,361],[199,357]]),
    },
    {
      id: "necklace", label: "가슴 고리", kind: "recommendation",
      paths: single(tusked
        ? [[301,203],[312,181],[334,175],[354,188],[357,215],[349,246],[338,260],[316,259],[298,247],[309,227]]
        : [[298,225],[313,218],[334,208],[357,214],[372,227],[353,229],[371,252],[346,240],[366,270],[342,248],[336,283],[328,249],[306,270],[319,240],[299,254],[310,232]]),
    },
    {
      id: "spike", label: "상완 가시 장식", kind: "recommendation",
      paths: single(tusked
        ? [[132,180],[157,194],[185,217],[219,233],[207,249],[169,231],[143,209]]
        : [[125,187],[146,186],[180,204],[207,226],[230,237],[208,260],[170,240],[145,211]]),
    },
  ];
  return parts;
}

export function bounds(paths: Point[][]) {
  const points = paths.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

export function validPath(path: Point[]) {
  if (path.length < 3 || path.length > 2048) return false;
  let doubleArea = 0;
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i];
    if (x < 0 || x > ORC_WIDTH || y < 0 || y > ORC_HEIGHT) return false;
    const [nextX, nextY] = path[(i + 1) % path.length];
    doubleArea += x * nextY - y * nextX;
  }
  const box = bounds([path]);
  return Math.abs(doubleArea) > 140 && box.width > 5 && box.height > 5;
}

export function validPart(item: unknown): item is Part {
  const part = item as Part;
  return !!part && typeof part.id === "string" && typeof part.label === "string"
    && ["scan", "recommendation", "drawn"].includes(part.kind)
    && (part.pin === undefined || (Array.isArray(part.pin) && part.pin.length === 2 &&
      part.pin.every(Number.isFinite) && part.pin[0] >= 0 && part.pin[0] <= ORC_WIDTH && part.pin[1] >= 0 && part.pin[1] <= ORC_HEIGHT))
    && Array.isArray(part.paths) && part.paths.length > 0 && part.paths.length <= 2
    && part.paths.every(path => Array.isArray(path) && path.every(point =>
      Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)) && validPath(path));
}

export function partPin(part: Part): Point {
  if (part.pin) return part.pin;
  const box = bounds([part.paths[0]]);
  return [box.x + box.width / 2, box.y + box.height / 2];
}

export function imagePoint(clientX: number, clientY: number, box: Pick<DOMRect, "width" | "height" | "left" | "top">): Point | null {
  if (!box.width || !box.height) return null;
  const x = (clientX - box.left) * ORC_WIDTH / box.width;
  const y = (clientY - box.top) * ORC_HEIGHT / box.height;
  if (x < 0 || y < 0 || x > ORC_WIDTH || y > ORC_HEIGHT) return null;
  return [Math.round(x), Math.round(y)];
}

function inside(x: number, y: number, path: Point[]) {
  let hit = false;
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    const [a, b] = path[i];
    const [c, d] = path[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) hit = !hit;
  }
  return hit;
}

// Sample inside the polygon rather than its bounding rectangle. This keeps
// the overlap gate stable when an equipment piece has two separated halves.
function coverage(path: Point[], hit: (x: number, y: number) => boolean) {
  const box = bounds([path]);
  let total = 0;
  let hits = 0;
  for (let i = 0; i < 28; i++) {
    for (let j = 0; j < 28; j++) {
      const x = box.x + box.width * (i + 0.5) / 28;
      const y = box.y + box.height * (j + 0.5) / 28;
      if (!inside(x, y, path)) continue;
      total++;
      if (hit(x, y)) hits++;
    }
  }
  return hits / Math.max(total, 1);
}

export function hasArtwork(path: Point[], pixels: Uint8ClampedArray) {
  return coverage(path, (x, y) => {
    const i = (Math.floor(y) * ORC_WIDTH + Math.floor(x)) * 4;
    return pixels[i + 3] > 40 && Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 224;
  }) > 0.06;
}

export function overlaps(paths: Point[][], part: Part) {
  return paths.some(path => part.paths.some(other => {
    const a = bounds([path]);
    const b = bounds([other]);
    if (a.x + a.width < b.x || a.y + a.height < b.y || b.x + b.width < a.x || b.y + b.height < a.y) return false;
    const [small, large] = a.width * a.height <= b.width * b.height ? [path, other] : [other, path];
    return coverage(small, (x, y) => inside(x, y, large)) >= 0.58;
  }));
}

export function recommendations(variant: number, parts: Part[], studioId: StudioId = 2) {
  return getStudioParts(studioId, variant).filter(candidate => !parts.some(part =>
    part.id === candidate.id || (part.kind === "drawn" && overlaps(candidate.paths, part))));
}
