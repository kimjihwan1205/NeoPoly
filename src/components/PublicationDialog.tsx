import { responsiveImage } from "../responsiveImage";
import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, FileArchive, Image as ImageIcon, Monitor, ShoppingBag, X } from "lucide-react";
import { isOrcProject, useMobileMode } from "../demoMode";
import { readJSON, removeStoredValue, writeJSON } from "../localStore";
import {
  CATEGORIES, DRAFT_KEY, INQUIRIES, LICENSES, PUBLICATION_EVENT, REVIEW_MS,
  SAMPLE_FILE, STATUS, publicationError, readPublication, savePublication,
  splitTags, usePublication, type Publication, type PublicationDraft,
} from "../publication";
import ModalLayer from "./ModalLayer";
import { loadProjects, type Project } from "./ProjectPage";
import PublicationFraming, { coverPreview, PublicationPreview } from "./PublicationFraming";
import { useGalleryAnalysis } from "../useGalleryAnalysis";

const primary = "np-primary-action inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2 font-semibold text-[#050505] hover:bg-brand-hover";
const secondary = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border-primary px-3 py-2 text-text-primary hover:bg-surface-secondary";
const field = "mt-1.5 min-h-11 w-full rounded-lg border border-border-primary bg-surface-primary px-3 py-2 text-text-primary focus:border-brand-primary";
const meta = "text-[12px] leading-[18px] text-text-secondary";
const title = "text-[20px] font-semibold leading-[30px]";
const steps = ["프로젝트 선택", "등록 유형", "작품 정보", "등록 설정", "최종 확인"];

type Props = { onManage: () => void; onView: () => void };
type Session = { projectId?: number; editing: Publication | null };
type PendingAction = "close" | { draft: PublicationDraft; step: number };

function fromProject(project: Project): PublicationDraft {
  // Never pull the creator's notes or private reference board into the public gallery.
  const images = [...new Set([project.image, ...(project.viewerImages ?? [])].filter((src): src is string => Boolean(src)))];
  return {
    projectId: project.id, title: project.name ?? "", description: project.description ?? "",
    images, image: images[0] ?? "", tags: splitTags((project.tags ?? []).join(",")).join(", "),
    channel: null, category: "캐릭터", price: "", fileName: "", license: "", inquiryTypes: [],
  };
}

function fromPublication(item: Publication): PublicationDraft {
  const { projectId, title, description, image, images, channel, license, category, inquiryTypes, fileName, price, tags } = item;
  return { projectId, title, description, image, images, channel, license, category, inquiryTypes, fileName, price: String(price), tags: tags.join(", "),
    coverFrames: item.coverFrames, sheetViews: item.sheetViews };
}

function readDraft(projects: Project[]) {
  const draft = readJSON<PublicationDraft | null>(DRAFT_KEY, null);
  if (!draft || !projects.some((project) => project.id === draft.projectId && isOrcProject(project))) return null;
  if (!Array.isArray(draft.images) || !Array.isArray(draft.inquiryTypes) ||
    ![draft.title, draft.description, draft.tags, draft.price, draft.license, draft.fileName, draft.image].every((value) => typeof value === "string")) return null;
  return draft;
}

