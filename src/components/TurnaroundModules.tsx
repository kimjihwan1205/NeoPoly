import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Maximize2, Pencil, PenTool, Plus, RotateCcw, ScanLine, Sparkles, Trash2, X } from "lucide-react";
import { revealHeight } from "../illustrationParts";
import { hasArtwork, imagePoint, ORC_HEIGHT, ORC_WIDTH, overlaps, partPin, recommendations, setPartPreview, validPath, type Part, type Point } from "../turnaroundParts";
import { studioCharacter, studioSource, type StudioId } from "../studioCharacters";
import WorkflowSidebarHeader from "./WorkflowSidebarHeader";
import { MaskedPart, pointList } from "./MaskedPart";
import "./TurnaroundModules.css";

const SCAN_MS = 3500;
const button = "flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border-primary px-3 text-[14px] leading-6 transition-colors hover:border-brand-primary disabled:opacity-45";
const primary = "np-primary-action flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 text-[14px] leading-6 text-black disabled:opacity-45";

export { MaskedPart };

interface PanelProps {
  studioId: StudioId;
  selectedGridImage: number;
  parts: Part[];
  onParts: (parts: Part[]) => void;
  selectedPart: string;
  onSelect: (id: string) => void;
  scanComplete: boolean;
  onScanned: (complete: boolean) => void;
  onConfirm: () => void;
  onPreview: (event: React.MouseEvent<HTMLButtonElement>, source: string, label: string, part?: Part) => void;
  mobile: boolean;
  confirmed: boolean;
  onBack: () => void;
  savePanel: React.ReactNode;
}

type Editor = { mode: "automatic" | "manual" | "edit"; target?: Part };

