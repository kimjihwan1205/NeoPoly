import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ExternalLink,
  FileText,
  HelpCircle,
  MessageCircle,
  Search,
  X,
} from "lucide-react";
import ChatbotWidget from "./ChatbotWidget";
import ModalLayer from "./ModalLayer";
import { useStoredState } from "../localStore";

const FAQS = [
  {
    question: "NeoPoly를 무료로 사용할 수 있나요?",
    answer:
      "레퍼런스 탐색과 노트 작성은 무료로 이용할 수 있습니다.",
  },
  {
    question: "구매한 에셋을 상업 프로젝트에 사용할 수 있나요?",
    answer:
      "에셋 상세 페이지에서 라이선스 조건을 확인하세요. 모의 구매로는 사용 권한이 부여되지 않습니다.",
  },
  {
    question: "AI Studio에서 이미지를 만들 때 저작권은 어떻게 확인하나요?",
    answer:
      "참고 이미지의 이용 조건을 확인하고, 사용 권한이 있는 자료를 선택하세요.",
  },
  {
    question: "렌더링하면 크레딧이 차감되나요?",
    answer:
      "렌더링을 진행해도 크레딧은 차감되지 않습니다.",
  },
  {
    question: "환불 요청은 어떻게 하나요?",
    answer:
      "모의 구매는 금액이 청구되지 않아 환불을 요청할 필요가 없습니다.",
  },
];

const GUIDES = [
  {
    title: "시작하기 가이드",
    desc: "에셋 탐색, 노트 작성, AI Studio 기본 흐름",
    help: "Discover에서 참고할 작품을 찾고 노트에 아이디어를 적어 보세요. AI Studio에서는 만들고 싶은 이미지의 특징을 입력해 시작할 수 있습니다.",
    icon: BookOpen,
  },
  {
    title: "개인정보 및 저작권",
    desc: "문의 작성과 에셋 사용 시 유의사항",
    help: "문의 초안에 비밀번호나 결제 정보를 입력하지 마세요. 에셋을 사용할 때는 작품별 라이선스와 저작권을 확인하세요.",
    icon: FileText,
  },
  {
    title: "작품 감상",
    desc: "작품 보기와 관심 에셋 저장",
    help: "Discover에서 작품을 선택해 상세 정보를 확인하세요. 하트를 누른 작품은 관심 에셋에서 다시 볼 수 있습니다.",
    icon: MessageCircle,
  },
];

