import { useEffect, useRef, useState } from "react";
import { Folder, FolderInput, FolderOpen, FolderPlus, Inbox, LayoutGrid, Pencil, Trash2, X } from "lucide-react";
import { filterProjectsByFolder, validateFolderName, type ProjectFolder } from "../projectFolders";
import type { Project } from "./ProjectPage";

export type FolderAction =
  | { type: "create" }
  | { type: "edit"; folder: ProjectFolder }
  | { type: "move"; ids?: number[]; target?: string };

type Library = { projects: Project[]; folders: ProjectFolder[] };

export function ProjectFolderControls({ projects, folders, current, select, open, mobile }: Library & {
  current: string;
  select: (id: string) => void;
  open: (action: FolderAction) => void;
  mobile?: boolean;
}) {
  const options = [{ id: "all", name: "전체 프로젝트" }, ...folders, { id: "unfiled", name: "미분류" }];
  const active = folders.find(folder => folder.id === current);
  const count = (id: string) => filterProjectsByFolder(projects, id, folders).length;
  const edit = (folder: ProjectFolder) => (
    <button type="button" title="폴더 관리" aria-label={folder.name + " 폴더 관리"}
      className="grid h-9 w-8 shrink-0 place-items-center rounded-md text-text-secondary hover:bg-surface-secondary hover:text-text-primary"
      onClick={() => open({ type: "edit", folder })}>
      <Pencil size={14} />
    </button>
  );
  const add = (
    <button type="button" title="새 폴더" aria-label="새 폴더" onClick={() => open({ type: "create" })}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-text-secondary hover:bg-surface-secondary hover:text-text-primary">
      <FolderPlus size={17} />{!mobile && "새 폴더"}
    </button>
  );
  const move = (
    <button type="button" onClick={() => open({ type: "move" })}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-text-secondary hover:bg-surface-secondary hover:text-text-primary">
      <FolderInput size={16} />폴더 이동
    </button>
  );
  if (mobile) return (
    <div className="mb-3 flex min-w-0 items-center gap-1 text-[14px] leading-6">
      <select aria-label="프로젝트 폴더" value={current} onChange={e => select(e.target.value)}
        className="h-10 min-w-0 flex-1 truncate rounded-lg border border-border-primary bg-surface-primary px-2 text-text-primary">
        {options.map(folder => <option key={folder.id} value={folder.id}>{folder.name} ({count(folder.id)})</option>)}
      </select>
      {active && edit(active)}
      {add}
      {move}
    </div>
  );

  return (
    <nav aria-label="프로젝트 폴더" className="mb-4 border-b border-border-soft pb-4 text-[14px] leading-6">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-semibold text-text-primary">폴더</h3>
        <div className="flex items-center gap-1">{add}{move}</div>
      </div>
      <div className="max-h-[min(32dvh,300px)] space-y-0.5 overflow-y-auto">
        {options.map(({ id, name }) => {
          const selected = id === current;
          const Icon = id === "all" ? LayoutGrid : id === "unfiled" ? Inbox : selected ? FolderOpen : Folder;
          const folder = folders.find(f => f.id === id);
          return (
            <div key={id} className={`group flex items-center rounded-lg pr-1 ${selected ? "bg-brand-primary/10 text-brand-primary" : "text-text-secondary hover:bg-surface-primary"}`}>
              <button type="button" aria-label={name} aria-pressed={selected} onClick={() => select(id)}
                className="flex h-10 min-w-0 flex-1 items-center gap-2.5 px-3 text-left">
                <Icon className="shrink-0" size={16} />
                <span className="truncate">{name}</span>
                <span className="ml-auto text-[12px] tabular-nums leading-[18px]">{count(id)}</span>
              </button>
              <div className={`w-8 shrink-0 ${selected ? "" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
                {folder && edit(folder)}
              </div>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

export type FolderChange =
  | { type: "create"; name: string; ids: number[] }
  | { type: "rename"; id: string; name: string }
  | { type: "delete"; id: string }
  | { type: "move"; id: string; ids: number[] };

export function ProjectFolderDialog({ projects, folders, action, close, save }: Library & {
  action: FolderAction;
  close: () => void;
  save: (change: FolderChange) => boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const editing = action.type === "edit" ? action.folder : null;
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(editing?.name ?? "");
  const [target, setTarget] = useState(action.type === "move" ? action.target ?? "" : "");
  const [ids, setIds] = useState<number[]>(action.type === "move" ? action.ids ?? [] : []);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const selected = new Set(ids);
  const creating = action.type === "create" || target === "new";
  const title = deleting ? "폴더를 삭제할까요?" : editing ? "폴더 관리" : action.type === "create" ? "새 폴더" : "폴더 이동";
  const submit = deleting ? "폴더 삭제" : editing ? "저장" : creating ? "폴더 만들기" : "이동";
  const results = projects.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const input = "w-full rounded-lg border border-border-primary bg-bg-dark px-3 py-2 text-text-primary outline-none focus:border-brand-primary";
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLElement>("input,select")?.focus();
    return () => el.close();
  }, []);
  function commit(change: FolderChange) {
    if (save(change)) close();
    else setError("변경 내용을 저장하지 못했습니다. 다시 시도해 주세요.");
  }
  function apply() {
    if (editing && deleting) return commit({ type: "delete", id: editing.id });
    if (creating || editing) {
      const checked = validateFolderName(name, folders, editing?.id);
      if (checked.ok === false) {
        setError(checked.reason === "empty" ? "폴더 이름을 입력해 주세요." : "같은 이름의 폴더가 있습니다.");
        return;
      }
      if (["전체 프로젝트", "미분류"].includes(checked.name)) return setError("기본 분류와 다른 이름을 사용해 주세요.");
      if (editing) return commit({ type: "rename", id: editing.id, name: checked.name });
      return commit({ type: "create", name: checked.name, ids });
    }
    if (target && ids.length) commit({ type: "move", id: target, ids });
  }
  return (
    <dialog ref={ref} aria-labelledby="folder-title" onCancel={close} onClick={e => { if (e.target === ref.current) close(); }}
      className="m-auto w-[min(460px,calc(100vw-24px))] max-w-none rounded-2xl border border-border-primary bg-surface-primary text-[14px] leading-6 text-text-primary shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      <form className="flex max-h-[88dvh] flex-col gap-4 overflow-auto p-5 sm:p-6" onSubmit={e => { e.preventDefault(); apply(); }}>
        <header className="flex items-center justify-between">
          <h2 id="folder-title" className="text-[20px] font-semibold leading-[30px]">{title}</h2>
          <button type="button" aria-label="닫기" className="grid h-8 w-8 place-items-center rounded-md hover:bg-surface-secondary" onClick={close}><X size={18} /></button>
        </header>
        {deleting && editing ? (
          <p className="break-words text-text-secondary">
            <strong className="text-text-primary">{editing.name}</strong> 폴더만 삭제합니다. 안에 있는 프로젝트는 모두 미분류로 옮깁니다.
          </p>
        ) : (
          <>
            {action.type === "move" && (
              <label className="space-y-1.5"><span>이동할 폴더</span>
                <select className={input} value={target} onChange={e => { setTarget(e.target.value); setError(""); }}>
                  <option disabled value="">폴더 선택</option>
                  {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                  <option value="unfiled">미분류로 이동</option>
                  <option value="new">새 폴더 만들기</option>
                </select>
              </label>
            )}
            {(creating || editing) && (
              <label className="space-y-1.5"><span>폴더 이름</span>
                <input value={name} placeholder="게임 또는 작업 이름" className={input} onChange={e => { setName(e.target.value); setError(""); }} />
              </label>
            )}
            {!editing && (
              <div className="flex min-h-[156px] flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span>프로젝트 선택 <span className="ml-1 text-brand-primary">{ids.length}</span></span>
                  <button type="button" className="text-text-secondary" onClick={() => {
                    const found = results.map(p => p.id);
                    setIds(found.every(id => selected.has(id)) ? ids.filter(id => !found.includes(id)) : [...new Set([...ids, ...found])]);
                  }}>{results.length > 0 && results.every(p => selected.has(p.id)) ? "선택 해제" : "전체 선택"}</button>
                </div>
                <input type="search" className={input} value={query} onChange={e => setQuery(e.target.value)} placeholder="프로젝트 검색" aria-label="프로젝트 검색" />
                <div className="max-h-[min(35dvh,306px)] overflow-y-auto overscroll-contain">
                  {results.map(p => (
                    <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-surface-secondary">
                      <input type="checkbox" className="h-4 w-4 shrink-0 accent-brand-primary" aria-label={p.name}
                        checked={selected.has(p.id)} onChange={e => setIds(e.target.checked ? [...ids,p.id] : ids.filter(id => id !== p.id))} />
                      {p.image && <img src={p.listImage || p.image} alt="" className="h-9 w-11 shrink-0 rounded-md object-cover" />}
                      <span className="min-w-0 flex-1 truncate">{p.name}</span>
                      <span className="max-w-[34%] truncate text-[12px] leading-[18px] text-text-tertiary">{folders.find(f => f.id === p.folderId)?.name ?? "미분류"}</span>
                    </label>
                  ))}
                  {!results.length && <p className="py-4 text-center text-text-secondary">검색 결과가 없습니다.</p>}
                </div>
              </div>
            )}
          </>
        )}
        {error && <p role="alert" className="text-red-400">{error}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {editing && !deleting && (
            <button type="button" className="mr-auto flex items-center gap-1 text-red-400" onClick={() => { setDeleting(true); setError(""); }}>
              <Trash2 size={15} />폴더 삭제
            </button>
          )}
          <button type="button" onClick={close} className="h-10 rounded-lg border border-border-primary px-4 text-text-secondary">취소</button>
          <button type="submit" disabled={!creating && !editing && (!target || !ids.length)}
            className={`h-10 rounded-lg px-4 font-semibold disabled:opacity-40 ${deleting ? "bg-red-500 text-white" : "bg-brand-primary text-black"}`}>{submit}</button>
        </div>
      </form>
    </dialog>
  );
}
