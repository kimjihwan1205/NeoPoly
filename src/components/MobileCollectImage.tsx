import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { NotebookPen, Star } from "lucide-react";
import { responsiveImage } from "../responsiveImage";
import { collectDestination, collectMotion, HOLD_MS, type CollectTarget, type Press } from "../collectGesture";

type Props = {
  src: string;
  label: string;
  card?: boolean;
  children: ReactNode;
  onSave?: (target: CollectTarget, src: string) => void;
};
type Point = { x: number; y: number };
type Hold = Press & { id: number; timer: number; listeners: AbortController };
const actions = [
  { id: "references", name: "레퍼런스에 저장", Icon: Star },
  { id: "notes", name: "메모에 추가", Icon: NotebookPen },
] as const;

// The gallery owns taps and swipes until the user begins collecting an image.
export default function MobileCollectImage({ src, label, card, children, onSave }: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const hold = useRef<Hold | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<(Point & { target?: CollectTarget }) | null>(null);
  const enabled = !!onSave;

  const cancel = () => {
    const current = hold.current;
    if (!current) return;
    clearTimeout(current.timer);
    current.listeners.abort();
    hold.current = null;
    if (current.active) setDrag(null);
  };

  useEffect(() => {
    if (!enabled) return;
    const node = surface.current!;
    // React delegates passive touch listeners. Prevent native panning only
    // after the hold, leaving normal vertical and horizontal swipes native.
    const preventPan = (event: TouchEvent) => {
      const press = hold.current;
      if (press && (press.active || event.timeStamp - press.timeStamp >= HOLD_MS) && event.cancelable)
        event.preventDefault();
    };
    node.addEventListener("touchmove", preventPan, { passive: false });
    return () => {
      cancel();
      node.removeEventListener("touchmove", preventPan);
    };
  }, [enabled, src]);

  const hit = (x: number, y: number) => actions.find(({ id }) => {
    const rect = tray.current?.querySelector(`[data-drop="${id}"]`)?.getBoundingClientRect();
    return rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  })?.id;
  const activate = (current: Hold) => {
    clearTimeout(current.timer);
    surface.current.setPointerCapture(current.id);
    current.active = true;
    suppressClick.current = true;
  };
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    if ((event.target as Element).closest("button:not([data-gallery-image])")) return;
    const { pointerId: id, clientX: x, clientY: y, timeStamp } = event;
    const listeners = new AbortController();
    const options = { signal: listeners.signal, capture: true };
    window.addEventListener("pointerdown", cancel, options);
    // A new press also blurs the previously focused image. Only leaving the
    // window should cancel the new gesture, not that descendant's blur.
    window.addEventListener("blur", cancel, { signal: listeners.signal });
    window.addEventListener("keydown", key => {
      if (key.key === "Escape") {
        key.preventDefault();
        cancel();
      }
    }, options);
    const timer = window.setTimeout(() => {
      if (!hold.current) return;
      activate(hold.current);
      setDrag({ x, y });
    }, HOLD_MS);
    hold.current = { id, x, y, timeStamp, timer, listeners, active: false, moved: false };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const current = hold.current;
    if (!current || current.id !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    const motion = collectMotion(current, event);
    if (motion === "tap") return;
    if (motion === "swipe") {
      // A mouse swipe can still synthesize a click on the starting image.
      suppressClick.current = true;
      return cancel();
    }
    if (!current.active) activate(current);
    current.moved = motion === "drag";
    event.stopPropagation();
    setDrag({ x, y, target: current.moved ? hit(x, y) : undefined });
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    const current = hold.current;
    if (!current || current.id !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    const target = collectDestination(current, event, current.moved ? hit(x, y) : undefined);
    cancel();
    if (!current.active && !target) return;
    suppressClick.current = true;
    event.stopPropagation();
    if (target) onSave(target, src);
  };

  const classes = card ? "relative aspect-[16/10] overflow-hidden" : "relative w-full min-w-0";
  if (!enabled) return <div className={classes}>{children}</div>;
  return <div ref={surface} className={classes + " select-none [-webkit-touch-callout:none]"}
    onPointerDownCapture={start} onPointerMoveCapture={move} onPointerUpCapture={end}
    onPointerCancel={cancel} onPointerLeave={event => {
      if (!hold.current?.active && event.pointerType === "mouse") cancel();
    }}
    onLostPointerCapture={event => { if (event.target === event.currentTarget) cancel(); }}
    onContextMenu={event => event.preventDefault()}
    onClickCapture={event => {
      if (suppressClick.current && event.detail) {
        event.preventDefault();
        event.stopPropagation();
      }
    }}>
    {children}
    <button type="button" title="레퍼런스에 저장" aria-label={label + " 레퍼런스에 저장"}
      onClick={event => { event.stopPropagation(); onSave("references", src); }}
      className={`np-dark-media absolute right-1 z-20 grid h-11 w-11 place-items-center rounded-full text-white hover:text-brand-primary ${card ? "bottom-1" : "top-1"}`}>
      <span className="np-reference-favorite-action grid h-8 w-8 place-items-center rounded-full">
        <Star size={17} aria-hidden />
      </span>
    </button>
    {drag && createPortal(<div className="pointer-events-none fixed inset-0 z-[270] font-sans">
      <div ref={tray} className="absolute inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+12px)] mx-auto flex max-w-sm gap-2 rounded-2xl border border-border-primary bg-surface-primary p-2 shadow-2xl">
        {actions.map(({ id, name, Icon }) => <div key={id} data-drop={id}
          className={`flex h-20 flex-1 flex-col items-center justify-center gap-1 rounded-lg border text-[14px] font-medium leading-6 ${drag.target === id
            ? "border-brand-primary bg-brand-primary/15 text-brand-primary" : "border-border-primary bg-surface-secondary text-text-primary"}`}>
          <Icon size={20} aria-hidden />{name}
        </div>)}
      </div>
      <img {...responsiveImage(src, "72px")} alt="" className="absolute h-14 w-[72px] rounded-lg border-2 border-brand-primary object-cover shadow-lg"
        style={{ left: Math.max(0, Math.min(window.innerWidth - 72, drag.x - 36)), top: Math.max(0, drag.y - 86) }}/>
    </div>, document.body)}
  </div>;
}
