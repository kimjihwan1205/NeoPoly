import { useContext, type ReactNode } from "react";
import { ResumedProjectContext } from "../projectResume";
import type {
  WorkflowProgressSection,
  WorkflowProgressStep,
} from "../workflowProgress";
import { WORKFLOW_HEADER_CLASS } from "../workflowLayout";
import WorkflowProgress from "./WorkflowProgress";

type WorkflowHeaderProps = {
  title: ReactNode;
  section: WorkflowProgressSection;
  currentStep: WorkflowProgressStep;
  actions?: ReactNode;
  className?: string;
};

export default function WorkflowHeader({
  title,
  section,
  currentStep,
  actions,
  className = "",
}: WorkflowHeaderProps) {
  const resumed = useContext(ResumedProjectContext);
  // The prompt holds the project's own text and references; later stages show prepared samples.
  const isSample = resumed && !resumed.hasOwnResults && currentStep !== "prompt";
  const resumedLabel = resumed && (
    <p className="truncate text-[12px] leading-[18px] text-neutral-400">
      {resumed.name}{isSample && " · 결과는 시연용 샘플"}
    </p>
  );
  return (
    <header className={`${WORKFLOW_HEADER_CLASS} ${className}`}>
      <div className={`min-w-0 ${typeof title === "string" ? "" : "flex items-center gap-4"}`}>
        {typeof title === "string" ? (
          <h1 className="truncate text-[22px] font-medium tracking-tight text-white">
            {title}
          </h1>
        ) : (
          title
        )}
        {typeof title === "string" ? resumedLabel : resumedLabel && <div className="hidden min-w-0 sm:block">{resumedLabel}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {actions}
        <WorkflowProgress section={section} currentStep={currentStep} />
      </div>
    </header>
  );
}
