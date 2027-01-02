import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { STUDIO_IDS } from "./studioCharacters";
import { studioModelSets } from "./studioModelSets";
import { createFallbackConfirmedModuleSession } from "./turnaroundModuleSession";

test("모듈 미생성 시 기본 3D 이미지만 남고 세트가 생기지 않는다", () => {
  for (const id of STUDIO_IDS) {
    const session = createFallbackConfirmedModuleSession([], [], {}, {}, "", id, 2);
    const empty = studioModelSets(id, 2, session, ["legacy"]);
    assert.deepEqual(empty.sets, []);
    assert.deepEqual(studioModelSets(id, 2).sets, []);
    assert.equal(empty.resolveSet("01"), undefined);
    for (let i = 0; i < 4; i++) {
      const image = empty.preview(undefined, i);
      assert.ok(existsSync("public" + image), image);
      if (id === 2) assert.match(image, /orc_00_/);
    }
  }
});

test("생성한 세트만 순서대로 표시하고 구형 선택값과 스타일을 복원한다", () => {
  for (const id of STUDIO_IDS) {
    const data = [
      { id: "set-01", variant: 2, tag: "붉은 가죽" },
      { id: "set-02", variant: 2, tag: "푸른 가죽" },
    ];
    const session = createFallbackConfirmedModuleSession([], data, {}, {}, "", id, 0);
    const kit = studioModelSets(id, 0, session);
    assert.deepEqual(kit.sets.map(set => set.title), ["붉은 가죽", "푸른 가죽"]);
    assert.equal(kit.resolveSet("03")?.id, "set-01");
    assert.equal(kit.resolveSet("set-02")?.title, "푸른 가죽");
    const image = kit.preview("set-01", 0);
    assert.match(image, id === 2 ? /orc_03_/ : /outfit-3-front/);
    assert.ok(existsSync("public" + image), image);
    assert.equal(kit.preview("set-02", 0), image);
    assert.equal(studioModelSets(id, 0, { ...session, isModuleListConfirmed: false }).sets.length, 0);
    assert.equal(studioModelSets(id, 0, null, ["a", "b", "c", "d"]).sets.length, 4);
  }
});
