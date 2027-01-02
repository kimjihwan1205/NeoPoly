import { responsiveImage } from "../responsiveImage";
import { Box, ImageIcon, Maximize2, X } from "lucide-react";
import { useRef, useState } from "react";
import { studioProjectId } from "../studioCharacters";
import { productGallery } from "../productDetailLayout";
import ArtworkViewer, { ModelPoster, previewFile } from "./ArtworkViewer";
import type { Project } from "./ProjectPage";

// Project IDs from the workflow are local timestamps. Only the demo projects
// have the same IDs as the corresponding works in Discover.
export function projectModelId(project: Pick<Project, "id" | "sourceWorkId" | "workflowAssets">) {
  return studioProjectId(project) ?? (previewFile(project.id) ? project.id : null);
}

type ProjectViewerProps = {
  project: Project;
  images: string[];
  modelId: number | null;
};

export default function ProjectViewer({ project, images, modelId }: ProjectViewerProps) {
  const gallery = productGallery(images.map((_, i) => i), modelId !== null);
  const [selected, setSelected] = useState<"model" | number>(modelId !== null ? "model" : 0);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [magnified, setMagnified] = useState(false);
  const image = selected === "model" ? null : images[selected];

  return (
    <section className="min-w-0 rounded-lg border border-[#181A1F] bg-surface-primary p-3 sm:p-4" aria-label="모델링 뷰어">
      <h3 className="mb-3 text-[16px] font-semibold leading-6 text-[#F5F5F5]">모델링 뷰어</h3>
      <div className="np-dark-media np-viewer-media relative flex h-[clamp(320px,50dvh,440px)] items-center justify-center overflow-hidden rounded-lg bg-[#050505] lg:h-[500px]">
        {selected === "model" && modelId !== null ? (
          failed ? (
            <ModelPoster id={modelId} failed onClick={() => setFailed(false)} />
          ) : (
            <ArtworkViewer id={modelId} title={project.name} onError={() => setFailed(true)} />
          )
        ) : image ? (
          <>
            <button
              type="button"
              onClick={() => dialog.current?.showModal()}
              title="크게 보기"
              aria-label="크게 보기"
              className="absolute left-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-black/45 text-neutral-200 hover:text-white"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <img loading="lazy" {...responsiveImage(image, "(min-width: 1024px) 50vw, 100vw")} referrerPolicy="no-referrer" alt={project.name + " 작업 이미지"} className="max-h-full max-w-full object-contain" />
            <dialog
              ref={dialog}
              onClose={() => setMagnified(false)}
              aria-label={project.name + " 작업 이미지 크게 보기"}
              className="m-auto max-h-[94dvh] w-[min(98vw,1280px)] max-w-none rounded-xl border border-[#2A2E36] bg-[#08090B] pt-12 backdrop:bg-black/75 backdrop:backdrop-blur-sm sm:p-3 sm:pt-12"
              onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
            >
              <button
                type="button"
                aria-label="닫기"
                onClick={() => dialog.current?.close()}
                className="absolute right-2 top-1.5 grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-black/60 text-white"
              >
                <X size={18} />
              </button>
              <div className="max-h-[calc(94dvh-64px)] overflow-auto overscroll-contain">
                <button type="button" aria-label={magnified ? "이미지 맞춤" : "이미지 확대"} aria-pressed={magnified}
                  onClick={() => setMagnified(value => !value)}
                  className={magnified ? "block w-[200%] cursor-zoom-out" : "block w-full cursor-zoom-in"}>
                  <img loading="lazy" {...responsiveImage(image, "100vw")} alt={project.name + " 작업 이미지 확대"} referrerPolicy="no-referrer"
                    className={magnified ? "w-full" : "mx-auto max-h-[calc(94dvh-64px)] max-w-full object-contain"} />
                </button>
              </div>
            </dialog>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 px-3 text-center text-[14px] leading-6 text-neutral-400">
            <ImageIcon className="h-10 w-10" />
            <span>아직 대표 이미지가 없습니다.</span>
            <span>노트나 레퍼런스를 연결한 뒤 작업 단계에서 이미지를 확정하세요.</span>
          </div>
        )}
      </div>
      {gallery.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 sm:mt-4 sm:gap-3" role="group" aria-label="프로젝트 보기 선택">
          {gallery.map(item => (
            <button
              key={item}
              type="button"
              aria-label={item === "model" ? "3D 모델" : `작업 이미지 ${item + 1}`}
              aria-pressed={selected === item}
              onClick={() => { setFailed(false); setSelected(item); }}
              className={`flex h-[54px] w-[68px] shrink-0 items-center justify-center gap-1 overflow-hidden rounded-lg border-2 text-[14px] font-semibold leading-6 transition sm:h-[68px] sm:w-[88px] ${
                selected === item ? "border-brand-primary text-brand-primary" : "border-[#2A2E36] text-text-secondary opacity-70 hover:border-[#6E737B] hover:opacity-100"
              }`}
            >
              {item === "model" ? (
                <><Box size={16} />3D</>
              ) : (
                <img referrerPolicy="no-referrer" loading="lazy" {...responsiveImage(images[item], "88px")} alt="" className="h-full w-full object-cover" />
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
