import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import ArtworkViewer, { ModelPoster } from "./ArtworkViewer";
import { TGALoader } from "three/examples/jsm/loaders/TGALoader.js";
import WorkflowHeader from "./WorkflowHeader";
import WorkflowSidebarHeader from "./WorkflowSidebarHeader";
import LoadingIndicator from "./LoadingIndicator";
import { PolygonSkeleton } from "./PolygonSkeleton";
import { WORKFLOW_SIDEBAR_WIDTH_CLASS } from "../workflowLayout";
import {
  createGeneratedProject,
  MODEL_GENERATION_DURATION_MS,
  MODEL_GENERATION_REQUEST_KEY,
  POLYGON_TARGETS,
  PROJECT_STORAGE_KEY,
  projectPolygonCount,
} from "../workflowState";
import { studioCharacter, studioProjectId, studioSource, studioViewLabels, studioViews, type StudioId } from "../studioCharacters";
import { studioModelSets } from "../studioModelSets";
import { getStudioParts, renderedPartPreview, validPart, type Part } from "../turnaroundParts";
import { MaskedPart } from "./MaskedPart";
import { readStudioId, PROMPT_KEY, readFlow, workflowStorage } from "../demoMode";
import { readJSON, writeJSON } from "../localStore";
import { parseTurnaroundModuleSession, TURNAROUND_MODULE_SESSION_KEY } from "../turnaroundModuleSession";
import { ResumedProjectContext } from "../projectResume";
import { loadProjects } from "./ProjectPage";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  CircleHelp,
  Eye,
  Gauge,
  Grid3X3,
  Layers3,
  Sparkles,
  Workflow,
  X,
  Zap,
} from "lucide-react";

export type ModelingStep = "generate" | "remesh" | "texture";

const STEPS: Array<{
  id: ModelingStep;
  title: string;
}> = [
  { id: "generate", title: "3D 생성" },
  { id: "remesh", title: "리메시" },
  { id: "texture", title: "텍스처 최적화" },
];

export const getModelingPreviousTarget = (activeStep: ModelingStep): ModelingStep | "turnaround" => {
  const activeIndex = STEPS.findIndex((step) => step.id === activeStep);
  return activeIndex > 0 ? STEPS[activeIndex - 1].id : "turnaround";
};

type ModuleCategory = {
  id: string;
  label: string;
  itemNumber: string;
  image: string;
  part?: Part;
};

export const MODULES: ModuleCategory[] = [
  { id: "weapon", label: "무기", itemNumber: "01", image: "/images/orc/orc_default_item03.png" },
  { id: "shoulder", label: "어깨 갑옷", itemNumber: "02", image: "/images/orc/orc_default_item04.png" },
  { id: "leg", label: "다리 보호대", itemNumber: "03", image: "/images/orc/orc_default_item02.png" },
  { id: "belt", label: "벨트 장식", itemNumber: "04", image: "/images/orc/orc_default_item05.png" },
  { id: "arm", label: "팔 보호대", itemNumber: "05", image: "/images/orc/orc_default_item01.png" },
];

export const STUDIO_MODEL_ID = 2;

const getModuleSetItemImage = (variant: number, itemNumber: string) =>
  `/images/orc_3D/orc_${String(variant + 1).padStart(2, "0")}_3d${itemNumber}.png`;

type TextureMapInfo = {
  id: string;
  label: string;
  color?: string;
  file: string;
  path: string;
  part: string;
  channel: string;
};

const TEXTURE_MAPS: TextureMapInfo[] = [
  {
    id: "body-base",
    label: "Body BaseColor",
    color: "#6E8B47",
    file: "orc_orc_body_BaseColor.1001.tga",
    path: "/models/orc/orc_texture/orc_orc_body_BaseColor.1001.tga",
    part: "Body",
    channel: "BaseColor",
  },
  {
    id: "body-normal",
    label: "Body Normal",
    color: "#4358B8",
    file: "orc_body_Normal.1001.tga",
    path: "/models/orc/orc_texture/orc_body_Normal.1001.tga",
    part: "Body",
    channel: "Normal",
  },
  {
    id: "body-rough",
    label: "Body Roughness",
    color: "#8E8E8E",
    file: "orc_body_Roughness.1001.tga",
    path: "/models/orc/orc_texture/orc_body_Roughness.1001.tga",
    part: "Body",
    channel: "Roughness",
  },
  {
    id: "gear-base",
    label: "Gear BaseColor",
    color: "#A8752B",
    file: "orc_02 - Default_BaseColor.1001.tga",
    path: "/models/orc/orc_texture/orc_02 - Default_BaseColor.1001.tga",
    part: "Gear",
    channel: "BaseColor",
  },
  {
    id: "gear-normal",
    label: "Gear Normal",
    color: "#4358B8",
    file: "orc_02 - Default_Normal.1001.tga",
    path: "/models/orc/orc_texture/orc_02 - Default_Normal.1001.tga",
    part: "Gear",
    channel: "Normal",
  },
  {
    id: "gear-rough",
    label: "Gear Roughness",
    color: "#8E8E8E",
    file: "orc_02 - Default_Roughness.1001.tga",
    path: "/models/orc/orc_texture/orc_02 - Default_Roughness.1001.tga",
    part: "Gear",
    channel: "Roughness",
  },
  {
    id: "gear-metal",
    label: "Gear Metallic",
    color: "#D8D8D8",
    file: "orc_02 - Default_Metallic.1001.tga",
    path: "/models/orc/orc_texture/orc_02 - Default_Metallic.1001.tga",
    part: "Gear",
    channel: "Metallic",
  },
];

// Only the source map thumbnails use TGA. The viewport shares Discover's GLB.
const ORC_ASSET_VERSION = "orc-model-20260603";
const versionedAsset = (path: string) => `${path}${path.includes("?") ? "&" : "?"}v=${ORC_ASSET_VERSION}`;

const textureParts = {
  1: ["가죽", "금속 장식"], 3: ["비늘", "날개막"], 4: ["비늘", "가죽 장비"],
  5: ["재킷", "소매"], 6: ["피부", "나무 갑옷"],
};

function studioTextures(id: StudioId): TextureMapInfo[] {
  if (id === STUDIO_MODEL_ID) return TEXTURE_MAPS;
  const { slug } = studioCharacter(id);
  return textureParts[id].flatMap((part, i) => ["BaseColor", "Normal"].map(channel => {
    const key = (i ? "detail-" : "") + (channel === "BaseColor" ? "base" : "normal");
    const file = key + ".webp";
    return { id: key, label: part + " " + channel, part, channel, file, path: "/studio/" + slug + "/" + file };
  }));
}

function studioKit(id: StudioId, index: number, legacyImages?: string[]) {
  const character = studioCharacter(id);
  const moduleSession = parseTurnaroundModuleSession(workflowStorage().getItem(TURNAROUND_MODULE_SESSION_KEY), id, index);
  const selected = moduleSession?.isModuleListConfirmed && moduleSession.moduleParts.filter(validPart);
  const parts = selected && selected.length ? selected : getStudioParts(id, index).filter(p => p.kind === "scan");
  const modules: ModuleCategory[] = id === STUDIO_MODEL_ID && !(selected && selected.length) ? MODULES :
    parts.map((part, i) => {
      const preset = id === STUDIO_MODEL_ID && MODULES.find(m => m.label === part.label && part.kind === "scan");
      return preset || { id: part.id, label: part.label, part, itemNumber: String(i + 1).padStart(2, "0"), image: studioSource(id, index) };
    });
  return { id, index, character, modules, ...studioModelSets(id, index, moduleSession, legacyImages),
    labels: studioViewLabels(id), views: studioViews(id, index), textures: studioTextures(id) };
}
type StudioKit = ReturnType<typeof studioKit>;

