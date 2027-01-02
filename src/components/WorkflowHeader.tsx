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
  const resumedLabel = resumed && (
    <p className="truncate text-[12px] leading-[18px] text-neutral-400">
      {resumed.name}
    </p>
  );
  return (
    <header className={`${WORKFLOW_HEADER_CLASS} ${className}`}>
      <div className={`min-w-0 ${typeof title === "string" ? "" : "flex items-center gap-4"}`}>
        {typeof title === "string" ? (
          <h1 className="truncate text-[16px] font-semibold leading-6 sm:text-[20px] sm:leading-[30px] text-white">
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
