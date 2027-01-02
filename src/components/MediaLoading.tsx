import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BURST_MS, DISSOLVE_MS, playFirstLight, symbolPath } from "./firstLight";
import { PolygonSkeleton } from "./PolygonSkeleton";

type Generation = {
  duration: number;
  stages?: readonly string[];
  isReady: () => boolean;
};

function GenerationProgress({ duration, stages }: Generation) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (!stages?.length) return;
    const timers = [.30, .56, .78].map((start, index) =>
      window.setTimeout(() => setStage(index + 1), duration * start),
    );
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [duration, stages]);

  return (
    <div className="np-model-generating">
      {stages?.length ? <p key={stage}>{stages[stage]}</p> : null}
      <div aria-hidden>
        <span style={{ animationDuration: `${duration - DISSOLVE_MS}ms` }} />
      </div>
    </div>
  );
}

// A real download can outlast the demo. Keep the same waiting animation
// if it does, without replaying the burst or forcing a second delay.
export function MediaLoading({ generation, silent = false }: { generation?: Generation; silent?: boolean }) {
  const [phase, setPhase] = useState<"skeleton" | "burst" | "waiting" | "static" | "dissolve">(
    generation ? "burst" : "skeleton",
  );
  const duration = useRef(generation?.duration);
  const isReady = useRef(generation?.isReady);
  const canvas = useRef<HTMLCanvasElement>(null);
  const skeleton = phase === "skeleton";
  const animate = !skeleton && phase !== "static";
  const showMark = !skeleton && phase !== "dissolve";
  useLayoutEffect(() => { isReady.current = generation?.isReady; }, [generation?.isReady]);
  useEffect(() => {
    if (skeleton) {
      const timer = window.setTimeout(() => setPhase("burst"), 1000);
      return () => window.clearTimeout(timer);
    }
    if (!animate || !canvas.current) return;
    return playFirstLight(canvas.current, setPhase, duration.current ? {
      duration: duration.current,
      isReady: () => !!isReady.current?.(),
    } : undefined);
  }, [skeleton, animate]);

  return (
    <div className="np-view-loading" role={silent ? undefined : "status"} aria-hidden={silent || undefined}
      aria-label={!silent && generation && !generation.stages ? "이미지 생성 중" : undefined}
      data-phase={phase} style={{ "--np-burst": `${BURST_MS}ms` } as React.CSSProperties}>
      {skeleton && (
        <div className="np-model-skeleton" aria-hidden>
          <PolygonSkeleton />
          <div className="np-view-modes">{Array.from({ length: 5 }, (_, i) => <i key={i} />)}</div>
          <div className="np-view-tools">{Array.from({ length: 4 }, (_, i) => <i key={i} />)}</div>
        </div>
      )}
      {animate && <canvas ref={canvas} aria-hidden />}
      {phase === "static" && <PolygonSkeleton />}
      {showMark && (
        <svg aria-hidden width="54.6" height="31.2" viewBox="-21 -12 42 24">
          <path fill="#fffdfa" d={symbolPath} />
        </svg>
      )}
      {generation ? (
        <GenerationProgress {...generation} />
      ) : (
        <span className={showMark ? "np-model-wait" : "sr-only"}>3D 모델 불러오는 중</span>
      )}
    </div>
  );
}
