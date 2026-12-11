import React, { useState } from 'react';
import {
  Clock,
  User,
  ArrowUpLeft,
  CheckCircle2,
  BookOpen,
  MessageCircle,
  Sparkles,
  Cpu,
  Smartphone,
  Megaphone,
  Crown,
  X,
  Star,
  Award,
  Quote,
} from 'lucide-react';
import { WHATSAPP_LINK, WHATSAPP_NUMBER } from '../lib/supabaseConfig';
import type {
  AboutContent,
  Course,
  PricingPackage,
  TestimonialItem,
} from '../types/irtiqa';

import professorAmaniPortrait from '../assets/images/professor_amani_portrait_1796860514189.jpg';

interface HomePageProps {
  courses: Course[];
  pricingPackages: PricingPackage[];
  about?: AboutContent;
  testimonials?: TestimonialItem[];
  loading: boolean;
  onOpenCourse: (courseId: string | number, preselectedPricingId?: string | number) => void;
  onRequestEnroll: (courseId: string | number, preselectedPricingId?: string | number) => void;
  onGoStudent: () => void;
}

const STAIR_STEPS = [
  {
    step: 1,
    level: 'مبتدئ',
    title: 'الدرجة الأولى: البداية والتأسيس',
    subtitle: 'أساسيات الذكاء الاصطناعي وهندسة الأوامر وصناعة المحتوى',
    heightClass: 'h-24',
  },
  {
    step: 2,
    level: 'متوسط',
    title: 'الدرجة الثانية: التوسع والتوليد',
    subtitle: 'احتراف الذكاء الاصطناعي التوليدي وبناء تدفقات العمل',
    heightClass: 'h-36',
  },
  {
    step: 3,
    level: 'متقدم',
    title: 'الدرجة الثالثة: الإتقان والبناء',
    subtitle: 'إنشاء المواقع وتطبيقات الهواتف الذكية بالذكاء الاصطناعي',
    heightClass: 'h-48',
  },
];

// شريط علوي ملون وأيقونة مميزة لكل كورس مع لمسة #7C5CFF
const CARD_ACCENTS = [
  {
    bar: 'bg-[#FFC91F]',
    iconBg: 'bg-[#7C5CFF]/12 text-[#7C5CFF] border border-[#7C5CFF]/35',
    Icon: Sparkles,
  },
  {
    bar: 'bg-[#7C5CFF]',
    iconBg: 'bg-[#7C5CFF]/15 text-[#7C5CFF] border border-[#7C5CFF]/40',
    Icon: Cpu,
  },
  {
    bar: 'bg-[#2563EB]',
    iconBg: 'bg-[#7C5CFF]/12 text-[#7C5CFF] border border-[#7C5CFF]/35',
    Icon: Smartphone,
  },
  {
    bar: 'bg-[#22C55E]',
    iconBg: 'bg-[#7C5CFF]/12 text-[#7C5CFF] border border-[#7C5CFF]/35',
    Icon: Megaphone,
  },
];

// أنماط ملونة فاخرة لبطاقات باقات الاشتراك من نفس ألوان الهوية
const PRICING_STYLES = [
  {
    topBar: 'bg-[#FFC91F]',
    border: 'border-[#FFC91F]',
    cardBg: 'bg-white',
    badgeBg: 'bg-[#FFC91F] text-[#0B1D3A]',
    priceColor: 'text-[#0B1D3A]',
    btnClass: 'bg-[#FFC91F] text-[#0B1D3A] border-[#FFC91F]',
  },
  {
    topBar: 'bg-[#7C5CFF]',
    border: 'border-[#7C5CFF]',
    cardBg: 'bg-[#0B1D3A] text-white',
    badgeBg: 'bg-[#FFC91F] text-[#0B1D3A]',
    priceColor: 'text-[#FFC91F]',
    btnClass: 'bg-[#FFC91F] text-[#0B1D3A] border-[#FFC91F]',
  },
  {
    topBar: 'bg-[#0B1D3A]',
    border: 'border-[#FFC91F]',
    cardBg: 'bg-[#EEF4FF]',
    badgeBg: 'bg-[#7C5CFF] text-white',
    priceColor: 'text-[#0B1D3A]',
    btnClass: 'bg-[#0B1D3A] text-white border-[#0B1D3A]',
  },
];

