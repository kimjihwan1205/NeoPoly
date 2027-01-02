import React, { useEffect, useMemo, useRef, useState } from "react";
import { readFlow, readStudioId, useMobileMode, saveMobileDraft, FLOW_KEY, workflowStorage } from "../demoMode";
import { readJSON, writeJSON } from "../localStore";
import { getStudioParts, setPartPreview, validPart, type Part } from "../turnaroundParts";
import { moduleSetOptions, restoreModuleSets, type ModuleSet } from "../turnaroundModuleSets";
import { startSequentialReveal } from "../sequentialReveal";
import { studioCharacter, studioOutfitViews, studioSource, studioViewLabels, studioViews, type StudioId } from "../studioCharacters";
import TurnaroundModules, { MaskedPart } from "./TurnaroundModules";
import ModalLayer from "./ModalLayer";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  MessageSquarePlus,
  Pencil,
  PenTool,
  RotateCcw,
  Plus,
  Sparkles,
  Unlock,
  Wand2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  createFallbackConfirmedModuleSession,
  parseTurnaroundModuleSession,
  TURNAROUND_MODULE_SESSION_KEY,
  TURNAROUND_DRAFT_KEY,
  restoreTurnaround,
  type ViewId,
  type TurnaroundViewVersion,
  type TurnaroundDraft,
  type TurnaroundModuleSession,
} from "../turnaroundModuleSession";
import {
  getNextTurnaroundView,
  type TurnaroundComparisonViewId,
} from "../turnaroundComparison";
import WorkflowHeader from "./WorkflowHeader";
import WorkflowSidebarHeader from "./WorkflowSidebarHeader";
import LoadingIndicator from "./LoadingIndicator";
import { PolygonSkeleton } from "./PolygonSkeleton";
import {
  filterActiveConsistencyIssues,
  getInitialTurnaroundTab,
  getInitialModuleSelection,
  getTurnaroundHeaderPresentation,
  getTurnaroundHeaderTabState,
  requestModelGeneration,
} from "../workflowState";

interface TurnaroundPageProps {
  onNavigate?: (page: string) => void;
}

type TurnaroundView = {
  id: ViewId;
  label: string;
  img: string;
  prompt: string;
};

type ConsistencyIssue = {
  id: string;
  title: string;
  detail: string;
  severity: "high" | "medium";
  baseView: ViewId;
  targetView: ViewId;
  correctionPrompt: string;
  areas: Partial<Record<ViewId, { left: string; top: string; width: string; height: string }>>;
};

type LassoPoint = { left: number; top: number };

const VIEW_IDS: ViewId[] = ["front", "angle", "side", "back"];
const INITIAL_TURNAROUND_MS = 1800;
const VIEW_FOCUS: Record<StudioId, string[]> = {
  1: ["얼굴 비율과 상의 실루엣", "어깨선과 팔 보호대", "귀와 화살통의 깊이", "머리카락과 신발의 실루엣"],
  2: ["얼굴 비율과 어깨 장비", "흉갑의 깊이와 팔 보호대", "팔 길이와 무기 두께", "등 근육과 허리띠"],
  3: ["양쪽 날개의 폭과 꼬리 길이", "안장과 목의 비늘", "머리의 각도와 날개막 두께", "꼬리 끝과 뒷발의 비율"],
  4: ["머리의 볏과 등짐의 비율", "안장 가방과 가슴 가죽끈", "꼬리의 곡선과 다리 길이", "담요와 안장의 고정 위치"],
  5: ["비니와 상의의 비율", "상의의 볼륨과 주름", "바지 길이와 운동화 높이", "등판과 바지 실루엣"],
  6: ["코뿔소의 뿔과 가슴 장비", "어깨 주름과 갑옷의 두께", "등의 곡선과 팔 보호대", "허리 보호대와 다리의 비율"],
};

function turnaroundViews(studioId: StudioId, index: number): TurnaroundView[] {
  const images = studioViews(studioId, index);
  const labels = studioViewLabels(studioId);
  return VIEW_IDS.map((id, i) => ({
    id, label: labels[i], img: images[i],
    prompt: `${studioCharacter(studioId).name} ${labels[i]} 뷰를 3D 모델링용으로 정리해줘. ${VIEW_FOCUS[studioId][i]}에 집중하고 다른 각도와 비율을 맞춰줘.`,
  }));
}

// Coordinates are percentages of the fitted image, not the enclosing card.
type Area = [left: number, top: number, width: number, height: number];
type Check = [subject: string, target: Exclude<ViewId, "front">, baseArea: Area, targetArea: Area];
const VIEW_CHECKS: Record<StudioId, [Check, Check, Check, Check]> = {
  1: [
    ["팔 보호대", "side", [30,32,11,17], [45,33,10,16]],
    ["허리띠", "back", [41,36,18,7], [41,36,18,7]],
    ["신발", "angle", [39,76,22,22], [39,76,22,22]],
    ["상의", "angle", [42,18,16,17], [40,18,18,17]],
  ],
  2: [
    ["어깨 갑옷", "side", [19,22,62,23], [38,20,34,25]],
    ["허리 장식", "back", [37,51,27,18], [35,45,30,19]],
    ["오른팔", "angle", [67,37,19,38], [65,38,20,34]],
    ["금속 갑옷", "angle", [30,20,42,30], [29,20,44,31]],
  ],
  3: [
    ["가슴 끈", "side", [42,32,16,20], [22,36,22,21]],
    ["뒷발", "back", [35,55,30,25], [35,55,30,25]],
    ["꼬리", "angle", [44,62,12,32], [51,60,36,34]],
    ["날개막", "angle", [14,28,21,22], [66,26,20,22]],
  ],
  4: [
    ["머리와 볏", "side", [41,3,18,26], [2,3,33,30]],
    ["등짐", "back", [38,10,24,24], [36,12,28,27]],
    ["앞다리", "angle", [34,48,32,21], [30,46,23,21]],
    ["가슴 가죽끈", "angle", [37,32,26,19], [28,32,18,20]],
  ],
  5: [
    ["비니", "side", [44,2,12,8], [44,2,12,8]],
    ["상의 밑단", "back", [40,32,20,10], [40,32,20,10]],
    ["바지", "angle", [39,43,22,21], [38,43,22,21]],
    ["운동화", "angle", [37,87,26,11], [36,87,25,11]],
  ],
  6: [
    ["코뿔소의 뿔", "side", [44,5,12,18], [30,4,16,16]],
    ["허리띠", "back", [32,47,36,8], [32,47,36,8]],
    ["팔 보호대", "angle", [14,40,17,17], [55,41,17,18]],
    ["가슴 장비", "angle", [37,26,26,18], [31,26,21,18]],
  ],
};

function consistencyIssues(id: StudioId, views: TurnaroundView[]): ConsistencyIssue[] {
  const area = ([left, top, width, height]: Area) => ({
    left: left + "%", top: top + "%", width: width + "%", height: height + "%",
  });
  const checks = [
    ["shoulder-scale", "크기", "작게"],
    ["belt-position", "위치", "높게"],
    ["arm-length", "길이", "짧게"],
    ["armor-color", "명도", "밝게"],
  ];
  return VIEW_CHECKS[id].map(([subject, targetView, base, target], index) => {
    const [key, property, difference] = checks[index];
    const label = views[VIEW_IDS.indexOf(targetView)].label;
    return {
      id: key,
      title: `${subject} ${property} 차이`,
      detail: `${views[0].label} 기준보다 ${label}에서 ${difference} 보입니다.`,
      severity: index === 0 ? "high" : "medium",
      baseView: "front", targetView,
      correctionPrompt: `${label} 뷰의 ${subject} ${property}를 ${views[0].label} 뷰와 동일하게 맞춰줘.`,
      areas: { front: area(base), [targetView]: area(target) },
    };
  });
}

const MODULE_SET_ASSET_PREFIXES = ["orc_01", "orc_02", "orc_03", "orc_04"];
const MODULE_SET_ITEM_BY_PART_ID: Record<string, string> = {
  weapon: "01",
  shoulder: "02",
  "leg-guard": "03",
  belt: "04",
  "arm-guard": "05",
};

