import assert from "node:assert/strict";
import { studioCharacter, studioSource, studioViews } from "./studioCharacters";
import {
  createGeneratedProject,
  filterActiveConsistencyIssues,
  getInitialTurnaroundTab,
  getInitialModuleSelection,
  getTurnaroundHeaderPresentation,
  getTurnaroundHeaderTabState,
  projectPolygonCount,
  requestModelGeneration,
  requestTurnaroundFlow,
  resolveImageWorkflowNextStep,
} from "./workflowState";

const issues = [{ id: "a" }, { id: "b" }, { id: "c" }];

assert.deepEqual(
  filterActiveConsistencyIssues(
    issues,
    new Set(["a"]),
    new Set(["b"]),
  ).map((issue) => issue.id),
  ["c"],
);

const project = createGeneratedProject("오크 전사 최종본", 4, 500000);
assert.equal(project.name, "오크 전사 최종본");
assert.equal(project.status, "Completed");
assert.deepEqual(project.viewerImages, [
  "/images/orc_3DF/orc_00_3dF01.png",
  "/images/orc_3DF/orc_00_3dF02.png",
  "/images/orc_3DF/orc_00_3dF03.png",
  "/images/orc_3DF/orc_00_3dF04.png",
]);
assert.equal(project.tags.includes("#4개모듈세트"), true);
assert.equal(project.selectedModuleSetId, "01");
assert.deepEqual(project.workflowAssets.moduleSetImages, [
  "/images/orc_3DF/orc_01_3dF01.png",
  "/images/orc_3DF/orc_02_3dF01.png",
  "/images/orc_3DF/orc_03_3dF01.png",
  "/images/orc_3DF/orc_04_3dF01.png",
]);
assert.equal(project.tags.includes("#500K"), true);
assert.equal(project.sourceWorkId, "orc-demo");
assert.equal(project.polygonCount, 500000);
assert.equal(project.workflowAssets.renderImage, undefined);
assert.equal(project.workflowAssets.renderPrompt, undefined);
assert.equal(project.image, project.viewerImages[0]);
assert.equal(projectPolygonCount({ tags: ["#오크", "#150K"] }), 150000);
assert.equal(projectPolygonCount({ polygonCount: 214000, tags: ["#500K"] }), 214000);
assert.equal(projectPolygonCount({ polygonCount: -1 }), 500000);

const baseOnly = createGeneratedProject("기본 오크", 0, 150000);
assert.equal(baseOnly.selectedModuleSetId, undefined);
assert.deepEqual(baseOnly.workflowAssets.moduleSetImages, []);
assert.deepEqual(baseOnly.viewerImages, project.viewerImages);
assert.deepEqual(baseOnly.tags, ["#오크", "#3D모델링", "#150K"]);

