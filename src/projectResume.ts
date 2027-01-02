import { studioProjectId, type StudioId } from "./studioCharacters";
import { createContext } from "react";
import type { TurnaroundTab } from "./workflowState";

/** The part of a saved project that resuming needs. */
export interface ResumableProject {
  id: number;
  name: string;
  description?: string;
  status: string;
  tags?: string[];
  image?: string;
  sourceWorkId?: string;
  workflowAssets?: unknown;
  referenceImages?: string[];
}

export type ResumeModelingStep = "generate" | "remesh" | "texture";

export type ResumeTarget =
  | { page: "full_workflow_chat" }
  | { page: "turnaround"; tab: TurnaroundTab }
  | { page: "modeling_generation"; step: ResumeModelingStep };

/** Project being continued; shown in the workflow header of every stage. */
export interface ResumedProject {
  id: number;
  name: string;
  studioId?: StudioId;
  hasOwnResults: boolean;
  modelingStep: ResumeModelingStep;
}

const PROMPT: ResumeTarget = { page: "full_workflow_chat" };

const STAGES: Record<string, { label: string; target: ResumeTarget }> = {
  Concept: { label: "컨셉", target: PROMPT },
  Art: { label: "아트", target: PROMPT },
  "Image Gen": { label: "이미지 생성", target: PROMPT },
  Turnaround: { label: "턴어라운드", target: { page: "turnaround", tab: "turnaround" } },
  Modular: { label: "모듈화", target: { page: "turnaround", tab: "modular" } },
  Modeling: { label: "모델링", target: { page: "modeling_generation", step: "generate" } },
  Polish: { label: "폴리시", target: { page: "modeling_generation", step: "generate" } },
  Remesh: { label: "리메시", target: { page: "modeling_generation", step: "remesh" } },
  Texture: { label: "텍스처", target: { page: "modeling_generation", step: "texture" } },
  Material: { label: "재질", target: { page: "modeling_generation", step: "texture" } },
  Finish: { label: "완료", target: { page: "modeling_generation", step: "texture" } },
  Completed: { label: "완료", target: { page: "modeling_generation", step: "texture" } },
};

export const getStageLabel = (status: string) => STAGES[status]?.label ?? status;

/** Screen a project continues on. Unknown stages start from the prompt. */
export const getResumeTarget = (status: string): ResumeTarget => STAGES[status]?.target ?? PROMPT;

export const hasPreparedResults = (project: ResumableProject) =>
  studioProjectId(project) !== undefined;

export const buildResumePrompt = (project: ResumableProject) =>
  [`[${project.name}]`, project.description, (project.tags ?? []).join(" ")].filter(Boolean).join("\n");

/** Cover image first, then the saved references, without repeats. Ids stay clear of board and note assets. */
export const buildResumeReferences = (project: ResumableProject) =>
  Array.from(new Set([project.image, ...(project.referenceImages ?? [])].filter((image): image is string => Boolean(image))))
    .map((image, index) => ({ id: -(20000 + index), title: `${project.name} ${index + 1}`, image }));

const RESUMED_PROJECT_KEY = "neopoly:resumed-project";

export function readResumedProject(storage: Pick<Storage, "getItem">): ResumedProject | null {
  try {
    const parsed = JSON.parse(storage.getItem(RESUMED_PROJECT_KEY) || "null") as ResumedProject | null;
    return parsed && typeof parsed.id === "number" && typeof parsed.name === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export function writeResumedProject(
  storage: Pick<Storage, "setItem" | "removeItem">,
  project: ResumedProject | null,
) {
  if (project) storage.setItem(RESUMED_PROJECT_KEY, JSON.stringify(project));
  else storage.removeItem(RESUMED_PROJECT_KEY);
}

export const ResumedProjectContext = createContext<ResumedProject | null>(null);
