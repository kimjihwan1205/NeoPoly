import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import {
  clearWorkflowSession,
  draftProjectId,
  FLOW_KEY,
  getMobileDraft,
  linkedDraftProject,
  isOrcImage,
  isOrcNote,
  isOrcProject,
  orcImage,
  prepareWorkflow,
  PROMPT_KEY,
  readFlow,
  readStudioId,
  restoreProjectStage,
  saveMobileDraft,
  setStudioId,
  workflowStorage,
} from "./demoMode";
import { TURNAROUND_DRAFT_KEY, TURNAROUND_MODULE_SESSION_KEY } from "./turnaroundModuleSession";
import { MODEL_GENERATION_REQUEST_KEY } from "./workflowState";
import { studioCharacter, studioSource } from "./studioCharacters";

test("publication accepts only the Orc source, including previous saves, independently of the project name", () => {
  assert.equal(isOrcProject({ id: 2 }), true);
  assert.equal(isOrcProject({ id: 14, sourceWorkId: "orc-demo" }), true);
  assert.equal(isOrcProject({ id: 19, workflowAssets: { sourceImages: [orcImage(3)] } }), true);
  const different = { id: 6, name: "오크", tags: ["오크"], image: "/images/Discover_in_Rhino01.png" };
  assert.equal(isOrcProject(different), false);
  assert.equal(isOrcProject({ id: 50, sourceWorkId: "elf-demo", workflowAssets: { sourceImages: [orcImage(0)] } }), false);
  assert.equal(isOrcImage("/images/work_%202.png"), true);
  assert.equal(isOrcImage("https://other.example/images/work_%202.png"), false);
  assert.equal(isOrcNote({ id: 4, images: ["/images/Discover_in_Wyvern01.png"] }), false);
  assert.equal(isOrcNote({ id: 15, images: [orcImage(1) + "?edit=1"] }), true);
});

test("older Orc drafts belong to their prompt's project or just the original Orc", () => {
  assert.equal(draftProjectId({}), 2);
  assert.equal(draftProjectId({ promptSession: { projectId: null } }), 2);
  assert.equal(draftProjectId({ promptSession: { projectId: 101 } }), 101);
  assert.equal(draftProjectId({ projectId: 102, promptSession: { projectId: null } }), 102);
});

function setupWorkflow(t: TestContext) {
  const memory = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => m.set(k, v),
      removeItem: (k: string) => m.delete(k),
    };
  };
  const session = memory(),
    top = {};
  const mock = {
    localStorage: memory(),
    dispatchEvent: () => true,
    top,
    self: top,
    location: { search: "" },
  };
  for (const [key, value] of [
    ["window", mock],
    ["sessionStorage", session],
  ] as const) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  return mock;
}

