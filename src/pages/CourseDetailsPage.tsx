import React, { useEffect, useState } from 'react';
import {
  Clock,
  User,
  Lock,
  Play,
  CheckCircle2,
  Wallet,
  Copy,
  Check,
  Upload,
  X,
  Crown,
  BookOpen,
  Home,
  LogOut,
} from 'lucide-react';
import { PasswordInput } from '../components/PasswordInput';
import type {
  Course,
  LessonPublic,
  PaymentMethod,
  PricingPackage,
  Student,
} from '../types/irtiqa';

interface CourseDetailsPageProps {
  courseId: string | number;
  preselectedPricingId?: string | number;
  studentToken: string | null;
  currentStudent: Student | null;
  onStudentAuthenticated: (student: Student, token: string) => void;
  onWatchLesson: (courseId: string | number, lessonId: string | number) => void;
  onGoStudent?: () => void;
  onStudentLogout?: () => void;
}

/** ضغط صورة الإشعار من المتصفح قبل إرسالها حتى لا تتجاوز حد الخادم */
async function compressReceiptFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('تعذر قراءة الصورة'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        const maxDim = 1200;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        resolve(compressed);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export const CourseDetailsPage: React.FC<CourseDetailsPageProps> = ({
  courseId,
  preselectedPricingId,
  studentToken,
  currentStudent,
  onStudentAuthenticated,
  onWatchLesson,
  onGoStudent,
  onStudentLogout,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(String(courseId));
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<LessonPublic[]>([]);
  const [enrollment, setEnrollment] = useState<{
    id: string | number;
    status: string;
    progress_percent: number;
  } | null>(null);
  const [pricingPackages, setPricingPackages] = useState<PricingPackage[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(currentStudent?.full_name || '');
  const [whatsapp, setWhatsapp] = useState(currentStudent?.whatsapp || '');
  const [email, setEmail] = useState(currentStudent?.email || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [selectedPricingId, setSelectedPricingId] = useState<string>('');
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string>('');
  const [paymentReference, setPaymentReference] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string>('');
  const [copiedWalletId, setCopiedWalletId] = useState<string | number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCourseId(String(courseId));
  }, [courseId]);

  useEffect(() => {
    if (currentStudent) {
      setFullName(currentStudent.full_name);
      setWhatsapp(currentStudent.whatsapp);
      setEmail(currentStudent.email);
    }
  }, [currentStudent]);

  useEffect(() => {
    let active = true;
    const loadDetails = async () => {
      setLoading(true);
      setError(null);
      try {
        const [coursesListRes, courseRes, pricingRes, pmRes] = await Promise.all([
          fetch('/api/courses'),
          fetch(`/api/courses/${selectedCourseId}`, {
            headers: studentToken ? { Authorization: `Bearer ${studentToken}` } : {},
          }),
          fetch('/api/pricing'),
          fetch('/api/payment-methods'),
        ]);

        const data = (await courseRes.json()) as {
          course?: Course;
          lessons?: LessonPublic[];
          enrollment?: { id: string | number; status: string; progress_percent: number } | null;
          error?: string;
        };
        if (!courseRes.ok) {
          throw new Error(data.error || 'تعذر تحميل تفاصيل الكورس');
        }

        const coursesListData = (await coursesListRes.json()) as { courses?: Course[] };
        const pricingData = (await pricingRes.json()) as { pricing?: PricingPackage[] };
        const pmData = (await pmRes.json()) as { paymentMethods?: PaymentMethod[] };

        if (active) {
          const allPkgs = pricingData.pricing || [];
          const coursePkgs = allPkgs.filter(
            (p) => String(p.course_id) === String(selectedCourseId)
          );
          const methods = pmData.paymentMethods || [];

          setAllCourses(coursesListData.courses || []);
          setCourse(data.course || null);
          setLessons(data.lessons || []);
          setEnrollment(data.enrollment || null);
          setPricingPackages(allPkgs);
          setPaymentMethods(methods);

          if (coursePkgs.length > 0) {
            const matched =
              preselectedPricingId !== undefined
                ? coursePkgs.find((p) => String(p.id) === String(preselectedPricingId))
                : undefined;
            setSelectedPricingId(String(matched ? matched.id : coursePkgs[0].id));
          } else {
            setSelectedPricingId('');
          }

          if (methods.length > 0) {
            setSelectedPaymentMethodId((prev) =>
              methods.some((m) => String(m.id) === prev) ? prev : String(methods[0].id)
            );
          } else {
            setSelectedPaymentMethodId('');
          }
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'حدث خطأ');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetails();
    return () => {
      active = false;
    };
  }, [selectedCourseId, preselectedPricingId, studentToken]);

  const coursePackages = pricingPackages.filter(
    (p) => String(p.course_id) === String(selectedCourseId)
  );

  const handleCourseChange = (newCourseId: string) => {
    setSelectedCourseId(newCourseId);
    setSubmitError(null);
    setSubmitMessage(null);
    const nextPkgs = pricingPackages.filter((p) => String(p.course_id) === newCourseId);
    setSelectedPricingId(nextPkgs.length > 0 ? String(nextPkgs[0].id) : '');
  };

  const handleCopyAccount = async (pm: PaymentMethod) => {
    try {
      await navigator.clipboard.writeText(pm.account_number);
      setCopiedWalletId(pm.id);
      setSelectedPaymentMethodId(String(pm.id));
      setTimeout(() => {
        setCopiedWalletId((prev) => (prev === pm.id ? null : prev));
      }, 2000);
    } catch {
      setSelectedPaymentMethodId(String(pm.id));
    }
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError(null);
    if (!file.type.startsWith('image/')) {
      setSubmitError('يرجى اختيار ملف صورة صالح للإشعار');
      return;
    }
    try {
      const compressed = await compressReceiptFile(file);
      if (compressed.length > 2_000_000) {
        setSubmitError('حجم الصورة كبير جداً، يرجى اختيار صورة أصغر.');
        return;
      }
      setReceiptImage(compressed);
      setReceiptFileName(file.name);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'تعذر معالجة الصورة');
    }
  };

  const handleRequestEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitMessage(null);

    if (!studentToken && password !== confirmPassword) {
      setSubmitError('كلمة المرور غير متطابقة');
      return;
    }

    if (coursePackages.length > 0 && !selectedPricingId) {
      setSubmitError('يرجى اختيار باقة الاشتراك أولاً');
      return;
    }

    if (paymentMethods.length > 0 && !selectedPaymentMethodId) {
      setSubmitError('يرجى اختيار طريقة الدفع أولاً');
      return;
    }

    if (paymentMethods.length > 0 && !paymentReference.trim()) {
      setSubmitError('يرجى إدخال رقم عملية الدفع لتأكيد التحويل');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/enrollments/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(studentToken ? { Authorization: `Bearer ${studentToken}` } : {}),
        },
        body: JSON.stringify({
          full_name: fullName,
          whatsapp,
          email,
          password,
          confirm_password: confirmPassword,
          course_id: selectedCourseId,
          pricing_id: selectedPricingId || undefined,
          payment_method_id: selectedPaymentMethodId || undefined,
          payment_reference: paymentReference.trim() || undefined,
          receipt_image: receiptImage || undefined,
        }),
      });
      const data = (await res.json()) as {
        student?: Student;
        token?: string;
        enrollment?: { id: string | number; status: string; progress_percent: number };
        alreadyExists?: boolean;
        error?: string;
      };
      if (!res.ok || !data.student || !data.token || !data.enrollment) {
        throw new Error(data.error || 'تعذر إرسال طلب الاشتراك');
      }
      onStudentAuthenticated(data.student, data.token);
      setEnrollment(data.enrollment);
      setPassword('');
      setConfirmPassword('');
      setPaymentReference('');
      setReceiptImage(null);
      setReceiptFileName('');
      setSubmitMessage(
        data.enrollment.status === 'approved'
          ? 'اشتراكك مفعل ومعتمد في هذا الكورس! يمكنك مشاهدة الدروس الآن.'
          : 'تم الحفظ بنجاح — تم استلام طلب اشتراكك وبيانات الدفع (قيد المراجعة) وستفعل الإدارة وصولك فور المراجعة.'
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-48 rounded-2xl border border-[#FFC91F]/40 animate-pulse bg-white" />
      </main>
    );
  }

  if (error || !course) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white border border-[#FFC91F] rounded-2xl p-8 text-center">
          <p className="text-lg font-bold text-[#0B1D3A]">{error || 'الكورس غير موجود'}</p>
        </div>
      </main>
    );
  }

  const isApproved = enrollment?.status === 'approved';
  const activePricing = coursePackages.find((p) => String(p.id) === selectedPricingId) || null;
  const isLoggedInStudent = Boolean(studentToken && currentStudent);

  return (
    <main className="relative z-10 bg-[#EEF4FF]/60 min-h-[75vh] py-10 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {isLoggedInStudent && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B1D3A] text-white rounded-2xl px-5 py-3.5 border-b-4 border-[#FFC91F]">
            <p className="text-xs sm:text-sm font-bold text-[#FFC91F]">
              متابعة الدروس — {currentStudent?.full_name}
            </p>
            <div className="flex items-center gap-2.5">
              {onGoStudent && (
                <button
                  type="button"
                  onClick={onGoStudent}
                  className="irtiqa-btn inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#0B1D3A] border border-[#FFC91F] font-bold text-xs sm:text-sm cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>الرئيسية</span>
                </button>
              )}
              {onStudentLogout && (
                <button
                  type="button"
                  onClick={onStudentLogout}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-50 text-red-700 border border-red-300 hover:bg-red-100 hover:border-red-400 transition-colors font-bold text-xs sm:text-sm cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل خروج</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* تفاصيل الكورس وقائمة الدروس */}
          <div className="lg:col-span-7 space-y-8">
          <section className="bg-white border border-[#FFC91F] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFC91F] text-[#0B1D3A] text-xs font-extrabold tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>{course.duration_hours} ساعة تدريبية</span>
              </span>
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0B1D3A]/75">
                <span>المستوى: {course.level}</span>
                {course.category && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{course.category}</span>
                  </>
                )}
              </div>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1D3A] leading-snug">
              {course.title}
            </h1>

            <p className="text-base text-[#0B1D3A]/80 leading-relaxed">
              {course.description || 'برنامج تدريبي متخصص ضمن مسارات منصة ارتقاء تك.'}
            </p>

            {/* أسعار هذه الدورة فقط حسب الساعات */}
            {coursePackages.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-xs font-extrabold text-[#7C5CFF]">
                  باقات وأسعار هذه الدورة:
                </p>
                <div className="flex flex-wrap gap-2">
                  {coursePackages.map((pkg) => {
                    const selected = String(pkg.id) === selectedPricingId;
                    return (
                      <button
                        key={String(pkg.id)}
                        type="button"
                        onClick={() => setSelectedPricingId(String(pkg.id))}
                        className={`px-3 py-2 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer tabular-nums ${
                          selected
                            ? 'bg-[#0B1D3A] text-[#FFC91F] border-[#0B1D3A]'
                            : 'bg-[#EEF4FF] text-[#0B1D3A] border-[#FFC91F]'
                        }`}
                      >
                        {pkg.name} · {pkg.hours} ساعة ·{' '}
                        {Number(pkg.price_yer).toLocaleString('en-US')} ريال يمني
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-[#0B1D3A]/10 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-2 font-semibold text-[#0B1D3A]">
                <User className="w-4 h-4 text-[#7C5CFF]" />
                <span>المدرب: {course.trainer_name || 'فريق ارتقاء تك'}</span>
              </div>
              <div className="font-extrabold text-[#0B1D3A] tabular-nums">
                {activePricing
                  ? `${activePricing.hours} ساعة — ${Number(activePricing.price_yer).toLocaleString('en-US')} ريال يمني`
                  : course.price !== null &&
                    course.price !== undefined &&
                    course.price !== '' &&
                    Number(course.price) > 0
                  ? `السعر: ${course.price} دولار`
                  : 'اختر باقة الاشتراك'}
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#FFC91F]/80 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                  محتوى الكورس والدروس
                </h2>
                <p className="text-xs sm:text-sm text-[#0B1D3A]/70 mt-1">
                  {isApproved
                    ? 'اشتراكك مفعل — اضغط على أي درس لبدء المشاهدة.'
                    : 'تظهر عناوين الدروس فقط لغير المشتركين. اطلب الاشتراك لفتح المشاهدة.'}
                </p>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-lg bg-[#0B1D3A] text-white tabular-nums">
                {lessons.length} درس
              </span>
            </div>

            {lessons.length === 0 ? (
              <div className="p-6 rounded-xl border border-[#FFC91F]/50 text-center text-sm text-[#0B1D3A]/75">
                لم تُضف دروس لهذا الكورس بعد.
              </div>
            ) : (
              <div className="divide-y divide-[#0B1D3A]/10">
                {lessons.map((lesson) => {
                  const canWatch = isApproved
                    ? lesson.unlocked !== false || lesson.is_free_preview
                    : lesson.is_free_preview;
                  const isCompleted = Boolean(lesson.completed);
                  return (
                    <div
                      key={String(lesson.id)}
                      className="py-4 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                            isCompleted
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#0B1D3A] text-[#FFC91F]'
                          }`}
                        >
                          {isCompleted ? <Check className="w-4 h-4" /> : lesson.lesson_number}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-bold text-[#0B1D3A] truncate">
                            {lesson.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#0B1D3A]/65 mt-0.5">
                            <span>
                              المدرب: {lesson.trainer_name || course.trainer_name || 'فريق ارتقاء تك'}
                            </span>
                            {lesson.duration && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{lesson.duration}</span>
                              </>
                            )}
                            {isCompleted && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-700 font-bold">تم الإتمام</span>
                              </>
                            )}
                            {lesson.is_free_preview && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#7C5CFF] font-semibold">معاينة مجانية</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onWatchLesson(course.id, lesson.id)}
                        className={`irtiqa-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border shrink-0 cursor-pointer ${
                          canWatch
                            ? 'bg-[#FFC91F] text-[#0B1D3A] border-[#FFC91F]'
                            : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
                        }`}
                      >
                        {canWatch ? (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>مشاهدة</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>{isApproved ? 'أكمل السابق' : 'للمشتركين'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* بطاقة طلب الاشتراك والدفع بالمحافظ المعتمدة فقط */}
        <aside className="lg:col-span-5 space-y-6">
          {/* عرض طرق الدفع المتاحة المفعّلة من الإدارة مع زر نسخ الرقم */}
          {!isApproved && paymentMethods.length > 0 && (
            <div className="bg-white border-2 border-[#FFC91F] rounded-2xl p-6 shadow-md space-y-4">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-[#7C5CFF]" />
                <h2 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                  طرق الدفع المتاحة (المحافظ الإلكترونية)
                </h2>
              </div>
              <p className="text-xs text-[#0B1D3A]/75 leading-relaxed">
                حوّل قيمة الباقة إلى إحدى المحافظ المفعلة التالية ثم أدخل رقم عملية الدفع في النموذج أدناه:
              </p>

              <div className="space-y-3">
                {paymentMethods.map((pm) => {
                  const isSelected = selectedPaymentMethodId === String(pm.id);
                  const isCopied = copiedWalletId === pm.id;
                  return (
                    <div
                      key={String(pm.id)}
                      onClick={() => setSelectedPaymentMethodId(String(pm.id))}
                      className={`p-4 rounded-2xl border-2 transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? 'bg-[#EEF4FF] border-[#0B1D3A]'
                          : 'bg-[#EEF4FF]/40 border-[#FFC91F]/80 hover:border-[#7C5CFF]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-sm text-[#0B1D3A]">
                          {pm.wallet_name}
                        </span>
                        <span className="text-xs font-semibold text-[#0B1D3A]/75">
                          باسم: {pm.account_holder}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span
                          dir="ltr"
                          className="font-mono text-sm sm:text-base font-extrabold text-[#0B1D3A] tracking-wide select-all"
                        >
                          {pm.account_number}
                        </span>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            handleCopyAccount(pm);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-colors cursor-pointer shrink-0 ${
                            isCopied
                              ? 'bg-[#0B1D3A] text-[#FFC91F] border-[#0B1D3A]'
                              : 'bg-[#FFC91F] text-[#0B1D3A] border-[#FFC91F] hover:bg-[#0B1D3A] hover:text-white'
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>تم النسخ</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>نسخ الرقم</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-white border-2 border-[#FFC91F] rounded-2xl p-6 sm:p-7 shadow-md space-y-5">
            <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
              {isApproved ? 'أنت مشترك في هذا الكورس' : 'اطلب الاشتراك في الكورس'}
            </h2>

            {isApproved ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1D3A]">
                  <CheckCircle2 className="w-5 h-5 text-[#FFC91F]" />
                  <span>
                    تمت الموافقة على اشتراكك، نسبة التقدم الحالية: {enrollment?.progress_percent || 0}%
                  </span>
                </div>
                {lessons[0] && (
                  <button
                    type="button"
                    onClick={() => onWatchLesson(course.id, lessons[0].id)}
                    className="irtiqa-btn w-full py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-bold text-sm cursor-pointer"
                  >
                    ابدأ مشاهدة الدرس الأول
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleRequestEnroll} className="space-y-4">
                {enrollment?.status === 'pending' && (
                  <div className="p-3.5 rounded-xl bg-[#0B1D3A] text-white text-xs sm:text-sm leading-relaxed">
                    طلب اشتراكك مسجل بحالة <strong>قيد المراجعة</strong>. ستراجع الإدارة بيانات الدفع وتفعّل وصولك قريباً.
                  </div>
                )}

                {enrollment?.status === 'rejected' && (
                  <div className="p-3.5 rounded-xl border border-[#0B1D3A] text-xs sm:text-sm text-[#0B1D3A]">
                    تم رفض الطلب السابق. يرجى مراجعة بيانات التحويل وإعادة التواصل مع الإدارة.
                  </div>
                )}

                {!studentToken ? (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                        الاسم
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="أدخل اسمك الكامل"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] focus:outline-none focus:border-[#7C5CFF]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                        رقم الواتساب
                      </label>
                      <input
                        type="tel"
                        required
                        dir="ltr"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="+9677xxxxxxxx"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] text-right focus:outline-none focus:border-[#7C5CFF]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                        البريد الإلكتروني
                      </label>
                      <input
                        type="email"
                        required
                        dir="ltr"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] text-right focus:outline-none focus:border-[#7C5CFF]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                        كلمة المرور
                      </label>
                      <PasswordInput
                        required
                        minLength={4}
                        value={password}
                        onChange={setPassword}
                        ariaLabel="كلمة المرور"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                        تأكيد كلمة المرور
                      </label>
                      <PasswordInput
                        required
                        minLength={4}
                        value={confirmPassword}
                        onChange={setConfirmPassword}
                        ariaLabel="تأكيد كلمة المرور"
                      />
                    </div>
                  </>
                ) : (
                  <div className="p-3.5 rounded-xl border border-[#FFC91F] text-xs sm:text-sm text-[#0B1D3A]">
                    مسجل الدخول باسم: <strong>{currentStudent?.full_name}</strong>
                  </div>
                )}

                {/* 1) اختيار الدورة */}
                {!enrollment && allCourses.length > 0 && (
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-[#0B1D3A] mb-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-[#7C5CFF]" />
                      <span>الدورة</span>
                    </label>
                    <select
                      required
                      value={selectedCourseId}
                      onChange={(e) => handleCourseChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm font-semibold text-[#0B1D3A] bg-white focus:outline-none focus:border-[#7C5CFF]"
                    >
                      {allCourses.map((c) => (
                        <option key={String(c.id)} value={String(c.id)}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* 2) باقات هذه الدورة فقط (عدد الساعات + السعر بالريال اليمني) */}
                {!enrollment && (
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-[#0B1D3A] mb-1.5">
                      <Crown className="w-3.5 h-3.5 text-[#FFC91F]" />
                      <span>الباقة (عدد الساعات + السعر)</span>
                    </label>
                    {coursePackages.length > 0 ? (
                      <select
                        required
                        value={selectedPricingId}
                        onChange={(e) => setSelectedPricingId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm font-semibold text-[#0B1D3A] bg-white focus:outline-none focus:border-[#7C5CFF]"
                      >
                        {coursePackages.map((pkg) => (
                          <option key={String(pkg.id)} value={String(pkg.id)}>
                            {pkg.name} — {pkg.hours} ساعة —{' '}
                            {Number(pkg.price_yer).toLocaleString('en-US')} ريال يمني
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-xs font-semibold text-[#0B1D3A]/75 bg-[#EEF4FF] px-3 py-2.5 rounded-xl border border-[#FFC91F]/50">
                        لم تُضف باقات أسعار لهذه الدورة بعد.
                      </p>
                    )}
                  </div>
                )}

                {/* 3) اختيار طريقة الدفع من المحافظ المفعلة */}
                {!enrollment && paymentMethods.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                      طريقة الدفع
                    </label>
                    <select
                      required
                      value={selectedPaymentMethodId}
                      onChange={(e) => setSelectedPaymentMethodId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm font-semibold text-[#0B1D3A] bg-white focus:outline-none focus:border-[#7C5CFF]"
                    >
                      {paymentMethods.map((pm) => (
                        <option key={String(pm.id)} value={String(pm.id)}>
                          {pm.wallet_name} ({pm.account_number})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* 4) رقم عملية الدفع */}
                {!enrollment && (
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                      رقم عملية الدفع {paymentMethods.length > 0 ? '*' : '(اختياري)'}
                    </label>
                    <input
                      type="text"
                      required={paymentMethods.length > 0}
                      dir="ltr"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="مثال: 94827105"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] text-right focus:outline-none focus:border-[#7C5CFF]"
                    />
                  </div>
                )}

                {/* صورة الإشعار (اختياري) */}
                {!enrollment && (
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                      صورة الإشعار (اختياري)
                    </label>
                    <label className="flex items-center justify-center gap-2 w-full px-3.5 py-2.5 rounded-xl border-2 border-dashed border-[#FFC91F] bg-[#EEF4FF]/40 text-xs sm:text-sm font-bold text-[#0B1D3A] hover:bg-[#FFC91F]/15 transition-colors cursor-pointer">
                      <Upload className="w-4 h-4 text-[#7C5CFF]" />
                      <span className="truncate">
                        {receiptFileName || 'رفع صورة إشعار التحويل'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleReceiptChange}
                        className="hidden"
                      />
                    </label>
                    {receiptImage && (
                      <div className="mt-2 relative inline-block">
                        <img
                          src={receiptImage}
                          alt="معاينة إشعار الدفع"
                          className="h-24 w-auto rounded-xl border border-[#FFC91F] object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptImage(null);
                            setReceiptFileName('');
                          }}
                          aria-label="إزالة الصورة"
                          className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-[#0B1D3A] text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {submitError && (
                  <p className="text-xs font-bold text-red-700 bg-red-50 p-2.5 rounded-lg">
                    {submitError}
                  </p>
                )}
                {submitMessage && (
                  <p className="text-xs font-semibold text-[#0B1D3A] bg-[#FFC91F]/25 p-3 rounded-xl">
                    {submitMessage}
                  </p>
                )}

                {!enrollment && (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="irtiqa-btn w-full py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'جاري إرسال الطلب...' : 'تأكيد الطلب وإرسال بيانات الدفع'}
                  </button>
                )}
              </form>
            )}
          </div>
        </aside>
        </div>
      </div>
    </main>
  );
};
