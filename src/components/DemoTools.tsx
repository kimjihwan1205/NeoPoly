import { useEffect, useState } from "react";
import { Box, ChevronRight, Monitor, X } from "lucide-react";
import ModalLayer from "./ModalLayer";
import { draftStudioId, linkedDraftProject, prepareWorkflow, useMobileDraft } from "../demoMode";
import { studioCharacter, studioSource, type StudioId } from "../studioCharacters";
import { resetPublication } from "../publication";

export function PhonePreview({ onClose }: { onClose: () => void }) {
  const [src] = useState(() => {
    const url = new URL(location.href);
    url.searchParams.set("phone", "1");
    url.searchParams.delete("view3d");
    if (["#modeling_generation", "#turnaround", "#full_workflow_chat", "#full_workflow"].includes(url.hash))
      url.hash = "studio";
    return url.href;
  });
  const measure = () => Math.min((window.innerWidth - 40) / 414, (window.innerHeight - 40) / 900, 1);
  const [scale, setScale] = useState(measure);
  useEffect(() => {
    const resize = () => setScale(measure());
    const close = (e: MessageEvent) => {
      if (
        e.origin === location.origin &&
        e.source === document.querySelector<HTMLIFrameElement>(".np-phone iframe")?.contentWindow &&
        e.data === "close-phone"
      )
        onClose();
    };
    window.addEventListener("resize", resize);
    window.addEventListener("message", close);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("message", close);
    };
  }, [onClose]);
  return (
    <ModalLayer
      onClose={onClose}
      aria-label="모바일로 보기"
      className="np-mobile-stage"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button className="np-return-pc" onClick={onClose}>
        <Monitor size={18} />
        PC로 돌아가기
        <X size={16} />
      </button>
      <div className="np-phone" style={{ transform: "translate(-50%, -50%) scale(" + scale + ")" }}>
        <div className="np-ear" aria-hidden="true" />
        <iframe src={src} title="NeoPoly 모바일" width="390" height="844" tabIndex={0} />
        <div className="np-gesture" aria-hidden="true" />
      </div>
    </ModalLayer>
  );
}

export function ResetDialog({ onClose, onReset }: { onClose: () => void; onReset: () => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <ModalLayer
      onClose={onClose}
      aria-label="등록 상태 초기화"
      className="fixed inset-0 z-[400] grid place-items-center bg-black/70 p-5"
    >
      <div className="w-full max-w-[400px] rounded-2xl border border-border-primary bg-surface-primary p-6 text-[14px] leading-6 text-text-primary">
        <h2 className="text-[20px] font-semibold leading-[30px]">등록 상태를 초기화할까요?</h2>
        <p className="my-4 text-text-secondary">
          등록한 게시물과 진행 중인 심사가 삭제됩니다. 프로젝트와 레퍼런스, 보드는 유지됩니다.
        </p>
        {failed && <p role="alert">브라우저 저장소 설정을 확인해 주세요.</p>}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg px-4 py-2.5">
            취소
          </button>
          <button
            onClick={() => (resetPublication() ? onReset() : setFailed(true))}
            className="rounded-lg bg-brand-primary px-4 py-2.5 font-semibold text-black"
          >
            등록 초기화
          </button>
        </div>
      </div>
    </ModalLayer>
  );
}

export function DraftCard({ go, projectId, studioId }: {
  go: (page: string, linkedProjectId?: number) => void;
  projectId?: number;
  studioId?: StudioId;
}) {
  const draft = useMobileDraft(projectId, studioId);
  if (!draft) return null;
  const character = studioCharacter(draftStudioId(draft));
  return (
    <button className="np-draft-card" onClick={() => go(prepareWorkflow(draft), linkedDraftProject(draft))}>
      <img src={studioSource(character.id, draft.selectedGridImage)} alt="" />
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] leading-[18px] text-brand-primary">
          저장된 작업 ·{" "}
          {draft.stage === "image"
            ? "이미지 생성"
            : draft.stage === "modular"
              ? "이미지 모듈화"
              : "턴어라운드"}
        </span>
        <span className="block break-keep text-[16px] font-semibold leading-6">
          {character.name} 시안 {draft.selectedGridImage + 1}{" "}
          <span className="inline-block">이어서 작업하기</span>
        </span>
      </span>
      <ChevronRight size={20} />
    </button>
  );
}

export function MobileLimit({ go }: { go: (page: string) => void }) {
  return (
    <div className="mx-auto my-20 max-w-md space-y-4 px-6 text-center text-[14px] leading-6 text-text-secondary">
      <Box className="mx-auto text-brand-primary" size={36} />
      <h2 className="text-[20px] font-semibold leading-[30px] text-text-primary">
        3D 모델링은 PC에서 이용할 수 있어요
      </h2>
      <p>모바일에서는 시안과 턴어라운드를 만들고 자동 분리된 부품을 확인할 수 있습니다.</p>
      <button
        onClick={() => go("studio")}
        className="rounded-lg bg-brand-primary px-5 py-3 font-semibold text-black"
      >
        AI 스튜디오로 이동
      </button>
    </div>
  );
}
