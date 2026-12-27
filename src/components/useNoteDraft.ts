import { useCallback, useEffect, useRef, useState } from "react";
import { NOTES, type NoteItem } from "./NotesPage";
import { NOTE_DRAFT_KEY, noteDate, parseNoteTags, saveNote } from "../noteState";
import { removeStoredValue, useStoredState } from "../localStore";

type Draft = { id: number; title: string; desc: string; tags: string; images: string[] };

/**
 * Draft, validation and saving shared by the quick note dialog and the full editor page.
 * Both use the same draft key, so a note started in the dialog continues on the page.
 */
export function useNoteDraft(initialNote: NoteItem | null) {
  const [draft, setDraft] = useStoredState<Draft>(`${NOTE_DRAFT_KEY}:${initialNote?.id ?? "new"}`, () => ({
    id: initialNote?.id ?? Date.now(), title: initialNote?.title ?? "", desc: initialNote?.desc ?? "",
    tags: initialNote?.tags.join(" ") ?? "", images: initialNote?.images ?? [],
  }));
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isReading, setIsReading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const committed = useRef(false);
  useEffect(() => {
    const discardCommittedDraft = () => {
      if (committed.current) removeStoredValue(`${NOTE_DRAFT_KEY}:${initialNote?.id ?? "new"}`);
    };
    window.addEventListener("pagehide", discardCommittedDraft);
    return () => {
      window.removeEventListener("pagehide", discardCommittedDraft);
      discardCommittedDraft();
    };
  }, [initialNote?.id]);
  const update = (patch: Partial<Draft>) => {
    committed.current = false;
    if (setDraft((current) => ({ ...current, ...patch }))) {
      setStatus("이 기기에 임시 저장됨"); setError("");
    } else setError("임시 저장 공간이 부족합니다. 이미지 용량을 줄여 주세요.");
  };
  const save = useCallback(() => {
    if (!draft.title.trim()) { setError("노트 제목을 입력해 주세요."); return false; }
    const note: NoteItem = {
      ...initialNote, id: draft.id, title: draft.title.trim(), desc: draft.desc,
      tags: parseNoteTags(draft.tags), images: draft.images, date: noteDate(),
      starred: initialNote?.starred ?? false,
      authorImage: initialNote?.authorImage ?? "/images/profile/UserProfile.png",
    };
    if (!saveNote(note, NOTES)) { setError("저장하지 못했습니다. 기기 저장 공간을 확인해 주세요."); return false; }
    committed.current = true;
    setError(""); setStatus("노트 저장 완료 · 보드에 반영됨");
    return true;
  }, [draft, initialNote]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault(); save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);
  const addImageUrl = () => {
    const value = imageUrl.trim();
    if (!/^(https:\/\/|\/images\/)/.test(value)) {
      setError("https:// 이미지 주소 또는 /images/ 경로를 입력해 주세요."); return;
    }
    if (draft.images.length >= 12) { setError("이미지는 최대 12장까지 추가할 수 있습니다."); return; }
    update({ images: [...new Set([...draft.images, value])] }); setImageUrl("");
  };
  const uploadImages = async (files: FileList | null) => {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (selected.some((file) => !/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 750 * 1024)) {
      setError("PNG·JPG·WebP 이미지를 장당 750KB 이하로 선택해 주세요."); return;
    }
    if (draft.images.length + selected.length > 12) { setError("한 노트에 이미지를 최대 12장까지 추가할 수 있습니다."); return; }
    setIsReading(true);
    try {
      const images = await Promise.all(selected.map((file) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file);
      })));
      if (setDraft((current) => ({ ...current, images: [...new Set([...current.images, ...images])] }))) {
        committed.current = false;
        setError(""); setStatus("이미지 임시 저장됨");
      } else setError("이미지를 저장할 공간이 부족합니다. 더 작은 이미지를 선택해 주세요.");
    } catch { setError("이미지를 읽을 수 없습니다. 다른 파일을 선택해 주세요."); }
    finally { setIsReading(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  return { draft, update, save, status, error, imageUrl, setImageUrl, addImageUrl, uploadImages, isReading, fileRef };
}