export default function SupportPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [contactOpen, setContactOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [selectedGuide, setSelectedGuide] = useState<string | null>(null);
  const [contactDraft, setContactDraft] = useStoredState('neopoly_support_draft_v1', { title: '', message: '' });

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredFaqs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return FAQS;
    return FAQS.filter((faq) =>
      `${faq.question} ${faq.answer}`.toLowerCase().includes(query),
    );
  }, [searchQuery]);

  return (
    <div className="relative min-h-[calc(100dvh-60px)] bg-bg-dark font-sans text-text-primary lg:min-h-[calc(100dvh-76px)]">
      <div className="relative overflow-hidden border-b border-[#1F2329] bg-[#0A0B0D]">
        <div className="absolute inset-0 bg-gradient-to-b from-brand-primary/5 to-transparent" />
        <div className="relative z-10 mx-auto flex max-w-[1200px] flex-col items-center px-4 py-12 text-center sm:px-6 2xl:px-8 min-[2200px]:px-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-primary/30 bg-brand-primary/10 px-3 py-1.5 text-[14px] font-medium text-brand-primary">
            <HelpCircle className="h-3.5 w-3.5" />
            고객 지원 센터
          </div>
          <h1 className="mb-4 text-[32px] font-bold text-white sm:text-[32px]">
            무엇을 도와드릴까요?
          </h1>
          <p className="mb-10 max-w-[600px] text-[15px] leading-relaxed text-neutral-400 sm:text-[17px]">
            자주 묻는 질문을 검색하거나 이용 가이드를 확인하세요.
          </p>

          <div className="np-support-search group relative mt-2 w-full max-w-[640px] shadow-[0_12px_40px_rgba(0,0,0,0.5)]">
            <Search className="absolute left-6 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400 transition group-focus-within:text-brand-primary" />
            <input
              type="text"
              placeholder="크레딧, 환불, 저작권 검색"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-14 w-full rounded-lg border border-[#2A2E36] bg-[#141518] pl-14 pr-6 text-[15px] text-white outline-none transition placeholder:text-neutral-500 focus:border-brand-primary/60"
            />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 2xl:px-8 min-[2200px]:px-10">
        <div className="flex flex-col gap-16 lg:flex-row">
          <div className="flex-1">
            <div className="mb-10">
              <h2 className="mb-2 text-[24px] font-bold text-white">
                자주 묻는 질문
              </h2>
              <p className="text-[14px] text-neutral-400">
                검색어에 맞는 답변만 자동으로 정리됩니다.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              {filteredFaqs.map((faq) => (
                <div
                  key={faq.question}
                  className="overflow-hidden rounded-lg border border-[#1F2329] bg-[#0A0B0D] transition hover:border-[#3A404F]"
                >
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-5 font-medium">
                      <span className="pr-8 text-[15px] font-medium leading-snug text-white transition group-hover:text-brand-primary">
                        {faq.question}
                      </span>
                      <span className="shrink-0 text-neutral-400 transition group-open:rotate-180">
                        <ChevronDown className="h-5 w-5" />
                      </span>
                    </summary>
                    <div className="border-t border-[#1F2329]/50 px-6 pb-6 pt-4 text-[15px] leading-[1.6] text-neutral-300">
                      {faq.answer}
                    </div>
                  </details>
                </div>
              ))}
              {filteredFaqs.length === 0 && (
                <div className="rounded-lg border border-[#1F2329] bg-[#0A0B0D] p-8 text-center text-[14px] text-neutral-400">
                  검색 결과가 없습니다. 다른 검색어를 입력해 보세요.
                </div>
              )}
            </div>

            <div className="relative mt-10 flex flex-col items-center justify-between gap-6 overflow-hidden rounded-lg border border-[#2A2E36] bg-[#0A0B0D] p-6 sm:flex-row">
              <div className="absolute right-0 top-0 -mr-20 -mt-20 h-64 w-64 rounded-full bg-brand-primary/5 blur-[80px]" />
              <div className="relative z-10 flex flex-col gap-2">
                <h3 className="text-[15px] font-medium text-white">
                  원하는 답을 찾지 못했나요?
                </h3>
                <p className="text-[14px] text-neutral-400">
                  문의할 내용을 이 기기에 초안으로 저장할 수 있습니다.
                </p>
              </div>
              <button
                onClick={() => setContactOpen(true)}
                className="relative z-10 whitespace-nowrap rounded-lg border border-[#2A2E36] bg-[#141518] px-6 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#1C1F26]"
              >
                문의 초안 작성
              </button>
            </div>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-6 lg:w-[360px]">
            <div className="mb-4">
              <h2 className="mb-2 text-[24px] font-bold text-white">
                가이드 및 리소스
              </h2>
              <p className="text-[14px] text-neutral-400">
                항목을 선택해 도움말을 확인하세요.
              </p>
            </div>

            {GUIDES.map((guide) => {
              const Icon = guide.icon;
              return (
                <button
                  key={guide.title}
                  onClick={() => {
                    setSelectedGuide(guide.title);
                    setToast("도움말을 열었습니다.");
                  }}
                  className="group flex items-start gap-4 rounded-lg border border-[#1F2329] bg-[#0A0B0D] p-5 text-left transition hover:border-brand-primary/40"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#2A2E36] bg-[#141518] transition group-hover:border-brand-primary/30 group-hover:bg-brand-primary/10">
                    <Icon className="h-5 w-5 text-neutral-400 transition group-hover:text-brand-primary" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1.5">
                    <span className="flex items-center gap-1.5 text-[15px] font-medium text-white transition group-hover:text-brand-primary">
                      {guide.title}
                      <ExternalLink className="h-3.5 w-3.5 text-neutral-500" />
                    </span>
                    <span className="text-[15px] leading-[1.6] text-neutral-300">
                      {guide.desc}
                    </span>
                  </span>
                </button>
              );
            })}

            {selectedGuide && (
              <div className="rounded-lg border border-[#2A2E36] bg-[#111215] p-5">
                <h3 className="mb-2 text-[15px] font-medium text-white">
                  {selectedGuide}
                </h3>
                <p className="text-[15px] leading-[1.6] text-neutral-300">
                  {GUIDES.find(guide => guide.title === selectedGuide)?.help}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {contactOpen && (
        <ModalLayer onClose={() => setContactOpen(false)} aria-label="고객지원 문의 초안" className="fixed inset-0 z-[300] flex items-center justify-center bg-[#050505]/80 p-4 backdrop-blur-sm">
          <div className="max-h-[90dvh] w-full max-w-[520px] overflow-y-auto rounded-lg border border-[#2A2E36] bg-[#0A0B0D] shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
            <div className="flex items-center justify-between border-b border-[#1F2329] px-6 py-5">
              <h3 className="text-[20px] font-semibold text-white">1:1 문의 초안</h3>
              <button
                aria-label="고객지원 문의 닫기"
                onClick={() => setContactOpen(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col gap-4 p-6">
              <p className="text-[14px] leading-6 text-text-secondary">초안은 이 기기에만 저장되며 고객센터로 전송되지 않습니다. 비밀번호나 결제 정보는 입력하지 마세요.</p>
              <input
                aria-label="문의 제목" value={contactDraft.title} onChange={(event) => setContactDraft((current) => ({ ...current, title: event.target.value }))}
                placeholder="제목"
                className="h-11 rounded-lg border border-[#2A2E36] bg-[#141518] px-4 text-white outline-none placeholder:text-neutral-500 focus:border-brand-primary/60"
              />
              <textarea
                aria-label="문의 내용" value={contactDraft.message} onChange={(event) => setContactDraft((current) => ({ ...current, message: event.target.value }))}
                placeholder="문의 내용을 적어주세요."
                className="h-36 resize-none rounded-lg border border-[#2A2E36] bg-[#141518] px-4 py-3 text-white outline-none placeholder:text-neutral-500 focus:border-brand-primary/60"
              />
              <button
                disabled={!contactDraft.title.trim() || !contactDraft.message.trim()}
                onClick={() => {
                  setContactOpen(false);
                  setToast("문의 초안을 이 기기에 저장했습니다.");
                }}
                className="np-primary-action rounded-lg bg-brand-primary px-5 py-3 text-[14px] font-medium text-[#050505] transition hover:bg-[#F0B43A]"
              >
                초안 보관하고 닫기
              </button>
            </div>
          </div>
        </ModalLayer>
      )}

      {toast && (
        <div className="fixed bottom-8 right-8 z-[150] rounded-lg border border-[#2A2E36] bg-[#111317] px-4 py-3 text-[14px] font-medium text-white shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
          {toast}
        </div>
      )}

      <ChatbotWidget />
    </div>
  );
}
