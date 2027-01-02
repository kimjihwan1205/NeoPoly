import assert from "node:assert/strict";
import { test } from "node:test";
import { STUDIO_IDS, studioCharacter } from "./studioCharacters";
import { createFallbackConfirmedModuleSession, parseTurnaroundModuleSession } from "./turnaroundModuleSession";
import { moduleSetOptions, restoreModuleSets, type ModuleSet } from "./turnaroundModuleSets";

test("기본 부품을 확정하고 돌아와도 입력 없는 세트는 만들지 않는다", () => {
  for (const id of STUDIO_IDS) {
    const fallback = createFallbackConfirmedModuleSession([{ id: "weapon" }], [], {}, {}, "", id, 2);
    const restored = parseTurnaroundModuleSession(JSON.stringify(fallback), id, 2);
    assert.equal(restored?.isModuleListConfirmed, true);
    assert.deepEqual(restored?.generatedModules, ["weapon"]);
    assert.deepEqual(restoreModuleSets(id, restored?.moduleSets), []);
    assert.deepEqual(restoreModuleSets(id), []);
    for (const text of ["", "   ", "\t\n"]) {
      assert.equal(moduleSetOptions(id, [], text, 2).nextSet, null);
    }
  }
});

test("세트 번호는 생성 순서이고 이미지 종류는 선택한 스타일에 맞춘다", () => {
  for (const id of STUDIO_IDS) {
    const style = studioCharacter(id).sets[2];
    const first = moduleSetOptions(id, [], " " + style + " ", 0).nextSet;
    assert.ok(first);
    assert.equal(first.id, "set-01");
    assert.equal(first.tag, style);
    assert.equal(first.variant, 2);
    const second = moduleSetOptions(id, [first], "  붉은 비늘 장식 ", 0).nextSet;
    assert.ok(second);
    assert.equal(second.id, "set-02");
    assert.equal(second.tag, "붉은 비늘 장식");
    assert.deepEqual(restoreModuleSets(id, [first, second]), [first, second]);
  }
});

test("오크는 같은 스타일을 여러 번 사용해도 각각의 세트가 보존된다", () => {
  const sets: ModuleSet[] = [];
  const style = studioCharacter(2).sets[0];
  for (let i = 0; i < 6; i++) {
    const { nextSet } = moduleSetOptions(2, sets, style, 0);
    assert.ok(nextSet);
    assert.equal(nextSet.variant, 0);
    sets.push(nextSet);
  }
  assert.equal(new Set(sets.map(set => set.id)).size, sets.length);
  assert.deepEqual(restoreModuleSets(2, sets), sets);
});

test("다른 캐릭터는 사용하지 않은 스타일을 우선하며 이전 중복 세트도 유지한다", () => {
  const old = [
    { id: "set-01", variant: 1, tag: "첫 번째 이름" },
    { id: "set-03", variant: 1, tag: "두 번째 이름" },
  ];
  const sets = restoreModuleSets(6, old);
  assert.deepEqual(sets.map(({ id, variant, tag }) => ({ id, variant, tag })), old);
  const duplicate = moduleSetOptions(6, sets, studioCharacter(6).sets[1], 0);
  assert.equal(duplicate.nextSet, null);
  assert.equal(duplicate.duplicateStyle, true);
  const variantCount = studioCharacter(6).sets.length;
  for (let i = 1; i < variantCount; i++) {
    const { nextSet } = moduleSetOptions(6, sets, "고대 나무 갑옷", 3);
    assert.ok(nextSet);
    assert.ok(!sets.some(set => set.id === nextSet.id || set.variant === nextSet.variant));
    sets.push(nextSet);
  }
  assert.equal(moduleSetOptions(6, sets, "서리 갑옷", 0).nextSet, null);
});
