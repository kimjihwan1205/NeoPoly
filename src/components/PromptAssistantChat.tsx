import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, ImagePlus, Sparkles } from "lucide-react";

export interface PromptMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  time: string;
  /** Suggested answers; only the latest question's are shown. */
  options?: string[];
}

/** Conversation side of the prompt helper. Every answer is handed to `onSend`, which writes the prompt. */
export default function PromptAssistantChat({ messages, isReplying, onSend, onAddReference }: {
  messages: PromptMessage[];
  isReplying: boolean;
  onSend: (text: string) => void;
  onAddReference: () => void;
}) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({ top: list.scrollHeight, behavior: calm ? "auto" : "smooth" });
  }, [messages, isReplying]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || isReplying) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <>
      <div ref={listRef} role="log" aria-label="프롬프트 도우미 대화" className="custom-scrollbar flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
        {messages.map((message, index) => message.role === "user" ? (
          <div key={message.id} className="flex max-w-[85%] flex-col items-end gap-1 self-end">
            <p className="rounded-2xl rounded-tr-sm border border-[#2A2E36] bg-[#1C1E23] px-4 py-3 text-[15px] leading-[1.6] text-neutral-100">{message.content}</p>
            <span className="text-[12px] leading-[18px] text-neutral-400">{message.time}</span>
          </div>
        ) : (
          <div key={message.id} className="flex max-w-[92%] gap-3 sm:max-w-[85%]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#2A2E36] bg-[#141518]" aria-hidden="true">
              <Sparkles className="h-4 w-4 text-brand-primary" />
            </span>
            <div className="flex min-w-0 flex-col items-start gap-2.5">
              <p className="rounded-2xl rounded-tl-sm border border-[#1F2329] bg-[#141518] px-4 py-3 text-[15px] leading-[1.6] text-neutral-100">{message.content}</p>
              {index === messages.length - 1 && !isReplying && message.options && message.options.length > 0 && (
                <div className="np-prompt-options flex flex-wrap gap-2" role="group" aria-label="추천 답변">
                  {message.options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => { onSend(option); inputRef.current?.focus({ preventScroll: true }); }}
                      className="min-h-11 rounded-lg border border-[#2A2E36] bg-[#0A0B0D] px-3.5 text-[14px] leading-[22px] text-neutral-200 transition-colors hover:border-brand-primary hover:text-white sm:min-h-10"
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {isReplying && <p role="status" className="pl-12 text-[14px] leading-[22px] text-neutral-400">프롬프트에 정리하는 중…</p>}
      </div>

      <form onSubmit={submit} className="shrink-0 px-4 pb-5 pt-2 sm:px-6 lg:px-8 lg:pb-8">
        <div className="np-prompt-composer rounded-2xl border border-[#2A2E36] bg-[#0A0B0D] p-3 transition-colors focus-within:border-brand-primary">
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={300}
            aria-label="프롬프트 도우미에게 답하기"
            placeholder="만들고 싶은 이미지를 편하게 말해 주세요"
            className="block w-full border-none bg-transparent px-2 py-1 text-[16px] leading-[26px] text-neutral-100 outline-none placeholder:text-neutral-400 focus:outline-none sm:text-[15px]"
          />
          <div className="mt-2 flex items-center justify-between">
            <button type="button" onClick={onAddReference} className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-[14px] text-neutral-300 transition-colors hover:text-white">
              <ImagePlus className="h-4 w-4" aria-hidden="true" /> 레퍼런스 추가
            </button>
            <button type="submit" aria-label="보내기" disabled={!text.trim() || isReplying} className="np-primary-action flex h-10 w-10 items-center justify-center rounded-full bg-brand-primary text-black transition-colors hover:bg-[#F0B43A] disabled:opacity-40">
              <ArrowUp className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