test("preview working state stays private until save, then the PC resumes with no generation request", (t) => {
  const mock = setupWorkflow(t);
  const desktop = workflowStorage();
  desktop.setItem(FLOW_KEY, JSON.stringify({ selectedGridImage: 3 }));
  desktop.setItem(MODEL_GENERATION_REQUEST_KEY, "direct");
  mock.self = {};
  mock.location.search = "?phone=1";
  const phone = workflowStorage();
  assert.equal(phone.getItem(FLOW_KEY), null);
  phone.setItem(FLOW_KEY, JSON.stringify({ selectedGridImage: 1 }));
  phone.setItem(PROMPT_KEY, JSON.stringify({ projectId: 2, prompt: "황금 장식", references: [-20000] }));
  assert.equal(saveMobileDraft({ stage: "turnaround", turnaround: { selectedViewId: "angle" } }), true);
  mock.self = mock.top;
  mock.location.search = "";
  assert.equal(readFlow().selectedGridImage, 3);
  const work = getMobileDraft()!;
  assert.equal(work.image, orcImage(1));
  assert.equal(work.projectId, 2);
  assert.equal(prepareWorkflow(work), "turnaround");
  assert.equal(readFlow().selectedGridImage, 1);
  assert.equal(desktop.getItem(MODEL_GENERATION_REQUEST_KEY), null);
  assert.deepEqual(JSON.parse(desktop.getItem(PROMPT_KEY)!), {
    projectId: 2,
    studioId: 2,
    prompt: "황금 장식",
    references: [-20000],
  });
  assert.equal(JSON.parse(desktop.getItem(TURNAROUND_DRAFT_KEY)!).selectedViewId, "angle");
  desktop.setItem(TURNAROUND_MODULE_SESSION_KEY, "stale");
  restoreProjectStage({ id: 2, selectedGridImage: 2 }, "Modular");
  assert.equal(readFlow().selectedGridImage, 2);
  assert.equal(readFlow().isModularSelected, true);
  for (const k of [TURNAROUND_DRAFT_KEY, TURNAROUND_MODULE_SESSION_KEY, PROMPT_KEY])
    assert.equal(desktop.getItem(k), null);
  clearWorkflowSession();
  assert.deepEqual(getMobileDraft(), work);
  assert.notEqual(phone.getItem(PROMPT_KEY), null);

  // Opening a saved project directly at Turnaround need not have a prompt.
  restoreProjectStage({ id: 101, selectedGridImage: 1 }, "Turnaround");
  assert.ok(saveMobileDraft({ stage: "turnaround" }));
  const saved = getMobileDraft()!;
  assert.equal(saved.projectId, 101);
  assert.equal(mock.localStorage.getItem("neopoly_selected_project_id"), "101");
  prepareWorkflow(saved);
  assert.ok(saveMobileDraft({ stage: "modular" }));
  assert.equal(getMobileDraft()?.projectId, 101);
  clearWorkflowSession();
  assert.ok(saveMobileDraft({ stage: "image" }));
  assert.equal(getMobileDraft()?.projectId, 2);
});

test("legacy drafts survive alongside standalone concepts and linked copies for all six characters", (t) => {
  const mock = setupWorkflow(t);
  const legacy = { promptSession: { projectId: 101 }, stage: "image", image: orcImage(1), selectedGridImage: 1 };
  mock.localStorage.setItem("neopoly_orc_draft_v1", JSON.stringify(legacy));
  assert.deepEqual(getMobileDraft(101), legacy);
  const storage = workflowStorage();
  storage.setItem(PROMPT_KEY, JSON.stringify({ studioId: 3 }));
  assert.equal(readStudioId(), 3);
  for (const studioId of [1, 2, 3, 4, 5, 6] as const) {
    const projectId = 510 + studioId;
    setStudioId(studioId);
    assert.equal(readStudioId(), studioId);
    assert.equal(readFlow().selectedGridImage, 0);
    assert.ok(saveMobileDraft({ selectedGridImage: 2, stage: "image" }));
    assert.equal(linkedDraftProject(getMobileDraft(studioId)!), undefined);
    restoreProjectStage({
      id: projectId,
      sourceWorkId: studioCharacter(studioId).sourceWorkId,
      selectedGridImage: 1,
      promptSession: { prompt: "다시 작업" },
    }, "Turnaround");
    assert.ok(saveMobileDraft({ stage: "turnaround" }));
    const linked = getMobileDraft(projectId, studioId)!;
    assert.equal(linkedDraftProject(linked), projectId);
    assert.equal(linked.image, studioSource(studioId, 1));
    assert.equal(getMobileDraft(studioId)?.image, studioSource(studioId, 2));
    assert.equal(getMobileDraft(projectId, studioId === 1 ? 2 : 1), null);
    clearWorkflowSession();
    prepareWorkflow(linked);
    assert.equal(readStudioId(), studioId);
    assert.equal(readFlow().projectId, projectId);
    assert.deepEqual(JSON.parse(storage.getItem(PROMPT_KEY)!), { studioId, projectId, prompt: "다시 작업" });
    prepareWorkflow(getMobileDraft(studioId)!);
    assert.equal(readFlow().projectId, undefined);
    assert.equal(readFlow().selectedGridImage, 2);
  }
  assert.deepEqual(getMobileDraft(101), legacy);
  mock.localStorage.setItem("neopoly_deleted_project_ids", JSON.stringify([516]));
  assert.equal(getMobileDraft(516), null);
  assert.equal(getMobileDraft()?.studioId, 6);
});
