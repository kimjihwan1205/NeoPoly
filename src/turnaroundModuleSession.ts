import { isStudioId, studioCharacter, type StudioId } from "./studioCharacters";

const oldStyles = {
  1: ["숲의 궁수", "달빛 파수꾼", "황혼의 사수", "왕실 수호대"],
  3: ["협곡 비룡", "서리 날개", "화산 비룡", "밤의 추적자"],
  4: ["밀림 탐험대", "고원 운송대", "붉은 사막길", "야간 원정대"],
  5: ["홈 코트", "원정 경기", "선셋 코트", "미드나이트"],
  6: ["고대 수호자", "이끼 숲 전사", "붉은 대지", "검은 성채"],
};

export const TURNAROUND_MODULE_SESSION_KEY = "neopoly:turnaround-module-session";
export const TURNAROUND_DRAFT_KEY = "neopoly:draft-turnaround";

export type ViewId = "front" | "angle" | "side" | "back";
export type TurnaroundViewVersion = {
  id: number;
  prompt: string;
  selection: { left: number; top: number }[];
};

export type TurnaroundDraft = {
  studioId?: StudioId;
  selectedGridImage: number;
  selectedViewId: ViewId;
  viewVersions: Record<ViewId, number>;
  viewPrompts: Record<ViewId, string>;
  viewHistories: Partial<Record<ViewId, TurnaroundViewVersion[]>>;
  ignored: string[];
  resolved: string[];
  locked: ViewId[];
};

export type TurnaroundModuleSession = {
  studioId?: StudioId;
  selectedGridImage?: number;
  turnaround?: TurnaroundDraft;
  isModuleScanComplete: boolean;
  isModuleListConfirmed: boolean;
  isModuleListDrawerOpen?: boolean;
  moduleParts: unknown[];
  generatedModules: string[];
  moduleSets: unknown[];
  selectedPart: string;
  moduleDrafts: Record<string, unknown>;
  moduleNameInputs: Record<string, string>;
  newSetTag: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const views: ViewId[] = ["front", "angle", "side", "back"];
export function restoreTurnaround(value: unknown, selectedGridImage: number, studioId: StudioId = 2): TurnaroundDraft | undefined {
  if (!isRecord(value) || (value.studioId ?? 2) !== studioId || value.selectedGridImage !== selectedGridImage ||
      !views.includes(value.selectedViewId as ViewId) || !Array.isArray(value.locked) ||
      !Array.isArray(value.ignored) || !Array.isArray(value.resolved) ||
      !isRecord(value.viewVersions) || !isRecord(value.viewPrompts) || !isRecord(value.viewHistories)) return;
  for (const id of views) {
    const versions = value.viewHistories[id] ?? [];
    if (!Number.isInteger(value.viewVersions[id]) || typeof value.viewPrompts[id] !== "string" ||
      !Array.isArray(versions) || !versions.every(v => isRecord(v) && Number.isInteger(v.id) &&
        typeof v.prompt === "string" && Array.isArray(v.selection))) return;
  }
  return value as TurnaroundDraft;
}

export const parseTurnaroundModuleSession = (
  raw: string | null,
  studioId?: StudioId,
  selectedGridImage?: number,
): TurnaroundModuleSession | null => {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      !isRecord(parsed) ||
      (parsed.studioId !== undefined && !isStudioId(parsed.studioId)) ||
      (studioId !== undefined && (parsed.studioId ?? 2) !== studioId) ||
      (selectedGridImage !== undefined && (parsed.selectedGridImage ?? 0) !== selectedGridImage) ||
      typeof parsed.isModuleScanComplete !== "boolean" ||
      typeof parsed.isModuleListConfirmed !== "boolean" ||
      !Array.isArray(parsed.moduleParts) ||
      !Array.isArray(parsed.generatedModules) ||
      !parsed.generatedModules.every((item) => typeof item === "string") ||
      !Array.isArray(parsed.moduleSets) ||
      typeof parsed.selectedPart !== "string" ||
      !isRecord(parsed.moduleDrafts) ||
      !isRecord(parsed.moduleNameInputs) ||
      !Object.values(parsed.moduleNameInputs).every((item) => typeof item === "string") ||
      typeof parsed.newSetTag !== "string"
    ) {
      return null;
    }

    const id = parsed.studioId;
    if (isStudioId(id) && id !== 2) {
      const styles = studioCharacter(id).sets;
      // Earlier versions allowed multiple named sets with the same artwork.
      // Keep their IDs and user labels intact when reopening a saved project.
      parsed.moduleSets = parsed.moduleSets.filter(set => {
        if (!isRecord(set) || typeof set.variant !== "number" || !styles[set.variant] ||
            typeof set.tag !== "string") return false;
        if (set.tag === oldStyles[id][set.variant]) set.tag = styles[set.variant];
        return true;
      });
    }
    return parsed as TurnaroundModuleSession;
  } catch {
    return null;
  }
};

export const createFallbackConfirmedModuleSession = <
  TPart extends { id: string },
  TSet,
  TDraft,
>(
  moduleParts: TPart[],
  moduleSets: TSet[],
  moduleDrafts: Record<string, TDraft>,
  moduleNameInputs: Record<string, string>,
  newSetTag: string,
  studioId: StudioId = 2,
  selectedGridImage = 0,
): TurnaroundModuleSession => ({
  studioId,
  selectedGridImage,
  isModuleScanComplete: true,
  isModuleListConfirmed: true,
  isModuleListDrawerOpen: false,
  moduleParts,
  generatedModules: moduleParts.map((part) => part.id),
  moduleSets,
  selectedPart: moduleParts[0]?.id ?? "",
  moduleDrafts,
  moduleNameInputs,
  newSetTag,
});