for (const studioId of [1, 3, 4, 5, 6] as const) {
  const character = studioCharacter(studioId);
  const project = createGeneratedProject("저장된 모델", 0, 150000, {
    studioId, selectedGridImage: 1, viewerImages: [], representativeImage: "", moduleSetTitle: "",
  });
  assert.equal(project.sourceWorkId, character.sourceWorkId);
  assert.equal(project.image, studioViews(studioId, 1)[0]);
  assert.equal(project.workflowAssets.finalModelImage, studioViews(studioId, 1)[0]);
  assert.equal(project.selectedModuleSetId, undefined);
  assert.deepEqual(project.workflowAssets.moduleSetImages, []);
  assert.deepEqual(project.workflowAssets.sourceImages, [studioSource(studioId, 1)]);
  assert.deepEqual(project.referenceImages, character.references);
  assert.ok(project.tags.includes(character.tag));
  assert.doesNotMatch(JSON.stringify(project), /orc-demo|\/orc[_/]|#오크|#0개모듈세트/i);
}

const modules = {
  selectedGridImage: 1, isModuleScanComplete: true, isModuleListConfirmed: true,
  moduleParts: [{ id: "manual-1", label: "가죽 장식", paths: [[[1, 1], [50, 12], [15, 78]]] }],
  generatedModules: ["manual-1"], moduleSets: [], selectedPart: "manual-1",
  moduleDrafts: {}, moduleNameInputs: {}, newSetTag: "",
};
const preview = {
  representativeImage: "/images/orc_3DF/orc_03_3dF01.png",
  viewerImages: ["/images/orc_3DF/orc_03_3dF01.png"],
  moduleSetTitle: "습격 전투 세트",
  selectedGridImage: 1, selectedModuleSetId: "03",
  moduleSession: modules, promptSession: { prompt: "전투 오크", references: [2, 4] },
  renderPrompt: "생성하지 않고 닫은 프롬프트",
};
// An empty set list must clear a prior selection without losing confirmed parts.
const noSets = createGeneratedProject("기본 부품만 확정", 0, 150000, {
  ...preview, moduleSetImages: preview.viewerImages,
});
assert.equal(noSets.selectedModuleSetId, undefined);
assert.deepEqual(noSets.workflowAssets.moduleSetImages, []);
assert.deepEqual(noSets.tags, baseOnly.tags);
assert.deepEqual(noSets.moduleSession, modules);

const oneSet = createGeneratedProject("사용자 추가 세트", 1, 150000, {
  ...preview, selectedModuleSetId: "set-01", moduleSetImages: preview.viewerImages,
  moduleSession: { ...modules, moduleSets: [{ id: "set-01", variant: 2, tag: preview.moduleSetTitle }] },
});
assert.equal(oneSet.selectedModuleSetId, "set-01");
assert.deepEqual(oneSet.workflowAssets.moduleSetImages, ["/images/orc_3DF/orc_03_3dF01.png"]);
assert.ok(oneSet.tags.includes("#1개모듈세트"));
assert.ok(oneSet.tags.includes("#습격전투세트"));
const restored = JSON.parse(JSON.stringify(createGeneratedProject("저장한 오크", 4, 214000, preview)));
assert.deepEqual(restored.workflowAssets.sourceImages, ["/images/orc/orc_create02.png"]);
assert.equal(restored.selectedGridImage, 1);
assert.equal(restored.selectedModuleSetId, "03");
assert.equal(restored.polygonCount, 214000);
assert.equal(restored.workflowAssets.renderImage, undefined);
assert.equal(restored.workflowAssets.renderPrompt, undefined);
assert.deepEqual(restored.moduleSession, modules);
assert.deepEqual(restored.promptSession, preview.promptSession);
assert.equal(createGeneratedProject("다른 시안", 4, 80000, { ...preview, selectedGridImage: 3 }).moduleSession, undefined);

const savedPreviewProject = createGeneratedProject(
  "정찰 장비 오크",
  4,
  150000,
  {
    representativeImage: "/images/orc_3DF/orc_04_3dF02.png",
    viewerImages: [
      "/images/orc_3DF/orc_04_3dF01.png",
      "/images/orc_3DF/orc_04_3dF02.png",
      "/images/orc_3DF/orc_04_3dF03.png",
      "/images/orc_3DF/orc_04_3dF04.png",
    ],
    moduleSetTitle: "부족 정찰 세트",
    renderImage: "/images/Discover_in_orc01.png",
    renderPrompt: "orc render prompt",
    sourceImages: ["/images/orc/orc_create01.png"],
    moduleSetImages: [
      "/images/orc_3DF/orc_01_3dF01.png",
      "/images/orc_3DF/orc_02_3dF01.png",
      "/images/orc_3DF/orc_03_3dF01.png",
      "/images/orc_3DF/orc_04_3dF01.png",
    ],
    finalModelImage: "/images/Discover_in_orc04.png",
  },
);
assert.equal(savedPreviewProject.image, "/images/orc_3DF/orc_04_3dF02.png");
assert.equal(savedPreviewProject.listImage, "/images/orc_3DF/orc_04_3dF02.png");
assert.deepEqual(savedPreviewProject.viewerImages, [
  "/images/orc_3DF/orc_04_3dF01.png",
  "/images/orc_3DF/orc_04_3dF02.png",
  "/images/orc_3DF/orc_04_3dF03.png",
  "/images/orc_3DF/orc_04_3dF04.png",
]);
assert.equal(savedPreviewProject.tags.includes("#부족정찰세트"), true);
assert.deepEqual(savedPreviewProject.workflowAssets, {
  renderImage: "/images/Discover_in_orc01.png",
  renderPrompt: "orc render prompt",
  sourceImages: ["/images/orc/orc_create01.png"],
  moduleSetImages: [
    "/images/orc_3DF/orc_01_3dF01.png",
    "/images/orc_3DF/orc_02_3dF01.png",
    "/images/orc_3DF/orc_03_3dF01.png",
    "/images/orc_3DF/orc_04_3dF01.png",
  ],
  finalModelImage: "/images/Discover_in_orc04.png",
});
assert.equal(getInitialModuleSelection(undefined), "");
assert.equal(getInitialModuleSelection("weapon"), "weapon");

assert.deepEqual(getTurnaroundHeaderTabState(false, false, "turnaround"), {
  showModularTab: false,
  isModularTabDisabled: true,
});
assert.deepEqual(getTurnaroundHeaderTabState(true, false, "turnaround"), {
  showModularTab: true,
  isModularTabDisabled: true,
});
assert.deepEqual(getTurnaroundHeaderTabState(true, true, "turnaround"), {
  showModularTab: true,
  isModularTabDisabled: false,
});
assert.deepEqual(getTurnaroundHeaderTabState(false, false, "modular"), {
  showModularTab: true,
  isModularTabDisabled: false,
});
assert.deepEqual(
  getTurnaroundHeaderPresentation(true, false, "turnaround"),
  {
    mode: "title",
    title: "턴어라운드",
  },
);
assert.deepEqual(
  getTurnaroundHeaderPresentation(false, true, "modular"),
  {
    mode: "title",
    title: "이미지 모듈화",
  },
);
assert.deepEqual(
  getTurnaroundHeaderPresentation(true, true, "turnaround"),
  {
    mode: "switcher",
    title: "턴어라운드",
  },
);

assert.deepEqual(resolveImageWorkflowNextStep(true, false), {
  page: "turnaround",
  startTab: "turnaround",
});
assert.deepEqual(resolveImageWorkflowNextStep(false, true), {
  page: "turnaround",
  startTab: "modular",
});
assert.deepEqual(resolveImageWorkflowNextStep(false, false), {
  page: "modeling_generation",
  startTab: null,
});
assert.equal(
  getInitialTurnaroundTab(
    null,
    JSON.stringify({ startTab: "modular", isModularSelected: true }),
  ),
  "modular",
);
assert.equal(
  getInitialTurnaroundTab("turnaround", JSON.stringify({ startTab: "modular" })),
  "turnaround",
);

const modelRequestEntries: Array<[string, string]> = [];
requestModelGeneration(
  {
    setItem(key, value) {
      modelRequestEntries.push([key, value]);
    },
  },
  "modular",
);
assert.deepEqual(modelRequestEntries, [
  ["neopoly:model-generation-request", "modular"],
]);

const flowStorageChanges = {
  removed: [] as string[],
  saved: [] as Array<[string, string]>,
};
requestTurnaroundFlow(
  {
    removeItem(key) {
      flowStorageChanges.removed.push(key);
    },
    setItem(key, value) {
      flowStorageChanges.saved.push([key, value]);
    },
  },
  {
    startTab: "modular",
    isTurnaroundSelected: false,
    isModularSelected: true,
  },
);
assert.deepEqual(flowStorageChanges.removed, [
  "neopoly:return-to-turnaround-tab",
]);
assert.deepEqual(flowStorageChanges.saved, [
  [
    "neopoly:turnaround-flow",
    JSON.stringify({
      startTab: "modular",
      isTurnaroundSelected: false,
      isModularSelected: true,
    }),
  ],
]);

console.log("워크플로우 완료 상태와 프로젝트 생성 정보가 올바릅니다.");
