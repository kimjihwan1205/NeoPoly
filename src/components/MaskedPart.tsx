import { useId } from "react";
import { bounds, ORC_HEIGHT, ORC_WIDTH, type Part, type Point } from "../turnaroundParts";

export const pointList = (path: Point[]) => path.map(point => point.join(",")).join(" ");

export function MaskedPart({ part, source }: { part: Part; source: string }) {
  const id = useId().replace(/:/g, "");
  // Remove the empty torso between a left/right pair when fitting thumbnails.
  return <span className="flex h-full w-full items-center justify-center gap-1" aria-hidden="true">
    {part.paths.map((path, index) => {
      const clipId = id + "-" + index;
      const box = bounds([path]);
      return <svg key={index} viewBox={[box.x, box.y, box.width, box.height].join(" ")}
        className="h-full min-w-0 flex-1"
        preserveAspectRatio={part.paths.length === 1 ? "xMidYMid" : index ? "xMinYMid" : "xMaxYMid"}>
        <defs><clipPath id={clipId}><polygon points={pointList(path)} /></clipPath></defs>
        <image href={source} preserveAspectRatio="none" width={ORC_WIDTH} height={ORC_HEIGHT} clipPath={`url(#${clipId})`} />
      </svg>;
    })}
  </span>;
}
