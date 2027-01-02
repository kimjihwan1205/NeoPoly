import { responsiveImage } from "../responsiveImage";
import { clearWorkflowSession, useMobileMode, prepareWorkflow, readStudioId, setStudioId, workflowStorage } from "../demoMode";
import { studioProjectId, studioSource } from "../studioCharacters";
import type { ResumedProject } from "../projectResume";
import { DraftCard } from "./DemoTools";
import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  ChevronRight,
  Clock,
  LayoutGrid,
  Paintbrush,
  Puzzle,
  Rotate3D,
  Star,
  Wand2,
} from "lucide-react";
import { loadProjects, type Project } from "./ProjectPage";
import { useStoredState } from "../localStore";
import { PROJECT_STORAGE_KEY, requestModelGeneration } from "../workflowState";

type StudioProject = {
  id: number;
  title: string;
  status: string;
  timeAgo: string;
  type: string;
  image: string;
  color: string;
};

type WorkflowCard = {
  title: string;
  subtitle: string;
  image: string;
  lightImage?: string;
  page: string;
  badge?: string;
};

const WORKFLOW_CARDS: WorkflowCard[] = [
  {
    title: "Full Workflow",
    subtitle: "컨셉부터 3D 모델링까지 한 번에 이어서 작업합니다.",
    image: "/images/AI_studio_Main01.png",
    lightImage: "/images/AI_studio_Main01_light.png",
    page: "full_workflow",
    badge: "추천",
  },
  {
    title: "이미지 생성",
    subtitle: "프롬프트와 레퍼런스를 정리하고 시안을 비교합니다.",
    image: "/images/AI_studio_Main02.png",
    lightImage: "/images/AI_studio_Main02_light.png",
    page: "full_workflow_chat",
  },
  {
    title: "3D 모델 생성",
    subtitle: "3D 모델을 돌려 보며 형태와 텍스처를 확인합니다.",
    image: "/images/AI_studio_Main03.png",
    lightImage: "/images/AI_studio_Main03_light.png",
    page: "modeling_generation",
  },
];

const QUICK_TOOLS = [
  { label: "Board 열기", icon: LayoutGrid, page: "board" },
  { label: "프롬프트 빌더 열기", icon: Paintbrush, page: "full_workflow_chat" },
  { label: "이미지 생성하기", icon: Wand2, page: "full_workflow" },
  { label: "턴어라운드 생성", icon: Rotate3D, page: "turnaround" },
  { label: "모듈 추출 도구", icon: Puzzle, page: "turnaround" },
  { label: "리메시 도구", icon: Box, page: "modeling_generation" },
];

