import { responsiveImage } from "../responsiveImage";
import ProjectViewer, { projectModelId } from "./ProjectViewer";
import { DraftCard } from "./DemoTools";
import { isOrcProject, restoreProjectStage, useMobileMode } from "../demoMode";
import { studioCharacter, studioImageId, studioProjectId } from "../studioCharacters";
import { studioModelRows } from "../studioModelInfo";
import { getResumeTarget, type ResumedProject } from "../projectResume";
import type { TurnaroundModuleSession } from "../turnaroundModuleSession";
import { openPublication, projectPublication, usePublication } from "../publication";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Box,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Copy,
  Download,
  FolderInput,
  FolderOpen,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  MoreHorizontal,
  Paintbrush,
  Palette,
  PenLine,
  Pin,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import NewProjectModal, { projectLinkImages } from "./NewProjectModal";
import { PROJECT_STORAGE_KEY } from "../workflowState";
import { readJSON, useStoredState, writeJSON } from "../localStore";
import { PROJECT_FOLDERS_KEY, STARTER_FOLDERS, deleteProjectFolder, filterProjectsByFolder, initialFolderLayout, moveProjects, type ProjectFolder } from "../projectFolders";
import { ProjectFolderControls, ProjectFolderDialog, type FolderAction, type FolderChange } from "./ProjectFolderControls";

interface ProjectPageProps {
  onNavigate?: (page: string) => void;
  selectedProjectId?: number;
  onResumeProject?: (project: ResumedProject | null) => void;
  onViewProduct?: (id: number) => void;
}

export type Project = {
  id: number;
  name: string;
  description: string;
  status: string;
  statusColor: string;
  date: string;
  image?: string;
  listImage?: string;
  tags: string[];
  linkedNoteIds?: number[];
  linkedReferenceIds?: number[];
  viewerImages?: string[];
  referenceImages?: string[];
  pinned?: boolean;
  folderId?: string;
  polygonCount?: number;
  sourceWorkId?: string;
  selectedGridImage?: number;
  selectedModuleSetId?: string;
  moduleSession?: TurnaroundModuleSession;
  promptSession?: object;
  workflowAssets?: {
    renderImage?: string;
    renderPrompt?: string;
    sourceImages: string[];
    moduleSetImages: string[];
    finalModelImage: string;
  };
};

const DELETED_PROJECTS_STORAGE_KEY = "neopoly_deleted_project_ids";

const COLORS = {
  gold: "var(--color-brand-primary)",
  blue: "#4C88D9",
  green: "#6FAF52",
  purple: "#A36BFF",
  teal: "#2DD4BF",
  dim: "#8A8F98",
};

