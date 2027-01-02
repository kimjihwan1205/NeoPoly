import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { Minus, Plus, X, Bookmark, NotebookPen } from "lucide-react";
import { imageDimensions, responsiveImage } from "../responsiveImage";
import ModalLayer from "./ModalLayer";

type Point = { x: number; y: number };
type Props = { src: string; alt: string; onClose: () => void; focus?: Point; onSave?: (target: "notes" | "references") => void };
const center = { x: 0, y: 0 };
const fit = { x: 0.5, y: 0.5, scale: 1 };
const maxScale = 6;
const control = "grid h-11 min-w-11 place-items-center rounded-lg hover:bg-white/10 disabled:opacity-40";

function gesture(pointers: Map<number, Point>) {
  const [a, b] = pointers.values();
  return b
    ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }
    : { ...a, span: 0 };
}

// Keep the focal point in image coordinates so a phone rotation preserves it.
function offset(dimension: number, viewport: number, focus: number) {
  const limit = Math.max(0, (dimension - viewport) / 2);
  return Math.max(-limit, Math.min(limit, (0.5 - focus) * dimension));
}

export default function GalleryZoom({ src, alt, onClose, focus, onSave }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const tap = useRef<Point | null>(null);
  const [view, setView] = useState(() => focus ? { ...focus, scale: 3 } : fit);
  const [image, setImage] = useState(() => imageDimensions(src));
  const [size, setSize] = useState({ width: 0, height: 0 });
  const aspect = (image.width || 1) / (image.height || 1);
  const width = Math.min(size.width, size.height * aspect);
  const height = width / aspect;
  const x = offset(width * view.scale, size.width, view.x);
  const y = offset(height * view.scale, size.height, view.y);

  useLayoutEffect(() => {
    const node = stage.current!;
    const measure = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Pinch, drag and button zoom all move the same point on the image from
  // one screen position to another. Coordinates are relative to the stage center.
  const move = (factor: number, from = center, to = from) => {
    if (!width || !height) return;
    setView(current => {
      const scale = Math.min(maxScale, Math.max(1, current.scale * factor));
      if (scale === 1) return fit;
      const ratio = scale / current.scale;
      const dx = offset(width * current.scale, size.width, current.x);
      const dy = offset(height * current.scale, size.height, current.y);
      return {
        scale,
        x: 0.5 + ((from.x - dx) * ratio - to.x) / (width * scale),
        y: 0.5 + ((from.y - dy) * ratio - to.y) / (height * scale),
      };
    });
  };
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || pointers.current.size >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const pos = point(event);
    tap.current = pointers.current.size ? null : pos;
    pointers.current.set(event.pointerId, pos);
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const active = pointers.current;
    if (!active.has(event.pointerId)) return;
    const pos = point(event);
    if (tap.current && Math.hypot(pos.x - tap.current.x, pos.y - tap.current.y) < 5) return;
    tap.current = null;
    const before = gesture(active);
    active.set(event.pointerId, pos);
    const after = gesture(active);
    move(before.span ? after.span / before.span : 1, before, after);
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(event.pointerId)) return;
    if (tap.current && event.type === "pointerup") {
      if (view.scale > 1) setView(fit);
      else move(3, tap.current, center);
    }
    tap.current = null;
  };

  return <ModalLayer aria-label={alt + " 크게 보기"} onClose={onClose}
    className="np-dark-media np-viewer-media fixed inset-0 z-[550] flex flex-col bg-[#050505] font-sans text-[14px] leading-6 text-white"
    onKeyDown={event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      switch (event.key) {
        case "+": case "=": move(1.5); break;
        case "-": move(1 / 1.5); break;
        case "0": setView(fit); break;
        case "ArrowLeft": move(1, center, { x: 64, y: 0 }); break;
        case "ArrowRight": move(1, center, { x: -64, y: 0 }); break;
        case "ArrowUp": move(1, center, { x: 0, y: 64 }); break;
        case "ArrowDown": move(1, center, { x: 0, y: -64 }); break;
        default: return;
      }
      event.preventDefault();
    }}>
    <header className="flex shrink-0 items-center gap-1 px-3 pb-1 pt-[max(4px,env(safe-area-inset-top))]">
      <button type="button" className={control} aria-label="이미지 축소" disabled={view.scale === 1} onClick={() => move(1 / 1.5)}><Minus size={18} /></button>
      <output className="w-12 text-center tabular-nums">{Math.round(view.scale * 100)}%</output>
      <button type="button" className={control} aria-label="이미지 확대" disabled={view.scale >= maxScale} onClick={() => move(1.5)}><Plus size={18} /></button>
      <button type="button" className={control} onClick={() => setView(fit)}>전체</button>
      <button type="button" className={control + " ml-auto"} onClick={onClose} aria-label="닫기"><X size={20} /></button>
    </header>
    <div ref={stage} className={`min-h-0 flex-1 touch-none overflow-hidden select-none ${view.scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
      onPointerDown={down} onPointerMove={drag} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <img {...responsiveImage(src, "300vw")} alt={alt} draggable={false} className="pointer-events-none h-full w-full object-contain"
        onLoad={({ currentTarget }) => setImage({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })}
        style={{ transform: `translate3d(${x}px, ${y}px, 0) scale(${view.scale})` }} />
    </div>
    {onSave && <div className="flex shrink-0 justify-center gap-6 pb-[env(safe-area-inset-bottom)]">
      <button type="button" className="flex min-h-11 items-center gap-2" onClick={() => onSave("references")}><Bookmark size={16}/>레퍼런스</button>
      <button type="button" className="flex min-h-11 items-center gap-2" onClick={() => onSave("notes")}><NotebookPen size={16}/>메모</button>
    </div>}
  </ModalLayer>;
}
