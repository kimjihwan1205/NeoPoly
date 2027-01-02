import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { CONCEPT_BATCH_SIZE, restoredConceptCount, STUDIO_IDS, studioCharacter, studioImageId, studioNoteId, studioPromptId, studioRenderImage, studioSource, studioViews, studioOutfitViews } from "./studioCharacters";
import { getStudioParts, renderedPartPreview, setPartPreview } from "./turnaroundParts";

test("처음 네 장과 추가 두 묶음은 서로 다른 시안이며 각 시안의 턴어라운드와 렌더가 연결된다", () => {
  assert.equal(CONCEPT_BATCH_SIZE, 4);
  for (const id of STUDIO_IDS) {
    const character = studioCharacter(id);
    const images = Array.from({length: 12}, (_, i) => studioSource(id, i));
    assert.equal(new Set(images.map(src => readFileSync("public" + src, "base64"))).size, 12);
    assert.equal(studioImageId(character.cover), id);
    assert.equal(studioNoteId({ images: ["", ...character.references] }), id);
    for (const [i, image] of character.concepts.entries()) {
      const views = studioViews(id, i);
      assert.equal(studioSource(id, i), image);
      assert.equal(studioImageId(image + "?edit=2"), id);
      const slot = i % CONCEPT_BATCH_SIZE;
      assert.deepEqual(views, studioViews(id, slot));
      assert.ok(existsSync("public" + studioRenderImage(image)), image);
      assert.ok(!views.includes(image));
      assert.equal(new Set(views).size, 4);
      for (const path of [image, ...views]) assert.ok(existsSync("public" + path), path);
      if (id !== 2) {
        assert.equal(image, `/studio/${character.slug}/illustration-${i + 1}.webp`);
        assert.equal(studioRenderImage(image), studioRenderImage(studioSource(id, slot)));
        const outfits = studioOutfitViews(id, i);
        for (const [index, angle] of ["front", "angle", "side", "back"].entries()) {
          const prefix = `/studio/${character.slug}/`;
          assert.equal(views[index], prefix + `turn-${slot + 1}-${angle}.webp`);
          assert.equal(outfits[index], prefix + `outfit-${slot + 1}-${angle}.webp`);
          assert.ok(existsSync("public" + outfits[index]), outfits[index]);
        }
      }
    }
  }
});

test("이미지 시안에 복귀하면 선택 번호와 추가 생성한 마지막 묶음까지 표시한다", () => {
  assert.equal(restoredConceptCount(0), 4);
  assert.equal(restoredConceptCount(4), 8);
  assert.equal(restoredConceptCount(1, 12), 12);
  assert.equal(restoredConceptCount(11, 4), 12);
  assert.equal(restoredConceptCount(14, 8), 16);
  assert.equal(restoredConceptCount(0, NaN), 4);
});

test("자료 없이 시작하면 프롬프트에서 처음 언급한 작품을 찾는다", () => {
  for (const id of STUDIO_IDS) {
    const { name, prompt } = studioCharacter(id);
    assert.equal(studioPromptId(name), id);
    assert.equal(studioPromptId(prompt), id);
  }
  assert.equal(studioPromptId("와이번과 오크 전사"), 3);
  assert.equal(studioPromptId("코뿔소 전사와 엘프"), 6);
  assert.equal(studioPromptId("A streetwear basketball player"), 5);
  assert.equal(studioPromptId("산업용 에셋"), undefined);
});

test("모델링 결과는 동일한 세트와 부품의 렌더 이미지를 쓰고 원본과 오크는 그대로 둔다", () => {
  const renders = new Set<string>();
  const check = (artwork: string, rendered: string) => {
    const segments = artwork.split("/");
    segments.splice(-1, 0, "render");
    assert.equal(rendered, segments.join("/"));
    assert.equal(studioRenderImage(rendered), rendered);
    assert.ok(existsSync("public" + rendered), rendered);
    renders.add(rendered);
  };
  for (const id of STUDIO_IDS) {
    for (let index = 0; index < 4; index++) {
      if (id === 2) {
        for (const part of getStudioParts(id, index)) {
          assert.deepEqual(renderedPartPreview(id, index, part, 0), setPartPreview(id, index, part, 0));
        }
        continue;
      }
      for (const src of studioOutfitViews(id, index)) check(src, studioRenderImage(src));
      for (const src of studioViews(id, index)) assert.equal(studioRenderImage(src), src);
      for (const part of getStudioParts(id, index)) {
        for (const setIndex of [undefined, 0, 1, 2, 3]) {
          const art = setPartPreview(id, index, part, setIndex);
          const render = renderedPartPreview(id, index, part, setIndex);
          assert.equal(render.label, art.label);
          assert.equal(render.mask, undefined);
          check(art.src, render.src);
          const drawn = { ...part, kind: "drawn" as const, label: "직접 추가" };
          const custom = renderedPartPreview(id, index, drawn, setIndex);
          assert.equal(custom.mask, drawn);
          assert.equal(custom.label, drawn.label);
          check(studioSource(id, index), custom.src);
        }
      }
    }
  }
  assert.equal(renders.size, 80 + 204 + 160 + 20);
});

test("기본 장비와 네 가지 세트는 각각 독립된 이미지 8개를 사용하고 직접 그린 영역은 유지한다", () => {
  const aliases: Record<string, string> = { jersey: "jacket", joggers: "shorts", socks: "leggings" };
  for (const id of STUDIO_IDS) {
    if (id === 2) continue;
    const { slug, sets } = studioCharacter(id);
    assert.equal(new Set(sets).size, 4);
    for (let i = 0; i < 4; i++) {
      const source = studioSource(id, i);
      const parts = getStudioParts(id, i);
      const files = new Set<string>();
      for (const part of parts) {
        const base = setPartPreview(id, i, part);
        assert.equal(base.src, `/studio/${slug}/gear-${i + 1}-${part.id}.webp`);
        assert.equal(base.label, part.label);
        assert.equal(base.mask, undefined);
        files.add(base.src);
        const drawn = { ...part, kind: "drawn" as const };
        for (let j = 0; j < 4; j++) {
          const preview = setPartPreview(id, i, part, j);
          const slot = slug === "street" ? aliases[part.id] ?? part.id : part.id;
          assert.equal(preview.src, `/studio/${slug}/kit-${j + 1}-${slot}.webp`);
          assert.ok(preview.label);
          assert.equal(preview.mask, undefined);
          files.add(preview.src);
          assert.deepEqual(setPartPreview(id, i, drawn, j), { src: source, mask: drawn, label: part.label });
          assert.equal(setPartPreview(id, i, { ...part, label: "직접 이름" }, j).label, "직접 이름");
        }
      }
      assert.equal(files.size, 40, source);
      for (const path of files) assert.ok(existsSync("public" + path), path);
    }
  }
});
