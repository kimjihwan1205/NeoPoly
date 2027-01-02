import assert from "node:assert/strict";
import { test } from "node:test";
import { readJSON, writeJSON } from "./localStore";
import { parseNoteTags, upsertNote } from "./noteState";
import { PROJECT_STORAGE_KEY } from "./workflowState";

test("저장한 모델의 착용 모습만 렌더로 열고 원본 시안과 보드 자료를 유지한다", () => {
  const view = "/studio/elf/outfit-3-side.webp";
  const render = "/studio/elf/render/outfit-3-side.webp";
  const source = "/studio/elf/illustration-2.webp";
  const data = {
    image: view, viewerImages: [view, render],
    workflowAssets: { sourceImages: [source], moduleSetImages: [view], finalModelImage: view },
  };
  const storage = { getItem: () => JSON.stringify(data) };
  assert.deepEqual(readJSON("boards", {}, storage), data);
  assert.deepEqual(readJSON(PROJECT_STORAGE_KEY, {}, storage), {
    image: render, viewerImages: [render, render],
    workflowAssets: { sourceImages: [source], moduleSetImages: [render], finalModelImage: render },
  });
});

test("저장된 보드와 프로젝트의 예전 시안과 각도 주소만 교체한다", () => {
  const saved = {
    image: "/studio/elf/concept-2.webp",
    references: ["/studio/dinosaur/side-3.webp?version=2", "/studio/wyvern/front.webp"],
    untouched: ["/studio/rhino/base.webp", "/studio/street/kit-1-jacket.webp", "메모 /studio/elf/front.webp"],
  };
  assert.deepEqual(readJSON("projects", {}, { getItem: () => JSON.stringify(saved) }), {
    ...saved, image: "/studio/elf/illustration-2.webp",
    references: ["/studio/dinosaur/turn-3-side.webp", "/studio/wyvern/turn-1-front.webp"],
  });
});

test("local storage preserves intentionally empty lists and handles corrupt JSON", () => {
  assert.deepEqual(readJSON("notes", [1], { getItem: () => "[]" }), []);
  assert.deepEqual(readJSON("notes", [1], { getItem: () => "{" }), [1]);
  assert.deepEqual(readJSON("notes", [1], { getItem: () => null }), [1]);
});
test("quota failures return false instead of claiming a successful save", () => {
  assert.equal(writeJSON("notes", [], { setItem() { throw new Error("quota"); } }), false);
  let saved = "";
  assert.equal(writeJSON("notes", [1], { setItem(_, value) { saved = value; } }), true);
  assert.equal(saved, "[1]");
});
test("editing replaces only the selected note; tags are deduplicated", () => {
  const first = { id: 1, title: "원본" } as any;
  const second = { id: 2, title: "유지" } as any;
  const result = upsertNote([first, second], { ...first, title: "수정" });
  assert.equal(result.length, 2);
  assert.equal(result[1], second);
  assert.equal(result[0].title, "수정");
  assert.deepEqual(parseNoteTags("#갑옷, 전사 #갑옷"), ["#갑옷", "#전사"]);
});
