import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, Bot, Send, X, Sparkles } from 'lucide-react';
import { WHATSAPP_LINK, WHATSAPP_NUMBER } from '../lib/supabaseConfig';
import type { ChatMessage } from '../types/irtiqa';

const QUICK_PROMPTS = [
  'ما هي الكورسات المتوفرة؟',
  'ما هي الأسعار وباقات الاشتراك؟',
  'أنا مبتدئ، ما الكورس المناسب لي؟',
  'من هم المدربون وما الجديد؟',
];

export const FloatingActions: React.FC = () => {
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'أهلاً بك في منصة ارتقاء تك! أنا الوكيل الذكي، اسألني عن الكورسات المتوفرة، المدد، باقات الأسعار، المدربين، أو أخبرني بمستواك لأرشح لك المسار الأنسب.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, chatOpen]);

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: text,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!textToSend) setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: nextMessages
            .filter((m) => m.id !== 'welcome')
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: 'assistant',
          content: data.reply || `تواصل معنا على واتساب ${WHATSAPP_NUMBER}`,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          role: 'assistant',
          content: `تعذر الاتصال بالوكيل حالياً، تواصل معنا على واتساب ${WHATSAPP_NUMBER}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* زر الواتساب الثابت في أسفل اليسار على الطرف (44px) — يظهر في الصفحة الرئيسية فقط */}
      <a
        href={`${WHATSAPP_LINK}?text=${encodeURIComponent(
          'مرحباً منصة ارتقاء تك، أرغب في الاستفسار والاشتراك في الكورسات.'
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`تواصل عبر واتساب ${WHATSAPP_NUMBER}`}
        title="تواصل واتساب"
        className="irtiqa-water-btn fixed bottom-4 left-3 sm:left-4 z-50 w-[44px] h-[44px] rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
      >
        <MessageCircle className="w-4 h-4 text-white shrink-0" />
        <span className="text-[8px] font-extrabold text-white leading-none text-center">
          واتساب
        </span>
      </a>

      {/* زر "اسأل الوكيل" في أسفل اليمين (52px) فوق زر العودة للأعلى بمسافة 70px — يظهر في الصفحة الرئيسية فقط */}
      <button
        type="button"
        onClick={() => setChatOpen((v) => !v)}
        aria-label="اسأل الوكيل"
        title="اسأل الوكيل"
        className="irtiqa-water-btn fixed bottom-[134px] right-3 sm:right-4 z-50 w-[52px] h-[52px] rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
      >
        <Bot className="w-4 h-4 text-white shrink-0" />
        <span className="text-[9px] font-extrabold text-white leading-[1.08] text-center">
          اسأل
          <br />
          الوكيل
        </span>
      </button>

      {/* نافذة الشات الذكي */}
      {chatOpen && (
        <div
          role="dialog"
          aria-label="الوكيل الذكي لمنصة ارتقاء تك"
          className="fixed bottom-[196px] left-3 right-3 sm:left-auto sm:right-4 sm:w-96 z-50 bg-white border-2 border-[#0B1D3A] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[56vh]"
        >
          <div className="bg-[#0B1D3A] text-white px-4 py-3 flex items-center justify-between border-b-2 border-[#FFC91F]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#7C5CFF]/25 border border-[#7C5CFF] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#FFC91F]" />
              </div>
              <div>
                <p className="text-sm font-bold leading-tight">الوكيل الذكي — ارتقاء تك</p>
                <p className="text-[11px] text-[#FFC91F]">إجابات فورية من قاعدة البيانات</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="إغلاق المحادثة"
              className="p-1.5 rounded-lg text-white hover:bg-[#FFC91F] hover:text-[#0B1D3A] transition-colors duration-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-white">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#0B1D3A] text-white'
                      : 'bg-white text-[#0B1D3A] border border-[#FFC91F]/70 shadow-xs'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-end">
                <div className="rounded-xl px-3.5 py-2 text-xs bg-white text-[#0B1D3A] border border-[#7C5CFF]/40">
                  جاري البحث في بيانات المنصة...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="px-3 py-2 border-t border-[#FFC91F]/30 bg-white flex gap-1.5 overflow-x-auto no-scrollbar">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(q)}
                className="irtiqa-btn px-2.5 py-1 rounded-lg text-xs font-medium bg-white text-[#0B1D3A] border border-[#FFC91F] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-[#0B1D3A]/10 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="اكتب سؤالك عن الكورسات أو الباقات..."
              className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#0B1D3A]/25 text-[#0B1D3A] focus:outline-none focus:border-[#7C5CFF]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="irtiqa-btn px-3.5 py-2 rounded-lg bg-[#0B1D3A] text-white border border-[#0B1D3A] disabled:opacity-50 cursor-pointer"
              aria-label="إرسال"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
