import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  Plus,
  Trash2,
  Check,
  X,
  Search,
  BookOpen,
  Video,
  Users,
  UserPlus,
  Settings,
  Edit3,
  Home,
  LogOut,
  CheckSquare,
  Bell,
  Wallet,
  CreditCard,
  Image as ImageIcon,
  MessageCircle,
  Download,
  HelpCircle,
  Star,
  AlertTriangle,
  Award,
  Eye,
} from 'lucide-react';
import { PasswordInput } from '../components/PasswordInput';
import { downloadCertificatePdf } from '../lib/certificatePdf';
import type {
  AboutContent,
  AdminCertificateRecord,
  AdminUser,
  Course,
  Enrollment,
  LessonAdmin,
  PaymentMethod,
  PricingPackage,
  QuizQuestionAdmin,
  QuizResultRecord,
  Student,
  TeacherRecord,
  TestimonialItem,
} from '../types/irtiqa';

interface AdminDashboardPageProps {
  adminToken: string | null;
  currentAdminUser: AdminUser | null;
  homeSignal?: number;
  onAdminAuthenticated: (token: string, user: AdminUser) => void;
  onAdminLogout: () => void;
  onCoursesChanged: () => void;
  onGoHome: () => void;
}

type AdminTab =
  | 'home'
  | 'courses'
  | 'lessons'
  | 'quizzes'
  | 'certificates'
  | 'students'
  | 'enrollments'
  | 'pricing'
  | 'site'
  | 'teachers'
  | 'settings';

