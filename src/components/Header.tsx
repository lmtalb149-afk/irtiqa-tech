import React from 'react';
import { Home, GraduationCap, ShieldCheck } from 'lucide-react';
import { BRAND_LOGO_PATH } from '../lib/supabaseConfig';
import type { AppPage } from '../types/irtiqa';

export type HomeSectionId = 'hero' | 'courses' | 'features' | 'how-it-works' | 'start-learning';

interface HeaderProps {
  currentPage: AppPage;
  activeSection: HomeSectionId;
  lockPublicExit?: boolean;
  onNavigateHome: () => void;
  onSelectSection: (section: HomeSectionId) => void;
  onGoStudent: () => void;
  onGoAdmin: () => void;
}

const HOME_SECTION_ITEMS: Array<{ id: HomeSectionId; label: string }> = [
  { id: 'hero', label: 'الرئيسية' },
  { id: 'courses', label: 'الكورسات' },
  { id: 'features', label: 'المميزات' },
  { id: 'how-it-works', label: 'كيف نعمل' },
];

export const Header: React.FC<HeaderProps> = ({
  currentPage,
  activeSection,
  lockPublicExit = false,
  onNavigateHome,
  onSelectSection,
  onGoStudent,
  onGoAdmin,
}) => {
  const isHome = currentPage.name === 'home';
  const isDashboardPage = currentPage.name === 'admin' || currentPage.name === 'student';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b-2 border-[#FFC91F] shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 space-y-3">
        {/* الصف العلوي: الشعار شفاف بدون مربع أبيض (>70px) على اليمين وبجانبه اسم المنصة بخطين */}
        <div dir="rtl" className="flex items-center justify-between gap-4 flex-wrap">
          {lockPublicExit ? (
            <div className="flex items-center gap-3 sm:gap-4 shrink-0 py-1 text-right">
              <img
                src={BRAND_LOGO_PATH}
                alt="شعار منصة ارتقاء تك - Irtiqa Tech"
                referrerPolicy="no-referrer"
                className="h-[74px] sm:h-[86px] w-auto object-contain shrink-0"
              />
              <div className="flex flex-col justify-center items-start text-right">
                <span className="font-display text-lg sm:text-2xl font-black text-[#0B1D3A] leading-tight whitespace-nowrap">
                  منصة ارتقاء تك
                </span>
                <span
                  dir="ltr"
                  className="text-xs sm:text-sm font-extrabold text-[#FFC91F] tracking-wider leading-tight mt-0.5 drop-shadow-[0_1px_1px_rgba(11,29,58,0.28)] whitespace-nowrap"
                >
                  Irtiqa Tech
                </span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex items-center gap-3 sm:gap-4 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] rounded-xl py-1 transition-transform duration-200 hover:scale-[1.01] active:scale-[0.99] cursor-pointer text-right"
              aria-label="العودة إلى الرئيسية - منصة ارتقاء تك"
            >
              <img
                src={BRAND_LOGO_PATH}
                alt="شعار منصة ارتقاء تك - Irtiqa Tech"
                referrerPolicy="no-referrer"
                className="h-[74px] sm:h-[86px] w-auto object-contain shrink-0"
              />
              <div className="flex flex-col justify-center items-start text-right">
                <span className="font-display text-lg sm:text-2xl font-black text-[#0B1D3A] leading-tight whitespace-nowrap">
                  منصة ارتقاء تك
                </span>
                <span
                  dir="ltr"
                  className="text-xs sm:text-sm font-extrabold text-[#FFC91F] tracking-wider leading-tight mt-0.5 drop-shadow-[0_1px_1px_rgba(11,29,58,0.28)] whitespace-nowrap"
                >
                  Irtiqa Tech
                </span>
              </div>
            </button>
          )}

          {!isHome && !isDashboardPage && !lockPublicExit && (
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1D3A] text-white border border-[#FFC91F] shadow-[0_4px_16px_rgba(255,201,31,0.4)] font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 hover:scale-105 hover:bg-[#FFC91F] hover:text-[#0B1D3A] active:scale-95"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>← الرئيسية</span>
            </button>
          )}
        </div>

        {/* أزرار الموقع تظهر في الصفحة الرئيسية فقط */}
        {isHome && (
          <nav
            aria-label="التنقل الرئيسي"
            className="grid grid-cols-3 md:grid-cols-6 gap-2.5 sm:gap-3"
          >
            {HOME_SECTION_ITEMS.map((item) => {
              const isActive = isHome && activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`irtiqa-btn w-full px-2 sm:px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap text-center flex items-center justify-center cursor-pointer ${
                    isActive
                      ? 'bg-[#0B1D3A] text-white border-[#0B1D3A] shadow-sm'
                      : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={onGoAdmin}
              className="irtiqa-btn w-full inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap bg-white text-[#0B1D3A] border-[#FFC91F] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#7C5CFF] shrink-0" />
              <span>لوحة المدير</span>
            </button>

            <button
              type="button"
              onClick={onGoStudent}
              className="irtiqa-btn w-full inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap bg-white text-[#0B1D3A] border-[#FFC91F] cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#7C5CFF] shrink-0" />
              <span>لوحة الطالب</span>
            </button>
          </nav>
        )}
      </div>
    </header>
  );
};
