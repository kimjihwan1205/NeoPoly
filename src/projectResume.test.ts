import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PROJECTS } from "./components/ProjectPage";
import {
  buildResumePrompt,
  buildResumeReferences,
  getResumeTarget,
  getStageLabel,
  hasPreparedResults,
  readResumedProject,
  writeResumedProject,
} from "./projectResume";

test("a project continues on the screen of its stage", () => {
  assert.deepEqual(getResumeTarget("Concept"), { page: "full_workflow_chat" });
  assert.deepEqual(getResumeTarget("Turnaround"), { page: "turnaround", tab: "turnaround" });
  assert.deepEqual(getResumeTarget("Modular"), { page: "turnaround", tab: "modular" });
  assert.deepEqual(getResumeTarget("Modeling"), { page: "modeling_generation", step: "generate" });
  assert.deepEqual(getResumeTarget("Completed"), { page: "modeling_generation", step: "texture" });
  assert.deepEqual(getResumeTarget("모르는 단계"), { page: "full_workflow_chat" });
});

test("every default project has a Korean stage label and its own prompt and references", () => {
  for (const project of DEFAULT_PROJECTS) {
    assert.match(getStageLabel(project.status), /[가-힣]/, project.name);
    assert.ok(buildResumePrompt(project).includes(project.description));
    const references = buildResumeReferences(project);
    assert.equal(references[0].image, project.image);
    assert.equal(new Set(references.map((item) => item.id)).size, references.length);
  }
});

test("all six prepared models and their saved copies can resume without unlocking unrelated projects", () => {
  assert.deepEqual(DEFAULT_PROJECTS.filter(hasPreparedResults).map((project) => project.id), [1, 2, 3, 4, 5, 6]);
  assert.equal(hasPreparedResults({ id: 101, name: "사용자 이름", status: "Completed", sourceWorkId: "rhino-demo" }), true);
  assert.equal(hasPreparedResults({ id: 102, name: "오크", status: "Completed" }), false);
});

test("the resumed project survives a reload and can be cleared", () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  const project = { id: 3, name: "이름", hasOwnResults: false, modelingStep: "generate" as const };
  writeResumedProject(storage, project);
  assert.deepEqual(readResumedProject(storage), project);
  writeResumedProject(storage, null);
  assert.equal(readResumedProject(storage), null);
});