function formatWhatsappHref(phone?: string | null, message?: string): string | null {
  const digits = (phone || '').replace(/[^0-9]/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

const APPROVAL_WHATSAPP_TEXT = 'مبروك، تم قبول اشتراكك في منصة ارتقاء تك، ادخل الآن بحسابك';

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  adminToken,
  currentAdminUser,
  homeSignal,
  onAdminAuthenticated,
  onAdminLogout,
  onCoursesChanged,
  onGoHome,
}) => {
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('home');
  const [showNotifications, setShowNotifications] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<LessonAdmin[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [pricingList, setPricingList] = useState<PricingPackage[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [quizzesMap, setQuizzesMap] = useState<Record<string, QuizQuestionAdmin[]>>({});
  const [quizResults, setQuizResults] = useState<QuizResultRecord[]>([]);
  const [certificates, setCertificates] = useState<AdminCertificateRecord[]>([]);
  const [previewCertificate, setPreviewCertificate] = useState<AdminCertificateRecord | null>(null);
  const [aboutContent, setAboutContent] = useState<AboutContent>({
    title: 'من نحن — بإشراف الأستاذة Amani',
    subtitle: 'مؤسسة ومشرفة المسارات التدريبية في منصة ارتقاء تك',
    bio: '',
  });
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [previewReceipt, setPreviewReceipt] = useState<string | null>(null);

  // تنبيه واتساب جاهز فور قبول الاشتراك
  const [approvalWhatsappPrompt, setApprovalWhatsappPrompt] = useState<{
    studentName: string;
    courseTitle: string;
    href: string;
  } | null>(null);

  // محرر اختبار الدرس (3 أسئلة في نافذة الدرس)
  const [quizEditingLesson, setQuizEditingLesson] = useState<LessonAdmin | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionAdmin[]>([
    { id: 'q-1', question: '', options: ['', '', '', ''], correct_index: 0 },
    { id: 'q-2', question: '', options: ['', '', '', ''], correct_index: 0 },
    { id: 'q-3', question: '', options: ['', '', '', ''], correct_index: 0 },
  ]);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [quizModalMsg, setQuizModalMsg] = useState<string | null>(null);
  const [quizModalErr, setQuizModalErr] = useState<string | null>(null);

  // تبويب الاختبارات المخصص (إضافة/تعديل/حذف سؤال لأي درس)
  const [quizFormCourseId, setQuizFormCourseId] = useState('');
  const [quizFormLessonId, setQuizFormLessonId] = useState('');
  const [quizFormQuestionId, setQuizFormQuestionId] = useState<string | null>(null);
  const [quizFormQuestion, setQuizFormQuestion] = useState('');
  const [quizFormOpt1, setQuizFormOpt1] = useState('');
  const [quizFormOpt2, setQuizFormOpt2] = useState('');
  const [quizFormOpt3, setQuizFormOpt3] = useState('');
  const [quizFormOpt4, setQuizFormOpt4] = useState('');
  const [quizFormCorrectIdx, setQuizFormCorrectIdx] = useState<number>(0);
  const [savingSingleQuiz, setSavingSingleQuiz] = useState(false);
  const [singleQuizMsg, setSingleQuizMsg] = useState<string | null>(null);
  const [singleQuizErr, setSingleQuizErr] = useState<string | null>(null);

  // محرر من نحن وآراء الطلاب
  const [savingSiteContent, setSavingSiteContent] = useState(false);
  const [siteMsg, setSiteMsg] = useState<string | null>(null);
  const [siteErr, setSiteErr] = useState<string | null>(null);

  // إدارة الباقات وأسعار الاشتراكات المرتبطة بالدورة والساعات
  const [pkgCourseId, setPkgCourseId] = useState('');
  const [pkgName, setPkgName] = useState('حسب الساعات');
  const [pkgHours, setPkgHours] = useState('20');
  const [pkgPriceYer, setPkgPriceYer] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgActive, setPkgActive] = useState(true);
  const [editingPkg, setEditingPkg] = useState<PricingPackage | null>(null);
  const [savingPkg, setSavingPkg] = useState(false);
  const [pkgMsg, setPkgMsg] = useState<string | null>(null);
  const [pkgErr, setPkgErr] = useState<string | null>(null);

  // إدارة طرق الدفع والمحافظ
  const [walletName, setWalletName] = useState('');
  const [walletNumber, setWalletNumber] = useState('');
  const [walletHolder, setWalletHolder] = useState('');
  const [walletActive, setWalletActive] = useState(true);
  const [editingWallet, setEditingWallet] = useState<PaymentMethod | null>(null);
  const [savingWallet, setSavingWallet] = useState(false);
  const [walletMsg, setWalletMsg] = useState<string | null>(null);
  const [walletErr, setWalletErr] = useState<string | null>(null);

  // نموذج إضافة درس جديد
  const [lessonCourseId, setLessonCourseId] = useState<string>('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonNumber, setLessonNumber] = useState('1');
  const [lessonYoutubeUrl, setLessonYoutubeUrl] = useState('');
  const [lessonTrainerName, setLessonTrainerName] = useState('');
  const [lessonDuration, setLessonDuration] = useState('');
  const [lessonFreePreview, setLessonFreePreview] = useState(false);
  const [lessonMsg, setLessonMsg] = useState<string | null>(null);
  const [lessonErr, setLessonErr] = useState<string | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);

  const [lessonFilterCourse, setLessonFilterCourse] = useState<string>('all');
  const [lessonSearch, setLessonSearch] = useState('');

  // نموذج إنشاء كورس جديد
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseHours, setCourseHours] = useState('20');
  const [coursePrice, setCoursePrice] = useState('');
  const [courseLevel, setCourseLevel] = useState<'مبتدئ' | 'متوسط' | 'متقدم'>('مبتدئ');
  const [courseTrainer, setCourseTrainer] = useState('');
  const [courseCategory, setCourseCategory] = useState('');
  const [courseActive, setCourseActive] = useState(true);
  const [courseMsg, setCourseMsg] = useState<string | null>(null);
  const [courseErr, setCourseErr] = useState<string | null>(null);
  const [savingCourse, setSavingCourse] = useState(false);

  // فلتر الاشتراكات
  const [enrollFilter, setEnrollFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected'
  >('all');

  // إضافة وتعديل الأستاذات (للمدير الرئيسي فقط)
  const [showAddTeacherForm, setShowAddTeacherForm] = useState(true);
  const [teacherFullName, setTeacherFullName] = useState('');
  const [teacherUsername, setTeacherUsername] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [teacherConfirmPassword, setTeacherConfirmPassword] = useState('');
  const [teacherMsg, setTeacherMsg] = useState<string | null>(null);
  const [teacherErr, setTeacherErr] = useState<string | null>(null);
  const [savingTeacher, setSavingTeacher] = useState(false);

  const [editingTeacher, setEditingTeacher] = useState<TeacherRecord | null>(null);
  const [editTeacherName, setEditTeacherName] = useState('');
  const [editTeacherUsername, setEditTeacherUsername] = useState('');
  const [editTeacherPassword, setEditTeacherPassword] = useState('');
  const [editTeacherConfirmPassword, setEditTeacherConfirmPassword] = useState('');

  // إعدادات الحساب
  const [accountUsername, setAccountUsername] = useState(currentAdminUser?.username || '');
  const [accountFullName, setAccountFullName] = useState(currentAdminUser?.full_name || '');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountConfirmPassword, setAccountConfirmPassword] = useState('');
  const [accountMsg, setAccountMsg] = useState<string | null>(null);
  const [accountErr, setAccountErr] = useState<string | null>(null);
  const [savingAccount, setSavingAccount] = useState(false);

  useEffect(() => {
    fetch('/api/admin/auth-status').catch(() => null);
  }, []);

  useEffect(() => {
    if (currentAdminUser) {
      setAccountUsername(currentAdminUser.username);
      setAccountFullName(currentAdminUser.full_name || '');
    }
  }, [currentAdminUser]);

  useEffect(() => {
    if (homeSignal && homeSignal > 0) {
      setTab('home');
      setShowNotifications(false);
    }
  }, [homeSignal]);

  const fetchOverview = useCallback(
    async (token: string) => {
      setLoadingData(true);
      try {
        const res = await fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as {
          courses?: Course[];
          lessons?: LessonAdmin[];
          students?: Student[];
          enrollments?: Enrollment[];
          teachers?: TeacherRecord[];
          pricing?: PricingPackage[];
          paymentMethods?: PaymentMethod[];
          quizzes?: Record<string, QuizQuestionAdmin[]>;
          quizResults?: QuizResultRecord[];
          certificates?: AdminCertificateRecord[];
          about?: AboutContent;
          testimonials?: TestimonialItem[];
          lastBackupAt?: string | null;
          error?: string;
        };
        if (res.status === 401) {
          onAdminLogout();
          return;
        }
        const loadedCourses = data.courses || [];
        const loadedLessons = data.lessons || [];
        setCourses(loadedCourses);
        setLessons(loadedLessons);
        setStudents(data.students || []);
        setEnrollments(data.enrollments || []);
        setTeachers(data.teachers || []);
        setPricingList(data.pricing || []);
        setPaymentMethods(data.paymentMethods || []);
        setQuizzesMap(data.quizzes || {});
        setQuizResults(data.quizResults || []);
        setCertificates(data.certificates || []);
        if (data.about) setAboutContent(data.about);
        if (Array.isArray(data.testimonials)) setTestimonials(data.testimonials);
        if ('lastBackupAt' in data) setLastBackupAt(data.lastBackupAt || null);
        if (loadedCourses.length > 0) {
          const firstCourseId = String(loadedCourses[0].id);
          setLessonCourseId((prev) => prev || firstCourseId);
          setPkgCourseId((prev) => {
            if (prev) return prev;
            setPkgHours(String(loadedCourses[0].duration_hours || 20));
            return firstCourseId;
          });
          setQuizFormCourseId((prev) => {
            const cId = prev || firstCourseId;
            setQuizFormLessonId((prevLesson) => {
              if (prevLesson) return prevLesson;
              const matchLesson = loadedLessons.find((l) => String(l.course_id) === cId);
              return matchLesson ? String(matchLesson.id) : '';
            });
            return cId;
          });
        }
      } finally {
        setLoadingData(false);
      }
    },
    [onAdminLogout]
  );

  useEffect(() => {
    if (adminToken) {
      fetchOverview(adminToken);
    }
  }, [adminToken, fetchOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput,
          password: passwordInput,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AdminUser;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة');
      }
      setPasswordInput('');
      onAdminAuthenticated(data.token, data.user);
    } catch {
      setAuthError('اسم المستخدم أو كلمة المرور غير صحيحة');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingLesson(true);
    setLessonMsg(null);
    setLessonErr(null);
    try {
      const res = await fetch('/api/admin/lessons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          course_id: lessonCourseId,
          title: lessonTitle,
          lesson_number: Number(lessonNumber),
          youtube_url: lessonYoutubeUrl,
          trainer_name: lessonTrainerName,
          duration: lessonDuration,
          is_free_preview: lessonFreePreview,
        }),
      });
      const data = (await res.json()) as { lesson?: LessonAdmin; error?: string };
      if (!res.ok || !data.lesson) {
        throw new Error(data.error || 'تعذر إضافة الدرس');
      }
      setLessonTitle('');
      setLessonNumber(String((Number(lessonNumber) || 1) + 1));
      setLessonYoutubeUrl('');
      setLessonDuration('');
      setLessonFreePreview(false);
      setLessonMsg('تم الحفظ بنجاح — أُضيف الدرس وحُفظ رابط YouTube في قاعدة البيانات.');
      await fetchOverview(adminToken);
      onCoursesChanged();
    } catch (err) {
      setLessonErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string | number) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/lessons/${lessonId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await fetchOverview(adminToken);
      onCoursesChanged();
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingCourse(true);
    setCourseMsg(null);
    setCourseErr(null);
    try {
      const res = await fetch('/api/admin/courses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: courseTitle,
          description: courseDesc,
          duration_hours: Number(courseHours) || 10,
          price: coursePrice.trim() ? Number(coursePrice) : null,
          level: courseLevel,
          trainer_name: courseTrainer,
          category: courseCategory,
          is_active: courseActive,
        }),
      });
      const data = (await res.json()) as { course?: Course; error?: string };
      if (!res.ok || !data.course) {
        throw new Error(data.error || 'تعذر إنشاء الكورس');
      }
      setCourseTitle('');
      setCourseDesc('');
      setCourseHours('20');
      setCoursePrice('');
      setCourseTrainer('');
      setCourseCategory('');
      setCourseMsg('تم الحفظ بنجاح — أُضيفت الدورة في جدول الكورسات.');
      await fetchOverview(adminToken);
      onCoursesChanged();
    } catch (err) {
      setCourseErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingCourse(false);
    }
  };

  const handleToggleCourseActive = async (course: Course) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/courses/${course.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ is_active: !course.is_active }),
    });
    if (res.ok) {
      await fetchOverview(adminToken);
      onCoursesChanged();
    }
  };

  const handleDeleteCourse = async (courseId: string | number) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/courses/${courseId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await fetchOverview(adminToken);
      onCoursesChanged();
    }
  };

  const handleUpdateEnrollmentStatus = async (
    enrollment: Enrollment,
    status: 'approved' | 'rejected' | 'pending',
    extendDays?: number
  ) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/enrollments/${enrollment.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status, extend_days: extendDays }),
    });
    if (res.ok) {
      if (status === 'approved') {
        const waHref = formatWhatsappHref(enrollment.student?.whatsapp, APPROVAL_WHATSAPP_TEXT);
        if (waHref) {
          setApprovalWhatsappPrompt({
            studentName: enrollment.student?.full_name || 'الطالب',
            courseTitle: enrollment.course?.title || 'الدورة',
            href: waHref,
          });
        }
      }
      await fetchOverview(adminToken);
    }
  };

  const openLessonQuizEditor = (lesson: LessonAdmin) => {
    const existing = quizzesMap[String(lesson.id)];
    if (existing && existing.length === 3) {
      setQuizQuestions(
        existing.map((q, idx) => ({
          id: q.id || `q-${idx + 1}`,
          question: q.question,
          options: [...q.options] as [string, string, string, string],
          correct_index: Number(q.correct_index) || 0,
        }))
      );
    } else {
      setQuizQuestions([
        { id: 'q-1', question: '', options: ['', '', '', ''], correct_index: 0 },
        { id: 'q-2', question: '', options: ['', '', '', ''], correct_index: 0 },
        { id: 'q-3', question: '', options: ['', '', '', ''], correct_index: 0 },
      ]);
    }
    setQuizModalErr(null);
    setQuizModalMsg(null);
    setQuizEditingLesson(lesson);
  };

  const handleSaveLessonQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !quizEditingLesson) return;
    setQuizModalErr(null);
    setQuizModalMsg(null);
    setSavingQuiz(true);
    try {
      const res = await fetch(`/api/admin/lessons/${quizEditingLesson.id}/quiz`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ questions: quizQuestions }),
      });
      const data = (await res.json()) as {
        quiz?: QuizQuestionAdmin[];
        error?: string;
      };
      if (!res.ok || !data.quiz) {
        throw new Error(data.error || 'تعذر حفظ الاختبار');
      }
      setQuizModalMsg('تم حفظ اختبار الدرس (3 أسئلة) بنجاح');
      await fetchOverview(adminToken);
    } catch (err) {
      setQuizModalErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleSaveSingleQuizQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSingleQuizErr(null);
    setSingleQuizMsg(null);
    if (!quizFormLessonId) {
      setSingleQuizErr('يرجى اختيار الدرس أولاً');
      return;
    }
    setSavingSingleQuiz(true);
    try {
      const res = await fetch('/api/admin/quizzes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          lesson_id: quizFormLessonId,
          id: quizFormQuestionId || undefined,
          question: quizFormQuestion,
          options: [quizFormOpt1, quizFormOpt2, quizFormOpt3, quizFormOpt4],
          correct_index: quizFormCorrectIdx,
        }),
      });
      const data = (await res.json()) as {
        quiz?: QuizQuestionAdmin[];
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.quiz) {
        throw new Error(data.error || 'تعذر حفظ الاختبار');
      }
      setQuizFormQuestionId(null);
      setQuizFormQuestion('');
      setQuizFormOpt1('');
      setQuizFormOpt2('');
      setQuizFormOpt3('');
      setQuizFormOpt4('');
      setQuizFormCorrectIdx(0);
      setSingleQuizMsg('تم حفظ الاختبار في قاعدة البيانات بنجاح.');
      await fetchOverview(adminToken);
    } catch (err) {
      setSingleQuizErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingSingleQuiz(false);
    }
  };

  const handleStartEditSingleQuiz = (
    courseId: string,
    lessonId: string,
    q: QuizQuestionAdmin
  ) => {
    setQuizFormCourseId(courseId);
    setQuizFormLessonId(lessonId);
    setQuizFormQuestionId(q.id);
    setQuizFormQuestion(q.question);
    setQuizFormOpt1(q.options[0] || '');
    setQuizFormOpt2(q.options[1] || '');
    setQuizFormOpt3(q.options[2] || '');
    setQuizFormOpt4(q.options[3] || '');
    setQuizFormCorrectIdx(Number(q.correct_index) || 0);
    setSingleQuizErr(null);
    setSingleQuizMsg(null);
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const handleDeleteSingleQuizQuestion = async (lessonId: string, questionId: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/quizzes/${lessonId}/${questionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await fetchOverview(adminToken);
    }
  };

  const handleSaveSiteContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSiteErr(null);
    setSiteMsg(null);
    setSavingSiteContent(true);
    try {
      const res = await fetch('/api/admin/site-content', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          about: aboutContent,
          testimonials,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'تعذر حفظ التعديلات');
      }
      setSiteMsg('تم الحفظ بنجاح');
      await fetchOverview(adminToken);
      onCoursesChanged();
    } catch (err) {
      setSiteErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingSiteContent(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (!adminToken) return;
    setDownloadingBackup(true);
    try {
      const res = await fetch('/api/admin/backup', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json()) as {
        backup?: unknown;
        lastBackupAt?: string;
      };
      if (res.ok && data.backup) {
        const blob = new Blob([JSON.stringify(data.backup, null, 2)], {
          type: 'application/json;charset=utf-8',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `irtiqa-tech-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        if (data.lastBackupAt) setLastBackupAt(data.lastBackupAt);
      }
    } finally {
      setDownloadingBackup(false);
    }
  };

  // -------------------- الباقات وطرق الدفع --------------------
  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPkgErr(null);
    setPkgMsg(null);
    if (!pkgCourseId) {
      setPkgErr('يرجى اختيار الدورة من قائمة الكورسات');
      return;
    }
    setSavingPkg(true);
    try {
      const url = editingPkg
        ? `/api/admin/pricing/${editingPkg.id}`
        : '/api/admin/pricing';
      const method = editingPkg ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          course_id: pkgCourseId,
          name: pkgName,
          hours: Number(pkgHours) || 1,
          price_yer: Number(pkgPriceYer) || 0,
          description: pkgDesc,
          is_active: pkgActive,
        }),
      });
      const data = (await res.json()) as {
        pricing?: PricingPackage;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.pricing) {
        throw new Error(data.error || 'تعذر حفظ الباقة');
      }
      setPkgName('حسب الساعات');
      setPkgPriceYer('');
      setPkgDesc('');
      setPkgActive(true);
      setEditingPkg(null);
      setPkgMsg('تم الحفظ بنجاح');
      await fetchOverview(adminToken);
      onCoursesChanged();
    } catch (err) {
      setPkgErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingPkg(false);
    }
  };

  const handleTogglePricingActive = async (pkg: PricingPackage) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/pricing/${pkg.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ is_active: !pkg.is_active }),
    });
    if (res.ok) {
      await fetchOverview(adminToken);
      onCoursesChanged();
    }
  };

  const handleDeletePricing = async (id: string | number) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/pricing/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await fetchOverview(adminToken);
      onCoursesChanged();
    }
  };

  const handleSaveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setWalletErr(null);
    setWalletMsg(null);
    setSavingWallet(true);
    try {
      const url = editingWallet
        ? `/api/admin/payment-methods/${editingWallet.id}`
        : '/api/admin/payment-methods';
      const method = editingWallet ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          wallet_name: walletName,
          account_number: walletNumber,
          account_holder: walletHolder,
          is_active: walletActive,
        }),
      });
      const data = (await res.json()) as {
        paymentMethod?: PaymentMethod;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.paymentMethod) {
        throw new Error(data.error || 'تعذر حفظ المحفظة');
      }
      setWalletName('');
      setWalletNumber('');
      setWalletHolder('');
      setWalletActive(true);
      setEditingWallet(null);
      setWalletMsg('تم الحفظ بنجاح');
      await fetchOverview(adminToken);
    } catch (err) {
      setWalletErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingWallet(false);
    }
  };

  const handleToggleWalletActive = async (pm: PaymentMethod) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/payment-methods/${pm.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ is_active: !pm.is_active }),
    });
    if (res.ok) {
      await fetchOverview(adminToken);
    }
  };

  const handleDeleteWallet = async (id: string | number) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/payment-methods/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await fetchOverview(adminToken);
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setTeacherErr(null);
    setTeacherMsg(null);
    if (teacherPassword !== teacherConfirmPassword) {
      setTeacherErr('كلمة المرور غير متطابقة');
      return;
    }
    setSavingTeacher(true);
    try {
      const res = await fetch('/api/admin/teachers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          full_name: teacherFullName,
          username: teacherUsername,
          password: teacherPassword,
          confirm_password: teacherConfirmPassword,
        }),
      });
      const data = (await res.json()) as {
        teacher?: TeacherRecord;
        error?: string;
      };
      if (!res.ok || !data.teacher) {
        throw new Error(data.error || 'تعذر إضافة الأستاذة');
      }
      setTeacherFullName('');
      setTeacherUsername('');
      setTeacherPassword('');
      setTeacherConfirmPassword('');
      setTeacherMsg('تم الحفظ بنجاح — أُضيفت الأستاذة المديرة ويمكنها الدخول الآن.');
      await fetchOverview(adminToken);
    } catch (err) {
      setTeacherErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingTeacher(false);
    }
  };

  const startEditTeacher = (t: TeacherRecord) => {
    setEditingTeacher(t);
    setEditTeacherName(t.full_name);
    setEditTeacherUsername(t.username);
    setEditTeacherPassword('');
    setEditTeacherConfirmPassword('');
    setTeacherErr(null);
    setTeacherMsg(null);
  };

  const handleSaveEditTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editingTeacher) return;
    setTeacherErr(null);
    if (editTeacherPassword && editTeacherPassword !== editTeacherConfirmPassword) {
      setTeacherErr('كلمة المرور غير متطابقة');
      return;
    }
    setSavingTeacher(true);
    try {
      const res = await fetch(`/api/admin/teachers/${editingTeacher.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          full_name: editTeacherName,
          username: editTeacherUsername,
          password: editTeacherPassword || undefined,
          confirm_password: editTeacherConfirmPassword || undefined,
        }),
      });
      const data = (await res.json()) as { teacher?: TeacherRecord; error?: string };
      if (!res.ok || !data.teacher) {
        throw new Error(data.error || 'تعذر تعديل بيانات الأستاذة');
      }
      setEditingTeacher(null);
      setTeacherMsg('تم تحديث بيانات الأستاذة بنجاح.');
      await fetchOverview(adminToken);
    } catch (err) {
      setTeacherErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingTeacher(false);
    }
  };

  const handleDeleteTeacher = async (teacherId: string | number) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/teachers/${teacherId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await fetchOverview(adminToken);
    }
  };

  const handleSaveAccountSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setAccountErr(null);
    setAccountMsg(null);
    if (accountPassword && accountPassword !== accountConfirmPassword) {
      setAccountErr('كلمة المرور غير متطابقة');
      return;
    }
    setSavingAccount(true);
    try {
      const res = await fetch('/api/admin/account', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          username: accountUsername,
          full_name: currentAdminUser?.role === 'teacher' ? accountFullName : undefined,
          password: accountPassword || undefined,
          confirm_password: accountConfirmPassword || undefined,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AdminUser;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || 'تعذر حفظ التغييرات');
      }
      onAdminAuthenticated(data.token, data.user);
      setAccountPassword('');
      setAccountConfirmPassword('');
      setAccountMsg('تم الحفظ بنجاح');
    } catch (err) {
      setAccountErr(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSavingAccount(false);
    }
  };

  // شاشة دخول الإدارة الموحدة (بدون أي تلميحات أو عرض لبيانات المدير)
  if (!adminToken || !currentAdminUser) {
    return (
      <main className="relative z-10 bg-[#EEF4FF]/60 min-h-[75vh] py-12 pb-36 px-4 sm:px-6">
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

          <div className="bg-white border-2 border-[#0B1D3A] rounded-2xl p-6 sm:p-8 shadow-md space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#0B1D3A] text-[#FFC91F] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-extrabold text-[#0B1D3A]">
                  دخول لوحة الإدارة
                </h1>
                <p className="text-xs sm:text-sm text-[#0B1D3A]/75">
                  أدخل اسم المستخدم وكلمة المرور للدخول إلى لوحة الإدارة
                </p>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                  اسم المستخدم
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="اسم المستخدم"
                  className="w-full px-4 py-3 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] focus:outline-none focus:border-[#7C5CFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                  كلمة المرور
                </label>
                <PasswordInput
                  required
                  value={passwordInput}
                  onChange={setPasswordInput}
                  ariaLabel="كلمة المرور"
                />
              </div>

              {authError && (
                <p className="text-xs font-bold text-red-700 bg-red-50 p-2.5 rounded-lg">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="irtiqa-btn w-full py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
              >
                {authLoading ? 'جاري التحقق...' : 'دخول'}
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  const isMainAdmin = currentAdminUser.role === 'admin';
  const courseNameMap = new Map(courses.map((c) => [String(c.id), c.title]));
  const filteredLessons = lessons.filter((l) => {
    const matchesCourse =
      lessonFilterCourse === 'all' || String(l.course_id) === lessonFilterCourse;
    const q = lessonSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      l.title.toLowerCase().includes(q) ||
      (l.trainer_name || '').toLowerCase().includes(q);
    return matchesCourse && matchesSearch;
  });

  const filteredEnrollments = enrollments.filter((e) =>
    enrollFilter === 'all' ? true : e.status === enrollFilter
  );

  const pendingEnrollments = enrollments.filter((e) => e.status === 'pending');
  const pendingEnrollCount = pendingEnrollments.length;
  const expiredEnrollments = enrollments.filter(
    (e) => e.status === 'approved' && e.is_expired
  );
  const totalBellAlerts = pendingEnrollCount + expiredEnrollments.length;

  return (
    <main className="relative z-10 bg-[#EEF4FF]/60 min-h-[75vh] py-8 pb-36">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* رأس لوحة الإدارة والإحصائيات + جرس الإشعارات للاشتراكات الجديدة والمنتهية */}
        <section className="relative bg-[#0B1D3A] text-white rounded-2xl p-6 sm:p-7 border-b-4 border-[#FFC91F] space-y-5 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-[#FFC91F]">
                {isMainAdmin
                  ? 'لوحة المدير الرئيسي — صلاحية كاملة'
                  : `الأستاذة المديرة: ${currentAdminUser.full_name || 'Amani'} — صلاحية كاملة`}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-0.5">
                إدارة منصة ارتقاء تك
              </h1>
            </div>

            {/* جرس الإشعارات 🔔 مع رقم أحمر للاشتراكات الجديدة والمنتهية */}
            <div className="relative self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setShowNotifications((v) => !v)}
                aria-label="إشعارات طلبات الاشتراك والانتهاء"
                className="irtiqa-btn relative inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0B1D3A] border-2 border-[#FFC91F] font-bold text-xs sm:text-sm cursor-pointer shadow-sm"
              >
                <Bell className="w-5 h-5 text-[#0B1D3A]" />
                <span>الإشعارات</span>
                <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-xs font-extrabold tabular-nums">
                  {totalBellAlerts}
                </span>
              </button>

              {showNotifications && (
                <div className="absolute left-0 sm:left-0 mt-2 w-80 sm:w-96 z-50 bg-white text-[#0B1D3A] border-2 border-[#FFC91F] rounded-2xl shadow-2xl overflow-hidden">
                  <div className="bg-[#0B1D3A] text-white px-4 py-3 flex items-center justify-between border-b border-[#FFC91F]">
                    <span className="text-xs sm:text-sm font-extrabold">
                      التنبيهات والاشتراكات ({totalBellAlerts})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      aria-label="إغلاق الإشعارات"
                      className="p-1 rounded-lg hover:bg-[#FFC91F] hover:text-[#0B1D3A] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto divide-y divide-[#0B1D3A]/10 p-3 space-y-2.5">
                    {expiredEnrollments.length > 0 && (
                      <div className="space-y-2 pb-2">
                        <p className="text-xs font-extrabold text-red-700 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4" />
                          <span>اشتراكات منتهية ({expiredEnrollments.length})</span>
                        </p>
                        {expiredEnrollments.map((enr) => {
                          const remindHref = formatWhatsappHref(
                            enr.student?.whatsapp,
                            `مرحباً ${enr.student?.full_name || ''}، انتهى اشتراكك في دورة ${enr.course?.title || ''} على منصة ارتقاء تك. يمكنك تجديد اشتراكك الآن.`
                          );
                          return (
                            <div
                              key={`exp-${enr.id}`}
                              className="p-2.5 rounded-xl bg-red-50 border border-red-200 space-y-2"
                            >
                              <p className="text-xs font-bold text-[#0B1D3A]">
                                {enr.student?.full_name} — {enr.course?.title}
                              </p>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateEnrollmentStatus(enr, 'approved', 30)}
                                  className="px-2.5 py-1 rounded-lg bg-[#0B1D3A] text-white text-[11px] font-bold cursor-pointer"
                                >
                                  تجديد 30 يوم
                                </button>
                                {remindHref && (
                                  <a
                                    href={remindHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1 rounded-lg bg-[#FFC91F] text-[#0B1D3A] text-[11px] font-extrabold"
                                  >
                                    تنبيه واتساب
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {pendingEnrollments.length === 0 ? (
                      <p className="py-5 text-center text-xs sm:text-sm font-semibold text-[#0B1D3A]/70">
                        لا توجد طلبات اشتراك جديدة قيد الانتظار حالياً.
                      </p>
                    ) : (
                      pendingEnrollments.map((enr) => (
                        <div key={String(enr.id)} className="pt-2 first:pt-0 space-y-2">
                          <div className="space-y-0.5">
                            <p className="text-xs sm:text-sm font-extrabold text-[#0B1D3A]">
                              {enr.student?.full_name || 'طالب جديد'}
                            </p>
                            <p className="text-xs font-semibold text-[#7C5CFF]">
                              {enr.course?.title || 'كورس تدريبي'}
                            </p>
                            {(enr.pricing_name || enr.payment_method_name || enr.payment_reference) && (
                              <p className="text-[11px] font-semibold text-[#0B1D3A]/80">
                                {enr.pricing_name ? `الباقة: ${enr.pricing_name}` : ''}
                                {enr.pricing_hours ? ` · ${enr.pricing_hours} ساعة` : ''}
                                {enr.pricing_amount_yer ? ` (${Number(enr.pricing_amount_yer).toLocaleString()} ر.ي)` : ''}
                                {enr.payment_method_name ? ` · ${enr.payment_method_name}` : ''}
                                {enr.payment_reference ? ` · مرجع: ${enr.payment_reference}` : ''}
                              </p>
                            )}
                            <p className="text-[11px] text-[#0B1D3A]/70" dir="ltr">
                              {enr.student?.whatsapp || ''} · {enr.student?.email || ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleUpdateEnrollmentStatus(enr, 'approved')}
                              className="irtiqa-btn flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] text-xs font-extrabold cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>قبول</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateEnrollmentStatus(enr, 'rejected')}
                              className="irtiqa-btn irtiqa-btn-navy flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-[#0B1D3A] text-white border border-[#0B1D3A] text-xs font-bold cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>رفض</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-xs text-white/75">إجمالي الكورسات</p>
              <p className="text-2xl font-extrabold text-[#FFC91F] tabular-nums mt-1">
                {courses.length}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-xs text-white/75">إجمالي الدروس</p>
              <p className="text-2xl font-extrabold text-[#FFC91F] tabular-nums mt-1">
                {lessons.length}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-xs text-white/75">الطلاب المسجلون</p>
              <p className="text-2xl font-extrabold text-[#FFC91F] tabular-nums mt-1">
                {students.length}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-xs text-white/75">طلبات بانتظار الموافقة</p>
              <p className="text-2xl font-extrabold text-[#FFC91F] tabular-nums mt-1">
                {pendingEnrollCount}
              </p>
            </div>
          </div>
        </section>

        {/* شريط جاهز لإرسال رسالة القبول عبر واتساب فور الموافقة على الطالب */}
        {approvalWhatsappPrompt && (
          <div className="bg-white border-2 border-[#FFC91F] rounded-2xl p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-display text-sm sm:text-base font-extrabold text-[#0B1D3A]">
                تم قبول اشتراك {approvalWhatsappPrompt.studentName} في ({approvalWhatsappPrompt.courseTitle})
              </p>
              <p className="text-xs text-[#0B1D3A]/80">
                الرسالة الجاهزة: &quot;{APPROVAL_WHATSAPP_TEXT}&quot;
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={approvalWhatsappPrompt.href}
                target="_blank"
                rel="noopener noreferrer"
                className="irtiqa-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-xs sm:text-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال رسالة القبول عبر واتساب</span>
              </a>
              <button
                type="button"
                onClick={() => setApprovalWhatsappPrompt(null)}
                className="p-2 rounded-lg border border-[#0B1D3A]/20 text-[#0B1D3A] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* تنبيه انتهاء اشتراكات الطلاب */}
        {expiredEnrollments.length > 0 && (
          <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-red-800">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold">
                تنبيه: يوجد {expiredEnrollments.length} اشتراك منتهي الصلاحية ويحتاج للتجديد أو المتابعة.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setTab('enrollments');
                setEnrollFilter('approved');
              }}
              className="px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              مراجعة الاشتراكات المنتهية
            </button>
          </div>
        )}

        {/* شريط أزرار لوحة الإدارة فقط: يحتوي جميع الأزرار متجاوبة في الجوال والكمبيوتر دون قص */}
        <nav
          aria-label="شريط أدوات لوحة الإدارة"
          className="bg-white border-2 border-[#FFC91F] rounded-2xl p-3 shadow-sm grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-wrap lg:items-center gap-2"
        >
          <button
            type="button"
            onClick={() => {
              setTab('home');
              setShowNotifications(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`admin-tab-btn lg:flex-1 min-w-[88px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'home'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <Home className="w-3.5 h-3.5 shrink-0" />
            <span>الرئيسية</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('courses')}
            className={`admin-tab-btn lg:flex-1 min-w-[88px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'courses'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>الكورسات</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('lessons')}
            className={`admin-tab-btn lg:flex-1 min-w-[84px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'lessons'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <Video className="w-3.5 h-3.5 shrink-0" />
            <span>الدروس</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('quizzes')}
            className={`admin-tab-btn lg:flex-1 min-w-[96px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'quizzes'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
            <span>الاختبارات 📝</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('certificates')}
            className={`admin-tab-btn lg:flex-1 min-w-[96px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'certificates'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <Award className="w-3.5 h-3.5 shrink-0" />
            <span>الشهادات 🎓</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('students')}
            className={`admin-tab-btn lg:flex-1 min-w-[82px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'students'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>الطلاب</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('enrollments')}
            className={`admin-tab-btn lg:flex-1 min-w-[90px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'enrollments'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5 shrink-0" />
            <span>الاشتراكات</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('pricing')}
            className={`admin-tab-btn lg:flex-1 min-w-[100px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'pricing'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <Wallet className="w-3.5 h-3.5 shrink-0" />
            <span>الأسعار والدفع</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('site')}
            className={`admin-tab-btn lg:flex-1 min-w-[104px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'site'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <Star className="w-3.5 h-3.5 shrink-0" />
            <span>من نحن والآراء</span>
          </button>

          {isMainAdmin && (
            <button
              type="button"
              onClick={() => setTab('teachers')}
              className={`admin-tab-btn lg:flex-1 min-w-[84px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                tab === 'teachers'
                  ? 'admin-tab-btn-active'
                  : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>الأستاذة</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`admin-tab-btn lg:flex-1 min-w-[88px] py-2.5 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
              tab === 'settings'
                ? 'admin-tab-btn-active'
                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
            }`}
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span>الإعدادات</span>
          </button>

          <button
            type="button"
            onClick={onAdminLogout}
            className="lg:flex-1 min-w-[96px] py-2.5 px-2.5 rounded-xl bg-red-50 text-red-700 border border-red-300 hover:bg-red-100 hover:border-red-400 transition-colors text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>تسجيل خروج</span>
          </button>
        </nav>

        {/* التبويب: الصفحة الرئيسية للإدارة فقط */}
        {tab === 'home' && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <button
                type="button"
                onClick={() => setTab('courses')}
                className="text-right bg-white border-2 border-[#FFC91F] rounded-2xl p-6 shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer space-y-2"
              >
                <BookOpen className="w-7 h-7 text-[#7C5CFF]" />
                <h2 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                  إدارة الدورات ({courses.length})
                </h2>
                <p className="text-xs text-[#0B1D3A]/75">
                  إضافة دورة جديدة في جدول الدورات أو تعديل تفعيل الدورات الحالية.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab('lessons')}
                className="text-right bg-white border-2 border-[#FFC91F] rounded-2xl p-6 shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer space-y-2"
              >
                <Video className="w-7 h-7 text-[#7C5CFF]" />
                <h2 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                  الدروس والاختبارات ({lessons.length})
                </h2>
                <p className="text-xs text-[#0B1D3A]/75">
                  إضافة دروس YouTube Studio وإضافة اختبار 3 أسئلة لكل درس.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab('pricing')}
                className="text-right bg-white border-2 border-[#FFC91F] rounded-2xl p-6 shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer space-y-2"
              >
                <Wallet className="w-7 h-7 text-[#7C5CFF]" />
                <h2 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                  الأسعار والمحافظ ({pricingList.length} · {paymentMethods.length})
                </h2>
                <p className="text-xs text-[#0B1D3A]/75">
                  ربط باقات الأسعار بكل دورة وعدد ساعاتها وتفعيل المحافظ.
                </p>
              </button>

              <div className="bg-white border-2 border-[#0B1D3A] rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <Download className="w-7 h-7 text-[#7C5CFF]" />
                  <h2 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                    النسخة الاحتياطية التلقائية
                  </h2>
                  <p className="text-xs text-[#0B1D3A]/75">
                    آخر نسخة:{' '}
                    <strong dir="ltr">
                      {lastBackupAt
                        ? new Date(lastBackupAt).toLocaleString('ar-YE')
                        : 'لم يتم التحميل بعد'}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloadingBackup}
                  onClick={handleDownloadBackup}
                  className="irtiqa-btn w-full py-2.5 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {downloadingBackup ? 'جاري التجهيز...' : 'تحميل نسخة احتياطية'}
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                  أحدث طلبات الاشتراك بانتظار المراجعة ({pendingEnrollCount})
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('enrollments')}
                  className="irtiqa-btn px-4 py-2 rounded-xl bg-[#0B1D3A] text-white border border-[#0B1D3A] text-xs font-bold cursor-pointer"
                >
                  عرض كل الاشتراكات
                </button>
              </div>

              {pendingEnrollments.length === 0 ? (
                <p className="text-sm text-[#0B1D3A]/75 py-4 text-center border border-[#FFC91F]/40 rounded-xl">
                  لا توجد طلبات اشتراك جديدة قيد الانتظار حالياً.
                </p>
              ) : (
                <div className="space-y-3">
                  {pendingEnrollments.slice(0, 5).map((enr) => (
                    <div
                      key={String(enr.id)}
                      className="p-4 rounded-xl border border-[#FFC91F]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-sm text-[#0B1D3A]">
                          {enr.student?.full_name || 'طالب'} —{' '}
                          <span className="text-[#7C5CFF]">{enr.course?.title || 'دورة'}</span>
                        </p>
                        {(enr.pricing_name || enr.payment_method_name || enr.payment_reference) && (
                          <p className="text-xs text-[#0B1D3A]/80">
                            {enr.pricing_name ? `الباقة: ${enr.pricing_name}` : ''}
                            {enr.pricing_hours ? ` · ${enr.pricing_hours} ساعة` : ''}
                            {enr.pricing_amount_yer
                              ? ` (${Number(enr.pricing_amount_yer).toLocaleString()} ر.ي)`
                              : ''}
                            {enr.payment_method_name ? ` · ${enr.payment_method_name}` : ''}
                            {enr.payment_reference ? ` · مرجع: ${enr.payment_reference}` : ''}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleUpdateEnrollmentStatus(enr, 'approved')}
                          className="irtiqa-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] text-xs font-extrabold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>قبول</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateEnrollmentStatus(enr, 'rejected')}
                          className="irtiqa-btn irtiqa-btn-navy inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1D3A] text-white border border-[#0B1D3A] text-xs font-bold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>رفض</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* التبويب: الدروس */}
        {tab === 'lessons' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <section className="lg:col-span-5 bg-white border-2 border-[#FFC91F] rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                إضافة درس جديد
              </h2>

              <form onSubmit={handleAddLesson} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                    اسم الكورس
                  </label>
                  <select
                    required
                    value={lessonCourseId}
                    onChange={(e) => setLessonCourseId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] bg-white focus:outline-none focus:border-[#7C5CFF]"
                  >
                    <option value="" disabled>
                      اختر الكورس من قاعدة البيانات
                    </option>
                    {courses.map((c) => (
                      <option key={String(c.id)} value={String(c.id)}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                    عنوان الدرس
                  </label>
                  <input
                    type="text"
                    required
                    value={lessonTitle}
                    onChange={(e) => setLessonTitle(e.target.value)}
                    placeholder="مثال: الدرس الأول: مقدمة في الذكاء الاصطناعي"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] focus:outline-none focus:border-[#7C5CFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                    رقم الدرس
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={lessonNumber}
                    onChange={(e) => setLessonNumber(e.target.value)}
                    placeholder="مثال: 1"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] tabular-nums focus:outline-none focus:border-[#7C5CFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                    رابط الفيديو (رابط YouTube من YouTube Studio)
                  </label>
                  <input
                    type="url"
                    required
                    dir="ltr"
                    value={lessonYoutubeUrl}
                    onChange={(e) => setLessonYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] text-left focus:outline-none focus:border-[#7C5CFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                    اسم المدرب
                  </label>
                  <input
                    type="text"
                    required
                    value={lessonTrainerName}
                    onChange={(e) => setLessonTrainerName(e.target.value)}
                    placeholder="أدخل اسم مدرب الدرس"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-[#0B1D3A] focus:outline-none focus:border-[#7C5CFF]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 items-center pt-1">
                  <input
                    type="text"
                    value={lessonDuration}
                    onChange={(e) => setLessonDuration(e.target.value)}
                    placeholder="المدة (مثال: 15 دقيقة)"
                    className="px-3 py-2 rounded-xl border border-[#0B1D3A]/20 text-xs text-[#0B1D3A]"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B1D3A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lessonFreePreview}
                      onChange={(e) => setLessonFreePreview(e.target.checked)}
                      className="w-4 h-4 accent-[#0B1D3A]"
                    />
                    <span>معاينة مجانية</span>
                  </label>
                </div>

                {lessonErr && <p className="text-xs font-semibold text-red-700">{lessonErr}</p>}
                {lessonMsg && (
                  <p className="text-xs font-semibold text-[#0B1D3A] bg-[#FFC91F]/25 p-3 rounded-xl">
                    {lessonMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingLesson || courses.length === 0}
                  className="irtiqa-btn w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{savingLesson ? 'جاري حفظ الدرس...' : 'حفظ الدرس في المنصة'}</span>
                </button>
              </form>
            </section>

            <section className="lg:col-span-7 bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                  قائمة الدروس ({filteredLessons.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#0B1D3A]/50 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={lessonSearch}
                      onChange={(e) => setLessonSearch(e.target.value)}
                      placeholder="ابحث عن درس أو مدرب..."
                      className="pr-9 pl-3 py-2 rounded-xl border border-[#0B1D3A]/20 text-xs text-[#0B1D3A] focus:outline-none focus:border-[#7C5CFF]"
                    />
                  </div>
                  <select
                    value={lessonFilterCourse}
                    onChange={(e) => setLessonFilterCourse(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#0B1D3A]/20 text-xs text-[#0B1D3A] bg-white"
                  >
                    <option value="all">كل الكورسات</option>
                    {courses.map((c) => (
                      <option key={String(c.id)} value={String(c.id)}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {loadingData ? (
                <p className="text-sm text-[#0B1D3A]/70">جاري تحميل الدروس...</p>
              ) : filteredLessons.length === 0 ? (
                <div className="p-8 text-center border border-[#FFC91F]/40 rounded-xl text-sm text-[#0B1D3A]/75">
                  لا توجد دروس مطابقة للبحث حالياً.
                </div>
              ) : (
                <div className="divide-y divide-[#0B1D3A]/10 max-h-[65vh] overflow-y-auto">
                  {filteredLessons.map((lesson) => {
                    const hasQuiz = (quizzesMap[String(lesson.id)] || []).length === 3;
                    return (
                      <div
                        key={String(lesson.id)}
                        className="py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-[#0B1D3A] text-[#FFC91F] text-xs font-bold tabular-nums">
                              #{lesson.lesson_number}
                            </span>
                            <p className="text-sm font-bold text-[#0B1D3A] truncate">
                              {lesson.title}
                            </p>
                          </div>
                          <p className="text-xs text-[#0B1D3A]/70 mt-1 truncate">
                            {courseNameMap.get(String(lesson.course_id)) || 'كورس'} · المدرب:{' '}
                            {lesson.trainer_name || 'غير محدد'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openLessonQuizEditor(lesson)}
                            className={`irtiqa-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                              hasQuiz
                                ? 'bg-[#EEF4FF] text-[#0B1D3A] border-[#7C5CFF]/50'
                                : 'bg-[#FFC91F]/25 text-[#0B1D3A] border-[#FFC91F]'
                            }`}
                          >
                            <HelpCircle className="w-3.5 h-3.5 text-[#7C5CFF]" />
                            <span>{hasQuiz ? 'تعديل الاختبار (3/3)' : 'إضافة اختبار (3 أسئلة)'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteLesson(lesson.id)}
                            aria-label={`حذف درس ${lesson.title}`}
                            className="irtiqa-btn p-2 rounded-lg bg-white text-[#0B1D3A] border border-[#0B1D3A]/20 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* نافذة إضافة/تعديل اختبار الدرس (3 أسئلة اختيار من متعدد) */}
            {quizEditingLesson && (
              <div className="fixed inset-0 z-50 bg-[#0B1D3A]/75 flex items-center justify-center p-4">
                <div className="bg-white border-2 border-[#FFC91F] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold text-[#7C5CFF]">
                        اختبار ما بعد الدرس (3 أسئلة اختيار من متعدد)
                      </p>
                      <h3 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                        {quizEditingLesson.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuizEditingLesson(null)}
                      aria-label="إغلاق"
                      className="p-2 rounded-lg bg-[#EEF4FF] text-[#0B1D3A] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveLessonQuiz} className="space-y-5">
                    {quizQuestions.map((q, qIdx) => (
                      <div
                        key={q.id}
                        className="p-4 rounded-xl bg-[#EEF4FF]/55 border border-[#FFC91F]/80 space-y-3"
                      >
                        <div>
                          <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                            السؤال رقم {qIdx + 1}
                          </label>
                          <input
                            type="text"
                            required
                            value={q.question}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQuizQuestions((prev) =>
                                prev.map((item, i) => (i === qIdx ? { ...item, question: val } : item))
                              );
                            }}
                            placeholder={`أدخل نص السؤال ${qIdx + 1}`}
                            className="w-full px-3.5 py-2 rounded-xl border border-[#0B1D3A]/25 text-sm bg-white"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {[0, 1, 2, 3].map((optIdx) => (
                            <div key={optIdx}>
                              <label className="block text-[11px] font-bold text-[#0B1D3A]/80 mb-1">
                                الاختيار {optIdx + 1}
                              </label>
                              <input
                                type="text"
                                required
                                value={q.options[optIdx]}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setQuizQuestions((prev) =>
                                    prev.map((item, i) => {
                                      if (i !== qIdx) return item;
                                      const nextOpts = [...item.options] as [
                                        string,
                                        string,
                                        string,
                                        string,
                                      ];
                                      nextOpts[optIdx] = val;
                                      return { ...item, options: nextOpts };
                                    })
                                  );
                                }}
                                placeholder={`الاختيار ${optIdx + 1}`}
                                className="w-full px-3 py-2 rounded-lg border border-[#0B1D3A]/20 text-xs bg-white"
                              />
                            </div>
                          ))}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                            الإجابة الصحيحة
                          </label>
                          <select
                            value={q.correct_index}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setQuizQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx ? { ...item, correct_index: val } : item
                                )
                              );
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-[#0B1D3A]/25 text-xs font-bold bg-white"
                          >
                            <option value={0}>الاختيار 1</option>
                            <option value={1}>الاختيار 2</option>
                            <option value={2}>الاختيار 3</option>
                            <option value={3}>الاختيار 4</option>
                          </select>
                        </div>
                      </div>
                    ))}

                    {quizModalErr && <p className="text-xs font-bold text-red-700">{quizModalErr}</p>}
                    {quizModalMsg && (
                      <p className="text-xs font-bold text-[#0B1D3A] bg-[#FFC91F]/25 p-3 rounded-xl">
                        {quizModalMsg}
                      </p>
                    )}

                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={savingQuiz}
                        className="irtiqa-btn flex-1 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
                      >
                        {savingQuiz ? 'جاري الحفظ...' : 'حفظ اختبار الدرس'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuizEditingLesson(null)}
                        className="irtiqa-btn px-5 py-3 rounded-xl bg-white text-[#0B1D3A] border border-[#0B1D3A]/25 font-bold text-sm cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* التبويب: الاختبارات 📝 */}
        {tab === 'quizzes' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <section className="lg:col-span-5 bg-white border-2 border-[#FFC91F] rounded-2xl p-6 space-y-4 shadow-sm">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                    {quizFormQuestionId ? 'تعديل سؤال الاختبار' : 'إضافة اختبار لأي درس 📝'}
                  </h2>
                  <p className="text-xs text-[#0B1D3A]/75 mt-1">
                    أضف أسئلة الاختيار من متعدد لأي درس (يفضل 3 أسئلة لكل درس).
                  </p>
                </div>

                <form onSubmit={handleSaveSingleQuizQuestion} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      اختر الدورة
                    </label>
                    <select
                      required
                      value={quizFormCourseId}
                      onChange={(e) => {
                        const cId = e.target.value;
                        setQuizFormCourseId(cId);
                        const matching = lessons.filter((l) => String(l.course_id) === cId);
                        setQuizFormLessonId(matching[0] ? String(matching[0].id) : '');
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm bg-white"
                    >
                      {courses.map((c) => (
                        <option key={String(c.id)} value={String(c.id)}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-[#0B1D3A]">
                        اختر الدرس
                      </label>
                      {quizFormLessonId && (
                        <span className="text-[11px] font-extrabold text-[#7C5CFF] tabular-nums">
                          الأسئلة الحالية: {(quizzesMap[quizFormLessonId] || []).length} / 3
                        </span>
                      )}
                    </div>
                    <select
                      required
                      value={quizFormLessonId}
                      onChange={(e) => setQuizFormLessonId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm bg-white"
                    >
                      <option value="">— اختر الدرس —</option>
                      {lessons
                        .filter((l) => !quizFormCourseId || String(l.course_id) === quizFormCourseId)
                        .map((l) => (
                          <option key={String(l.id)} value={String(l.id)}>
                            الدرس #{l.lesson_number}: {l.title}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      السؤال
                    </label>
                    <input
                      type="text"
                      required
                      value={quizFormQuestion}
                      onChange={(e) => setQuizFormQuestion(e.target.value)}
                      placeholder="اكتب نص السؤال هنا..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-[#0B1D3A] mb-1">
                        الاختيار 1
                      </label>
                      <input
                        type="text"
                        required
                        value={quizFormOpt1}
                        onChange={(e) => setQuizFormOpt1(e.target.value)}
                        placeholder="الاختيار 1"
                        className="w-full px-3 py-2 rounded-xl border border-[#0B1D3A]/25 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#0B1D3A] mb-1">
                        الاختيار 2
                      </label>
                      <input
                        type="text"
                        required
                        value={quizFormOpt2}
                        onChange={(e) => setQuizFormOpt2(e.target.value)}
                        placeholder="الاختيار 2"
                        className="w-full px-3 py-2 rounded-xl border border-[#0B1D3A]/25 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#0B1D3A] mb-1">
                        الاختيار 3
                      </label>
                      <input
                        type="text"
                        required
                        value={quizFormOpt3}
                        onChange={(e) => setQuizFormOpt3(e.target.value)}
                        placeholder="الاختيار 3"
                        className="w-full px-3 py-2 rounded-xl border border-[#0B1D3A]/25 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#0B1D3A] mb-1">
                        الاختيار 4
                      </label>
                      <input
                        type="text"
                        required
                        value={quizFormOpt4}
                        onChange={(e) => setQuizFormOpt4(e.target.value)}
                        placeholder="الاختيار 4"
                        className="w-full px-3 py-2 rounded-xl border border-[#0B1D3A]/25 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      الإجابة الصحيحة
                    </label>
                    <select
                      value={quizFormCorrectIdx}
                      onChange={(e) => setQuizFormCorrectIdx(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm font-bold bg-white"
                    >
                      <option value={0}>الاختيار 1</option>
                      <option value={1}>الاختيار 2</option>
                      <option value={2}>الاختيار 3</option>
                      <option value={3}>الاختيار 4</option>
                    </select>
                  </div>

                  {singleQuizErr && <p className="text-xs font-bold text-red-700">{singleQuizErr}</p>}
                  {singleQuizMsg && (
                    <p className="text-xs font-semibold text-[#0B1D3A] bg-[#FFC91F]/25 p-3 rounded-xl">
                      {singleQuizMsg}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingSingleQuiz}
                      className="irtiqa-btn flex-1 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
                    >
                      {savingSingleQuiz ? 'جاري الحفظ...' : 'حفظ الاختبار'}
                    </button>
                    {quizFormQuestionId && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuizFormQuestionId(null);
                          setQuizFormQuestion('');
                          setQuizFormOpt1('');
                          setQuizFormOpt2('');
                          setQuizFormOpt3('');
                          setQuizFormOpt4('');
                          setQuizFormCorrectIdx(0);
                        }}
                        className="irtiqa-btn px-4 py-3 rounded-xl bg-white text-[#0B1D3A] border border-[#0B1D3A]/25 font-bold text-sm cursor-pointer"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                </form>
              </section>

              <section className="lg:col-span-7 bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-4 shadow-sm">
                <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                  قائمة الاختبارات المسجلة ({Object.values(quizzesMap).reduce((sum, arr) => sum + arr.length, 0)} سؤال)
                </h2>

                {Object.keys(quizzesMap).length === 0 ? (
                  <div className="p-8 text-center border border-[#FFC91F]/40 rounded-xl text-sm text-[#0B1D3A]/75">
                    لا توجد اختبارات مضافة بعد. اختر الدورة والدرس وأضف الأسئلة من النموذج الجانبي.
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
                    {lessons
                      .filter((l) => (quizzesMap[String(l.id)] || []).length > 0)
                      .map((lesson) => {
                        const qList = quizzesMap[String(lesson.id)] || [];
                        const courseTitle = courseNameMap.get(String(lesson.course_id)) || 'دورة';
                        return (
                          <div
                            key={String(lesson.id)}
                            className="p-4 rounded-2xl border border-[#FFC91F]/70 bg-[#EEF4FF]/35 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#0B1D3A]/10">
                              <div>
                                <p className="text-[11px] font-bold text-[#7C5CFF]">{courseTitle}</p>
                                <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0B1D3A]">
                                  الدرس #{lesson.lesson_number}: {lesson.title}
                                </h3>
                              </div>
                              <span className="px-2.5 py-1 rounded-lg bg-[#0B1D3A] text-[#FFC91F] text-xs font-bold tabular-nums">
                                {qList.length} أسئلة
                              </span>
                            </div>

                            <div className="space-y-2.5">
                              {qList.map((q, qIdx) => (
                                <div
                                  key={q.id}
                                  className="p-3 rounded-xl bg-white border border-[#0B1D3A]/10 space-y-2"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-xs sm:text-sm font-bold text-[#0B1D3A]">
                                      {qIdx + 1}. {q.question}
                                    </p>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleStartEditSingleQuiz(
                                            String(lesson.course_id),
                                            String(lesson.id),
                                            q
                                          )
                                        }
                                        className="irtiqa-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#0B1D3A] border border-[#FFC91F] text-[11px] font-bold cursor-pointer"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                        <span>تعديل</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteSingleQuizQuestion(String(lesson.id), q.id)
                                        }
                                        className="irtiqa-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1D3A] text-white border border-[#0B1D3A] text-[11px] font-bold cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        <span>حذف</span>
                                      </button>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                                    {q.options.map((opt, optIdx) => (
                                      <div
                                        key={optIdx}
                                        className={`px-2.5 py-1 rounded-lg border ${
                                          optIdx === q.correct_index
                                            ? 'bg-emerald-50 border-emerald-400 text-emerald-800 font-bold'
                                            : 'bg-[#EEF4FF]/40 border-[#0B1D3A]/10 text-[#0B1D3A]/80'
                                        }`}
                                      >
                                        {optIdx + 1}) {opt} {optIdx === q.correct_index ? '✅' : ''}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </section>
            </div>

            {/* جدول نتائج الاختبارات التلقائي quiz_results */}
            <section className="bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B1D3A]">
                سجل نتائج الطلاب في الاختبارات ({quizResults.length})
              </h2>
              {quizResults.length === 0 ? (
                <p className="text-xs sm:text-sm text-[#0B1D3A]/75">
                  لا توجد محاولات اختبارات مسجلة للطلاب حتى الآن. تُحفظ نتائج كل طالب تلقائياً فور إرسال إجاباته.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="border-b-2 border-[#FFC91F] text-[#0B1D3A] bg-[#EEF4FF]/60">
                        <th className="py-2.5 px-3 font-extrabold">الطالب</th>
                        <th className="py-2.5 px-3 font-extrabold">الدورة</th>
                        <th className="py-2.5 px-3 font-extrabold">الدرس</th>
                        <th className="py-2.5 px-3 font-extrabold">الدرجة</th>
                        <th className="py-2.5 px-3 font-extrabold">الحالة</th>
                        <th className="py-2.5 px-3 font-extrabold">التاريخ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0B1D3A]/10">
                      {quizResults.slice(0, 50).map((qr) => {
                        const studentObj = students.find((s) => String(s.id) === String(qr.student_id));
                        const courseObj = courses.find((c) => String(c.id) === String(qr.course_id));
                        const lessonObj = lessons.find((l) => String(l.id) === String(qr.lesson_id));
                        return (
                          <tr key={qr.id} className="hover:bg-[#EEF4FF]/35">
                            <td className="py-2.5 px-3 font-bold text-[#0B1D3A]">
                              {studentObj?.full_name || 'طالب'}
                            </td>
                            <td className="py-2.5 px-3 text-[#0B1D3A]/85">
                              {courseObj?.title || 'دورة'}
                            </td>
                            <td className="py-2.5 px-3 text-[#0B1D3A]/85">
                              {lessonObj ? `#${lessonObj.lesson_number} ${lessonObj.title}` : 'درس'}
                            </td>
                            <td className="py-2.5 px-3 font-extrabold tabular-nums">
                              {qr.score} / {qr.total}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                                  qr.passed
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {qr.passed ? 'ناجح ✅' : 'إعادة محاولة'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-xs text-[#0B1D3A]/70 tabular-nums">
                              {new Date(qr.created_at).toLocaleDateString('ar-YE')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* التبويب: الشهادات 🎓 */}
        {tab === 'certificates' && (
          <section className="bg-white border-2 border-[#FFC91F] rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                  شهادات إتمام الدورات ({certificates.length}) 🎓
                </h2>
                <p className="text-xs sm:text-sm text-[#0B1D3A]/75 mt-1">
                  تُصدر الشهادات تلقائياً لكل طالب أتم 100% من الدورة بتوقيع الأستاذة Amani - مديرة المنصة.
                </p>
              </div>
            </div>

            {certificates.length === 0 ? (
              <div className="p-10 text-center border border-[#FFC91F]/50 rounded-xl text-sm text-[#0B1D3A]/75">
                لا توجد شهادات مصدرة حتى الآن. عند إكمال أي طالب 100% من دروس الدورة واختباراتها ستظهر شهادته هنا تلقائياً.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="border-b-2 border-[#FFC91F] text-[#0B1D3A] bg-[#EEF4FF]/70">
                      <th className="py-3 px-3 font-extrabold">اسم الطالب</th>
                      <th className="py-3 px-3 font-extrabold">اسم الدورة</th>
                      <th className="py-3 px-3 font-extrabold">عدد الساعات</th>
                      <th className="py-3 px-3 font-extrabold">تاريخ الإتمام</th>
                      <th className="py-3 px-3 font-extrabold">نسبة التقدم</th>
                      <th className="py-3 px-3 font-extrabold text-center">عرض الشهادة</th>
                      <th className="py-3 px-3 font-extrabold text-center">تحميل PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B1D3A]/10">
                    {certificates.map((cert) => (
                      <tr key={cert.certificate_number} className="hover:bg-[#EEF4FF]/35">
                        <td className="py-3 px-3 font-extrabold text-[#0B1D3A]">
                          {cert.student_name}
                        </td>
                        <td className="py-3 px-3 font-semibold text-[#0B1D3A]">
                          {cert.course_title}
                        </td>
                        <td className="py-3 px-3 tabular-nums font-bold text-[#0B1D3A]">
                          {cert.hours} ساعة
                        </td>
                        <td className="py-3 px-3 tabular-nums text-[#0B1D3A]/80">
                          {new Date(cert.completion_date).toLocaleDateString('ar-YE')}
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-extrabold tabular-nums">
                            {cert.progress_percent ?? 100}%
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => setPreviewCertificate(cert)}
                            className="irtiqa-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#0B1D3A] border border-[#FFC91F] text-xs font-bold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#7C5CFF]" />
                            <span>عرض الشهادة</span>
                          </button>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => downloadCertificatePdf(cert)}
                            className="irtiqa-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] text-xs font-extrabold cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>تحميل PDF</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* نافذة معاينة الشهادة داخل لوحة الإدارة */}
            {previewCertificate && (
              <div
                className="fixed inset-0 z-50 bg-[#0B1D3A]/75 backdrop-blur-xs flex items-center justify-center p-4"
                onClick={() => setPreviewCertificate(null)}
              >
                <div
                  className="bg-white border-4 border-[#0B1D3A] rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 relative"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="border-2 border-[#FFC91F] rounded-2xl p-6 sm:p-8 bg-[#EEF4FF]/30 text-center space-y-4">
                    <div className="flex justify-center">
                      <img
                        src="/assets/logo-transparent.png"
                        alt="شعار منصة ارتقاء تك"
                        className="h-16 w-auto object-contain"
                      />
                    </div>
                    <p className="font-display text-base font-extrabold text-[#0B1D3A]">
                      منصة ارتقاء تك — Irtiqa Tech
                    </p>
                    <h3 className="font-display text-2xl sm:text-3xl font-black text-[#7C5CFF]">
                      شهادة إتمام دورة تدريبية
                    </h3>
                    <p className="text-sm font-semibold text-[#0B1D3A]/85">
                      تشهد منصة ارتقاء تك بأن المتدرب / المتدربة:
                    </p>
                    <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1D3A] border-b-2 border-[#FFC91F] inline-block pb-1 px-6">
                      {previewCertificate.student_name}
                    </p>
                    <p className="text-sm font-semibold text-[#0B1D3A]/85">
                      قد أتم بنجاح الدورة التدريبية:
                    </p>
                    <p className="font-display text-xl font-extrabold text-[#0B1D3A]">
                      {previewCertificate.course_title}
                    </p>
                    <div className="inline-block px-4 py-1.5 rounded-xl bg-white border border-[#FFC91F] text-xs sm:text-sm font-extrabold text-[#0B1D3A] tabular-nums">
                      بمجموع {previewCertificate.hours} ساعة تدريبية معتمدة
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#0B1D3A]/15 text-xs sm:text-sm">
                      <div>
                        <p className="font-bold text-[#0B1D3A]/70">تاريخ الإتمام</p>
                        <p className="font-extrabold text-[#0B1D3A] mt-1 tabular-nums">
                          {new Date(previewCertificate.completion_date).toLocaleDateString('ar-YE')}
                        </p>
                      </div>
                      <div>
                        <p className="font-bold text-[#7C5CFF]">رقم الشهادة الفريد</p>
                        <p className="font-extrabold text-[#0B1D3A] mt-1 font-mono" dir="ltr">
                          {previewCertificate.certificate_number}
                        </p>
                      </div>
                      <div>
                        <p className="font-bold text-[#0B1D3A]/70">التوقيع والاعتماد</p>
                        <p className="font-extrabold text-[#0B1D3A] mt-1">
                          الأستاذة Amani - مديرة المنصة
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => downloadCertificatePdf(previewCertificate)}
                      className="irtiqa-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>تحميل PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewCertificate(null)}
                      className="irtiqa-btn px-5 py-2.5 rounded-xl bg-[#0B1D3A] text-white border border-[#0B1D3A] font-bold text-sm cursor-pointer"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* التبويب: الكورسات */}
        {tab === 'courses' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <section className="lg:col-span-5 bg-white border-2 border-[#FFC91F] rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                إنشاء كورس جديد
              </h2>
              <form onSubmit={handleCreateCourse} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1">اسم الكورس</label>
                  <input
                    type="text"
                    required
                    value={courseTitle}
                    onChange={(e) => setCourseTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1">وصف الكورس</label>
                  <textarea
                    rows={3}
                    value={courseDesc}
                    onChange={(e) => setCourseDesc(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      المدة (بالساعات)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={courseHours}
                      onChange={(e) => setCourseHours(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#0B1D3A]/25 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      السعر (اختياري)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={coursePrice}
                      onChange={(e) => setCoursePrice(e.target.value)}
                      placeholder="بالدولار"
                      className="w-full px-3.5 py-2 rounded-xl border border-[#0B1D3A]/25 text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">المستوى</label>
                    <select
                      value={courseLevel}
                      onChange={(e) =>
                        setCourseLevel(e.target.value as 'مبتدئ' | 'متوسط' | 'متقدم')
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#0B1D3A]/25 text-sm bg-white"
                    >
                      <option value="مبتدئ">مبتدئ</option>
                      <option value="متوسط">متوسط</option>
                      <option value="متقدم">متقدم</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">القسم</label>
                    <input
                      type="text"
                      value={courseCategory}
                      onChange={(e) => setCourseCategory(e.target.value)}
                      placeholder="مثال: الذكاء التوليدي"
                      className="w-full px-3 py-2 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1">اسم المدرب</label>
                  <input
                    type="text"
                    value={courseTrainer}
                    onChange={(e) => setCourseTrainer(e.target.value)}
                    placeholder="اسم المدرب المعتمد"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#0B1D3A]/25 text-sm"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1D3A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={courseActive}
                    onChange={(e) => setCourseActive(e.target.checked)}
                    className="w-4 h-4 accent-[#0B1D3A]"
                  />
                  <span>متاح للطلاب فور الحفظ</span>
                </label>

                {courseErr && <p className="text-xs font-semibold text-red-700">{courseErr}</p>}
                {courseMsg && (
                  <p className="text-xs font-semibold text-[#0B1D3A] bg-[#FFC91F]/25 p-3 rounded-xl">
                    {courseMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingCourse}
                  className="irtiqa-btn w-full py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
                >
                  {savingCourse ? 'جاري الإنشاء...' : 'إنشاء الكورس'}
                </button>
              </form>
            </section>

            <section className="lg:col-span-7 bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                الكورسات المسجلة ({courses.length})
              </h2>

              <div className="space-y-3">
                {courses.map((c) => (
                  <div
                    key={String(c.id)}
                    className="p-4 rounded-xl border border-[#FFC91F]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-sm sm:text-base text-[#0B1D3A]">{c.title}</p>
                      <p className="text-xs text-[#0B1D3A]/70">
                        {c.duration_hours} ساعة · {c.level} · المدرب:{' '}
                        {c.trainer_name || 'غير محدد'} ·{' '}
                        {c.price !== null &&
                        c.price !== undefined &&
                        c.price !== '' &&
                        Number(c.price) > 0
                          ? `${c.price} دولار`
                          : 'بدون سعر محدد'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleCourseActive(c)}
                        className={`irtiqa-btn px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          c.is_active
                            ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                            : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
                        }`}
                      >
                        {c.is_active ? 'مفعل للطلاب' : 'مخفي'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteCourse(c.id)}
                        aria-label={`حذف كورس ${c.title}`}
                        className="irtiqa-btn p-2 rounded-lg bg-white text-[#0B1D3A] border border-[#0B1D3A]/20 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* التبويب: الطلاب */}
        {tab === 'students' && (
          <section className="bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-5 shadow-sm">
            <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
              الطلاب المسجلون ({students.length})
            </h2>

            {students.length === 0 ? (
              <div className="p-8 text-center border border-[#FFC91F]/40 rounded-xl text-sm text-[#0B1D3A]/75">
                لا يوجد طلاب مسجلون حتى الآن.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {students.map((st) => {
                  const stEnrollments = enrollments.filter(
                    (e) => String(e.student_id) === String(st.id)
                  );
                  return (
                    <div
                      key={String(st.id)}
                      className="p-4 rounded-xl border border-[#FFC91F]/60 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="font-bold text-sm sm:text-base text-[#0B1D3A] truncate">
                          {st.full_name}
                        </p>
                        <p className="text-xs text-[#0B1D3A]/75 truncate">
                          واتساب: <span dir="ltr">{st.whatsapp}</span> · البريد:{' '}
                          <span dir="ltr">{st.email}</span>
                        </p>
                        <p className="text-xs font-semibold text-[#7C5CFF] tabular-nums">
                          طلبات الاشتراك: {stEnrollments.length}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* التبويب: الاشتراكات */}
        {tab === 'enrollments' && (
          <section className="bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                طلبات اشتراك الطلاب ({filteredEnrollments.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'pending', label: 'قيد المراجعة' },
                    { id: 'approved', label: 'موافق عليه' },
                    { id: 'rejected', label: 'مرفوض' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setEnrollFilter(f.id)}
                    className={`irtiqa-btn px-3.5 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap cursor-pointer ${
                      enrollFilter === f.id
                        ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                        : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredEnrollments.length === 0 ? (
              <div className="p-8 text-center border border-[#FFC91F]/40 rounded-xl text-sm text-[#0B1D3A]/75">
                لا توجد طلبات اشتراك في هذا التصنيف حالياً.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredEnrollments.map((enr) => {
                  const approvalWaHref = formatWhatsappHref(
                    enr.student?.whatsapp,
                    APPROVAL_WHATSAPP_TEXT
                  );
                  return (
                    <div
                      key={String(enr.id)}
                      className="p-4 rounded-xl border border-[#FFC91F]/60 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-sm sm:text-base text-[#0B1D3A]">
                          {enr.student?.full_name || 'طالب'} —{' '}
                          <span className="text-[#7C5CFF]">{enr.course?.title || 'كورس'}</span>
                        </p>
                        <p className="text-xs text-[#0B1D3A]/75">
                          واتساب: <span dir="ltr">{enr.student?.whatsapp || '-'}</span> · البريد:{' '}
                          <span dir="ltr">{enr.student?.email || '-'}</span> · التقدم:{' '}
                          <span className="tabular-nums">{enr.progress_percent || 0}%</span>
                          {enr.expires_at && (
                            <>
                              {' · '}
                              <span className={enr.is_expired ? 'text-red-700 font-bold' : ''}>
                                {enr.is_expired
                                  ? 'منتهي الاشتراك'
                                  : `ينتهي: ${new Date(enr.expires_at).toLocaleDateString('ar-YE')}`}
                              </span>
                            </>
                          )}
                        </p>
                        {(enr.pricing_name || enr.payment_method_name || enr.payment_reference) && (
                          <p className="text-xs font-semibold text-[#0B1D3A] bg-[#EEF4FF] px-3 py-1.5 rounded-lg inline-block mt-1">
                            {enr.pricing_name ? `الباقة: ${enr.pricing_name}` : ''}
                            {enr.pricing_hours ? ` · ${enr.pricing_hours} ساعة` : ''}
                            {enr.pricing_amount_yer
                              ? ` (${Number(enr.pricing_amount_yer).toLocaleString()} ريال يمني)`
                              : ''}
                            {enr.payment_method_name ? ` · المحفظة: ${enr.payment_method_name}` : ''}
                            {enr.payment_reference ? ` · رقم العملية: ${enr.payment_reference}` : ''}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {enr.receipt_image && (
                          <button
                            type="button"
                            onClick={() => setPreviewReceipt(enr.receipt_image || null)}
                            className="irtiqa-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF4FF] text-[#0B1D3A] border border-[#7C5CFF]/40 text-xs font-bold cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-[#7C5CFF]" />
                            <span>صورة الإشعار</span>
                          </button>
                        )}

                        {enr.status === 'approved' && approvalWaHref && (
                          <a
                            href={approvalWaHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="irtiqa-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] text-xs font-extrabold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>رسالة قبول واتساب</span>
                          </a>
                        )}

                        <span
                          className={`px-3 py-1 rounded-lg text-xs font-extrabold ${
                            enr.status === 'approved'
                              ? enr.is_expired
                                ? 'bg-red-100 text-red-800'
                                : 'bg-[#FFC91F] text-[#0B1D3A]'
                              : enr.status === 'rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-[#0B1D3A]/10 text-[#0B1D3A]'
                          }`}
                        >
                          {enr.status === 'approved'
                            ? enr.is_expired
                              ? 'منتهي'
                              : 'معتمد'
                            : enr.status === 'rejected'
                              ? 'مرفوض'
                              : 'قيد المراجعة'}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleUpdateEnrollmentStatus(enr, 'approved')}
                          className="irtiqa-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1D3A] text-white border border-[#0B1D3A] text-xs font-bold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{enr.is_expired ? 'تجديد' : 'قبول'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleUpdateEnrollmentStatus(enr, 'rejected')}
                          className="irtiqa-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white text-[#0B1D3A] border border-[#FFC91F] text-xs font-bold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>رفض</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {previewReceipt && (
              <div className="fixed inset-0 z-50 bg-[#0B1D3A]/75 flex items-center justify-center p-4">
                <div className="bg-white border-2 border-[#FFC91F] rounded-2xl max-w-lg w-full p-4 space-y-3 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-extrabold text-[#0B1D3A]">
                      صورة إشعار التحويل
                    </h3>
                    <button
                      type="button"
                      onClick={() => setPreviewReceipt(null)}
                      className="p-1.5 rounded-lg bg-[#EEF4FF] text-[#0B1D3A] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <img
                    src={previewReceipt}
                    alt="صورة إشعار التحويل"
                    className="w-full max-h-[70vh] object-contain rounded-xl border border-[#0B1D3A]/15"
                  />
                </div>
              </div>
            )}
          </section>
        )}

        {/* التبويب الجديد: إعدادات الأسعار والدفع (متاح للمدير والأستاذة) */}
        {tab === 'pricing' && (
          <section className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* نموذج باقات الأسعار المرتبطة بالدورة والساعات */}
              <div className="lg:col-span-5 bg-white border-2 border-[#FFC91F] rounded-2xl p-6 space-y-4 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <Wallet className="w-5 h-5 text-[#7C5CFF]" />
                  <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                    {editingPkg ? 'تعديل باقة اشتراك' : 'إعدادات الأسعار - الباقات'}
                  </h2>
                </div>

                <form onSubmit={handleSavePricing} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      اسم الدورة (من قائمة الكورسات)
                    </label>
                    <select
                      required
                      value={pkgCourseId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPkgCourseId(val);
                        const selected = courses.find((c) => String(c.id) === val);
                        if (selected && !editingPkg) {
                          setPkgHours(String(selected.duration_hours || 20));
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm bg-white text-[#0B1D3A] focus:outline-none focus:border-[#7C5CFF]"
                    >
                      <option value="" disabled>
                        اختر الدورة
                      </option>
                      {courses.map((c) => (
                        <option key={String(c.id)} value={String(c.id)}>
                          {c.title} ({c.duration_hours} ساعة)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      نوع الباقة (شهري / 3 أشهر / سنوي / حسب الساعات)
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {['شهري', '3 أشهر', 'سنوي', 'حسب الساعات'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setPkgName(preset)}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                            pkgName === preset
                              ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                              : 'bg-[#EEF4FF] text-[#0B1D3A] border-[#FFC91F]/60 hover:bg-[#FFC91F]'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      required
                      value={pkgName}
                      onChange={(e) => setPkgName(e.target.value)}
                      placeholder="شهري / 3 أشهر / سنوي / حسب الساعات"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                        عدد الساعات
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={pkgHours}
                        onChange={(e) => setPkgHours(e.target.value)}
                        placeholder="مثال: 20"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                        السعر بالريال اليمني
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={pkgPriceYer}
                        onChange={(e) => setPkgPriceYer(e.target.value)}
                        placeholder="مثال: 15000"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      وصف الباقة
                    </label>
                    <textarea
                      rows={3}
                      value={pkgDesc}
                      onChange={(e) => setPkgDesc(e.target.value)}
                      placeholder="مزايا الباقة وما تشمله للطالب..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1D3A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pkgActive}
                      onChange={(e) => setPkgActive(e.target.checked)}
                      className="w-4 h-4 accent-[#0B1D3A]"
                    />
                    <span>تفعيل الباقة للطلاب</span>
                  </label>

                  {pkgErr && <p className="text-xs font-bold text-red-700">{pkgErr}</p>}
                  {pkgMsg && (
                    <p className="text-xs font-bold text-[#0B1D3A] bg-[#FFC91F]/25 p-3 rounded-xl">
                      {pkgMsg}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingPkg || courses.length === 0}
                      className="irtiqa-btn flex-1 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
                    >
                      {savingPkg ? 'جاري الحفظ...' : editingPkg ? 'حفظ التعديل' : 'حفظ الباقة'}
                    </button>
                    {editingPkg && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPkg(null);
                          setPkgName('حسب الساعات');
                          setPkgPriceYer('');
                          setPkgDesc('');
                          setPkgActive(true);
                        }}
                        className="irtiqa-btn px-4 py-3 rounded-xl bg-white text-[#0B1D3A] border border-[#0B1D3A]/25 font-bold text-sm cursor-pointer"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* قائمة الباقات */}
              <div className="lg:col-span-7 bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-4 shadow-sm">
                <h3 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                  باقات الاشتراكات المسجلة ({pricingList.length})
                </h3>

                {pricingList.length === 0 ? (
                  <div className="p-8 text-center border border-[#FFC91F]/40 rounded-xl text-sm text-[#0B1D3A]/75">
                    لم تتم إضافة باقات اشتراك بعد. اختر الدورة وأضف أول باقة من النموذج الجانبي.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pricingList.map((pkg) => (
                      <div
                        key={String(pkg.id)}
                        className="p-4 rounded-xl border border-[#FFC91F]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <p className="text-xs font-extrabold text-[#7C5CFF]">
                            {pkg.course_title || courseNameMap.get(String(pkg.course_id)) || 'دورة غير محددة'}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-base text-[#0B1D3A]">
                              {pkg.name}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg bg-[#EEF4FF] text-[#0B1D3A] border border-[#0B1D3A]/15 text-xs font-bold tabular-nums">
                              {pkg.hours} ساعة
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg bg-[#FFC91F] text-[#0B1D3A] text-xs font-extrabold tabular-nums">
                              {Number(pkg.price_yer).toLocaleString()} ريال يمني
                            </span>
                          </div>
                          {pkg.description && (
                            <p className="text-xs text-[#0B1D3A]/75">{pkg.description}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTogglePricingActive(pkg)}
                            className={`irtiqa-btn px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                              pkg.is_active
                                ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
                            }`}
                          >
                            {pkg.is_active ? 'مفعّلة' : 'متوقفة'}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingPkg(pkg);
                              setPkgCourseId(pkg.course_id ? String(pkg.course_id) : courses[0] ? String(courses[0].id) : '');
                              setPkgName(pkg.name);
                              setPkgHours(String(pkg.hours || 20));
                              setPkgPriceYer(String(pkg.price_yer));
                              setPkgDesc(pkg.description || '');
                              setPkgActive(pkg.is_active);
                            }}
                            className="irtiqa-btn p-2 rounded-lg bg-white text-[#0B1D3A] border border-[#FFC91F] cursor-pointer"
                            aria-label={`تعديل باقة ${pkg.name}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeletePricing(pkg.id)}
                            className="irtiqa-btn p-2 rounded-lg bg-white text-[#0B1D3A] border border-[#0B1D3A]/20 cursor-pointer"
                            aria-label={`حذف باقة ${pkg.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* القسم الثاني: طرق الدفع عبر المحافظ */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 bg-white border-2 border-[#0B1D3A] rounded-2xl p-6 space-y-4 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="w-5 h-5 text-[#7C5CFF]" />
                  <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                    {editingWallet ? 'تعديل طريقة دفع' : 'طرق الدفع — المحافظ والبنوك'}
                  </h2>
                </div>

                <form onSubmit={handleSaveWallet} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      اسم المحفظة
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {['محفظة جيب', 'محفظة فلوسك', 'محفظة ون كاش', 'الكريمي'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setWalletName(preset)}
                          className="px-2.5 py-1 rounded-lg bg-[#EEF4FF] text-[#0B1D3A] border border-[#FFC91F]/60 text-xs font-bold cursor-pointer hover:bg-[#FFC91F]"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      required
                      value={walletName}
                      onChange={(e) => setWalletName(e.target.value)}
                      placeholder="مثال: محفظة جيب، محفظة فلوسك، الكريمي"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      رقم المحفظة أو رقم الحساب
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={walletNumber}
                      onChange={(e) => setWalletNumber(e.target.value)}
                      placeholder="77xxxxxxx / 123456"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm text-right tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      اسم صاحب الحساب
                    </label>
                    <input
                      type="text"
                      required
                      value={walletHolder}
                      onChange={(e) => setWalletHolder(e.target.value)}
                      placeholder="الاسم الكامل لصاحب الحساب"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1D3A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={walletActive}
                      onChange={(e) => setWalletActive(e.target.checked)}
                      className="w-4 h-4 accent-[#0B1D3A]"
                    />
                    <span>تفعيل المحفظة للطلاب</span>
                  </label>

                  {walletErr && <p className="text-xs font-bold text-red-700">{walletErr}</p>}
                  {walletMsg && (
                    <p className="text-xs font-semibold text-[#0B1D3A] bg-[#FFC91F]/25 p-3 rounded-xl">
                      {walletMsg}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingWallet}
                      className="irtiqa-btn irtiqa-btn-navy flex-1 py-3 rounded-xl bg-[#0B1D3A] text-white border border-[#0B1D3A] font-extrabold text-sm cursor-pointer disabled:opacity-60"
                    >
                      {savingWallet ? 'جاري الحفظ...' : editingWallet ? 'حفظ التعديل' : 'إضافة المحفظة'}
                    </button>
                    {editingWallet && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingWallet(null);
                          setWalletName('');
                          setWalletNumber('');
                          setWalletHolder('');
                          setWalletActive(true);
                        }}
                        className="irtiqa-btn px-4 py-3 rounded-xl bg-white text-[#0B1D3A] border border-[#FFC91F] font-bold text-sm cursor-pointer"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-4 shadow-sm">
                <h3 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                  طرق الدفع المسجلة ({paymentMethods.length})
                </h3>

                {paymentMethods.length === 0 ? (
                  <div className="p-8 text-center border border-[#FFC91F]/40 rounded-xl text-sm text-[#0B1D3A]/75">
                    لم تتم إضافة محافظ أو حسابات دفع بعد. أضف المحفظة من النموذج الجانبي.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {paymentMethods.map((pm) => (
                      <div
                        key={String(pm.id)}
                        className="p-4 rounded-xl border border-[#FFC91F]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <p className="font-extrabold text-base text-[#0B1D3A]">
                            {pm.wallet_name}
                          </p>
                          <p className="text-xs text-[#0B1D3A]/80">
                            رقم الحساب: <strong dir="ltr" className="tabular-nums">{pm.account_number}</strong> · صاحب الحساب: <strong>{pm.account_holder}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleWalletActive(pm)}
                            className={`irtiqa-btn px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                              pm.is_active
                                ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                                : 'bg-white text-[#0B1D3A] border-[#FFC91F]'
                            }`}
                          >
                            {pm.is_active ? 'مفعّلة' : 'متوقفة'}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingWallet(pm);
                              setWalletName(pm.wallet_name);
                              setWalletNumber(pm.account_number);
                              setWalletHolder(pm.account_holder);
                              setWalletActive(pm.is_active);
                            }}
                            className="irtiqa-btn p-2 rounded-lg bg-white text-[#0B1D3A] border border-[#FFC91F] cursor-pointer"
                            aria-label={`تعديل ${pm.wallet_name}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteWallet(pm.id)}
                            className="irtiqa-btn p-2 rounded-lg bg-white text-[#0B1D3A] border border-[#0B1D3A]/20 cursor-pointer"
                            aria-label={`حذف ${pm.wallet_name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* التبويب: إضافة وإدارة الأستاذات (للمدير الرئيسي فقط) */}
        {tab === 'teachers' && isMainAdmin && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                  إدارة الأستاذات المديرات ({teachers.length})
                </h2>
                <p className="text-xs sm:text-sm text-[#0B1D3A]/75 mt-1">
                  الأستاذة تدخل من نفس صفحة دخول الإدارة وتملك كامل صلاحيات الإدارة 100%.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowAddTeacherForm((v) => !v);
                  setTeacherErr(null);
                  setTeacherMsg(null);
                }}
                className="irtiqa-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>إضافة أستاذة جديدة</span>
              </button>
            </div>

            {teacherMsg && (
              <p className="text-xs sm:text-sm font-semibold text-[#0B1D3A] bg-[#FFC91F]/25 p-3.5 rounded-xl">
                {teacherMsg}
              </p>
            )}
            {teacherErr && (
              <p className="text-xs sm:text-sm font-bold text-red-700 bg-red-50 p-3.5 rounded-xl">
                {teacherErr}
              </p>
            )}

            {showAddTeacherForm && (
              <form
                onSubmit={handleAddTeacher}
                className="bg-white border-2 border-[#FFC91F] rounded-2xl p-6 space-y-4 max-w-2xl shadow-sm"
              >
                <h3 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                  إضافة أستاذة جديدة
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      اسم الأستاذة
                    </label>
                    <input
                      type="text"
                      required
                      value={teacherFullName}
                      onChange={(e) => setTeacherFullName(e.target.value)}
                      placeholder="الاسم الكامل للأستاذة"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      اسم المستخدم
                    </label>
                    <input
                      type="text"
                      required
                      value={teacherUsername}
                      onChange={(e) => setTeacherUsername(e.target.value)}
                      placeholder="اسم المستخدم للدخول"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      كلمة المرور
                    </label>
                    <PasswordInput
                      required
                      minLength={4}
                      value={teacherPassword}
                      onChange={setTeacherPassword}
                      ariaLabel="كلمة مرور الأستاذة"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      تأكيد كلمة المرور
                    </label>
                    <PasswordInput
                      required
                      minLength={4}
                      value={teacherConfirmPassword}
                      onChange={setTeacherConfirmPassword}
                      ariaLabel="تأكيد كلمة مرور الأستاذة"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={savingTeacher}
                    className="irtiqa-btn px-6 py-2.5 rounded-xl bg-[#0B1D3A] text-white border border-[#0B1D3A] font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {savingTeacher ? 'جاري الحفظ...' : 'حفظ الأستاذة'}
                  </button>
                </div>
              </form>
            )}

            {editingTeacher && (
              <form
                onSubmit={handleSaveEditTeacher}
                className="bg-white border-2 border-[#7C5CFF] rounded-2xl p-6 space-y-4 max-w-2xl shadow-sm"
              >
                <h3 className="font-display text-lg font-extrabold text-[#0B1D3A]">
                  تعديل بيانات الأستاذة: {editingTeacher.full_name}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      اسم الأستاذة
                    </label>
                    <input
                      type="text"
                      required
                      value={editTeacherName}
                      onChange={(e) => setEditTeacherName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      اسم المستخدم
                    </label>
                    <input
                      type="text"
                      required
                      value={editTeacherUsername}
                      onChange={(e) => setEditTeacherUsername(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      كلمة مرور جديدة (اختياري)
                    </label>
                    <PasswordInput
                      minLength={4}
                      value={editTeacherPassword}
                      onChange={setEditTeacherPassword}
                      placeholder="اتركه فارغاً للإبقاء على الحالية"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      تأكيد كلمة المرور الجديدة
                    </label>
                    <PasswordInput
                      minLength={4}
                      value={editTeacherConfirmPassword}
                      onChange={setEditTeacherConfirmPassword}
                      placeholder="تأكيد كلمة المرور الجديدة"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={savingTeacher}
                    className="irtiqa-btn px-6 py-2.5 rounded-xl bg-[#0B1D3A] text-white border border-[#0B1D3A] font-bold text-sm cursor-pointer"
                  >
                    حفظ التعديلات
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTeacher(null)}
                    className="irtiqa-btn px-4 py-2.5 rounded-xl bg-white text-[#0B1D3A] border border-[#FFC91F] font-bold text-sm cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-[#FFC91F]/80 rounded-2xl p-6 space-y-3 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#0B1D3A]">
                قائمة الأستاذات المسجلات
              </h3>

              {teachers.length === 0 ? (
                <div className="p-6 text-center border border-[#FFC91F]/40 rounded-xl text-sm text-[#0B1D3A]/75">
                  لم تتم إضافة أستاذات بعد.
                </div>
              ) : (
                <div className="divide-y divide-[#0B1D3A]/10">
                  {teachers.map((t) => (
                    <div
                      key={String(t.id)}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-sm sm:text-base text-[#0B1D3A]">
                          {t.full_name}
                        </p>
                        <p className="text-xs text-[#0B1D3A]/70">
                          اسم المستخدم: <strong>{t.username}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditTeacher(t)}
                          className="irtiqa-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-[#0B1D3A] border border-[#FFC91F] text-xs font-bold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>تعديل</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteTeacher(t.id)}
                          className="irtiqa-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1D3A] text-white border border-[#0B1D3A] text-xs font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* التبويب: من نحن وآراء الطلاب (تعديل نبذة الأستاذة Amani + 3 بطاقات آراء الطلاب) */}
        {tab === 'site' && (
          <section className="bg-white border-2 border-[#FFC91F] rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                إدارة قسم &quot;من نحن&quot; و &quot;ماذا قال طلابنا&quot;
              </h2>
              <p className="text-xs sm:text-sm text-[#0B1D3A]/75 mt-1">
                يمكن للمدير أو الأستاذة Amani تعديل نبذة الأستاذة وبطاقات آراء الطلاب الثلاث التي تظهر في الصفحة الرئيسية.
              </p>
            </div>

            <form onSubmit={handleSaveSiteContent} className="space-y-6">
              <div className="p-5 rounded-2xl bg-[#EEF4FF]/55 border border-[#FFC91F]/80 space-y-4">
                <h3 className="font-display text-base font-extrabold text-[#0B1D3A]">
                  بيانات قسم &quot;من نحن — الأستاذة Amani&quot;
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      العنوان الرئيسي
                    </label>
                    <input
                      type="text"
                      required
                      value={aboutContent.title}
                      onChange={(e) =>
                        setAboutContent((prev) => ({ ...prev, title: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                      الصفة / العنوان الفرعي
                    </label>
                    <input
                      type="text"
                      required
                      value={aboutContent.subtitle}
                      onChange={(e) =>
                        setAboutContent((prev) => ({ ...prev, subtitle: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                    النبذة التعريفية
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={aboutContent.bio}
                    onChange={(e) =>
                      setAboutContent((prev) => ({ ...prev, bio: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm bg-white"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-display text-base font-extrabold text-[#0B1D3A]">
                  بطاقات &quot;ماذا قال طلابنا&quot; (3 بطاقات)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {testimonials.slice(0, 3).map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="p-4 rounded-2xl border border-[#FFC91F] bg-[#EEF4FF]/35 space-y-3"
                    >
                      <p className="text-xs font-extrabold text-[#7C5CFF]">
                        بطاقة الرأي #{idx + 1}
                      </p>
                      <div>
                        <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                          اسم الطالب
                        </label>
                        <input
                          type="text"
                          required
                          value={item.student_name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTestimonials((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, student_name: val } : t))
                            );
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#0B1D3A]/25 text-sm bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                          تقييمه بالنجوم (1 - 5)
                        </label>
                        <select
                          value={item.rating}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setTestimonials((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, rating: val } : t))
                            );
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#0B1D3A]/25 text-sm font-bold bg-white"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n} نجوم
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#0B1D3A] mb-1">
                          رأيه
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={item.quote}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTestimonials((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, quote: val } : t))
                            );
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#0B1D3A]/25 text-xs bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {siteErr && <p className="text-xs font-bold text-red-700">{siteErr}</p>}
              {siteMsg && (
                <p className="text-xs font-bold text-[#0B1D3A] bg-[#FFC91F]/25 p-3 rounded-xl">
                  {siteMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={savingSiteContent}
                className="irtiqa-btn px-6 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
              >
                {savingSiteContent ? 'جاري الحفظ...' : 'حفظ التغييرات في الرئيسية'}
              </button>
            </form>
          </section>
        )}

        {/* التبويب: الإعدادات والنسخة الاحتياطية */}
        {tab === 'settings' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border-2 border-[#FFC91F] rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                  {isMainAdmin ? 'إعدادات المدير' : 'إعدادات حسابي'}
                </h2>
                <p className="text-xs sm:text-sm text-[#0B1D3A]/75 mt-1">
                  يمكنك تعديل اسم المستخدم وكلمة المرور وحفظها مشفرة فوراً في Supabase.
                </p>
              </div>

              <form onSubmit={handleSaveAccountSettings} className="space-y-4">
                {!isMainAdmin && (
                  <div>
                    <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                      الاسم الكامل
                    </label>
                    <input
                      type="text"
                      required
                      value={accountFullName}
                      onChange={(e) => setAccountFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                    اسم المستخدم
                  </label>
                  <input
                    type="text"
                    required
                    value={accountUsername}
                    onChange={(e) => setAccountUsername(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1D3A]/25 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                    كلمة المرور الجديدة (اختياري)
                  </label>
                  <PasswordInput
                    minLength={4}
                    value={accountPassword}
                    onChange={setAccountPassword}
                    placeholder="اتركه فارغاً للإبقاء على كلمة المرور الحالية"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1D3A] mb-1.5">
                    تأكيد كلمة المرور الجديدة
                  </label>
                  <PasswordInput
                    minLength={4}
                    value={accountConfirmPassword}
                    onChange={setAccountConfirmPassword}
                    placeholder="أعد كتابة كلمة المرور الجديدة"
                  />
                </div>

                {accountErr && (
                  <p className="text-xs font-bold text-red-700 bg-red-50 p-2.5 rounded-lg">
                    {accountErr}
                  </p>
                )}
                {accountMsg && (
                  <p className="text-xs font-semibold text-[#0B1D3A] bg-[#FFC91F]/25 p-3 rounded-xl">
                    {accountMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingAccount}
                  className="irtiqa-btn w-full py-3 rounded-xl bg-[#0B1D3A] text-white border border-[#0B1D3A] font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {savingAccount ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-5 bg-white border-2 border-[#0B1D3A] rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
              <div className="flex items-center gap-2.5">
                <Download className="w-6 h-6 text-[#7C5CFF]" />
                <h2 className="font-display text-xl font-extrabold text-[#0B1D3A]">
                  النسخة الاحتياطية التلقائية
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#0B1D3A]/80 leading-relaxed">
                تحفظ جميع بيانات الكورسات، الدروس، الاختبارات، الطلاب، الاشتراكات، الباقات، المحافظ، الشهادات، وآراء الطلاب في ملف واحد آمن.
              </p>
              <div className="p-3.5 rounded-xl bg-[#EEF4FF] border border-[#FFC91F] text-xs font-bold text-[#0B1D3A]">
                تاريخ آخر نسخة:{' '}
                <span dir="ltr">
                  {lastBackupAt
                    ? new Date(lastBackupAt).toLocaleString('ar-YE')
                    : 'لم يتم التحميل بعد'}
                </span>
              </div>
              <button
                type="button"
                disabled={downloadingBackup}
                onClick={handleDownloadBackup}
                className="irtiqa-btn w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#FFC91F] text-[#0B1D3A] border border-[#FFC91F] font-extrabold text-sm cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>{downloadingBackup ? 'جاري تجهيز الملف...' : 'تحميل نسخة احتياطية'}</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
};
