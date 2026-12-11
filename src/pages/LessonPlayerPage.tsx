import React, { useEffect, useState, useCallback } from 'react';
import {
  Lock,
  CheckCircle2,
  Play,
  User,
  ArrowUpLeft,
  Award,
  HelpCircle,
  ArrowRight,
  Download,
  Home,
  LogOut,
} from 'lucide-react';
import { downloadCertificatePdf } from '../lib/certificatePdf';
import type {
  CertificateData,
  Course,
  EnrollmentLessonProgressItem,
  LessonPublic,
  LessonQuizResult,
  QuizQuestionPublic,
} from '../types/irtiqa';

interface LessonPlayerPageProps {
  courseId: string | number;
  lessonId: string | number;
  startQuiz?: boolean;
  studentToken: string | null;
  onSelectLesson: (courseId: string | number, lessonId: string | number) => void;
  onGoCourse: (courseId: string | number) => void;
  onGoStudent: () => void;
  onStudentLogout?: () => void;
}

export const LessonPlayerPage: React.FC<LessonPlayerPageProps> = ({
  courseId,
  lessonId,
  startQuiz,
  studentToken,
  onSelectLesson,
  onGoCourse,
  onGoStudent,
  onStudentLogout,
}) => {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [lockedByProgression, setLockedByProgression] = useState(false);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [lesson, setLesson] = useState<LessonPublic | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [lessonsList, setLessonsList] = useState<LessonPublic[]>([]);
  const [lessonsStatus, setLessonsStatus] = useState<EnrollmentLessonProgressItem[]>([]);
  const [enrollmentId, setEnrollmentId] = useState<string | number | null>(null);
  const [progressPercent, setProgressPercent] = useState(0);

  const [quiz, setQuiz] = useState<QuizQuestionPublic[]>([]);
  const [quizResult, setQuizResult] = useState<LessonQuizResult | null>(null);
  const [quizOpen, setQuizOpen] = useState(Boolean(startQuiz));
  const [isCompleted, setIsCompleted] = useState(false);
  const [nextLessonId, setNextLessonId] = useState<string | number | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);

  const [savingProgress, setSavingProgress] = useState(false);
  const [downloadingCert, setDownloadingCert] = useState(false);

  const loadLesson = useCallback(async () => {
    setLoading(true);
    setBlockedMessage(null);
    setLockedByProgression(false);
    setAuthorized(false);
    setVideoId(null);
    setSelectedAnswers({});
    setQuizFeedback(null);
    setQuizError(null);

    try {
      const headers: HeadersInit = studentToken
        ? { Authorization: `Bearer ${studentToken}` }
        : {};

      const [watchRes, courseRes] = await Promise.all([
        fetch(`/api/lessons/${lessonId}/watch`, { headers }),
        fetch(`/api/courses/${courseId}`, { headers }),
      ]);

      const watchData = (await watchRes.json()) as {
        authorized?: boolean;
        lockedByProgression?: boolean;
        message?: string;
        videoId?: string | null;
        lesson?: LessonPublic;
        course?: Course;
        enrollmentId?: string | number | null;
        progressPercent?: number;
        quiz?: QuizQuestionPublic[];
        quizResult?: LessonQuizResult | null;
        isCompleted?: boolean;
        nextLessonId?: string | number | null;
        lessonsStatus?: EnrollmentLessonProgressItem[];
      };

      const courseData = (await courseRes.json()) as {
        lessons?: LessonPublic[];
        course?: Course;
      };

      setLessonsList(courseData.lessons || []);
      setLessonsStatus(watchData.lessonsStatus || []);
      setLesson(watchData.lesson || null);
      setCourse(watchData.course || courseData.course || null);
      setEnrollmentId(watchData.enrollmentId || null);
      setProgressPercent(watchData.progressPercent || 0);
      setQuiz(watchData.quiz || []);
      setQuizResult(watchData.quizResult || null);
      setIsCompleted(Boolean(watchData.isCompleted));
      setNextLessonId(watchData.nextLessonId ?? null);

      if (watchRes.status === 403 || !watchData.authorized) {
        setAuthorized(false);
        setLockedByProgression(Boolean(watchData.lockedByProgression));
        setBlockedMessage(
          watchData.message || 'هذا الدرس للمشتركين فقط، اطلب الاشتراك عبر واتساب'
        );
      } else {
        setAuthorized(true);
        setVideoId(watchData.videoId || null);
      }
    } catch {
      setAuthorized(false);
      setBlockedMessage('تعذر التحقق من صلاحية مشاهدة الدرس حالياً.');
    } finally {
      setLoading(false);
    }
  }, [courseId, lessonId, studentToken]);

  useEffect(() => {
    loadLesson();
  }, [loadLesson]);

  useEffect(() => {
    if (startQuiz) {
      setQuizOpen(true);
      setTimeout(() => {
        document.getElementById('lesson-quiz-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } else {
      setQuizOpen(false);
    }
  }, [lessonId, startQuiz]);

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentToken || quiz.length === 0) return;
    setQuizError(null);
    setQuizFeedback(null);

    const answers = quiz.map((_, idx) => selectedAnswers[idx]);
    if (answers.some((a) => a === undefined)) {
      setQuizError('يرجى اختيار إجابة لكل سؤال قبل الإرسال.');
      return;
    }

    setSubmittingQuiz(true);
    try {
      const res = await fetch(`/api/lessons/${lessonId}/quiz/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({ answers }),
      });
      const data = (await res.json()) as {
        score?: number;
        total?: number;
        passed?: boolean;
        completed?: boolean;
        progressPercent?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'تعذر تصحيح الاختبار');
      }

      const passed = Boolean(data.passed);
      setQuizResult({
        score: data.score ?? 0,
        total: data.total ?? quiz.length,
        passed,
        completed_at: new Date().toISOString(),
      });
      if (passed) {
        setIsCompleted(true);
        if (typeof data.progressPercent === 'number') {
          setProgressPercent(data.progressPercent);
        }
        setQuizFeedback(
          `أحسنت! نتيجتك ${data.score} من ${data.total}. تم إتمام الدرس وفتح الدرس التالي بنجاح.`
        );
        await loadLesson();
      } else {
        setQuizError(
          `حصلت على ${data.score} من ${data.total}. يجب الإجابة على 2 من 3 صح على الأقل للانتقال للدرس التالي.`
        );
      }
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const handleMarkComplete = async () => {
    if (!studentToken) return;
    setSavingProgress(true);
    setQuizError(null);
    try {
      const res = await fetch(`/api/lessons/${lessonId}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
      });
      const data = (await res.json()) as {
        progressPercent?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'تعذر حفظ إتمام الدرس');
      }
      setIsCompleted(true);
      if (typeof data.progressPercent === 'number') {
        setProgressPercent(data.progressPercent);
      }
      await loadLesson();
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingProgress(false);
    }
  };

  const handleDownloadCertificate = async () => {
    if (!enrollmentId || !studentToken) return;
    setDownloadingCert(true);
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
      setQuizError(err instanceof Error ? err.message : 'تعذر تحميل الشهادة');
    } finally {
      setDownloadingCert(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="aspect-video rounded-2xl border border-[#FFC91F]/40 animate-pulse bg-white" />
      </main>
    );
  }

  const statusMap = new Map(lessonsStatus.map((s) => [String(s.id), s]));

  return (
    <main
      className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-36 space-y-6"
      onCopy={(e) => e.preventDefault()}
    >
      {studentToken && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B1D3A] text-white rounded-2xl px-5 py-3.5 border-b-4 border-[#FFC91F]">
          <p className="text-xs sm:text-sm font-bold text-[#FFC91F] truncate">
            {course?.title || 'مشاهدة الدرس'}
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onGoStudent}
              className="irtiqa-btn inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#0B1D3A] border border-[#FFC91F] font-bold text-xs sm:text-sm cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>الرئيسية</span>
            </button>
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
        {/* مشغل الفيديو المحمي والاختبار */}
        <div className="lg:col-span-8 space-y-6">
          {!authorized ? (
            <div className="bg-[#0B1D3A] text-white rounded-2xl border-2 border-[#FFC91F] p-8 sm:p-12 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-[#FFC91F]/20 border border-[#FFC91F] flex items-center justify-center mx-auto">
                <Lock className="w-8 h-8 text-[#FFC91F]" />
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                {blockedMessage || 'هذا الدرس للمشتركين فقط'}
              </h1>
              <p className="text-sm text-white/80 max-w-md mx-auto leading-relaxed">
                {lockedByProgression
                  ? 'أكمل الدرس السابق واجتز اختباره القصير (2 من 3 على الأقل) ليُفتح لك هذا الدرس تلقائياً.'
                  : 'إذا كنت مشتركاً بالفعل وتمت الموافقة على اشتراكك، سجل الدخول من لوحة الطالب برقم الواتساب أو البريد الإلكتروني.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {!lockedByProgression && (
                  <button
                    type="button"
                    onClick={() => onGoCourse(courseId)}
                    className="irtiqa-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-bold text-sm cursor-pointer"
                  >
                    <span>طلب الاشتراك في الكورس</span>
                    <ArrowUpLeft className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onGoStudent}
                  className="irtiqa-btn px-5 py-3 rounded-xl bg-white text-[#0B1D3A] border border-[#FFC91F] font-bold text-sm cursor-pointer"
                >
                  لوحة الطالب
                </button>
              </div>
            </div>
          ) : (
            <>
              <div
                className="bg-white border-2 border-[#FFC91F]/60 rounded-2xl overflow-hidden shadow-sm select-none"
                onContextMenu={(e) => e.preventDefault()}
              >
                {videoId ? (
                  <div className="relative aspect-video w-full bg-[#0B1D3A]">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&iv_load_policy=3`}
                      title={lesson?.title || 'مشغل الدرس'}
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                    {/* طبقة حماية تمنع نسخ رابط الفيديو أو النقر على عنوان/مشاركة YouTube */}
                    <div
                      aria-hidden="true"
                      onContextMenu={(e) => e.preventDefault()}
                      className="absolute top-0 left-0 right-0 h-14 z-10 bg-transparent"
                    />
                  </div>
                ) : (
                  <div className="aspect-video w-full bg-[#0B1D3A] text-white flex items-center justify-center p-6 text-center">
                    <p className="text-sm font-semibold">
                      تعذر عرض الفيديو حالياً. تواصل مع إدارة المنصة.
                    </p>
                  </div>
                )}

                <div className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[#7C5CFF]">
                        {course?.title}
                      </p>
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1D3A] mt-1">
                        {lesson?.title}
                      </h1>
                    </div>

                    {enrollmentId && (
                      <div className="flex flex-wrap items-center gap-2">
                        {quiz.length === 0 && (
                          <button
                            type="button"
                            disabled={savingProgress || isCompleted}
                            onClick={handleMarkComplete}
                            className={`irtiqa-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-75 ${
                              isCompleted
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-[#FFC91F] text-[#0B1D3A] border-[#FFC91F]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {isCompleted
                                ? `تم الإتمام (${progressPercent}%)`
                                : savingProgress
                                ? 'جاري الحفظ...'
                                : `إتمام الدرس (${progressPercent}%)`}
                            </span>
                          </button>
                        )}

                        {nextLessonId && isCompleted && (
                          <button
                            type="button"
                            onClick={() => onSelectLesson(courseId, nextLessonId)}
                            className="irtiqa-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1D3A] text-[#FFC91F] border border-[#0B1D3A] font-extrabold text-xs sm:text-sm cursor-pointer"
                          >
                            <span>الدرس التالي</span>
                            <ArrowRight className="w-4 h-4 rotate-180" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#0B1D3A]/75 pt-2 border-t border-[#0B1D3A]/10">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <User className="w-4 h-4 text-[#7C5CFF]" />
                      <span>المدرب: {lesson?.trainer_name || course?.trainer_name || 'فريق ارتقاء تك'}</span>
                    </span>
                    {lesson?.duration && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>المدة: {lesson.duration}</span>
                      </>
                    )}
                    {enrollmentId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-[#0B1D3A] tabular-nums">
                          تقدم الدورة: {progressPercent}%
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* شهادة الإتمام الفورية عند 100% */}
              {enrollmentId && progressPercent >= 100 && (
                <div className="bg-[#0B1D3A] text-white border-2 border-[#FFC91F] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Award className="w-8 h-8 text-[#FFC91F] shrink-0" />
                    <div>
                      <h2 className="font-display text-lg font-extrabold">
                        مبارك! أتممت 100% من الدورة
                      </h2>
                      <p className="text-xs text-white/80">
                        شهادتك جاهزة للتحميل بصيغة PDF بتوقيع الأستاذة Amani.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={downloadingCert}
                    onClick={handleDownloadCertificate}
                    className="irtiqa-btn inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    <span>{downloadingCert ? 'جاري التحميل...' : 'تحميل شهادتي'}</span>
                  </button>
                </div>
              )}

              {/* اختبار الدرس القصير (3 أسئلة — يتطلب 2 من 3 صح) */}
              {enrollmentId && quiz.length > 0 && (
                <section
                  id="lesson-quiz-section"
                  className="bg-white border-2 border-[#FFC91F] rounded-2xl p-6 space-y-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <HelpCircle className="w-5 h-5 text-[#7C5CFF]" />
                      <div>
                        <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B1D3A]">
                          اختبار الدرس ({quiz.length} أسئلة)
                        </h2>
                        <p className="text-xs text-[#0B1D3A]/75">
                          يجب الإجابة على {quiz.length >= 3 ? 2 : Math.max(1, Math.ceil((quiz.length * 2) / 3))} من {quiz.length} صح على الأقل للانتقال إلى الدرس التالي.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {quizResult && (
                        <span
                          className={`px-3 py-1 rounded-lg text-xs font-extrabold tabular-nums ${
                            quizResult.passed
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          النتيجة: {quizResult.score} / {quizResult.total} ({quizResult.passed ? 'ناجح ✅' : 'أعد المحاولة'})
                        </span>
                      )}

                      {!quizOpen && (
                        <button
                          type="button"
                          onClick={() => setQuizOpen(true)}
                          className="irtiqa-btn px-5 py-2.5 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-xs sm:text-sm cursor-pointer"
                        >
                          {quizResult && !quizResult.passed ? 'إعادة الاختبار' : 'ابدأ الاختبار'}
                        </button>
                      )}
                    </div>
                  </div>

                  {quizOpen && (
                    <form onSubmit={handleSubmitQuiz} className="space-y-5">
                      {quiz.map((q, qIdx) => (
                        <div
                          key={q.id || qIdx}
                          className="p-4 rounded-xl bg-[#EEF4FF]/55 border border-[#FFC91F]/60 space-y-3"
                        >
                          <p className="font-bold text-sm sm:text-base text-[#0B1D3A]">
                            {qIdx + 1}. {q.question}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {q.options.map((opt, optIdx) => {
                              const checked = selectedAnswers[qIdx] === optIdx;
                              return (
                                <label
                                  key={optIdx}
                                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                                    checked
                                      ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                                      : 'bg-white text-[#0B1D3A] border-[#0B1D3A]/15 hover:border-[#7C5CFF]'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={`quiz-q-${qIdx}`}
                                    checked={checked}
                                    onChange={() =>
                                      setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                                    }
                                    className="accent-[#FFC91F]"
                                  />
                                  <span>{opt}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))}

                      {quizError && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold text-red-700 bg-red-50 p-3 rounded-xl">
                          <span>{quizError}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAnswers({});
                              setQuizError(null);
                            }}
                            className="px-3 py-1 rounded-lg bg-[#0B1D3A] text-white text-xs font-bold cursor-pointer"
                          >
                            إعادة الاختبار
                          </button>
                        </div>
                      )}
                      {quizFeedback && (
                        <p className="text-xs sm:text-sm font-bold text-emerald-800 bg-emerald-50 p-3 rounded-xl">
                          {quizFeedback}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="submit"
                          disabled={submittingQuiz}
                          className="irtiqa-btn px-6 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
                        >
                          {submittingQuiz ? 'جاري التصحيح...' : 'إرسال إجابات الاختبار'}
                        </button>

                        {nextLessonId && isCompleted && (
                          <button
                            type="button"
                            onClick={() => onSelectLesson(courseId, nextLessonId)}
                            className="irtiqa-btn px-5 py-3 rounded-xl bg-[#0B1D3A] text-white border border-[#0B1D3A] font-extrabold text-sm cursor-pointer"
                          >
                            الانتقال للدرس التالي
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        {/* قائمة دروس الكورس */}
        <aside className="lg:col-span-4 bg-white border border-[#0B1D3A]/15 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0B1D3A]">
              دروس الكورس
            </h2>
            <button
              type="button"
              onClick={() => onGoCourse(courseId)}
              className="text-xs font-bold text-[#7C5CFF] hover:underline cursor-pointer"
            >
              صفحة الكورس
            </button>
          </div>

          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {lessonsList.map((item) => {
              const isCurrent = String(item.id) === String(lessonId);
              const status = statusMap.get(String(item.id));
              const done = Boolean(status?.completed ?? item.completed);
              const unlocked = status ? status.unlocked : item.unlocked !== false;

              return (
                <button
                  key={String(item.id)}
                  type="button"
                  onClick={() => onSelectLesson(courseId, item.id)}
                  className={`irtiqa-btn w-full text-right p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                    isCurrent
                      ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                      : 'bg-white text-[#0B1D3A] border-[#FFC91F]/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                        done
                          ? 'bg-emerald-600 text-white'
                          : isCurrent
                          ? 'bg-[#FFC91F] text-[#0B1D3A]'
                          : 'bg-[#0B1D3A] text-white'
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-4 h-4" /> : item.lesson_number}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold truncate">
                      {item.title}
                    </span>
                  </div>
                  {unlocked ? (
                    <Play className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  )}
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </main>
  );
};
