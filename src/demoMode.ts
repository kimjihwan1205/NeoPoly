import { orcSource } from "./turnaroundParts";
import { useSyncExternalStore } from "react";
import { readJSON, writeJSON, useStoredState } from "./localStore";
import { isStudioId, studioImageId, studioProjectId, studioSource, type StudioId } from "./studioCharacters";
import {
  TURNAROUND_DRAFT_KEY,
  TURNAROUND_MODULE_SESSION_KEY,
  type TurnaroundModuleSession,
} from "./turnaroundModuleSession";
import { MODEL_GENERATION_REQUEST_KEY, requestTurnaroundFlow } from "./workflowState";

export const isPhonePreview = () =>
  typeof window !== "undefined" &&
  window.self !== window.top &&
  new URLSearchParams(window.location.search).has("phone");
const phoneQuery = "(max-width: 767px)";
export const isMobileMode = () =>
  typeof window !== "undefined" && (isPhonePreview() || window.matchMedia?.(phoneQuery).matches === true);
function watchMobile(update: () => void) {
  const media = window.matchMedia(phoneQuery);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
export const useMobileMode = () => useSyncExternalStore(watchMobile, isMobileMode, () => false);

export { orcSource as orcImage };
const ORC_PROJECT_ID = 2;
export function isOrcImage(image?: string) {
  if (typeof image !== "string" || !image) return false;
  if (typeof location !== "undefined" && image.startsWith(location.origin + "/"))
    image = image.slice(location.origin.length);
  image = image.split(/[?#]/)[0];
  return /^\/images\/(?:work_(?:%20| )2\.png$|Discover_in_orc\d+\.png$|orc(?:_3DF|_re)?\/)/i.test(image);
}
export function isOrcProject(project: {
  id: number;
  image?: string;
  workflowAssets?: unknown;
  sourceWorkId?: string;
}) {
  return studioProjectId(project) === ORC_PROJECT_ID;
}

type DraftPrompt = { studioId?: StudioId; projectId?: number | null; prompt?: string; references?: number[] };
export type MobileDraft = {
  studioId?: StudioId;
  projectId?: number;
  linked?: boolean;
  selectedGridImage: number;
  prompt: string;
  references: number[];
  image: string;
  stage: "image" | "turnaround" | "modular";
  moduleSession?: TurnaroundModuleSession;
  turnaround?: unknown;
  promptSession?: DraftPrompt;
  updatedAt: number;
};

type DraftIdentity = Pick<MobileDraft, "projectId" | "promptSession" | "studioId" | "image" | "linked">;
export function draftStudioId(draft: Partial<DraftIdentity>): StudioId {
  return draft.studioId ?? draft.promptSession?.studioId ?? studioImageId(draft.image) ?? ORC_PROJECT_ID;
}

// A standalone concept appears on its character's starter project. Only
// explicit project resumes should edit that project when the model is saved.
export function draftProjectId(draft: Partial<DraftIdentity>) {
  return draft.projectId ?? draft.promptSession?.projectId ?? draftStudioId(draft);
}
export function linkedDraftProject(draft: MobileDraft) {
  const id = draftProjectId(draft);
  const linked = draft.linked ?? (id !== draftStudioId(draft) || draft.promptSession?.projectId != null);
  return linked ? id : undefined;
}

const DRAFT_KEY = "neopoly_studio_drafts_v1";
function legacyDrafts() {
  const previous = readJSON<MobileDraft | null>("neopoly_orc_draft_v1", null);
  return previous ? [previous] : [];
}
function findDraft(drafts: MobileDraft[], projectId?: number, studioId?: StudioId, deleted: number[] = []) {
  return drafts.find(draft => draft && !deleted.includes(draftProjectId(draft)) &&
    (projectId === undefined || draftProjectId(draft) === projectId) &&
    (studioId === undefined || draftStudioId(draft) === studioId)) ?? null;
}
export const PROMPT_KEY = "neopoly:prompt-session";
export const FLOW_KEY = "neopoly:turnaround-flow";
const RETURN_KEY = "neopoly:return-to-generated-images";
export function getMobileDraft(projectId?: number, studioId?: StudioId) {
  return findDraft(readJSON(DRAFT_KEY, legacyDrafts()), projectId, studioId, readJSON("neopoly_deleted_project_ids", []));
}
export function useMobileDraft(projectId?: number, studioId?: StudioId) {
  const [drafts] = useStoredState(DRAFT_KEY, legacyDrafts);
  const [deleted] = useStoredState<number[]>("neopoly_deleted_project_ids", []);
  return findDraft(drafts, projectId, studioId, deleted);
}
export const readFlow = () =>
  readJSON<{ studioId?: StudioId; projectId?: number; selectedGridImage?: number; isModularSelected?: boolean; isTurnaroundSelected?: boolean }>(
    FLOW_KEY,
    {},
    workflowStorage(),
  ) ?? {};

function readPrompt() {
  return readJSON<DraftPrompt | null>(PROMPT_KEY, null, workflowStorage());
}
export function readStudioId(): StudioId {
  const flowId = readFlow().studioId;
  if (isStudioId(flowId)) return flowId;
  const promptId = readPrompt()?.studioId;
  return isStudioId(promptId) ? promptId : ORC_PROJECT_ID;
}
export function setStudioId(id: StudioId) {
  if (readStudioId() !== id) clearWorkflowSession();
  return writeJSON(FLOW_KEY, { studioId: id, selectedGridImage: 0 }, workflowStorage());
}

export function saveMobileDraft(patch: Partial<MobileDraft>): boolean {
  const flow = readFlow();
  const studioId = patch.studioId ?? readStudioId();
  const prompt = patch.promptSession ?? readPrompt();
  const sameFlow = (flow.studioId ?? ORC_PROJECT_ID) === studioId;
  const sameCharacter = (prompt?.studioId ?? ORC_PROJECT_ID) === studioId;
  const targetId = patch.projectId ?? (sameFlow ? flow.projectId : undefined) ??
    (sameCharacter ? prompt?.projectId : undefined);
  const projectId = targetId ?? studioId;
  const promptSession = sameCharacter && (prompt?.projectId == null || prompt.projectId === projectId) ? prompt : undefined;
  const selectedGridImage = patch.selectedGridImage ?? (sameFlow ? flow.selectedGridImage : undefined) ?? 0;
  const next: MobileDraft = {
    stage: "image",
    prompt: promptSession?.prompt ?? "",
    references: promptSession?.references ?? [],
    image: studioSource(studioId, selectedGridImage),
    ...patch,
    selectedGridImage,
    promptSession,
    studioId,
    projectId,
    linked: targetId != null,
    updatedAt: Date.now(),
  };
  const others = readJSON(DRAFT_KEY, legacyDrafts()).filter(draft => draft &&
    (draftProjectId(draft) !== projectId || draftStudioId(draft) !== studioId));
  const saved = writeJSON(DRAFT_KEY, [next, ...others]);
  if (saved) writeJSON("neopoly_selected_project_id", projectId);
  return saved;
}
export function clearWorkflowSession() {
  const storage = workflowStorage();
  [
    MODEL_GENERATION_REQUEST_KEY,
    RETURN_KEY,
    TURNAROUND_MODULE_SESSION_KEY,
    PROMPT_KEY,
    TURNAROUND_DRAFT_KEY,
    FLOW_KEY,
    "neopoly:return-to-turnaround-tab",
  ].forEach((key) => storage.removeItem(key));
}

export function prepareWorkflow(draft: MobileDraft, stage = draft.stage) {
  const studioId = draftStudioId(draft);
  const projectId = linkedDraftProject(draft);
  const data = {
    studioId,
    projectId,
    startTab: stage === "modular" ? "modular" : "turnaround",
    isTurnaroundSelected: true,
    isModularSelected: stage === "modular",
    selectedGridImage: draft.selectedGridImage,
    isOrcWorkflow: studioId === ORC_PROJECT_ID,
  };
  clearWorkflowSession();
  requestTurnaroundFlow(workflowStorage(), data);
  if (draft.moduleSession) writeJSON(TURNAROUND_MODULE_SESSION_KEY, draft.moduleSession, workflowStorage());
  if (draft.turnaround) writeJSON(TURNAROUND_DRAFT_KEY, draft.turnaround, workflowStorage());
  if (draft.promptSession)
    writeJSON(PROMPT_KEY, { ...draft.promptSession, studioId, projectId: projectId ?? null }, workflowStorage());
  if (stage === "image") writeJSON(RETURN_KEY, data, workflowStorage());
  return stage === "image" ? "full_workflow_chat" : "turnaround";
}

export const isOrcNote = (note: { id: number; images?: string[] }) => !!note.images?.some(isOrcImage);

// An iframe shares the top-level tab's session storage. Keep transient editing state
// separate, while localStorage holds intentionally shared projects and publications.
export function workflowStorage() {
  const prefix = isPhonePreview() ? "phone:" : "";
  return {
    getItem: (key: string) => sessionStorage.getItem(prefix + key),
    setItem: (key: string, value: string) => sessionStorage.setItem(prefix + key, value),
    removeItem: (key: string) => sessionStorage.removeItem(prefix + key),
  };
}

/** Keep stage changes and project-dialog resumes on the same saved variant. */
export function restoreProjectStage(
  project: {
    id: number;
    sourceWorkId?: string;
    workflowAssets?: unknown;
    selectedGridImage?: number;
    moduleSession?: TurnaroundModuleSession;
    promptSession?: object;
  },
  stage: string,
) {
  const storage = workflowStorage();
  clearWorkflowSession();
  const studioId = studioProjectId(project) ?? ORC_PROJECT_ID;
  const flow = {
    studioId,
    projectId: project.id,
    selectedGridImage: project.selectedGridImage ?? 0,
    isTurnaroundSelected: true,
    isModularSelected: !["Concept", "Image Gen", "Turnaround"].includes(stage),
    startTab: stage === "Modular" ? "modular" : "turnaround",
    isOrcWorkflow: studioId === ORC_PROJECT_ID,
  };
  requestTurnaroundFlow(storage, flow);
  if (project.moduleSession) writeJSON(TURNAROUND_MODULE_SESSION_KEY, project.moduleSession, storage);
  if (project.promptSession)
    writeJSON(PROMPT_KEY, { ...project.promptSession, studioId, projectId: project.id }, storage);
  if (stage === "Image Gen" || stage === "Concept")
    writeJSON(RETURN_KEY, { ...flow, concept: stage === "Concept" }, storage);
}
