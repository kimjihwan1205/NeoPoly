import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { modelBadge, previewFile } from "./ArtworkViewer";

test("AI 생성 표시는 모델이 있는 작품에만 붙고 오크와 직접 등록한 오크는 제외한다", () => {
  for (const id of [1, 3, 4, 5, 6]) assert.equal(modelBadge(id), "AI 생성 3D");
  for (const id of [2, 10002]) assert.equal(modelBadge(id), "3D");
  assert.equal(modelBadge(7), null);
});

test("작품별 3D 파일과 포스터는 서로 일치하고 텍스처와 노멀 맵이 포함되어 있다", () => {
  const folders = ["elf", "orc", "wyvern", "dinosaur", "street", "rhino"];
  for (const [index, folder] of folders.entries()) {
    const file = previewFile(index + 1);
    assert.ok(file?.startsWith(`/models/${folder}/`), folder);
    const glb = readFileSync(`public${file}`);
    assert.equal(glb.toString("ascii", 0, 4), "glTF");
    assert.equal(glb.readUInt32LE(4), 2);
    assert.equal(glb.readUInt32LE(8), glb.length);
    const data = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
    assert.ok(data.meshes.length && data.images.length);
    for (const image of data.images) assert.ok(data.bufferViews[image.bufferView]);
    assert.ok(data.materials.some((material: { normalTexture?: unknown }) => material.normalTexture));
    const poster = readFileSync(`public/models/${folder}/poster.webp`);
    assert.equal(poster.toString("ascii", 8, 12), "WEBP");
  }
  assert.equal(previewFile(10002), previewFile(2));
  assert.equal(previewFile(7), undefined);
});