function ModuleSetBrowser({
  kit,
  onClose,
  selectedSetId,
  onSelectSet,
}: {
  kit: StudioKit;
  onClose: () => void;
  selectedSetId: string;
  onSelectSet: (setId: string) => void;
}) {
  const [stage, setStage] = useState<"sets" | "detail">("sets");
  const [selectedViewIndex, setSelectedViewIndex] = useState(0);
  const isOrc = kit.id === STUDIO_MODEL_ID;
  const [selectedEquipmentId, setSelectedEquipmentId] = useState(isOrc ? kit.modules[0].id : "");

  const selectedSet = kit.sets.find((set) => set.id === selectedSetId) ?? kit.sets[0];
  const equipment = !selectedSet ? [] : kit.modules.map(module => {
    const preview = module.part && renderedPartPreview(kit.id, kit.index, module.part, selectedSet.variant);
    return {
      ...module,
      label: preview?.label ?? module.label,
      src: preview?.src ?? getModuleSetItemImage(selectedSet.variant, module.itemNumber),
      mask: preview?.mask,
    };
  });
  const selectedEquipment = equipment.find(module => module.id === selectedEquipmentId);
  const enlarged = isOrc ? undefined : selectedEquipment;

  const goToSets = () => {
    setStage("sets");
    setSelectedViewIndex(0);
    if (!isOrc) setSelectedEquipmentId("");
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.98 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`absolute right-3 top-[66px] z-40 flex max-h-[calc(100%-82px)] flex-col overflow-hidden rounded-xl border border-[#2A2E36] bg-[#080A0D]/97 shadow-[0_24px_70px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:right-5 sm:top-[72px] sm:max-h-[calc(100%-96px)] ${
        stage === "sets" ? "w-[620px]" : "w-[900px]"
      } max-w-[calc(100%-24px)] sm:max-w-[calc(100%-40px)]`}
    >
      <div className="flex min-h-[58px] shrink-0 items-center justify-between border-b border-[#1F2329] px-4">
        <div className="flex min-w-0 items-center gap-2 text-[14px] font-medium">
          <button onClick={goToSets} className={stage === "sets" ? "text-white" : "text-neutral-400 transition hover:text-white"}>
            생성 모듈 세트
          </button>
          {stage === "detail" && selectedSet && (
            <>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-neutral-600" />
              <span className="truncate text-brand-primary">{selectedSet.title}</span>
            </>
          )}
        </div>
        <button onClick={onClose} className="rounded-md p-1.5 text-neutral-500 transition hover:bg-white/5 hover:text-white" aria-label="모듈 패널 닫기">
          <X className="h-4 w-4" />
        </button>
      </div>

      {stage === "sets" && (
        <div className="min-h-0 overflow-y-auto p-4 custom-scrollbar">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-[18px] font-medium text-white">생성된 모듈 세트</h2>
              <p className="mt-1 text-[14px] leading-6 text-neutral-400">
                {selectedSet ? "세트를 선택해 각도별 모습과 부품을 확인하세요." : "아직 생성한 세트가 없어요. 이미지 모듈화에서 세트를 추가할 수 있어요."}
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-[#2A2E36] bg-[#111317] px-2.5 py-1 text-[14px] text-neutral-400">
              {kit.sets.length}개
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {kit.sets.map((set) => (
              <button
                key={set.id}
                aria-pressed={set.id === selectedSetId}
                onClick={() => {
                  onSelectSet(set.id);
                  setSelectedViewIndex(0);
                  setStage("detail");
                }}
                className="group overflow-hidden rounded-lg border border-[#1F2329] bg-[#111317] text-left transition hover:border-brand-primary/60 aria-pressed:border-brand-primary"
              >
                <div className="aspect-[4/3] bg-[#15171B] p-2">
                  <img
                    src={kit.preview(set.id, 0)}
                    alt={`${set.title} ${kit.labels[0]}`}
                    className="h-full w-full object-contain transition duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="border-t border-[#1F2329] p-3">
                  <p className="truncate text-[15px] font-medium text-white group-hover:text-brand-primary">{set.title}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {stage === "detail" && selectedSet && (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto custom-scrollbar md:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.85fr)] md:overflow-hidden">
          <section className="flex min-h-[360px] flex-col border-b border-[#1F2329] p-3 md:min-h-0 md:border-b-0 md:border-r md:p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-medium text-white">{selectedSet.title}</h2>
              </div>
              <span className="rounded-md border border-brand-primary/25 bg-brand-primary/10 px-2.5 py-1 text-[14px] text-brand-primary">부품 {kit.modules.length}개</span>
            </div>
            <div className="relative min-h-[180px] flex-1 overflow-hidden rounded-lg border border-[#1F2329] bg-[#15171B] md:min-h-0">
              {enlarged ? (
                <div className="flex h-full flex-col">
                  <div className="min-h-0 flex-1">
                    {enlarged.mask ?
                      <div className="h-full p-6"><MaskedPart part={enlarged.mask} source={enlarged.src} /></div> :
                      <img src={enlarged.src} alt={enlarged.label} className="h-full w-full object-contain" />}
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#1F2329] bg-[#141518] px-3 text-[14px] leading-6">
                    <span className="truncate text-white">{enlarged.label}</span>
                    <button type="button" onClick={() => setSelectedEquipmentId("")}
                      className="flex min-h-11 shrink-0 items-center gap-1 text-brand-primary hover:underline">
                      <ArrowLeft size={15} />착용 보기
                    </button>
                  </div>
                </div>
              ) : (
                <img
                  src={kit.preview(selectedSet.id, selectedViewIndex)}
                  alt={`${selectedSet.title} ${kit.labels[selectedViewIndex]}`}
                  className="h-full w-full object-contain"
                />
              )}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {kit.labels.map((label, index) => (
                <button
                  key={label}
                  aria-pressed={!enlarged && selectedViewIndex === index}
                  onClick={() => {
                    if (!isOrc) setSelectedEquipmentId("");
                    setSelectedViewIndex(index);
                  }}
                  className={`overflow-hidden rounded-lg border text-left transition ${
                    !enlarged && selectedViewIndex === index ? "border-brand-primary bg-brand-primary/8" : "border-[#1F2329] bg-[#111317] hover:border-[#555A64]"
                  }`}
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#15171B]">
                    <img src={kit.preview(selectedSet.id, index)} alt="" className="h-full w-full object-contain" />
                  </div>
                  <p className={`border-t border-[#1F2329] px-2 py-1.5 text-center text-[14px] ${!enlarged && selectedViewIndex === index ? "text-brand-primary" : "text-neutral-400"}`}>{label}</p>
                </button>
              ))}
            </div>
          </section>

          <aside className="min-h-0 p-3 md:overflow-y-auto md:p-4 custom-scrollbar">
            <div className="mb-3">
              <h3 className="text-[16px] font-medium text-white">{kit.id === STUDIO_MODEL_ID ? "3D 부품 모듈" : "세트 구성품"}</h3>
              <p className="mt-1 text-[14px] leading-6 text-neutral-400">{isOrc ? "부품을 누르면 선택 상태를 확인할 수 있어요." : "부품을 선택하면 크게 볼 수 있어요."}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {equipment.map((module) => {
                const selected = selectedEquipmentId === module.id;
                return (
                  <button
                    key={module.id}
                    aria-pressed={selected}
                    onClick={() => setSelectedEquipmentId(selected && !isOrc ? "" : module.id)}
                    className={`overflow-hidden rounded-lg border bg-[#111317] text-left transition ${selected ? "border-brand-primary" : "border-[#1F2329] hover:border-[#555A64]"}`}
                  >
                    <div className={`aspect-square bg-[#15171B] ${isOrc ? "p-2" : ""}`}>
                      {module.mask ?
                        <MaskedPart part={module.mask} source={module.src} /> :
                        <img src={module.src} alt="" className="h-full w-full object-contain" />}
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-[#1F2329] px-2.5 py-2">
                      <span className={`truncate text-[14px] font-medium ${selected ? "text-brand-primary" : "text-neutral-300"}`}>{module.label}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-brand-primary" />}
                    </div>
                  </button>
                );
              })}
            </div>
            {isOrc && selectedEquipment && <div className="mt-3 rounded-lg border border-[#1F2329] bg-[#111317] p-3">
              <p className="text-[14px] text-neutral-500">선택한 부품</p>
              <p className="mt-1 text-[15px] font-medium text-white">{selectedEquipment.label}</p>
            </div>}
          </aside>
        </div>
      )}
    </motion.div>
  );
}

function ModelViewport({
  kit,
  activeStep,
  polygonCount,
  moduleSetCount,
  isGeneratingModel,
  selectedModuleSetId,
  onSelectModuleSet,
}: {
  kit: StudioKit;
  activeStep: ModelingStep;
  polygonCount: number;
  moduleSetCount: number;
  isGeneratingModel: boolean;
  selectedModuleSetId: string;
  onSelectModuleSet: (setId: string) => void;
}) {
  const [failed, setFailed] = useState(false);
  const [viewerReady, setViewerReady] = useState(false);
  const showTools = viewerReady && !failed && !isGeneratingModel;
  const handleReady = useCallback(() => setViewerReady(true), []);
  const [isModuleBrowserOpen, setIsModuleBrowserOpen] = useState(false);
  const [grid, setGrid] = useState(false);

  return (
    <section className="np-viewer-media np-studio-viewport relative flex min-h-[600px] min-w-0 flex-1 flex-col overflow-hidden border-b border-border-soft bg-[#050505] sm:min-h-[520px] lg:min-h-0 lg:border-b-0 lg:border-r">
      {showTools && (
        <>
          <div className="np-dark-media absolute left-4 top-4 z-10 flex items-center gap-3 text-[12px] leading-[18px] text-neutral-300 sm:left-5 sm:top-5">
            <button type="button" aria-label="그리드" title="그리드" aria-pressed={grid}
              onClick={() => setGrid(value => !value)}
              className="grid h-10 w-10 place-items-center rounded-lg border border-border-primary bg-surface-primary/90 hover:text-white aria-pressed:text-brand-primary">
              <Grid3X3 size={16} />
            </button>
            <span>폴리곤 수 <strong className="ml-1 font-semibold text-white">{polygonCount.toLocaleString("ko-KR")}</strong></span>
          </div>
          <button
            type="button"
            onClick={() => setIsModuleBrowserOpen((current) => !current)}
            aria-expanded={isModuleBrowserOpen}
            className={`np-dark-media absolute right-4 top-4 z-30 flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2.5 text-[14px] font-medium shadow-xl backdrop-blur transition sm:right-5 sm:top-5 sm:min-h-0 sm:px-3.5 ${
              isModuleBrowserOpen
                ? "border-brand-primary bg-brand-primary/15 text-brand-primary"
                : "border-[#2A2E36] bg-[#080A0D]/90 text-neutral-300 hover:border-brand-primary/60 hover:text-white"
            }`}
          >
            <Layers3 className="h-4 w-4" />
            <span className="hidden sm:inline">모듈 세트</span>
            <span className={isModuleBrowserOpen ? "text-brand-primary" : "text-neutral-500"}>{moduleSetCount}</span>
          </button>

          <AnimatePresence>
            {isModuleBrowserOpen && (
              <ModuleSetBrowser
                kit={kit}
                onClose={() => setIsModuleBrowserOpen(false)}
                selectedSetId={selectedModuleSetId}
                onSelectSet={onSelectModuleSet}
              />
            )}
          </AnimatePresence>
        </>
      )}

      <div className="absolute inset-0">
        {failed ? (
          <ModelPoster id={kit.id} failed showOrigin={false} onClick={() => setFailed(false)} />
        ) : (
          <ArtworkViewer
            id={kit.id}
            title={kit.character.name}
            loading={isGeneratingModel ? "generating" : "studio"}
            preset={activeStep === "remesh" ? "wire" : "render"}
            grid={grid}
            onReady={handleReady}
            onError={() => {
              setViewerReady(false);
              setIsModuleBrowserOpen(false);
              setFailed(true);
            }}
          />
        )}
      </div>
    </section>
  );
}

function SectionTitle({ title, helper }: { title: string; helper?: string }) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="flex items-center gap-1.5 text-[14px] font-medium text-white">
        {title}
        {helper && <CircleHelp className="h-3.5 w-3.5 text-neutral-500" />}
      </h3>
      {helper && <span className="text-[14px] text-neutral-500">{helper}</span>}
    </div>
  );
}

type PreviewProps = {
  map: TextureMapInfo;
  className: string;
  onSize?: (size: {path: string; width: number; height: number}) => void;
};

function TexturePreview({ map, className, onSize }: PreviewProps) {
  return map.path.endsWith(".webp")
    ? <img key={map.path} src={map.path} alt={map.label} className={className + " object-contain"}
        onLoad={({ currentTarget }) => onSize?.({ path: map.path, width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })} />
    : <TgaTexturePreview map={map} className={className} onSize={onSize} />;
}

function TgaTexturePreview({ map, className, onSize }: PreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "error">("loading");

  useEffect(() => {
    let disposed = false;
    setLoadState("loading");

    const loader = new TGALoader();
    loader.load(
      encodeURI(versionedAsset(map.path)),
      (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }

        const image = texture.image as { data?: Uint8Array | Uint8ClampedArray; width?: number; height?: number };
        const canvas = canvasRef.current;
        const context = canvas?.getContext("2d");

        if (!canvas || !context || !image.data || !image.width || !image.height) {
          setLoadState("error");
          texture.dispose();
          return;
        }

        onSize?.({ path: map.path, width: image.width, height: image.height });
        canvas.width = image.width;
        canvas.height = image.height;
        context.imageSmoothingEnabled = false;
        context.putImageData(
          new ImageData(new Uint8ClampedArray(image.data), image.width, image.height),
          0,
          0,
        );
        texture.dispose();
        setLoadState("loaded");
      },
      undefined,
      () => {
        if (!disposed) setLoadState("error");
      },
    );

    return () => {
      disposed = true;
    };
  }, [map.path, onSize]);

  return (
    <div className={`relative overflow-hidden bg-[#050505] ${className}`}>
      <canvas ref={canvasRef} className={`h-full w-full object-contain ${loadState === "loaded" ? "block" : "hidden"}`} />
      {loadState !== "loaded" && (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-neutral-500">
          {loadState === "loading" ? "Loading" : "No preview"}
        </div>
      )}
    </div>
  );
}

function RightPanel({
  kit,
  activeStep,
  sourceImage,
  polygonCount,
  setActiveStep,
  appliedSteps,
  onApplyStep,
  onBackToWorkflow,
  onRequestSave,
  isGeneratingModel,
}: {
  kit: StudioKit;
  activeStep: ModelingStep;
  sourceImage: string;
  polygonCount: number;
  setActiveStep: (step: ModelingStep) => void;
  appliedSteps: Record<ModelingStep, boolean>;
  onApplyStep: (step: ModelingStep, quality: number) => void;
  onBackToWorkflow: () => void;
  onRequestSave: () => void;
  isGeneratingModel: boolean;
}) {
  const [selectedPart, setSelectedPart] = useState(kit.modules[0].id);
  const [scope, setScope] = useState("selection");
  const [quality, setQuality] = useState(polygonCount);
  const [mapSize, setMapSize] = useState<{ path: string; width: number; height: number }>();
  const [selectedTextureMapId, setSelectedTextureMapId] = useState(kit.textures[0].id);
  const [isProcessing, setIsProcessing] = useState(false);
  const [promptDrafts, setPromptDrafts] = useState<Record<"generate", string>>({
    generate: "",
  });

  const activeIndex = STEPS.findIndex((step) => step.id === activeStep);
  const nextStep = STEPS[activeIndex + 1]?.id;
  const previousTarget = getModelingPreviousTarget(activeStep);
  const selectedTextureMap =
    kit.textures.find((map) => map.id === selectedTextureMapId) ?? kit.textures[0];

  const panelCopy = useMemo(() => {
    if (activeStep === "generate") {
      return {
        title: "3D 모델 확인",
        prompt: "모델에서 수정하고 싶은 부분을 입력하세요.",
        button: "AI 수정 적용",
      };
    }
    if (activeStep === "remesh") {
      return {
        title: "리메시",
        prompt: "목표 폴리곤과 사용처에 맞춰 메시를 최적화합니다.",
        button: "미리보기 생성",
      };
    }
    return {
      title: "텍스처 최적화",
      prompt: "부위별 텍스처 맵을 확인하고 재질을 점검하세요.",
      button: "텍스처 적용",
    };
  }, [activeStep]);

  const runAction = (onComplete?: () => void) => {
    if (isProcessing) return;
    setIsProcessing(true);
    window.setTimeout(() => {
      setIsProcessing(false);
      onApplyStep(activeStep, quality);
      onComplete?.();
    }, 1100);
  };

  return (
    <aside className={`flex shrink-0 flex-col border-t border-[#1F2329] bg-[#050505] lg:h-full lg:border-l lg:border-t-0 ${WORKFLOW_SIDEBAR_WIDTH_CLASS}`}>
      <WorkflowSidebarHeader
        title={panelCopy.title}
        action={
          <span className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[14px] ${
            isGeneratingModel
              ? "border-brand-primary/30 bg-brand-primary/10 text-brand-primary"
              : appliedSteps[activeStep]
                ? "border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#4ADE80]"
                : "border-[#1F2329] bg-[#0A0B0D] text-neutral-500"
          }`}>
            {!isGeneratingModel && appliedSteps[activeStep] && <Check className="h-3.5 w-3.5" />}
            {isGeneratingModel ? "생성 중" : appliedSteps[activeStep] ? "적용됨" : "적용 전"}
          </span>
        }
      />

      <div className="max-h-[760px] flex-1 overflow-y-auto p-5 custom-scrollbar lg:max-h-none">
        {activeStep === "generate" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-[#1F2329] bg-[#0A0B0D] p-4">
              <SectionTitle title="AI 프롬프트 수정" />
              <textarea
                className="mt-3 h-24 w-full resize-none rounded-lg border border-[#2A2E36] bg-[#111419] p-3 text-[14px] text-neutral-200 outline-none placeholder:text-neutral-600 focus:border-brand-primary"
                placeholder={panelCopy.prompt}
                value={promptDrafts.generate}
                onChange={(event) =>
                  setPromptDrafts((prev) => ({
                    ...prev,
                    generate: event.target.value,
                  }))
                }
              />
              <div className="mt-3 grid grid-cols-2 gap-2">
                {kit.character.suggestions.map((item) => (
                  <button key={item} className="rounded-md border border-[#1F2329] bg-[#141518] px-2 py-2 text-[14px] text-neutral-400 hover:border-brand-primary hover:text-white">
                    {item}
                  </button>
                ))}
              </div>
              <button
                onClick={() => runAction()}
                disabled={isGeneratingModel}
                className="np-primary-action mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-primary py-3 text-[14px] font-medium text-black transition-colors hover:bg-[#F0B43A]"
              >
                {isProcessing ? <LoadingIndicator tone="current" /> : <Sparkles className="h-4 w-4" />}
                {panelCopy.button}
              </button>
            </div>

            <div className="rounded-xl border border-[#1F2329] bg-[#0A0B0D] p-4">
              <SectionTitle title="수정 범위" />
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  ["all", "전체"],
                  ["selection", "선택 영역"],
                  ["module", "모듈 단위"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setScope(id)}
                    className={`rounded-lg border py-2 text-[14px] font-medium ${
                      scope === id ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-[#1F2329] bg-[#141518] text-neutral-400"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {kit.modules.map(module => {
                  const base = module.part && renderedPartPreview(kit.id, kit.index, module.part);
                  return (
                    <button
                      key={module.id}
                      onClick={() => { setSelectedPart(module.id); setScope("module"); }}
                      aria-pressed={scope === "module" && selectedPart === module.id}
                      className={`group overflow-hidden rounded-lg border bg-[#111419] ${
                        scope === "module" && selectedPart === module.id ? "border-brand-primary" : "border-[#1F2329] hover:border-[#555A64]"
                      }`}
                    >
                      <div className="aspect-square overflow-hidden">
                        {base?.mask ? <div className="h-full p-1"><MaskedPart part={base.mask} source={base.src} /></div> :
                          <img src={base?.src ?? module.image} alt="" className="h-full w-full object-contain p-1 opacity-85 group-hover:opacity-100" />}
                      </div>
                      <span className="flex min-h-9 items-center justify-center px-1 py-1 text-center text-[12px] leading-4 text-neutral-400">{module.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#1F2329] bg-[#0A0B0D] p-4">
              <SectionTitle title="참조 이미지" />
              <div className="mt-3 grid grid-cols-5 gap-2">
                {[sourceImage, ...kit.views].map((image, index) => (
                  <div key={index} className={`relative overflow-hidden rounded-lg border ${index === 0 ? "border-brand-primary" : "border-[#1F2329]"}`}>
                    <img src={image} alt={index === 0 ? kit.character.name + " 선택 시안" : kit.labels[index - 1]} className="aspect-square w-full bg-white object-contain" />
                    {index === 0 && <Check className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-brand-primary p-0.5 text-black" />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeStep === "remesh" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-[#1F2329] bg-[#0A0B0D] p-4">
              <SectionTitle title="최적화 목적 선택" />
              <div className="mt-3 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
                {([
                  ["영상용", "500K", Grid3X3],
                  ["게임용", "80K", Gauge],
                  ["3D 프린트", "700K", Box],
                  ["애니메이션", "150K", Workflow],
                ] as const).map(([label, count, Icon]) => (
                  <button
                    key={label}
                    aria-pressed={quality === POLYGON_TARGETS[count]}
                    onClick={() => setQuality(POLYGON_TARGETS[count])}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      quality === POLYGON_TARGETS[count] ? "border-brand-primary bg-brand-primary/10" : "border-[#1F2329] bg-[#141518] hover:border-[#555A64]"
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${quality === POLYGON_TARGETS[count] ? "text-brand-primary" : "text-neutral-400"}`} />
                    <p className="mt-3 text-[14px] font-medium leading-6 text-white">{label}</p>
                    <p className="mt-1 text-[16px] font-semibold leading-6 text-brand-primary">{count}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#1F2329] bg-[#0A0B0D] p-4">
              <SectionTitle title="리메시 목표" />
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-[14px] text-neutral-400">
                  <span>목표 폴리곤</span>
                  <span className="text-[16px] font-semibold leading-6 text-white">{quality.toLocaleString("ko-KR")}</span>
                </div>
                <input aria-label="목표 폴리곤" type="range" min="10000" max="700000" step="1000" value={quality}
                  onChange={event => setQuality(event.currentTarget.valueAsNumber)} className="w-full accent-brand-primary" />
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2 text-[14px] text-neutral-300">
                {["실루엣 유지", "하드 엣지 유지", "UV 경계 유지", "쿼드 기반"].map((item) => (
                  <label key={item} className="flex items-center gap-2 rounded-lg border border-[#1F2329] bg-[#141518] px-3 py-2">
                    <input type="checkbox" defaultChecked className="accent-brand-primary" />
                    {item}
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeStep === "remesh" && (
          <button
            onClick={() => runAction()}
            disabled={isGeneratingModel}
            className="np-primary-action mb-5 mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-primary py-3 text-[14px] font-medium text-black transition hover:bg-[#F0B43A]"
          >
            {isProcessing ? <LoadingIndicator tone="current" /> : <Workflow className="h-4 w-4" />}
            {isProcessing ? "리메시 처리 중" : "리메시 적용"}
          </button>
        )}

        {activeStep === "texture" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-[#1F2329] bg-[#0A0B0D] p-4">
              <SectionTitle title="텍스처 체크" />
              <div className="mt-3 space-y-2">
                {[
                  [kit.id === STUDIO_MODEL_ID ? "TGA 텍스처 연결" : "GLB 내장 텍스처 연결", "완료"],
                  ...Array.from(new Set(kit.textures.map(map => map.part))).map(part => [
                    part + " · " + kit.textures.filter(map => map.part === part).map(map => map.channel).join(" / "), "확인",
                  ]),
                ].map(([label, level]) => (
                  <div key={label} className="flex items-center justify-between rounded-lg border border-[#1F2329] bg-[#141518] px-3 py-2.5">
                    <span className="flex items-center gap-2 text-[14px] text-neutral-300">
                      <Zap className="h-3.5 w-3.5 text-brand-primary" />
                      {label}
                    </span>
                    <span className="text-[14px] text-[#4ADE80]">{level}</span>
                  </div>
                ))}
              </div>
              <button onClick={() => runAction()} disabled={isGeneratingModel} className="np-primary-action mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-primary py-2.5 text-[14px] font-medium text-black hover:bg-[#F0B43A] disabled:cursor-not-allowed disabled:opacity-50">
                {isProcessing ? <LoadingIndicator tone="current" /> : <Zap className="h-4 w-4" />}
                {isProcessing ? "텍스처 최적화 중" : "텍스처 최적화"}
              </button>
            </div>

            <div className="rounded-xl border border-[#1F2329] bg-[#0A0B0D] p-4">
              <SectionTitle title={kit.id === STUDIO_MODEL_ID ? "원본 텍스처 맵" : "텍스처 맵 미리보기"} />
              <div className="mt-3 overflow-hidden rounded-lg border border-[#1F2329] bg-[#050505]">
                <TexturePreview map={selectedTextureMap} onSize={setMapSize} className="aspect-square w-full" />
                <div className="border-t border-[#1F2329] p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-medium text-white">{selectedTextureMap.label}</p>
                      <p className="mt-1 truncate text-[13px] text-neutral-500">{selectedTextureMap.file}</p>
                    </div>
                    <span className="shrink-0 rounded-md border border-[#2A2E36] px-2 py-1 text-[12px] text-neutral-400">
                      {selectedTextureMap.path.endsWith(".webp") ? "WebP" : "TGA"}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-[12px] text-neutral-400">
                    <span className="rounded-md bg-[#111317] px-2 py-1">{selectedTextureMap.part}</span>
                    <span className="rounded-md bg-[#111317] px-2 py-1">{selectedTextureMap.channel}</span>
                    <span className="rounded-md bg-[#111317] px-2 py-1">{mapSize?.path === selectedTextureMap.path ? mapSize.width + " × " + mapSize.height : "—"}</span>
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {kit.textures.map((map) => {
                  const isSelected = selectedTextureMap.id === map.id;
                  return (
                    <button
                      key={map.id}
                      type="button"
                      onClick={() => setSelectedTextureMapId(map.id)}
                      className={`flex min-w-0 items-center gap-1.5 rounded-lg border p-1.5 text-left transition ${
                        isSelected
                          ? "border-brand-primary bg-brand-primary/10"
                          : "border-[#1F2329] bg-[#141518] hover:border-[#555A64]"
                      }`}
                    >
                      <TexturePreview map={map} className="h-10 w-10 shrink-0 rounded-md border border-white/10" />
                      <span className="min-w-0">
                        <span className={`block truncate text-[13px] font-medium ${isSelected ? "text-brand-primary" : "text-neutral-300"}`}>
                          {map.channel}
                        </span>
                        <span className="block text-[12px] leading-[16px] text-neutral-500">{map.part}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-[#1F2329] bg-[#08090B] p-5">

        <div className="flex gap-2">
          <button
            onClick={() => {
              if (previousTarget === "turnaround") {
                onBackToWorkflow();
                return;
              }
              setActiveStep(previousTarget);
            }}
            className="flex w-[32%] items-center justify-center gap-1.5 rounded-xl border border-[#2A2E36] bg-[#0A0B0D] py-3.5 text-[14px] font-medium text-neutral-300 transition hover:bg-[#141518]"
          >
            <ArrowLeft className="h-4 w-4" />
            이전
          </button>
          <button
            disabled={isGeneratingModel || isProcessing}
            onClick={() => {
              if (nextStep) {
                if (activeStep === "remesh") onApplyStep(activeStep, quality);
                setActiveStep(nextStep);
                return;
              }
              if (appliedSteps[activeStep]) {
                onRequestSave();
                return;
              }
              runAction(onRequestSave);
            }}
            className="np-primary-action flex w-[68%] items-center justify-center gap-2 rounded-xl bg-brand-primary py-3.5 text-[14px] font-medium text-black transition hover:bg-[#F0B43A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {nextStep
              ? `다음 단계: ${STEPS[activeIndex + 1].title}`
              : isProcessing
                ? "저장 준비 중"
                : "저장하기"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

export default function ModelingGenerationPage({ onNavigate }: { onNavigate?: (page: string) => void }) {
  const resumedProject = useContext(ResumedProjectContext);
  const [project] = useState(() => resumedProject
    ? loadProjects().find(saved => saved.id === resumedProject.id)
    : undefined);
  const [generationRequested] = useState(() =>
    typeof window !== "undefined" && workflowStorage().getItem(MODEL_GENERATION_REQUEST_KEY) !== null);
  const [selectedGridImage] = useState(() => {
    // A new generation can intentionally change the source of a resumed project.
    const index = !generationRequested && project ? project.selectedGridImage : readFlow().selectedGridImage;
    return Number.isSafeInteger(index) && index >= 0 ? index : project?.selectedGridImage ?? 0;
  });
  const [studioId] = useState(() => project ? studioProjectId(project) ?? readStudioId() : readStudioId());
  const [kit] = useState(() => studioKit(studioId, selectedGridImage,
    generationRequested ? undefined : project?.workflowAssets?.moduleSetImages));
  const sourceImage = studioSource(studioId, selectedGridImage);
  const [activeStep, setActiveStep] = useState<ModelingStep>(generationRequested ? "generate" : resumedProject?.modelingStep ?? "generate");
  const [polygonCount, setPolygonCount] = useState(() => projectPolygonCount(project));
  const moduleSetCount = kit.sets.length;
  const [isGeneratingModel, setIsGeneratingModel] = useState(generationRequested);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [projectName, setProjectName] = useState(resumedProject?.name ?? kit.character.name + " 3D 모델링");
  const [selectedModuleSetId, setSelectedModuleSetId] = useState(() => {
    const stored = generationRequested ? undefined : kit.resolveSet(project?.selectedModuleSetId);
    return stored?.id ?? kit.sets[0]?.id ?? "";
  });
  const selectedModuleSet = kit.sets.find(set => set.id === selectedModuleSetId) ?? kit.sets[0];
  const savePreviewImages = kit.labels.map((_, index) =>
    kit.preview(selectedModuleSetId, index));
  const [selectedSaveViewIndex, setSelectedSaveViewIndex] = useState(() => {
    const lastView = project?.workflowAssets?.finalModelImage || project?.image;
    return Math.max(0, savePreviewImages.indexOf(lastView));
  });
  // Legacy projects always contained a stock render. Only reuse a legacy render
  // when it was explicitly chosen as the cover.
  const savedRender = selectedGridImage === (project?.selectedGridImage ?? 0) && project?.workflowAssets?.renderImage &&
    (project.sourceWorkId === kit.character.sourceWorkId || project.image === project.workflowAssets.renderImage)
    ? project.workflowAssets : undefined;
  const [environmentRender, setEnvironmentRender] = useState(() => savedRender
    ? { image: savedRender.renderImage, prompt: savedRender.renderPrompt ?? "" } : null);
  const environmentRenderImage = environmentRender?.image;
  const [renderPrompt, setRenderPrompt] = useState(environmentRender?.prompt || kit.character.environment);
  const [isRenderPromptOpen, setIsRenderPromptOpen] = useState(false);
  const [pendingRenderPrompt, setPendingRenderPrompt] = useState<string | null>(null);
  const isGeneratingEnvironmentRender = pendingRenderPrompt !== null;
  const renderPreviewImage = isGeneratingEnvironmentRender ? kit.character.render : environmentRenderImage;
  const [representativeImageSource, setRepresentativeImageSource] = useState<"turnaround" | "render">(
    environmentRenderImage && environmentRenderImage === project?.image ? "render" : "turnaround");
  const [appliedSteps, setAppliedSteps] = useState<Record<ModelingStep, boolean>>({
    generate: true,
    remesh: !generationRequested && !!project?.polygonCount,
    texture: !generationRequested && project?.status === "Completed",
  });
  const moduleWorkflowImages = kit.sets.map(set => kit.preview(set.id, 0));
  const selectedRepresentativeImage =
    representativeImageSource === "render" && environmentRenderImage
      ? environmentRenderImage
      : savePreviewImages[selectedSaveViewIndex];
  const savedWorkflowAssets = [
    { label: "이미지 생성", image: sourceImage },
    ...(environmentRenderImage ? [{ label: "환경 렌더", image: environmentRenderImage }] : []),
    { label: "모델링 완성", image: savePreviewImages[selectedSaveViewIndex] },
  ];
  const appliedPostProcessLabels = [
    appliedSteps.remesh ? "리메시" : null,
    appliedSteps.texture ? "텍스처 최적화" : null,
  ].filter((label): label is string => Boolean(label));
  const saveDate = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const handleApplyStep = (step: ModelingStep, quality: number) => {
    setAppliedSteps((prev) => ({ ...prev, [step]: true }));
    if (step === "remesh") setPolygonCount(quality);
  };

  const handleGenerateEnvironmentRender = () => {
    const prompt = renderPrompt.trim();
    if (!prompt || isGeneratingEnvironmentRender) return;
    setPendingRenderPrompt(prompt);
  };

  useEffect(() => {
    if (pendingRenderPrompt === null) return;
    const timer = window.setTimeout(() => {
      setEnvironmentRender({ image: kit.character.render, prompt: pendingRenderPrompt });
      setPendingRenderPrompt(null);
      setIsRenderPromptOpen(false);
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [pendingRenderPrompt, kit.character.render]);

  const handleBackToWorkflow = () => {
    const flow = readFlow();
    const modular = generationRequested ? !!flow.isModularSelected :
      project ? !!project.moduleSession?.isModuleListConfirmed : !!flow.isModularSelected;
    workflowStorage().setItem("neopoly:return-to-turnaround-tab", modular ? "modular" : "turnaround");
    onNavigate?.("turnaround");
  };

  useEffect(() => {
    if (!isGeneratingModel) return;

    // Consume the request on entry so leaving mid-generation cannot delay a later project.
    workflowStorage().removeItem(MODEL_GENERATION_REQUEST_KEY);
    const timer = window.setTimeout(() => setIsGeneratingModel(false), MODEL_GENERATION_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [isGeneratingModel]);

  const handleSaveProject = () => {
    if (!projectName.trim() || isGeneratingEnvironmentRender) return;
    const storage = workflowStorage();
    // Both stage pages can remain mounted. Read the latest confirmed edits at
    // save time, including changes made after going back from this screen.
    const liveModules = parseTurnaroundModuleSession(storage.getItem(TURNAROUND_MODULE_SESSION_KEY), studioId, selectedGridImage);
    const moduleSession = liveModules?.selectedGridImage === selectedGridImage ? liveModules
      : !generationRequested ? project?.moduleSession : undefined;
    const livePrompt = readJSON<{ studioId?: StudioId; projectId?: number } | null>(PROMPT_KEY, null, storage);
    const promptSession = livePrompt && (livePrompt.studioId ?? 2) === studioId && (livePrompt.projectId ?? null) === (resumedProject?.id ?? null)
      ? livePrompt : project?.promptSession;

    const generatedProject = createGeneratedProject(projectName, moduleSetCount, polygonCount, {
      studioId, selectedGridImage, selectedModuleSetId, moduleSession, promptSession,
      representativeImage: selectedRepresentativeImage,
      viewerImages: savePreviewImages,
      moduleSetTitle: selectedModuleSet?.title ?? "",
      renderImage: environmentRenderImage,
      renderPrompt: environmentRender?.prompt,
      sourceImages: [sourceImage],
      moduleSetImages: moduleWorkflowImages,
      finalModelImage: savePreviewImages[selectedSaveViewIndex],
    });
    const savedProjects = loadProjects();
    const continued = resumedProject && savedProjects.find(saved => saved.id === resumedProject.id);
    if (resumedProject && (!continued || studioProjectId(continued) !== studioId)) {
      setSaveError("원본 프로젝트를 찾을 수 없습니다. 내 프로젝트에서 다시 열어 주세요.");
      return;
    }
    const id = continued?.id ?? generatedProject.id;
    const projects = continued ? savedProjects.map(saved => {
      if (saved.id !== id) return saved;
      const previousSet = kit.resolveSet(saved.selectedModuleSetId);
      const previousSetTag = previousSet && "#" + previousSet.title.replace(/\s+/g, "");
      const ownTags = saved.tags.filter(tag => !/^#\d+(K|개모듈세트)$/.test(tag) && tag !== previousSetTag);
      return {
        ...saved, ...generatedProject, id,
        description: saved.description, referenceImages: saved.referenceImages,
        tags: Array.from(new Set([...ownTags, ...generatedProject.tags])),
      };
    }) : [generatedProject, ...savedProjects];
    if (!writeJSON(PROJECT_STORAGE_KEY, projects)) {
      setSaveError("프로젝트를 저장하지 못했습니다. 기기의 저장 공간을 확인하고 다시 시도해 주세요.");
      return;
    }
    writeJSON("neopoly_selected_project_id", id);
    setIsSaveModalOpen(false);
    onNavigate?.("projects");
  };

  return (
    <div className="np-workspace-shell flex h-[calc(100dvh-60px)] flex-col overflow-y-auto bg-[#050505] text-white custom-scrollbar lg:h-[calc(100dvh-76px)] lg:flex-row lg:overflow-hidden">
      <main className="flex min-w-0 shrink-0 flex-col lg:min-h-0 lg:flex-1">
        <WorkflowHeader
          title="3D 모델링 생성"
          section="modeling"
          currentStep={activeStep}
        />
        <ModelViewport
          kit={kit}
          activeStep={activeStep}
          polygonCount={polygonCount}
          moduleSetCount={moduleSetCount}
          isGeneratingModel={isGeneratingModel}
          selectedModuleSetId={selectedModuleSetId}
          onSelectModuleSet={id => {
            if (id === selectedModuleSetId) return;
            setSelectedModuleSetId(id);
            setEnvironmentRender(null);
            setRepresentativeImageSource("turnaround");
          }}
        />
      </main>
      <RightPanel
        kit={kit}
        activeStep={activeStep}
        sourceImage={sourceImage}
        polygonCount={polygonCount}
        setActiveStep={setActiveStep}
        appliedSteps={appliedSteps}
        onApplyStep={handleApplyStep}
        onBackToWorkflow={handleBackToWorkflow}
        onRequestSave={() => { setSaveError(""); setIsSaveModalOpen(true); }}
        isGeneratingModel={isGeneratingModel}
      />

      <AnimatePresence>
        {isSaveModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={() => setIsSaveModalOpen(false)}
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 p-3 backdrop-blur-[2px] sm:p-5"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onMouseDown={(event) => event.stopPropagation()}
              className="flex max-h-[calc(100dvh-24px)] w-full max-w-[1240px] flex-col overflow-hidden rounded-xl border border-[#2A2E36] bg-[#0A0B0D] shadow-[0_24px_80px_rgba(0,0,0,0.75)] sm:max-h-[calc(100dvh-40px)]"
            >
              <div className="flex h-16 items-center justify-between border-b border-[#1F2329] px-5">
                <div>
                  <h2 className="text-[18px] font-medium text-white">프로젝트로 저장</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSaveModalOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-white/5 hover:text-white"
                  aria-label="저장 팝업 닫기"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(300px,0.88fr)_minmax(360px,1fr)_minmax(320px,0.78fr)]">
                <section className="border-b border-[#1F2329] p-5 lg:border-b-0 lg:border-r">
                  <label htmlFor="generated-project-name" className="text-[14px] font-medium text-neutral-300">
                    프로젝트 이름
                  </label>
                  <input
                    id="generated-project-name"
                    autoFocus
                    value={projectName}
                    onChange={(event) => setProjectName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.nativeEvent.isComposing) handleSaveProject();
                    }}
                    className="mt-2 h-12 w-full rounded-lg border border-[#2A2E36] bg-[#111317] px-4 text-[15px] text-white outline-none transition focus:border-brand-primary"
                  />

                  <div className="mb-3 mt-5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-medium text-white">환경 렌더 이미지</p>
                    </div>
                    <button
                      type="button"
                      disabled={isGeneratingEnvironmentRender}
                      onClick={() => { setRenderPrompt(environmentRender?.prompt || kit.character.environment); setIsRenderPromptOpen(true); }}
                      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-[#2A2E36] bg-[#111317] px-3 text-[14px] font-medium text-neutral-200 transition hover:border-brand-primary/60 hover:text-white disabled:cursor-wait disabled:opacity-70"
                    >
                      <Sparkles className="h-4 w-4 text-brand-primary" />
                      {environmentRenderImage ? "다시 렌더" : "렌더 이미지 생성"}
                    </button>
                  </div>

                  {isRenderPromptOpen && (
                    <div className="mb-3 rounded-lg border border-[#2A2E36] bg-[#111317] p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <label htmlFor="environment-render-prompt" className="text-[14px] font-medium text-neutral-300">
                          렌더 프롬프트
                        </label>
                        <button
                          type="button"
                          onClick={() => setIsRenderPromptOpen(false)}
                          className="rounded-md p-1 text-neutral-500 transition hover:bg-white/5 hover:text-white"
                          aria-label="렌더 프롬프트 닫기"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <textarea
                        id="environment-render-prompt"
                        disabled={isGeneratingEnvironmentRender}
                        value={renderPrompt}
                        onChange={(event) => setRenderPrompt(event.target.value)}
                        className="min-h-[90px] w-full resize-none rounded-lg border border-[#2A2E36] bg-[#080A0D] px-3 py-3 text-[14px] leading-6 text-white outline-none transition focus:border-brand-primary"
                      />
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          disabled={isGeneratingEnvironmentRender || !renderPrompt.trim()}
                          onClick={handleGenerateEnvironmentRender}
                          className="np-primary-action inline-flex h-10 items-center gap-2 rounded-lg bg-brand-primary px-4 text-[14px] font-medium text-black transition hover:bg-[#F0B43A] disabled:cursor-wait disabled:opacity-70"
                        >
                          {isGeneratingEnvironmentRender ? <LoadingIndicator tone="current" /> : <Sparkles className="h-4 w-4" />}
                          생성
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="relative aspect-[16/9] overflow-hidden rounded-lg border border-dashed border-[#2A2E36] bg-[#15171B]">
                    {renderPreviewImage ? (
                      <img
                        src={renderPreviewImage}
                        alt="환경 렌더 이미지"
                        className={`h-full w-full object-cover ${isGeneratingEnvironmentRender ? "invisible" : ""}`}
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                        <Sparkles className="h-6 w-6 text-neutral-600" />
                        <p className="mt-3 text-[15px] font-medium text-neutral-300">렌더 이미지 대기 중</p>
                        <p className="mt-1 text-[14px] leading-6 text-neutral-400">생성을 눌러 배경이 포함된 이미지를 미리 보세요.</p>
                      </div>
                    )}
                    {isGeneratingEnvironmentRender && <PolygonSkeleton label="환경 렌더 이미지 생성 중" />}
                  </div>

                  {environmentRenderImage && representativeImageSource !== "render" && (
                    <button
                      type="button"
                      onClick={() => setRepresentativeImageSource("render")}
                      className="mt-3 h-10 w-full rounded-lg border border-[#2A2E36] bg-[#111317] text-[14px] font-medium text-neutral-200 transition hover:border-brand-primary/60 hover:text-white"
                    >
                      대표 이미지로 설정
                    </button>
                  )}
                  {environmentRenderImage && representativeImageSource === "render" && (
                    <p className="mt-3 flex items-center gap-2 text-[14px] leading-6 text-brand-primary">
                      <Check size={16} />대표 이미지로 선택됨
                    </p>
                  )}
                </section>

                <section className="border-b border-[#1F2329] p-5 lg:border-b-0 lg:border-r">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <p className="text-[15px] font-medium text-white">3D 모델링 미리보기</p>
                    <span className="rounded-md border border-brand-primary/25 bg-brand-primary/10 px-2.5 py-1 text-[14px] text-brand-primary">
                      {kit.labels[selectedSaveViewIndex]}
                    </span>
                  </div>

                  <div className="relative mt-3 aspect-[4/3] overflow-hidden rounded-lg border border-[#2A2E36] bg-[#15171B]">
                    <img
                      src={savePreviewImages[selectedSaveViewIndex]}
                      alt={`3D 모델링 미리보기 ${kit.labels[selectedSaveViewIndex]}`}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {savePreviewImages.map((image, index) => {
                      const isSelected = representativeImageSource === "turnaround" && selectedSaveViewIndex === index;
                      return (
                        <button
                          key={image}
                          type="button"
                          onClick={() => {
                            setSelectedSaveViewIndex(index);
                            setRepresentativeImageSource("turnaround");
                          }}
                          className={`overflow-hidden rounded-lg border text-left transition ${
                            isSelected
                              ? "border-brand-primary bg-brand-primary/8"
                              : "border-[#1F2329] bg-[#111317] hover:border-[#555A64]"
                          }`}
                        >
                          <div className="aspect-[4/3] bg-[#15171B]">
                            <img src={image} alt="" className="h-full w-full object-contain" />
                          </div>
                          <p className={`border-t border-[#1F2329] py-1.5 text-center text-[14px] ${isSelected ? "text-brand-primary" : "text-neutral-400"}`}>
                            {kit.labels[index]}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5">
                    <h3 className="text-[15px] font-medium text-white">저장 자료</h3>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {savedWorkflowAssets.map((asset) => (
                        <div key={asset.label} className="overflow-hidden rounded-lg border border-[#1F2329] bg-[#111317]">
                          <div className="aspect-square bg-[#15171B]">
                            <img src={asset.image} alt="" className="h-full w-full object-contain" />
                          </div>
                          <p className="border-t border-[#1F2329] px-2 py-1.5 text-center text-[14px] text-neutral-400">
                            {asset.label}
                          </p>
                        </div>
                      ))}
                    </div>
                    {moduleSetCount > 0 && <div className="mt-3 rounded-lg border border-[#1F2329] bg-[#111317] p-2">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[14px] font-medium text-neutral-300">생성된 모듈 세트</span>
                        <span className="text-[14px] text-neutral-500">{moduleWorkflowImages.length}개</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {moduleWorkflowImages.map((image, index) => (
                          <div key={kit.sets[index].id} className="aspect-square overflow-hidden rounded-md bg-[#15171B]">
                            <img
                              src={image}
                              alt={`모듈 세트 ${index + 1}`}
                              className="h-full w-full object-contain"
                            />
                          </div>
                        ))}
                      </div>
                    </div>}
                  </div>
                </section>

                <section className="p-5">
                  <div>
                    <h3 className="text-[15px] font-medium text-white">프로젝트 정보</h3>
                    <dl className="mt-3 divide-y divide-[#1F2329] border-y border-[#1F2329] text-[14px]">
                      {selectedModuleSet && <div className="flex items-center justify-between gap-4 py-3">
                        <dt className="text-neutral-500">모듈 세트</dt>
                        <dd className="text-right font-medium text-neutral-200">{selectedModuleSet.title}</dd>
                      </div>}
                      <div className="flex items-center justify-between gap-4 py-3">
                        <dt className="text-neutral-500">폴리곤 수</dt>
                        <dd className="font-medium text-neutral-200">{polygonCount.toLocaleString("ko-KR")}</dd>
                      </div>
                      {moduleSetCount > 0 && <div className="flex items-center justify-between gap-4 py-3">
                        <dt className="text-neutral-500">생성된 모듈 세트</dt>
                        <dd className="font-medium text-neutral-200">{moduleSetCount}개</dd>
                      </div>}
                      <div className="flex items-center justify-between gap-4 py-3">
                        <dt className="text-neutral-500">후작업</dt>
                        <dd className="text-right font-medium text-neutral-200">
                          {appliedPostProcessLabels.length > 0
                            ? appliedPostProcessLabels.join(", ")
                            : "추가 후작업 없음"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-3">
                        <dt className="text-neutral-500">생성일</dt>
                        <dd className="font-medium text-neutral-200">{saveDate}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-6">
                    <h3 className="text-[15px] font-medium text-white">저장 항목</h3>
                    <div className="mt-3 space-y-2 text-[14px] text-neutral-300">
                      {["3D 모델", environmentRenderImage ? "환경 렌더 및 3D 모델링 미리보기" : "3D 모델링 미리보기", ...(moduleSetCount ? ["모듈 세트 정보"] : [])].map((item) => (
                        <div key={item} className="flex items-center gap-2.5">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-primary/12 text-brand-primary">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                          {item}
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-[#1F2329] p-5">
                {saveError && <p role="alert" className="mr-auto text-[14px] leading-6 text-red-400">{saveError}</p>}
                <button
                  type="button"
                  onClick={() => setIsSaveModalOpen(false)}
                  className="h-11 rounded-lg border border-[#2A2E36] px-4 text-[14px] font-medium text-neutral-300 transition hover:bg-white/5"
                >
                  취소
                </button>
                <button
                  type="button"
                  disabled={!projectName.trim() || isGeneratingEnvironmentRender}
                  onClick={handleSaveProject}
                  className="np-primary-action h-11 rounded-lg bg-brand-primary px-5 text-[14px] font-medium text-black transition hover:bg-[#F0B43A] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  프로젝트 저장
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
