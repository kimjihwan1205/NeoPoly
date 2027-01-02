import { useRef, useState } from "react";
import { Monitor, Smartphone, Sparkles, RotateCcw, Move } from "lucide-react";
import { FRAME_RATIOS, frameStyle, imageFrame, moveFrame, recommendFrame, subjectBounds, type CoverDevice, type ImageFrame } from "../galleryFraming";
import type { PublicationDraft } from "../publication";
import { responsiveImage } from "../responsiveImage";
import type { SheetViews } from "../useGalleryAnalysis";
import TurnaroundStrip from "./TurnaroundStrip";

type Props = {
  draft: PublicationDraft;
  suggestions: SheetViews;
  update: (changes: Partial<PublicationDraft>) => void;
};

const screens = { desktop: "PC", mobile: "모바일" };
const devices = Object.keys(screens) as CoverDevice[];
const meta = "text-[12px] leading-[18px] text-text-secondary";

export function coverPreview(draft: PublicationDraft, device: CoverDevice, sheet = false) {
  return imageFrame(draft.coverFrames?.[device] ?? recommendFrame(draft.image, device, draft.category, sheet));
}

export function PublicationPreview({ draft }: { draft: PublicationDraft }) {
  const sheet = !!draft.sheetViews?.[draft.image];
  return <div className="grid items-start gap-4 sm:grid-cols-[1.875fr_1fr]">
    {devices.map(device => <figure key={device}>
      <figcaption className={meta + " mb-1.5"}>{screens[device]} · {device === "mobile" ? "16:10" : "3:1"}</figcaption>
      <div className="overflow-hidden rounded-lg bg-[#050505]" style={{aspectRatio: FRAME_RATIOS[device]}}>
        <img {...responsiveImage(draft.image, "720px")} alt={screens[device] + " 대표 이미지"} className="h-full w-full object-cover"
          style={frameStyle(coverPreview(draft, device, sheet))} />
      </div>
    </figure>)}
  </div>;
}