function PublicationForm({ session, close, onManage, onView }: Props & { session: Session; close: () => void }) {
  const mobile = useMobileMode();
  const publication = usePublication();
  const editing = session.editing;
  const [projects] = useState(() => {
    const list = loadProjects();
    return list.sort((a, b) => Number(isOrcProject(b)) - Number(isOrcProject(a)));
  });
  const [saved, setSaved] = useState(() => readDraft(projects));
  const [draft, setDraft] = useState<PublicationDraft | null>(() => {
    if (editing) return fromPublication(editing);
    const selected = projects.find((project) => project.id === session.projectId && isOrcProject(project));
    return selected ? saved?.projectId === selected.id ? saved : fromProject(selected) : null;
  });
  const [step, setStep] = useState(editing ? 2 : draft ? 1 : 0);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const warning = useRef<HTMLParagraphElement>(null);
  const changed = editing && (!publication || editing.id !== publication.id || editing.updatedAt !== publication.updatedAt);
  const summary = publication && (done || !editing);
  const blocked = !editing && !summary && mobile;
  const showForm = !summary && !blocked && !changed;
  const market = draft?.channel === "market";
  const selected = projects.find((project) => project.id === draft?.projectId);
  // Keep thumbnails and their keyboard labels in place when an image is unchecked.
  const images = [...new Set([
    ...(selected ? fromProject(selected).images : []),
    ...(editing?.images ?? []),
    ...(saved?.projectId === draft?.projectId ? saved?.images ?? [] : []),
    ...(draft?.images ?? []),
  ])];
  const action = editing ? "수정 사항 저장" : market ? "마켓 심사 신청" : "아트에 공개";
  const suggestions = useGalleryAnalysis(showForm && step === 2 && draft ? draft.images : []);
  const label = summary ? "등록 상태" : blocked ? "PC 전용 기능" : changed ? "변경된 등록 정보" : editing ? "게시물 수정" : "새 콘텐츠 업로드";

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    content.current?.scrollTo({ top: 0 });
  }, [step, label]);

  useEffect(() => {
    if (error) warning.current?.focus();
  }, [error]);

  const go = (index: number) => {
    setStep(index);
    setError("");
    setMessage("");
  };
  const update = (changes: Partial<PublicationDraft>) => {
    setDraft((value) => value && {
      ...value, ...changes,
      ...(changes.image !== undefined && changes.image !== value.image && { coverFrames: undefined }),
    });
    setDirty(true);
    setChecked(false);
    setError("");
    setMessage("");
  };
  const applyAction = (action: PendingAction) => {
    setPending(null);
    if (action === "close") {
      close();
      if (done && !editing) requestAnimationFrame(() => document.getElementById("my-work-title")?.focus());
      return;
    }
    setDraft(action.draft);
    setDirty(false);
    setChecked(false);
    go(action.step);
  };
  const requestAction = (action: PendingAction) => {
    if (saving) return;
    if (dirty && !summary && !changed) setPending(action);
    else applyAction(action);
  };
  const requestClose = () => requestAction("close");
  const saveDraft = (andClose: boolean) => {
    setPending(null);
    if (!draft || editing || readPublication()) return;
    if (!writeJSON(DRAFT_KEY, draft)) {
      setError("임시 저장에 실패했습니다. 브라우저 저장 공간을 확인하고 다시 시도해 주세요.");
      return;
    }
    setSaved(draft);
    setDirty(false);
    setMessage("이 브라우저에 임시 저장했어요.");
    if (andClose) close();
  };
  const advance = async () => {
    if (!draft || saving) return;
    const issue = step === 1 && !draft.channel ? "등록할 곳을 선택해 주세요." :
      step === 2 ? publicationError(draft, "info") : step === 3 ? publicationError(draft, "settings") : "";
    if (issue) { setError(issue); return; }
    if (step === 2) {
      const sheetViews = Object.fromEntries(draft.images
        .filter(src => suggestions[src]?.length || draft.sheetViews?.[src])
        .map(src => [src, draft.sheetViews?.[src] ?? suggestions[src]]));
      setDraft({ ...draft, sheetViews });
    }
    if (step < 4) { go(step + 1); return; }
    if (!checked) { setError("사용 권한 확인란을 선택해 주세요."); return; }
    setSaving(true);
    const sheet = !!draft.sheetViews?.[draft.image];
    const failure = await savePublication({ ...draft, coverFrames: {
      desktop: coverPreview(draft, "desktop", sheet), mobile: coverPreview(draft, "mobile", sheet),
    } }, editing);
    setSaving(false);
    if (failure) { setError(failure); return; }
    if (!editing && saved?.projectId === draft.projectId) removeStoredValue(DRAFT_KEY);
    setDirty(false);
    setDone(true);
  };

  return <ModalLayer onClose={requestClose} aria-labelledby="np-registration-title"
    className="fixed inset-0 z-[340] flex items-center justify-center bg-black/70 font-sans text-[14px] leading-6 text-text-primary sm:p-5">
    <div className={`flex max-h-[100dvh] w-full flex-col overflow-hidden border-border-primary bg-bg-dark shadow-2xl sm:max-h-[min(840px,94dvh)] sm:rounded-2xl sm:border ${showForm ? "h-[100dvh] max-w-[920px]" : "max-w-[540px]"}`}>
      <header className="flex shrink-0 items-center gap-2 border-b border-border-primary bg-surface-primary px-4 py-3 sm:px-6">
        <h1 id="np-registration-title" className={`mr-auto ${title}`}>{label}</h1>
        {showForm && draft && !editing && <button type="button" className={secondary} disabled={saving} onClick={() => saveDraft(false)}>임시 저장</button>}
        <button type="button" aria-label="등록 창 닫기" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-surface-secondary" onClick={requestClose}><X size={20} /></button>
      </header>
      <div className="flex min-h-0 flex-1">
        {showForm && <aside className="hidden w-[190px] shrink-0 flex-col gap-2 border-r border-border-soft p-4 md:flex">
          {steps.map((name, index) => (index >= (editing ? 2 : 0) &&
            <button key={name} type="button" disabled={index >= step || saving} aria-current={index === step ? "step" : undefined}
              onClick={() => go(index)}
              className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-left ${index === step ? "!opacity-100 bg-brand-primary/10 font-semibold text-brand-primary" : "text-text-secondary hover:bg-surface-primary"}`}>
              <span className="grid h-6 w-6 place-items-center rounded-full border border-current text-[12px]">{index < step ? <Check size={14} /> : index + 1 - (editing ? 2 : 0)}</span>{name}
            </button>))}
        </aside>}
        <div ref={content} className="custom-scrollbar min-w-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
          {summary ? <div className="space-y-5" role="status">
            <div className="flex items-center gap-3">
              <img loading="lazy" {...responsiveImage(publication.image, "80px")} alt="" className="h-20 w-20 rounded-lg object-cover" />
              <div className="min-w-0"><p className="line-clamp-2 break-all text-[16px] font-semibold leading-6">{publication.title}</p>
                <p className="text-text-secondary">{publication.channel === "art" ? "아트" : "마켓"} · {STATUS[publication.status]}</p>
              </div>
            </div>
            <h2 tabIndex={-1} ref={heading} className={title}>{done && editing ? "게시물을 수정했어요" : publication.status === "review" ? "마켓 자동 심사 중입니다" : publication.status === "selling" ? "마켓에서 판매 중입니다" : "아트에 공개했어요"}</h2>
            <p className="text-text-secondary">{publication.status === "review" ? `신청 후 약 ${REVIEW_MS / 1000}초가 지나면 자동으로 판매를 시작합니다. 창을 닫아도 심사는 계속됩니다.` : "등록한 작품은 내 작품에서 관리할 수 있어요."}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className={secondary} onClick={() => { applyAction("close"); onManage(); }}>내 작품 관리</button>
              {publication.status !== "review" && <button type="button" className={primary} onClick={() => { close(); onView(); }}>게시물 보기</button>}
            </div>
          </div> : changed || blocked ? <div className="space-y-4">
            <Monitor className="text-brand-primary" size={28} />
            <h2 ref={heading} tabIndex={-1} className={title}>{blocked ? "PC에서 이용할 수 있어요" : "등록 정보가 변경되었어요"}</h2>
            <p>{blocked ? "새 작품은 PC에서 등록해 주세요. 모바일에서는 등록한 작품을 확인하고 수정할 수 있어요." : "내 작품에서 최신 상태를 확인한 뒤 다시 열어 주세요."}</p>
            {blocked && error && <p role="alert" className="text-red-400">{error}</p>}
            <button type="button" className={primary} onClick={requestClose}>확인</button>
          </div> : <>
            <p className={`mb-1 md:hidden ${meta}`}>{step + 1 - (editing ? 2 : 0)} / {editing ? 3 : 5} 단계</p>
            <h2 ref={heading} tabIndex={-1} className={title}>{step === 3 ? (market ? "판매 설정" : "전시 설정") : steps[step]}</h2>
            {step === 0 && <>
              {saved && <button type="button" className={`${secondary} mt-4 w-full`} onClick={() => requestAction({ draft: saved, step: saved.channel ? 2 : 1 })}>
                <span className="truncate">{saved.title || "오크"}</span> <span className="shrink-0">임시 저장 이어서 작성</span>
              </button>}
              <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-3">
                {projects.map((project) => {
                  const available = isOrcProject(project) && !!(project.image || project.viewerImages?.length);
                  return <button key={project.id} type="button" disabled={!available}
                    onClick={() => {
                      if (draft?.projectId === project.id) go(1);
                      else requestAction({ draft: saved?.projectId === project.id ? saved : fromProject(project), step: 1 });
                    }}
                    className="overflow-hidden rounded-xl border border-border-primary bg-surface-primary text-left enabled:hover:border-brand-primary disabled:cursor-not-allowed disabled:opacity-35">
                    {project.image ? <img alt="" loading="lazy" {...responsiveImage(project.image, "206px")} className="aspect-[4/3] w-full object-cover" /> : <div className="grid aspect-[4/3] place-items-center"><ImageIcon size={32} /></div>}
                    <span className="block truncate p-3 text-[16px] font-semibold">{project.name}</span>
                  </button>;
                })}
              </div>
            </>}
            {step > 0 && draft && <>
              <div className="my-5 flex items-center gap-3 rounded-xl border border-border-soft bg-surface-primary p-3">
                <img loading="lazy" {...responsiveImage(draft.image || selected?.image, "48px")} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0"><p className="truncate font-semibold">{selected?.name || draft.title}</p>
                  {draft.channel && <p className={meta}>{market ? "마켓 판매" : "아트 전시"}</p>}</div>
              </div>
              {step === 1 && <>
                <p className="text-text-secondary">한 작품은 아트와 마켓 중 한 곳에만 등록할 수 있어요.</p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {(["art", "market"] as const).map((key) =>
                    <button key={key} type="button" aria-pressed={draft.channel === key} onClick={() => update({channel: key})}
                      className={`rounded-xl border p-5 text-left hover:border-brand-primary ${draft.channel === key ? "border-brand-primary bg-brand-primary/10" : "border-border-primary bg-surface-primary"}`}>
                      {key === "art" ? <ImageIcon size={26} className="text-brand-primary" /> : <ShoppingBag size={26} className="text-brand-primary" />}
                      <span className="mb-2 mt-4 block text-[16px] font-semibold">{key === "art" ? "아트로 전시" : "마켓에서 판매"}</span>
                      <span className="block text-text-secondary">{key === "art" ? "가격과 파일 없이 바로 공개합니다. 받을 문의를 선택하세요." : "판매 가격, 라이선스와 제공 파일을 설정하고 자동 심사를 신청합니다."}</span>
                    </button>)}
                </div>
              </>}
              {step === 2 && <div className="space-y-4">
                <label className="block">작품 제목<input value={draft.title} onChange={(event) => update({title: event.target.value})} className={field} maxLength={80} /></label>
                <label className="block">작품 설명<textarea rows={4} value={draft.description} onChange={(event) => update({description: event.target.value})} className={field} maxLength={3000} /></label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label>카테고리<select value={draft.category} onChange={(event) => update({category: event.target.value})} className={field}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
                  <label>태그 · 쉼표로 구분<input value={draft.tags} onChange={(event) => update({tags: event.target.value})} className={field} /></label>
                </div>
                <fieldset><legend>전시 이미지 · {draft.images.length}장 선택</legend>
                  <p className={meta}>공개할 이미지와 대표 이미지를 고르고 아래에서 PC와 모바일 구도를 확인하세요.</p>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {images.map((src, index) => {
                      const checkedImage = draft.images.includes(src);
                      const cover = draft.image === src;
                      return <div key={src} className={`overflow-hidden rounded-lg border bg-surface-primary ${cover ? "border-brand-primary" : "border-border-primary"}`}>
                        <img loading="lazy" {...responsiveImage(src, "130px")} alt="" className="aspect-[4/3] w-full object-contain" />
                        <label className="flex min-h-11 items-center gap-2 px-2">
                          <input type="checkbox" checked={checkedImage} onChange={() => {
                            const next = checkedImage ? draft.images.filter((image) => image !== src) : [...draft.images, src];
                            update({ images: next, image: next.includes(draft.image) ? draft.image : next[0] || "" });
                          }} className="h-4 w-4 accent-[var(--color-brand-primary)]" /> 이미지 {index+1}
                        </label>
                        <button type="button" className="min-h-11 w-full border-t border-border-soft text-brand-primary" disabled={!checkedImage}
                          aria-pressed={cover} aria-label={`이미지 ${index+1} 대표로 선택`} onClick={() => update({ image: src })}>{cover ? "대표 이미지" : "대표로 선택"}</button>
                      </div>;
                    })}
                  </div>
                </fieldset>
                {draft.image && <PublicationFraming draft={draft} suggestions={suggestions} update={update} />}
              </div>}
              {step === 3 && (market ? <div className="space-y-4">
                <div>
                  <label className="block">판매 가격 (원)<input value={draft.price} inputMode="numeric" aria-describedby="registration-price-hint" placeholder="35000" onChange={(event) => update({price: event.target.value})} className={field} /></label>
                  <p id="registration-price-hint" className={`mt-1.5 ${meta}`}>1,000원부터 100,000,000원까지 숫자만 입력해 주세요.</p>
                </div>
                <label className="block">라이선스 유형<select value={draft.license} onChange={(event) => update({license: event.target.value})} className={field}>
                  <option value="">라이선스 선택</option>{LICENSES.map((license) => <option key={license}>{license}</option>)}
                </select></label>
                <p className={meta}>개인 작업용은 비상업 작업에만, 상업 프로젝트용은 상업 작업에도 사용할 수 있어요.</p>
                <div className="rounded-xl border border-dashed border-border-primary bg-surface-primary p-4">
                  <p className="mb-2 font-semibold">판매 파일</p>
                  {draft.fileName ? <div className="flex items-center gap-2" role="status">
                    <FileArchive size={20} className="shrink-0 text-brand-primary" /><span className="mr-auto break-all">{draft.fileName}</span>
                    <button type="button" className={secondary} onClick={() => update({fileName: ""})}>제거</button>
                  </div> : <button type="button" className={secondary} onClick={() => update({fileName: SAMPLE_FILE})}><FileArchive size={18} />파일 추가</button>}
                </div>
              </div> : <fieldset>
                <legend className="text-[16px] font-semibold">받을 문의 선택</legend>
                <p className="mb-3 text-text-secondary">감상용으로 공개하며 판매 파일은 제공하지 않습니다. 아무것도 선택하지 않으면 문의를 받지 않아요.</p>
                {(Object.keys(INQUIRIES) as Publication["inquiryTypes"]).map((key) => <label key={key} className="flex min-h-12 items-center gap-3 border-b border-border-soft">
                  <input type="checkbox" checked={draft.inquiryTypes.includes(key)} onChange={(event) =>
                    update({inquiryTypes: event.target.checked ? [...draft.inquiryTypes, key] : draft.inquiryTypes.filter((item) => item !== key)})}
                    className="h-4 w-4 accent-[var(--color-brand-primary)]" />{INQUIRIES[key]}
                </label>)}
              </fieldset>)}
              {step === 4 && <div className="space-y-4">
                <PublicationPreview draft={draft} />
                <div>
                  <h3 className="break-all text-[16px] font-semibold">{draft.title}</h3>
                  <p className="mt-1 whitespace-pre-wrap break-words text-text-secondary">{draft.description}</p>
                  <p className={`mt-2 break-all ${meta}`}>{draft.category} · 전시 이미지 {draft.images.length}장 {splitTags(draft.tags).map((tag) => `#${tag}`).join(" ")}</p>
                </div>
                <p className="rounded-lg bg-surface-secondary p-3">{market ? `₩${Number(draft.price).toLocaleString("ko-KR")} · ${draft.license} · ${draft.fileName}` :
                  `아트 · ${draft.inquiryTypes.length ? "허용 문의 " + draft.inquiryTypes.map((key) => INQUIRIES[key]).join(", ") : "문의 받지 않음"}`}</p>
                <label className="flex min-h-11 items-start gap-3">
                  <input type="checkbox" checked={checked} onChange={(event) => { setChecked(event.target.checked); setError(""); }} className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-brand-primary)]" />
                  이미지와 작품의 사용 권한을 확인했습니다.
                </label>
                <p className={meta}>이 브라우저에서만 확인할 수 있습니다. 실제 업로드와 결제는 진행되지 않습니다.</p>
              </div>}
            </>}
          </>}
        </div>
      </div>
      {showForm && <footer className="safe-area-bottom shrink-0 border-t border-border-primary bg-surface-primary px-4 py-3 sm:px-6">
        {error && <p role="alert" tabIndex={-1} ref={warning} className="mb-3 text-red-400">{error}</p>}
        {message && <p role="status" className="mb-3 text-text-secondary">{message}</p>}
        <div className="flex items-center justify-between gap-3">
          <button type="button" disabled={saving} className={secondary} onClick={() => step === (editing ? 2 : 0) ? requestClose() : go(step-1)}><ChevronLeft size={16} />{step === (editing ? 2 : 0) ? "취소" : "이전"}</button>
          {step > 0 && <button type="button" disabled={saving || (step === 2 && draft?.images.some(src => !suggestions[src]))} className={primary} onClick={advance}>{saving ? "저장 중" : step === 4 ? action : "다음"}</button>}
        </div>
      </footer>}
    </div>
    {pending && <ModalLayer aria-label="저장하지 않은 변경 사항" onClose={() => setPending(null)} className="fixed inset-0 z-[360] grid place-items-center bg-black/60 p-4">
      <div className="w-full max-w-[420px] space-y-3 rounded-xl border border-border-primary bg-surface-primary p-6">
        <h2 className={title}>작성 중인 내용이 있어요</h2>
        <p>지금 {pending === "close" ? "닫으면" : "다른 내용을 불러오면"} 저장하지 않은 변경 사항이 사라집니다.</p>
        <button type="button" className={`${primary} w-full`} onClick={() => setPending(null)}>계속 작성</button>
        {!editing && pending === "close" && <button type="button" className={`${secondary} w-full`} onClick={() => saveDraft(true)}>임시 저장 후 닫기</button>}
        <button type="button" className={`${secondary} w-full`} onClick={() => applyAction(pending)}>저장하지 않고 {pending === "close" ? "닫기" : "불러오기"}</button>
      </div>
    </ModalLayer>}
  </ModalLayer>;
}

export default function PublicationDialog(props: Props) {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    const open = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      const current = readPublication();
      setSession({
        projectId: typeof detail === "number" ? detail : undefined,
        editing: detail === "edit" && current && current.status !== "review" ? current : null,
      });
    };
    window.addEventListener(PUBLICATION_EVENT, open);
    return () => window.removeEventListener(PUBLICATION_EVENT, open);
  }, []);
  return session ? <PublicationForm session={session} {...props} close={() => setSession(null)} /> : null;
}
