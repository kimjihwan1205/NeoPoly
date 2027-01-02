import { clearWorkflowSession, readStudioId, setStudioId, useMobileMode, workflowStorage, restoreProjectStage, saveMobileDraft, readFlow, FLOW_KEY } from "../demoMode";
import { CONCEPT_BATCH_SIZE, restoredConceptCount, studioCharacter, studioSource, studioImageId, studioNoteId, studioPromptId, studioProjectId, studioViewLabels, type StudioId } from "../studioCharacters";
import React, { useState, useRef, useEffect, useCallback, useContext } from "react";
import {
  Plus,
  MoreHorizontal,
  HelpCircle,
  Sparkles,
  ChevronRight,
  Copy,
  Image as ImageIcon,
  FolderOpen,
  FolderPlus,
  Star,
  Database,
  History,
  Inbox,
  ChevronDown,
  Check,
  Search,
  FileText,
  X,
  Maximize2,
  List,
  Download,
  Minus,
  Link2,
  SlidersHorizontal,
  RefreshCw,
  Wand2,
  ChevronLeft,
  Puzzle,
  Box,
  Pencil,
  PenTool,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import FullWorkflowIntroPage from "./FullWorkflowIntroPage";
import ReferencePage from "./ReferencePage";
import NotesPage, { NOTES, type NoteItem } from "./NotesPage";
import { loadProjects, type Project } from "./ProjectPage";
import ProjectResumeDialog from "./ProjectResumeDialog";
import PromptAssistantChat, { type PromptMessage } from "./PromptAssistantChat";
import NewProjectModal from "./NewProjectModal";
import WorkflowHeader from "./WorkflowHeader";
import WorkflowSidebarHeader from "./WorkflowSidebarHeader";
import LoadingIndicator from "./LoadingIndicator";
import { MediaLoading } from "./MediaLoading";
import { PolygonSkeleton } from "./PolygonSkeleton";
import {
  requestModelGeneration,
  requestTurnaroundFlow,
  resolveImageWorkflowNextStep,
} from "../workflowState";
import { conceptDuration, IMAGE_EDIT_LOADING_MS, startImageGenerationLoading } from "../imageGenerationLoading";
import { TURNAROUND_MODULE_SESSION_KEY } from "../turnaroundModuleSession";
import {
  buildResumePrompt,
  buildResumeReferences,
  getResumeTarget,
  hasPreparedResults,
  ResumedProjectContext,
  type ResumedProject,
} from "../projectResume";
import {
  answerPrompt,
  askTopic,
  nextTopic,
  promptAddition,
  PROMPT_TOPICS,
  type PromptTopic,
} from "../promptAssistant";
import { readJSON, useStoredState, writeJSON } from "../localStore";
import { ASSETS } from "../App";

/** Conversation and prompt kept while the later stages are open, so "이전" returns to the same work. */
const PROMPT_SESSION_KEY = "neopoly:prompt-session";
const conceptSlots = Array.from({ length: CONCEPT_BATCH_SIZE }, (_, i) => i);
const conceptBatchClass = "scroll-mt-2 md:h-full md:min-h-[400px] md:shrink-0 md:scroll-mt-0 md:py-4 lg:py-6 2xl:py-8";

function ConceptImage({ src, index, covered }: { src: string; index: number; covered: boolean }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  return (
    <>
      <img
        referrerPolicy="no-referrer"
        src={src}
        alt={`생성 이미지 ${index + 1}`}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
        className="absolute inset-0 h-full w-full object-contain"
      />
      {!covered && status === "loading" && <PolygonSkeleton />}
      {status === "error" && (
        <span className="absolute inset-0 grid place-items-center bg-[#141518] p-3 text-center text-[14px] text-white">
          시안을 불러오지 못했습니다.
        </span>
      )}
    </>
  );
}

interface PromptSession {
  studioId?: StudioId;
  versions?: Record<number, number>;
  histories?: Record<number, GeneratedImageHistoryVersion[]>;
  imageCount?: number;
  projectId: number | null;
  messages: PromptMessage[];
  prompt: string;
  filled: PromptTopic[];
  references: number[];
  importedReferences: Array<{ id: number; title: string; image: string }>;
}

const timeNow = () => new Date().toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });

function defaultReferences(id: StudioId) {
  const { name, views, references } = studioCharacter(id);
  const extras = id === 2 ? ["/images/orc/orc_default_item01.png", "/images/orc/orc_default_item05.png"] : references.slice(0, 2);
  const labels = [...studioViewLabels(id), ...(id === 2 ? ["팔 보호대", "허리 장식"] : ["레퍼런스 1", "레퍼런스 2"])];
  return [...views, ...extras].map((image, i) => ({ id: -401 - i, title: name + " " + labels[i], image }));
}

type ImageEditPoint = {
  x: number;
  y: number;
};

type GeneratedImageHistoryVersion = {
  id: number;
  label: string;
  prompt: string;
  selection: ImageEditPoint[];
};

