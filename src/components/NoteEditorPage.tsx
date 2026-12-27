import React from "react";
import { ArrowLeft, Check, ImagePlus, Save, X } from "lucide-react";
import NoteSidebar from "./NoteSidebar";
import type { NoteItem } from "./NotesPage";
import { useNoteDraft } from "./useNoteDraft";

export default function NoteEditorPage({ onNavigate, initialNote = null }: {
  onNavigate: (page: string) => void;
  initialNote?: NoteItem | null;
}) {
  const { draft, update, save, status, error, imageUrl, setImageUrl, addImageUrl, uploadImages, isReading, fileRef } = useNoteDraft(initialNote);
  return (
    <div className="np-workspace-shell flex h-[calc(100dvh-60px)] min-w-0 overflow-hidden bg-bg-dark font-sans text-text-primary lg:h-[calc(100dvh-76px)]">
      <NoteSidebar onNavigate={onNavigate} mode="editor" editorTitle={draft.title} isNewNote={!initialNote} />
      <main className="min-w-0 flex-1 overflow-y-auto custom-scrollbar">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border-soft bg-surface-primary px-4 py-3 sm:px-6">
          <button type="button" onClick={() => onNavigate("notes")} className="flex min-h-10 items-center gap-2 text-[14px] text-text-secondary hover:text-text-primary">
            <ArrowLeft className="h-4 w-4" /> 노트 목록
          </button>
          <button type="button" disabled={isReading} onClick={save} className="np-primary-action flex min-h-11 items-center gap-2 rounded-lg bg-brand-primary px-4 text-[14px] font-semibold text-[#050505] disabled:opacity-50">
            <Save className="h-4 w-4" /> 노트 저장
          </button>
        </header>
        <form className="mx-auto flex w-full max-w-[1040px] flex-col gap-6 px-4 py-6 sm:px-6" onSubmit={(event) => { event.preventDefault(); save(); }}>
          <div>
            <h1 className="text-[20px] font-semibold leading-[30px]">{initialNote ? "노트 편집" : "새 노트"}</h1>
            <p className="mt-1 text-[12px] leading-[18px] text-text-secondary">입력은 기기에 임시 저장됩니다. ‘노트 저장’을 눌러 보드에 반영하세요. 클라우드 동기화는 지원하지 않습니다.</p>
          </div>
          <div aria-live="polite" className="min-h-[24px] text-[14px] text-text-secondary">
            {error ? <p role="alert" className="text-red-400">{error}</p> : status && <p className="flex items-center gap-2"><Check className="h-4 w-4" />{status}</p>}
          </div>
          <label className="space-y-2 text-[14px] font-medium">
            <span>제목 <span className="text-text-secondary">(필수)</span></span>
            <input value={draft.title} onChange={(event) => update({ title: event.target.value })} maxLength={120} required placeholder="제목을 입력하세요" className="block w-full rounded-lg border border-border-primary bg-surface-primary px-4 py-3 text-[20px] font-semibold leading-[30px] outline-none focus:border-brand-primary" />
          </label>
          <label className="space-y-2 text-[14px] font-medium">
            <span>내용</span>
            <textarea value={draft.desc} onChange={(event) => update({ desc: event.target.value })} placeholder="아이디어와 작업 메모를 적어 보세요." rows={10} maxLength={30000} className="block min-h-[280px] w-full resize-y rounded-lg border border-border-primary bg-surface-primary p-4 text-[16px] font-normal leading-7 outline-none focus:border-brand-primary" />
          </label>
          <label className="space-y-2 text-[14px] font-medium">
            <span>태그</span>
            <input value={draft.tags} onChange={(event) => update({ tags: event.target.value })} placeholder="#캐릭터 #컨셉 · 쉼표 또는 공백으로 구분" maxLength={300} className="block w-full rounded-lg border border-border-primary bg-surface-primary px-4 py-3 font-normal outline-none focus:border-brand-primary" />
          </label>
          <section aria-labelledby="note-images-title" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="note-images-title" className="text-[16px] font-semibold">레퍼런스 이미지 <span className="text-text-secondary">{draft.images.length}</span></h2>
              <button type="button" disabled={isReading} onClick={() => fileRef.current?.click()} className="flex min-h-10 items-center gap-2 rounded-md border border-border-primary px-3 text-[14px] hover:bg-surface-secondary"><ImagePlus className="h-4 w-4" />{isReading ? "읽는 중…" : "이미지 추가"}</button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(event) => void uploadImages(event.target.files)} />
            </div>
            <p className="text-[12px] leading-[18px] text-text-secondary">PNG·JPG·WebP · 장당 750KB 이하 · 최대 12장. 큰 이미지는 이미지 주소로 추가할 수 있습니다.</p>
            <div className="flex gap-2">
              <input aria-label="레퍼런스 이미지 주소" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https:// 이미지 주소" className="min-w-0 flex-1 rounded-lg border border-border-primary bg-surface-primary px-3 py-2 text-[14px]" />
              <button type="button" onClick={addImageUrl} className="min-h-11 shrink-0 rounded-lg border border-border-primary px-3 text-[14px] hover:bg-surface-secondary">주소 추가</button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {draft.images.map((image, index) => <div key={image} className="relative overflow-hidden rounded-lg border border-border-soft bg-surface-primary">
                <img src={image} alt={`노트 레퍼런스 ${index + 1}`} className="aspect-[4/3] w-full object-contain" />
                <button type="button" aria-label={`레퍼런스 ${index + 1} 제거`} onClick={() => update({ images: draft.images.filter((item) => item !== image) })} className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white"><X className="h-4 w-4" /></button>
              </div>)}
            </div>
          </section>
          <div className="flex justify-end border-t border-border-soft pt-5">
            <button type="button" onClick={() => { if (save()) onNavigate("notes"); }} className="np-primary-action min-h-11 rounded-lg bg-brand-primary px-5 text-[14px] font-semibold text-[#050505]">저장하고 목록으로</button>
          </div>
        </form>
      </main>
    </div>
  );
}
