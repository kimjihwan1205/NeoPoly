import type { Part, Point } from "./turnaroundParts";

// All outlines are relative to the 850 × 670 artwork area used for drawing.
export const scan = (id: string, label: string, ...paths: Point[][]): Part => ({ id, label, kind: "scan", paths });
export const suggest = (id: string, label: string, ...paths: Point[][]): Part => ({ id, label, kind: "recommendation", paths });

export function revealHeight(part: Part) {
  const rows = part.paths.flat().map(point => point[1]);
  const max = Math.max(...rows);
  return part.id === "weapon" ? max : (Math.min(...rows) + max) / 2;
}

export function orderParts(parts: Part[]): Part[] {
  const scans = parts.filter(p => p.kind === "scan").sort((a, b) => revealHeight(a) - revealHeight(b));
  return [...scans, ...parts.filter(p => p.kind !== "scan")];
}