export default function TurnaroundPage({ onNavigate }: TurnaroundPageProps) {
  const mobile = useMobileMode();
  const [flow] = useState(() => readFlow());
  const selectedGridImage = typeof flow.selectedGridImage === "number" && Number.isInteger(flow.selectedGridImage) && flow.selectedGridImage >= 0 ? flow.selectedGridImage : 0;
  const [studioId] = useState(readStudioId);
  const character = studioCharacter(studioId);
  const source = studioSource(studioId, selectedGridImage);
  const views = useMemo(() => turnaroundViews(studioId, selectedGridImage), [studioId, selectedGridImage]);
  const issues = useMemo(() => consistencyIssues(studioId, views), [studioId, views]);
  const scanParts = useMemo(() => getStudioParts(studioId, selectedGridImage).filter(part => part.kind === "scan"), [studioId, selectedGridImage]);
  const [initialModuleSession] = useState(() => {
    const storedSession = parseTurnaroundModuleSession(
      workflowStorage().getItem(TURNAROUND_MODULE_SESSION_KEY), studioId, selectedGridImage,
    );
    if (storedSession) return storedSession;
    if (workflowStorage().getItem("neopoly:return-to-turnaround-tab") !== "modular") return null;
    return createFallbackConfirmedModuleSession(scanParts, [], {}, {}, "", studioId, selectedGridImage);
  });
  const [savedViews] = useState(() => restoreTurnaround(initialModuleSession?.turnaround, selectedGridImage, studioId) ??
    restoreTurnaround(readJSON(TURNAROUND_DRAFT_KEY, null, workflowStorage()), selectedGridImage, studioId));
  const [expertTab, setExpertTab] = useState<"turnaround" | "modular">(() => {
    if (typeof window === "undefined") return "turnaround";

    const returnTab = workflowStorage().getItem("neopoly:return-to-turnaround-tab");
    const rawFlowState = workflowStorage().getItem("neopoly:turnaround-flow");
    return getInitialTurnaroundTab(returnTab, rawFlowState);
  });
  // Saved edits describe the result, not whether this screen has shown it.
  // Start once on first display, even if the workflow opened in Modular.
  const [viewsReady, setViewsReady] = useState(false);
  const preparingViews = expertTab === "turnaround" && !viewsReady;
  useEffect(() => { workflowStorage().removeItem("neopoly:return-to-turnaround-tab"); }, []);
  useEffect(() => {
    if (!preparingViews) return;
    const timer = window.setTimeout(() => setViewsReady(true), INITIAL_TURNAROUND_MS);
    return () => window.clearTimeout(timer);
  }, [preparingViews]);
  const [isModularAccessible, setIsModularAccessible] = useState(
    () => expertTab === "modular" || !!initialModuleSession?.isModuleScanComplete,
  );
  const [selectedViewId, setSelectedViewId] = useState<ViewId>(savedViews?.selectedViewId ?? "front");
  const [viewPrompts, setViewPrompts] = useState<Record<ViewId, string>>(() =>
    savedViews?.viewPrompts ?? views.reduce(
      (acc, view) => ({ ...acc, [view.id]: view.prompt }),
      {} as Record<ViewId, string>,
    ),
  );
  const [lockedViews, setLockedViews] = useState<Set<ViewId>>(() => new Set(savedViews?.locked ?? (mobile ? [] : ["front"])));
  const [regeneratingViews, setRegeneratingViews] = useState<Set<ViewId>>(new Set());
  const viewsBusy = preparingViews || regeneratingViews.size > 0;
  const [editingViewId, setEditingViewId] = useState<ViewId | null>(null);
  const [viewEditDraft, setViewEditDraft] = useState("");
  const [viewEditSelection, setViewEditSelection] = useState<LassoPoint[]>([]);
  const [isViewAreaSelectionEnabled, setIsViewAreaSelectionEnabled] = useState(false);
  const [isDrawingViewArea, setIsDrawingViewArea] = useState(false);
  const [viewVersions, setViewVersions] = useState<Record<ViewId, number>>(savedViews?.viewVersions ?? {
    front: 0,
    angle: 0,
    side: 0,
    back: 0,
  });
  const [viewHistories, setViewHistories] = useState<Partial<Record<ViewId, TurnaroundViewVersion[]>>>(savedViews?.viewHistories ?? {});
  const viewEditCanvasRef = useRef<HTMLDivElement>(null);
  const viewPointer = useRef<number | null>(null);
  const [selectedConsistencyIssueId, setSelectedConsistencyIssueId] = useState<string | null>(null);
  const [ignoredConsistencyIssues, setIgnoredConsistencyIssues] = useState(() => new Set<string>(savedViews?.ignored));
  const [resolvedConsistencyIssues, setResolvedConsistencyIssues] = useState(() => new Set<string>(savedViews?.resolved));
  const [correctingConsistencyIssueId, setCorrectingConsistencyIssueId] = useState<string | null>(null);
  const [previewViewId, setPreviewViewId] = useState<ViewId>("front");
  const [isComparisonModalOpen, setIsComparisonModalOpen] = useState(false);
  const [moduleImagePreview, setModuleImagePreview] = useState<{
    src: string;
    title: string;
    part?: Part;
    angles?: string[];
  } | null>(null);
  const [isModuleScanComplete, setIsModuleScanComplete] = useState(
    initialModuleSession?.isModuleScanComplete ?? false,
  );
  const [moduleParts, setModuleParts] = useState<Part[]>(() => {
    const restored = initialModuleSession?.moduleParts;
    return restored?.length && restored.every(validPart) ? restored : scanParts;
  });
  const [selectedPart, setSelectedPart] = useState<string>(
    getInitialModuleSelection(initialModuleSession?.selectedPart),
  );
  const [isModuleListConfirmed, setIsModuleListConfirmed] = useState(
    initialModuleSession?.isModuleListConfirmed ?? false,
  );
  const [isBaseSetExpanded, setIsBaseSetExpanded] = useState(true);
  const [isSetComposerOpen, setIsSetComposerOpen] = useState(false);
  const baseSetShown = useRef(isModuleListConfirmed);
  const [revealingSet, setRevealingSet] = useState<"base" | ModuleSet | null>(null);
  const [visibleParts, setVisibleParts] = useState(0);
  const revealingBase = revealingSet === "base";
  const pendingModuleSet = revealingSet === "base" ? null : revealingSet;
  const moduleSetsBusy = revealingSet !== null;
  const workspaceRef = useRef<HTMLElement | null>(null);
  const revealingGrid = useRef<HTMLDivElement | null>(null);
  const [moduleSets, setModuleSets] = useState(() => restoreModuleSets(studioId, initialModuleSession?.moduleSets));
  const displayedSets = pendingModuleSet ? [...moduleSets, pendingModuleSet] : moduleSets;
  const [newSetTag, setNewSetTag] = useState(initialModuleSession?.newSetTag ?? "");
  const { availableStyles, duplicateStyle, nextSet } = moduleSetOptions(studioId, moduleSets, newSetTag, selectedGridImage);
  const selectedView = views.find((view) => view.id === selectedViewId) ?? views[0];
  const editingView = views.find((view) => view.id === editingViewId) ?? null;
  const editingViewHistory: TurnaroundViewVersion[] = editingViewId
    ? [
        { id: 0, prompt: "", selection: [] },
        ...(viewHistories[editingViewId] ?? []),
      ]
    : [];
  const activeEditingViewVersion = editingViewId ? viewVersions[editingViewId] : 0;
  const hasViewEditSelection = viewEditSelection.length >= 3;
  const visibleConsistencyIssues = filterActiveConsistencyIssues(
    issues,
    ignoredConsistencyIssues,
    resolvedConsistencyIssues,
  );
  const selectedConsistencyIssue = selectedConsistencyIssueId
    ? visibleConsistencyIssues.find((issue) => issue.id === selectedConsistencyIssueId) ?? null
    : null;
  const unresolvedConsistencyIssues = visibleConsistencyIssues.filter((issue) => !resolvedConsistencyIssues.has(issue.id));
  const consistencyScore = Math.min(98, 86 + resolvedConsistencyIssues.size * 3 + ignoredConsistencyIssues.size);
  const previewView =
    views.find((view) => view.id === previewViewId) ?? views[0];
  const shouldProceedToModular = !!flow.isModularSelected || expertTab === "modular";
  const turnaroundHeaderTabState = getTurnaroundHeaderTabState(
    mobile || shouldProceedToModular, isModularAccessible, expertTab,
  );
  const turnaroundHeaderPresentation = getTurnaroundHeaderPresentation(
    mobile || (flow.isTurnaroundSelected ?? expertTab === "turnaround"),
    mobile || shouldProceedToModular, expertTab,
  );

  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) return;
    const showSave = mobile && expertTab === "modular" && isModuleListConfirmed;
    workspace.scrollTo({ top: showSave ? workspace.scrollHeight : 0 });
  }, [expertTab, isModuleListConfirmed, mobile]);

  const turnaround = useMemo<TurnaroundDraft>(() => ({
    studioId, selectedGridImage, selectedViewId, viewVersions, viewPrompts, viewHistories,
    ignored: [...ignoredConsistencyIssues], resolved: [...resolvedConsistencyIssues], locked: [...lockedViews],
  }), [studioId, selectedGridImage, selectedViewId, viewVersions, viewPrompts, viewHistories, ignoredConsistencyIssues, resolvedConsistencyIssues, lockedViews]);
  const moduleSession = useMemo<TurnaroundModuleSession>(() => ({
    studioId, selectedGridImage, turnaround, isModuleScanComplete, isModuleListConfirmed,
    moduleParts, generatedModules: isModuleListConfirmed ? moduleParts.map(part => part.id) : [],
    moduleSets, selectedPart, moduleDrafts: {}, moduleNameInputs: {}, newSetTag,
  }), [studioId, selectedGridImage, turnaround, isModuleScanComplete, isModuleListConfirmed, moduleParts, moduleSets, selectedPart, newSetTag]);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle");
  const [storageFailed, setStorageFailed] = useState(false);
  useEffect(() => {
    if (preparingViews) return;
    const ok = writeJSON(TURNAROUND_MODULE_SESSION_KEY, moduleSession, workflowStorage());
    setStorageFailed(!ok);
    setSaveState("idle");
  }, [moduleSession, preparingViews]);
  useEffect(() => {
    if (preparingViews) return;
    writeJSON(TURNAROUND_DRAFT_KEY, turnaround, workflowStorage());
  }, [turnaround, preparingViews]);

  const saveProject = () => {
    if (viewsBusy || moduleSetsBusy || (expertTab === "modular" && !isModuleListConfirmed)) return;
    const includeParts = isModuleListConfirmed && isModuleScanComplete;
    const success = saveMobileDraft({
      studioId, selectedGridImage, stage: includeParts ? "modular" : "turnaround", turnaround,
      moduleSession: includeParts ? moduleSession : undefined,
    });
    setSaveState(success ? "saved" : "error");
  };
  const savePanel = <div className="space-y-2">
    {saveState === "error" && <p role="alert" className="text-[14px] leading-6 text-red-400">저장하지 못했습니다. 기기의 저장 공간을 확인하고 다시 시도해 주세요.</p>}
    {saveState === "saved" ? <div className="space-y-2">
      <p role="status" className="text-[14px] leading-6 text-brand-primary">이 브라우저에 프로젝트를 저장했습니다.</p>
      <button type="button" onClick={() => onNavigate?.("projects")} className="np-primary-action flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-3 text-[14px] leading-6 text-black">내 프로젝트 보기 <ChevronRight size={16} /></button>
    </div> : <button type="button" disabled={viewsBusy || moduleSetsBusy} onClick={saveProject}
      className="np-primary-action min-h-11 w-full rounded-lg bg-brand-primary px-3 text-[14px] leading-6 text-black">프로젝트에 저장</button>}
    <p className="text-[12px] leading-[18px] text-text-secondary">3D 모델링은 PC에서 이용할 수 있어요. 저장한 작업은 이 브라우저에서 이어갈 수 있습니다.</p>
  </div>;
  const openModules = () => {
    if (viewsBusy) return;
    writeJSON(FLOW_KEY, { ...readFlow(), studioId, selectedGridImage, isModularSelected: true, isTurnaroundSelected: true, startTab: "modular" }, workflowStorage());
    setIsModularAccessible(true);
    setExpertTab("modular");
    setSaveState("idle");
  };


  const handleBackToPreviousStep = () => {
    if (typeof window !== "undefined") {
      workflowStorage().setItem(
        "neopoly:return-to-generated-images",
        JSON.stringify({
          studioId,
          projectId: flow.projectId,
          isOrcWorkflow: studioId === 2,
          selectedGridImage,
          isTurnaroundSelected: true,
          isModularSelected: shouldProceedToModular,
        }),
      );
    }
    onNavigate?.("full_workflow_chat");
  };

  const viewTimers = useRef(new Set<number>());
  useEffect(() => {
    const timers = viewTimers.current;
    return () => {
      timers.forEach(timer => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);
  const scheduleViewUpdate = (update: () => void, delay: number) => {
    const timer = window.setTimeout(() => {
      viewTimers.current.delete(timer);
      update();
    }, delay);
    viewTimers.current.add(timer);
  };

  const handleRegenerateView = (viewId: ViewId) => {
    if (preparingViews || lockedViews.has(viewId) || regeneratingViews.has(viewId)) return;
    setRegeneratingViews((current) => new Set(current).add(viewId));
    scheduleViewUpdate(() => {
      setRegeneratingViews((current) => {
        const next = new Set(current);
        next.delete(viewId);
        return next;
      });
    }, 900);
  };

  const handleRegenerateAll = () => {
    if (viewsBusy) return;
    const unlocked = views.filter((view) => !lockedViews.has(view.id)).map((view) => view.id);
    setRegeneratingViews(new Set(unlocked));
    scheduleViewUpdate(() => setRegeneratingViews(new Set()), 1000);
  };

  const openViewModifier = (viewId: ViewId, prompt?: string) => {
    if (preparingViews || lockedViews.has(viewId) || regeneratingViews.has(viewId)) return;
    const activeVersionId = viewVersions[viewId];
    const activeVersion = viewHistories[viewId]?.find((version) => version.id === activeVersionId);
    setSelectedViewId(viewId);
    setEditingViewId(viewId);
    setViewEditDraft(prompt ?? activeVersion?.prompt ?? viewPrompts[viewId]);
    setViewEditSelection(activeVersion?.selection ?? []);
    setIsViewAreaSelectionEnabled(false);
    setIsDrawingViewArea(false);
  };

  const closeViewModifier = () => {
    if (editingViewId && regeneratingViews.has(editingViewId)) return;
    viewPointer.current = null;
    setEditingViewId(null);
    setViewEditDraft("");
    setViewEditSelection([]);
    setIsViewAreaSelectionEnabled(false);
    setIsDrawingViewArea(false);
  };

  const getViewEditPoint = (event: React.PointerEvent<HTMLDivElement>): LassoPoint | null => {
    const bounds = viewEditCanvasRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width === 0 || bounds.height === 0) return null;
    return {
      left: Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100)),
      top: Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100)),
    };
  };

  const handleViewEditPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (editingViewId && regeneratingViews.has(editingViewId)) return;
    if (!isViewAreaSelectionEnabled || !event.isPrimary || event.button !== 0 || viewPointer.current !== null) return;
    const point = getViewEditPoint(event);
    if (!point) return;
    event.preventDefault();
    viewPointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    setViewEditSelection([point]);
    setIsDrawingViewArea(true);
  };

  const handleViewEditPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isViewAreaSelectionEnabled || !isDrawingViewArea || event.pointerId !== viewPointer.current) return;
    const point = getViewEditPoint(event);
    if (!point) return;
    setViewEditSelection((current) => {
      const previous = current[current.length - 1];
      if (previous && Math.hypot(point.left - previous.left, point.top - previous.top) < 0.7) return current;
      return [...current, point];
    });
  };

  const handleViewEditPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== viewPointer.current) return;
    viewPointer.current = null;
    if (event.type === "pointercancel") setViewEditSelection([]);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsDrawingViewArea(false);
    setIsViewAreaSelectionEnabled(false);
  };

  const handleSelectViewVersion = (version: TurnaroundViewVersion) => {
    if (!editingViewId || regeneratingViews.has(editingViewId)) return;
    const prompt = version.id === 0 ? editingView?.prompt ?? "" : version.prompt;
    setViewVersions((current) => ({ ...current, [editingViewId]: version.id }));
    setViewPrompts(current => ({ ...current, [editingViewId]: prompt }));
    setViewEditDraft(prompt);
    setViewEditSelection(version.selection);
    setIsViewAreaSelectionEnabled(false);
    setIsDrawingViewArea(false);
  };

  const handleRegenerateModifiedView = () => {
    if (!editingViewId || !viewEditDraft.trim() || lockedViews.has(editingViewId)) return;
    const viewId = editingViewId;
    const nextVersionId = (viewHistories[viewId]?.length ?? 0) + 1;
    const nextVersion: TurnaroundViewVersion = {
      id: nextVersionId,
      prompt: viewEditDraft.trim(),
      selection: hasViewEditSelection ? [...viewEditSelection] : [],
    };

    setRegeneratingViews((current) => new Set(current).add(viewId));
    scheduleViewUpdate(() => {
      setViewHistories((current) => ({
        ...current,
        [viewId]: [...(current[viewId] ?? []), nextVersion],
      }));
      setViewVersions((current) => ({ ...current, [viewId]: nextVersionId }));
      setViewPrompts((current) => ({ ...current, [viewId]: nextVersion.prompt }));
      setViewEditSelection(nextVersion.selection);
      setIsViewAreaSelectionEnabled(false);
      setIsDrawingViewArea(false);
      setRegeneratingViews((current) => {
        const next = new Set(current);
        next.delete(viewId);
        return next;
      });
    }, 1100);
  };

  const handleSelectConsistencyIssue = (issue: ConsistencyIssue) => {
    setSelectedConsistencyIssueId(issue.id);
    setSelectedViewId(issue.targetView);
    setPreviewViewId(issue.targetView);
  };

  const handlePreviewViewChange = (nextViewId: TurnaroundComparisonViewId) => {
    setPreviewViewId(nextViewId);
  };

  const movePreviewView = (direction: 1 | -1) => {
    setPreviewViewId((current) => getNextTurnaroundView(current, direction));
  };

  const handleAddConsistencyIssueToPrompt = (issue: ConsistencyIssue) => {
    openViewModifier(issue.targetView, issue.correctionPrompt);
  };

  const handleIgnoreConsistencyIssue = (issueId: string) => {
    setIgnoredConsistencyIssues((current) => new Set(current).add(issueId));
    if (selectedConsistencyIssueId === issueId) {
      const nextIssue = issues.find(
        (issue) => issue.id !== issueId && !ignoredConsistencyIssues.has(issue.id),
      );
      if (nextIssue) {
        setSelectedConsistencyIssueId(nextIssue.id);
        setSelectedViewId(nextIssue.targetView);
      }
    }
  };

  const handleAutoCorrectConsistencyIssue = (issue: ConsistencyIssue) => {
    if (correctingConsistencyIssueId || lockedViews.has(issue.targetView) || regeneratingViews.has(issue.targetView)) return;

    setCorrectingConsistencyIssueId(issue.id);
    setSelectedViewId(issue.targetView);
    setRegeneratingViews((current) => new Set(current).add(issue.targetView));
    setViewPrompts((current) => ({
      ...current,
      [issue.targetView]: current[issue.targetView].includes(issue.correctionPrompt)
        ? current[issue.targetView]
        : `${current[issue.targetView].trim()}\n\n${issue.correctionPrompt}`,
    }));

    scheduleViewUpdate(() => {
      setRegeneratingViews((current) => {
        const next = new Set(current);
        next.delete(issue.targetView);
        return next;
      });
      setResolvedConsistencyIssues((current) => new Set(current).add(issue.id));
      setSelectedConsistencyIssueId((current) =>
        current === issue.id ? null : current,
      );
      setCorrectingConsistencyIssueId(null);
    }, 1100);
  };

  const toggleLock = (viewId: ViewId) => {
    setLockedViews((current) => {
      const next = new Set(current);
      if (next.has(viewId)) next.delete(viewId);
      else next.add(viewId);
      return next;
    });
  };

  const handleConfirmModuleList = () => {
    if (!isModuleScanComplete || !moduleParts.length || isModuleListConfirmed) return;
    if (!mobile && !baseSetShown.current) {
      baseSetShown.current = true;
      setVisibleParts(0);
      setRevealingSet("base");
    }
    setIsModuleListConfirmed(true);
    setIsBaseSetExpanded(true);
  };

  const handleBackToModuleList = () => {
    setIsModuleListConfirmed(false);
    setIsSetComposerOpen(false);
  };

  const handleUpdateModuleSetTag = (setId: string, tag: string) => {
    setModuleSets((current) => current.map((set) => (set.id === setId ? { ...set, tag } : set)));
  };

  const handleAddModuleSet = () => {
    if (moduleSetsBusy || !nextSet) return;
    setIsSetComposerOpen(false);
    setVisibleParts(0);
    setRevealingSet(nextSet);
  };

  useEffect(() => {
    const grid = revealingGrid.current;
    if (!revealingSet || !grid) return;
    if (revealingSet !== "base") grid.scrollIntoView({
      block: "nearest",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    // Masked parts share a single source. Decode that source once on browsers
    // where SVG images do not expose the HTML image decoder.
    const maskedSources = new Map<string, Promise<void>>();
    const images = Array.from(grid.children, async card => {
      const image = card.querySelector("img");
      if (image) return image.decode?.();
      const url = card.querySelector("image")?.getAttribute("href");
      if (!url) return;
      if (!maskedSources.has(url)) {
        const source = new Image();
        source.src = url;
        maskedSources.set(url, source.decode?.());
      }
      return maskedSources.get(url);
    });
    return startSequentialReveal(images, count => {
      setVisibleParts(count);
      if (count < images.length) return;
      if (revealingSet !== "base") {
        setModuleSets(current => [...current, revealingSet]);
        setNewSetTag("");
      }
      setRevealingSet(null);
    });
  }, [revealingSet]);

  const openModuleImagePreview = (
    _event: React.MouseEvent<HTMLButtonElement>,
    src: string,
    title: string,
    part?: Part,
  ) => {
    setModuleImagePreview({ src, title, part });
  };

  const closeModuleImagePreview = () => {
    setModuleImagePreview(null);
  };


  const getModuleSetImage = (variant: number, part: Part) => {
    if (studioId !== 2) return setPartPreview(studioId, selectedGridImage, part, variant);
    const item = MODULE_SET_ITEM_BY_PART_ID[part.id];
    if (part.kind === "scan" && item) {
      const prefix = MODULE_SET_ASSET_PREFIXES[variant % MODULE_SET_ASSET_PREFIXES.length];
      return { src: `/images/orc/${prefix}_item${item}.png`, mask: undefined, label: part.label };
    }
    return setPartPreview(studioId, selectedGridImage, part);
  };

  const startModeling = (origin: "turnaround" | "modular") => {
    if (mobile) return;
    const storage = workflowStorage();
    writeJSON(FLOW_KEY, { ...readFlow(), studioId, selectedGridImage }, storage);
    requestModelGeneration(storage, origin);
    onNavigate?.("modeling_generation");
  };

  return (
    <div className="np-workspace-shell relative flex h-[calc(100dvh-60px)] bg-[#050505] font-sans text-[#F5F5F5] antialiased lg:h-[calc(100dvh-76px)]">
      {storageFailed && <p role="alert" className="absolute inset-x-2 top-1 z-30 rounded-lg bg-surface-primary p-3 text-[14px] leading-6 text-red-400">작업을 임시 저장하지 못했습니다. 저장 공간을 확인해 주세요.</p>}
      <main
        ref={workspaceRef}
        className={`relative min-w-0 flex-1 overflow-y-auto custom-scrollbar ${
          mobile || (expertTab === "modular" && isModuleListConfirmed)
            ? "flex flex-col"
            : "grid grid-cols-1 grid-rows-[64px_auto_minmax(560px,auto)] lg:grid-rows-[64px_minmax(0,1fr)] lg:overflow-hidden lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_480px] 2xl:grid-cols-[minmax(0,1fr)_550px]"
        }`}
      >
        <WorkflowHeader
          title={
            turnaroundHeaderPresentation.mode === "title" ? (
              turnaroundHeaderPresentation.title
            ) : (
              <div
                role="tablist"
                aria-label="이미지 제작 단계"
                className="grid w-full grid-cols-2 gap-1 rounded-lg border border-[#2A2E36] bg-[#0A0B0D] p-1 sm:flex sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={expertTab === "turnaround"}
                  onClick={() => { setExpertTab("turnaround"); setSaveState("idle"); }}
                  className={`flex h-11 min-w-0 items-center justify-center whitespace-nowrap rounded-md px-1 text-[13px] font-medium transition sm:px-4 sm:text-[14px] ${
                    expertTab === "turnaround"
                      ? "bg-brand-primary text-black"
                      : "text-neutral-400 hover:bg-[#141518] hover:text-white"
                  }`}
                >
                  턴어라운드
                </button>
                {turnaroundHeaderTabState.showModularTab && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={expertTab === "modular"}
                    disabled={viewsBusy || turnaroundHeaderTabState.isModularTabDisabled}
                    onClick={openModules}
                    title={
                      turnaroundHeaderTabState.isModularTabDisabled
                        ? "턴어라운드를 완료하면 이동할 수 있습니다"
                        : "이미지 모듈화로 이동"
                    }
                    className={`flex h-11 min-w-0 items-center justify-center whitespace-nowrap rounded-md px-1 text-[13px] font-medium transition sm:px-4 sm:text-[14px] ${
                      expertTab === "modular"
                        ? "bg-brand-primary text-black"
                        : "text-neutral-400 hover:bg-[#141518] hover:text-white disabled:cursor-not-allowed disabled:text-neutral-700 disabled:hover:bg-transparent"
                    }`}
                  >
                    이미지 모듈화
                  </button>
                )}
              </div>
            )
          }
          section="image"
          currentStep={expertTab === "turnaround" ? "turnaround" : "modular"}
          className="col-start-1 row-start-1 shrink-0 !px-3 sm:!px-6 [&>div:first-child]:w-full sm:[&>div:first-child]:w-auto [&>div:last-child]:hidden sm:[&>div:last-child]:flex"
        />

        {preparingViews && <span role="status" className="sr-only">턴어라운드 이미지 생성 중</span>}
        {mobile && expertTab === "turnaround" ? (
          <section className="mx-auto flex w-full max-w-[580px] flex-col gap-3 px-4 pb-5 pt-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold leading-6">{character.name} · 시안 {selectedGridImage + 1}</h2>
              <span className="text-[12px] leading-[18px] text-text-secondary">각도별 수정</span>
            </div>
            <div inert={preparingViews} className="relative h-[clamp(220px,32dvh,350px)] overflow-hidden rounded-xl bg-white">
              <img className="h-full w-full object-contain p-2" src={selectedView.img} alt={`${character.name} ${selectedView.label}`} />
              <button type="button" onClick={event => openModuleImagePreview(event, source, "선택한 원본 시안")} className="absolute left-2 top-2 overflow-hidden rounded-lg border border-border-primary bg-white" aria-label="선택한 원본 시안 크게 보기">
                <img src={source} alt="" className="h-12 w-16 object-contain" />
                <span className="block bg-black/80 text-[12px] leading-[18px] text-white">원본</span>
              </button>
              <button type="button" onClick={event => openModuleImagePreview(event, selectedView.img, selectedView.label)} className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-lg bg-black/65 text-white" aria-label={selectedView.label + " 크게 보기"}>
                <Maximize2 size={18} />
              </button>
              {preparingViews && <PolygonSkeleton />}
            </div>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="각도 선택">
              {views.map(view => <button type="button" key={view.id} disabled={preparingViews} aria-pressed={selectedViewId === view.id}
                onClick={() => setSelectedViewId(view.id)}
                className="min-h-11 rounded-lg border border-border-primary bg-surface-primary text-[14px] leading-6 aria-pressed:border-brand-primary aria-pressed:text-brand-primary">{view.label}</button>)}
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] leading-6">{selectedView.label} · {viewVersions[selectedView.id] ? `수정 ${viewVersions[selectedView.id]}` : "원본"}</p>
              <button type="button" disabled={preparingViews} className="flex min-h-11 items-center gap-2 rounded-lg border border-border-primary px-4 text-[14px] leading-6 disabled:opacity-45"
                onClick={() => lockedViews.has(selectedView.id) ? toggleLock(selectedView.id) : openViewModifier(selectedView.id)}>
                <Pencil size={16} />{selectedView.label} {lockedViews.has(selectedView.id) ? "잠금 해제" : "수정"}
              </button>
            </div>
            {viewVersions[selectedView.id] > 0 && <p className="break-words text-[12px] leading-[18px] text-text-secondary">{viewPrompts[selectedView.id]}</p>}
            <div className="grid grid-cols-[1fr_1.6fr] gap-2 border-t border-border-soft pt-3">
              <button type="button" className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border-primary text-[14px] leading-6" onClick={handleBackToPreviousStep}><ChevronLeft size={16} />시안</button>
              <button type="button" disabled={viewsBusy} onClick={openModules}
                className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-brand-primary/60 text-[14px] leading-6 text-brand-primary">
                {isModuleListConfirmed ? "확정 목록 확인" : "모듈화 진행"}<ChevronRight size={16} />
              </button>
            </div>
            {savePanel}
          </section>
        ) : expertTab === "turnaround" ? (
          <div className="contents">
            <section inert={preparingViews} className="col-start-1 row-start-2 flex min-w-0 flex-col p-4 lg:overflow-hidden">
              <div className="grid auto-rows-auto grid-cols-1 gap-3 sm:grid-cols-2 lg:min-h-0 lg:flex-1 lg:auto-rows-fr">
                {views.map((view, index) => {
                  const isSelected = selectedViewId === view.id;
                  const isLocked = lockedViews.has(view.id);
                  const isRegeneratingView = !isLocked && regeneratingViews.has(view.id);
                  const consistencyArea = selectedConsistencyIssue?.areas[view.id];
                  const isSelectedIssueResolved = selectedConsistencyIssue
                    ? resolvedConsistencyIssues.has(selectedConsistencyIssue.id)
                    : false;

                  return (
                    <motion.div
                      key={view.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedViewId(view.id)}
                      onKeyDown={(event) => {
                        if (event.currentTarget !== event.target || (event.key !== "Enter" && event.key !== " ")) return;
                        event.preventDefault();
                        setSelectedViewId(view.id);
                      }}
                      initial={preparingViews ? false : { opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04 }}
                      className={`group relative flex min-h-0 flex-col overflow-hidden rounded-xl border bg-[#101216] p-3 text-left transition ${
                        isSelected ? "border-brand-primary shadow-[0_0_0_1px_rgba(224,161,46,0.25)]" : "border-[#1F2329] hover:border-[#3A404F]"
                      }`}
                    >
                      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(224,161,46,0.08),transparent_60%)]" />
                      <div className="relative z-10 mb-2 flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-[16px] font-semibold leading-6 text-white">{view.label} {viewVersions[view.id] > 0 && <span className="text-[12px] font-normal leading-[18px] text-brand-primary">수정 {viewVersions[view.id]}</span>}</h2>
                        </div>
                        <div className={`flex shrink-0 items-center gap-1.5 ${preparingViews ? "invisible" : ""}`}>
                          <button
                            type="button"
                            disabled={isLocked || isRegeneratingView}
                            onClick={(e) => {
                              e.stopPropagation();
                              openViewModifier(view.id);
                            }}
                            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2A2E36] bg-[#141518] text-neutral-300 transition hover:border-brand-primary/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[#2A2E36] disabled:hover:text-neutral-300 sm:h-8 sm:w-8"
                            title={isLocked ? "잠금 해제 후 수정할 수 있습니다" : `${view.label} 수정`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRegenerateView(view.id);
                            }}
                            disabled={isLocked || isRegeneratingView}
                            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2A2E36] bg-[#141518] text-neutral-300 transition hover:border-brand-primary/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-45 sm:h-8 sm:w-8"
                            title="뷰 재생성"
                          >
                            {isRegeneratingView ? <LoadingIndicator tone="current" /> : <RotateCcw className="h-4 w-4" />}
                          </button>
                          <button
                            type="button"
                            disabled={isRegeneratingView}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLock(view.id);
                            }}
                            className={`flex h-11 w-11 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-45 sm:h-8 sm:w-8 ${
                              isLocked
                                ? "border-brand-primary/45 bg-brand-primary/10 text-brand-primary"
                                : "border-[#2A2E36] bg-[#141518] text-neutral-300 hover:text-white"
                            }`}
                            title={isLocked ? "잠금 해제" : "뷰 잠금"}
                          >
                            {isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="relative z-10 flex aspect-[4/3] w-full flex-none items-center justify-center overflow-hidden rounded-lg bg-white lg:aspect-auto lg:min-h-0 lg:flex-1">
                        <div className="np-angle-stage absolute inset-2 flex items-center justify-center">
                          <div className={`relative ${studioId === 2 ? "np-angle-image" : "np-orc-image"}`}>
                            <img
                              src={`${view.img}?version=${viewVersions[view.id]}`}
                              alt={`${character.name} ${view.label}`}
                              className="absolute inset-0 h-full w-full object-contain"
                            />
                            {consistencyArea && (
                              <div
                                className={`pointer-events-none absolute rounded-lg border-2 border-dashed transition ${
                                  isSelectedIssueResolved
                                    ? "border-[#4ADE80] bg-[#4ADE80]/12"
                                    : "border-brand-primary bg-brand-primary/14 shadow-[0_0_18px_rgba(224,161,46,0.3)]"
                                }`}
                                style={consistencyArea}
                              />
                            )}
                          </div>
                        </div>
                        {preparingViews && <PolygonSkeleton />}
                        {isRegeneratingView && editingViewId !== view.id && (
                          <PolygonSkeleton label={`${view.label} 뷰 재생성 중`} />
                        )}
                      </div>

                    </motion.div>
                  );
                })}
              </div>
            </section>

            <aside className="col-start-1 row-start-3 flex min-h-[560px] flex-col border-t border-[#1F2329] bg-[#0A0B0D] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:border-l lg:border-t-0">
              <WorkflowSidebarHeader
                title={`${selectedView.label} 뷰`}
                action={
                  <div className={`relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-[#2A2E36] bg-white ${preparingViews ? "invisible" : ""}`}>
                    <img
                      src={`${selectedView.img}?version=${viewVersions[selectedView.id]}`}
                      alt=""
                      className="h-full w-full object-contain p-1"
                    />
                    {regeneratingViews.has(selectedView.id) && <PolygonSkeleton />}
                  </div>
                }
              />

              <div className="min-h-0 flex-1 overflow-y-auto p-4 custom-scrollbar">
                <div className="space-y-3">
                  <button type="button" className="flex w-full items-center gap-3 rounded-xl border border-border-primary bg-surface-primary p-2 text-left"
                    onClick={event => openModuleImagePreview(event, source, "선택한 원본 시안")}>
                    <img className="h-12 w-16 rounded-md bg-white object-contain" src={source} alt="" />
                    <span className="flex-1 text-[14px] leading-6">{character.name} · 시안 {selectedGridImage + 1}<span className="block text-[12px] leading-[18px] text-text-secondary">원본 크게 보기</span></span>
                    <Maximize2 size={16} />
                  </button>
                  <section hidden={preparingViews} className="rounded-xl border border-[#1F2329] bg-[#111317] p-3">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h3 className="flex items-center gap-2 text-[16px] font-medium text-white">
                        <Eye className="h-4 w-4 text-brand-primary" />
                        일관성 점검
                      </h3>
                      <span className="text-[18px] font-medium text-brand-primary">{consistencyScore}%</span>
                    </div>

                    <div className="mb-3 rounded-lg border border-[#2A2E36] bg-[#0A0B0D] p-3">
                      <div className="flex items-center justify-between text-[14px]">
                        <span className="text-neutral-400">전체 일관성</span>
                        <span className="text-neutral-300">
                          수정 필요 {unresolvedConsistencyIssues.length}개
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#20232A]">
                        <div
                          className="h-full rounded-full bg-brand-primary transition-all duration-500"
                          style={{ width: `${consistencyScore}%` }}
                        />
                      </div>
                    </div>

                    {visibleConsistencyIssues.length > 0 ? (
                      <div className="space-y-2">
                        {visibleConsistencyIssues.map((issue) => {
                          const isActive = selectedConsistencyIssue?.id === issue.id;
                          const isResolved = resolvedConsistencyIssues.has(issue.id);
                          const isCorrecting = correctingConsistencyIssueId === issue.id;
                          const isTargetLocked = lockedViews.has(issue.targetView);
                          return (
                            <div
                              key={issue.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => handleSelectConsistencyIssue(issue)}
                              onKeyDown={(event) => {
                                if (event.key !== "Enter" && event.key !== " ") return;
                                event.preventDefault();
                                handleSelectConsistencyIssue(issue);
                              }}
                              className={`group flex w-full items-center gap-3 rounded-lg border p-3 text-left transition ${
                                isActive
                                  ? "border-brand-primary bg-brand-primary/8"
                                  : "border-[#2A2E36] bg-[#0A0B0D] hover:border-[#555A64]"
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                {isResolved ? (
                                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" />
                                ) : (
                                  <AlertTriangle
                                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                                      issue.severity === "high" ? "text-[#F97316]" : "text-brand-primary"
                                    }`}
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className={`text-[14px] font-medium ${isResolved ? "text-neutral-400" : "text-white"}`}>
                                    {issue.title}
                                  </p>
                                  <p className="mt-1 text-[14px] leading-5 text-neutral-500">{issue.detail}</p>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isResolved || isCorrecting || isTargetLocked || regeneratingViews.has(issue.targetView) || correctingConsistencyIssueId !== null}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleAutoCorrectConsistencyIssue(issue);
                                }}
                                className={`flex shrink-0 items-center gap-1 text-[14px] font-medium transition ${
                                  isResolved
                                    ? "text-[#4ADE80] opacity-100"
                                    : isCorrecting
                                      ? "text-brand-primary opacity-100"
                                      : isTargetLocked
                                        ? "text-neutral-600 opacity-100 md:opacity-0 md:group-hover:opacity-100"
                                        : "text-brand-primary opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100"
                                } disabled:cursor-not-allowed`}
                              >
                                {isCorrecting && <LoadingIndicator tone="current" />}
                                {isResolved ? "적용 완료" : isCorrecting ? "적용 중" : isTargetLocked ? "잠금됨" : "바로 적용"}
                                {!isResolved && !isCorrecting && !isTargetLocked && <ChevronRight className="h-4 w-4" />}
                              </button>
                            </div>
                          );
                        })}

                        <div className="rounded-lg border border-[#2A2E36] bg-[#0A0B0D] p-3">
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <span className="text-[15px] font-medium text-white">각도 보기</span>
                            <button
                              type="button"
                              onClick={() => setIsComparisonModalOpen(true)}
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2A2E36] bg-[#141518] text-neutral-300 transition hover:border-brand-primary/50 hover:text-white sm:h-8 sm:w-8"
                              title="크게 보기"
                              aria-label="크게 보기"
                            >
                              <Maximize2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mb-3 grid grid-cols-4 gap-1.5">
                            {views.map((view) => (
                              <button
                                key={view.id}
                                type="button"
                                onClick={() => handlePreviewViewChange(view.id)}
                                className={`h-9 rounded-lg border text-[14px] font-medium transition ${
                                  previewViewId === view.id
                                    ? "border-brand-primary bg-brand-primary/10 text-brand-primary"
                                    : "border-[#2A2E36] bg-[#141518] text-neutral-400 hover:text-white"
                                }`}
                              >
                                {view.label}
                              </button>
                            ))}
                          </div>

                          <div className="relative aspect-[16/9] overflow-hidden rounded-lg border border-[#2A2E36] bg-white">
                            <img
                              src={`${previewView.img}?version=${viewVersions[previewView.id]}`}
                              alt={`${previewView.label} 이미지`}
                              className="h-full w-full object-contain p-2"
                            />
                            {regeneratingViews.has(previewView.id) && <PolygonSkeleton />}
                            <button
                              type="button"
                              onClick={() => movePreviewView(-1)}
                              className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur transition hover:bg-black/75 sm:h-8 sm:w-8"
                              aria-label="이전 각도 이미지"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => movePreviewView(1)}
                              className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur transition hover:bg-black/75 sm:h-8 sm:w-8"
                              aria-label="다음 각도 이미지"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>

                          {selectedConsistencyIssue && (
                            <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
                              <button
                                type="button"
                                onClick={() => handleAutoCorrectConsistencyIssue(selectedConsistencyIssue)}
                                disabled={
                                  correctingConsistencyIssueId !== null ||
                                  lockedViews.has(selectedConsistencyIssue.targetView) ||
                                  regeneratingViews.has(selectedConsistencyIssue.targetView) ||
                                  resolvedConsistencyIssues.has(selectedConsistencyIssue.id)
                                }
                                className="np-primary-action flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand-primary px-2 text-[14px] font-medium text-black transition hover:bg-[#F0B43A] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {correctingConsistencyIssueId === selectedConsistencyIssue.id ? (
                                  <LoadingIndicator tone="current" />
                                ) : (
                                  <Wand2 className="h-4 w-4" />
                                )}
                                {resolvedConsistencyIssues.has(selectedConsistencyIssue.id) ? "보정 완료" : "AI 보정"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddConsistencyIssueToPrompt(selectedConsistencyIssue)}
                                disabled={lockedViews.has(selectedConsistencyIssue.targetView) || regeneratingViews.has(selectedConsistencyIssue.targetView)}
                                className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#2A2E36] bg-[#141518] px-2 text-[14px] font-medium text-neutral-300 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                <MessageSquarePlus className="h-4 w-4" />
                                수정 요청
                              </button>
                              <button
                                type="button"
                                onClick={() => handleIgnoreConsistencyIssue(selectedConsistencyIssue.id)}
                                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2A2E36] bg-[#141518] text-neutral-400 transition hover:text-white"
                                title="이 문제 무시"
                              >
                                <EyeOff className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-lg border border-[#4ADE80]/30 bg-[#4ADE80]/8 p-3 text-[14px] text-[#4ADE80]">
                        <CheckCircle2 className="h-4 w-4" />
                        확인할 일관성 문제가 없습니다.
                      </div>
                    )}
                  </section>

                </div>
              </div>

              <div className="space-y-2 border-t border-[#1F2329] p-4">
                {saveState === "error" && <p role="alert" className="text-[14px] leading-6 text-red-400">저장하지 못했습니다. 저장 공간을 확인해 주세요.</p>}
                {saveState === "saved" ? <button type="button" onClick={() => onNavigate?.("projects")} className="min-h-11 w-full text-[14px] leading-6 text-brand-primary">저장 완료 · 내 프로젝트 보기</button> :
                  <button type="button" disabled={viewsBusy} onClick={saveProject} className="min-h-11 w-full rounded-lg border border-border-primary text-[14px] leading-6 disabled:opacity-45">프로젝트에 저장</button>}
                <div className="flex gap-2">
                  <button
                    onClick={handleBackToPreviousStep}
                    className="flex w-[32%] items-center justify-center gap-1.5 rounded-xl border border-[#2A2E36] bg-[#0A0B0D] py-3.5 text-[14px] font-medium text-neutral-300 transition hover:bg-[#141518]"
                  >
                    <ChevronLeft className="h-4 w-4" /> 이전
                  </button>
                  <button
                    disabled={viewsBusy}
                    onClick={() => {
                      if (shouldProceedToModular) {
                        openModules();
                        return;
                      }
                      startModeling("turnaround");
                    }}
                    className="np-primary-action flex w-[68%] items-center justify-center gap-2 rounded-xl bg-brand-primary py-3.5 text-[14px] font-medium text-black transition hover:bg-[#F0B43A] disabled:opacity-45"
                  >
                    {shouldProceedToModular ? "모듈화 진행" : "모델링 진행"}
                    <ChevronLeft className="h-4 w-4 rotate-180" />
                  </button>
                </div>
              </div>
            </aside>
          </div>
        ) : isModuleListConfirmed && !mobile ? (
          <>
            <div className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6 lg:p-8">
              <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <section aria-labelledby="module-original-heading" className="min-w-0">
                  <h2 id="module-original-heading" className="mb-3 text-[20px] font-semibold leading-[30px] text-white">원본 이미지</h2>
                  <button
                    type="button"
                    onClick={(event) => openModuleImagePreview(event, source, "원본 이미지")}
                    aria-label="원본 이미지 크게 보기"
                    className="group relative flex h-[260px] w-full items-center justify-center overflow-hidden rounded-xl border border-[#1F2329] bg-white p-3 sm:h-[300px] lg:h-[280px]"
                  >
                    <img
                      src={source}
                      alt=""
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg bg-black/65 text-white opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100">
                      <Maximize2 className="h-4 w-4" />
                    </span>
                  </button>
                </section>

                <section aria-labelledby="module-base-heading" className="min-w-0">
                  <div className="mb-3 flex min-h-[30px] items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <h2 id="module-base-heading" className="text-[20px] font-semibold leading-[30px] text-white">기본 세트</h2>
                      <span className="text-[12px] leading-[18px] text-neutral-400">{moduleParts.length}개 부품</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsBaseSetExpanded((current) => !current)}
                      aria-expanded={isBaseSetExpanded}
                      aria-controls="module-base-parts"
                      className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-[14px] leading-6 text-neutral-300 transition hover:bg-white/5 hover:text-white lg:hidden"
                    >
                      {isBaseSetExpanded ? "접기" : "펼치기"}
                      <ChevronDown className={`h-4 w-4 transition-transform ${isBaseSetExpanded ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                  <div
                    id="module-base-parts"
                    ref={revealingBase ? revealingGrid : undefined}
                    aria-busy={revealingBase}
                    className={`${isBaseSetExpanded ? "grid" : "hidden"} grid-cols-2 gap-3 sm:grid-cols-3 lg:grid`}
                  >
                    {moduleParts.map((part, index) => {
                      const { src, mask } = setPartPreview(studioId, selectedGridImage, part);
                      const waiting = revealingBase && index >= visibleParts;
                      return <figure key={`base-${part.id}`} className="min-w-0 overflow-hidden rounded-xl border border-[#1F2329] bg-[#141518]">
                        <button
                          type="button"
                          disabled={waiting}
                          onClick={(event) => openModuleImagePreview(event, src, `기본 세트 · ${part.label}`, mask)}
                          aria-label={`${part.label} 크게 보기`}
                          className="group relative flex h-[110px] w-full items-center justify-center overflow-hidden bg-white p-2 sm:h-[120px] lg:h-[100px]"
                        >
                          {mask ? <MaskedPart part={mask} source={src} /> :
                            <img src={src} alt="" loading={revealingBase ? "eager" : "lazy"} className="h-full w-full object-contain" />}
                          {waiting ? <PolygonSkeleton /> : <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-md bg-black/65 text-white opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100">
                            <Maximize2 className="h-4 w-4" />
                          </span>}
                        </button>
                        <figcaption className="break-words px-3 py-2 text-[14px] leading-6 text-neutral-200">
                          {part.label}
                        </figcaption>
                      </figure>;
                    })}
                  </div>
                </section>
              </div>

              <section aria-labelledby="module-generated-heading" className="mt-8 border-t border-[#1F2329] pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id="module-generated-heading" className="text-[20px] font-semibold leading-[30px] text-white">생성된 모듈 세트</h2>
                    <span className="text-[12px] leading-[18px] text-neutral-400">{moduleSets.length}개 세트</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSetComposerOpen((current) => !current)}
                    disabled={moduleSetsBusy || availableStyles.length === 0}
                    aria-expanded={isSetComposerOpen}
                    aria-controls="module-set-composer"
                    className="flex min-h-11 items-center gap-1.5 rounded-lg border border-[#2A2E36] bg-[#141518] px-3 text-[14px] leading-6 text-neutral-200 transition hover:border-brand-primary/50 hover:text-white disabled:opacity-50"
                  >
                    {isSetComposerOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {isSetComposerOpen ? "닫기" : availableStyles.length ? "세트 추가" : "세트 생성 완료"}
                  </button>
                </div>

                {isSetComposerOpen && (
                  <form
                    id="module-set-composer"
                    onSubmit={(event) => {
                      event.preventDefault();
                      handleAddModuleSet();
                    }}
                    className="mt-4 rounded-xl border border-[#2A2E36] bg-[#141518] p-4"
                  >
                    <label htmlFor="new-module-set-tag" className="text-[14px] leading-6 text-neutral-200">새 세트의 스타일</label>
                    <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                      <input
                        id="new-module-set-tag"
                        autoFocus
                        required
                        value={newSetTag}
                        onChange={(event) => setNewSetTag(event.target.value)}
                        placeholder="원하는 스타일을 입력하거나 아래에서 선택하세요"
                        className="h-11 min-w-0 flex-1 rounded-lg border border-[#2A2E36] bg-[#050505] px-3 text-[14px] leading-6 text-white outline-none focus:border-brand-primary disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        disabled={!nextSet}
                        className="np-primary-action flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-primary px-5 text-[14px] leading-6 text-black transition disabled:opacity-60"
                      >
                        <Sparkles className="h-4 w-4" /> 세트 생성
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="추천 세트">
                      <span className="mr-1 text-[12px] leading-[18px] text-neutral-400">추천 세트</span>
                      {availableStyles.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => setNewSetTag(suggestion)}
                          aria-pressed={newSetTag === suggestion}
                          className={`min-h-9 rounded-full border px-3 text-[12px] leading-[18px] transition disabled:opacity-50 ${
                            newSetTag === suggestion
                              ? "border-brand-primary bg-brand-primary/10 text-brand-primary"
                              : "border-[#2A2E36] bg-[#181A1F] text-neutral-300 hover:border-brand-primary/60 hover:text-white"
                          }`}
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                    <p role="status" className="mt-2 text-[12px] leading-[18px] text-neutral-400">
                      {duplicateStyle ? "이미 생성한 스타일입니다. 다른 스타일을 선택해 주세요." : "기본 세트와 같은 부품 순서로 생성됩니다."}
                    </p>
                  </form>
                )}

                <div className="mt-5 space-y-6">
                  {displayedSets.map((set) => (
                    <section
                      key={set.id}
                      aria-busy={set === pendingModuleSet}
                      aria-label={set === pendingModuleSet ? "모듈 세트 생성 중" : `${set.title} 모듈 세트`}
                      className="scroll-mt-6 rounded-xl border border-[#1F2329] bg-[#141518] p-3 sm:p-4"
                    >
                      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: set.accent }} />
                          <h3 className="text-[16px] font-semibold leading-6 text-white">{set.title}</h3>
                          <span className="text-[12px] leading-[18px] text-neutral-400">{moduleParts.length}개 부품</span>
                          {studioId !== 2 && (
                            <button type="button" disabled={set === pendingModuleSet} className="ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[14px] leading-6 text-brand-primary hover:bg-brand-primary/10 disabled:opacity-50"
                              onClick={() => {
                                const angles = studioOutfitViews(studioId, set.variant);
                                setModuleImagePreview({ title: (set.tag.trim() || set.title) + " · 착용 모습", src: angles[1], angles });
                              }}>
                              <Eye size={16} aria-hidden="true" />착용 보기
                            </button>
                          )}
                        </div>
                        <div className="flex min-w-0 items-center gap-2 sm:w-[300px]">
                          <label htmlFor={`module-tag-${set.id}`} className="shrink-0 text-[12px] leading-[18px] text-neutral-400">스타일</label>
                          <input
                            id={`module-tag-${set.id}`}
                            disabled={set === pendingModuleSet}
                            value={set.tag}
                            onChange={(event) => handleUpdateModuleSetTag(set.id, event.target.value)}
                            className="h-11 min-w-0 flex-1 rounded-lg border border-[#2A2E36] bg-[#050505] px-3 text-[14px] leading-6 text-neutral-200 outline-none focus:border-brand-primary"
                          />
                        </div>
                      </div>
                      <div ref={set === pendingModuleSet ? revealingGrid : undefined} className="grid scroll-mb-28 scroll-mt-24 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {moduleParts.map((part, index) => {
                          const { src, mask, label } = getModuleSetImage(set.variant, part);
                          const waiting = set === pendingModuleSet && index >= visibleParts;
                          return <figure key={`${set.id}-${part.id}`} className="min-w-0 overflow-hidden rounded-lg border border-[#1F2329] bg-[#181A1F]">
                            <button
                              type="button"
                              disabled={waiting}
                              onClick={(event) => openModuleImagePreview(
                                event,
                                src,
                                `${set.title} · ${label}`,
                                mask,
                              )}
                              aria-label={`${set.title} ${label} 크게 보기`}
                              className="group relative flex h-[112px] w-full items-center justify-center overflow-hidden bg-white p-2 sm:h-[130px] lg:h-[150px] 2xl:h-[170px]"
                            >
                              {mask ? <MaskedPart part={mask} source={src} /> :
                                <img src={src} alt="" loading={set === pendingModuleSet ? "eager" : "lazy"} className="h-full w-full object-contain" />}
                              {waiting ? <PolygonSkeleton /> : <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-md bg-black/65 text-white opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100">
                                <Maximize2 className="h-4 w-4" />
                              </span>}
                            </button>
                            <figcaption className="break-words px-3 py-2 text-[14px] leading-6 text-neutral-200">
                              {label}{mask && <span className="block text-[12px] leading-[18px] text-text-secondary">원본 영역 유지</span>}
                            </figcaption>
                          </figure>;
                        })}
                      </div>
                    </section>
                  ))}
                  {displayedSets.length === 0 && (
                    <p className="rounded-xl border border-dashed border-[#2A2E36] px-4 py-10 text-center text-[14px] leading-6 text-neutral-400">
                      세트를 추가해 기본 부품의 새로운 스타일을 만들어 보세요.
                    </p>
                  )}
                </div>
              </section>
            </div>
            <div className="sticky bottom-0 z-20 shrink-0 border-t border-[#1F2329] bg-[#0A0B0D] px-4 py-3 sm:px-6 lg:px-8">
              {saveState === "error" && <p role="alert" className="mb-2 text-center text-[14px] leading-6 text-red-400">저장하지 못했습니다. 기기의 저장 공간을 확인해 주세요.</p>}
              <div className="mx-auto flex w-full max-w-[1536px] flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleBackToModuleList}
                  disabled={moduleSetsBusy}
                  className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-[#2A2E36] bg-[#141518] px-3 text-[14px] leading-6 text-neutral-200 transition hover:border-brand-primary/50 disabled:opacity-50 sm:px-5"
                >
                  <ChevronLeft className="h-4 w-4" /> 기본 부품 수정
                </button>
                <button type="button" onClick={saveState === "saved" ? () => onNavigate?.("projects") : saveProject}
                  disabled={moduleSetsBusy} className="ml-auto min-h-11 rounded-lg border border-border-primary px-5 text-[14px] leading-6 text-brand-primary disabled:opacity-50">
                  {saveState === "saved" ? "저장 완료 · 내 프로젝트 보기" : "프로젝트에 저장"}
                </button>
                <button
                  type="button"
                  onClick={() => startModeling("modular")}
                  disabled={moduleSetsBusy}
                  className="np-primary-action flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-primary px-6 text-[14px] leading-6 text-black transition disabled:opacity-50 sm:min-w-[160px]"
                >
                  모델링 진행 <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <TurnaroundModules
            studioId={studioId}
            selectedGridImage={selectedGridImage}
            parts={moduleParts} onParts={setModuleParts}
            selectedPart={selectedPart} onSelect={setSelectedPart}
            scanComplete={isModuleScanComplete} onScanned={setIsModuleScanComplete}
            onConfirm={handleConfirmModuleList} onPreview={openModuleImagePreview}
            mobile={mobile} confirmed={isModuleListConfirmed}
            onBack={() => setExpertTab("turnaround")} savePanel={savePanel}
          />
        )}

        {moduleImagePreview && (
          <ModalLayer onClose={closeModuleImagePreview} aria-labelledby="module-preview-title"
            onMouseDown={event => { if (event.target === event.currentTarget) closeModuleImagePreview(); }}
            className="fixed inset-0 z-[400] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6">
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                onMouseDown={(event) => event.stopPropagation()}
                className="flex max-h-[92dvh] w-full max-w-[1000px] flex-col overflow-hidden rounded-xl border border-[#2A2E36] bg-[#141518] shadow-[0_28px_90px_rgba(0,0,0,0.75)]"
              >
                <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <h2 id="module-preview-title" className="min-w-0 truncate text-[16px] font-semibold leading-6 text-white">
                    {moduleImagePreview.title}
                  </h2>
                  <button
                    type="button"
                    onClick={closeModuleImagePreview}
                    aria-label="이미지 크게 보기 닫기"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="relative flex h-[min(70dvh,700px)] min-h-0 items-center justify-center overflow-hidden bg-white">
                  {moduleImagePreview.part ?
                    <div className="h-full w-full p-5"><MaskedPart part={moduleImagePreview.part} source={moduleImagePreview.src} /></div> :
                    <img src={moduleImagePreview.src} alt={moduleImagePreview.title} className="h-full w-full object-contain p-2 sm:p-5" />}
                </div>
                {moduleImagePreview.angles && (
                  <div className="flex shrink-0 justify-center gap-2 border-t border-border-primary p-3" role="group" aria-label="착용 각도">
                    {moduleImagePreview.angles.map((src, index) => (
                      <button type="button" key={src} aria-pressed={src === moduleImagePreview.src}
                        onClick={() => setModuleImagePreview({ ...moduleImagePreview, src })}
                        className="min-h-11 rounded-lg border border-border-primary px-5 text-[14px] leading-6 text-neutral-300 hover:bg-white/5 aria-pressed:border-brand-primary aria-pressed:text-brand-primary">
                        {views[index].label}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
          </ModalLayer>
        )}

        <AnimatePresence>
          {isComparisonModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onMouseDown={() => setIsComparisonModalOpen(false)}
              className="fixed inset-0 z-[175] flex items-center justify-center bg-black/70 p-5 backdrop-blur-[2px]"
            >
              <motion.div
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                onMouseDown={(event) => event.stopPropagation()}
                className="flex max-h-[94dvh] w-full max-w-[1380px] flex-col overflow-hidden rounded-xl border border-[#2A2E36] bg-[#0A0B0D] shadow-[0_28px_90px_rgba(0,0,0,0.78)]"
              >
                <div className="flex shrink-0 items-center justify-between gap-5 border-b border-[#1F2329] px-5 py-4">
                  <div>
                    <p className="text-[14px] font-medium text-brand-primary">턴어라운드 크게 보기</p>
                    <h3 className="mt-0.5 text-[18px] font-medium text-white">{previewView.label}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsComparisonModalOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-white/5 hover:text-white"
                    aria-label="크게 보기 팝업 닫기"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-5 custom-scrollbar">
                  <div className="mb-4 grid grid-cols-4 gap-3">
                    {views.map((view) => {
                      const isActive = previewViewId === view.id;
                      return (
                        <button
                          key={view.id}
                          type="button"
                          onClick={() => handlePreviewViewChange(view.id)}
                          className={`grid grid-cols-[96px_1fr] items-center overflow-hidden rounded-lg border text-left transition ${
                            isActive
                              ? "border-brand-primary bg-brand-primary/8"
                              : "border-[#2A2E36] bg-[#111317] hover:border-[#555A64]"
                          }`}
                        >
                          <div className="relative aspect-[4/3] bg-white">
                            <img
                              src={`${view.img}?version=${viewVersions[view.id]}`}
                              alt=""
                              className="h-full w-full object-contain p-1"
                            />
                            {regeneratingViews.has(view.id) && <PolygonSkeleton />}
                          </div>
                          <span className={`px-3 text-[15px] font-medium ${isActive ? "text-brand-primary" : "text-white"}`}>
                            {view.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative h-[clamp(420px,66vh,760px)] overflow-hidden rounded-lg border border-[#2A2E36] bg-white">
                    <img
                      src={`${previewView.img}?version=${viewVersions[previewView.id]}`}
                      alt={`${previewView.label} 이미지`}
                      className="h-full w-full object-contain p-4"
                    />
                    {regeneratingViews.has(previewView.id) && <PolygonSkeleton />}
                    <button
                      type="button"
                      onClick={() => movePreviewView(-1)}
                      className="absolute left-5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white shadow-lg backdrop-blur transition hover:bg-black/80"
                      aria-label="이전 각도 이미지"
                    >
                      <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePreviewView(1)}
                      className="absolute right-5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white shadow-lg backdrop-blur transition hover:bg-black/80"
                      aria-label="다음 각도 이미지"
                    >
                      <ChevronRight className="h-6 w-6" />
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {editingView && editingViewId && (
          <ModalLayer onClose={closeViewModifier} aria-label={editingView.label + " 턴어라운드 수정"}
            className="fixed inset-0 z-[400] flex items-center justify-center bg-black/60 p-2 backdrop-blur-[2px] sm:p-5"
            onMouseDown={event => { if (event.target === event.currentTarget) closeViewModifier(); }}>
              <motion.div
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                onMouseDown={(event) => event.stopPropagation()}
                className="flex max-h-[92dvh] w-full max-w-[1240px] flex-col overflow-hidden rounded-xl border border-[#2A2E36] bg-[#0A0B0D] shadow-[0_28px_80px_rgba(0,0,0,0.72)]"
              >
                <div className="flex shrink-0 items-center justify-between border-b border-[#1F2329] px-5 py-4">
                  <div>
                    <p className="text-[14px] leading-6 text-brand-primary">턴어라운드 수정</p>
                    <h3 className="mt-0.5 text-[16px] font-semibold leading-6 text-white">{editingView.label}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={closeViewModifier} disabled={regeneratingViews.has(editingViewId)}
                    className="grid h-11 w-11 place-items-center rounded-md text-neutral-400 transition hover:bg-white/5 hover:text-white"
                    aria-label="수정 팝업 닫기"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div
                  className={`grid min-h-0 flex-1 overflow-hidden ${editingViewHistory.length > 1
                    ? "grid-cols-1 grid-rows-[minmax(0,1fr)_96px] md:grid-cols-[minmax(0,1fr)_220px] md:grid-rows-1"
                    : "grid-cols-1"
                  }`}
                >
                  <div className="min-h-0 overflow-y-auto p-3 custom-scrollbar sm:p-5">
                    <div className="np-angle-stage relative flex h-[clamp(200px,32dvh,360px)] items-center justify-center overflow-hidden rounded-lg border border-border-primary bg-white md:h-[clamp(360px,55vh,620px)]">
                      <div ref={viewEditCanvasRef}
                        onPointerDown={handleViewEditPointerDown}
                        onPointerMove={handleViewEditPointerMove}
                        onPointerUp={handleViewEditPointerUp}
                        onPointerCancel={handleViewEditPointerUp}
                        className={`${studioId === 2 ? "np-angle-image" : "np-orc-image"} relative ${isViewAreaSelectionEnabled ? "cursor-crosshair touch-none" : ""}`}>
                      <img
                        src={`${editingView.img}?version=${activeEditingViewVersion}`}
                        alt={`${editingView.label} 수정 이미지`}
                        draggable={false}
                        className="pointer-events-none h-full w-full select-none object-contain"
                      />

                      {viewEditSelection.length > 0 && (
                        <svg
                          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          {hasViewEditSelection && !isDrawingViewArea ? (
                            <polygon
                              points={viewEditSelection.map((point) => `${point.left},${point.top}`).join(" ")}
                              fill="rgba(224,161,46,0.22)"
                              stroke="var(--color-brand-primary)"
                              strokeWidth="1.6"
                              strokeDasharray="1.5 1"
                              vectorEffect="non-scaling-stroke"
                            />
                          ) : (
                            <polyline
                              points={viewEditSelection.map((point) => `${point.left},${point.top}`).join(" ")}
                              fill="none"
                              stroke="var(--color-brand-primary)"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              vectorEffect="non-scaling-stroke"
                            />
                          )}
                        </svg>
                      )}

                      </div>
                      {regeneratingViews.has(editingViewId) && (
                        <PolygonSkeleton className="z-30" label="수정 이미지 생성 중" />
                      )}
                    </div>

                    <div className="mt-2">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <label htmlFor="turnaround-view-edit-prompt" className="text-[14px] leading-6 text-white">수정할 내용</label>
                        <div className="flex gap-1">
                          {viewEditSelection.length > 0 && <button type="button" onClick={() => setViewEditSelection([])}
                            disabled={regeneratingViews.has(editingViewId)} className="min-h-11 rounded-lg px-2 text-[14px] leading-6 text-text-secondary">영역 해제</button>}
                          <button type="button" disabled={regeneratingViews.has(editingViewId)}
                            aria-pressed={isViewAreaSelectionEnabled}
                            onClick={() => setIsViewAreaSelectionEnabled(current => !current)}
                            className="flex min-h-11 items-center gap-1 rounded-lg border border-border-primary px-2 text-[14px] leading-6 aria-pressed:border-brand-primary aria-pressed:text-brand-primary">
                            <PenTool size={16} />영역 선택
                          </button>
                        </div>
                      </div>
                      {isViewAreaSelectionEnabled && <p className="text-[12px] leading-[18px] text-brand-primary">원본에서 수정할 부분을 둘러 그려 주세요.</p>}
                      <textarea
                        id="turnaround-view-edit-prompt"
                        autoFocus={!mobile}
                        disabled={regeneratingViews.has(editingViewId)}
                        value={viewEditDraft}
                        onChange={(event) => setViewEditDraft(event.target.value)}
                        placeholder={issues[0].correctionPrompt}
                        className="mt-2 h-24 w-full resize-none rounded-lg border border-[#343842] bg-[#111317] px-3.5 py-3 text-[14px] leading-6 text-white outline-none transition placeholder:text-neutral-500 focus:border-brand-primary"
                      />
                    </div>
                  </div>

                  {editingViewHistory.length > 1 && (
                    <aside className="min-h-0 overflow-auto border-l border-[#1F2329] bg-[#08090B] p-2 custom-scrollbar md:p-3">
                      <div className="flex gap-2 md:block md:space-y-3">
                        {editingViewHistory.map((version) => {
                          const isActive = activeEditingViewVersion === version.id;
                          return (
                            <button
                              key={version.id}
                              type="button"
                              onClick={() => handleSelectViewVersion(version)}
                              aria-label={`${editingView.label} 버전 ${version.id + 1} 선택`}
                              aria-pressed={isActive}
                              className={`w-24 shrink-0 overflow-hidden rounded-lg border transition md:w-full ${
                                isActive ? "border-brand-primary" : "border-[#2A2E36] hover:border-[#555A64]"
                              }`}
                            >
                              <div className="relative aspect-[4/3] overflow-hidden bg-white">
                                <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-[12px] leading-[18px] text-white">{version.id ? `수정 ${version.id}` : "원본"}</span>
                                <img
                                  src={`${editingView.img}?version=${version.id}`}
                                  alt=""
                                  className="h-full w-full object-contain"
                                />
                                {isActive && (
                                  <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-primary text-black shadow-lg">
                                    <CheckCircle2 className="h-4 w-4" />
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </aside>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#1F2329] p-3 md:gap-4 md:px-5 md:py-4">
                  <p className="text-[12px] leading-[18px] text-text-secondary md:text-[14px] md:leading-6">
                    {lockedViews.has(editingViewId)
                      ? "잠금 해제 후 수정할 수 있습니다."
                      : hasViewEditSelection
                        ? "선택 영역과 수정 내용을 버전별로 기록합니다."
                        : "수정 내용을 버전별로 기록합니다."}
                  </p>
                  <div className="ml-auto flex items-center gap-2">
                    <button
                      type="button"
                      onClick={closeViewModifier} disabled={regeneratingViews.has(editingViewId)}
                      className="rounded-lg border border-[#2A2E36] px-4 py-2.5 text-[14px] font-medium text-neutral-300 transition hover:bg-white/5 hover:text-white"
                    >
                      {editingViewHistory.length > 1 ? "수정 완료" : "취소"}
                    </button>
                    <button
                      type="button"
                      disabled={
                        !viewEditDraft.trim() || isDrawingViewArea ||
                        lockedViews.has(editingViewId) ||
                        regeneratingViews.has(editingViewId)
                      }
                      onClick={handleRegenerateModifiedView}
                      className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-[14px] font-medium transition ${
                        viewEditDraft.trim() &&
                        !lockedViews.has(editingViewId) &&
                        !regeneratingViews.has(editingViewId)
                          ? "bg-brand-primary text-black hover:bg-[#F0B43A]"
                          : "cursor-not-allowed bg-[#202126] text-neutral-500"
                      }`}
                    >
                      {regeneratingViews.has(editingViewId) ? (
                        <LoadingIndicator tone="current" />
                      ) : (
                        <RotateCcw className="h-4 w-4" />
                      )}
                      재생성
                    </button>
                  </div>
                </div>
              </motion.div>
          </ModalLayer>
        )}
      </main>
    </div>
  );
}
