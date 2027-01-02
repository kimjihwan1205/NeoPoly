import { strict as assert } from "node:assert";
import { test } from "node:test";
import { projectModelId } from "./ProjectViewer";
import { previewFile } from "./ArtworkViewer";
import { createGeneratedProject } from "../workflowState";
import { isOrcProject } from "../demoMode";
import { STUDIO_IDS, studioCharacter, studioImageId } from "../studioCharacters";
import { projectLinkImages } from "./NewProjectModal";

test("project preview uses the corresponding work even when creation is restricted", () => {
  for (const id of [1, 2, 3, 4, 5, 6]) assert.equal(projectModelId({id}), id);
  for (const id of [7, 8, 1700000000000]) assert.equal(projectModelId({id}), null);
});

test("saved projects and old orc workflow saves reference the common 3D model", () => {
  const saved = createGeneratedProject("새 전사", 3, 78000);
  assert.equal(projectModelId(saved), 2);
  assert.equal(projectModelId({id: 14, workflowAssets: saved.workflowAssets}), 2);
});

test("each generated copy has its own project ID and the original model, only Orc can publish", () => {
  for (const studioId of [1, 2, 3, 4, 5, 6] as const) {
    const saved = createGeneratedProject("새 버전", 0, 150000, {
      studioId, representativeImage: "", viewerImages: [], moduleSetTitle: "",
    });
    assert.notEqual(saved.id, studioId);
    assert.equal(projectModelId(saved), studioId);
    assert.equal(isOrcProject(saved), studioId === 2);
    assert.equal(saved.sourceWorkId, studioCharacter(studioId).sourceWorkId);
  }
});

test("new project links identify all six sources without colliding with old reference IDs", () => {
  const ids = [101, 2, 103, 104, 105, 106];
  assert.deepEqual(ids.map(id => studioImageId(projectLinkImages([], [id])[0])), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(projectLinkImages([4], [2]), ["/images/orc/orc_2D_front.png"]);
});

test("시안과 모듈 선택은 보존하고 3D는 작품별 디스커버 원본을 사용한다", () => {
  for (const studioId of STUDIO_IDS) {
    const character = studioCharacter(studioId);
    for (const [index, title] of character.sets.entries()) {
      const selectedModuleSetId = String(index + 1).padStart(2, "0");
      const selectedGridImage = (index + 1) % 4;
      const saved = createGeneratedProject(character.name, 4, 150000, {
        studioId, selectedGridImage, selectedModuleSetId, moduleSetTitle: title,
        representativeImage: character.concepts[selectedGridImage], viewerImages: character.views,
      });
      assert.equal(saved.selectedGridImage, selectedGridImage);
      assert.equal(saved.selectedModuleSetId, selectedModuleSetId);
      const id = projectModelId(saved);
      assert.ok(id);
      assert.equal(previewFile(id), previewFile(studioId));
    }
  }
});
