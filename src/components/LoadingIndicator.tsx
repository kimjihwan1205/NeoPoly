import {
  getLoadingIndicatorColorClass,
  LOADING_INDICATOR_SIZE_CLASSES,
  type LoadingIndicatorSize,
  type LoadingIndicatorTone,
} from "../loadingIndicatorStyles";

type LoadingIndicatorProps = {
  size?: LoadingIndicatorSize;
  tone?: LoadingIndicatorTone;
  label?: string;
  layout?: "inline" | "stacked";
  className?: string;
};

export default function LoadingIndicator({
  size = "sm",
  tone = "brand",
  label,
  layout = "inline",
  className = "",
}: LoadingIndicatorProps) {
  const glint = (
    <span
      aria-hidden="true"
      className={`np-polygon-glint ${LOADING_INDICATOR_SIZE_CLASSES[size]} shrink-0 ${getLoadingIndicatorColorClass(tone)}`}
    />
  );

  if (!label) return glint;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center ${
        layout === "stacked" ? "flex-col gap-3 text-center" : "gap-2"
      } ${className}`}
    >
      {glint}
      <span className="text-[14px] leading-6 text-white">{label}</span>
    </div>
  );
}