export const DEFAULT_PROJECTS: Project[] = [
  {
    id: 1,
    name: "\uc5d8\ud504 \uad81\uc218",
    description: "\uc232 \ubc30\uacbd\uc758 \ud310\ud0c0\uc9c0 \uc5d8\ud504 \uad81\uc218 \uce90\ub9ad\ud130 \uc791\uc5c5\uc785\ub2c8\ub2e4. \ud3ec\uc988 \uc774\ubbf8\uc9c0, \ud134\uc5b4\ub77c\uc6b4\ub4dc, \uc640\uc774\uc5b4 \ucc38\uace0 \uc774\ubbf8\uc9c0\ub97c \uae30\ubc18\uc73c\ub85c \ubaa8\ub378\ub9c1 \ub2e8\uacc4\ub97c \uc815\ub9ac\ud569\ub2c8\ub2e4.",
    status: "Modeling",
    statusColor: COLORS.green,
    date: "2024.05.20",
    image: "/images/Discover_in_elf01.png",
    viewerImages: ["/images/Discover_in_elf01.png", "/images/Discover_in_elf02.png", "/images/Discover_in_elf03.png", "/images/Discover_in_elf04.png"],
    referenceImages: ["/images/elf_re/elf_re01.jpg", "/images/elf_re/elf_re02.jpeg", "/images/elf_re/elf_re03.jpeg", "/images/elf_re/elf_re04.jpg", "/images/elf_re/elf_re05.jpg"],
    tags: ["#\uc5d8\ud504", "#\uad81\uc218", "#\uce90\ub9ad\ud130", "#\ud310\ud0c0\uc9c0"],
  },
  {
    id: 2,
    name: "\uc624\ud06c",
    description: "\uac15\ud55c \uccb4\ud615\uacfc \uc7a5\ube44 \ubaa8\ub4c8\uc744 \uac00\uc9c4 \uc624\ud06c \uc804\uc0ac \ud504\ub85c\uc81d\ud2b8\uc785\ub2c8\ub2e4. \uc774\ubbf8\uc9c0 \uc0dd\uc131, \ud134\uc5b4\ub77c\uc6b4\ub4dc, \ubaa8\ub4c8\ud654, 3D \ubaa8\ub378\ub9c1 \ud6c4\uc791\uc5c5\uae4c\uc9c0 \uc5f0\uacb0\ud569\ub2c8\ub2e4.",
    status: "Modeling",
    statusColor: COLORS.green,
    date: "2024.05.19",
    image: "/images/Discover_in_orc01.png",
    viewerImages: ["/images/Discover_in_orc01.png", "/images/Discover_in_orc02.png", "/images/Discover_in_orc03.png", "/images/Discover_in_orc04.png", "/images/Discover_in_orc05.png"],
    referenceImages: ["/images/orc_re/orc_re01.png", "/images/orc_re/orc_re02.jpg", "/images/orc_re/orc_re03.jpg", "/images/orc_re/orc_re04.jpg"],
    tags: ["#\uc624\ud06c", "#\uc804\uc0ac", "#\ubaa8\ub4c8\ud654", "#3D\ubaa8\ub378\ub9c1"],
  },
  {
    id: 3,
    name: "\uc640\uc774\ubc88",
    description: "\uac70\ub300\ud55c \ub0a0\uac1c\uc640 \uae34 \uaf2c\ub9ac \uc2e4\ub8e8\uc5e3\uc744 \uac00\uc9c4 \uc640\uc774\ubc88 \ud06c\ub9ac\ucc98 \ubaa8\ub378\ub9c1 \ud504\ub85c\uc81d\ud2b8\uc785\ub2c8\ub2e4. \ube44\ud589 \ud3ec\uc988\uc640 \uad6c\uc870 \ucc38\uace0 \uc774\ubbf8\uc9c0\ub97c \ud568\uaed8 \ud655\uc778\ud569\ub2c8\ub2e4.",
    status: "Turnaround",
    statusColor: COLORS.purple,
    date: "2024.05.18",
    image: "/images/Discover_in_Wyvern01.png",
    viewerImages: ["/images/Discover_in_Wyvern01.png", "/images/Discover_in_Wyvern02.png", "/images/Discover_in_Wyvern03.png", "/images/Discover_in_Wyvern04.png"],
    referenceImages: ["/images/wyvern_re/wyvern_re01.jpg", "/images/wyvern_re/wyvern_re02.jpg", "/images/wyvern_re/wyvern_re023.png"],
    tags: ["#\uc640\uc774\ubc88", "#\ud06c\ub9ac\ucc98", "#\ub0a0\uac1c", "#PBR"],
  },
  {
    id: 4,
    name: "\uacf5\ub8e1",
    description: "\ud0d1\uc2b9 \uc7a5\ube44\uc640 \uc9d0\uc744 \uc5b9\uc740 \ud310\ud0c0\uc9c0 \uacf5\ub8e1 \ud504\ub85c\uc81d\ud2b8\uc785\ub2c8\ub2e4. \uc0dd\ubb3c \ud615\ud0dc\uc640 \uc7a5\ube44 \uad6c\uc870\ub97c \ud568\uaed8 \uac80\ud1a0\ud558\ub294 \uc791\uc5c5\uc785\ub2c8\ub2e4.",
    status: "Concept",
    statusColor: COLORS.teal,
    date: "2024.05.17",
    image: "/images/Discover_in_Dinosaur01.png",
    viewerImages: ["/images/Discover_in_Dinosaur01.png", "/images/Discover_in_Dinosaur02.png", "/images/Discover_in_Dinosaur03.png", "/images/Discover_in_Dinosaur04.png"],
    referenceImages: ["/images/Dino_re/Dino_re01.jpg", "/images/Dino_re/Dino_re02.jpg", "/images/Dino_re/Dino_re03.jpg", "/images/Dino_re/Dino_re04.jpg"],
    tags: ["#\uacf5\ub8e1", "#\ud0c8\uac83", "#\uc7a5\ube44", "#\ud310\ud0c0\uc9c0"],
  },
  {
    id: 5,
    name: "\uc2a4\ud2b8\ub9bf \ud328\uc158",
    description: "\uc2a4\ud2b8\ub9bf \uc2a4\ud3ec\uce20\uc6e8\uc5b4\uc640 \ub18d\uad6c \ubb34\ub4dc\ub97c \uae30\ubc18\uc73c\ub85c \ud55c \uce90\ub9ad\ud130 \ud504\ub85c\uc81d\ud2b8\uc785\ub2c8\ub2e4. \uc758\uc0c1 \uc2e4\ub8e8\uc5e3\uacfc \ud3ec\uc988 \ub808\ud37c\ub7f0\uc2a4\ub97c \uc911\uc2ec\uc73c\ub85c \uc815\ub9ac\ud569\ub2c8\ub2e4.",
    status: "Modeling",
    statusColor: COLORS.blue,
    date: "2024.05.16",
    image: "/images/Discover_in_Street01.png",
    viewerImages: ["/images/Discover_in_Street01.png", "/images/Discover_in_Street02.png", "/images/Discover_in_Street03.png", "/images/Discover_in_Street04.png"],
    referenceImages: ["/images/street_re/Street_re01.jpg", "/images/street_re/Street_re02.jpg", "/images/street_re/Street_re03.jpg"],
    tags: ["#\uc2a4\ud2b8\ub9bf", "#\ud328\uc158", "#\uc2a4\ud3ec\uce20", "#\uce90\ub9ad\ud130"],
  },
  {
    id: 6,
    name: "\ucf54\ubfd4\uc18c",
    description: "\ubb34\uac70\uc6b4 \uac11\uc637\uacfc \uc804\ud22c \ub3c4\ub07c\ub97c \ub4e0 \ucf54\ubfd4\uc18c \uc804\uc0ac \ud504\ub85c\uc81d\ud2b8\uc785\ub2c8\ub2e4. \uce90\ub9ad\ud130 \ud615\ud0dc\uc640 \uc7a5\ube44 \ud30c\uce20\ub97c \ub2e8\uacc4\ubcc4\ub85c \ud655\uc778\ud569\ub2c8\ub2e4.",
    status: "Turnaround",
    statusColor: COLORS.purple,
    date: "2024.05.15",
    image: "/images/Discover_in_Rhino01.png",
    viewerImages: ["/images/Discover_in_Rhino01.png", "/images/Discover_in_Rhino02.png", "/images/Discover_in_Rhino03.png", "/images/Discover_in_Rhino04.png", "/images/Discover_in_Rhino05.png"],
    referenceImages: ["/images/Rhino_re/Rhino_re01.jpg", "/images/Rhino_re/Rhino_re02.jpg", "/images/Rhino_re/Rhino_re03.jpg", "/images/Rhino_re/Rhino_re04.jpg"],
    tags: ["#\ucf54\ubfd4\uc18c", "#\uc804\uc0ac", "#\uac11\uc637", "#\ud06c\ub9ac\ucc98"],
  },
  {
    id: 7,
    name: "\ud3ec\uc2a4\ucf54 \ud654\uc774\ud2b8",
    description: "\ud654\uc774\ud2b8 \ud1a4\uc758 \uc0b0\uc5c5 \uc124\ube44\uc640 \uae30\uc5c5\ud615 3D \uc5d0\uc14b\uc744 \uc815\ub9ac\ud55c \ud3ec\uc2a4\ucf54 \ud504\ub85c\uc81d\ud2b8\uc785\ub2c8\ub2e4. \uc870\uc120, \uc124\ube44, \uac74\ucd95 \ubaa8\ub4c8 \uc774\ubbf8\uc9c0\ub97c \ud568\uaed8 \ud655\uc778\ud569\ub2c8\ub2e4.",
    status: "Art",
    statusColor: COLORS.dim,
    date: "2024.05.14",
    image: "/images/work_%207.png",
    listImage: "/images/work_%207.png",
    viewerImages: ["/images/Discover_in_Posco101.png", "/images/Discover_in_Posco102.png", "/images/Discover_in_Posco103.png", "/images/Discover_in_Posco104.png", "/images/Discover_in_Posco105.png", "/images/Discover_in_Posco106.png", "/images/Discover_in_Posco107.png", "/images/Discover_in_Posco108.png", "/images/Discover_in_Posco109.png", "/images/Discover_in_Posco110.png", "/images/Discover_in_Posco111.png"],
    referenceImages: ["/images/posco01_re/posco01_re01.png", "/images/posco01_re/posco01_re02.png", "/images/posco01_re/posco01_re03.png", "/images/posco01_re/posco01_re04.png", "/images/posco01_re/posco01_re05.png", "/images/posco01_re/posco01_re06.png", "/images/posco01_re/posco01_re07.png"],
    tags: ["#\ud3ec\uc2a4\ucf54", "#\ud654\uc774\ud2b8", "#\uc0b0\uc5c5", "#3D\uc5d0\uc14b"],
  },
  {
    id: 8,
    name: "\ud3ec\uc2a4\ucf54 \ube14\ub8e8",
    description: "\ube14\ub8e8 \ud1a4\uc758 \ucca0\uace8 \uad6c\uc870\ubb3c\uacfc \uac74\ucd95 \ubaa8\ub4c8\uc744 \uc911\uc2ec\uc73c\ub85c \uad6c\uc131\ud55c \ud3ec\uc2a4\ucf54 \ud504\ub85c\uc81d\ud2b8\uc785\ub2c8\ub2e4. \uc0b0\uc5c5 \uc2dc\ubbac\ub808\uc774\uc158\uc6a9 \uc5d0\uc14b \uad6c\uc131\uc744 \ud655\uc778\ud569\ub2c8\ub2e4.",
    status: "Art",
    statusColor: COLORS.dim,
    date: "2024.05.13",
    image: "/images/work_%208.png",
    listImage: "/images/work_%208.png",
    viewerImages: ["/images/Discover_in_Posco201.png", "/images/Discover_in_Posco202.png", "/images/Discover_in_Posco203.png", "/images/Discover_in_Posco204.png", "/images/Discover_in_Posco205.png", "/images/Discover_in_Posco206.png", "/images/Discover_in_Posco207.png", "/images/Discover_in_Posco208.png", "/images/Discover_in_Posco209.png", "/images/Discover_in_Posco210.png", "/images/Discover_in_Posco211.png"],
    referenceImages: ["/images/posco02_re/posco02_re01.png", "/images/posco02_re/posco02_re02.png", "/images/posco02_re/posco02_re03.png", "/images/posco02_re/posco02_re04.png", "/images/posco02_re/posco02_re05.png", "/images/posco02_re/posco02_re06.png", "/images/posco02_re/posco02_re07.png"],
    tags: ["#\ud3ec\uc2a4\ucf54", "#\ube14\ub8e8", "#\ucca0\uace8", "#\uac74\ucd95\ubaa8\ub4c8"],
  },
];