const FEATURES = [
  {
    num: '01',
    title: 'مسار صاعد من المبتدئ إلى المتقدم',
    desc: 'منهجية واضحة تبدأ معك من المفاهيم الأساسية وهندسة الأوامر حتى تطوير المواقع والتطبيقات بالذكاء الاصطناعي.',
  },
  {
    num: '02',
    title: 'محتوى مرئي منظم ومُراجع',
    desc: 'تُراجع الدروس التعليمية بعناية وتُرفع عبر YouTube Studio وتُتاح حصرياً للمشتركين الموافق عليهم.',
  },
  {
    num: '03',
    title: 'متابعة دقيقة لتقدم الطالب',
    desc: 'لوحة طالب مخصصة تعرض كورساتك المعتمدة فقط ونسبة الإنجاز الفعلي المحفوظة في قاعدة البيانات.',
  },
  {
    num: '04',
    title: 'وكيل ذكي ودعم مباشر عبر واتساب',
    desc: 'مساعد ذكي يجيبك فوراً من بيانات المنصة الحية، مع تواصل مباشر عبر واتساب على الرقم المعتمد.',
  },
];

const WORKFLOW_STEPS = [
  { num: '01', text: 'يتفق المدرب الجديد مع إدارة منصة ارتقاء تك على تقديم الدورة التدريبية.' },
  { num: '02', text: 'يرسل المدرب الفيديوهات والمواد التعليمية لإدارة المنصة.' },
  { num: '03', text: 'يراجع المدير المحتوى ويرفع الفيديوهات عبر YouTube Studio.' },
  { num: '04', text: 'ينشئ المدير الكورس من لوحة التحكم ويحدد المدرب والقسم والساعات وحالة الإتاحة.' },
  { num: '05', text: 'يظهر الكورس مباشرة للطلاب في الصفحة الرئيسية للمنصة.' },
  { num: '06', text: 'يسجل الطالب بياناته ويختار الدورة والباقة ويدفع عبر المحافظ المعتمدة.' },
  { num: '07', text: 'يراجع المدير الطلب والإشعار ويوافق على الاشتراك لتفعيل الوصول للطالب.' },
  { num: '08', text: 'يشاهد الطالب الدروس المسموح بها فقط ويتابع تقدمه خطوة بخطوة.' },
];

