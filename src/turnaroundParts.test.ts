import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { STUDIO_IDS, studioCharacter, studioSource } from "./studioCharacters";
import { bounds, getOrcParts, getStudioParts, hasArtwork, imagePoint, orcSource, ORC_HEIGHT, ORC_WIDTH, overlaps, partPin, recommendations, validPart, validPath, type Point } from "./turnaroundParts";

for (let variant = 0; variant < 4; variant++) {
  const parts = getOrcParts(variant);
  assert.ok(parts.every(validPart));
  const scanned = parts.filter(part => part.kind === "scan");
  assert.equal(scanned.length, 5);
  assert.ok(scanned.find(part => part.id === "weapon")!.paths.flat().every(([x]) => x > 600));
  const candidates = recommendations(variant, scanned);
  assert.deepEqual(candidates.map(p => p.label), [variant === 1 ? "송곳니 장식" : "해골 장식", "가슴 고리", "상완 가시 장식"]);
  assert.deepEqual(recommendations(variant, parts), []);
  const drawn = { ...candidates[0], id: "new", kind: "drawn" as const };
  assert.ok(overlaps(drawn.paths, candidates[0]));
  assert.equal(recommendations(variant, [...scanned, drawn]).length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(parts)), parts);
}
assert.equal(orcSource(5), "/images/orc/orc_create02.png");
assert.equal(validPart({ id: "arm", paths: [[]] }), false);
assert.equal(validPath([[2, 2], [40, 40], [60, 60]]), false);
assert.equal(validPath([[5, 5], [51, 3], [51, 25], [1, 32]]), true);
assert.equal(imagePoint(12, 21, { left: 23, top: 3, width: 850, height: 670 }), null);
for (const scale of [0.3, 0.9, 1, 1.65]) {
  assert.deepEqual(imagePoint(20 + 218 * scale, 18 + 320 * scale, {
    left: 20, top: 18, width: 850 * scale, height: 670 * scale,
  }), [218, 320]);
}
const pixels = new Uint8ClampedArray(850 * 670 * 4).fill(255);
const path: Point[] = [[10, 5], [80, 5], [80, 100], [10, 100]];
assert.equal(hasArtwork(path, pixels), false);
pixels.fill(120, 850 * 4 * 8, 850 * 4 * 65);
assert.equal(hasArtwork(path, pixels), true);
console.log("오크 시안별 영역, 후보 중복, 크기 변환, 빈 여백과 경로 검증 통과");

for (const id of STUDIO_IDS) {
  for (const variant of studioCharacter(id).concepts.keys()) {
    const source = studioSource(id, variant);
    const file = fileURLToPath(new URL("../public" + source, import.meta.url));
    const pixels = new Uint8ClampedArray(await sharp(file).resize(ORC_WIDTH, ORC_HEIGHT).ensureAlpha().raw().toBuffer());
    const parts = getStudioParts(id, variant);
    const scanned = parts.filter(part => part.kind === "scan");
    const suggested = recommendations(variant, scanned, id);
    assert.equal(scanned.length, 5, source);
    assert.equal(suggested.length, 3, source);
    assert.deepEqual([...scanned, ...suggested], parts);
    assert.equal(new Set(parts.map(part => part.id)).size, parts.length);
    if (id === 2 && variant < 4) assert.deepEqual(parts, getOrcParts(variant));
    const revealPositions = scanned.map(part => {
      const box = bounds(part.paths);
      return box.y + box.height * (part.id === "weapon" ? 1 : 0.5);
    });
    assert.deepEqual(revealPositions, [...revealPositions].sort((a, b) => a - b), source);
    // On a 320px phone the 44px circular button must not cover another pin's center.
    const pins = scanned.map(partPin);
    for (const [i, [x, y]] of pins.entries()) {
      for (const [a, b] of pins.slice(i + 1)) {
        assert.ok(Math.hypot(x - a, y - b) * 288 / ORC_WIDTH > 22, source);
      }
    }
    for (const part of parts) {
      const description = source + " " + part.label;
      assert.ok(validPart(part), description);
      assert.ok(part.paths.every(path => hasArtwork(path, pixels)), description);
      assert.ok(!parts.some(other => other !== part && overlaps(part.paths, other)), description);
    }
    const drawn = { ...suggested[0], kind: "drawn" as const, id: "manual" };
    assert.deepEqual(recommendations(variant, [...scanned, drawn], id), suggested.slice(1));
  }
}
console.log("모든 캐릭터의 최초 및 추가 시안에서 원본과 스캔·추천 영역, 직접 그린 영역 중복 검증 통과");

import { parseTurnaroundModuleSession, restoreTurnaround, type TurnaroundDraft } from "./turnaroundModuleSession";
const edits: TurnaroundDraft = {
  selectedGridImage: 1,
  selectedViewId: "angle",
  viewVersions: { front: 0, angle: 1, side: 0, back: 0 },
  viewPrompts: { front: "", angle: "갑옷 색 조정", side: "", back: "" },
  viewHistories: { angle: [{ id: 1, prompt: "갑옷 색 조정", selection: [{ left: 20, top: 42 }] }] },
  locked: ["front"], resolved: ["arm-length"], ignored: [],
};
const savedParts = [...getOrcParts(1).slice(0, 6), { id: "manual-1", label: "벨트 끈", kind: "drawn", paths: [path] }];
const restored = parseTurnaroundModuleSession(JSON.stringify({
  selectedGridImage: 1, turnaround: edits, isModuleScanComplete: true, isModuleListConfirmed: true,
  moduleParts: savedParts, generatedModules: savedParts.map(part => part.id), moduleSets: [],
  selectedPart: "manual-1", moduleDrafts: {}, moduleNameInputs: {}, newSetTag: "",
}));
assert.deepEqual(restored?.moduleParts, savedParts);
assert.ok(restored?.moduleParts.every(validPart));
assert.deepEqual(restoreTurnaround(restored?.turnaround, 1), edits);
assert.equal(restoreTurnaround(restored?.turnaround, 2), undefined);
assert.equal(restoreTurnaround(restored?.turnaround, 1, 1), undefined);
const elfEdits = { ...edits, studioId: 1 };
assert.deepEqual(restoreTurnaround(elfEdits, 1, 1), elfEdits);
assert.equal(restoreTurnaround(elfEdits, 1), undefined);
assert.equal(restoreTurnaround(elfEdits, 1, 6), undefined);
assert.equal(restoreTurnaround(elfEdits, 0, 1), undefined);
assert.equal(restoreTurnaround({ ...edits, viewHistories: { angle: [null] } }, 1), undefined);
console.log("시안별 수정 상태와 직접 그린 파트 복원 검증 통과");