const WORKFLOW_STEPS = [
  { title: "Concept", icon: ImageIcon, page: "full_workflow" },
  { title: "Image Gen", icon: Sparkles, page: "full_workflow" },
  { title: "Turnaround", icon: RotateCcw, page: "turnaround" },
  { title: "Modular", icon: Grid3X3, page: "turnaround" },
  { title: "Modeling", icon: Box, page: "modeling_generation" },
  { title: "Polish", icon: Sparkles, page: "modeling_generation" },
  { title: "Remesh", icon: Layers, page: "modeling_generation" },
  { title: "Texture", icon: Paintbrush, page: "modeling_generation" },
  { title: "Material", icon: Palette, page: "modeling_generation" },
  { title: "Finish", icon: CheckCircle2, page: "modeling_generation" },
];

function today() {
  return new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function mergeProjects(saved: Project[], deletedIds: number[]) {
  const deleted = new Set(deletedIds);
  const defaults = DEFAULT_PROJECTS.filter(p => !deleted.has(p.id))
    .map(p => ({ ...p, ...saved.find(item => item.id === p.id) }));
  const local = saved.filter(p => !deleted.has(p.id) && !DEFAULT_PROJECTS.some(d => d.id === p.id));
  return local.length || defaults.length ? [...local, ...defaults] : DEFAULT_PROJECTS;
}

export function loadProjects() {
  return mergeProjects(readJSON<Project[]>(PROJECT_STORAGE_KEY, []), readJSON<number[]>(DELETED_PROJECTS_STORAGE_KEY, []));
}

function ProjectChannelBadge({ listing }: { listing: ReturnType<typeof projectPublication> }) {
  if (!listing) return null;
  const art = listing.channel === "art";
  const reviewing = listing.state === "review";
  return (
    <span
      className={`np-project-channel inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[12px] font-medium leading-[18px] ${
        art ? "np-product-category-art bg-[#4C88D9]/15" : "np-product-category-market bg-brand-primary/15"
      }`}
    >
      {reviewing && <Clock3 size={12} aria-hidden="true" />}
      {art ? "아트" : "마켓"}{reviewing && " 심사 중"}
    </span>
  );
}

function StatusDot({ color }: { color: string }) {
  return (
    <span
      className="inline-block h-1.5 w-1.5 rounded-full"
      style={{ backgroundColor: color }}
    />
  );
}

function EmptyProjectImage({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex h-full w-full items-center justify-center border border-dashed border-[#2A2E36] bg-[#08090B] ${
        compact ? "text-[14px]" : "text-[14px]"
      } text-neutral-500`}
    >
      <div className="flex flex-col items-center gap-2">
        <ImageIcon className={compact ? "h-4 w-4" : "h-6 w-6"} />
        <span>이미지 없음</span>
      </div>
    </div>
  );
}

export default function ProjectPage({
  onNavigate,
  selectedProjectId,
  onResumeProject,
  onViewProduct,
}: ProjectPageProps) {
  const mobile = useMobileMode();
  const publication = usePublication();
  const [savedProjects, storeProjects] = useStoredState<Project[]>(PROJECT_STORAGE_KEY, []);
  const [deletedIds, storeDeleted] = useStoredState<number[]>(DELETED_PROJECTS_STORAGE_KEY, []);
  const [storedFolders, storeFolders] = useStoredState<ProjectFolder[] | null>(PROJECT_FOLDERS_KEY, null);
  const folders = Array.isArray(storedFolders) ? storedFolders : STARTER_FOLDERS;
  const projects = useMemo(() => {
    const list = mergeProjects(savedProjects, deletedIds);
    return storedFolders === null ? initialFolderLayout(list) : list;
  }, [savedProjects, deletedIds, storedFolders]);
  const [folderAction, setFolderAction] = useState<FolderAction | null>(null);
  const [chosenId, setActiveProject] = useState(() => selectedProjectId ?? readJSON("neopoly_selected_project_id", 0));
  const [filter, setFilter] = useState(() => {
    if (selectedProjectId !== undefined) return "all";
    const last = readJSON<string>("neopoly_selected_project_folder", "all");
    // A newly saved workflow can set a different project while this page is closed.
    return filterProjectsByFolder(projects, last, folders).some(p => p.id === chosenId) ? last : "all";
  });
  const current = folders.some(f => f.id === filter) || filter === "unfiled" ? filter : "all";
  const currentFolder = folders.find(f => f.id === current);
  const orderedProjects = useMemo(
    () => filterProjectsByFolder(projects, current, folders)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))),
    [projects, current, folders],
  );
  const activeProjData = orderedProjects.find(p => p.id === chosenId) ?? orderedProjects[0] ?? projects[0];
  const activeProject = activeProjData.id;
  const setProjects = (update: (previous: Project[]) => Project[]) =>
    storeProjects(previous => update(mergeProjects(previous, deletedIds)));

  const [infoTab, setInfoTab] = useState<"modeling" | "texture" | "rigging">(
    "modeling",
  );
  const [referencePreviewImage, setReferencePreviewImage] = useState<string | null>(null);
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [toast, setToast] = useState("");
  const [openProjectMenuId, setOpenProjectMenuId] = useState<number | null>(null);
  const [pendingDeleteProjectId, setPendingDeleteProjectId] = useState<number | null>(null);
  const boardScrollRef = useRef<HTMLDivElement>(null);
  const selectedProjectTab = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const tab = selectedProjectTab.current;
    const strip = tab?.parentElement;
    if (!tab || !strip) return;
    // Keep the selected channel clear of the right-hand scroll hint.
    const observer = new ResizeObserver(() => {
      if (!strip.clientWidth) return;
      const left = tab.offsetLeft - strip.scrollLeft;
      const available = strip.clientWidth - parseFloat(getComputedStyle(strip).paddingRight);
      if (left < 0 || left + tab.offsetWidth > available) {
        strip.scrollLeft = tab.offsetLeft - (available - tab.offsetWidth) / 2;
      }
    });
    observer.observe(tab);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [activeProject, current, orderedProjects.length]);

  useEffect(() => {
    // Persist the initial layout once for existing saves as well as new libraries.
    // An empty folder list is an intentional user choice on later visits.
    if (storedFolders === null && storeProjects(projects)) storeFolders(STARTER_FOLDERS);
  }, [projects, storedFolders, storeProjects, storeFolders]);

  useEffect(() => {
    if (!orderedProjects.length) return;
    writeJSON("neopoly_selected_project_id", activeProject);
    writeJSON("neopoly_selected_project_folder", current);
  }, [activeProject, current, orderedProjects.length]);

  useEffect(() => {
    setReferencePreviewImage(null);
    setRenaming(false);
  }, [activeProject]);

  useEffect(() => {
    if (selectedProjectId !== undefined) {
      setFilter("all");
      setActiveProject(selectedProjectId);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (openProjectMenuId === null) return;

    const closeMenu = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-project-context]")) return;
      setOpenProjectMenuId(null);
    };
    const closeMenuWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenProjectMenuId(null);
    };

    document.addEventListener("pointerdown", closeMenu);
    document.addEventListener("keydown", closeMenuWithEscape);
    return () => {
      document.removeEventListener("pointerdown", closeMenu);
      document.removeEventListener("keydown", closeMenuWithEscape);
    };
  }, [openProjectMenuId]);

  const selectFolder = (id: string, preferredId = activeProject, list = projects, available = folders) => {
    const entries = filterProjectsByFolder(list, id, available);
    const preferred = entries.find(p => p.id === preferredId) ?? entries.find(p => p.pinned) ?? entries[0];
    if (preferred) setActiveProject(preferred.id);
    setFilter(id);
    setOpenProjectMenuId(null);
  };

  const saveFolder = (change: FolderChange): boolean => {
    if (change.type === "delete") {
      const result = deleteProjectFolder(folders, projects, change.id);
      if (!storeProjects(result.projects)) return false;
      if (!storeFolders(result.folders)) {
        storeProjects(projects);
        return false;
      }
      if (current === change.id) selectFolder("unfiled", activeProject, result.projects, result.folders);
      setToast("폴더를 삭제했습니다. 프로젝트는 미분류에 남아 있어요.");
      return true;
    }
    if (change.type === "rename") {
      if (!storeFolders(folders.map(f => f.id === change.id ? { ...f, name: change.name } : f))) return false;
      setToast("폴더 이름을 변경했습니다.");
      return true;
    }
    const id = change.type === "create" ? `group-${Date.now()}` : change.id;
    const next = change.type === "create" ? [...folders, {id, name: change.name}] : folders;
    if (id !== "unfiled" && !next.some(f => f.id === id)) return false;
    if (change.type === "create" && !storeFolders(next)) return false;
    const moved = moveProjects(projects, change.ids, id);
    if (change.ids.length && !storeProjects(moved)) {
      if (change.type === "create") storeFolders(folders);
      return false;
    }
    selectFolder(id, change.ids.includes(activeProject) ? activeProject : change.ids[0], moved, next);
    setToast(change.type === "create" ? "새 폴더를 만들었습니다." : `프로젝트 ${change.ids.length}개를 이동했습니다.`);
    return true;
  };

  const folderControls = { projects, folders, current, select: (id: string) => selectFolder(id), open: setFolderAction };
  const studioId = studioProjectId(activeProjData);
  const canPublish = isOrcProject(activeProjData);
  const activeStep = activeProjData.status === "Completed" ? "Finish" : activeProjData.status;
  const viewId = projectModelId(activeProjData);
  const listing = projectPublication(activeProject, publication);
  const resume = (stage: string) => {
    const target = getResumeTarget(stage);
    if (!studioId || (mobile && target.page === "modeling_generation")) return;
    restoreProjectStage(activeProjData, stage);
    onResumeProject?.({
      id: activeProjData.id, name: activeProjData.name, studioId, hasOwnResults: true,
      modelingStep: target.page === "modeling_generation" ? target.step : "generate",
    });
    onNavigate?.(target.page);
  };
  const pendingDeleteProject = projects.find(
    (project) => project.id === pendingDeleteProjectId,
  );

  const linkedImages = projectLinkImages(activeProjData.linkedNoteIds, activeProjData.linkedReferenceIds);

  const thumbs = useMemo(() => {
    const sources = [activeProjData.image, ...(activeProjData.viewerImages ?? [])];
    return [...new Set(sources.filter((src): src is string => !!src))];
  }, [activeProjData]);

  const projectReferenceImages = activeProjData.referenceImages || [];
  const boardImages = projectReferenceImages.length > 0 ? projectReferenceImages : linkedImages.length > 0 ? linkedImages : thumbs;

  const handleCreateProject = (
    name: string,
    template?: string | null,
    description?: string,
    links?: { noteIds: number[]; referenceIds: number[] },
  ) => {
    const linked = projectLinkImages(links?.noteIds, links?.referenceIds);
    const source = studioImageId(linked[0]);
    const next: Project = {
      id: Date.now(),
      folderId: currentFolder?.id,
      name,
      description: description || "새 제작 워크플로우를 시작했습니다.",
      status: template === "blank" ? "Concept" : "Image Gen",
      statusColor: template === "prop" ? COLORS.purple : COLORS.gold,
      date: today(),
      image: linked[0] ?? "",
      referenceImages: linked,
      sourceWorkId: source ? studioCharacter(source).sourceWorkId : undefined,
      linkedNoteIds: links?.noteIds || [],
      linkedReferenceIds: links?.referenceIds || [],
      tags:
        template === "prop"
          ? ["#프롭", "#모듈", "#레퍼런스"]
          : template === "blank"
            ? ["#컨셉", "#아이디어"]
            : ["#캐릭터", "#워크플로우", "#모델링"],
    };
    if (!setProjects((prev) => [next, ...prev])) return;
    setActiveProject(next.id);
    setToast("새 프로젝트가 추가되었습니다.");
  };

  const commitRename = () => {
    const nextName = draftName.trim();
    if (!nextName) {
      setRenaming(false);
      return;
    }
    setProjects((prev) =>
      prev.map((project) =>
        project.id === activeProject ? { ...project, name: nextName } : project,
      ),
    );
    setRenaming(false);
    setToast("프로젝트 이름을 저장했습니다.");
  };

  const addTag = () => {
    const value = window.prompt("추가할 태그를 입력하세요.");
    if (!value?.trim()) return;
    const tag = value.trim().startsWith("#") ? value.trim() : `#${value.trim()}`;
    setProjects((prev) =>
      prev.map((project) =>
        project.id === activeProject && !project.tags.includes(tag)
          ? { ...project, tags: [...project.tags, tag] }
          : project,
      ),
    );
    setToast("태그를 추가했습니다.");
  };

  const toggleProjectPin = (projectId: number) => {
    const project = projects.find((item) => item.id === projectId);
    if (!project) return;

    setProjects((current) =>
      current.map((item) =>
        item.id === projectId ? { ...item, pinned: !item.pinned } : item,
      ),
    );
    setOpenProjectMenuId(null);
    setToast(project.pinned ? "상단 고정을 해제했습니다." : "프로젝트를 상단에 고정했습니다.");
  };

  const deleteProject = (projectId: number) => {
    if (projects.length <= 1) {
      setPendingDeleteProjectId(null);
      setToast("마지막 프로젝트는 삭제할 수 없습니다.");
      return;
    }

    const remainingProjects = projects.filter((project) => project.id !== projectId);
    if (!storeProjects(remainingProjects)) return;
    if (DEFAULT_PROJECTS.some(project => project.id === projectId)) {
      if (!storeDeleted(prev => Array.from(new Set([...prev, projectId])))) return;
    }
    if (activeProject === projectId) selectFolder(current, activeProject, remainingProjects);

    setPendingDeleteProjectId(null);
    setOpenProjectMenuId(null);
    setToast("프로젝트를 삭제했습니다.");
  };

  const inReview = listing?.state === "review";
  const publicationControls = (listing || !mobile) && (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-2 text-[14px] leading-6 md:mt-1 md:border-t md:border-border-primary md:pt-3">
      {listing ? (
        <>
          <span role="status" className="mr-auto inline-flex items-center gap-1.5 text-text-secondary">
            <ProjectChannelBadge listing={listing} />
            {!inReview && "등록된 작품"}
          </span>
          <button
            type="button"
            className="inline-flex h-11 items-center gap-1 rounded-lg border border-border-primary bg-surface-secondary px-2.5 font-medium text-text-primary transition hover:border-brand-primary md:h-9"
            onClick={() => listing.state === "review" ? onNavigate?.("uploads") : onViewProduct?.(listing.assetId)}
          >
            {inReview ? "심사 상태 확인" : "작품 상세 보기"}
            <ArrowUpRight size={16} />
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={!canPublish || !!publication}
          className="h-9 rounded-lg bg-brand-primary px-4 font-semibold text-black transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-35"
          onClick={() => openPublication(activeProject)}
        >
          작품 등록
        </button>
      )}
    </div>
  );

  return (
    <div
      className="flex min-h-[calc(100dvh-60px)] bg-bg-dark font-sans text-[#F5F5F5] antialiased lg:min-h-[calc(100dvh-76px)]"
    >
      <aside
        className="np-primary-sidebar-surface sticky top-[76px] hidden h-[calc(100dvh-76px)] w-[350px] shrink-0 overflow-y-auto border-r border-[#181A1F] bg-bg-dark px-5 py-6 lg:block"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="np-primary-sidebar-title text-text-primary">내 프로젝트</h2>
          <button type="button" onClick={() => setIsNewProjectModalOpen(true)}
            className="np-light-brand-action flex h-10 items-center gap-1.5 rounded-lg border border-border-primary bg-surface-primary px-3 text-[14px] font-semibold text-brand-primary hover:bg-surface-secondary">
            <Plus size={16} />새 프로젝트
          </button>
        </div>
        <ProjectFolderControls {...folderControls} />

        <div className="flex flex-col gap-3 pb-20">
          {orderedProjects.map((project) => {
            const active = project.id === activeProject;
            const sidebarImage = project.listImage || project.image;
            const folder = current === "all" && folders.find(f => f.id === project.folderId);
            return (
              <div
                key={project.id}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                onClick={() => setActiveProject(project.id)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setActiveProject(project.id);
                  }
                }}
                className={`np-project-list-card group relative flex h-[118px] w-full items-center rounded-lg border text-left transition ${
                  openProjectMenuId === project.id ? "z-30" : ""
                } ${
                  active
                    ? "np-project-list-card-active border-brand-primary bg-brand-primary/10"
                    : "np-project-list-card-idle border-transparent bg-white/[0.035] hover:border-[#2A2E36] hover:bg-white/[0.06]"
                }`}
              >
                <span
                  className="absolute bottom-0 left-0 top-0 z-20 w-[6px] rounded-l-lg"
                  style={{
                    backgroundColor: active ? COLORS.gold : project.statusColor,
                  }}
                />
                <div className="relative z-10 min-w-0 flex-1 pl-6 pr-[100px]">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <div className="np-project-list-title truncate text-[16px] font-semibold leading-6 text-[#F5F5F5]">
                      {project.name}
                    </div>
                    {project.pinned && (
                      <Pin className="h-3.5 w-3.5 shrink-0 fill-brand-primary text-brand-primary" />
                    )}
                    <ProjectChannelBadge listing={projectPublication(project.id, publication)} />
                  </div>
                  {project.status !== "Art" && (
                    <div
                      className="mt-1.5 flex items-center gap-1.5 text-[14px] font-medium"
                      style={{ color: project.statusColor }}
                    >
                      <StatusDot color={project.statusColor} />
                      {project.status}
                    </div>
                  )}
                  <div className="mt-2 truncate text-[12px] leading-[18px] text-neutral-400">
                    {project.date}
                    {folder && <> · {folder.name}</>}
                  </div>
                </div>
                <div
                  className="np-project-list-media absolute bottom-0 right-0 top-0 z-0 w-[140px] overflow-hidden rounded-r-lg"
                  style={{
                    WebkitMaskImage:
                      "linear-gradient(to right, transparent 0%, black 45%)",
                    maskImage:
                      "linear-gradient(to right, transparent 0%, black 45%)",
                  }}
                >
                  {sidebarImage ? (
                    <img
                      referrerPolicy="no-referrer"
                      loading="lazy" {...responsiveImage(sidebarImage, "140px")}
                      alt={project.name}
                      className={`np-project-list-image h-full w-full object-cover transition ${
                        active
                          ? "np-project-list-image-active"
                          : "np-project-list-image-idle brightness-[0.45] grayscale-[45%] group-hover:brightness-[0.75]"
                      }`}
                    />
                  ) : (
                    <EmptyProjectImage compact />
                  )}
                  <span
                    aria-hidden="true"
                    className={`np-project-list-light-veil absolute inset-0 transition-colors ${
                      active ? "np-project-list-light-veil-active" : "np-project-list-light-veil-idle"
                    }`}
                  />
                </div>
                <button
                  type="button"
                  data-project-context
                  aria-label={`${project.name} 메뉴`}
                  aria-haspopup="menu"
                  aria-expanded={openProjectMenuId === project.id}
                  onClick={(event) => {
                    event.stopPropagation();
                    setOpenProjectMenuId((current) =>
                      current === project.id ? null : project.id,
                    );
                  }}
                  className={`np-project-list-menu absolute right-2.5 top-2.5 z-40 flex h-7 w-7 items-center justify-center rounded-md bg-black/40 text-neutral-300 transition focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 ${
                    openProjectMenuId === project.id ? "opacity-100" : "opacity-0"
                  }`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>

                {openProjectMenuId === project.id && (
                  <div
                    data-project-context
                    role="menu"
                    className="np-project-context-menu absolute right-2.5 top-10 z-50 w-[172px] rounded-lg border border-[#2A2E36] bg-surface-primary p-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.38)]"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => toggleProjectPin(project.id)}
                      className="flex h-10 w-full items-center gap-2.5 rounded-md px-3 text-[14px] font-medium text-text-secondary transition hover:bg-white/5 hover:text-text-primary"
                    >
                      <Pin className={`h-4 w-4 ${project.pinned ? "fill-brand-primary text-brand-primary" : ""}`} />
                      {project.pinned ? "고정 해제" : "상단에 고정"}
                    </button>
                    <button type="button" role="menuitem"
                      onClick={() => { setOpenProjectMenuId(null); setFolderAction({ type: "move", ids: [project.id] }); }}
                      className="flex h-10 w-full items-center gap-2.5 rounded-md px-3 text-[14px] font-medium text-text-secondary hover:bg-surface-secondary">
                      <FolderInput size={16} />폴더 이동
                    </button>
                    <div className="my-1 border-t border-border-soft" />
                    <button
                      type="button"
                      role="menuitem"
                      disabled={projects.length <= 1}
                      onClick={() => {
                        setOpenProjectMenuId(null);
                        setPendingDeleteProjectId(project.id);
                      }}
                      className="flex h-10 w-full items-center gap-2.5 rounded-md px-3 text-[14px] font-medium text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Trash2 className="h-4 w-4" />
                      프로젝트 삭제
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      <main
        className="h-[calc(100dvh-60px)] min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:h-[calc(100dvh-76px)] 2xl:px-8 min-[2200px]:px-10"
      >
        <div className="lg:hidden"><ProjectFolderControls {...folderControls} mobile /></div>
        <div className="relative mb-4 lg:hidden">
          <div className="relative flex snap-x scroll-pr-10 gap-2 overflow-x-auto pb-1 pr-10 scrollbar-hide" aria-label="프로젝트 선택">
            {orderedProjects.map((project) => (
              <button
                key={`mobile-${project.id}`}
                ref={project.id === activeProject ? selectedProjectTab : null}
                type="button"
                aria-pressed={project.id === activeProject}
                onClick={() => setActiveProject(project.id)}
                className={`inline-flex h-11 max-w-full shrink-0 snap-center items-center gap-1.5 rounded-lg border px-3 text-[14px] font-medium transition ${
                  project.id === activeProject
                    ? "np-light-brand-action border-brand-primary/60 bg-brand-primary/10 text-brand-primary"
                    : "border-[#242832] bg-[#111317] text-neutral-300"
                }`}
              >
                <span className="truncate">{project.name}</span>
                <ProjectChannelBadge listing={projectPublication(project.id, publication)} />
              </button>
            ))}
            <button
              type="button"
              onClick={() => setIsNewProjectModalOpen(true)}
              className="flex h-11 shrink-0 snap-start items-center gap-1.5 rounded-lg border border-[#2A2E36] bg-[#111317] px-4 text-[14px] font-medium text-neutral-300"
            >
              <Plus className="h-4 w-4 text-brand-primary" />
              새 프로젝트
            </button>
          </div>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-gradient-to-l from-bg-dark via-bg-dark/90 to-transparent pr-1" aria-hidden="true">
            <ChevronRight className="h-4 w-4 text-brand-primary" />
          </div>
        </div>
        {orderedProjects.length === 0 ? (
          <div className="flex min-h-[52dvh] flex-col items-center justify-center gap-3 rounded-xl border border-border-soft bg-surface-primary p-5 text-center">
            <FolderOpen size={34} className="text-brand-primary" />
            <h3 className="text-[20px] font-semibold leading-[30px] text-text-primary">아직 프로젝트가 없습니다.</h3>
            <button type="button" className="flex h-10 items-center gap-2 rounded-lg bg-brand-primary px-4 text-[14px] font-semibold text-black"
              onClick={() => setFolderAction({type: "move", target: current})}>
              <FolderInput size={16} />프로젝트 가져오기
            </button>
          </div>
        ) : (
        <div className="w-full min-w-0 space-y-2">
          {studioId && (
            <DraftCard projectId={activeProject} studioId={studioId} go={(page, linkedId) => {
              onResumeProject?.(linkedId === activeProject ? {
                id: activeProject, name: activeProjData.name, studioId, hasOwnResults: true, modelingStep: "generate",
              } : null);
              onNavigate?.(page);
            }} />
          )}
          <section aria-label="프로젝트 정보" className="overflow-hidden rounded-lg border border-border-soft bg-surface-primary">
            <div className="grid min-h-[140px] grid-cols-1 xl:grid-cols-[19%_minmax(0,1fr)_288px] 2xl:grid-cols-[220px_minmax(0,1fr)_320px]">
              <div className="h-[150px] w-full overflow-hidden xl:h-full">
                {activeProjData.image ? (
                  <img
                    referrerPolicy="no-referrer"
                    loading="lazy" {...responsiveImage(activeProjData.image, "240px")}
                    alt={activeProjData.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <EmptyProjectImage />
                )}
              </div>

              <div className="flex flex-col justify-center p-5 xl:px-6">
                <div className="flex flex-wrap items-center gap-3">
                  {renaming ? (
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename();
                        if (e.key === "Escape") setRenaming(false);
                      }}
                      className="h-11 min-w-[260px] rounded-lg border border-brand-primary/50 bg-[#08090B] px-3 text-[24px] font-bold text-white outline-none"
                      autoFocus
                    />
                  ) : (
                    <h1 className="text-[28px] font-bold leading-[38px] text-[#F5F5F5]">
                      {activeProjData.name}
                    </h1>
                  )}
                  <button
                    onClick={() => {
                      setDraftName(activeProjData.name);
                      setRenaming(true);
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-[#181A1F] hover:text-brand-primary sm:h-8 sm:w-8"
                    title="프로젝트 이름 수정"
                  >
                    <PenLine className="h-5 w-5" />
                  </button>
                  {activeProjData.status !== "Art" && (
                    <span
                      className="flex h-7 items-center rounded-md px-3 text-[14px] font-medium"
                      style={{
                        color: activeProjData.statusColor,
                        backgroundColor: `${activeProjData.statusColor}24`,
                      }}
                    >
                      {activeProjData.status}
                    </span>
                  )}
                </div>
                {mobile && publicationControls}
                <p className="mt-2.5 max-w-[680px] text-[14px] leading-6 text-neutral-300">
                  {activeProjData.description}
                </p>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  {activeProjData.tags.map((tag) => (
                    <span
                      key={tag}
                      className="flex h-[26px] items-center rounded-md border border-[#22252B] bg-[#181A1F] px-2 text-[14px] text-neutral-300"
                    >
                      {tag}
                    </span>
                  ))}
                  <button
                    onClick={addTag}
                    className="flex h-11 w-11 items-center justify-center rounded-md border border-[#22252B] bg-[#181A1F] text-neutral-300 transition hover:text-white sm:h-[26px] sm:w-[26px]"
                    title="태그 추가"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-center gap-2 border-t border-border-soft p-5 text-[14px] leading-6 xl:border-none">
                <div className="flex justify-between">
                  <span className="text-neutral-400">생성일</span>
                  <span className="font-medium text-[#F5F5F5]">
                    {activeProjData.date}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">마지막 수정</span>
                  <span className="font-medium text-neutral-400">기록 없음</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">공유</span>
                  <div className="flex gap-2">
                    <button
                      aria-label="프로젝트 공유 안내"
                      title="프로젝트 공유 안내"
                      onClick={() => setToast("프로젝트 공유는 준비 중입니다. 현재 프로젝트는 이 기기에만 저장됩니다.")}
                      className="flex h-11 w-11 items-center justify-center rounded-md border border-[#2A2E36] bg-[#15181D] text-neutral-400 hover:text-white sm:h-8 sm:w-8"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                    <button
                      aria-label="프로젝트 정보 복사"
                      title="프로젝트 정보 복사"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText([
                            activeProjData.name,
                            activeProjData.description,
                            activeProjData.tags.join(" "),
                          ].join("\n"));
                          setToast("프로젝트 정보를 복사했습니다.");
                        } catch {
                          setToast("복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.");
                        }
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-md border border-[#2A2E36] bg-[#15181D] text-neutral-400 hover:text-white sm:h-8 sm:w-8"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {!mobile && publicationControls}
              </div>
            </div>
          </section>

          <div className="relative">
            <section aria-label="제작 단계" className="snap-x overflow-x-auto rounded-lg border border-border-soft bg-surface-primary px-4 py-3 pr-10 scrollbar-hide sm:px-6 sm:pr-12 xl:px-5 2xl:px-8">
              <div className="flex items-center justify-between">
                {WORKFLOW_STEPS.map((step, index) => {
                  const Icon = step.icon;
                  const active = step.title === activeStep;
                  return (
                    <React.Fragment key={step.title}>
                      <button
                        disabled={!studioId || (mobile && step.page === "modeling_generation")}
                        onClick={() => resume(step.title)}
                        aria-current={active ? "step" : undefined}
                        className="group flex min-w-[72px] shrink-0 snap-start flex-col items-center rounded-lg py-1 text-center disabled:cursor-not-allowed disabled:opacity-35 2xl:min-w-[76px]"
                      >
                        <Icon
                          className={`h-5 w-5 transition ${
                            active
                              ? "text-brand-primary"
                              : "text-neutral-300 group-hover:text-brand-primary"
                          }`}
                        />
                        <span
                          className={`mt-2 text-[14px] font-medium leading-6 ${
                            active ? "text-brand-primary" : "text-neutral-300"
                          }`}
                        >
                          {step.title}
                        </span>
                      </button>
                      {index < WORKFLOW_STEPS.length - 1 && (
                        <div className="mx-1.5 h-px min-w-1 flex-1 bg-border-primary xl:mx-1 2xl:mx-2" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </section>
            <div className="pointer-events-none absolute inset-y-px right-px flex w-10 items-center justify-end rounded-r-lg bg-gradient-to-l from-surface-primary via-surface-primary/90 to-transparent pr-1 xl:hidden" aria-hidden="true">
              <ChevronRight className="h-4 w-4 text-brand-primary" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
            <div className="flex min-w-0 flex-col gap-2">
              <ProjectViewer key={activeProjData.id} project={activeProjData} images={thumbs} modelId={viewId} />

              <section className="relative flex h-[260px] flex-col rounded-lg border border-[#181A1F] bg-[#151618] p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-[15px] font-medium text-[#F5F5F5]">
                    레퍼런스
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onNavigate?.("board")}
                      className="text-[14px] font-medium text-neutral-500 transition hover:text-neutral-300"
                    >
                      모두 보기
                    </button>
                  </div>
                </div>
                <div
                  ref={boardScrollRef}
                  className="flex min-h-0 flex-1 gap-2 overflow-x-auto scroll-smooth"
                >
                  {boardImages.length > 0 ? (
                    boardImages.map((thumb) => (
                      <button
                        key={thumb}
                        type="button"
                        onClick={() => setReferencePreviewImage(thumb)}
                        className="h-full min-w-[150px] shrink-0 overflow-hidden rounded-lg border border-[#181A1F] bg-[#050505]"
                      >
                        <img
                          referrerPolicy="no-referrer"
                          loading="lazy" {...responsiveImage(thumb, "96px")}
                          alt="reference"
                          className="h-full w-full object-cover transition hover:scale-[1.015]"
                        />
                      </button>
                    ))
                  ) : (
                    <div className="flex h-full min-w-full items-center justify-center rounded-lg border border-dashed border-[#2A2E36] bg-[#0A0B0D] text-[14px] text-neutral-500">
                      연결된 노트나 레퍼런스가 없습니다.
                    </div>
                  )}
                </div>
              </section>
            </div>

            <aside className="flex flex-col gap-2">
              <section className="rounded-lg border border-[#181A1F] bg-[#151618] p-6">
                <div className="mb-5 flex rounded-lg border border-[#181A1F] bg-[#050505] p-1">
                  {(["modeling", "texture", "rigging"] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setInfoTab(tab)}
                      className={`flex-1 rounded-md border py-1.5 text-[14px] font-medium transition ${
                        infoTab === tab
                          ? "border-[#22252B] bg-[#181A1F] text-white"
                          : "border-transparent text-neutral-400 hover:text-white"
                      }`}
                    >
                      {tab === "modeling"
                        ? "모델링"
                        : tab === "texture"
                          ? "텍스처"
                          : "리깅"}
                    </button>
                  ))}
                </div>

                <div className="space-y-4 text-[14px]">
                  {(studioId ? studioModelRows(studioId, infoTab, activeProjData) : infoTab === "modeling"
                    ? [
                        ["폴리곤 수", activeProjData.polygonCount?.toLocaleString("ko-KR") ?? activeProjData.tags.find(tag => /^#\d+K$/i.test(tag))?.slice(1) ?? "—"],
                        ["버텍스 수", "—"],
                        ["파츠 분리", "8 Parts"],
                        ["UV 매핑", "Unwrapped"],
                        ["파일 형식", ".fbx, .obj, .blend"],
                        ["파일 크기", "78.6 MB"],
                      ]
                    : infoTab === "texture"
                      ? [
                          ["해상도", "4K"],
                          ["PBR 모델", "Metallic / Roughness"],
                          ["Base Color", "연결됨"],
                          ["Normal Map", "검토 필요"],
                          ["Roughness", "연결됨"],
                          ["Texture Set", "Body / Equipment"],
                        ]
                      : [
                          ["포즈", "A-Pose"],
                          ["본 수", "102 Bones"],
                          ["IK/FK", "준비 중"],
                          ["BlendShape", "52 Base Shapes"],
                          ["클립", "Idle / Walk / Run"],
                          ["엔진", "Unreal Engine 5.x"],
                        ]).map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <span className="font-medium text-neutral-400">
                        {label}
                      </span>
                      <span className="font-semibold text-[#F5F5F5]">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="flex flex-1 flex-col rounded-lg border border-[#181A1F] bg-[#151618] p-6">
                <div className="mb-5 flex items-center gap-2">
                  <h3 className="text-[15px] font-medium text-[#F5F5F5]">
                    작업 노트
                  </h3>
                  <PenLine className="h-[14px] w-[14px] text-neutral-400" />
                </div>

                <div className="space-y-5 text-[15px] leading-[1.65] text-neutral-300">
                  <div>
                    <div className="mb-2 text-[14px] font-medium text-white">
                      현재 체크 포인트
                    </div>
                    <ul className="space-y-1.5 text-[14px] text-neutral-300">
                      <li>컨셉 이미지와 정면 기준이 연결됨</li>
                      <li>장비 파츠는 모듈화 페이지에서 재사용 가능</li>
                      <li>{viewId ? "모델링 뷰어에서 드래그로 회전하고 더블클릭으로 확대할 수 있어요." : "작업 뷰에서 이미지를 확대할 수 있어요."}</li>
                    </ul>
                  </div>
                  <div className="rounded-lg border border-[#22252B] bg-[#050505] p-4 text-[14px] text-neutral-300">
                    <div className="mb-1 font-sans text-neutral-500">메모</div>
                    {activeProjData.description}
                  </div>
                </div>

                <div className="mt-auto pt-5">
                  <button
                    onClick={() => onNavigate?.("board")}
                    className="group flex h-10 w-full items-center justify-between rounded-lg border border-[#22252B] bg-[#15181D] px-4 text-[14px] font-medium text-neutral-400 transition hover:bg-[#1A1D23] hover:text-white"
                  >
                    보드에서 보기
                    <ChevronRight className="h-[14px] w-[14px] transition group-hover:translate-x-1" />
                  </button>
                </div>
              </section>
            </aside>
          </div>
        </div>
        )}
      </main>

      {folderAction && (
        <ProjectFolderDialog projects={projects} folders={folders} action={folderAction} close={() => setFolderAction(null)} save={saveFolder} />
      )}

      {referencePreviewImage && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 px-4 py-5 backdrop-blur-sm"
          onClick={() => setReferencePreviewImage(null)}
        >
          <div
            className="relative flex max-h-[92dvh] w-full max-w-[1280px] items-center justify-center overflow-hidden rounded-xl border border-[#252A33] bg-[#08090B] p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setReferencePreviewImage(null)}
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-black/45 text-neutral-300 transition hover:text-white"
              title="Close"
            >
              X
            </button>
            <img
              loading="lazy" {...responsiveImage(referencePreviewImage, "100vw")}
              alt={`${activeProjData.name} reference preview`}
              className="max-h-[86dvh] max-w-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}

      {pendingDeleteProject && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
          onClick={() => setPendingDeleteProjectId(null)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-delete-title"
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="np-project-delete-dialog w-full max-w-[420px] rounded-xl border border-border-primary bg-surface-primary p-6 shadow-[0_24px_70px_rgba(0,0,0,0.5)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/10 text-red-400">
              <Trash2 className="h-5 w-5" />
            </div>
            <h2 id="project-delete-title" className="mt-4 text-[20px] font-semibold text-text-primary">
              프로젝트를 삭제할까요?
            </h2>
            <p className="mt-2 text-[14px] leading-6 text-text-secondary">
              <span className="font-semibold text-text-primary">{pendingDeleteProject.name}</span> 프로젝트가 목록에서 삭제됩니다.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteProjectId(null)}
                className="h-10 rounded-lg border border-border-primary px-4 text-[14px] font-medium text-text-secondary transition hover:bg-white/5 hover:text-text-primary"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => deleteProject(pendingDeleteProject.id)}
                className="h-10 rounded-lg bg-red-500 px-4 text-[14px] font-semibold text-white transition hover:bg-red-600"
              >
                삭제하기
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <NewProjectModal
        isOpen={isNewProjectModalOpen}
        onClose={() => setIsNewProjectModalOpen(false)}
        onCreate={handleCreateProject}
      />

      {toast && (
        <div role="status" className="pointer-events-none fixed bottom-[calc(16px+env(safe-area-inset-bottom))] right-4 z-[80] max-w-[calc(100vw-32px)] rounded-lg md:bottom-8 md:right-8 border border-[#2A2E36] bg-[#111317] px-4 py-3 text-[14px] font-medium text-white shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
          {toast}
        </div>
      )}
    </div>
  );
}
