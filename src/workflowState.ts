import type { TurnaroundModuleSession } from "./turnaroundModuleSession";
import { studioCharacter, studioSource, studioViews, type StudioId } from "./studioCharacters";

export const MODEL_GENERATION_REQUEST_KEY = "neopoly:model-generation-request";
// Only the prototype's new-model sequence uses this clock. Opening a GLB is independent.
export const MODEL_GENERATION_DURATION_MS = 10_000;
export const PROJECT_STORAGE_KEY = "neopoly_projects_v3";

export type TurnaroundTab = "turnaround" | "modular";

export function resolveImageWorkflowNextStep(
  isTurnaroundSelected: boolean,
  isModularSelected: boolean,
): { page: "turnaround" | "modeling_generation"; startTab: TurnaroundTab | null } {
  if (isTurnaroundSelected) {
    return { page: "turnaround", startTab: "turnaround" };
  }
  if (isModularSelected) {
    return { page: "turnaround", startTab: "modular" };
  }
  return { page: "modeling_generation", startTab: null };
}

export function getInitialTurnaroundTab(
  returnTab: string | null,
  rawFlowState: string | null,
): TurnaroundTab {
  if (returnTab === "turnaround" || returnTab === "modular") return returnTab;
  if (!rawFlowState) return "turnaround";

  try {
    const flowState = JSON.parse(rawFlowState) as { startTab?: TurnaroundTab };
    return flowState.startTab === "modular" ? "modular" : "turnaround";
  } catch {
    return "turnaround";
  }
}

export function requestModelGeneration(
  storage: Pick<Storage, "setItem">,
  source = "workflow",
) {
  storage.setItem(MODEL_GENERATION_REQUEST_KEY, source);
}

export function requestTurnaroundFlow<T>(
  storage: Pick<Storage, "setItem" | "removeItem">,
  flowState: T,
) {
  storage.removeItem("neopoly:return-to-turnaround-tab");
  storage.setItem("neopoly:turnaround-flow", JSON.stringify(flowState));
}

export function filterActiveConsistencyIssues<T extends { id: string }>(
  issues: T[],
  ignored: Set<string>,
  resolved: Set<string>,
) {
  return issues.filter(
    (issue) => !ignored.has(issue.id) && !resolved.has(issue.id),
  );
}

export function getInitialModuleSelection(restoredSelection?: string) {
  return restoredSelection || "";
}

export function getTurnaroundHeaderTabState(
  isModularSelected: boolean,
  isModularAccessible: boolean,
  activeTab: "turnaround" | "modular",
) {
  const isModularActive = activeTab === "modular";

  return {
    showModularTab: isModularSelected || isModularActive,
    isModularTabDisabled: !isModularAccessible && !isModularActive,
  };
}

export function getTurnaroundHeaderPresentation(
  isTurnaroundSelected: boolean,
  isModularSelected: boolean,
  activeTab: TurnaroundTab,
) {
  return {
    mode:
      isTurnaroundSelected && isModularSelected
        ? ("switcher" as const)
        : ("title" as const),
    title: activeTab === "modular" ? "이미지 모듈화" : "턴어라운드",
  };
}

export const POLYGON_TARGETS = {
  "80K": 80000,
  "150K": 150000,
  "500K": 500000,
  "700K": 700000,
};

export function projectPolygonCount(project?: { polygonCount?: number; tags?: string[] }) {
  if (project?.polygonCount && Number.isSafeInteger(project.polygonCount) && project.polygonCount > 0) {
    return project.polygonCount;
  }
  // Earlier versions only saved the selected quality as a tag.
  const quality = project?.tags?.find(tag => /^#(?:80|150|500|700)K$/.test(tag));
  return quality ? POLYGON_TARGETS[quality.slice(1) as keyof typeof POLYGON_TARGETS] : POLYGON_TARGETS["500K"];
}

export function createGeneratedProject(
  name: string,
  moduleSetCount: number,
  polygonCount: number,
  preview?: {
    studioId?: StudioId;
    representativeImage: string;
    viewerImages: string[];
    moduleSetTitle?: string;
    renderImage?: string;
    renderPrompt?: string;
    sourceImages?: string[];
    moduleSetImages?: string[];
    finalModelImage?: string;
    selectedGridImage?: number;
    selectedModuleSetId?: string;
    moduleSession?: TurnaroundModuleSession;
    promptSession?: object;
  },
) {
  const studioId = preview?.studioId ?? 2;
  const character = studioCharacter(studioId);
  const selectedGridImage = Number.isSafeInteger(preview?.selectedGridImage) && preview.selectedGridImage >= 0
    ? preview.selectedGridImage : 0;
  const defaultViewerImages = studioId === 2 ? [
    "/images/orc_3DF/orc_00_3dF01.png",
    "/images/orc_3DF/orc_00_3dF02.png",
    "/images/orc_3DF/orc_00_3dF03.png",
    "/images/orc_3DF/orc_00_3dF04.png",
  ] : studioViews(studioId, selectedGridImage);
  const setPreview = moduleSetCount > 0 ? preview : undefined;
  // Older Orc saves offered all four styles without recording individual sets.
  const legacyOrcSets = studioId === 2 && moduleSetCount === 4;
  const moduleSetTag = setPreview?.moduleSetTitle?.replace(/\s+/g, "");
  const moduleSetImages = setPreview?.moduleSetImages ?? (legacyOrcSets
    ? ["01", "02", "03", "04"].map(id => `/images/orc_3DF/orc_${id}_3dF01.png`)
    : []);
  const viewerImages = preview?.viewerImages?.length ? preview.viewerImages : defaultViewerImages;
  const image = preview?.representativeImage || viewerImages[0];
  const renderImage = preview?.renderImage?.trim();

  return {
    id: Date.now(),
    sourceWorkId: character.sourceWorkId,
    polygonCount,
    selectedGridImage,
    selectedModuleSetId: setPreview?.selectedModuleSetId ?? (legacyOrcSets ? "01" : undefined),
    moduleSession: preview?.moduleSession?.selectedGridImage === selectedGridImage ? preview.moduleSession : undefined,
    promptSession: preview?.promptSession,
    name: name.trim() || "새 3D 모델링",
    description:
      "AI Studio 풀 워크플로우에서 생성한 3D 모델링 프로젝트입니다.",
    status: "Completed",
    statusColor: "#4ADE80",
    date: new Date().toLocaleDateString("ko-KR"),
    image,
    listImage: image,
    viewerImages,
    workflowAssets: {
      ...(renderImage ? { renderImage, renderPrompt: preview?.renderPrompt ?? "" } : {}),
      sourceImages: preview?.sourceImages?.length
        ? preview.sourceImages
        : [studioSource(studioId, selectedGridImage)],
      moduleSetImages,
      finalModelImage: preview?.finalModelImage || viewerImages[0],
    },
    referenceImages: [...character.references],
    tags: [
      character.tag,
      "#3D모델링",
      ...(moduleSetCount > 0 ? [`#${moduleSetCount}개모듈세트`] : []),
      `#${Math.round(polygonCount / 1000)}K`,
      ...(moduleSetTag ? [`#${moduleSetTag}`] : []),
    ],
  };
}