export const HomePage: React.FC<HomePageProps> = ({
  courses,
  pricingPackages,
  about,
  testimonials,
  loading,
  onOpenCourse,
  onRequestEnroll,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<string>('الكل');
  const [pricingCourseFilter, setPricingCourseFilter] = useState<string>('all');
  const [selectedPkgForCourse, setSelectedPkgForCourse] = useState<PricingPackage | null>(null);
  const [amaniImgError, setAmaniImgError] = useState(false);

  const aboutData: AboutContent = about || {
    title: 'من نحن — بإشراف الأستاذة Amani',
    subtitle: 'مؤسسة ومشرفة المسارات التدريبية في منصة ارتقاء تك',
    bio: 'تقود الأستاذة Amani رؤية منصة ارتقاء تك لبناء جيل عربي متمكن من أدوات الذكاء الاصطناعي التوليدي وهندسة الأوامر وتطوير التطبيقات الحديثة، مع متابعة مستمرة لمستوى كل متدرب من الصفر حتى الاحتراف.',
  };
  const displayTestimonials = (testimonials || []).slice(0, 3);

  const courseTitleMap = new Map(courses.map((c) => [String(c.id), c.title]));

  const filteredCourses =
    selectedLevel === 'الكل'
      ? courses
      : courses.filter((c) => c.level === selectedLevel);

  const filteredPricing =
    pricingCourseFilter === 'all'
      ? pricingPackages
      : pricingPackages.filter((p) => String(p.course_id) === pricingCourseFilter);

  const handleStairClick = (level: string) => {
    setSelectedLevel(level);
    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubscribePackage = (pkg: PricingPackage) => {
    if (pkg.course_id && courses.some((c) => String(c.id) === String(pkg.course_id))) {
      onRequestEnroll(pkg.course_id, pkg.id);
      return;
    }
    if (courses.length === 1) {
      onRequestEnroll(courses[0].id, pkg.id);
      return;
    }
    if (courses.length > 1) {
      setSelectedPkgForCourse(pkg);
      return;
    }
    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="bg-white text-[#0B1D3A]">
      {/* القسم 1: البطل — خلفية بيضاء #FFFFFF */}
      <section id="hero" className="bg-white border-b border-[#FFC91F]/50">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-sm sm:text-base font-extrabold text-[#7C5CFF] tracking-wide">
                منصة ارتقاء تك — Irtiqa Tech
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-black text-[#0B1D3A] leading-[1.16]">
                اصعد سلم الذكاء الاصطناعي
              </h1>
              <p className="text-base sm:text-lg text-[#0B1D3A]/85 leading-relaxed max-w-2xl">
                منصة تعليمية عربية فاخرة متخصصة في برامج الذكاء الاصطناعي أون لاين، تأخذك من التأسيس وهندسة الأوامر والذكاء التوليدي وصولاً لبناء المواقع وتطبيقات الهواتف الذكية.
              </p>

              {/* أزرار البطل بجانب بعضها بحجم كامل وواضح ولا يُقص أي حرف مع مسافة 25px سفلية */}
              <div className="flex flex-row flex-wrap items-center gap-3.5 sm:gap-4 pt-2 pb-[25px]">
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="irtiqa-btn flex-1 sm:flex-initial min-w-[165px] px-6 sm:px-7 py-3.5 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border-2 border-[#FFC91F] font-extrabold text-sm sm:text-base shadow-md whitespace-nowrap text-center cursor-pointer"
                >
                  ابدأ التعلم الآن
                </button>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="irtiqa-btn irtiqa-btn-navy flex-1 sm:flex-initial min-w-[165px] px-6 sm:px-7 py-3.5 rounded-xl bg-[#0B1D3A] text-white border-2 border-[#0B1D3A] font-extrabold text-sm sm:text-base shadow-md whitespace-nowrap text-center cursor-pointer"
                >
                  تصفح الكورسات
                </button>
              </div>
            </div>

            {/* درج الارتقاء الذهبي الصاعد مثل الشعار */}
            <div className="lg:col-span-6">
              <div className="relative bg-white border-2 border-[#FFC91F] rounded-3xl p-6 sm:p-8 shadow-[0_14px_38px_rgba(11,29,58,0.08)] overflow-hidden">
                <svg
                  viewBox="0 0 400 220"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-95"
                >
                  <path
                    d="M 28 195 Q 190 175 352 42"
                    fill="none"
                    stroke="#7C5CFF"
                    strokeWidth="4"
                    strokeLinecap="round"
                    opacity="0.35"
                  />
                  <path
                    d="M 332 45 L 354 39 L 349 62"
                    fill="none"
                    stroke="#FFC91F"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>

                <div className="relative z-10 flex items-center justify-between mb-6">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1D3A]">
                      درج الارتقاء الذهبي
                    </h2>
                    <p className="text-xs sm:text-sm text-[#0B1D3A]/75 mt-0.5">
                      اضغط على أي درجة للانتقال إلى كورساتها
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-full bg-[#0B1D3A] text-[#FFC91F] border-2 border-[#FFC91F] flex items-center justify-center font-extrabold text-lg">
                    ↑
                  </div>
                </div>

                <div className="relative z-10 grid grid-cols-3 gap-3 sm:gap-4 items-end pt-4">
                  {STAIR_STEPS.map((item) => (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => handleStairClick(item.level)}
                      className="group text-right focus:outline-none cursor-pointer"
                    >
                      <div
                        className={`${item.heightClass} w-full rounded-t-2xl bg-[#0B1D3A] border-t-4 border-[#FFC91F] p-3 flex flex-col justify-between transition-all duration-200 group-hover:-translate-y-1.5 group-hover:shadow-[0_10px_24px_rgba(255,201,31,0.35)]`}
                      >
                        <span className="inline-block self-start px-2.5 py-0.5 rounded-md bg-[#FFC91F] text-[#0B1D3A] text-[11px] font-extrabold">
                          {item.level}
                        </span>
                        <span className="text-white text-xs sm:text-sm font-bold leading-snug line-clamp-2">
                          {item.title}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="relative z-10 grid grid-cols-3 gap-3 sm:gap-4 mt-3 text-[11px] sm:text-xs text-[#0B1D3A]/75 font-medium">
                  {STAIR_STEPS.map((item) => (
                    <p key={item.step} className="leading-relaxed">
                      {item.subtitle}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* القسم 2: الكورسات — خلفية أزرق فاتح جداً #EEF4FF */}
      <section id="courses" className="bg-[#EEF4FF] border-b border-[#FFC91F]/50">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1D3A]">
                الكورسات التدريبية المعتمدة
              </h2>
              <p className="text-sm sm:text-base text-[#0B1D3A]/75 mt-2">
                مسارات متخصصة من المبتدئ إلى المتقدم تُعرض مباشرة مع باقات أسعارها حسب الساعات.
              </p>
            </div>

            <div className="grid grid-cols-4 sm:flex items-center gap-2">
              {['الكل', 'مبتدئ', 'متوسط', 'متقدم'].map((lvl) => {
                const active = selectedLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSelectedLevel(lvl)}
                    className={`irtiqa-btn px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                        : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-72 rounded-2xl bg-white border border-[#FFC91F] p-6 animate-pulse flex flex-col justify-between"
                >
                  <div className="h-6 w-2/3 bg-[#0B1D3A]/10 rounded" />
                  <div className="h-16 w-full bg-[#0B1D3A]/5 rounded" />
                  <div className="h-10 w-1/3 bg-[#FFC91F]/30 rounded" />
                </div>
              ))}
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="bg-white border border-[#FFC91F] rounded-2xl p-8 text-center">
              <p className="text-base font-semibold text-[#0B1D3A]">
                لا توجد كورسات مطابقة لهذا المستوى حالياً.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
              {filteredCourses.map((course, idx) => {
                const accent = CARD_ACCENTS[idx % CARD_ACCENTS.length];
                const CardIcon = accent.Icon;
                const coursePkgs = pricingPackages.filter(
                  (p) => String(p.course_id) === String(course.id)
                );
                return (
                  <article
                    key={String(course.id)}
                    className="group bg-white border border-[#FFC91F] rounded-2xl shadow-[0_8px_24px_rgba(11,29,58,0.06)] overflow-hidden transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_16px_36px_rgba(255,201,31,0.3)] flex flex-col justify-between"
                  >
                    <div className={`h-2.5 w-full ${accent.bar}`} />

                    <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-4">
                          <div
                            className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${accent.iconBg}`}
                          >
                            <CardIcon className="w-7 h-7" />
                          </div>

                          <div className="flex flex-col items-end gap-1.5">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFC91F] text-[#0B1D3A] text-xs font-extrabold tabular-nums">
                              <Clock className="w-3.5 h-3.5" />
                              <span>{course.duration_hours} ساعة</span>
                            </span>
                            <span className="text-xs font-bold text-[#0B1D3A]/75">
                              المستوى: {course.level}
                              {course.category ? ` · ${course.category}` : ''}
                            </span>
                          </div>
                        </div>

                        <h3
                          onClick={() => onOpenCourse(course.id)}
                          className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1D3A] leading-snug cursor-pointer group-hover:text-[#7C5CFF] transition-colors duration-200"
                        >
                          {course.title}
                        </h3>

                        {course.description && (
                          <p className="text-sm sm:text-base text-[#0B1D3A]/75 leading-relaxed line-clamp-2">
                            {course.description}
                          </p>
                        )}

                        {/* أسعار هذه الدورة فقط حسب الساعات */}
                        {coursePkgs.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {coursePkgs.map((pkg) => (
                              <button
                                key={String(pkg.id)}
                                type="button"
                                onClick={() => onRequestEnroll(course.id, pkg.id)}
                                className="px-2.5 py-1 rounded-lg bg-[#EEF4FF] border border-[#FFC91F] text-[11px] sm:text-xs font-extrabold text-[#0B1D3A] hover:bg-[#FFC91F] transition-colors cursor-pointer tabular-nums"
                              >
                                {pkg.name} ({pkg.hours} ساعة):{' '}
                                {Number(pkg.price_yer).toLocaleString('en-US')} ر.ي
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-4 border-t border-[#0B1D3A]/10 space-y-4">
                        <div className="flex items-center justify-between gap-4 text-sm">
                          <div className="flex items-center gap-1.5 text-[#0B1D3A]/85 font-semibold">
                            <User className="w-4 h-4 text-[#7C5CFF]" />
                            <span>المدرب: {course.trainer_name || 'فريق ارتقاء تك'}</span>
                          </div>

                          <div className="font-extrabold text-[#0B1D3A] tabular-nums">
                            {coursePkgs.length > 0
                              ? `${Number(coursePkgs[0].price_yer).toLocaleString('en-US')} ر.ي (${coursePkgs[0].hours} ساعة)`
                              : course.price !== null &&
                                course.price !== undefined &&
                                course.price !== '' &&
                                Number(course.price) > 0
                              ? `${course.price} دولار`
                              : 'حسب الباقة'}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => onRequestEnroll(course.id)}
                            className="irtiqa-btn px-3 sm:px-4 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-xs sm:text-sm whitespace-nowrap cursor-pointer"
                          >
                            اطلب الاشتراك
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCourse(course.id)}
                            className="irtiqa-btn irtiqa-btn-navy inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-3 rounded-xl bg-[#0B1D3A] text-white border border-[#0B1D3A] font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer"
                          >
                            <BookOpen className="w-4 h-4 text-[#FFC91F] shrink-0" />
                            <span>تفاصيل الدروس</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* القسم 3: أسعار الاشتراكات حسب الدورة والساعات */}
      <section id="pricing" className="bg-white border-b border-[#FFC91F]/50">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#7C5CFF] mb-1.5">
                <Crown className="w-4 h-4 text-[#FFC91F]" />
                <span>باقات الاشتراك حسب الدورة والساعات</span>
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1D3A]">
                أسعار الاشتراكات
              </h2>
              <p className="text-sm sm:text-base text-[#0B1D3A]/75 mt-2">
                كل باقة مرتبطة بدورتها وعدد ساعاتها المعتمدة بالريال اليمني.
              </p>
            </div>

            {courses.length > 0 && pricingPackages.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPricingCourseFilter('all')}
                  className={`irtiqa-btn px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    pricingCourseFilter === 'all'
                      ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                      : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
                  }`}
                >
                  كل الدورات
                </button>
                {courses.map((c) => (
                  <button
                    key={String(c.id)}
                    type="button"
                    onClick={() => setPricingCourseFilter(String(c.id))}
                    className={`irtiqa-btn px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      pricingCourseFilter === String(c.id)
                        ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                        : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
                    }`}
                  >
                    {c.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredPricing.length === 0 ? (
            <div className="bg-[#EEF4FF] border border-[#FFC91F] rounded-2xl p-8 text-center">
              <p className="text-base font-bold text-[#0B1D3A]">
                {pricingPackages.length === 0
                  ? 'سيتم عرض باقات وأسعار الاشتراكات بالريال اليمني هنا فور إضافتها من لوحة الإدارة.'
                  : 'لا توجد باقات مضافة لهذه الدورة حالياً.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredPricing.map((pkg, idx) => {
                const style = PRICING_STYLES[idx % PRICING_STYLES.length];
                const isDark = style.cardBg.includes('bg-[#0B1D3A]');
                const resolvedCourseTitle =
                  pkg.course_title ||
                  (pkg.course_id ? courseTitleMap.get(String(pkg.course_id)) : null) ||
                  'دورة تدريبية';

                return (
                  <article
                    key={String(pkg.id)}
                    className={`rounded-3xl border-2 ${style.border} ${style.cardBg} shadow-[0_12px_32px_rgba(11,29,58,0.08)] overflow-hidden transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_18px_40px_rgba(255,201,31,0.3)] flex flex-col justify-between`}
                  >
                    <div className={`h-2.5 w-full ${style.topBar}`} />

                    <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-extrabold ${style.badgeBg}`}
                          >
                            <Crown className="w-3.5 h-3.5" />
                            <span>{pkg.name}</span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums ${
                              isDark
                                ? 'bg-white/15 text-[#FFC91F]'
                                : 'bg-[#EEF4FF] text-[#0B1D3A] border border-[#0B1D3A]/15'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>{pkg.hours} ساعة</span>
                          </span>
                        </div>

                        <h3
                          className={`font-display text-lg font-extrabold leading-snug ${
                            isDark ? 'text-white' : 'text-[#0B1D3A]'
                          }`}
                        >
                          {resolvedCourseTitle}
                        </h3>

                        <div className="pt-1">
                          <div
                            className={`font-display text-3xl sm:text-4xl font-black tabular-nums ${style.priceColor}`}
                          >
                            {Number(pkg.price_yer).toLocaleString('en-US')}{' '}
                            <span className="text-base sm:text-lg font-extrabold">ريال يمني</span>
                          </div>
                        </div>

                        <p
                          className={`text-sm sm:text-base leading-relaxed ${
                            isDark ? 'text-white/85' : 'text-[#0B1D3A]/80'
                          }`}
                        >
                          {pkg.description ||
                            'اشتراك شامل لمتابعة الدروس التطبيقية والدعم التعليمي داخل المنصة.'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSubscribePackage(pkg)}
                        className={`irtiqa-btn w-full py-3.5 rounded-xl border-2 font-extrabold text-sm sm:text-base cursor-pointer ${style.btnClass}`}
                      >
                        اشترك الآن
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* القسم 4: المميزات — خلفية أزرق فاتح جداً #EEF4FF */}
      <section id="features" className="bg-[#EEF4FF] border-b border-[#FFC91F]/40">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="mb-10 max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1D3A]">
              مميزات التعلم في ارتقاء تك
            </h2>
            <p className="text-sm sm:text-base text-[#0B1D3A]/75 mt-2">
              بيئة تعليمية عملية تركز على التطبيق المباشر وحماية حقوق المدربين والطلاب.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {FEATURES.map((feat) => (
              <div
                key={feat.num}
                className="bg-white border border-[#FFC91F] rounded-2xl p-6 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-block text-sm font-extrabold text-[#0B1D3A] bg-[#FFC91F] px-3 py-1 rounded-lg tabular-nums">
                    {feat.num}
                  </span>
                  <Sparkles className="w-5 h-5 text-[#7C5CFF]" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#0B1D3A] mb-2">
                  {feat.title}
                </h3>
                <p className="text-sm sm:text-base text-[#0B1D3A]/75 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* القسم 5: كيف نعمل — خلفية بيضاء #FFFFFF */}
      <section id="how-it-works" className="bg-white border-b border-[#FFC91F]/40">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="mb-10 max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1D3A]">
              كيف تعمل المنصة
            </h2>
            <p className="text-sm sm:text-base text-[#0B1D3A]/75 mt-2">
              آلية منظمة من تجهيز الدورة مع المدرب وحتى تفعيل الاشتراك ومتابعة التقدم.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.num}
                className="bg-[#EEF4FF]/60 border border-[#FFC91F]/80 rounded-2xl p-5 shadow-xs flex flex-col gap-3 hover:-translate-y-1 transition-all duration-200"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-[#0B1D3A] bg-[#FFC91F] px-2.5 py-0.5 rounded-lg tabular-nums">
                    {step.num}
                  </span>
                  <CheckCircle2 className="w-5 h-5 text-[#7C5CFF]" />
                </div>
                <p className="text-sm font-semibold text-[#0B1D3A] leading-relaxed">
                  {step.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* القسم 6: من نحن (الأستاذة Amani) وآراء الطلاب — خلفية أزرق فاتح #EEF4FF */}
      <section id="about" className="bg-[#EEF4FF] border-b border-[#FFC91F]/50">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
          <div className="bg-white border-2 border-[#FFC91F] rounded-3xl p-6 sm:p-10 shadow-[0_12px_32px_rgba(11,29,58,0.07)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4 flex justify-center">
              {!amaniImgError ? (
                <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-3xl overflow-hidden border-4 border-[#FFC91F] shadow-lg bg-[#0B1D3A]">
                  <img
                    src={professorAmaniPortrait}
                    alt="صورة الأستاذة Amani — مشرفة منصة ارتقاء تك"
                    referrerPolicy="no-referrer"
                    onError={() => setAmaniImgError(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div
                  className="w-56 h-56 sm:w-64 sm:h-64 rounded-3xl border-4 border-[#FFC91F] bg-[#0B1D3A] text-white flex flex-col items-center justify-center p-6 text-center shadow-lg"
                >
                  <Award className="w-12 h-12 text-[#FFC91F] mb-3" />
                  <span className="font-display text-lg font-extrabold">الأستاذة Amani</span>
                  <span className="text-xs text-[#FFC91F] mt-1">منصة ارتقاء تك</span>
                </div>
              )}
            </div>

            <div className="lg:col-span-8 space-y-4">
              <p className="text-xs sm:text-sm font-extrabold text-[#7C5CFF]">
                {aboutData.subtitle}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0B1D3A]">
                {aboutData.title}
              </h2>
              <p className="text-sm sm:text-base text-[#0B1D3A]/85 leading-relaxed">
                {aboutData.bio}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs sm:text-sm font-bold text-[#0B1D3A]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#7C5CFF]" />
                  <span>شهادات إتمام موثقة بتوقيع الأستاذة Amani</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#FFC91F]" />
                  <span>اختبارات تقييمية بعد كل درس</span>
                </span>
              </div>
            </div>
          </div>

          {displayTestimonials.length > 0 && (
            <div className="space-y-6">
              <div className="max-w-2xl">
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1D3A]">
                  ماذا قال طلابنا
                </h2>
                <p className="text-sm sm:text-base text-[#0B1D3A]/75 mt-2">
                  تجارب حقيقية لمتدربين خاضوا رحلة التعلم والتطبيق العملي في منصة ارتقاء تك.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {displayTestimonials.map((item) => (
                  <article
                    key={item.id}
                    className="bg-white border border-[#FFC91F] rounded-2xl p-6 shadow-xs flex flex-col justify-between gap-4 hover:-translate-y-1 transition-all duration-200"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1" aria-label={`التقييم ${item.rating} من 5 نجوم`}>
                          {Array.from({ length: 5 }).map((_, starIdx) => (
                            <Star
                              key={starIdx}
                              className={`w-4 h-4 ${
                                starIdx < item.rating
                                  ? 'text-[#FFC91F] fill-[#FFC91F]'
                                  : 'text-[#0B1D3A]/20'
                              }`}
                            />
                          ))}
                        </div>
                        <Quote className="w-5 h-5 text-[#7C5CFF]/60" />
                      </div>
                      <p className="text-sm text-[#0B1D3A]/85 leading-relaxed">
                        {item.quote}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#0B1D3A]/10 flex items-center justify-between">
                      <span className="font-display text-sm font-extrabold text-[#0B1D3A]">
                        {item.student_name}
                      </span>
                      <span className="text-xs font-bold text-[#7C5CFF]">
                        خريج ارتقاء تك
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* القسم 7: ابدأ التعلم الآن — خلفية بيضاء #FFFFFF */}
      <section id="start-learning" className="bg-white">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 pb-40 sm:pb-28">
          <div className="bg-[#0B1D3A] text-white rounded-3xl p-8 sm:p-12 border-2 border-[#FFC91F] shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-3 max-w-2xl">
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white">
                ابدأ التعلم الآن مع ارتقاء تك
              </h2>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                اختر الكورس المناسب لمستواك، أرسل طلب الاشتراك مع رقم عملية الدفع، أو تواصل معنا مباشرة عبر واتساب على الرقم{' '}
                <span dir="ltr" className="font-bold text-[#FFC91F]">
                  {WHATSAPP_NUMBER}
                </span>{' '}
                لتفعيل اشتراكك فوراً.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() =>
                  document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="irtiqa-btn inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm sm:text-base whitespace-nowrap cursor-pointer"
              >
                <span>ابدأ التعلم الآن</span>
                <ArrowUpLeft className="w-4 h-4" />
              </button>

              <a
                href={`${WHATSAPP_LINK}?text=${encodeURIComponent(
                  'مرحباً ارتقاء تك، أرغب في الاستفسار عن الاشتراك في دورات الذكاء الاصطناعي.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="irtiqa-btn inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white text-[#0B1D3A] border border-[#FFC91F] font-bold text-sm sm:text-base whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#7C5CFF]" />
                <span>تواصل واتساب</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* نافذة احتياطية لاختيار الكورس إذا لم تكن الباقة مرتبطة بدورة محددة */}
      {selectedPkgForCourse && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1D3A]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedPkgForCourse(null)}
        >
          <div
            className="bg-white border-2 border-[#FFC91F] rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-block px-3 py-1 rounded-lg bg-[#FFC91F] text-[#0B1D3A] text-xs font-extrabold">
                  {selectedPkgForCourse.name} — {selectedPkgForCourse.hours} ساعة —{' '}
                  {Number(selectedPkgForCourse.price_yer).toLocaleString('en-US')} ريال يمني
                </span>
                <h3 className="font-display text-xl font-extrabold text-[#0B1D3A] mt-2">
                  اختر الكورس الذي ترغب بالاشتراك فيه
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPkgForCourse(null)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl border border-[#0B1D3A]/20 flex items-center justify-center text-[#0B1D3A] hover:bg-[#EEF4FF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-[55vh] overflow-y-auto">
              {courses.map((course) => (
                <button
                  key={String(course.id)}
                  type="button"
                  onClick={() => {
                    const pkgId = selectedPkgForCourse.id;
                    setSelectedPkgForCourse(null);
                    onRequestEnroll(course.id, pkgId);
                  }}
                  className="w-full text-right p-4 rounded-2xl border border-[#FFC91F]/80 bg-[#EEF4FF]/55 hover:bg-[#FFC91F]/25 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <p className="font-bold text-sm sm:text-base text-[#0B1D3A]">
                      {course.title}
                    </p>
                    <p className="text-xs text-[#0B1D3A]/70 mt-0.5">
                      المستوى: {course.level} · {course.duration_hours} ساعة
                    </p>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-[#0B1D3A] text-[#FFC91F] text-xs font-extrabold shrink-0">
                    متابعة الدفع ←
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
