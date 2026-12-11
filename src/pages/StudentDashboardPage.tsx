import React, { useEffect, useState, useCallback } from 'react';
import {
  GraduationCap,
  Clock,
  Play,
  LogOut,
  Home,
  CheckCircle2,
  Lock,
  Award,
  Download,
} from 'lucide-react';
import { PasswordInput } from '../components/PasswordInput';
import { downloadCertificatePdf } from '../lib/certificatePdf';
import type { CertificateData, Enrollment, Student } from '../types/irtiqa';

interface StudentDashboardPageProps {
  studentToken: string | null;
  currentStudent: Student | null;
  homeSignal?: number;
  onStudentAuthenticated: (student: Student, token: string) => void;
  onStudentLogout: () => void;
  onOpenCourse: (courseId: string | number) => void;
  onStartLessonQuiz?: (courseId: string | number, lessonId: string | number) => void;
  onGoHome: () => void;
}

export const StudentDashboardPage: React.FC<StudentDashboardPageProps> = ({
  studentToken,
  currentStudent,
  homeSignal,
  onStudentAuthenticated,
  onStudentLogout,
  onOpenCourse,
  onStartLessonQuiz,
  onGoHome,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [approvedCourses, setApprovedCourses] = useState<Enrollment[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [downloadingCertId, setDownloadingCertId] = useState<string | number | null>(null);
  const [certError, setCertError] = useState<string | null>(null);

  const fetchMyCourses = useCallback(async (token: string) => {
    setLoadingCourses(true);
    try {
      const res = await fetch('/api/students/me/courses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        student?: Student;
        approvedCourses?: Enrollment[];
        pendingCount?: number;
      };
      if (res.ok) {
        setApprovedCourses(data.approvedCourses || []);
        setPendingCount(data.pendingCount || 0);
      }
    } finally {
      setLoadingCourses(false);
    }
  }, []);

  useEffect(() => {
    if (studentToken) {
      fetchMyCourses(studentToken);
    }
  }, [studentToken, homeSignal, fetchMyCourses]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/students/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = (await res.json()) as {
        student?: Student;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.student || !data.token) {
        throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة');
      }
      setPassword('');
      onStudentAuthenticated(data.student, data.token);
    } catch {
      setLoginError('اسم المستخدم أو كلمة المرور غير صحيحة');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleDownloadCertificate = async (enrollmentId: string | number) => {
    if (!studentToken) return;
    setCertError(null);
    setDownloadingCertId(enrollmentId);
    try {
      const res = await fetch(`/api/enrollments/${enrollmentId}/certificate`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      const data = (await res.json()) as {
        certificate?: CertificateData;
        error?: string;
      };
      if (!res.ok || !data.certificate) {
        throw new Error(data.error || 'تعذر إصدار الشهادة');
      }
      await downloadCertificatePdf(data.certificate);
    } catch (err) {
      setCertError(err instanceof Error ? err.message : 'تعذر تحميل الشهادة');
    } finally {
      setDownloadingCertId(null);
    }
  };

  if (!studentToken || !currentStudent) {
    return (
      <main className="relative z-10 bg-[#EEF4FF]/60 min-h-[75vh] py-12 pb-20 px-4 sm:px-6">
        <div className="max-w-lg mx-auto space-y-4">
          <div className="flex justify-start">
            <button
              type="button"
              onClick={onGoHome}
              className="irtiqa-btn inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B1D3A] text-white border border-[#FFC91F] font-bold text-xs sm:text-sm cursor-pointer"
            >
              <Home className="w-4 h-4 text-[#FFC91F]" />
              <span>العودة للموقع</span>
            </button>
          </div>

          <div className="bg-white border-2 border-[#FFC91F] rounded-2xl p-6 sm:p-8 shadow-md space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#0B1D3A] text-[#FFC91F] flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-extrabold text-[#0B1D3A]">
                  دخول لوحة الطالب
                </h1>
                <p className="text-xs sm:text-sm text-[#0B1D3A]/75">
                  سجل الدخول بالبريد الإلكتروني أو رقم الواتساب وكلمة المرور
                </p>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                  البريد الإلكتروني أو رقم الواتساب
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="+9677xxxxxxxx أو email@example.com"
                  className="w-full px-4 py-3 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] text-right focus:outline-none focus:border-[#7C5CFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                  كلمة المرور
                </label>
                <PasswordInput
                  required
                  value={password}
                  onChange={setPassword}
                  ariaLabel="كلمة المرور"
                />
              </div>

              {loginError && (
                <p className="text-xs font-bold text-red-700 bg-red-50 p-2.5 rounded-lg">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="irtiqa-btn w-full py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
              >
                {loginLoading ? 'جاري التحقق...' : 'دخول'}
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-24 space-y-8">
      <section className="bg-[#0B1D3A] text-white rounded-2xl p-6 sm:p-8 border-b-4 border-[#FFC91F] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#FFC91F]">لوحة الطالب — ارتقاء تك</p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
            مرحباً، {currentStudent.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-white/80">
            {currentStudent.email} · <span dir="ltr">{currentStudent.whatsapp}</span>
          </p>
        </div>

        {/* أزرار لوحة الطالب فقط: [ الرئيسية ] لصفحة الطالب الرئيسية و [ تسجيل خروج ] بالأحمر الفاتح */}
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              fetchMyCourses(studentToken);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="irtiqa-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0B1D3A] border border-[#FFC91F] font-bold text-xs sm:text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>الرئيسية</span>
          </button>

          <button
            type="button"
            onClick={onStudentLogout}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-50 text-red-700 border border-red-300 hover:bg-red-100 hover:border-red-400 transition-colors font-bold text-xs sm:text-sm cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل خروج</span>
          </button>
        </div>
      </section>

      {pendingCount > 0 && (
        <div className="bg-white border border-[#7C5CFF] rounded-2xl p-5">
          <p className="text-sm font-semibold text-[#0B1D3A]">
            لديك {pendingCount} طلب اشتراك قيد المراجعة من إدارة المنصة. بمجرد الموافقة سيظهر الكورس هنا تلقائياً.
          </p>
        </div>
      )}

      {certError && (
        <div className="bg-red-50 border border-red-300 text-red-700 rounded-2xl p-4 text-xs sm:text-sm font-bold">
          {certError}
        </div>
      )}

      <section className="space-y-5">
        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1D3A]">
          كورساتي المعتمدة وتقدمي
        </h2>

        {loadingCourses ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-48 rounded-2xl border border-[#FFC91F]/40 animate-pulse bg-white"
              />
            ))}
          </div>
        ) : approvedCourses.length === 0 ? (
          <div className="bg-white border border-[#FFC91F]/70 rounded-2xl p-8 text-center space-y-3">
            <p className="text-base font-bold text-[#0B1D3A]">
              لا توجد لديك كورسات معتمدة حتى الآن.
            </p>
            <p className="text-sm text-[#0B1D3A]/75">
              تظهر هنا الكورسات التي تمت الموافقة عليها فقط من إدارة المنصة.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {approvedCourses.map((enr) => {
              const course = enr.course;
              if (!course) return null;
              const pct = Math.min(100, Math.max(0, enr.progress_percent || 0));
              const totalLessons = enr.total_lessons_count ?? (course.lesson_count || 0);
              const completedLessons = enr.completed_lessons_count ?? 0;
              const remainingLessons = Math.max(0, totalLessons - completedLessons);
              const lessonsProgress = enr.lessons_progress || [];

              return (
                <article
                  key={String(enr.id)}
                  className="bg-white border border-[#FFC91F] rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFC91F] text-[#0B1D3A] text-xs font-extrabold tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{enr.pricing_hours || course.duration_hours} ساعة</span>
                      </span>
                      <span className="text-xs font-bold text-[#0B1D3A]/75 tabular-nums">
                        المستوى: {course.level} · {totalLessons} درس
                      </span>
                    </div>

                    <h3 className="font-display text-xl font-bold text-[#0B1D3A]">
                      {course.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#0B1D3A]/75">
                      المدرب: {course.trainer_name || 'فريق ارتقاء تك'}
                    </p>
                  </div>

                  {/* تتبع التقدم: النسبة المئوية + الدروس المنجزة والمتبقية */}
                  <div className="space-y-2.5 bg-[#EEF4FF]/60 p-4 rounded-xl border border-[#FFC91F]/60">
                    <div className="flex items-center justify-between text-xs font-bold text-[#0B1D3A]">
                      <span>نسبة التقدم</span>
                      <span className="tabular-nums text-sm font-extrabold text-[#0B1D3A]">
                        {pct}%
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-[#0B1D3A]/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#FFC91F] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold text-[#0B1D3A]/80 tabular-nums pt-0.5">
                      <span className="text-emerald-700">
                        المنجز: {completedLessons} درس
                      </span>
                      <span>المتبقي: {remainingLessons} درس</span>
                    </div>
                  </div>

                  {/* علامة صح ✅ على كل درس منجز */}
                  {lessonsProgress.length > 0 && (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {lessonsProgress.map((lp) => (
                        <div
                          key={String(lp.id)}
                          className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border border-[#0B1D3A]/10 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {lp.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : lp.unlocked ? (
                              <Play className="w-3.5 h-3.5 text-[#7C5CFF] shrink-0" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-[#0B1D3A]/45 shrink-0" />
                            )}
                            <span
                              className={`truncate font-semibold ${
                                lp.completed ? 'text-emerald-800' : 'text-[#0B1D3A]'
                              }`}
                            >
                              {lp.lesson_number}. {lp.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {lp.has_quiz && lp.quiz_score !== null && (
                              <span className="text-[11px] font-bold text-[#7C5CFF] tabular-nums">
                                {lp.quiz_score}/{lp.quiz_total ?? 3}
                              </span>
                            )}
                            {lp.has_quiz && lp.unlocked && onStartLessonQuiz && (
                              <button
                                type="button"
                                onClick={() => onStartLessonQuiz(course.id, lp.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer transition-colors ${
                                  lp.quiz_passed
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                    : 'bg-[#FFC91F] text-[#0B1D3A] border-[#FFC91F]'
                                }`}
                              >
                                {lp.quiz_passed ? '✅ مراجعة الاختبار' : 'ابدأ الاختبار'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {pct >= 100 && (
                      <button
                        type="button"
                        disabled={downloadingCertId === enr.id}
                        onClick={() => handleDownloadCertificate(enr.id)}
                        className="irtiqa-btn w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border-2 border-[#FFC91F] font-extrabold text-sm cursor-pointer shadow-sm disabled:opacity-60"
                      >
                        <Award className="w-4 h-4" />
                        <Download className="w-4 h-4" />
                        <span>
                          {downloadingCertId === enr.id
                            ? 'جاري تجهيز الشهادة (PDF)...'
                            : 'تحميل شهادتي'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenCourse(course.id)}
                      className="irtiqa-btn irtiqa-btn-navy w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0B1D3A] text-white border border-[#0B1D3A] font-bold text-sm cursor-pointer"
                    >
                      <Play className="w-4 h-4 text-[#FFC91F]" />
                      <span>متابعة الدروس</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
