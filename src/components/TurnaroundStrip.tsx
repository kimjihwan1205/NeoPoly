import { useRef, useState, type PointerEvent } from "react";
import { MoveHorizontal } from "lucide-react";
import { imageDimensions, responsiveImage } from "../responsiveImage";
import { FRAME_RATIOS, frameStyle, type ImageFrame } from "../galleryFraming";
import type { ViewBox } from "../sheetAnalysis";

type Props = {
  src: string;
  alt: string;
  views: ViewBox[];
  coverFrame?: ImageFrame;
  onZoom?: (focus?: { x: number; y: number }) => void;
};

export default function TurnaroundStrip(props: Props) {
  return <Strip key={props.src} {...props} />;
}

function Strip({ src, alt, views, onZoom, coverFrame }: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const mouse = useRef<{ x: number; start: number; moved: boolean } | null>(null);
  const [page, setPage] = useState(0);
  const [source, setSource] = useState("");
  const [ratio, setRatio] = useState(() => {
    const { width, height } = imageDimensions(src);
    return width && height ? width / height : 2;
  });
  const slides = [null, ...views];
  const select = (index: number) => {
    const node = rail.current;
    if (!node) return;
    node.scrollTo({ left: node.clientWidth * index, behavior: Math.abs(index - page) > 1 ? "instant" : "auto" });
  };

  // Phones use native scrolling on both axes. Add drag for a mouse in the phone preview.
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const state = mouse.current;
    if (!state || event.pointerType !== "mouse" || event.buttons !== 1) return;
    const delta = event.clientX - state.x;
    if (!state.moved && Math.abs(delta) < 5) return;
    const node = event.currentTarget;
    if (!state.moved) {
      state.moved = true;
      node.setPointerCapture(event.pointerId);
      node.style.scrollSnapType = "none";
    }
    node.scrollTo({ left: state.start - delta, behavior: "instant" });
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (!mouse.current || event.pointerType !== "mouse") return;
    const state = mouse.current;
    mouse.current = null;
    if (!state.moved) return;
    const node = event.currentTarget;
    const travel = node.scrollLeft - state.start;
    const steps = Math.abs(travel) > node.clientWidth * 0.15 ? Math.sign(travel) : 0;
    node.style.removeProperty("scroll-snap-type");
    select(Math.round(state.start / node.clientWidth) + steps);
  };

  return <div className="min-w-0 w-full" role="group" aria-label={alt + " 방향별 보기"}>
    <div ref={rail}
      className="scrollbar-hide flex w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain select-none motion-safe:scroll-smooth motion-safe:transition-[aspect-ratio] motion-safe:duration-200"
      style={{ aspectRatio: page && views.length ? 0.7 : coverFrame ? FRAME_RATIOS.mobile : ratio, maxHeight: page && views.length ? "62svh" : undefined }}
      onScroll={({ currentTarget }) => {
        if (currentTarget.clientWidth) setPage(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth));
      }}
      onPointerDown={event => {
        if (event.pointerType === "mouse" && event.button === 0)
          mouse.current = { x: event.clientX, start: event.currentTarget.scrollLeft, moved: false };
      }}
      onPointerMove={drag} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      {slides.map((box, index) => {
        const label = index ? `${index}번째 방향` : "전체";
        const picture = box ? (
          // Reuse the overview's selected WebP and show only the normalized view.
          <span className="block" style={{
            aspectRatio: ratio * box.width / box.height,
            width: `min(100%, ${100 * ratio * box.width / box.height}cqh)`,
            backgroundImage: source ? `url(${JSON.stringify(source)})` : undefined,
            backgroundSize: `${100 / box.width}% ${100 / box.height}%`,
            backgroundPosition: `${box.width < 1 ? 100 * box.x / (1 - box.width) : 0}% ${box.height < 1 ? 100 * box.y / (1 - box.height) : 0}%`,
          }} />
        ) : (
          <img {...responsiveImage(src, page ? "min(400vw, 1800px)" : "100vw")} loading={coverFrame ? "eager" : "lazy"} draggable={false} alt={alt}
            className={"pointer-events-none h-full w-full " + (coverFrame ? "object-cover" : "object-contain")}
            style={coverFrame ? frameStyle(coverFrame) : undefined}
            onLoad={({ currentTarget }) => {
              setSource(currentTarget.currentSrc);
              setRatio(currentTarget.naturalWidth / currentTarget.naturalHeight);
            }} />
        );
        const classes = "flex h-full w-full shrink-0 snap-center items-center justify-center overflow-hidden [container-type:size]";
        return onZoom ? (
          <button key={index} data-gallery-image type="button" className={classes + " cursor-zoom-in active:cursor-grabbing"}
            tabIndex={index === page ? 0 : -1} aria-label={`${alt} ${label} 크게 보기`}
            onClick={() => onZoom(box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : undefined)}>
            {picture}
          </button>
        ) : <div key={index} className={classes + " cursor-grab active:cursor-grabbing"}>{picture}</div>;
      })}
    </div>
    {views.length > 0 && <div className="flex items-center justify-center font-sans text-[12px] leading-[18px] text-text-secondary">
      <MoveHorizontal size={16} aria-hidden className="mr-1 shrink-0" />
      {slides.map((_, index) => <button key={index} type="button" aria-pressed={page === index}
        aria-label={index ? `${index}번째 방향 보기` : "전체 보기"} onClick={() => select(index)}
        className="h-10 w-9 min-w-0 shrink rounded-md tabular-nums hover:text-text-primary aria-pressed:font-semibold aria-pressed:text-brand-primary">
        {index || "전체"}
      </button>)}
    </div>}
  </div>;
}
