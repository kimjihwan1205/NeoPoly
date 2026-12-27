import React, { useEffect, useId, useRef } from "react";
import { ImagePlus, Maximize2, X } from "lucide-react";
import ModalLayer from "./ModalLayer";
import type { NoteItem } from "./NotesPage";
import { useNoteDraft } from "./useNoteDraft";

/** Write or edit a note on top of the current screen, without leaving it. */
export default function QuickNoteDialog({ note = null, onClose, onSaved, onOpenFull }: {
  note?: NoteItem | null;
  onClose: () => void;
  onSaved: () => void;
  /** Continue the same draft in the full editor page. */
  onOpenFull: () => void;
}) {
  const titleId = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const memoRef = useRef<HTMLTextAreaElement>(null);
  const { draft, update, save, status, error, uploadImages, isReading, fileRef } = useNoteDraft(note);

  // ModalLayer focuses the first button; a note should be ready to type into instead.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const field = note ? memoRef.current : titleRef.current;
      field?.focus({ preventScroll: true });
      field?.setSelectionRange(field.value.length, field.value.length);
    });
    return () => cancelAnimationFrame(frame);
  }, [note]);

  return (
    <ModalLayer
      onClose={onClose}
      aria-labelledby={titleId}
      className="fixed inset-0 z-[280] flex items-end justify-center bg-black/50 backdrop-blur-[1px] sm:items-center sm:p-4"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <form
        onSubmit={(event) => { event.preventDefault(); if (save()) onSaved(); }}
        className="np-quick-note flex max-h-[92dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-[16px] border border-border-primary bg-surface-primary font-sans text-text-primary shadow-[0_22px_60px_rgba(0,0,0,0.5)] sm:rounded-[14px]"
      >
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 pl-5 pr-2">
          <h2 id={titleId} className="text-[16px] font-semibold leading-[24px]">{note ? "노트 편집" : "새 노트"}</h2>
          <div className="flex items-center">
            <button type="button" onClick={onOpenFull} className="flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[14px] text-text-secondary transition-colors hover:text-text-primary">
              <Maximize2 className="h-4 w-4" aria-hidden="true" /> 크게 쓰기
            </button>
            <button type="button" onClick={onClose} aria-label="노트 닫기" className="flex h-11 w-11 items-center justify-center rounded-lg text-text-secondary transition-colors hover:text-text-primary">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-4">
          <input
            ref={titleRef}
            value={draft.title}
            onChange={(event) => update({ title: event.target.value })}
            maxLength={120}
            aria-label="노트 제목"
            placeholder="제목"
            className="block w-full rounded-lg border border-border-primary bg-bg-dark px-4 py-3 text-[16px] font-semibold leading-[24px] outline-none focus:border-brand-primary"
          />
          <textarea
            ref={memoRef}
            value={draft.desc}
            onChange={(event) => update({ desc: event.target.value })}
            maxLength={30000}
            rows={6}
            aria-label="메모"
            placeholder="아이디어나 참고할 내용을 적어 보세요."
            className="block w-full resize-none rounded-lg border border-border-primary bg-bg-dark px-4 py-3 text-[16px] leading-[26px] outline-none focus:border-brand-primary"
          />
          <input
            value={draft.tags}
            onChange={(event) => update({ tags: event.target.value })}
            maxLength={300}
            aria-label="태그"
            placeholder="#태그"
            className="block w-full rounded-lg border border-border-primary bg-bg-dark px-4 py-2.5 text-[16px] leading-[24px] outline-none focus:border-brand-primary sm:text-[14px]"
          />
          {draft.images.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="노트 이미지">
              {draft.images.map((image, index) => (
                <li key={image} className="relative h-[72px] w-[96px] overflow-hidden rounded-lg border border-border-soft">
                  <img src={image} alt={`노트 이미지 ${index + 1}`} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                  <button
                    type="button"
                    aria-label={`이미지 ${index + 1} 제거`}
                    onClick={() => update({ images: draft.images.filter((item) => item !== image) })}
                    className="absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-bl-lg bg-black/70 text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="flex shrink-0 items-center gap-3 border-t border-border-soft px-5 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">
          <button type="button" disabled={isReading} onClick={() => fileRef.current?.click()} title="PNG·JPG·WebP, 장당 750KB 이하" className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-[14px] text-text-secondary transition-colors hover:text-text-primary">
            <ImagePlus className="h-4 w-4" aria-hidden="true" /> {isReading ? "읽는 중…" : "이미지"}
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(event) => void uploadImages(event.target.files)} />
          <p aria-live="polite" className="min-w-0 flex-1 text-right text-[12px] leading-[18px] text-text-secondary">
            {error ? <span role="alert" className="text-red-400">{error}</span> : status}
          </p>
          <button type="submit" disabled={isReading} className="np-primary-action min-h-11 shrink-0 rounded-lg bg-brand-primary px-5 text-[14px] font-semibold text-[#050505] disabled:opacity-50">
            저장
          </button>
        </footer>
      </form>
    </ModalLayer>
  );
}