export default function AIStudioPage({
  onNavigate,
  onOpenProject,
  onResumeProject,
}: {
  onNavigate?: (page: string) => void;
  onOpenProject?: (projectId: number) => void;
  onResumeProject?: (project: ResumedProject | null) => void;
}) {
  const mobile = useMobileMode();
  // Starting with a prompt is a new job. Later-stage tools can reuse the last work.
  const startWorkflow = (page: string, modular = false) => {
    const id = readStudioId();
    if (page === "turnaround") {
      prepareWorkflow({
        studioId: id, stage: modular ? "modular" : "turnaround", prompt: "",
        image: studioSource(id, 0), selectedGridImage: 0, references: [], updatedAt: Date.now(),
      });
    } else if (page !== "board") {
      clearWorkflowSession();
      if (page === "modeling_generation") setStudioId(id);
    }
  };
  const [projects, setProjects] = useStoredState<Project[]>(PROJECT_STORAGE_KEY, loadProjects);
  const [deletedProjectIds] = useStoredState<number[]>("neopoly_deleted_project_ids", []);
  const recentProjects: StudioProject[] = projects.filter((project) => !deletedProjectIds.includes(project.id)).map((project) => ({
    id: project.id, title: project.name, status: project.status, timeAgo: project.date,
    type: project.status, image: project.listImage || project.image || "", color: project.statusColor,
  }));
  const starred = new Set(projects.filter((project) => project.pinned).map((project) => project.id));
  const [toast, setToast] = useState("");
  const continueScrollRef = useRef<HTMLDivElement | null>(null);
  const continueDragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });
  const suppressProjectClickRef = useRef(false);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const toggleStar = (id: number) => {
    setProjects((previous) => previous.map((project) => project.id === id ? { ...project, pinned: !project.pinned } : project));
  };

  const handleContinueDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    // Mobile follows the page scroll. Capture a desktop mouse only after dragging,
    // otherwise the browser retargets a card's click to this scroll container.
    if (mobile || event.pointerType !== "mouse" || event.button !== 0) return;
    const scroller = continueScrollRef.current;
    if (!scroller) return;

    continueDragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      scrollLeft: scroller.scrollLeft,
      moved: false,
    };
  };

  const handleContinueDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = continueDragRef.current;
    const scroller = continueScrollRef.current;
    if (!drag.active || !scroller) return;

    const deltaX = event.clientX - drag.startX;
    if (Math.abs(deltaX) > 4) {
      drag.moved = true;
      scroller.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    }
    scroller.scrollLeft = drag.scrollLeft - deltaX;
  };

  const finishContinueDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = continueDragRef.current;
    const scroller = continueScrollRef.current;
    if (!drag.active) return;

    if (drag.moved) {
      suppressProjectClickRef.current = true;
      window.setTimeout(() => {
        suppressProjectClickRef.current = false;
      }, 0);
    }

    if (scroller?.hasPointerCapture(event.pointerId)) scroller.releasePointerCapture(event.pointerId);
    continueDragRef.current = { ...drag, active: false };
  };

  const openProjectFromCard = (project: StudioProject) => {
    if (suppressProjectClickRef.current) return;
    onOpenProject?.(project.id);
  };

  return (
    <div className="np-workspace-shell flex h-[calc(100dvh-60px)] w-full flex-1 flex-col overflow-hidden bg-[#050505] font-sans text-white lg:h-[calc(100dvh-76px)]">
      <div className="custom-scrollbar flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8 2xl:px-8 min-[2200px]:px-10">
        <div className="mx-auto flex w-full max-w-[2560px] flex-col gap-5">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <h1 className="text-[20px] font-bold text-white">
                어떤 방식으로 시작할까요?
              </h1>
              <button
                onClick={() => onNavigate?.("projects")}
                className="flex items-center gap-2 rounded-lg border border-[#2A2E36] bg-[#0A0B0D] px-4 py-2.5 text-[14px] text-neutral-300 transition hover:bg-[#141518]"
              >
                <Clock className="h-4 w-4" />
                최근 작업
                <ChevronRight className="h-4 w-4 text-neutral-400" />
              </button>
            </div>

            <DraftCard go={(page, projectId) => {
              const saved = projects.find(project => project.id === projectId);
              onResumeProject?.(saved ? {
                id: saved.id, name: saved.name, studioId: studioProjectId(saved), hasOwnResults: true, modelingStep: "generate",
              } : null);
              onNavigate?.(page);
            }}/>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {WORKFLOW_CARDS.map((card) => (
                <button
                  key={card.title}
                  disabled={mobile&&card.page==="modeling_generation"}
                  onClick={() => {
                    startWorkflow(card.page);
                    if (card.page === "modeling_generation") requestModelGeneration(workflowStorage(), "direct");
                    onNavigate?.(card.page);
                  }}
                  className={`np-dark-media np-studio-workflow-card disabled:opacity-50 group relative flex min-h-[240px] cursor-pointer flex-col overflow-hidden rounded-lg border border-[#1F2329] bg-[#0A0B0D] px-5 py-5 text-left transition hover:border-[#3A404F] sm:aspect-[2/1] sm:min-h-0 sm:px-8 ${
                    card.lightImage ? "np-studio-workflow-card-light-ready" : ""
                  }`}
                >
                  <img
                    referrerPolicy="no-referrer"
                    loading="lazy" {...responsiveImage(card.image, "(max-width: 640px) 65vw, 30vw")}
                    className="np-studio-workflow-image np-studio-workflow-image-dark absolute right-[-5%] top-1/2 h-[120%] w-[75%] -translate-y-1/2 object-contain object-right max-sm:right-[-10%] max-sm:w-[62%] max-sm:opacity-80 transition duration-700 group-hover:scale-[1.01]"
                    alt={card.title}
                  />
                  {card.lightImage && (
                    <img
                      referrerPolicy="no-referrer"
                      loading="lazy" {...responsiveImage(card.lightImage, "(max-width: 640px) 65vw, 30vw")}
                      className="np-studio-workflow-image np-studio-workflow-image-light absolute right-[-5%] top-1/2 hidden h-[120%] w-[75%] -translate-y-1/2 object-contain object-right max-sm:right-[-10%] max-sm:w-[62%] max-sm:opacity-80 transition duration-700 group-hover:scale-[1.01]"
                      alt={card.title}
                    />
                  )}
                  <div className="np-studio-workflow-gradient-x absolute inset-0 bg-gradient-to-r from-[#050505] via-[#050505]/75 to-transparent" />
                  <div className="np-studio-workflow-gradient-y absolute inset-0 bg-gradient-to-t from-[#050505] via-transparent to-transparent opacity-80" />

                  <div className="relative z-10 flex h-full flex-col justify-between">
                    <div>
                      <h2 className="np-studio-workflow-title mb-3 flex items-center gap-2 text-[20px] font-bold text-white sm:text-[22px]">
                        {card.title}
                        {card.badge && (
                          <span className="relative -top-[1px] rounded border border-brand-primary/30 bg-brand-primary/20 px-2 py-0.5 text-[11px] font-bold text-brand-primary">
                            {card.badge}
                          </span>
                        )}
                      </h2>
                      <p className="np-studio-workflow-copy max-w-[190px] text-[14px] leading-relaxed text-neutral-300 sm:max-w-[260px] sm:text-[16px]">
                        {mobile&&card.page==="modeling_generation"?"3D 모델 생성은 PC에서 이용할 수 있어요.":mobile&&card.page==="full_workflow"?"이미지 생성부터 턴어라운드와 자동 부품 분리까지 진행합니다.":card.subtitle}
                      </p>
                    </div>
                    <span className="np-studio-workflow-cta mt-auto flex w-max items-center gap-2 rounded-lg border border-[#1F2329] bg-[#050505]/80 px-4 py-2 text-[14px] font-bold text-neutral-300 backdrop-blur transition group-hover:text-white">
                      {mobile && card.page==="modeling_generation" ? "PC 전용" : "시작하기"}
                      <ChevronRight className="h-4 w-4 text-brand-primary" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-6 rounded-lg border border-[#1F2329] bg-[#0A0B0D] p-5 md:flex-row md:items-center">
            <div className="shrink-0 pr-4 text-[16px] font-bold text-white md:border-r md:border-[#1F2329] md:pr-8">
              Quick Tools
            </div>
            <div className="custom-scrollbar flex flex-wrap items-center gap-x-8 gap-y-4 overflow-x-auto pb-2 md:pb-0">
              {QUICK_TOOLS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.label}
                    disabled={mobile&&tool.page==="modeling_generation"}
                    onClick={() => {
                      startWorkflow(tool.page, tool.label.includes("모듈"));
                      onNavigate?.(tool.page);
                    }}
                    className="group flex items-center gap-2 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed text-neutral-400 transition hover:text-white"
                  >
                    <Icon className="h-[18px] w-[18px] transition group-hover:text-brand-primary" />
                    <span className="text-[14px]">{tool.label}{mobile&&tool.page==="modeling_generation"?" · PC 전용":""}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-12">
            <div className="mb-6 flex items-center justify-between gap-3 border-b border-[#1F2329] pb-4 md:items-end">
              <h2 className="flex items-baseline gap-4 text-[20px] font-semibold leading-[30px] text-white md:font-bold">
                {mobile ? "이어서 작업하기" : (
                  <>
                    Continue Working
                    <span className="text-[14px] font-normal text-neutral-400">이어서 작업하기</span>
                  </>
                )}
              </h2>
              <button
                onClick={() => onNavigate?.("projects")}
                className="flex items-center gap-1 text-[14px] text-neutral-400 transition hover:text-white"
              >
                모든 프로젝트
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div
              ref={continueScrollRef}
              onPointerDown={handleContinueDragStart}
              onPointerMove={handleContinueDragMove}
              onPointerUp={finishContinueDrag}
              onPointerCancel={finishContinueDrag}
              className={mobile
                ? "grid grid-cols-1 gap-3"
                : "custom-scrollbar flex cursor-grab select-none gap-5 overflow-x-auto pb-3 active:cursor-grabbing"}
            >
              {recentProjects.map((project) => (
                <div
                  key={project.id}
                  data-continue-project-card
                  className={`np-studio-recent-card group relative flex overflow-hidden rounded-lg border border-[#1F2329] bg-[#0A0B0D] text-left transition hover:border-[#3A404F] ${mobile ? "min-w-0" : "min-h-[260px] w-[260px] shrink-0 flex-col"}`}
                >
                  <button type="button" aria-label={`${project.title} 이어서 작업하기`} onClick={() => openProjectFromCard(project)} className="np-card-open absolute inset-0 z-10 rounded-lg" />
                  <div className={`np-dark-media relative shrink-0 overflow-hidden ${mobile ? "w-[28%] max-w-[120px]" : "aspect-[4/3] w-full"}`}>
                    <img
                      referrerPolicy="no-referrer"
                      loading="lazy" {...responsiveImage(project.image, mobile ? "120px" : "280px")}
                      alt={project.title}
                      className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    {!mobile && <div className="np-studio-recent-image-fade absolute inset-0 bg-gradient-to-t from-[#0A0B0D] via-[#0A0B0D]/40 to-transparent" />}
                  </div>

                  <div className={`np-studio-recent-info flex min-w-0 flex-1 flex-col bg-[#0A0B0D] ${mobile ? "p-3" : "p-4"}`}>
                    <button
                      type="button"
                      aria-label={`${project.title} 즐겨찾기`}
                      aria-pressed={starred.has(project.id)}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (suppressProjectClickRef.current) return;
                        toggleStar(project.id);
                      }}
                      className={`absolute z-20 flex h-11 w-11 items-center justify-center rounded-full text-brand-primary transition ${mobile ? "right-0 top-0" : "np-dark-media np-reference-favorite-action right-2 top-2"}`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          starred.has(project.id) ? "fill-brand-primary text-brand-primary" : ""
                        }`}
                      />
                    </button>
                    <h3 className={mobile ? "truncate pr-8 text-[16px] font-semibold leading-6 text-white" : "text-[16px] font-bold text-white"}>
                      {project.title}
                    </h3>
                    <div className={mobile ? "mt-2 flex flex-wrap items-center gap-x-3 text-[12px] leading-[18px]" : "np-dark-media pointer-events-none absolute inset-x-4 top-4 z-10"}>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: project.color }}
                        />
                        <span className="text-[12px] font-medium text-white">
                          {project.status}
                        </span>
                      </div>
                      <p className={mobile ? "text-neutral-400" : "mt-1 text-[11px] text-neutral-400"}>
                        {project.timeAgo}
                      </p>
                    </div>
                    <div className="pointer-events-none mt-3 flex items-center justify-between md:mt-4">
                      {[1, 2, 3, 4, 5, 6].map((_, index) => (
                        <div key={index} className="relative flex w-full items-center">
                          <div
                            className={`z-10 h-1.5 w-1.5 rounded-full ${
                              index <= 1 ? "bg-current" : "border border-[#2A2E36]"
                            }`}
                            style={{ color: project.color }}
                          />
                          {index < 5 && (
                            <div
                              className={`absolute left-1 h-px w-full ${
                                index === 0 ? "bg-current/50" : "bg-[#2A2E36]"
                              }`}
                              style={{ color: project.color }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-8 right-8 z-[80] rounded-lg border border-[#2A2E36] bg-[#111317] px-4 py-3 text-[13px] font-semibold text-white shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
          {toast}
        </div>
      )}
    </div>
  );
}
