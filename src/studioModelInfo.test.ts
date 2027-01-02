import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import sharp from "sharp";
import { previewFile } from "./components/ArtworkViewer";
import { STUDIO_IDS } from "./studioCharacters";
import { studioModelInfo, studioModelRows } from "./studioModelInfo";

test("project information matches the geometry, materials and embedded images of every visible GLB", async () => {
  for (const id of STUDIO_IDS) {
    const file = previewFile(id);
    assert.ok(file);
    const glb = readFileSync("public" + file);
    const end = 20 + glb.readUInt32LE(12);
    const json = JSON.parse(glb.toString("utf8", 20, end));
    let triangles = 0, vertices = 0, meshes = 0, uvMeshes = 0;
    const materials = new Set<number>();
    for (const node of json.nodes) {
      if (node.mesh === undefined) continue;
      const { primitives } = json.meshes[node.mesh];
      meshes++;
      let hasUV = true;
      for (const primitive of primitives) {
        assert.equal(primitive.mode ?? 4, 4, file);
        const position = primitive.attributes.POSITION;
        vertices += json.accessors[position].count;
        triangles += json.accessors[primitive.indices ?? position].count / 3;
        if (primitive.attributes.TEXCOORD_0 === undefined) hasUV = false;
        assert.equal(primitive.targets?.length ?? 0, 0, file);
        materials.add(primitive.material);
      }
      if (hasUV) uvMeshes++;
    }
    assert.equal(json.skins?.length ?? 0, 0, file);
    assert.equal(json.animations?.length ?? 0, 0, file);
    const used = [...materials].map(index => json.materials[index]);
    let largest = [0, 0];
    for (const image of json.images) {
      const buffer = json.bufferViews[image.bufferView];
      const start = end + 8 + (buffer.byteOffset ?? 0);
      const { width, height } = await sharp(glb.subarray(start, start + buffer.byteLength)).metadata();
      if (width * height > largest[0] * largest[1]) largest = [width, height];
    }
    assert.deepEqual(studioModelInfo[id], {
      bytes: glb.length, triangles, vertices, meshes, uvMeshes,
      materials: materials.size, images: json.images.length, largest,
      baseColor: used.filter(m => m.pbrMetallicRoughness?.baseColorTexture).length,
      normal: used.filter(m => m.normalTexture).length,
      metallicRoughness: used.filter(m => m.pbrMetallicRoughness?.metallicRoughnessTexture).length,
    }, file);
  }
});

test("the remesh target and confirmed module count do not replace GLB measurements", () => {
  const moduleSession = { studioId: 6 as const, selectedGridImage: 1, isModuleListConfirmed: true, moduleParts: [{}, {}] };
  const project = { tags: [], polygonCount: 150000, selectedGridImage: 1, moduleSession };
  const info = Object.fromEntries(studioModelRows(6, "modeling", project));
  assert.equal(info["목표 폴리곤 수"], "150,000");
  assert.equal(info["삼각형 수"], "122,410");
  assert.equal(info["확정 부품"], "2개");
  assert.equal(info["파일"], "GLB · 7.99 MB");
  assert.equal(Object.fromEntries(studioModelRows(1, "modeling", project))["확정 부품"], "—");
  assert.equal(Object.fromEntries(studioModelRows(6, "modeling", { ...project, selectedGridImage: 2 }))["확정 부품"], "—");
  const unconfirmed = { ...project, moduleSession: { ...project.moduleSession, isModuleListConfirmed: false } };
  assert.equal(Object.fromEntries(studioModelRows(6, "modeling", unconfirmed))["확정 부품"], "—");
  assert.equal(studioModelRows(6, "modeling", { tags: [] }).some(([label]) => label === "목표 폴리곤 수"), false);
  assert.equal(Object.fromEntries(studioModelRows(6, "texture", project))["노멀 맵"], "7 / 15개 재질");
  assert.equal(Object.fromEntries(studioModelRows(6, "rigging", project))["본 수"], "—");
});
