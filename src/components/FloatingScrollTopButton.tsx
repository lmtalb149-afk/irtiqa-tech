import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export const FloatingScrollTopButton: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 400);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="العودة للأعلى"
      title="العودة للأعلى"
      className="irtiqa-water-btn fixed bottom-4 right-3 sm:right-4 z-50 w-[48px] h-[48px] rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
    >
      <ArrowUp className="w-3.5 h-3.5 text-white shrink-0" />
      <span className="text-[8.5px] font-extrabold text-white leading-[1.05] text-center">
        العودة
        <br />
        للأعلى
      </span>
    </button>
  );
};