export default function TurnaroundModules({
  studioId, selectedGridImage, parts, onParts, selectedPart, onSelect, scanComplete, onScanned,
  onConfirm, onPreview, mobile, confirmed, onBack, savePanel,
}: PanelProps) {
  const source = studioSource(studioId, selectedGridImage);
  const character = studioCharacter(studioId);
  const imageRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [count, setCount] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [name, setName] = useState("");
  const [path, setPath] = useState<Point[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [valid, setValid] = useState(false);
  const [error, setError] = useState("");
  const [allowOverlap, setAllowOverlap] = useState(false);
  const pointer = useRef<number | null>(null);
  const stroke = useRef<Point[]>([]);
  const [deleting, setDeleting] = useState("");
  const [status, setStatus] = useState("");
  const [activeHint, setActiveHint] = useState("");
  const sidebar = useRef<HTMLDivElement>(null);
  const drawingEnabled = !!editor && editor.mode !== "automatic";
  const suggested = useMemo(() => recommendations(selectedGridImage, parts, studioId), [parts, selectedGridImage, studioId]);
  const visible = scanComplete ? parts : parts.slice(0, count);
  const selected = parts.find(part => part.id === selectedPart);
  const active = scanComplete ? activeHint || selectedPart : visible.at(-1)?.id;
  const preview: Part | undefined = !editor ? undefined :
    valid ? { id: editor.target?.id || "", label: name, kind: "drawn", paths: [path] } : editor.target;
  const duplicate = useMemo(() => !valid ? undefined : parts.find(part =>
    part.id !== editor?.target?.id && overlaps([path], part)), [parts, path, editor, valid]);

  useEffect(() => {
    if (scanComplete || !loaded) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onScanned(true);
      return;
    }
    // Reveal each item at its first full pass, with the long weapon last.
    const reveals = parts.map((part, index) => {
      const y = revealHeight(part);
      return window.setTimeout(() => setCount(index + 1), SCAN_MS * y / ORC_HEIGHT);
    });
    const finish = window.setTimeout(() => onScanned(true), SCAN_MS);
    return () => {
      reveals.forEach(id => window.clearTimeout(id));
      window.clearTimeout(finish);
    };
  }, [scanComplete, loaded, onScanned, parts]);

  useEffect(() => {
    if (scanComplete || !count || !sidebar.current) return;
    sidebar.current.scrollTop = sidebar.current.scrollHeight;
  }, [count, scanComplete]);

  const stopStroke = () => {
    pointer.current = null;
    stroke.current = [];
    setDrawing(false);
    setPath([]);
    setError("");
    setValid(false);
    setAllowOverlap(false);
  };

  const openEditor = (next: Editor | null) => {
    stopStroke();
    setEditor(next);
    setDeleting("");
    setStatus("");
    setName(next?.target?.label ?? "");
    setActiveHint("");
    sidebar.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (!editor) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") openEditor(null);
    };
    const cancel = () => {
      if (pointer.current !== null) stopStroke();
    };
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", cancel);
    };
  }, [editor]);

  useEffect(() => {
    if (mobile) {
      openEditor(null);
      setDeleting("");
    }
  }, [mobile]);

  const pointAt = (event: React.PointerEvent<HTMLDivElement>) =>
    imagePoint(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());

  const start = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingEnabled || !event.isPrimary || event.button !== 0 || !loaded || pointer.current !== null) return;
    const point = pointAt(event);
    if (!point) return;
    event.preventDefault();
    stopStroke();
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    stroke.current = [point];
    setPath([point]);
    setDrawing(true);
  };

  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return;
    const point = pointAt(event);
    const last = stroke.current.at(-1);
    if (!point || !last || stroke.current.length >= 2048 || Math.hypot(point[0] - last[0], point[1] - last[1]) < 2) return;
    stroke.current.push(point);
    setPath([...stroke.current]);
  };

  const finish = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return;
    move(event);
    pointer.current = null;
    setDrawing(false);
    if (!validPath(stroke.current)) {
      setError("선택할 부품의 둘레를 넓게 그려 주세요.");
      return;
    }
    try {
      const canvas = document.createElement("canvas");
      canvas.width = ORC_WIDTH;
      canvas.height = ORC_HEIGHT;
      const context = canvas.getContext("2d");
      if (!context || !imageRef.current) throw new Error();
      context.drawImage(imageRef.current, 0, 0, ORC_WIDTH, ORC_HEIGHT);
      if (!hasArtwork(stroke.current, context.getImageData(0, 0, ORC_WIDTH, ORC_HEIGHT).data)) {
        setError("빈 여백입니다. 원본에서 부품을 감싸 주세요.");
        return;
      }
      setValid(true);
    } catch {
      setError("이미지를 확인할 수 없습니다. 다시 시도해 주세요.");
    }
  };

  const save = () => {
    if (!editor || !preview || !name.trim() || drawing || error || (duplicate && !allowOverlap)) return;
    const part = { ...preview, label: name.trim(), id: preview.id || `manual-${Date.now()}` };
    if (editor.mode === "edit") {
      onParts(parts.map(item => item.id === part.id ? part : item));
    } else if (!parts.some(item => item.id === part.id)) {
      onParts([...parts, part]);
    }
    onSelect(part.id);
    openEditor(null);
    setStatus(`${part.label} · ${editor.mode === "edit" ? "수정" : "추가"}했습니다.`);
    window.requestAnimationFrame(() => sidebar.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" }));
  };

  const select = (id: string) => {
    onSelect(id);
    setStatus("");
    setDeleting("");
  };

  return <>
    <section className="col-start-1 row-start-2 flex min-w-0 shrink-0 flex-col gap-3 p-4 lg:min-h-0 lg:overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold leading-6">
          <ScanLine className="h-5 w-5 text-brand-primary" />
          {drawingEnabled ? "직접 영역 선택" : scanComplete ? "부품 분리 결과" : "부품 찾는 중"}
        </h2>
        <span className="text-[12px] leading-[18px] text-text-secondary">{character.name} · 시안 {selectedGridImage + 1}</span>
      </div>
      <div className="np-orc-stage flex w-full items-center justify-center overflow-hidden rounded-xl bg-white">
        <div className={`np-orc-image relative select-none ${drawingEnabled ? "cursor-crosshair touch-none" : ""}`}
          onPointerDown={start} onPointerMove={move} onPointerUp={finish}
          onPointerCancel={stopStroke}
          onLostPointerCapture={event => { if (pointer.current === event.pointerId) stopStroke(); }}>
          <img ref={imageRef} src={source} alt={`${character.name} 시안 ${selectedGridImage + 1} 원본`} draggable={false}
            onLoad={() => setLoaded(true)} onError={() => setLoadError(true)} className="pointer-events-none block h-full w-full" />
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 850 670">
            {visible.map(part => part.paths.map((outline, index) => {
              const highlight = editor ? editor.mode === "edit" && editor.target?.id === part.id && !path.length : part.id === active;
              return <polygon key={`${part.id}-${index}`} points={pointList(outline)}
                fill={highlight ? "#E0A12E" : "transparent"} fillOpacity={0.26}
                stroke="#E0A12E" strokeOpacity={highlight ? 1 : editor ? 0.25 : 0.78}
                strokeWidth={highlight ? 2.5 : 1.25} vectorEffect="non-scaling-stroke" />;
            }))}
            {editor?.mode === "automatic" && editor.target?.paths.map((outline, index) => (
              <polygon key={index} points={pointList(outline)} fill="#E0A12E" fillOpacity=".28" stroke="#E0A12E" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            ))}
            {path.length > 1 && (drawing
              ? <polyline points={pointList(path)} stroke="#E0A12E" strokeWidth={2} fill="none" vectorEffect="non-scaling-stroke" />
              : <polygon points={pointList(path)} fill="#E0A12E" fillOpacity=".26" stroke={error ? "#E46B6B" : "#E0A12E"} strokeWidth={2} vectorEffect="non-scaling-stroke" />
            )}
          </svg>
          {!scanComplete && loaded && <div className="np-orc-scan-line" style={{ animationDuration: `${SCAN_MS}ms` }} />}
          {!editor && visible.map((part, index) => {
            const [x, y] = partPin(part);
            return <button key={part.id} type="button" aria-label={part.label + " 위치"} aria-pressed={active === part.id} disabled={!scanComplete}
              style={{ left: x / ORC_WIDTH * 100 + "%", top: y / ORC_HEIGHT * 100 + "%" }}
              onClick={() => {
                select(part.id);
                sidebar.current?.querySelectorAll<HTMLElement>("[data-part-row]")[index]?.scrollIntoView({ block: "nearest" });
              }}
              className="np-orc-pin absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full">
              <span>{index + 1}</span>
            </button>;
          })}
        </div>
      </div>
      {loadError ? <p role="alert">원본 이미지를 불러오지 못했습니다. 페이지를 새로고침해 주세요.</p> :
        <p className="text-[14px] leading-6 text-text-secondary" role="status">
          {editor ? drawingEnabled ? "원본에서 부품 둘레를 드래그하세요. 손을 떼면 영역이 닫힙니다." : "추천 부품을 선택하면 원본에서 해당 위치를 확인할 수 있어요."
            : !scanComplete ? `원본에서 부품 ${count}개를 찾았어요.` :
            selected ? `${parts.indexOf(selected) + 1}. ${selected.label}` : "번호나 목록을 선택하면 해당 부품이 강조돼요."}
        </p>}
    </section>

    <aside className="col-start-1 row-start-3 flex shrink-0 flex-col border-t border-border-soft bg-bg-secondary lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:border-l lg:border-t-0">
      <WorkflowSidebarHeader title={editor ? editor.mode === "edit" ? "모듈 수정" : "모듈 추가" : confirmed ? "확정한 부품" : "전체 모듈 리스트"}
        action={editor ? <button type="button" onClick={() => openEditor(null)} className="grid h-11 w-11 place-items-center rounded-lg" aria-label="편집 닫기"><X size={20} /></button>
          : <span className="text-[14px] leading-6 text-text-secondary">{visible.length}개</span>} />
      <div ref={sidebar} className="space-y-3 p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto custom-scrollbar">
        {editor ? <>
          {editor.mode !== "edit" && <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={editor.mode === "automatic"} className={button + " aria-pressed:border-brand-primary aria-pressed:text-brand-primary"}
              onClick={() => { if (editor.mode !== "automatic") openEditor({ mode: "automatic" }); }}><Sparkles size={16} />자동 추천</button>
            <button type="button" aria-pressed={editor.mode === "manual"} className={button + " aria-pressed:border-brand-primary aria-pressed:text-brand-primary"}
              onClick={() => { if (editor.mode !== "manual") openEditor({ mode: "manual" }); }}><PenTool size={16} />직접 영역 선택</button>
          </div>}
          {editor.mode === "automatic" && (
            suggested.length ? <div className="flex flex-wrap gap-2">
              {suggested.map(candidate => <button type="button" key={candidate.id}
                className={button + " aria-pressed:bg-brand-primary/10 aria-pressed:text-brand-primary"}
                aria-pressed={editor.target?.id === candidate.id} onClick={() => openEditor({ mode: "automatic", target: candidate })}>
                {editor.target?.id === candidate.id ? <Check size={16} /> : null}
                {candidate.label}
              </button>)}
            </div> : <p className="text-text-secondary">추천할 부품이 더 없습니다. 직접 영역을 선택해 주세요.</p>
          )}
          <div className="grid h-36 place-items-center rounded-xl border border-border-primary bg-surface-primary p-2 xl:h-48">
            {preview && !drawing && !error ? <div className="h-full min-h-0 w-full overflow-hidden rounded-lg bg-white p-2">
              <MaskedPart part={preview} source={source} />
            </div> : <p className="text-center text-[14px] leading-6 text-text-secondary">
              {drawingEnabled ? "그린 모양을 여기서 확인할 수 있어요." : "추천 부품을 선택하세요."}
            </p>}
          </div>
          {error && <p role="alert" className="text-[14px] leading-6 text-red-400">{error}</p>}
          {drawingEnabled && <button type="button" className={button + " w-full"} onClick={stopStroke} disabled={!path.length}>
            <RotateCcw size={16} />다시 그리기
          </button>}
          <label className="block text-[14px] leading-6">
            모듈 이름
            <input value={name} maxLength={36} onChange={event => setName(event.target.value)} placeholder="부품 이름을 입력하세요"
              className="mt-1 block min-h-11 w-full rounded-lg border border-border-primary bg-bg-dark px-3" />
          </label>
          {duplicate && <div className="rounded-xl border border-brand-primary/50 p-3">
            <div className="flex items-center gap-3">
              <div className="h-14 w-14 shrink-0 rounded-lg bg-white p-1"><MaskedPart source={source} part={duplicate} /></div>
              <p className="text-[14px] leading-6">‘{duplicate.label}’ 영역과 겹칩니다.</p>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-[14px] leading-6"><input type="checkbox" className="h-4 w-4 accent-brand-primary"
              checked={allowOverlap} onChange={event => setAllowOverlap(event.target.checked)} />겹치는 영역을 확인했어요.</label>
          </div>}
        </> : <>
          {visible.map((part, index) => {
            const { src, mask } = setPartPreview(studioId, selectedGridImage, part);
            return <div key={part.id} data-part-row className={`np-orc-row rounded-xl border bg-surface-primary p-2 ${part.id === active ? "border-brand-primary" : "border-border-primary"}`}>
              <div className="flex items-center gap-2">
                <button type="button" className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white p-1" aria-label={part.label + " 크게 보기"}
                  onClick={event => onPreview(event, src, part.label, mask)}>
                  {mask ? <MaskedPart source={src} part={mask} /> : <img src={src} alt="" className="h-full w-full object-contain" />}
                  <Maximize2 className="absolute bottom-0 right-0 rounded-tl bg-black/65 p-1 text-white" size={21} />
                </button>
                <button type="button" className="min-h-11 min-w-0 flex-1 text-left" aria-pressed={selectedPart === part.id} disabled={!scanComplete}
                  onMouseEnter={() => setActiveHint(part.id)} onMouseLeave={() => setActiveHint("")} onClick={() => select(part.id)}>
                  <span className="block truncate text-[16px] font-semibold leading-6">{index + 1}. {part.label}</span>
                  <span className="block text-[12px] leading-[18px] text-text-secondary">
                    {part.kind === "drawn" ? "직접 선택" : part.kind === "recommendation" ? "자동 추천" : "자동 분리"}
                  </span>
                </button>
                {scanComplete && !mobile && <>
                  <button type="button" aria-label={part.label + " 영역 수정"} title="영역과 이름 수정" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-brand-primary/10"
                    onClick={() => openEditor({ mode: "edit", target: part })}><Pencil size={17} /></button>
                  <button type="button" aria-label={part.label + " 삭제"} title="삭제" className="grid h-11 w-11 place-items-center rounded-lg hover:text-red-400"
                    disabled={parts.length === 1} onClick={() => setDeleting(part.id)}><Trash2 size={17} /></button>
                </>}
              </div>
              {deleting === part.id && !mobile && <div className="mt-2 flex justify-end gap-2">
                <button type="button" className={button} onClick={() => setDeleting("")}>취소</button>
                <button type="button" className={button + " text-red-400"} onClick={() => {
                  onParts(parts.filter(item => item.id !== part.id));
                  select("");
                  setStatus(part.label + " · 삭제했습니다.");
                }}>삭제 확인</button>
              </div>}
            </div>;
          })}
          {mobile && <p className="text-[12px] leading-[18px] text-text-secondary">부품 추가·삭제와 영역 수정은 PC에서 이용할 수 있어요.</p>}
          {status && <p role="status" className="text-[14px] leading-6 text-brand-primary">{status}</p>}
        </>}
      </div>
      <div className="mt-auto shrink-0 border-t border-border-soft p-4">
        {editor ? <div className="grid grid-cols-[1fr_2fr] gap-2">
          <button type="button" onClick={() => openEditor(null)} className={button}>취소</button>
          <button type="button" disabled={!name.trim() || !preview || drawing || !!error || (!!duplicate && !allowOverlap)}
            onClick={save} className={primary}><Check size={16} />{editor.mode === "edit" ? "수정 완료" : "추가하기"}</button>
        </div> : mobile && confirmed ? savePanel :
          <div className="grid grid-cols-[1fr_1.35fr] gap-2">
            {mobile ? <button type="button" onClick={onBack} className={button}>턴어라운드</button> :
              <button type="button" disabled={!scanComplete} className={button} onClick={() => openEditor({ mode: "automatic" })}>
                <Plus size={16} />모듈 추가
              </button>}
            <button type="button" className={primary} disabled={!scanComplete || !parts.length || !!deleting} onClick={onConfirm}>
              리스트 확정 <ChevronRight size={16} />
            </button>
          </div>}
      </div>
    </aside>
  </>;
}
