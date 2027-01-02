type PolygonSkeletonProps = {
  className?: string;
  label?: string;
};

export function PolygonSkeleton({ className = "", label }: PolygonSkeletonProps) {
  return (
    <span
      className={`np-polygon-skeleton ${className}`}
      role={label ? "status" : undefined}
      aria-hidden={label ? undefined : true}
    >
      <span className="np-polygon-mesh" aria-hidden />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