export default function PublicationFraming({ draft, suggestions, update }: Props) {
  const [device, setDevice] = useState<CoverDevice>("mobile");
  const [preview, setPreview] = useState("");
  const drag = useRef<{id: number; x: number; y: number; frame: ImageFrame} | null>(null);
  const sheets = draft.images.filter(src => suggestions[src]?.length || draft.sheetViews?.[src]?.length);
  const suggested = (src: string) => suggestions[src]?.length ? suggestions[src] : draft.sheetViews[src];
  const enabled = (src: string) => !!(draft.sheetViews?.[src] ?? suggestions[src])?.length;
  const isSheet = sheets.includes(draft.image);
  const screen = screens[device];
  const frame = coverPreview(draft, device, isSheet);
  const setFrame = (change?: ImageFrame) => update({coverFrames: {...draft.coverFrames, [device]: change}});
  const reset = () => setFrame();
  const auto = !draft.coverFrames?.[device];
  const subject = subjectBounds(draft.image);
  const focus = subject && ["캐릭터","크리처"].includes(draft.category) && !isSheet;
  const pending = draft.images.some(src => !suggestions[src]);
  return <section className="space-y-4 rounded-xl border border-border-primary bg-surface-primary p-3 sm:p-4" aria-label="상세 이미지 설정">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-[16px] font-semibold leading-6">대표 이미지 영역</h3>
      <div role="group" aria-label="기기별 구도" className="flex rounded-lg bg-bg-dark p-1">
        {devices.map(key => {
          const Icon = key === "mobile" ? Smartphone : Monitor;
          return <button key={key} type="button" aria-pressed={device === key} onClick={() => setDevice(key)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-text-secondary aria-pressed:bg-surface-secondary aria-pressed:text-brand-primary">
            <Icon size={15}/>{screens[key]}
          </button>;
        })}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {auto && focus && <span className="inline-flex items-center gap-1 font-semibold text-brand-primary"><Sparkles size={15}/>AI 추천</span>}
      <span className={meta}>{frame.fit ? "원본 전체를 표시합니다." : auto && focus ? "캐릭터가 잘 보이도록 구도를 맞췄어요." : "이미지를 드래그해 위치를 조절하세요."}</span>
    </div>
    <div className={device === "mobile" ? "mx-auto max-w-[390px]" : ""}>
      <div role="group" aria-label={screen + " 대표 이미지 위치"} tabIndex={frame.fit ? -1 : 0}
        className={"relative overflow-hidden rounded-lg bg-[#050505] outline-brand-primary select-none " + (frame.fit ? "" : "cursor-grab touch-none active:cursor-grabbing")}
        style={{ aspectRatio: FRAME_RATIOS[device] }}
        onPointerDown={event => {
          if (frame.fit || !event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {id:event.pointerId, x:event.clientX, y:event.clientY, frame};
        }}
        onPointerMove={event => {
          const start = drag.current;
          if (!start || start.id !== event.pointerId) return;
          const node = event.currentTarget;
          const img = node.querySelector("img");
          if (!img?.naturalHeight) return;
          const next = moveFrame(start.frame, img.naturalWidth/img.naturalHeight, node.clientWidth, node.clientHeight,
            event.clientX - start.x, event.clientY - start.y);
          if (next.x !== frame.x || next.y !== frame.y) setFrame(next);
        }}
        onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={event => {
          if (frame.fit || !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key)) return;
          event.preventDefault();
          const x = event.key === "ArrowLeft" ? 0.04 : event.key === "ArrowRight" ? -0.04 : 0;
          const y = event.key === "ArrowUp" ? 0.04 : event.key === "ArrowDown" ? -0.04 : 0;
          setFrame(imageFrame({...frame, x:frame.x+x, y:frame.y+y}));
        }}>
        <img {...responsiveImage(draft.image, "1100px")} alt={screen + " 대표 이미지 미리보기"} draggable={false}
          className="pointer-events-none h-full w-full object-cover" style={frameStyle(frame)} />
        {!frame.fit && <div aria-hidden className="np-dark-media pointer-events-none absolute inset-0 flex justify-between border border-white/15 p-2">
          <span className="h-fit rounded bg-black/55 px-2 text-[12px] text-white">{device === "mobile" ? "16:10" : "3:1"}</span>
          <Move size={24} className="rounded bg-black/55 p-1 text-white" />
        </div>}
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <label className="flex min-h-10 min-w-[150px] flex-1 items-center gap-2">
        <input type="range" min="100" max="300" step="1" aria-label={screen + " 대표 이미지 확대율"} value={frame.fit ? 100 : Math.round(frame.zoom*100)}
          onChange={e => setFrame({...frame, fit:false, zoom:Number(e.target.value)/100})} className="h-8 w-full min-w-0 flex-1 accent-[var(--color-brand-primary)]" />
        <span className="w-11 text-right tabular-nums">{frame.fit ? "맞춤" : Math.round(frame.zoom*100) + "%"}</span>
      </label>
      <div className="flex gap-3">
        <button type="button" className="min-h-10 text-text-secondary aria-pressed:text-brand-primary" aria-pressed={!!frame.fit}
          onClick={() => setFrame({...frame, fit:!frame.fit})}>{frame.fit ? "화면 채우기" : "전체 맞춤"}</button>
        <button type="button" onClick={reset} disabled={auto} className="inline-flex min-h-10 items-center gap-1 text-brand-primary disabled:text-text-tertiary">
          <RotateCcw size={14}/>{focus ? "AI 추천 복원" : "초기화"}
        </button>
      </div>
    </div>
    {pending ? <p className={meta} role="status">턴어라운드를 찾고 있어요…</p> : sheets.length > 0 && <div className="space-y-2 border-t border-border-primary pt-4">
      <h3 className="flex flex-wrap items-center gap-2 text-[16px] font-semibold leading-6">모바일 턴어라운드 <span className="text-[12px] font-normal leading-[18px] text-brand-primary">{sheets.length}장 자동 감지</span></h3>
      <p className={meta}>전체 이미지를 먼저 보여주고, 옆으로 넘기면 한 방향씩 크게 보여줍니다.</p>
      {sheets.map((src,i) => <div key={src} className="rounded-lg border border-border-primary bg-bg-dark p-2">
        <div className="flex flex-wrap items-center gap-x-3">
          <button type="button" className="flex min-h-11 flex-1 items-center gap-2 text-left" aria-expanded={preview === src}
            aria-label={`턴어라운드 ${i+1} 미리보기`} onClick={() => setPreview(preview === src ? "" : src)}>
            <img alt="" {...responsiveImage(src,"72px")} className="h-10 w-16 rounded object-contain" />
            <span className="whitespace-nowrap">{suggested(src).length}방향 <span className={meta}>{preview === src ? "접기" : "미리보기"}</span></span>
          </button>
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="checkbox" checked={enabled(src)} aria-label={`턴어라운드 ${i+1} 좌우 넘기기`}
              onChange={e => update({sheetViews: {...draft.sheetViews, [src]:e.target.checked ? suggested(src) : []}})}
              className="h-4 w-4 accent-[var(--color-brand-primary)]"/>좌우 넘기기
          </label>
        </div>
        {preview === src && <div className="mx-auto mt-2 max-w-[390px]"><TurnaroundStrip src={src} alt="턴어라운드 미리보기" views={enabled(src) ? suggested(src) : []}/></div>}
      </div>)}
    </div>}
  </section>;
}
