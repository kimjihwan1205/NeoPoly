import assert from "node:assert/strict";
import {
  createFallbackConfirmedModuleSession,
  parseTurnaroundModuleSession,
} from "./turnaroundModuleSession";

assert.equal(parseTurnaroundModuleSession(null), null);
assert.equal(parseTurnaroundModuleSession("{broken"), null);

const restored = parseTurnaroundModuleSession(
  JSON.stringify({
    isModuleScanComplete: true,
    isModuleListConfirmed: true,
    moduleParts: [{ id: "weapon" }],
    generatedModules: ["weapon"],
    moduleSets: [{ id: "set-01" }],
    selectedPart: "weapon",
    moduleDrafts: {},
    moduleNameInputs: {},
    newSetTag: "습격",
  }),
);

assert.equal(restored?.isModuleScanComplete, true);
assert.equal(restored?.isModuleListConfirmed, true);
assert.deepEqual(restored?.generatedModules, ["weapon"]);
assert.deepEqual(parseTurnaroundModuleSession(JSON.stringify(restored), 2, 0), restored);
assert.equal(parseTurnaroundModuleSession(JSON.stringify(restored), 6, 0), null);
assert.equal(parseTurnaroundModuleSession(JSON.stringify({ ...restored, studioId: 9 })), null);

const fallback = createFallbackConfirmedModuleSession(
  [{ id: "weapon" }, { id: "shoulder" }],
  [{ id: "set-01" }],
  { weapon: { label: "무기" } },
  { weapon: "무기" },
  "해골 전사",
);

assert.equal(fallback.isModuleScanComplete, true);
assert.equal(fallback.isModuleListConfirmed, true);
assert.deepEqual(fallback.generatedModules, ["weapon", "shoulder"]);

const rhino = createFallbackConfirmedModuleSession(
  [{ id: "mask" }], [], {}, {}, "", 6, 3,
);
const encoded = JSON.stringify(rhino);
assert.equal(rhino.studioId, 6);
assert.deepEqual(parseTurnaroundModuleSession(encoded, 6, 3), rhino);
assert.equal(parseTurnaroundModuleSession(encoded, 6, 2), null);
assert.equal(parseTurnaroundModuleSession(encoded, 2, 3), null);

const olderSets = parseTurnaroundModuleSession(JSON.stringify({
  ...rhino, moduleSets: [
    { id: "set-01", variant: 0, tag: "고대 수호자" },
    { id: "set-02", variant: 0, tag: "직접 지은 이름" },
  ],
}), 6, 3);
assert.deepEqual(olderSets?.moduleSets, [
  { id: "set-01", variant: 0, tag: "사자 근위대" },
  { id: "set-02", variant: 0, tag: "직접 지은 이름" },
]);

console.log("모델링에서 돌아올 때 모듈 리스트 확정 상태를 복원합니다.");
