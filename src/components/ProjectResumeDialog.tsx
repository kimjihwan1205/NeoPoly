import { responsiveImage } from "../responsiveImage";
import { useMobileMode } from "../demoMode";
import { useId, useState } from "react";
import { ArrowRight, Image as ImageIcon, X } from "lucide-react";
import ModalLayer from "./ModalLayer";
import { loadProjects, type Project } from "./ProjectPage";
import { getStageLabel, hasPreparedResults } from "../projectResume";

/** Pick a saved project; choosing a card continues it right away. */
export default function ProjectResumeDialog({ onClose, onSelect }: {
  onClose: () => void;
  onSelect: (project: Project) => void;
}) {
  const mobile=useMobileMode();
  const titleId = useId();
  const [projects] = useState(() =>
    [...loadProjects()].sort((a, b) => Number(hasPreparedResults(b)) - Number(hasPreparedResults(a)) || Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))));

  return (
    <ModalLayer
      onClose={onClose}
      aria-labelledby={titleId}
      className="fixed inset-0 z-[200] flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-6"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="np-project-resume flex max-h-[92dvh] w-full max-w-[1040px] flex-col overflow-hidden rounded-t-[16px] border border-border-primary bg-surface-primary font-sans text-text-primary shadow-[0_22px_60px_rgba(0,0,0,0.5)] sm:max-h-[84dvh] sm:rounded-[14px]">
        <header className="flex shrink-0 items-center justify-between gap-4 pb-4 pl-5 pr-3 pt-4 sm:pl-6">
          <h2 id={titleId} className="text-[18px] font-semibold leading-[28px]">프로젝트 이어서 시작</h2>
          <button type="button" onClick={onClose} aria-label="프로젝트 선택 닫기" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:text-text-primary">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <ul className="custom-scrollbar grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-1 sm:grid-cols-3 sm:gap-4 sm:px-6 lg:grid-cols-4">
          {projects.map((project) => {
            const canResume = hasPreparedResults(project);
            const stage = getStageLabel(mobile ? "Turnaround" : project.status);
            return <li key={project.id}>
              <button
                type="button"
                disabled={!canResume}
                title={canResume ? "이어서 시작" : "이 프로젝트는 이어서 작업할 수 없어요."}
                onClick={() => onSelect(project)}
                aria-label={canResume ? `${project.name}, ${stage} 단계에서 이어서 시작` : `${project.name}, 이어서 작업할 수 없음`}
                className={`${canResume ? "group" : ""} disabled:opacity-40 disabled:cursor-not-allowed block w-full overflow-hidden rounded-lg border border-border-primary bg-bg-dark text-left transition-colors enabled:hover:border-brand-primary focus-visible:border-brand-primary focus-visible:outline-none`}
              >
                <span className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-surface-secondary text-text-secondary">
                  {project.image
                    ? <img {...responsiveImage(project.image, "128px")} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                    : <ImageIcon className="h-6 w-6" aria-hidden="true" />}
                </span>
                <span className="block px-3 pb-3 pt-2.5">
                  <span className="block truncate text-[15px] font-semibold leading-[24px]">{project.name}</span>
                  <span className="mt-0.5 flex items-center justify-between gap-2 text-[13px] leading-[20px] text-text-secondary">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: project.statusColor }} aria-hidden="true" />
                      <span className="truncate">{stage}</span>
                    </span>
                    <span className="shrink-0 group-hover:hidden group-focus-visible:hidden">{project.date}</span>
                    <span className="hidden shrink-0 items-center gap-1 font-medium text-brand-primary group-hover:flex group-focus-visible:flex">
                      이어서 시작 <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </span>
                </span>
              </button>
            </li>;
          })}
        </ul>
      </div>
    </ModalLayer>
  );
}
