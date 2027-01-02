import { responsiveImage } from "../responsiveImage";
import React, { useEffect, useState } from "react";
import { ArrowUpRight, Clock, Edit, Image as ImageIcon, Monitor, Plus } from "lucide-react";
import { useMobileMode } from "../demoMode";
import { useStoredState } from "../localStore";
import { DRAFT_KEY, editPublication, openPublication, STATUS, type Publication, type PublicationDraft } from "../publication";

function RemainingTime({ until }: { until: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="inline-flex items-center gap-1.5 text-text-secondary">
    <Clock size={16} /> 자동 심사 완료까지 약 {Math.max(1, Math.ceil((until - now) / 1000))}초
  </span>;
}

export default function RegisteredWork({ work, onView }: { work: Publication | null; onView?: () => void }) {
  const mobile = useMobileMode();
  const [draft] = useStoredState<PublicationDraft | null>(DRAFT_KEY, null);
  const card = "mb-8 flex flex-col gap-4 rounded-xl border border-border-primary bg-surface-primary p-4 text-[14px] leading-6 sm:flex-row sm:items-center sm:gap-5 sm:p-5";
  const action = "np-primary-action flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 font-semibold text-[#050505] hover:bg-brand-hover";
  return <section aria-labelledby="my-work-title">
    <h1 id="my-work-title" tabIndex={-1} className="mb-4 text-[28px] font-bold leading-[38px]">내 작품</h1>
    {work ? <article className={card}>
      <img alt="" loading="lazy" {...responsiveImage(work.image, "320px")} className="aspect-[16/9] w-full shrink-0 rounded-lg bg-bg-dark object-contain sm:aspect-square sm:w-36" />
      <div className="min-w-0 flex-1">
        <p className="mb-2 flex flex-wrap items-center gap-2 text-[12px] leading-[18px] text-text-secondary">
          직접 등록 · {work.channel === "market" ? "마켓 상품" : "아트 게시물"}
          <span role="status" className="rounded border border-brand-primary/40 bg-brand-primary/10 px-2 py-1 font-semibold text-brand-primary">{STATUS[work.status]}</span>
        </p>
        <h2 className="break-all text-[20px] font-semibold leading-[30px]">{work.title}</h2>
        <p className="mt-1 text-text-secondary">{work.category} · {work.channel === "market" ? `₩${work.price.toLocaleString("ko-KR")} · ${work.license}` : "감상 전용"}</p>
        {work.status === "review" && <RemainingTime until={work.reviewEndsAt} />}
        <p className="mt-2 text-[12px] leading-[18px] text-text-tertiary">{new Date(work.updatedAt).toLocaleString("ko-KR")}</p>
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-1">
        {work.status === "review" ?
          <button type="button" className={`${action} col-span-full`} onClick={() => openPublication()}>심사 상태 확인</button> :
          <>
            <button type="button" className={action} onClick={onView}>게시물 보기 <ArrowUpRight size={16} /></button>
            <button type="button" className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border-primary px-3 hover:bg-surface-secondary"
              onClick={editPublication}><Edit size={16} />게시물 수정</button>
          </>}
      </div>
    </article> : <div className={card}>
      {mobile ? <Monitor size={28} className="shrink-0 text-brand-primary" /> : <ImageIcon size={28} className="shrink-0 text-brand-primary" />}
      <div className="min-w-0 flex-1">
        <h2 className="text-[16px] font-semibold leading-6">{draft ? "작성 중인 작품이 있어요" : "아직 직접 등록한 작품이 없어요"}</h2>
        <p className="mt-1 text-text-secondary">{mobile ? "신규 등록은 PC에서 이용할 수 있어요. 등록한 작품은 여기서 확인하고 수정할 수 있습니다." :
          "작품을 아트에 전시하거나 마켓에 등록해 보세요."}</p>
      </div>
      {!mobile && <button type="button" className={`${action} shrink-0`} onClick={() => openPublication(draft?.projectId)}><Plus size={16} />{draft ? "이어서 작성" : "작품 등록"}</button>}
    </div>}
  </section>;
}
