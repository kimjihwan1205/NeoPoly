import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Bot, User, Minimize2, BotMessageSquare } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'bot' | 'user';
  content: string;
}

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'bot',
      content: '안녕하세요. NeoPoly 지원 도우미입니다. 무엇을 도와드릴까요?'
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = () => {
    if (!inputValue.trim()) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue
    };
    
    setMessages(prev => [...prev, userMessage]);
    setInputValue('');

    // Simulate bot response
    setTimeout(() => {
      let botContent = '고객 지원 센터 검색창에 궁금한 기능이나 주제를 입력해 보세요. 관련 질문과 답변을 확인할 수 있습니다.';
      
      if (inputValue.includes('지원') || inputValue.includes('support') || inputValue.includes('어떤 내용')) {
        botContent = '‘자주 묻는 질문’에서 구매와 크레딧 관련 답변을 확인하세요. 처음 이용하신다면 ‘시작하기 가이드’에서 에셋 탐색과 노트 작성 방법을 살펴보세요.';
      }

      const botMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'bot',
        content: botContent
      };
      setMessages(prev => [...prev, botMessage]);
    }, 800);
  };

  return (
    <>
      {/* Floating Chat Button */}
      <button 
        onClick={() => setIsOpen(true)}
        className={`np-chatbot-trigger fixed bottom-4 right-4 z-[100] flex h-12 w-12 items-center justify-center rounded-full border border-brand-primary/60 bg-[#141518] text-brand-primary shadow-[0_8px_24px_rgba(0,0,0,0.6)] transition-all hover:scale-110 hover:border-brand-primary hover:bg-[#1A1C21] sm:bottom-6 sm:right-6 sm:h-[52px] sm:w-[52px] lg:bottom-10 lg:right-10 ${isOpen ? 'scale-0 opacity-0 pointer-events-none' : 'scale-100 opacity-100'}`}
        aria-label="AI 도우미 열기"
      >
        <BotMessageSquare className="w-6 h-6 stroke-[1.5px]" />
      </button>

      {/* Chat Window */}
      <div 
        className={`np-chatbot-window fixed inset-x-3 bottom-3 z-[110] flex h-[min(620px,calc(100dvh-84px))] flex-col overflow-hidden rounded-2xl border border-[#2A2E36] bg-[#0A0B0D] transition-all duration-300 origin-bottom-right sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[520px] sm:w-[360px] lg:bottom-10 lg:right-10 ${isOpen ? 'scale-100 opacity-100' : 'scale-75 opacity-0 pointer-events-none'}`}
      >
        {/* Header */}
        <div className="np-chatbot-header flex justify-between items-center px-5 py-4 bg-[#141518] border-b border-[#1F2329] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-brand-primary flex items-center justify-center border border-brand-primary/30 shadow-[0_0_12px_rgba(224,161,46,0.2)]">
              <BotMessageSquare className="w-4 h-4 text-[#050505]" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-white leading-none mb-1">AI 도우미</h3>
              <p className="np-chatbot-online text-[11px] font-medium text-brand-primary">온라인</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setIsOpen(false)}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-[#2A2E36] hover:text-white sm:h-8 sm:w-8"
              aria-label="AI 도우미 닫기"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Message List */}
        <div className="np-chatbot-messages flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar bg-bg-dark">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
              {msg.role === 'bot' && (
                <div className="np-chatbot-bot-avatar w-8 h-8 rounded-full bg-[#141518] border border-[#2A2E36] shrink-0 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-brand-primary" />
                </div>
              )}
              <div 
                className={`max-w-[85%] px-4 py-3 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user' 
                    ? 'bg-brand-primary text-[#050505] rounded-tr-sm font-medium'
                    : 'np-chatbot-bot-bubble bg-[#141518] border border-[#2A2E36] text-text-primary rounded-tl-sm'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="np-chatbot-footer p-4 bg-[#141518] border-t border-[#1F2329] shrink-0">
          <div className="np-chatbot-input flex items-center gap-2 bg-[#0A0B0D] border border-[#2A2E36] rounded-xl p-1.5 focus-within:border-brand-primary/50 transition-colors">
            <input 
              type="text" 
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="메시지를 입력하세요..."
              className="flex-1 bg-transparent border-none text-[13px] text-white focus:outline-none px-3 py-2 placeholder:text-neutral-500"
            />
            <button 
              onClick={handleSend}
              disabled={!inputValue.trim()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-primary text-[#050505] transition-opacity disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:w-8"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