export default function FullWorkflowPage({
  onNavigate,
  onResumeProject,
  showIntroOverlay,
}: {
  onNavigate?: (page: string) => void;
  /** The project being continued, or null when a new one starts. */
  onResumeProject?: (project: ResumedProject | null) => void;
  showIntroOverlay?: boolean;
}) {
  const resumedProject = useContext(ResumedProjectContext);
  const mobile = useMobileMode();
  const [notice,setNotice]=useState("");
  const [collected, setCollected] = useStoredState<typeof ASSETS>("neopoly_reference_assets_v1", []);
  const savedImages = React.useMemo(() => new Set(collected.map(asset => asset.image)), [collected]);
  useEffect(()=>{
    if(!notice)return;
    const timeout=setTimeout(()=>setNotice(""),2400);
    return ()=>clearTimeout(timeout);
  },[notice]);
  const [activeProject, setActiveProject] = useState<number | null>(null);
  const [messages, setMessages] = useState<PromptMessage[]>([]);
  const [filledTopics, setFilledTopics] = useState<PromptTopic[]>([]);
  const [isReplying, setIsReplying] = useState(false);
  const [isWritingPrompt, setIsWritingPrompt] = useState(false);
  const [isPromptCopied, setIsPromptCopied] = useState(false);
  const [promptDraft, setPromptDraft] = useState("");
  // The prompt box is contentEditable: React re-rendering its text on every keystroke moved the
  // caret to the start (typed text came out reversed). Write to the DOM only when the state
  // differs from what is already on screen, e.g. when a note is added to the prompt.
  const syncPromptEditor = useCallback(
    (el: HTMLDivElement | null) => {
      if (el && el.innerText !== promptDraft) el.innerText = promptDraft;
    },
    [promptDraft],
  );
  const promptDraftRef = useRef(promptDraft);
  promptDraftRef.current = promptDraft;
  const replyTimer = useRef<number | undefined>(undefined);
  const writingTimer = useRef<number | undefined>(undefined);
  const unwrittenPrompt = useRef("");

  /** Put the rest of a half-written phrase in at once (the user takes over, or moves on). */
  const finishWritingPrompt = () => {
    window.clearInterval(writingTimer.current);
    const rest = unwrittenPrompt.current;
    unwrittenPrompt.current = "";
    setIsWritingPrompt(false);
    if (rest) setPromptDraft((prev) => prev + rest);
    return promptDraftRef.current + rest;
  };

  /** Write a phrase into the prompt letter by letter, so the answer visibly becomes the prompt. */
  const writeToPrompt = (phrase: string) => {
    const addition = promptAddition(finishWritingPrompt(), phrase);
    if (!addition) return;
    setHasUnsavedChanges(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPromptDraft((prev) => prev + addition);
      return;
    }
    unwrittenPrompt.current = addition;
    setIsWritingPrompt(true);
    writingTimer.current = window.setInterval(() => {
      const next = unwrittenPrompt.current[0];
      unwrittenPrompt.current = unwrittenPrompt.current.slice(1);
      if (next) setPromptDraft((prev) => prev + next);
      if (!unwrittenPrompt.current) {
        window.clearInterval(writingTimer.current);
        setIsWritingPrompt(false);
      }
    }, 38);
  };

  useEffect(() => () => {
    window.clearTimeout(replyTimer.current);
    window.clearInterval(writingTimer.current);
  }, []);

  /** Open the helper with what is already known, asking about the first missing topic. */
  const startConversation = (intro: string, prompt = "", filled: PromptTopic[] = []) => {
    window.clearTimeout(replyTimer.current);
    window.clearInterval(writingTimer.current);
    unwrittenPrompt.current = "";
    setIsReplying(false);
    setIsWritingPrompt(false);
    setPromptDraft(prompt);
    setFilledTopics(filled);
    const question = askTopic(nextTopic(filled), prompt);
    setMessages([
      { id: "start", role: "assistant", content: `${intro} ${question.message}`, time: timeNow(), options: question.options },
    ]);
  };

  const [isBoardPopupOpen, setIsBoardPopupOpen] = useState(false);
  const [boardPopupView, setBoardPopupView] = useState<"notes" | "references">("notes");
  const [boardSelectedNotes, setBoardSelectedNotes] = useState<number[]>([]);
  const [boardSelectedReferences, setBoardSelectedReferences] = useState<number[]>([]);
  const [isProjectPopupOpen, setIsProjectPopupOpen] = useState(false);
  const [selectedReferences, setSelectedReferences] = useState<number[]>([]);
  const [refTags, setRefTags] = useState<Record<number, string[]>>({});
  const [editingTagId, setEditingTagId] = useState<number | null>(null);

  const handleToggleRefTag = (id: number, tag: string, idx: number) => {
    setRefTags((prev) => {
      let currentTags = prev[id];
      if (!currentTags) {
        currentTags = idx < 3 ? [["그림체", "무기", "얼굴"][idx]] : [];
      }
      if (currentTags.includes(tag)) {
        return { ...prev, [id]: currentTags.filter((t) => t !== tag) };
      } else {
        return { ...prev, [id]: [...currentTags, tag] };
      }
    });
  };

  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);

  const [stagedNotes, setStagedNotes] = useState<number[]>([]);
  const [stagedReferences, setStagedReferences] = useState<number[]>([]);

  const openBoardImportPopup = () => {
    setBoardPopupView("notes");
    setBoardSelectedNotes([]);
    setBoardSelectedReferences([]);
    setIsBoardPopupOpen(true);
  };

  const handleBoardImportCardKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    openBoardImportPopup();
  };

  const workspace=useRef<HTMLElement>(null);
  const [workflowStep, setWorkflowStep] = useState<"prompt" | "image-generation">("prompt");
  useEffect(() => {
    if (workspace.current) workspace.current.scrollTop=0;
  }, [workflowStep, activeProject]);
  const [selectedGridImage, setSelectedGridImage] = useState<number | null>(null);
  const [generatedImageCount, setGeneratedImageCount] = useState(CONCEPT_BATCH_SIZE);
  const [generating, setGenerating] = useState<"initial" | "more" | null>(null);
  const isGeneratingInitialImages = generating === "initial";
  const isGeneratingMoreImages = generating === "more";
  const [visibleSlots, setVisibleSlots] = useState(0);
  const nextDissolve = useRef(0);
  const editTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => {
    window.clearTimeout(editTimer.current);
  }, []);
  const pendingBatch = useRef<HTMLDivElement>(null);
  const imageGrid = useRef<HTMLDivElement>(null);
  const [rightPanelMode, setRightPanelMode] = useState<"prompt" | "expert">("prompt");
  const [expertTab, setExpertTab] = useState<"turnaround" | "modular">("turnaround");
  const [isTurnaroundSelected, setIsTurnaroundSelected] = useState<boolean>(false);
  const [isModularSelected, setIsModularSelected] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [hasGeneratedImages, setHasGeneratedImages] = useState<boolean>(false);
  const [hasReturnedFromGeneratedStep, setHasReturnedFromGeneratedStep] = useState<boolean>(false);
  const [target, setTarget] = useState<StudioId>(() => resumedProject?.studioId ?? readStudioId());
  const character = studioCharacter(target);
  const defaults = defaultReferences(target);
  const [influence, setInfluence] = useState<Record<number, number>>({});
  const [importedNoteReferences, setImportedNoteReferences] = useState<Array<{ id: number; title: string; image: string }>>([]);
  const [editingGeneratedImage, setEditingGeneratedImage] = useState<number | null>(null);
  const [generatedImageEditDraft, setGeneratedImageEditDraft] = useState("");
  const [regeneratingImageIndex, setRegeneratingImageIndex] = useState<number | null>(null);
  const [generatedImageVersions, setGeneratedImageVersions] = useState<Record<number, number>>({});
  const [generatedImageHistories, setGeneratedImageHistories] = useState<Record<number, GeneratedImageHistoryVersion[]>>({});
  const [isImageAreaSelectionEnabled, setIsImageAreaSelectionEnabled] = useState(false);
  const [isDrawingImageArea, setIsDrawingImageArea] = useState(false);
  const [generatedImageSelectionDraft, setGeneratedImageSelectionDraft] = useState<ImageEditPoint[]>([]);
  const generatedImageSelectionRef = useRef<HTMLDivElement>(null);

  const getAvailableNotes = (): NoteItem[] => {
    if (typeof window === "undefined") return NOTES;
    try {
      const saved = window.localStorage.getItem("neopoly_notes_v3");
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) ? (parsed as NoteItem[]) : NOTES;
    } catch {
      return NOTES;
    }
  };

  const getSelectedNotes = (noteIds: number[]) => {
    const notes = getAvailableNotes();
    return noteIds
      .map((noteId) => notes.find((note) => note.id === noteId))
      .filter((note): note is NoteItem => !!note && !!studioNoteId(note));
  };

  const buildNoteReferenceAssets = (notes: NoteItem[]) => {
    const seenImages = new Set<string>();
    return notes.flatMap((note) =>
      (note.images || []).flatMap((image: string, imageIndex: number) => {
        if (!studioImageId(image) || seenImages.has(image)) return [];
        seenImages.add(image);
        return [{
          id: -(10000 + Number(note.id) * 100 + imageIndex),
          title: `${note.title} ${imageIndex + 1}`,
          image,
        }];
      }),
    );
  };

  const getWorkflowReferenceAsset = (id: number) =>
    ASSETS.find((asset) => asset.id === id) ||
    collected.find(asset=>asset.id===id) ||
    defaults.find((asset) => asset.id === id) ||
    importedNoteReferences.find((asset) => asset.id === id);
  const referenceTarget = (ids: number[]) =>
    ids.map(id => studioImageId(getWorkflowReferenceAsset(id)?.image)).find(Boolean);
  const chooseTarget = (id?: StudioId) => {
    if (!id || id === target || resumedProject) return;
    setTarget(id);
    setStudioId(id);
    setSelectedGridImage(null);
    setHasGeneratedImages(false);
    setHasReturnedFromGeneratedStep(false);
    setHasUnsavedChanges(true);
    setPromptDraft(current => current === character.prompt ? studioCharacter(id).prompt : current);
  };
  const addReferences = (ids: number[], includeTarget = true) => {
    if (includeTarget && !selectedReferences.length && workflowStep === "prompt" && !resumedProject) {
      const first = referenceTarget(ids);
      if (first) {
        chooseTarget(first);
        if (!promptDraft.trim() && !isWritingPrompt) {
          const next = studioCharacter(first);
          startConversation(next.name + " 레퍼런스를 가져왔어요.", next.prompt, ["subject", "detail"]);
        }
      }
    }
    setSelectedReferences(prev => Array.from(new Set([...prev, ...ids])));
    setHasUnsavedChanges(true);
  };
  const removeReference = (id: number) => {
    const remaining = selectedReferences.filter(ref => ref !== id);
    if (selectedReferences[0] === id && workflowStep === "prompt") chooseTarget(referenceTarget(remaining));
    setSelectedReferences(remaining);
    setHasUnsavedChanges(true);
  };
  // A visible card can be selected straight away. Only complete groups of
  // four are persisted, so the remaining slots cannot reappear after cancel.
  const hasSelectedGeneratedImage = selectedGridImage !== null &&
    !isGeneratingInitialImages && selectedGridImage < generatedImageCount;
  const hasGeneratedImageSelection = generatedImageSelectionDraft.length >= 3;
  const editingGeneratedImageHistory: GeneratedImageHistoryVersion[] =
    editingGeneratedImage === null
      ? []
      : [
          { id: 0, label: "원본", prompt: "", selection: [] },
          ...(generatedImageHistories[editingGeneratedImage] ?? []),
        ];
  const activeEditingVersion =
    editingGeneratedImage === null ? 0 : (generatedImageVersions[editingGeneratedImage] ?? 0);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const rawReturnState = workflowStorage().getItem("neopoly:return-to-generated-images");
    if (!rawReturnState) return;

    workflowStorage().removeItem("neopoly:return-to-generated-images");

    let returnState: {
      concept?: boolean;
      selectedGridImage?: number;
      isTurnaroundSelected?: boolean;
      isModularSelected?: boolean;
    } = {};

    try {
      returnState = JSON.parse(rawReturnState);
    } catch {
      returnState = {};
    }

    setWorkflowStep(returnState.concept ? "prompt" : "image-generation");
    setRightPanelMode("prompt");
    setHasGeneratedImages(!returnState.concept);
    setHasReturnedFromGeneratedStep(!returnState.concept);
    setHasUnsavedChanges(false);
    const savedIndex = Number.isSafeInteger(returnState.selectedGridImage) && returnState.selectedGridImage >= 0
      ? returnState.selectedGridImage : 0;
    setSelectedGridImage(savedIndex);
    setGeneratedImageCount(restoredConceptCount(savedIndex));
    setIsTurnaroundSelected(returnState.isTurnaroundSelected ?? true);
    setIsModularSelected(returnState.isModularSelected ?? false);

    const session = readJSON<PromptSession | null>(PROMPT_SESSION_KEY, null, workflowStorage());
    if (session && (session.studioId ?? 2) === target && Array.isArray(session.messages) && Array.isArray(session.importedReferences) && session.projectId === (resumedProject?.id ?? null)) {
      setActiveProject(session.projectId ?? Date.now());
      setMessages(session.messages);
      setPromptDraft(session.prompt);
      setFilledTopics(session.filled);
      const safe=session.importedReferences.filter(ref=>studioImageId(ref.image));
      setImportedNoteReferences(safe);
      setSelectedReferences(session.references.filter(id=>studioImageId(getWorkflowReferenceAsset(id)?.image)||safe.some(ref=>ref.id===id)));
      setGeneratedImageVersions(session.versions??{});
      setGeneratedImageHistories(session.histories??{});
      setGeneratedImageCount(restoredConceptCount(savedIndex, session.imageCount));
      return;
    }

    const resumed = resumedProject && loadProjects().find((project) => project.id === resumedProject.id);
    if (resumed) {
      fillFromProject(resumed);
      return;
    }

    setActiveProject(Date.now());
    startConversation("이전 작업의 시안과 레퍼런스를 불러왔어요.", character.prompt, ["subject", "detail"]);
    setSelectedReferences(defaults.map(ref => ref.id));
  }, []);

  const handleGeneratedImageSelect = (imageIndex: number) => {
    if (regeneratingImageIndex === imageIndex) return;
    if (selectedGridImage === imageIndex) {
      setSelectedGridImage(null);
      setIsTurnaroundSelected(false);
      setIsModularSelected(false);
      return;
    }
    setSelectedGridImage(imageIndex);
    if (mobile && selectedGridImage===null) setIsTurnaroundSelected(true);
  };

  useEffect(() => {
    const batch = pendingBatch.current;
    if (!generating || !batch || workflowStep !== "image-generation") return;
    if (generating === "more") {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      batch.scrollIntoView({ block: "start", behavior: reducedMotion ? "instant" : "smooth" });
    }
    nextDissolve.current = 0;
    const images = Array.from(batch.querySelectorAll("img"));
    return startImageGenerationLoading(images, count => {
      if (count < CONCEPT_BATCH_SIZE) {
        setVisibleSlots(count);
        return;
      }
      if (generating === "more") {
        setGeneratedImageCount(current => current + CONCEPT_BATCH_SIZE);
      } else {
        setHasGeneratedImages(true);
        setHasReturnedFromGeneratedStep(false);
        setHasUnsavedChanges(false);
      }
      setVisibleSlots(0);
      setGenerating(null);
    });
  }, [generating, workflowStep]);

  // A late download may miss its dissolve. In that case keep the remaining
  // overlays opaque and let the ordered decoder release them one by one.
  const canDissolve = (slot: number) => {
    const image = pendingBatch.current?.querySelectorAll("img")[slot];
    if (slot !== nextDissolve.current || !image?.complete || !image.naturalWidth) return false;
    nextDissolve.current++;
    return true;
  };

  // Bring the saved choice back into view without scrolling on every selection.
  useEffect(() => {
    if (workflowStep !== "image-generation" || !hasReturnedFromGeneratedStep) return;
    imageGrid.current?.querySelector('[aria-pressed="true"]')?.parentElement?.scrollIntoView({ block: "nearest" });
  }, [workflowStep, hasReturnedFromGeneratedStep, activeProject]);

  const generateMoreButton = (
    <button
      type="button"
      disabled={isGeneratingMoreImages || isGeneratingInitialImages}
      onClick={() => setGenerating("more")}
      className="flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-brand-primary/45 bg-brand-primary/10 px-3 py-2 text-[14px] font-medium leading-6 text-brand-primary transition hover:border-brand-primary hover:bg-brand-primary/15 disabled:cursor-wait disabled:opacity-60 md:min-h-10 md:w-auto"
    >
      {isGeneratingMoreImages ? <LoadingIndicator tone="current" /> : <Sparkles className="h-4 w-4" />}
      {CONCEPT_BATCH_SIZE}장 더 생성
    </button>
  );

  const openGeneratedImageEditor = (imageIndex: number) => {
    setSelectedGridImage(imageIndex);
    if (regeneratingImageIndex === imageIndex) return;
    const activeVersionId = generatedImageVersions[imageIndex] ?? 0;
    const activeVersion =
      activeVersionId === 0
        ? { id: 0, label: "원본", prompt: "", selection: [] }
        : generatedImageHistories[imageIndex]?.find((version) => version.id === activeVersionId);

    setEditingGeneratedImage(imageIndex);
    setGeneratedImageEditDraft(activeVersion?.prompt ?? "");
    setGeneratedImageSelectionDraft(activeVersion?.selection ?? []);
    setIsImageAreaSelectionEnabled(false);
    setIsDrawingImageArea(false);
  };

  const handleSelectGeneratedImageVersion = (version: GeneratedImageHistoryVersion) => {
    if (editingGeneratedImage === null) return;
    setGeneratedImageVersions((current) => ({ ...current, [editingGeneratedImage]: version.id }));
    setGeneratedImageEditDraft(version.prompt);
    setGeneratedImageSelectionDraft([]);
    setIsImageAreaSelectionEnabled(false);
    setIsDrawingImageArea(false);
  };

  const closeGeneratedImageEditor = () => {
    setEditingGeneratedImage(null);
    setGeneratedImageEditDraft("");
    setGeneratedImageSelectionDraft([]);
    setIsImageAreaSelectionEnabled(false);
    setIsDrawingImageArea(false);
  };

  const getImageEditPoint = (event: React.PointerEvent<HTMLDivElement>): ImageEditPoint | null => {
    const bounds = generatedImageSelectionRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width === 0 || bounds.height === 0) return null;

    return {
      x: Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100)),
      y: Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100)),
    };
  };

  const handleImageAreaPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isImageAreaSelectionEnabled) return;
    const point = getImageEditPoint(event);
    if (!point) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setGeneratedImageSelectionDraft([point]);
    setIsDrawingImageArea(true);
  };

  const handleImageAreaPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isImageAreaSelectionEnabled || !isDrawingImageArea) return;
    const point = getImageEditPoint(event);
    if (!point) return;

    setGeneratedImageSelectionDraft((current) => {
      const previous = current[current.length - 1];
      if (previous && Math.hypot(point.x - previous.x, point.y - previous.y) < 0.7) return current;
      return [...current, point];
    });
  };

  const handleImageAreaPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingImageArea) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsDrawingImageArea(false);
    setIsImageAreaSelectionEnabled(false);
  };

  const handleRegenerateGeneratedImage = () => {
    if (editingGeneratedImage === null || regeneratingImageIndex !== null || !generatedImageEditDraft.trim()) return;

    const imageIndex = editingGeneratedImage;
    const editPrompt = generatedImageEditDraft.trim();
    const editSelection = generatedImageSelectionDraft.length >= 3 ? [...generatedImageSelectionDraft] : [];
    const nextVersionId = (generatedImageHistories[imageIndex]?.length ?? 0) + 1;
    const nextVersion: GeneratedImageHistoryVersion = {
      id: nextVersionId,
      label: `수정 ${nextVersionId}`,
      prompt: editPrompt,
      selection: editSelection,
    };

    // Clear this editor's selection now. The user may open another card
    // while the new version finishes in the background.
    setGeneratedImageEditDraft(editPrompt);
    setGeneratedImageSelectionDraft([]);
    setIsImageAreaSelectionEnabled(false);
    setIsDrawingImageArea(false);
    setRegeneratingImageIndex(imageIndex);

    editTimer.current = window.setTimeout(() => {
      setGeneratedImageHistories((current) => ({
        ...current,
        [imageIndex]: [...(current[imageIndex] ?? []), nextVersion],
      }));
      setGeneratedImageVersions((current) => ({ ...current, [imageIndex]: nextVersionId }));
      setRegeneratingImageIndex(null);
    }, IMAGE_EDIT_LOADING_MS);
  };

  const handleToggleTurnaround = () => {
    if (!hasSelectedGeneratedImage) return;
    setIsTurnaroundSelected((current) => !current);
  };

  const handleToggleModular = () => {
    if (!hasSelectedGeneratedImage) return;
    setIsModularSelected((current) => !current);
  };

  const savePromptSession = () => {
    const session: PromptSession = {
      studioId: target,
      projectId: resumedProject?.id ?? null,
      messages,
      prompt: promptDraft,
      filled: filledTopics,
      references: selectedReferences,
      importedReferences: importedNoteReferences,
      versions: generatedImageVersions, histories: generatedImageHistories, imageCount: generatedImageCount,
    };
    const flow = readFlow();
    if((flow.studioId ?? 2) !== target || flow.selectedGridImage !== selectedGridImage){
      workflowStorage().removeItem(TURNAROUND_MODULE_SESSION_KEY);
      workflowStorage().removeItem("neopoly:draft-turnaround");
    }
    return writeJSON(FLOW_KEY,{
      projectId: session.projectId ?? flow.projectId,
      selectedGridImage, studioId: target, isTurnaroundSelected, isModularSelected,
    },workflowStorage()) &&
      writeJSON(PROMPT_SESSION_KEY, session, workflowStorage());
  };

  const saveImageStep = () => {
    if (!hasSelectedGeneratedImage) return;
    setNotice(savePromptSession() && saveMobileDraft({stage:"image",studioId:target,selectedGridImage}) ?
      "프로젝트에 저장했습니다. 내 프로젝트에서 이어갈 수 있어요." : "저장 공간을 확인해 주세요.");
  };
  const saveToBoard = (i: number) => {
    const image = getGeneratedImageSource(i);
    if (savedImages.has(image)) {
      setNotice("이미 보드에 저장된 시안입니다.");
      return;
    }
    const asset = {
      ...ASSETS[target - 1], id: Date.now(), image, title: `${character.name} 시안 ${i + 1}`,
      badge: "A", likes: "0", views: "0",
    };
    const saved = setCollected(refs => refs.some(ref => ref.image === image) ? refs : [...refs, asset]);
    setNotice(saved ? "레퍼런스 보드에 저장했습니다." : "저장 공간을 확인해 주세요.");
  };

  const handleDirectModeling = () => {
    if(mobile){saveImageStep();return;}
    if (!hasSelectedGeneratedImage) return;
    if (!savePromptSession()) { setNotice("저장 공간을 확인해 주세요."); return; }
    if (typeof window !== "undefined") {
      requestModelGeneration(workflowStorage(), "direct");
    }
    onNavigate?.("modeling_generation");
  };

  const handleRefineSelectedSettings = () => {
    if (!hasSelectedGeneratedImage) return;
    if (!savePromptSession()) { setNotice("저장 공간을 확인해 주세요."); return; }
    const nextStep = resolveImageWorkflowNextStep(
      isTurnaroundSelected,
      isModularSelected,
    );

    if (nextStep.page === "turnaround" && onNavigate) {
      if (typeof window !== "undefined") {
        requestTurnaroundFlow(workflowStorage(), {
          projectId: readFlow().projectId,
          startTab: nextStep.startTab,
          isTurnaroundSelected,
          isModularSelected,
          selectedGridImage,
          studioId: target,
        });
      }
      onNavigate("turnaround");
      return;
    }

    if (typeof window !== "undefined") {
      requestModelGeneration(workflowStorage(), "image-generation");
    }
    onNavigate?.("modeling_generation");
  };

  const getGeneratedImageSource = (imageIndex: number) => studioSource(target, imageIndex);

  const renderConceptCard = (i: number, pending: boolean) => {
    const source = getGeneratedImageSource(i);
    const src = `${source}?edit=${generatedImageVersions[i] ?? 0}&slot=${i}`;
    const saved = savedImages.has(source);
    return (
      <div
        inert={pending}
        aria-hidden={pending}
        role="button"
        aria-label={`시안 ${i+1} 선택`}
        aria-pressed={selectedGridImage===i}
        tabIndex={0}
        onClick={() => handleGeneratedImageSelect(i)}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
          event.preventDefault();
          handleGeneratedImageSelect(i);
        }}
        style={{ backgroundColor: "#fff" }}
        className={`np-dark-media np-generated-image-card group relative block h-full w-full overflow-hidden rounded-xl border-[2px] transition-all duration-300 ${
          selectedGridImage === i ? "border-brand-primary" : "border-[#1F2329] hover:border-[#555A64]"
        } ${regeneratingImageIndex === i ? "cursor-wait" : ""}`}
      >
        <ConceptImage key={src} src={src} index={i} covered={pending} />

        {/* Status Badge */}
        <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
           {selectedGridImage === i && (
             <div className="w-6 h-6 rounded-full bg-brand-primary flex items-center justify-center text-black shadow-lg">
               <Check className="w-4 h-4 stroke-[3]" />
             </div>
           )}
        </div>

        {/* Top Actions Bar (Hover) */}
        <div className="np-generated-image-actions absolute inset-x-0 top-0 flex items-center justify-end bg-gradient-to-b from-black/60 to-transparent p-2 pb-10 md:p-4 md:pb-12">
          <div className="flex items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                openGeneratedImageEditor(i);
              }}
              className="np-generated-image-action np-generated-image-action-edit flex h-8 w-8 items-center justify-center rounded-full text-white backdrop-blur-md"
              title={`시안 ${i + 1} 수정`}
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                const link=document.createElement("a");
                link.href=source;
                link.download="NeoPoly-"+character.slug+"-"+(i+1)+(link.href.endsWith(".png") ? ".png" : ".webp");
                link.click();
              }}
              className="np-generated-image-action w-8 h-8 rounded-full backdrop-blur-md flex items-center justify-center"
              title="이미지 다운로드"
            >
              <Download className="w-4 h-4 text-white" />
            </button>
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); saveToBoard(i); }}
              className="np-generated-image-action group/save relative flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md"
              aria-label="레퍼런스에 저장"
              aria-pressed={saved}
            >
              <Star className="h-[18px] w-[18px]" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
              <span
                role="tooltip"
                className="pointer-events-none invisible absolute right-0 bottom-full z-20 mb-2 w-max rounded-md border border-border-primary bg-surface-secondary px-2.5 py-1.5 text-[12px] leading-[18px] font-medium text-text-primary shadow-lg group-hover/save:visible group-focus-visible/save:visible md:top-full md:bottom-auto md:mt-2 md:mb-0"
              >
                레퍼런스에 저장
              </span>
            </button>
          </div>
        </div>

        {regeneratingImageIndex === i && editingGeneratedImage !== i && (
          <PolygonSkeleton className="z-20" label="수정 시안 생성 중" />
        )}
      </div>
    );
  };

  const buildPromptFromNotes = (noteIds: number[]) => {
    const selectedNotes = getSelectedNotes(noteIds);
    if (selectedNotes.length === 0) return "";

    return selectedNotes
      .map((note) => {
        const tags = (note.tags || []).join(" ");
        return [`[${note.title}]`, note.desc, tags].filter(Boolean).join("\n");
      })
      .join("\n\n");
  };

  const appendPromptFromNotes = (noteIds: number[]) => {
    const selectedNotes = getSelectedNotes(noteIds);
    const notePrompt = buildPromptFromNotes(noteIds);
    if (selectedNotes.length === 0 || !notePrompt) return;

    const noteReferences = buildNoteReferenceAssets(selectedNotes);
    const noteReferenceIds = noteReferences.map((asset) => asset.id);
    if (!selectedReferences.length && workflowStep === "prompt") chooseTarget(studioNoteId(selectedNotes[0]));

    setPromptDraft([finishWritingPrompt().trim(), notePrompt].filter(Boolean).join("\n\n"));
    const filled = PROMPT_TOPICS.map((topic) => topic.id).filter((id) => filledTopics.includes(id) || id === "subject" || id === "detail");
    const question = askTopic(nextTopic(filled), notePrompt);
    setFilledTopics(filled);
    setMessages((prev) => [
      ...prev,
      { id: `note-${Date.now()}`, role: "assistant", content: `노트 내용을 프롬프트에 넣었어요. ${question.message}`, time: timeNow(), options: question.options },
    ]);
    setImportedNoteReferences((prev) => {
      const nextByImage = new Map([...prev, ...noteReferences].map((asset) => [asset.image, asset]));
      return Array.from(nextByImage.values());
    });
    setSelectedReferences((prev) => Array.from(new Set([...prev, ...noteReferenceIds])));
    setHasUnsavedChanges(true);
  };

  /** Load a saved project's own text and images into the prompt step. */
  const fillFromProject = (project: Project) => {
    const references = buildResumeReferences(project).filter(ref=>studioImageId(ref.image));
    setActiveProject(project.id);
    startConversation(
      `${project.name} 프로젝트를 불러왔어요. 저장된 설명과 레퍼런스를 넣어 두었습니다.`,
      buildResumePrompt(project),
      ["subject", "detail"],
    );
    setImportedNoteReferences(references);
    setSelectedReferences(references.map((reference) => reference.id));
    const id = studioProjectId(project);
    if (id) setTarget(id);
  };

  const handleResumeProject = (project: Project) => {
    const studioId = studioProjectId(project);
    if (!studioId) return;
    const target = getResumeTarget(mobile ? "Turnaround" : project.status);
    setIsProjectPopupOpen(false);
    onResumeProject?.({
      studioId,
      id: project.id,
      name: project.name,
      hasOwnResults: hasPreparedResults(project),
      modelingStep: target.page === "modeling_generation" ? target.step : "generate",
    });

    if (target.page === "full_workflow_chat") {
      fillFromProject(project);
      setWorkflowStep("prompt");
      setRightPanelMode("prompt");
      setHasGeneratedImages(false);
      setHasReturnedFromGeneratedStep(false);
      setHasUnsavedChanges(false);
      return;
    }

    restoreProjectStage(project, mobile ? "Turnaround" : project.status);
    onNavigate?.(target.page);
  };

  const handleStartProjectWithAssets = (
    noteIds = stagedNotes,
    referenceIds = stagedReferences,
  ) => {
    onResumeProject?.(null);
    clearWorkflowSession();
    const selectedNotes = getSelectedNotes(noteIds);
    const id = selectedNotes.map(studioNoteId).find(Boolean) ?? referenceTarget(referenceIds) ?? target;
    setTarget(id);
    setStudioId(id);
    const notePrompt = buildPromptFromNotes(noteIds);
    const noteReferenceAssets = buildNoteReferenceAssets(selectedNotes);
    const noteReferenceIds = noteReferenceAssets.map((asset) => asset.id);

    setImportedNoteReferences(noteReferenceAssets);
    const mergedRefIds = Array.from(new Set([...noteReferenceIds, ...referenceIds]));
    setSelectedReferences(mergedRefIds);

    setActiveProject(Date.now());
    startConversation(
      notePrompt
        ? "노트 내용을 프롬프트에 넣었어요."
        : `레퍼런스 ${mergedRefIds.length}장을 가져왔어요.`,
      notePrompt || studioCharacter(id).prompt,
      ["subject", "detail"],
    );
    setWorkflowStep("prompt");
    setRightPanelMode("prompt");
    setHasGeneratedImages(false);
    setHasReturnedFromGeneratedStep(false);
    setHasUnsavedChanges(false);
    setStagedNotes([]);
    setStagedReferences([]);
  };

  const handleStartEmptyProject = () => {
    onResumeProject?.(null);
    clearWorkflowSession();
    setSelectedReferences([]);
    setImportedNoteReferences([]);
    setStagedNotes([]);
    setStagedReferences([]);
    setStudioId(target);
    setActiveProject(Date.now());
    startConversation("대화로 이미지 프롬프트를 함께 써 볼게요.");
    setHasGeneratedImages(false);
    setHasReturnedFromGeneratedStep(false);
    setHasUnsavedChanges(false);
  };

  const returnToPrompt = () => {
    if (isGeneratingInitialImages) setHasGeneratedImages(false);
    if (!hasSelectedGeneratedImage) setSelectedGridImage(null);
    setGenerating(null);
    setVisibleSlots(0);
    setWorkflowStep("prompt");
    setRightPanelMode("prompt");
    setHasReturnedFromGeneratedStep(true);
    setHasUnsavedChanges(false);
  };

  const handleGenerateImage = () => {
    if (isGeneratingInitialImages) return;
    window.clearTimeout(editTimer.current);
    setRegeneratingImageIndex(null);
    const prompt = finishWritingPrompt();
    if (!resumedProject && !selectedReferences.length) chooseTarget(studioPromptId(prompt));
    setWorkflowStep("image-generation");
    setSelectedGridImage(null);
    setIsTurnaroundSelected(false);
    setIsModularSelected(false);
    setGeneratedImageVersions({});
    setGeneratedImageHistories({});
    setGeneratedImageCount(CONCEPT_BATCH_SIZE);
    setGenerating("initial");
  };

  const handleSend = (text: string) => {
    if (isReplying) return;
    setMessages((prev) => [...prev, { id: `user-${Date.now()}`, role: "user", content: text, time: timeNow() }]);
    setIsReplying(true);
    replyTimer.current = window.setTimeout(() => {
      const reply = answerPrompt(text, nextTopic(filledTopics), filledTopics, promptDraftRef.current + unwrittenPrompt.current);
      setIsReplying(false);
      setFilledTopics(reply.filled);
      setMessages((prev) => [
        ...prev,
        { id: `assistant-${Date.now()}`, role: "assistant", content: reply.message, time: timeNow(), options: reply.options },
      ]);
      writeToPrompt(reply.phrase);
    }, 700);
  };

  const openReferencePopup = () => {
    setBoardPopupView("references");
    setBoardSelectedNotes([]);
    setBoardSelectedReferences([]);
    setIsBoardPopupOpen(true);
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptDraft);
      setIsPromptCopied(true);
      window.setTimeout(() => setIsPromptCopied(false), 1600);
    } catch {
      setIsPromptCopied(false);
    }
  };

  return (
    <div className="np-workspace-shell relative flex h-[calc(100dvh-60px)] w-full overflow-hidden bg-[#050505] font-sans text-white antialiased lg:h-[calc(100dvh-76px)]">
      {showIntroOverlay && (
        <FullWorkflowIntroPage
          onNavigate={onNavigate}
          onClose={() => onNavigate?.("full_workflow_chat")}
        />
      )}

      {notice && <div role="status" className="fixed top-20 left-1/2 z-[330] w-max max-w-[90vw] -translate-x-1/2 rounded-xl border border-border-primary bg-surface-primary px-5 py-3 text-[14px] leading-6 text-text-primary shadow-xl">{notice}</div>}
      {/* Main Content Area */}
      <main ref={workspace} className="relative flex min-w-0 flex-1 flex-col overflow-y-auto custom-scrollbar lg:flex-row lg:overflow-hidden">
        {activeProject === null ? (
          <div className="relative flex h-full w-full flex-1 flex-col items-center justify-start overflow-y-auto bg-[#050505] p-4 custom-scrollbar sm:p-8 lg:justify-center">
            <div className="flex min-h-full w-full max-w-[1200px] flex-col items-center justify-center py-10 sm:py-12 lg:min-h-[60vh] lg:pb-16 lg:pt-0">
              <div className="w-20 h-20 bg-[#141518] rounded-[24px] flex items-center justify-center border border-[#2A2E36] mb-8 shadow-xl">
                <Sparkles className="w-10 h-10 text-brand-primary" />
              </div>
              <h2 className="mb-4 text-center text-[28px] font-bold tracking-tight text-white sm:text-[32px]">
                새로운 작업 시작하기
              </h2>
              <p className="mb-8 max-w-xl text-center text-[14px] leading-[1.65] text-neutral-300 sm:mb-12 sm:text-[16px]">
                빈 프로젝트로 시작하거나 저장한 작업과 보드 자료를 불러오세요.
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-8 xl:gap-10 w-full">
                {/* 빈 프로젝트로 시작 */}
                <button
                  onClick={handleStartEmptyProject}
                  className="group relative flex h-full flex-col items-center justify-start overflow-hidden rounded-[20px] border border-[#1F2329] bg-[#0A0B0D] px-5 pb-7 pt-8 text-center shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition-all hover:border-brand-primary/50 hover:bg-[#141518] sm:rounded-[24px] sm:px-7 sm:pb-9 sm:pt-10"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="h-12 mb-6 flex items-center justify-center shrink-0">
                    <FolderPlus className="w-12 h-12 text-brand-primary group-hover:scale-110 transition-transform duration-500" />
                  </div>
                  <h3 className="text-[20px] font-bold text-white mb-3 relative z-10 shrink-0">
                    빈 프로젝트로 시작
                  </h3>
                  <p className="text-[15px] text-neutral-300 relative z-10 leading-[1.65] mb-auto shrink-0 whitespace-pre-line">
                    {"프롬프트 도우미와 대화하며\n아이디어를 구체화합니다."}
                  </p>
                </button>

                {/* 진행중인 프로젝트로 시작 */}
                <button
                  onClick={() => setIsProjectPopupOpen(true)}
                  className="group relative flex h-full flex-col items-center justify-start overflow-hidden rounded-[20px] border border-[#1F2329] bg-[#0A0B0D] px-5 pb-7 pt-8 text-center shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition-all hover:border-brand-primary/50 hover:bg-[#141518] sm:rounded-[24px] sm:px-7 sm:pb-9 sm:pt-10"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="h-12 mb-6 flex items-center justify-center shrink-0">
                    <FolderOpen className="w-12 h-12 text-brand-primary group-hover:scale-110 transition-transform duration-500" />
                  </div>
                  <h3 className="text-[20px] font-bold text-white mb-3 relative z-10 shrink-0">
                    프로젝트 이어서 시작
                  </h3>
                  <p className="text-[15px] text-neutral-300 relative z-10 leading-[1.65] mb-auto shrink-0 whitespace-pre-line">
                    {"최근에 진행하던 프로젝트를\n선택하여 작업을 이어갑니다."}
                  </p>
                </button>

                {/* 자료 가져와서 시작 */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={openBoardImportPopup}
                  onKeyDown={handleBoardImportCardKeyDown}
                  className="group relative flex h-full cursor-pointer flex-col items-center justify-start overflow-hidden rounded-[20px] border border-[#1F2329] bg-[#0A0B0D] px-5 pb-7 pt-8 text-center shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition-all hover:border-brand-primary/50 hover:bg-[#141518] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/70 sm:rounded-[24px] sm:px-7 sm:pb-9 sm:pt-10"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center w-full h-full"
                  >
                    <div className="h-12 mb-6 flex items-center justify-center shrink-0">
                      {stagedNotes.length === 0 &&
                      stagedReferences.length === 0 ? (
                        <Inbox className="w-12 h-12 text-brand-primary group-hover:scale-110 transition-transform duration-500" />
                      ) : (
                        <div className="flex items-center gap-2">
                          {stagedNotes.length > 0 && (
                            <span className="px-3 py-1 bg-[#60A5FA]/10 text-[#60A5FA] rounded-full text-[14px] font-medium border border-[#60A5FA]/20 flex items-center gap-1">
                              <FileText className="w-3.5 h-3.5" /> 노트{" "}
                              {stagedNotes.length}
                            </span>
                          )}
                          {stagedReferences.length > 0 && (
                            <span className="px-3 py-1 bg-[#4ADE80]/10 text-[#4ADE80] rounded-full text-[14px] font-medium border border-[#4ADE80]/20 flex items-center gap-1">
                              <ImageIcon className="w-3.5 h-3.5" /> 레퍼런스{" "}
                              {stagedReferences.length}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <h3 className="text-[20px] font-bold text-white mb-3 shrink-0">
                      보드에서 가져오기
                    </h3>
                    <p className="text-[15px] text-neutral-300 mb-auto leading-[1.65] shrink-0 whitespace-pre-line">
                      {stagedNotes.length > 0 || stagedReferences.length > 0
                        ? "선택한 자료가 워크스페이스에 자동으로 복사됩니다."
                        : "보드에 정리한 노트와 레퍼런스를\n작업 공간에 한 번에 세팅합니다."}
                    </p>


                    <AnimatePresence>
                      {(stagedNotes.length > 0 ||
                        stagedReferences.length > 0) && (
                        <motion.div
                          initial={{ opacity: 0, height: 0, marginTop: 0 }}
                          animate={{
                            opacity: 1,
                            height: "auto",
                            marginTop: 24,
                          }}
                          exit={{ opacity: 0, height: 0, marginTop: 0 }}
                          className="w-full flex gap-3 overflow-hidden"
                        >
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setStagedNotes([]);
                              setStagedReferences([]);
                            }}
                            className="flex-1 py-3 bg-[#141518] hover:bg-[#1C1E23] text-neutral-400 rounded-xl text-[14px] font-medium transition-colors border border-[#2A2E36]"
                          >
                            초기화
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartProjectWithAssets();
                            }}
                            className="np-primary-action flex-[2] py-3 bg-brand-primary hover:bg-[#F0B43A] text-[#050505] rounded-xl text-[14px] font-medium transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(224,161,46,0.2)]"
                          >
                            작업 시작 <ChevronRight className="w-4 h-4" />
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                </div>
              </div>

              {/* Removed */}
            </div>
          </div>
        ) : (
          <>
            <div className="relative flex min-h-[65dvh] min-w-0 flex-1 flex-col lg:min-h-0">
              {workflowStep === "prompt" ? (
                <>
                  {/* Main Top Header */}
                  <WorkflowHeader
                    title="프롬프트 도우미"
                    section="image"
                    currentStep="prompt"
                  />

                  <PromptAssistantChat
                    messages={messages}
                    isReplying={isReplying}
                    onSend={handleSend}
                    onAddReference={openReferencePopup}
                  />
            </>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col bg-[#050505]">
                <WorkflowHeader
                  title="이미지 생성"
                  section="image"
                  currentStep="image-generation"
                  actions={<>
                    {!mobile && !isGeneratingInitialImages && generateMoreButton}
                    <button disabled={!hasSelectedGeneratedImage} onClick={saveImageStep} className="whitespace-nowrap rounded-lg border border-border-primary px-3 py-2 text-[14px] leading-6 text-brand-primary disabled:opacity-40">{mobile?"저장":"프로젝트에 저장"}</button>
                  </>}
                />
                <div className="relative min-h-0 flex-1 overflow-y-auto p-4 custom-scrollbar md:py-0 lg:px-6 2xl:px-8">
                  <div ref={imageGrid} className="np-variant-grid mx-auto flex w-full max-w-[2200px] flex-col gap-3 md:h-full md:gap-0">
                    <span role="status" className="sr-only">
                      {isGeneratingInitialImages || isGeneratingMoreImages ? "" : `생성된 시안 총 ${generatedImageCount}장`}
                    </span>
                    {Array.from({ length: generatedImageCount / CONCEPT_BATCH_SIZE + Number(isGeneratingMoreImages) }, (_, batch) => {
                      const offset = batch * CONCEPT_BATCH_SIZE;
                      const pending = isGeneratingInitialImages || offset === generatedImageCount;
                      return (
                        <div key={batch} ref={pending ? pendingBatch : null} className={conceptBatchClass}
                          role="group" aria-label={`시안 묶음 ${batch + 1}`} aria-busy={pending}>
                          <div className="np-concept-batch relative isolate grid h-full grid-cols-2 gap-2.5 md:grid-rows-2 md:gap-3 lg:gap-4 2xl:gap-5">
                            {conceptSlots.map(slot => (
                              <div key={slot} className="np-concept-slot relative min-h-0 min-w-0">
                                {renderConceptCard(offset + slot, pending && slot >= visibleSlots)}
                                {pending && slot >= visibleSlots && (
                                  <MediaLoading silent={slot !== 0} generation={{
                                    duration: conceptDuration(slot),
                                    isReady: () => canDissolve(slot),
                                  }} />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    {mobile && generateMoreButton}
                  </div>
              </div>
              </div>
            )}
            </div>

            {/* Right Sidebar - Output & Options */}
            {workflowStep === "prompt" ? (
              ((rightPanelMode === "prompt") || rightPanelMode === "expert") && (
              <div className="flex h-[70dvh] w-full flex-shrink-0 flex-col overflow-hidden border-t border-[#1F2329] bg-[#050505] lg:h-full lg:w-[420px] lg:border-l lg:border-t-0 xl:w-[480px] 2xl:w-[550px]">
                {rightPanelMode === "prompt" ? (
                <>
                  <WorkflowSidebarHeader title="이미지 프롬프트" />
                  <div className="flex-1 flex flex-col overflow-y-auto p-6 pb-0 gap-4">
                    <section className="np-prompt-card flex min-h-[220px] flex-1 flex-col rounded-xl border border-[#1F2329] bg-[#0A0B0D] p-4" aria-label="이미지 프롬프트">
                      <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
                        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] leading-[20px]" aria-label="채워진 항목">
                          {PROMPT_TOPICS.map(({ id, label }) => {
                            const filled = filledTopics.includes(id);
                            return (
                              <li key={id} className={`flex items-center gap-1 ${filled ? "text-neutral-100" : "text-neutral-500"}`}>
                                {filled
                                  ? <Check className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                                  : <span className="h-1.5 w-1.5 rounded-full bg-neutral-600" aria-hidden="true" />}
                                {label}
                                <span className="sr-only">{filled ? " 채움" : " 비어 있음"}</span>
                              </li>
                            );
                          })}
                        </ul>
                        <button type="button" onClick={copyPrompt} disabled={!promptDraft} className="flex shrink-0 items-center gap-1.5 rounded-md border border-[#1F2329] px-2 py-1 text-[14px] text-neutral-300 transition-colors hover:text-white disabled:opacity-40">
                          <Copy className="h-3 w-3" aria-hidden="true" /> {isPromptCopied ? "복사됨" : "복사"}
                        </button>
                      </div>
                      <div className={`relative flex min-h-0 flex-1 flex-col rounded-lg border bg-[#141518] transition-colors ${isWritingPrompt ? "border-brand-primary" : "border-[#1F2329]"}`}>
                        {!promptDraft && (
                          <p className="pointer-events-none absolute left-3 right-3 top-3 text-[15px] leading-[1.65] text-neutral-500">대화한 내용이 여기에 프롬프트로 써집니다. 직접 고칠 수도 있어요.</p>
                        )}
                        <div
                          role="textbox"
                          aria-multiline="true"
                          aria-label="이미지 프롬프트 내용"
                          className="custom-scrollbar min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap p-3 text-[15px] font-medium leading-[1.65] text-neutral-100 focus:outline-none"
                          contentEditable
                          ref={syncPromptEditor}
                          onFocus={finishWritingPrompt}
                          onInput={(e) => {
                            setPromptDraft(e.currentTarget.innerText);
                            setHasUnsavedChanges(true);
                          }}
                        />
                      </div>
                      <p className="mt-2 shrink-0 text-right text-[13px] leading-[20px] text-neutral-400">{promptDraft.length} / 1500</p>
                    </section>

                    {/* Selected Refs */}
                    <div className="mb-5 flex max-h-[30dvh] shrink-0 flex-col rounded-xl border border-[#1F2329] bg-[#0A0B0D] p-4">
                      <div className="flex items-center justify-between mb-3 text-[14px] shrink-0">
                        <span className="text-neutral-100 font-bold">레퍼런스</span>
                        <span className="text-neutral-400">
                          {selectedReferences.length} / 20
                        </span>
                      </div>
                      <div className="overflow-y-auto scrollbar-hide flex-1 pb-1 pr-1">
                        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                          {selectedReferences.map((id, i) => {
                            const asset = getWorkflowReferenceAsset(id);
                            if (!asset) return null;
                            const tags =
                              refTags[id] ||
                              (i < 3 ? [["그림체", "무기", "얼굴"][i]] : []);

                            const isEditing = editingTagId === id;

                            return (
                              <div
                                key={id}
                                className="np-dark-media relative aspect-square flex flex-col justify-end group"
                              >
                                <div className="absolute inset-0 border border-[#1F2329] rounded-lg overflow-hidden">
                                  <img
                                    referrerPolicy="no-referrer"
                                    src={asset.image}
                                    className="w-full h-full object-cover"
                                    alt=""
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none"></div>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeReference(id);
                                    }}
                                    aria-label="레퍼런스 제거"
                                    className="absolute right-2 top-2 z-20 rounded-md border border-white/10 bg-black/60 p-1.5 text-white/70 opacity-100 backdrop-blur-sm transition-opacity hover:text-white md:opacity-0 md:group-hover:opacity-100"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>

                                {/* Tag indicator / inline input */}
                                <div className="relative z-10 mx-1 mb-2">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      autoFocus
                                      defaultValue={tags.join(" ")}
                                      onBlur={(e) => {
                                        const value = e.target.value.trim();
                                        if (value) {
                                          setRefTags((prev) => ({
                                            ...prev,
                                            [id]: value
                                              .split(" ")
                                              .filter(Boolean),
                                          }));
                                        } else {
                                          setRefTags((prev) => ({
                                            ...prev,
                                            [id]: [],
                                          }));
                                        }
                                        setHasUnsavedChanges(true);
                                        setEditingTagId(null);
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          e.currentTarget.blur();
                                        }
                                      }}
                                      className="w-full text-center bg-black/70 border border-white/20 rounded-md backdrop-blur-md text-[14px] text-white px-2 py-1 outline-none focus:border-brand-primary"
                                    />
                                  ) : (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingTagId(id);
                                      }}
                                      className="mx-auto flex w-full items-center justify-center gap-1.5 px-2.5 py-1 bg-black/70 hover:bg-black/90 border border-white/20 rounded-md backdrop-blur-md transition-all text-white"
                                    >
                                      <span className="text-[14px] font-medium truncate">
                                        {tags.length > 0
                                          ? `#${tags[0]}` +
                                            (tags.length > 1
                                              ? ` +${tags.length - 1}`
                                              : "")
                                          : "+ 태그"}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                          <button
                            className="aspect-square rounded-lg border border-dashed border-[#2A2E36] flex flex-col items-center justify-center gap-1 hover:border-[#555A64] hover:bg-[#141518] transition-colors text-neutral-400"
                            onClick={openReferencePopup}
                          >
                            <Plus className="w-4 h-4" />
                            <span className="text-[14px]">추가</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 p-6 pt-0 bg-[#050505]">
                    <div className="flex flex-col gap-3">
                      {hasGeneratedImages ? (
                        hasUnsavedChanges ? (
                          <button 
                            onClick={handleGenerateImage}
                            className="np-primary-action w-full bg-brand-primary hover:bg-[#F0B43A] text-black font-medium py-4 rounded-xl shadow-[0_0_15px_rgba(224,161,46,0.2)] transition-all flex items-center justify-center gap-2 text-[15px]"
                          >
                            변경사항 적용 및 재생성 ✨
                          </button>
                        ) : (
                          <button 
                            onClick={() => setWorkflowStep("image-generation")}
                            className="w-full bg-[#141518] hover:bg-[#1C1E23] border border-[#2A2E36] text-white font-medium py-4 rounded-xl transition-all flex items-center justify-center gap-2 text-[15px]"
                          >
                            {hasReturnedFromGeneratedStep ? "이전으로 복귀" : "이미지 시안 확인"} ▶
                          </button>
                        )
                      ) : (
                        <button 
                          onClick={handleGenerateImage}
                          className="np-primary-action w-full bg-brand-primary hover:bg-[#F0B43A] text-black font-medium py-4 rounded-xl shadow-[0_0_15px_rgba(224,161,46,0.2)] transition-all flex items-center justify-center gap-2 text-[15px]"
                        >
                          작업 시작 <Sparkles className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col h-full bg-[#050505]">
                  <WorkflowSidebarHeader
                    title="전문가 설정"
                    action={
                      <button
                        onClick={() => setRightPanelMode("prompt")}
                        className="flex items-center gap-1 text-[14px] font-medium text-neutral-400 transition-colors hover:text-white"
                      >
                        <ChevronDown className="h-4 w-4 rotate-90" />
                        돌아가기
                      </button>
                    }
                  />

                  {/* Tabs */}
                  <div className="flex border-b border-[#1F2329] px-6 shrink-0 bg-[#050505]">
                    <button
                      onClick={() => setExpertTab("turnaround")}
                      className={`py-4 text-[14px] font-medium border-b-2 mr-6 transition-colors ${expertTab === "turnaround" ? "border-brand-primary text-brand-primary" : "border-transparent text-neutral-400 hover:text-white"}`}
                    >
                      턴어라운드 설정
                    </button>
                    <button
                      onClick={() => setExpertTab("modular")}
                      className={`py-4 text-[14px] font-medium border-b-2 mr-6 transition-colors ${expertTab === "modular" ? "border-brand-primary text-brand-primary" : "border-transparent text-neutral-400 hover:text-white"}`}
                    >
                      모듈화 설정
                    </button>
                  </div>

                  {/* Content Area - Scrollable */}
                  <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-[#050505]">
                    {expertTab === "turnaround" ? (
                      <div className="flex flex-col gap-8">
                        <div className="flex flex-col gap-3">
                          <div className="flex justify-between items-end">
                            <label className="text-[14px] font-medium text-neutral-100">
                              카메라 렌더링 앵글 (Count)
                            </label>
                            <span className="text-[14px] font-medium text-brand-primary">
                              8 views
                            </span>
                          </div>
                          <p className="text-[15px] text-neutral-300 leading-[1.6] mb-1">
                            생성될 3D 모델의 전후좌우 및 대각선 이미지를 추출할
                            앵글 수를 정합니다. 높을 수록 정교하지만 생성 시간이
                            늘어납니다.
                          </p>
                          <input
                            type="range"
                            min="4"
                            max="16"
                            step="2"
                            defaultValue="8"
                            className="w-full accent-brand-primary mt-2 bg-[#1A1C20] h-1.5 rounded-lg appearance-none outline-none"
                          />
                          <div className="flex justify-between text-[14px] text-neutral-400 mt-1 font-mono">
                            <span>4</span>
                            <span>16</span>
                          </div>
                        </div>

                        <div className="flex flex-col gap-3">
                          <label className="text-[14px] font-medium text-neutral-100">
                            토폴로지 최적화 단계 (Topology)
                          </label>
                          <p className="text-[15px] text-neutral-300 leading-[1.6] mb-2">
                            게임 엔진용(Low-Poly)부터 시네마틱용(High-Poly)까지 메쉬의 조밀도를 설정합니다.
                          </p>
                          <div className="grid grid-cols-3 gap-2">
                            <button className="bg-[#1A1C20] hover:bg-[#1F2329] border border-[#2A2E36] py-3 rounded-xl flex flex-col items-center gap-1 transition-colors">
                              <span className="text-[14px] font-medium text-neutral-200">
                                Low Poly
                              </span>
                              <span className="text-[14px] text-neutral-400">
                                모바일 / VR
                              </span>
                            </button>
                            <button className="bg-brand-primary/10 border border-brand-primary py-3 rounded-xl flex flex-col items-center gap-1 transition-colors">
                              <span className="text-[14px] font-medium text-brand-primary">
                                Mid Poly
                              </span>
                              <span className="text-[14px] text-brand-primary/70">
                                일반 PC / 콘솔
                              </span>
                            </button>
                            <button className="bg-[#1A1C20] hover:bg-[#1F2329] border border-[#2A2E36] py-3 rounded-xl flex flex-col items-center gap-1 transition-colors">
                              <span className="text-[14px] font-medium text-neutral-200">
                                High Poly
                              </span>
                              <span className="text-[14px] text-neutral-400">
                                시네마틱 / 랜더링
                              </span>
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-col gap-3">
                          <label className="text-[14px] font-medium text-neutral-100">
                            텍스처 해상도 (Resolution)
                          </label>
                          <select defaultValue="2048 x 2048 (2K)" className="w-full bg-[#1A1C20] border border-[#2A2E36] rounded-xl px-4 py-3.5 text-[14px] text-neutral-200 font-medium focus:outline-none focus:border-brand-primary">
                            <option>1024 x 1024 (1K)</option>
                            <option>2048 x 2048 (2K)</option>
                            <option>4096 x 4096 (4K)</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-8">
                        <div className="flex flex-col gap-3">
                          <div className="flex justify-between items-center">
                            <label className="text-[14px] font-medium text-neutral-100">
                              세그먼트 파츠 분할 (Auto-Segment)
                            </label>
                            <div className="w-10 h-6 bg-brand-primary rounded-full relative cursor-pointer shadow-[0_0_10px_rgba(224,161,46,0.3)]">
                              <div className="absolute right-1 top-1 w-4 h-4 bg-black rounded-full transition-all"></div>
                            </div>
                          </div>
                          <p className="text-[15px] text-neutral-300 leading-[1.6]">
                            단일 메쉬가 아닌 부위별(예: 문, 지붕, 창틀)로 독립된
                            폴리곤 파츠로 분할 생성합니다. 인게임 애니메이션 및
                            상호작용 적용 시 유리합니다.
                          </p>
                        </div>

                        <div className="flex flex-col gap-3">
                          <label className="text-[14px] font-medium text-neutral-100">
                            이음매 처리 강도 (Seam Tolerance)
                          </label>
                          <div className="flex items-center gap-4 bg-[#1A1C20] p-4 rounded-xl border border-[#2A2E36]">
                            <Minus className="w-4 h-4 text-neutral-400 cursor-pointer hover:text-white" />
                            <div className="flex-1 bg-black h-1.5 rounded-full overflow-hidden">
                              <div className="bg-brand-primary h-full w-[60%]"></div>
                            </div>
                            <Plus className="w-4 h-4 text-neutral-400 cursor-pointer hover:text-white" />
                          </div>
                        </div>

                        <div className="flex flex-col gap-3">
                          <label className="text-[14px] font-medium text-neutral-100">
                            바운딩 박스 생성 (Bounding Box)
                          </label>
                          <div className="flex items-center gap-3 mt-1">
                            <input
                              type="checkbox"
                              defaultChecked
                              className="w-4 h-4 accent-brand-primary bg-transparent border-[#2A2E36]"
                            />
                            <span className="text-[14px] text-neutral-300">
                              각 파츠별 개별 바운딩 박스 자동 계산
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              defaultChecked
                              className="w-4 h-4 accent-brand-primary bg-transparent border-[#2A2E36]"
                            />
                            <span className="text-[14px] text-neutral-300">
                              부모-자식(Parent-Child) 계층 구조 자동 생성
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Fixed Bottom Button */}
                  <div className="shrink-0 p-6 pt-5 bg-[#0A0B0D] border-t border-[#1F2329] z-10 shadow-[0_-10px_30px_rgba(0,0,0,0.4)]">
                    <button className="np-primary-action w-full bg-brand-primary hover:bg-[#F0B43A] text-black font-medium py-4 rounded-xl shadow-[0_0_15px_rgba(224,161,46,0.3)] transition-all flex items-center justify-center gap-2 text-[15px]">
                      최종 3D 모델링 생성 <span className="text-[20px]">🚀</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
            )) : (
              <div className="np-image-options flex h-[70dvh] w-full flex-shrink-0 flex-col overflow-hidden border-t border-[#1F2329] bg-[#050505] lg:h-full lg:w-[420px] lg:border-l lg:border-t-0 xl:w-[480px] 2xl:w-[550px]">
                <WorkflowSidebarHeader
                  title="이미지 생성 설정"
                  action={
                    selectedGridImage !== null ? (
                      <span className="rounded-md border border-brand-primary/30 bg-brand-primary/10 px-2.5 py-1 text-[14px] text-brand-primary">
                        시안 {selectedGridImage + 1} 선택
                      </span>
                    ) : null
                  }
                />
                <div className="flex-1 overflow-y-auto px-5 pt-5 pb-2 custom-scrollbar flex flex-col gap-5">
                  <section className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[16px] font-semibold leading-6 text-neutral-100">레퍼런스 세부 설정</h3>
                      <button type="button" onClick={() => setInfluence({})} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2A2E36] text-[14px] leading-6 text-neutral-400 hover:text-white hover:bg-[#141518]">
                        <RefreshCw className="h-3 w-3" /> 초기화
                      </button>
                    </div>
                    {selectedReferences.map((id, i) => {
                      const ref = getWorkflowReferenceAsset(id);
                      if (!ref) return null;
                      const strength = influence[id] ?? (i === 0 ? 1 : 0.8);
                      return (
                        <div key={id} className="flex items-center gap-3 rounded-xl border border-[#1F2329] bg-[#141518] p-2.5">
                          <img src={ref.image} alt="" className="h-14 w-14 rounded-lg object-cover" />
                          <div className="min-w-0 flex-1 text-[14px] leading-6 text-neutral-300">
                            <div className="flex items-center justify-between">
                              <span className="truncate">{ref.title}</span>
                              <button type="button" aria-label={ref.title+" 삭제"} onClick={() => removeReference(id)} className="p-1 hover:text-white"><X className="h-4 w-4" /></button>
                            </div>
                            <div className="flex items-center gap-3">
                              <input aria-label={ref.title+" 반영 정도"} type="range" min="0" max="1" step="0.05" value={strength}
                                onChange={e => setInfluence({ ...influence, [id]: Number(e.target.value) })}
                                className="min-w-0 flex-1 accent-[#E0A12E]" />
                              <span className="tabular-nums">{strength.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <button type="button" onClick={openReferencePopup} className="w-full py-3 rounded-xl border border-dashed border-[#2A2E36] hover:border-[#555A64] text-neutral-400 hover:text-white text-[14px] leading-6 flex items-center justify-center gap-2">
                      <Plus className="w-4 h-4" /> 레퍼런스 추가
                    </button>
                  </section>

                  <div className="w-full h-px bg-[#1F2329] my-0 shrink-0"></div>

                  {/* Prompt Summary Area */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15px] font-medium text-neutral-100">프롬프트</h3>
                      <button type="button" onClick={returnToPrompt} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2A2E36] text-[14px] text-neutral-400 hover:text-white hover:bg-[#141518] transition-colors">
                        편집
                      </button>
                    </div>

                    <div className="bg-[#141518] border border-[#2A2E36] rounded-xl p-4 flex flex-col gap-3 shadow-inner">
                      <p className={`whitespace-pre-wrap text-[15px] leading-[1.65] font-medium ${promptDraft.trim() ? "text-neutral-100" : "text-neutral-400"}`}>
                        {promptDraft.trim() || "작성한 프롬프트가 없습니다."}
                      </p>

                      <div className="flex items-center justify-end mt-2 pt-3 border-t border-[#1F2329]">
                        <span className="text-[14px] text-neutral-400">{promptDraft.length} / 1500</span>
                      </div>
                    </div>

                  </div>
                </div>

                {/* Next Step Area */}
                <div className="shrink-0 px-5 pb-5 pt-3 bg-[#050505]">
                  <div className="flex flex-col gap-3">
                    <h3 className="text-[15px] font-medium text-neutral-100 mb-1">다음 단계</h3>
                    
                    {/* Preprocessing Options */}
                    <div className="flex gap-2">
                      <button
                        disabled={!hasSelectedGeneratedImage}
                        aria-pressed={isTurnaroundSelected}
                        onClick={handleToggleTurnaround}
                        className={`flex-1 flex items-center justify-start px-4 py-3.5 rounded-xl border text-[14px] font-medium transition-colors ${!hasSelectedGeneratedImage ? "bg-[#08090B] border-[#1F2329] text-neutral-600 cursor-not-allowed" : isTurnaroundSelected ? "bg-[#141518] border-brand-primary text-brand-primary" : "bg-[#0A0B0D] border-[#2A2E36] text-neutral-400 hover:border-[#555A64] hover:text-white"}`}
                      >
                        <div className={`w-4 h-4 rounded-[4px] border shrink-0 mr-3 flex items-center justify-center transition-colors ${isTurnaroundSelected ? 'bg-brand-primary border-brand-primary' : hasSelectedGeneratedImage ? 'border-[#555A64]' : 'border-[#2A2E36]'}`}>
                          {isTurnaroundSelected && <Check className="w-3 h-3 text-black stroke-[3]" />}
                        </div>
                        <RefreshCw className="w-4 h-4 mr-2 shrink-0" />
                        <span className="flex-1 text-left">턴어라운드 제작</span>
                      </button>
                      <button
                        disabled={!hasSelectedGeneratedImage}
                        aria-pressed={isModularSelected}
                        onClick={handleToggleModular}
                        className={`flex-1 flex items-center justify-start px-4 py-3.5 rounded-xl border text-[14px] font-medium transition-colors ${!hasSelectedGeneratedImage ? "bg-[#08090B] border-[#1F2329] text-neutral-600 cursor-not-allowed" : isModularSelected ? "bg-[#141518] border-brand-primary text-brand-primary" : "bg-[#0A0B0D] border-[#2A2E36] text-neutral-400 hover:border-[#555A64] hover:text-white"}`}
                      >
                        <div className={`w-4 h-4 rounded-[4px] border shrink-0 mr-3 flex items-center justify-center transition-colors ${isModularSelected ? 'bg-brand-primary border-brand-primary' : hasSelectedGeneratedImage ? 'border-[#555A64]' : 'border-[#2A2E36]'}`}>
                          {isModularSelected && <Check className="w-3 h-3 text-black stroke-[3]" />}
                        </div>
                        <Puzzle className="w-4 h-4 mr-2 shrink-0" />
                        <span className="flex-1 text-left">이미지 모듈화</span>
                      </button>
                    </div>

                    {/* Final Actions */}
                    <div className="flex gap-2">
                      <button 
                        onClick={returnToPrompt} 
                        className="w-[30%] bg-[#0A0B0D] hover:bg-[#141518] border border-[#2A2E36] text-neutral-300 py-3.5 rounded-xl transition-colors flex items-center justify-center gap-1.5 text-[14px] font-medium"
                      >
                        <ChevronLeft className="w-4 h-4 text-neutral-400" /> 이전 단계
                      </button>
                      {(!isTurnaroundSelected && !isModularSelected) ? (
                        <button
                          disabled={!hasSelectedGeneratedImage}
                          onClick={handleDirectModeling}
                          className={`w-[70%] font-medium py-3.5 rounded-xl transition-all flex items-center justify-center gap-1.5 text-[14px] ${hasSelectedGeneratedImage ? "bg-brand-primary hover:bg-[#F0B43A] text-black shadow-[0_0_15px_rgba(224,161,46,0.3)]" : "bg-[#202126] text-neutral-500 cursor-not-allowed"}`}
                        >
                          {mobile?"프로젝트에 저장":"3D 모델링 생성"} <Box className="w-4 h-4" />
                        </button>
                      ) : (
                        <button 
                          disabled={!hasSelectedGeneratedImage}
                          onClick={handleRefineSelectedSettings}
                          className={`w-[70%] font-medium py-3.5 rounded-xl transition-all flex items-center justify-center gap-1.5 text-[14px] ${hasSelectedGeneratedImage ? "bg-brand-primary hover:bg-[#F0B43A] text-black shadow-[0_0_15px_rgba(224,161,46,0.3)]" : "bg-[#202126] text-neutral-500 cursor-not-allowed"}`}
                        >
                          {mobile ? (isTurnaroundSelected ? "턴어라운드 제작" : "자동 분리 시작") : "선택한 설정으로 정교화"} <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <AnimatePresence>
        {editingGeneratedImage !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={closeGeneratedImageEditor}
            className="fixed inset-0 z-[150] flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-5"
          >
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              onMouseDown={(event) => event.stopPropagation()}
              className="np-concept-editor flex max-h-[92dvh] w-full max-w-[1240px] flex-col overflow-hidden rounded-xl border border-[#2A2E36] bg-[#0A0B0D] shadow-[0_28px_80px_rgba(0,0,0,0.7)]"
            >
              <div className="flex items-center justify-between border-b border-[#1F2329] px-5 py-4">
                <div>
                  <p className="text-[14px] font-medium text-brand-primary">개별 시안 수정</p>
                  <h3 className="mt-0.5 text-[18px] font-medium text-white">시안 {editingGeneratedImage + 1}</h3>
                </div>
                <button
                  type="button"
                  onClick={closeGeneratedImageEditor}
                  className="rounded-md p-2 text-neutral-400 transition hover:bg-white/5 hover:text-white"
                  aria-label="시안 수정 닫기"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div
                className={`grid min-h-0 flex-1 overflow-hidden ${
                  editingGeneratedImageHistory.length > 1
                    ? "grid-cols-[minmax(0,1fr)_220px]"
                    : "grid-cols-1"
                }`}
              >
                <div className="min-h-0 overflow-y-auto p-5 custom-scrollbar">
                <div
                  ref={generatedImageSelectionRef}
                  onPointerDown={handleImageAreaPointerDown}
                  onPointerMove={handleImageAreaPointerMove}
                  onPointerUp={handleImageAreaPointerUp}
                  onPointerCancel={handleImageAreaPointerUp}
                  className={`relative aspect-[850/670] w-full md:aspect-auto md:h-[clamp(360px,55vh,620px)] touch-none overflow-hidden rounded-lg border bg-white ${
                    isImageAreaSelectionEnabled
                      ? "cursor-crosshair border-brand-primary"
                      : "border-[#2A2E36]"
                  }`}
                  style={{ backgroundColor: "#fff" }}
                >
                  <img
                    src={`${getGeneratedImageSource(editingGeneratedImage)}?edit=${generatedImageVersions[editingGeneratedImage] ?? 0}&slot=${editingGeneratedImage}`}
                    alt={`수정할 시안 ${editingGeneratedImage + 1}`}
                    draggable={false}
                    className="pointer-events-none h-full w-full select-none object-contain"
                  />

                  <div className="absolute left-4 top-4 z-20 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={regeneratingImageIndex === editingGeneratedImage}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => setIsImageAreaSelectionEnabled((current) => !current)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[14px] font-medium shadow-lg backdrop-blur-md transition ${
                        isImageAreaSelectionEnabled
                          ? "border-brand-primary bg-brand-primary text-black"
                          : "border-white/15 bg-black/65 text-white hover:bg-black/80"
                      }`}
                    >
                      <PenTool className="h-4 w-4" />
                      영역 선택
                    </button>
                  </div>

                  {isImageAreaSelectionEnabled && generatedImageSelectionDraft.length === 0 && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center">
                      <span className="rounded-full bg-black/70 px-3 py-1.5 text-[14px] text-white backdrop-blur">
                        수정할 영역의 경계를 따라 자유롭게 그려주세요
                      </span>
                    </div>
                  )}

                  {generatedImageSelectionDraft.length > 0 && (
                    <svg
                      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      {hasGeneratedImageSelection && !isDrawingImageArea ? (
                        <polygon
                          points={generatedImageSelectionDraft.map((point) => `${point.x},${point.y}`).join(" ")}
                          fill="rgba(224, 161, 46, 0.22)"
                          stroke="var(--color-brand-primary)"
                          strokeWidth="0.6"
                          strokeDasharray="1.5 1"
                          vectorEffect="non-scaling-stroke"
                        />
                      ) : (
                        <polyline
                          points={generatedImageSelectionDraft.map((point) => `${point.x},${point.y}`).join(" ")}
                          fill="none"
                          stroke="var(--color-brand-primary)"
                          strokeWidth="0.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                    </svg>
                  )}

                  {regeneratingImageIndex === editingGeneratedImage && (
                    <PolygonSkeleton className="z-30" label="새 버전 생성 중" />
                  )}
                </div>

                <div className="mt-5 min-w-0">
                  <label htmlFor="generated-image-edit-prompt" className="text-[15px] font-medium text-white">
                    수정할 내용
                  </label>
                  <textarea
                    id="generated-image-edit-prompt"
                    autoFocus
                    value={generatedImageEditDraft}
                    onChange={(event) => setGeneratedImageEditDraft(event.target.value)}
                    placeholder="예: 어깨 갑옷을 더 크게 하고 금속 스크래치를 강조해줘"
                    className="mt-2 h-24 w-full resize-none rounded-lg border border-[#343842] bg-[#111317] px-3.5 py-3 text-[14px] leading-6 text-white outline-none transition placeholder:text-neutral-500 focus:border-brand-primary"
                  />
                </div>
                </div>

                {editingGeneratedImageHistory.length > 1 && (
                  <aside className="min-h-0 overflow-y-auto border-l border-[#1F2329] bg-[#08090B] p-3 custom-scrollbar">
                    <div className="space-y-3">
                      {editingGeneratedImageHistory.map((version) => {
                        const isActive = activeEditingVersion === version.id;
                        return (
                          <button
                            key={version.id}
                            type="button"
                            disabled={regeneratingImageIndex === editingGeneratedImage}
                            onClick={() => handleSelectGeneratedImageVersion(version)}
                            aria-label={`${version.label} 선택`}
                            className={`group w-full overflow-hidden rounded-lg border transition ${
                              isActive
                                ? "border-brand-primary"
                                : "border-[#2A2E36] hover:border-[#555A64]"
                            }`}
                          >
                            <div
                              className="relative aspect-[4/3] overflow-hidden"
                              style={{ backgroundColor: "#fff" }}
                            >
                              <img
                                src={`${getGeneratedImageSource(editingGeneratedImage)}?edit=${version.id}&slot=${editingGeneratedImage}`}
                                alt={`${version.label} 이미지`}
                                className="h-full w-full object-contain"
                              />
                              {isActive && (
                                <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-primary text-black shadow-lg">
                                  <Check className="h-4 w-4 stroke-[3]" />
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

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#1F2329] px-4 py-3">
                <p className="text-[14px] text-neutral-500">
                  {hasGeneratedImageSelection ? "선택한 영역을 기준으로 수정합니다." : "영역을 선택하지 않으면 이미지 전체를 수정합니다."}
                </p>
                <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeGeneratedImageEditor}
                  className="rounded-lg border border-[#2A2E36] px-4 py-2.5 text-[14px] font-medium text-neutral-300 transition hover:bg-white/5 hover:text-white"
                >
                  {activeEditingVersion ? "수정 완료" : "닫기"}
                </button>
                <button
                  type="button"
                  disabled={!generatedImageEditDraft.trim() || regeneratingImageIndex !== null}
                  onClick={handleRegenerateGeneratedImage}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-[14px] font-medium transition ${
                    generatedImageEditDraft.trim() && regeneratingImageIndex === null
                      ? "bg-brand-primary text-black hover:bg-[#F0B43A]"
                      : "cursor-not-allowed bg-[#202126] text-neutral-500"
                  }`}
                >
                  {regeneratingImageIndex === editingGeneratedImage ? (
                    <LoadingIndicator tone="current" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  재생성
                </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Board Selection Modal */}
      {isBoardPopupOpen && (
        <div className="absolute inset-0 z-[100] flex bg-[#050505]/80 backdrop-blur-[2px] text-white font-sans antialiased items-center justify-center p-6">
          <div className="bg-[#050505] border border-[#2A2E36] rounded-xl flex flex-col w-[95vw] h-[90vh] shadow-[0_0_50px_rgba(0,0,0,0.8)] relative overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F2329] shrink-0 bg-[#0A0B0D]">
              <div>
                <p className="text-[14px] font-medium text-brand-primary">Board</p>
                <h3 className="text-[18px] font-medium text-white tracking-tight">보드에서 가져오기</h3>
              </div>

              <button
                onClick={() => setIsBoardPopupOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-[#1A1C23] rounded transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-hidden relative custom-scrollbar bg-bg-dark flex flex-col">
              <div className="shrink-0 bg-bg-dark px-6 pt-6 pb-0">
                <div className="flex w-fit items-center gap-1 rounded-lg border border-[#2A2E36] bg-[#111215] p-1">
                  <button
                    onClick={() => setBoardPopupView("notes")}
                    className={`flex items-center gap-2 rounded-md px-4 py-2 text-[14px] font-medium transition ${boardPopupView === "notes" ? "bg-brand-primary text-[#050505]" : "text-neutral-400 hover:bg-[#1A1C23] hover:text-white"}`}
                  >
                    <FileText className="w-4 h-4" />
                    노트 {boardSelectedNotes.length > 0 ? boardSelectedNotes.length : ""}
                  </button>
                  <button
                    onClick={() => setBoardPopupView("references")}
                    className={`flex items-center gap-2 rounded-md px-4 py-2 text-[14px] font-medium transition ${boardPopupView === "references" ? "bg-brand-primary text-[#050505]" : "text-neutral-400 hover:bg-[#1A1C23] hover:text-white"}`}
                  >
                    <ImageIcon className="w-4 h-4" />
                    레퍼런스 {boardSelectedReferences.length > 0 ? boardSelectedReferences.length : ""}
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                {boardPopupView === "notes" ? (
                  <NotesPage workflowOnly workflowSelection={boardSelectedNotes}
                    onNavigate={() => {}}
                    isPopup={true}
                    hideSidebar
                    hideSelectionActionBar
                    onSelectionChange={setBoardSelectedNotes}
                    onAcceptSelection={(noteIds) => {
                      const nextNotes = Array.from(new Set([...stagedNotes, ...noteIds]));
                      if (activeProject === null) {
                        setStagedNotes(nextNotes);
                      } else {
                        appendPromptFromNotes(noteIds);
                      }
                      setIsBoardPopupOpen(false);
                    }}
                  />
                ) : (
                  <ReferencePage workflowOnly workflowSelection={boardSelectedReferences}
                    favorites={[]}
                    toggleFavorite={() => {}}
                    onNavigate={() => {}}
                    isPopup={true}
                    hideSidebar
                    hideSelectionActionBar
                    onSelectionChange={setBoardSelectedReferences}
                    onAcceptSelection={(selectedIds) => {
                      if (activeProject !== null) {
                        addReferences(selectedIds);
                      } else {
                        setStagedReferences(Array.from(new Set([...stagedReferences, ...selectedIds])));
                      }
                      setIsBoardPopupOpen(false);
                    }}
                  />
                )}
              </div>
            </div>
            {boardSelectedNotes.length + boardSelectedReferences.length > 0 && (
              <div className="flex shrink-0 items-center justify-end gap-4 border-t border-[#2A2E36] bg-[#111317] px-4 py-3 sm:px-5">
                  <div className="hidden min-w-0 items-center justify-center gap-3 text-[14px] font-medium text-neutral-300 sm:flex">
                    {boardSelectedNotes.length > 0 && (
                      <span className="rounded-full border border-[#60A5FA]/30 bg-[#60A5FA]/10 px-2.5 py-1 text-[#60A5FA]">
                        노트 {boardSelectedNotes.length}개
                      </span>
                    )}
                    {boardSelectedReferences.length > 0 && (
                      <span className="rounded-full border border-[#4ADE80]/30 bg-[#4ADE80]/10 px-2.5 py-1 text-[#4ADE80]">
                        레퍼런스 {boardSelectedReferences.length}개
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      const nextNotes = Array.from(new Set([...stagedNotes, ...boardSelectedNotes]));
                      const nextReferences = Array.from(new Set([...stagedReferences, ...boardSelectedReferences]));

                      if (activeProject === null) {
                        setBoardSelectedNotes([]);
                        setBoardSelectedReferences([]);
                        setIsBoardPopupOpen(false);
                        handleStartProjectWithAssets(nextNotes, nextReferences);
                        return;
                      }

                      if (boardSelectedNotes.length > 0) {
                        appendPromptFromNotes(boardSelectedNotes);
                      }
                      if (boardSelectedReferences.length > 0) {
                        addReferences(boardSelectedReferences, boardSelectedNotes.length === 0);
                      }
                      setBoardSelectedNotes([]);
                      setBoardSelectedReferences([]);
                      setIsBoardPopupOpen(false);
                    }}
                    className="np-primary-action flex min-h-11 w-full items-center justify-center rounded-lg bg-brand-primary px-4 py-2 text-[14px] font-medium text-[#050505] transition hover:bg-[#F0B43A] sm:w-auto"
                  >
                    <span className="sm:hidden">
                      {boardSelectedNotes.length + boardSelectedReferences.length}개 가져오기
                    </span>
                    <span className="hidden sm:inline">가져오기</span>
                  </button>
              </div>
            )}
          </div>
        </div>
      )}
      {isProjectPopupOpen && (
        <ProjectResumeDialog onClose={() => setIsProjectPopupOpen(false)} onSelect={handleResumeProject} />
      )}

      {/* New Project Modal */}
      <NewProjectModal
        isOpen={isNewProjectModalOpen}
        onClose={() => setIsNewProjectModalOpen(false)}
        studioWorkflow
        onCreate={() => {
          setIsNewProjectModalOpen(false);
          handleStartEmptyProject();
        }}
      />
    </div>
  );
}
