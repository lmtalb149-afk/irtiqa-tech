import 'dotenv/config';
import express from 'express';
import {
  supabase,
  resolveWorkingSupabase,
  ensureSchemaAutoProvisioned,
  INITIAL_COURSES,
  isPermissionDeniedError,
  isSchemaMissingError,
  extractYouTubeVideoId,
} from './supabase.ts';
import {
  INTERNAL_STORE_CATEGORY,
  listPricingPackages,
  findPricingById,
  createPricingPackage,
  updatePricingPackage,
  deletePricingPackage,
  listPaymentMethods,
  findPaymentMethodById,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
  saveEnrollmentPaymentMeta,
  getEnrollmentPaymentMetaMap,
  getAllLessonQuizzes,
  getLessonQuiz,
  saveLessonQuiz,
  upsertQuizQuestion,
  deleteQuizQuestion,
  saveQuizResult,
  listQuizResults,
  listAllStudentLessonProgress,
  getStudentCourseProgressMap,
  upsertStudentLessonProgress,
  listAllCertificates,
  getOrCreateCertificate,
  getTestimonials,
  saveTestimonials,
  getSiteContent,
  saveAboutContent,
  recordLastBackupTimestamp,
  type StoredQuizQuestion,
  type StoredLessonProgressEntry,
} from './supabaseStore.ts';
import {
  getDefaultAdminUsername,
  getDefaultEnvPasscode,
  verifyDefaultEnvPasscode,
  hashPassword,
  verifyPassword,
  createPanelToken,
  verifyPanelRequest,
  createStudentToken,
  verifyStudentRequest,
} from './auth.ts';
import { askIrtiqaAgent, type ChatContextCourse } from './gemini.ts';

async function ensureDefaultAdminRecord(): Promise<{
  tableExists: boolean;
}> {
  const defaultUsername = getDefaultAdminUsername();
  const defaultPasscode = getDefaultEnvPasscode();

  const { data: existing, error } = await supabase
    .from('admins')
    .select('id, username')
    .eq('username', defaultUsername)
    .maybeSingle();

  if (error) {
    if (isSchemaMissingError(error) || isPermissionDeniedError(error)) {
      return { tableExists: false };
    }
    return { tableExists: true };
  }

  if (!existing && defaultPasscode) {
    const { data: anyAdmin } = await supabase.from('admins').select('id').limit(1);
    if (!anyAdmin || anyAdmin.length === 0) {
      await supabase.from('admins').insert({
        username: defaultUsername,
        password: hashPassword(defaultPasscode),
      });
    }
  }

  return { tableExists: true };
}

async function ensureInitialCoursesSeeded(): Promise<void> {
  const { data: existing, error: selectError } = await supabase
    .from('courses')
    .select('id, category')
    .limit(20);

  if (selectError) return;
  const realCourses = (existing || []).filter(
    (c) => c.category !== INTERNAL_STORE_CATEGORY
  );
  if (realCourses.length === 0) {
    await supabase.from('courses').insert(INITIAL_COURSES);
  }
}

async function isUsernameTaken(
  username: string,
  excludeTable?: 'admins' | 'teachers',
  excludeId?: string | number
): Promise<boolean> {
  const clean = username.trim().toLowerCase();
  const [adminsRes, teachersRes] = await Promise.all([
    supabase.from('admins').select('id, username'),
    supabase.from('teachers').select('id, username'),
  ]);

  for (const a of adminsRes.data || []) {
    if (
      String(a.username).trim().toLowerCase() === clean &&
      !(excludeTable === 'admins' && String(a.id) === String(excludeId))
    ) {
      return true;
    }
  }
  for (const t of teachersRes.data || []) {
    if (
      String(t.username).trim().toLowerCase() === clean &&
      !(excludeTable === 'teachers' && String(t.id) === String(excludeId))
    ) {
      return true;
    }
  }
  return false;
}

function resolvePackageDurationDays(pricingName?: string | null): number {
  const n = (pricingName || '').trim();
  if (n.includes('سنوي') || n.includes('سنة')) return 365;
  if (n.includes('3 أشهر') || n.includes('ثلاثة أشهر')) return 90;
  if (n.includes('شهري') || n.includes('شهر')) return 30;
  return 180;
}

function computeExpiryMeta(expiresAt?: string | null): {
  is_expired: boolean;
  days_remaining: number | null;
} {
  if (!expiresAt) return { is_expired: false, days_remaining: null };
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return {
    is_expired: diffMs <= 0,
    days_remaining: days,
  };
}

function buildLessonProgressSummary(
  orderedLessons: Array<{
    id: string | number;
    lesson_number: number;
    title: string;
    duration: string | null;
    is_free_preview: boolean;
  }>,
  progressMap: Record<string, StoredLessonProgressEntry>,
  quizzesMap: Record<string, StoredQuizQuestion[]>,
  legacyProgressPercent: number,
  isApproved: boolean
) {
  const total = orderedLessons.length;
  const legacyCompletedCount =
    Object.keys(progressMap).length === 0 && total > 0 && legacyProgressPercent > 0
      ? Math.round((legacyProgressPercent / 100) * total)
      : 0;

  let prevCompleted = true;
  return orderedLessons.map((lesson, idx) => {
    const lid = String(lesson.id);
    const entry = progressMap[lid];
    const quiz = quizzesMap[lid] || [];
    const completed = Boolean(entry?.completed) || idx < legacyCompletedCount;
    const unlocked = isApproved ? idx === 0 || prevCompleted || completed : Boolean(lesson.is_free_preview);
    prevCompleted = completed;

    return {
      id: lesson.id,
      lesson_number: lesson.lesson_number,
      title: lesson.title,
      duration: lesson.duration,
      completed,
      unlocked,
      has_quiz: quiz.length > 0,
      quiz_passed: Boolean(entry?.quiz_passed),
      quiz_score: entry?.quiz_score ?? null,
      quiz_total: quiz.length > 0 ? quiz.length : entry?.quiz_total ?? null,
    };
  });
}

export async function createApiApp(): Promise<express.Express> {
  try {
    await resolveWorkingSupabase();
    await ensureSchemaAutoProvisioned();
    await ensureDefaultAdminRecord();
  } catch {
    // Allow app initialization even if cold-start DB check fails transiently
  }

  const app = express();
  app.set('trust proxy', 1);

  // CORS support for synchronized deployments (Vercel / AI Studio / local)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With'
      );
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PUT, PATCH, DELETE, OPTIONS'
      );
    }
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });

  // Guard for serverless runtimes that may pre-consume the body stream
  app.use((req, _res, next) => {
    if (req.readableEnded && req.body !== undefined) {
      (req as unknown as { _body?: boolean })._body = true;
    }
    next();
  });

  app.use(express.json({ limit: '4mb' }));

  app.use('/api', async (_req, _res, next) => {
    try {
      await resolveWorkingSupabase();
    } catch {
      // handled per-route if DB fails
    }
    next();
  });

  // Health & DB check
  app.get('/api/health', async (_req, res) => {
    await resolveWorkingSupabase();
    const { error } = await supabase.from('courses').select('id').limit(1);
    res.json({
      ok: !error,
      dbConnected: !error,
      error: error?.message || null,
    });
  });

  // Public courses list (only active real courses)
  app.get('/api/courses', async (_req, res) => {
    await resolveWorkingSupabase();
    await ensureInitialCoursesSeeded();

    const { data: rawCourses, error } = await supabase
      .from('courses')
      .select('id, title, description, duration_hours, price, level, trainer_name, category, is_active, created_at')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const courses = (rawCourses || []).filter(
      (c) => c.category !== INTERNAL_STORE_CATEGORY
    );

    const { data: lessonsData } = await supabase.from('lessons').select('id, course_id');
    const countsMap = new Map<string, number>();
    if (Array.isArray(lessonsData)) {
      for (const l of lessonsData) {
        const key = String(l.course_id);
        countsMap.set(key, (countsMap.get(key) || 0) + 1);
      }
    }

    const enriched = courses.map((c) => ({
      ...c,
      lesson_count: countsMap.get(String(c.id)) || 0,
    }));

    return res.json({ courses: enriched });
  });

  // Public active pricing packages (with course_title resolved)
  app.get('/api/pricing', async (_req, res) => {
    await resolveWorkingSupabase();
    try {
      const [rows, coursesRes] = await Promise.all([
        listPricingPackages(true),
        supabase.from('courses').select('id, title, category'),
      ]);
      const courseMap = new Map(
        (coursesRes.data || [])
          .filter((c) => c.category !== INTERNAL_STORE_CATEGORY)
          .map((c) => [String(c.id), c.title])
      );
      const pricing = rows.map((p) => ({
        ...p,
        course_title: p.course_id ? courseMap.get(String(p.course_id)) || null : null,
      }));
      return res.json({ pricing });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحميل الباقات',
      });
    }
  });

  // Public active payment methods (wallets)
  app.get('/api/payment-methods', async (_req, res) => {
    await resolveWorkingSupabase();
    try {
      const paymentMethods = await listPaymentMethods(true);
      return res.json({ paymentMethods });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحميل طرق الدفع',
      });
    }
  });

  // Public site content: About الأستاذة Amani & 3 Testimonials
  app.get('/api/site-content', async (_req, res) => {
    await resolveWorkingSupabase();
    try {
      const [content, testimonials] = await Promise.all([
        getSiteContent(),
        getTestimonials(),
      ]);
      return res.json({
        about: content.about,
        testimonials,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحميل محتوى الموقع',
      });
    }
  });

  // Public course details + public lessons (NEVER returns youtube_url)
  app.get('/api/courses/:id', async (req, res) => {
    const courseId = req.params.id;
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id, title, description, duration_hours, price, level, trainer_name, category, is_active, created_at')
      .eq('id', courseId)
      .maybeSingle();

    if (courseError) {
      return res.status(500).json({ error: courseError.message });
    }
    if (!course || course.category === INTERNAL_STORE_CATEGORY) {
      return res.status(404).json({ error: 'الكورس غير موجود' });
    }

    const { data: lessons, error: lessonsError } = await supabase
      .from('lessons')
      .select('id, course_id, lesson_number, title, trainer_name, duration, is_free_preview, created_at')
      .eq('course_id', courseId)
      .order('lesson_number', { ascending: true });

    if (lessonsError) {
      return res.status(500).json({ error: lessonsError.message });
    }

    let enrollment: {
      id: string | number;
      status: string;
      progress_percent: number;
    } | null = null;

    const studentId = verifyStudentRequest(req);
    const orderedLessons = lessons || [];
    let enrichedLessons = orderedLessons;

    if (studentId) {
      const [{ data: enr }, quizzesMap, progressMap] = await Promise.all([
        supabase
          .from('enrollments')
          .select('id, status, progress_percent')
          .eq('student_id', studentId)
          .eq('course_id', courseId)
          .maybeSingle(),
        getAllLessonQuizzes(),
        getStudentCourseProgressMap(studentId, courseId),
      ]);
      if (enr) {
        enrollment = enr;
        const summary = buildLessonProgressSummary(
          orderedLessons,
          progressMap,
          quizzesMap,
          enr.progress_percent || 0,
          enr.status === 'approved'
        );
        const summaryMap = new Map(summary.map((s) => [String(s.id), s]));
        enrichedLessons = orderedLessons.map((l) => {
          const st = summaryMap.get(String(l.id));
          return st ? { ...l, ...st } : l;
        });
      }
    }

    return res.json({
      course,
      lessons: enrichedLessons,
      enrollment,
    });
  });

  // Student enrollment request with hashed password + package & wallet payment details
  app.post('/api/enrollments/request', async (req, res) => {
    const existingSessionStudentId = verifyStudentRequest(req);
    const {
      full_name,
      whatsapp,
      email,
      password,
      confirm_password,
      course_id,
      pricing_id,
      payment_method_id,
      payment_reference,
      receipt_image,
    } = req.body as {
      full_name?: string;
      whatsapp?: string;
      email?: string;
      password?: string;
      confirm_password?: string;
      course_id?: string | number;
      pricing_id?: string | number | null;
      payment_method_id?: string | number | null;
      payment_reference?: string | null;
      receipt_image?: string | null;
    };

    if (!course_id) {
      return res.status(400).json({ error: 'معرف الكورس مطلوب' });
    }

    let safeReceiptImage: string | null = null;
    if (receipt_image && typeof receipt_image === 'string') {
      const trimmedReceipt = receipt_image.trim();
      if (
        /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmedReceipt) &&
        trimmedReceipt.length <= 2_600_000
      ) {
        safeReceiptImage = trimmedReceipt;
      } else {
        return res.status(400).json({
          error: 'صورة الإشعار غير صالحة أو حجمها كبير جداً (الحد الأقصى 2 ميجابايت)',
        });
      }
    }

    const { data: course, error: courseErr } = await supabase
      .from('courses')
      .select('id, title, category')
      .eq('id', course_id)
      .maybeSingle();

    if (courseErr) {
      return res.status(500).json({ error: courseErr.message });
    }
    if (!course || course.category === INTERNAL_STORE_CATEGORY) {
      return res.status(404).json({ error: 'الكورس المطلوب غير موجود' });
    }

    let student: {
      id: string | number;
      full_name: string;
      whatsapp: string;
      email: string;
      created_at: string;
    } | null = null;

    if (existingSessionStudentId) {
      const { data: found } = await supabase
        .from('students')
        .select('id, full_name, whatsapp, email, created_at')
        .eq('id', existingSessionStudentId)
        .maybeSingle();
      student = found;
    }

    if (!student) {
      if (!full_name?.trim() || !whatsapp?.trim() || !email?.trim() || !password) {
        return res.status(400).json({
          error: 'يرجى تعبئة الاسم ورقم الواتساب والبريد الإلكتروني وكلمة المرور',
        });
      }

      if (password !== confirm_password) {
        return res.status(400).json({ error: 'كلمة المرور غير متطابقة' });
      }

      if (password.length < 4) {
        return res.status(400).json({
          error: 'يجب أن تتكون كلمة المرور من 4 أحرف على الأقل',
        });
      }

      const cleanWhatsapp = whatsapp.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = full_name.trim();

      const { data: existingStudent, error: findErr } = await supabase
        .from('students')
        .select('id, full_name, whatsapp, email, password, created_at')
        .or(`email.eq.${cleanEmail},whatsapp.eq.${cleanWhatsapp}`)
        .limit(1)
        .maybeSingle();

      if (findErr) {
        return res.status(500).json({ error: findErr.message });
      }

      const hashedPassword = hashPassword(password);

      if (!existingStudent) {
        const { data: insertedStudent, error: studentErr } = await supabase
          .from('students')
          .insert({
            full_name: cleanName,
            whatsapp: cleanWhatsapp,
            email: cleanEmail,
            password: hashedPassword,
          })
          .select('id, full_name, whatsapp, email, created_at')
          .single();

        if (studentErr) {
          return res.status(500).json({ error: studentErr.message });
        }
        student = insertedStudent;
      } else {
        if (existingStudent.password) {
          if (!verifyPassword(password, existingStudent.password)) {
            return res.status(401).json({
              error: 'اسم المستخدم أو كلمة المرور غير صحيحة',
            });
          }
        } else {
          await supabase
            .from('students')
            .update({ password: hashedPassword })
            .eq('id', existingStudent.id);
        }
        student = {
          id: existingStudent.id,
          full_name: existingStudent.full_name,
          whatsapp: existingStudent.whatsapp,
          email: existingStudent.email,
          created_at: existingStudent.created_at,
        };
      }
    }

    if (!student) {
      return res.status(500).json({ error: 'تعذر التحقق من حساب الطالب' });
    }

    const { data: existingEnr } = await supabase
      .from('enrollments')
      .select('*')
      .eq('student_id', student.id)
      .eq('course_id', course_id)
      .maybeSingle();

    let enrollment = existingEnr;
    if (!enrollment) {
      let resolvedPricingName: string | null = null;
      let resolvedPricingHours: number | null = null;
      let resolvedPricingAmount: number | null = null;
      let resolvedPaymentName: string | null = null;

      if (pricing_id) {
        const pkg = await findPricingById(pricing_id);
        if (pkg) {
          resolvedPricingName = pkg.name;
          resolvedPricingHours = Number(pkg.hours) || 0;
          resolvedPricingAmount = Number(pkg.price_yer) || 0;
        }
      }

      if (payment_method_id) {
        const pm = await findPaymentMethodById(payment_method_id);
        if (pm) {
          resolvedPaymentName = pm.wallet_name;
        }
      }

      const paymentMeta = {
        pricing_id: pricing_id ? String(pricing_id) : null,
        pricing_name: resolvedPricingName,
        pricing_hours: resolvedPricingHours,
        pricing_amount_yer: resolvedPricingAmount,
        payment_method_id: payment_method_id ? String(payment_method_id) : null,
        payment_method_name: resolvedPaymentName,
        payment_reference: payment_reference?.trim() || null,
        receipt_image: safeReceiptImage,
      };

      const fullInsertPayload: Record<string, unknown> = {
        student_id: student.id,
        course_id,
        status: 'pending',
        progress_percent: 0,
        ...paymentMeta,
      };

      let { data: newEnr, error: enrErr } = await supabase
        .from('enrollments')
        .insert(fullInsertPayload)
        .select('*')
        .single();

      // حفظ تلقائي في Supabase حتى لو لم تُضف أعمدة الدفع الإضافية على جدول enrollments
      if (enrErr && isSchemaMissingError(enrErr)) {
        const fallbackRes = await supabase
          .from('enrollments')
          .insert({
            student_id: student.id,
            course_id,
            status: 'pending',
            progress_percent: 0,
          })
          .select('*')
          .single();
        newEnr = fallbackRes.data;
        enrErr = fallbackRes.error;
        if (!enrErr && newEnr) {
          await saveEnrollmentPaymentMeta(newEnr.id, paymentMeta);
          newEnr = { ...newEnr, ...paymentMeta };
        }
      }

      if (enrErr || !newEnr) {
        return res.status(500).json({ error: enrErr?.message || 'تعذر إرسال طلب الاشتراك' });
      }
      enrollment = newEnr;
    }

    const token = createStudentToken(student.id);
    return res.json({
      student: {
        id: student.id,
        full_name: student.full_name,
        whatsapp: student.whatsapp,
        email: student.email,
        created_at: student.created_at,
      },
      enrollment,
      token,
      alreadyExists: Boolean(existingEnr),
    });
  });

  // Student login by (whatsapp OR email) + password
  app.post('/api/students/login', async (req, res) => {
    const { identifier, password } = req.body as {
      identifier?: string;
      password?: string;
    };
    if (!identifier?.trim() || !password) {
      return res.status(400).json({
        error: 'اسم المستخدم أو كلمة المرور غير صحيحة',
      });
    }

    const clean = identifier.trim();
    const { data: student, error } = await supabase
      .from('students')
      .select('id, full_name, whatsapp, email, password, created_at')
      .or(`email.eq.${clean.toLowerCase()},whatsapp.eq.${clean}`)
      .limit(1)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: 'تعذر تسجيل الدخول حالياً' });
    }

    if (!student || !student.password || !verifyPassword(password, student.password)) {
      return res.status(401).json({
        error: 'اسم المستخدم أو كلمة المرور غير صحيحة',
      });
    }

    const token = createStudentToken(student.id);
    return res.json({
      student: {
        id: student.id,
        full_name: student.full_name,
        whatsapp: student.whatsapp,
        email: student.email,
        created_at: student.created_at,
      },
      token,
    });
  });

  // Student dashboard: strictly returns APPROVED courses
  app.get('/api/students/me/courses', async (req, res) => {
    const studentId = verifyStudentRequest(req);
    if (!studentId) {
      return res.status(401).json({ error: 'يرجى تسجيل الدخول كطالب أولاً' });
    }

    const { data: student } = await supabase
      .from('students')
      .select('id, full_name, whatsapp, email, created_at')
      .eq('id', studentId)
      .maybeSingle();

    if (!student) {
      return res.status(401).json({ error: 'حساب الطالب غير موجود' });
    }

    const { data: enrollments, error } = await supabase
      .from('enrollments')
      .select('id, student_id, course_id, status, progress_percent, created_at')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const approvedEnrollments = (enrollments || []).filter((e) => e.status === 'approved');
    const pendingCount = (enrollments || []).filter((e) => e.status === 'pending').length;

    if (approvedEnrollments.length === 0) {
      return res.json({
        student,
        approvedCourses: [],
        pendingCount,
      });
    }

    const courseIds = approvedEnrollments.map((e) => e.course_id);
    const [{ data: courses }, { data: lessons }, quizzesMap, allProgress, enrollmentMetaMap] =
      await Promise.all([
        supabase
          .from('courses')
          .select('id, title, description, duration_hours, price, level, trainer_name, category, is_active, created_at')
          .in('id', courseIds),
        supabase
          .from('lessons')
          .select('id, course_id, lesson_number, title, duration, is_free_preview')
          .in('course_id', courseIds)
          .order('lesson_number', { ascending: true }),
        getAllLessonQuizzes(),
        listAllStudentLessonProgress(),
        getEnrollmentPaymentMetaMap(),
      ]);

    const lessonsByCourse = new Map<string, typeof lessons>();
    for (const l of lessons || []) {
      const k = String(l.course_id);
      if (!lessonsByCourse.has(k)) lessonsByCourse.set(k, []);
      lessonsByCourse.get(k)!.push(l);
    }

    const coursesMap = new Map((courses || []).map((c) => [String(c.id), c]));
    const approvedCourses = approvedEnrollments
      .map((enr) => {
        const course = coursesMap.get(String(enr.course_id));
        if (!course) return null;
        const courseLessons = lessonsByCourse.get(String(course.id)) || [];
        const progressMap: Record<string, StoredLessonProgressEntry> = {};
        for (const p of allProgress) {
          if (String(p.student_id) === String(studentId) && String(p.course_id) === String(course.id)) {
            progressMap[String(p.lesson_id)] = p;
          }
        }
        const lessonsProgress = buildLessonProgressSummary(
          courseLessons,
          progressMap,
          quizzesMap,
          enr.progress_percent || 0,
          true
        );
        const completedCount = lessonsProgress.filter((lp) => lp.completed).length;
        const meta = enrollmentMetaMap[String(enr.id)] || {};
        const expiryInfo = computeExpiryMeta(meta.expires_at);
        return {
          ...meta,
          ...enr,
          ...expiryInfo,
          completed_lessons_count: completedCount,
          total_lessons_count: courseLessons.length,
          lessons_progress: lessonsProgress,
          course: {
            ...course,
            lesson_count: courseLessons.length,
          },
        };
      })
      .filter(Boolean);

    return res.json({
      student,
      approvedCourses,
      pendingCount,
    });
  });

  // Watch lesson endpoint (Protected YouTube embed ID + Quiz + Progression Gating)
  app.get('/api/lessons/:lessonId/watch', async (req, res) => {
    const lessonId = req.params.lessonId;
    const { data: lesson, error } = await supabase
      .from('lessons')
      .select('id, course_id, lesson_number, title, youtube_url, trainer_name, duration, is_free_preview, created_at')
      .eq('id', lessonId)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    if (!lesson) {
      return res.status(404).json({ error: 'الدرس غير موجود' });
    }

    const [{ data: course }, { data: allCourseLessons }, quizzesMap] = await Promise.all([
      supabase
        .from('courses')
        .select('id, title, level, duration_hours, trainer_name')
        .eq('id', lesson.course_id)
        .maybeSingle(),
      supabase
        .from('lessons')
        .select('id, lesson_number, title, duration, is_free_preview')
        .eq('course_id', lesson.course_id)
        .order('lesson_number', { ascending: true }),
      getAllLessonQuizzes(),
    ]);

    let isApproved = false;
    let enrollmentId: string | number | null = null;
    let progressPercent = 0;
    let progressMap: Record<string, StoredLessonProgressEntry> = {};

    const studentId = verifyStudentRequest(req);
    if (studentId) {
      const [{ data: enr }, courseProgress] = await Promise.all([
        supabase
          .from('enrollments')
          .select('id, status, progress_percent')
          .eq('student_id', studentId)
          .eq('course_id', lesson.course_id)
          .maybeSingle(),
        getStudentCourseProgressMap(studentId, lesson.course_id),
      ]);
      if (enr && enr.status === 'approved') {
        isApproved = true;
        enrollmentId = enr.id;
        progressPercent = enr.progress_percent || 0;
        progressMap = courseProgress;
      }
    }

    const ordered = allCourseLessons || [];
    const lessonSummaryList = buildLessonProgressSummary(
      ordered,
      progressMap,
      quizzesMap,
      progressPercent,
      isApproved
    );
    const currentIdx = lessonSummaryList.findIndex((l) => String(l.id) === String(lesson.id));
    const currentSummary = currentIdx >= 0 ? lessonSummaryList[currentIdx] : null;
    const nextLesson =
      currentIdx >= 0 && currentIdx + 1 < lessonSummaryList.length
        ? lessonSummaryList[currentIdx + 1]
        : null;

    const publicLesson = {
      id: lesson.id,
      course_id: lesson.course_id,
      lesson_number: lesson.lesson_number,
      title: lesson.title,
      trainer_name: lesson.trainer_name,
      duration: lesson.duration,
      is_free_preview: lesson.is_free_preview,
      created_at: lesson.created_at,
    };

    if (!isApproved && !lesson.is_free_preview) {
      return res.status(403).json({
        authorized: false,
        message: 'هذا الدرس للمشتركين فقط، اطلب الاشتراك عبر واتساب',
        lesson: publicLesson,
        course,
      });
    }

    if (isApproved && currentSummary && !currentSummary.unlocked && !lesson.is_free_preview) {
      return res.status(403).json({
        authorized: false,
        lockedByProgression: true,
        message: 'يرجى إتمام الدرس السابق واجتياز اختباره (2 من 3 على الأقل) للانتقال إلى هذا الدرس.',
        lesson: publicLesson,
        course,
        lessonsStatus: lessonSummaryList,
      });
    }

    const rawQuiz = quizzesMap[String(lesson.id)] || [];
    const publicQuiz = rawQuiz.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options,
    }));

    const entry = progressMap[String(lesson.id)];
    const videoId = extractYouTubeVideoId(lesson.youtube_url);
    return res.json({
      authorized: true,
      videoId,
      lesson: publicLesson,
      course,
      enrollmentId,
      progressPercent,
      quiz: publicQuiz,
      quizResult: entry && entry.quiz_score !== null
        ? {
            score: entry.quiz_score,
            total: entry.quiz_total ?? publicQuiz.length,
            passed: entry.quiz_passed,
            completed_at: entry.updated_at,
          }
        : null,
      isCompleted: Boolean(currentSummary?.completed),
      nextLessonId: nextLesson ? nextLesson.id : null,
      lessonsStatus: lessonSummaryList,
    });
  });

  // Submit 3-question lesson quiz (requires 2 of 3 correct to unlock next lesson)
  app.post('/api/lessons/:lessonId/quiz/submit', async (req, res) => {
    const studentId = verifyStudentRequest(req);
    if (!studentId) {
      return res.status(401).json({ error: 'يرجى تسجيل الدخول كطالب أولاً' });
    }
    const lessonId = req.params.lessonId;
    const answers = Array.isArray(req.body?.answers) ? (req.body.answers as number[]) : [];

    const { data: lesson } = await supabase
      .from('lessons')
      .select('id, course_id')
      .eq('id', lessonId)
      .maybeSingle();
    if (!lesson) {
      return res.status(404).json({ error: 'الدرس غير موجود' });
    }

    const { data: enr } = await supabase
      .from('enrollments')
      .select('id, status, progress_percent')
      .eq('student_id', studentId)
      .eq('course_id', lesson.course_id)
      .maybeSingle();
    if (!enr || enr.status !== 'approved') {
      return res.status(403).json({ error: 'هذا الاختبار متاح للمشتركين المعتمدين فقط' });
    }

    const quiz = await getLessonQuiz(lessonId);
    if (quiz.length === 0) {
      return res.status(400).json({ error: 'لا يوجد اختبار مسجل لهذا الدرس' });
    }
    if (answers.length < quiz.length) {
      return res.status(400).json({ error: 'يرجى الإجابة على جميع الأسئلة قبل الإرسال' });
    }

    let score = 0;
    for (let i = 0; i < quiz.length; i++) {
      if (Number(answers[i]) === Number(quiz[i].correct_index)) {
        score += 1;
      }
    }
    const requiredToPass =
      quiz.length >= 3 ? 2 : Math.max(1, Math.ceil((quiz.length * 2) / 3));
    const passed = score >= requiredToPass;

    await Promise.all([
      upsertStudentLessonProgress({
        student_id: String(studentId),
        course_id: String(lesson.course_id),
        lesson_id: String(lessonId),
        completed: passed,
        quiz_score: score,
        quiz_total: quiz.length,
        quiz_passed: passed,
      }),
      saveQuizResult({
        student_id: String(studentId),
        course_id: String(lesson.course_id),
        lesson_id: String(lessonId),
        score,
        total: quiz.length,
        passed,
      }),
    ]);

    let nextProgressPercent = enr.progress_percent || 0;
    if (passed) {
      const [{ data: courseLessons }, progressMap, quizzesMap] = await Promise.all([
        supabase
          .from('lessons')
          .select('id, lesson_number, title, duration, is_free_preview')
          .eq('course_id', lesson.course_id)
          .order('lesson_number', { ascending: true }),
        getStudentCourseProgressMap(studentId, lesson.course_id),
        getAllLessonQuizzes(),
      ]);
      const summary = buildLessonProgressSummary(
        courseLessons || [],
        progressMap,
        quizzesMap,
        enr.progress_percent || 0,
        true
      );
      const completedCount = summary.filter((s) => s.completed).length;
      const totalCount = summary.length || 1;
      nextProgressPercent = Math.max(
        enr.progress_percent || 0,
        Math.round((completedCount / totalCount) * 100)
      );
      await supabase
        .from('enrollments')
        .update({ progress_percent: nextProgressPercent })
        .eq('id', enr.id);
    }

    return res.json({
      score,
      total: quiz.length,
      passed,
      completed: passed,
      progressPercent: nextProgressPercent,
    });
  });

  // Mark lesson completed (for lessons without a quiz)
  app.post('/api/lessons/:lessonId/complete', async (req, res) => {
    const studentId = verifyStudentRequest(req);
    if (!studentId) {
      return res.status(401).json({ error: 'يرجى تسجيل الدخول كطالب أولاً' });
    }
    const lessonId = req.params.lessonId;
    const { data: lesson } = await supabase
      .from('lessons')
      .select('id, course_id')
      .eq('id', lessonId)
      .maybeSingle();
    if (!lesson) {
      return res.status(404).json({ error: 'الدرس غير موجود' });
    }
    const { data: enr } = await supabase
      .from('enrollments')
      .select('id, status, progress_percent')
      .eq('student_id', studentId)
      .eq('course_id', lesson.course_id)
      .maybeSingle();
    if (!enr || enr.status !== 'approved') {
      return res.status(403).json({ error: 'غير مصرح' });
    }

    const quiz = await getLessonQuiz(lessonId);
    const existingMap = await getStudentCourseProgressMap(studentId, lesson.course_id);
    if (quiz.length > 0 && !existingMap[String(lessonId)]?.quiz_passed) {
      return res.status(400).json({
        error: 'يجب اجتياز اختبار الدرس (2 من 3 على الأقل) لإتمام هذا الدرس والانتقال للتالي',
      });
    }

    await upsertStudentLessonProgress({
      student_id: String(studentId),
      course_id: String(lesson.course_id),
      lesson_id: String(lessonId),
      completed: true,
      quiz_score: existingMap[String(lessonId)]?.quiz_score ?? null,
      quiz_total: existingMap[String(lessonId)]?.quiz_total ?? null,
      quiz_passed: Boolean(existingMap[String(lessonId)]?.quiz_passed),
    });

    const [{ data: courseLessons }, updatedProgressMap, quizzesMap] = await Promise.all([
      supabase
        .from('lessons')
        .select('id, lesson_number, title, duration, is_free_preview')
        .eq('course_id', lesson.course_id)
        .order('lesson_number', { ascending: true }),
      getStudentCourseProgressMap(studentId, lesson.course_id),
      getAllLessonQuizzes(),
    ]);
    const summary = buildLessonProgressSummary(
      courseLessons || [],
      updatedProgressMap,
      quizzesMap,
      enr.progress_percent || 0,
      true
    );
    const completedCount = summary.filter((s) => s.completed).length;
    const totalCount = summary.length || 1;
    const nextProgressPercent = Math.max(
      enr.progress_percent || 0,
      Math.round((completedCount / totalCount) * 100)
    );
    await supabase
      .from('enrollments')
      .update({ progress_percent: nextProgressPercent })
      .eq('id', enr.id);

    return res.json({
      completed: true,
      progressPercent: nextProgressPercent,
    });
  });

  // Completion Certificate endpoint (PDF data verified on server when progress == 100%)
  app.get('/api/enrollments/:id/certificate', async (req, res) => {
    const studentId = verifyStudentRequest(req);
    if (!studentId) {
      return res.status(401).json({ error: 'يرجى تسجيل الدخول كطالب أولاً' });
    }
    const { data: enr } = await supabase
      .from('enrollments')
      .select('id, student_id, course_id, status, progress_percent')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!enr || String(enr.student_id) !== String(studentId) || enr.status !== 'approved') {
      return res.status(403).json({ error: 'غير مصرح بإصدار هذه الشهادة' });
    }
    if ((enr.progress_percent || 0) < 100) {
      return res.status(400).json({ error: 'تُمنح الشهادة عند إتمام 100% من الدورة' });
    }

    const [{ data: student }, { data: course }, metaMap] = await Promise.all([
      supabase.from('students').select('id, full_name').eq('id', studentId).maybeSingle(),
      supabase.from('courses').select('id, title, duration_hours').eq('id', enr.course_id).maybeSingle(),
      getEnrollmentPaymentMetaMap(),
    ]);

    if (!student || !course) {
      return res.status(404).json({ error: 'تعذر العثور على بيانات الشهادة' });
    }

    const meta = metaMap[String(enr.id)] || {};
    const hours = Number(meta.pricing_hours) || Number(course.duration_hours) || 10;
    const certificate = await getOrCreateCertificate({
      student_id: student.id,
      student_name: student.full_name,
      course_id: course.id,
      course_title: course.title,
      hours,
    });

    return res.json({ certificate });
  });

  // Update student course progress
  app.post('/api/enrollments/:id/progress', async (req, res) => {
    const studentId = verifyStudentRequest(req);
    if (!studentId) {
      return res.status(401).json({ error: 'غير مصرح' });
    }

    const enrollmentId = req.params.id;
    const rawPercent = Number(req.body?.progress_percent);
    if (!Number.isFinite(rawPercent) || rawPercent < 0 || rawPercent > 100) {
      return res.status(400).json({ error: 'نسبة التقدم غير صالحة' });
    }
    const progress_percent = Math.round(rawPercent);

    const { data: enr, error: findErr } = await supabase
      .from('enrollments')
      .select('id, student_id, status')
      .eq('id', enrollmentId)
      .maybeSingle();

    if (findErr || !enr) {
      return res.status(404).json({ error: 'الاشتراك غير موجود' });
    }
    if (String(enr.student_id) !== studentId || enr.status !== 'approved') {
      return res.status(403).json({ error: 'غير مصرح بتحديث هذا الاشتراك' });
    }

    const { data: updated, error: updErr } = await supabase
      .from('enrollments')
      .update({ progress_percent })
      .eq('id', enrollmentId)
      .select('*')
      .single();

    if (updErr) {
      return res.status(500).json({ error: updErr.message });
    }
    return res.json({ enrollment: updated });
  });

  // -------------------- Admin & Teacher Login (NO registration prompt!) --------------------
  app.get('/api/admin/auth-status', async (_req, res) => {
    await resolveWorkingSupabase();
    await ensureDefaultAdminRecord();
    res.json({ ready: true });
  });

  app.post('/api/admin/login', async (req, res) => {
    const { username, password } = req.body as {
      username?: string;
      password?: string;
    };
    if (!username?.trim() || !password) {
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }

    const cleanUsername = username.trim();
    const defaultUsername = getDefaultAdminUsername();

    // ضمان وجود السجل الافتراضي في جدول admins عند توفر الجدول
    const { tableExists } = await ensureDefaultAdminRecord();

    if (tableExists) {
      const { data: adminRow } = await supabase
        .from('admins')
        .select('id, username, password')
        .eq('username', cleanUsername)
        .maybeSingle();

      if (adminRow && verifyPassword(password, adminRow.password)) {
        const token = createPanelToken('admin', adminRow.id, adminRow.username);
        return res.json({
          token,
          user: {
            id: adminRow.id,
            username: adminRow.username,
            role: 'admin',
          },
        });
      }

      // في حال دخل المدير الافتراضي ولم يكن السجل قد أُنشئ بعد
      if (!adminRow && cleanUsername === defaultUsername && verifyDefaultEnvPasscode(password)) {
        const { data: created } = await supabase
          .from('admins')
          .insert({
            username: defaultUsername,
            password: hashPassword(password),
          })
          .select('id, username')
          .maybeSingle();

        const adminId = created?.id || 'default-admin';
        const token = createPanelToken('admin', adminId, defaultUsername);
        return res.json({
          token,
          user: {
            id: adminId,
            username: defaultUsername,
            role: 'admin',
          },
        });
      }

      // التحقق من جدول teachers (الأستاذات المديرات)
      const { data: teacherRow } = await supabase
        .from('teachers')
        .select('id, username, password, full_name')
        .eq('username', cleanUsername)
        .maybeSingle();

      if (teacherRow && verifyPassword(password, teacherRow.password)) {
        const token = createPanelToken('teacher', teacherRow.id, teacherRow.username);
        return res.json({
          token,
          user: {
            id: teacherRow.id,
            username: teacherRow.username,
            full_name: teacherRow.full_name,
            role: 'teacher',
          },
        });
      }
    } else if (cleanUsername === defaultUsername && verifyDefaultEnvPasscode(password)) {
      // جدول admins لم يُنشأ بعد في Supabase -> دخول مباشر بكلمة المرور المحفوظة
      const token = createPanelToken('admin', 'default-admin', defaultUsername);
      return res.json({
        token,
        user: {
          id: 'default-admin',
          username: defaultUsername,
          role: 'admin',
        },
      });
    }

    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  });

  // Update own username & password
  app.patch('/api/admin/account', async (req, res) => {
    const actor = verifyPanelRequest(req);
    if (!actor) {
      return res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول' });
    }

    const { username, password, confirm_password, full_name } = req.body as {
      username?: string;
      password?: string;
      confirm_password?: string;
      full_name?: string;
    };

    if (password && password !== confirm_password) {
      return res.status(400).json({ error: 'كلمة المرور غير متطابقة' });
    }
    if (password && password.length < 4) {
      return res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 4 أحرف على الأقل' });
    }

    const table = actor.role === 'admin' ? 'admins' : 'teachers';

    // التأكد من وجود السجل الافتراضي
    if (actor.id === 'default-admin') {
      await ensureDefaultAdminRecord();
      const { data: defAdmin } = await supabase
        .from('admins')
        .select('id')
        .limit(1)
        .maybeSingle();
      if (defAdmin) {
        actor.id = String(defAdmin.id);
      }
    }

    const updates: Record<string, string> = {};
    if (username?.trim()) {
      const clean = username.trim();
      const taken = await isUsernameTaken(clean, table, actor.id);
      if (taken) {
        return res.status(409).json({ error: 'اسم المستخدم مستخدم بالفعل' });
      }
      updates.username = clean;
    }

    if (actor.role === 'teacher' && full_name?.trim()) {
      updates.full_name = full_name.trim();
    }

    if (password && password.length > 0) {
      updates.password = hashPassword(password);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'لا توجد بيانات لتحديثها' });
    }

    const selectCols =
      actor.role === 'admin' ? 'id, username' : 'id, username, full_name';
    const { data: updated, error } = await supabase
      .from(table)
      .update(updates)
      .eq('id', actor.id)
      .select(selectCols)
      .single();

    if (error || !updated) {
      return res.status(500).json({ error: error?.message || 'تعذر تحديث بيانات الحساب' });
    }

    const updatedRow = updated as unknown as {
      id: string | number;
      username: string;
      full_name?: string;
    };

    const newToken = createPanelToken(actor.role, updatedRow.id, updatedRow.username);
    return res.json({
      token: newToken,
      user: {
        id: updatedRow.id,
        username: updatedRow.username,
        full_name: updatedRow.full_name,
        role: actor.role,
      },
    });
  });

  // -------------------- Protected Admin & Teacher Overview --------------------
  app.get('/api/admin/overview', async (req, res) => {
    const actor = verifyPanelRequest(req);
    if (!actor) {
      return res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول' });
    }
    await resolveWorkingSupabase();

    const [
      coursesRes,
      lessonsRes,
      studentsRes,
      enrollmentsRes,
      teachersRes,
      pricingRows,
      paymentMethods,
      enrollmentMetaMap,
      quizzes,
      quizResults,
      storedCertificates,
      siteContent,
      testimonials,
    ] = await Promise.all([
      supabase.from('courses').select('*').order('created_at', { ascending: false }),
      supabase.from('lessons').select('*').order('lesson_number', { ascending: true }),
      supabase
        .from('students')
        .select('id, full_name, whatsapp, email, created_at')
        .order('created_at', { ascending: false }),
      supabase.from('enrollments').select('*').order('created_at', { ascending: false }),
      actor.role === 'admin'
        ? supabase
            .from('teachers')
            .select('id, username, full_name, created_at')
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      listPricingPackages(false),
      listPaymentMethods(false),
      getEnrollmentPaymentMetaMap(),
      getAllLessonQuizzes(),
      listQuizResults(),
      listAllCertificates(),
      getSiteContent(),
      getTestimonials(),
    ]);

    const firstError =
      coursesRes.error || lessonsRes.error || studentsRes.error || enrollmentsRes.error;

    if (firstError) {
      return res.status(500).json({ error: firstError.message });
    }

    const courses = (coursesRes.data || []).filter(
      (c) => c.category !== INTERNAL_STORE_CATEGORY
    );
    const students = studentsRes.data || [];
    const coursesMap = new Map(courses.map((c) => [String(c.id), c]));
    const studentsMap = new Map(students.map((s) => [String(s.id), s]));

    const pricing = pricingRows.map((p) => ({
      ...p,
      course_title: p.course_id ? coursesMap.get(String(p.course_id))?.title || null : null,
    }));

    const enrollments = (enrollmentsRes.data || []).map((e) => {
      const meta = enrollmentMetaMap[String(e.id)] || {};
      const expiry = computeExpiryMeta(meta.expires_at);
      return {
        ...meta,
        ...e,
        ...expiry,
        course: coursesMap.get(String(e.course_id)) || null,
        student: studentsMap.get(String(e.student_id)) || null,
      };
    });

    // تجهيز قائمة الشهادات لجميع الطلاب الذين أتموا 100%
    const certByKey = new Map(
      storedCertificates.map((c) => [`${c.student_id}:${c.course_id}`, c])
    );
    const certificates: Array<{
      enrollment_id?: string | number;
      student_id: string | number;
      student_name: string;
      course_id: string | number;
      course_title: string;
      hours: number;
      completion_date: string;
      progress_percent: number;
      certificate_number: string;
      signed_by: string;
    }> = [];

    for (const enr of enrollments) {
      if (enr.status === 'approved' && (enr.progress_percent || 0) >= 100 && enr.student && enr.course) {
        const key = `${enr.student_id}:${enr.course_id}`;
        const hours = Number(enr.pricing_hours) || Number(enr.course.duration_hours) || 10;
        const cert =
          certByKey.get(key) ||
          (await getOrCreateCertificate({
            student_id: enr.student_id,
            student_name: enr.student.full_name,
            course_id: enr.course_id,
            course_title: enr.course.title,
            hours,
          }));
        certificates.push({
          ...cert,
          enrollment_id: enr.id,
          progress_percent: 100,
          signed_by: 'الأستاذة Amani - مديرة المنصة',
        });
        certByKey.delete(key);
      }
    }
    for (const leftover of certByKey.values()) {
      certificates.push({
        ...leftover,
        progress_percent: 100,
        signed_by: 'الأستاذة Amani - مديرة المنصة',
      });
    }

    return res.json({
      courses,
      lessons: lessonsRes.data || [],
      students,
      enrollments,
      teachers: teachersRes.data || [],
      pricing,
      paymentMethods,
      quizzes,
      quizResults,
      certificates,
      about: siteContent.about,
      testimonials,
      lastBackupAt: siteContent.last_backup_at,
    });
  });

  // -------------------- Pricing & Payment Methods Management (Admin & Teacher) --------------------
  app.post('/api/admin/pricing', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const { course_id, name, hours, price_yer, description, is_active } = req.body as {
      course_id?: string | number | null;
      name?: string;
      hours?: number | string;
      price_yer?: number | string;
      description?: string;
      is_active?: boolean;
    };
    if (!course_id) {
      return res.status(400).json({ error: 'يرجى اختيار الدورة المرتبطة بالباقة' });
    }
    if (!name?.trim()) {
      return res.status(400).json({ error: 'يرجى اختيار أو إدخال نوع الباقة' });
    }
    const numericHours = Number(hours);
    if (!Number.isFinite(numericHours) || numericHours < 1) {
      return res.status(400).json({ error: 'يرجى إدخال عدد ساعات صحيح' });
    }
    const numericPrice = Number(price_yer);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ error: 'يرجى إدخال سعر صحيح بالريال اليمني' });
    }

    try {
      const created = await createPricingPackage({
        course_id: String(course_id),
        name: name.trim(),
        hours: Math.round(numericHours),
        price_yer: numericPrice,
        description: description?.trim() || null,
        is_active: is_active !== false,
      });
      return res.json({ pricing: created, message: 'تم الحفظ بنجاح' });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حفظ الباقة',
      });
    }
  });

  app.patch('/api/admin/pricing/:id', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const body = req.body as Record<string, unknown>;
    const updates: Partial<{
      course_id: string | null;
      name: string;
      hours: number;
      price_yer: number;
      description: string | null;
      is_active: boolean;
    }> = {};
    if ('course_id' in body && body.course_id) {
      updates.course_id = String(body.course_id);
    }
    if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
    if ('hours' in body) {
      const h = Number(body.hours);
      if (!Number.isFinite(h) || h < 1) {
        return res.status(400).json({ error: 'عدد الساعات غير صالح' });
      }
      updates.hours = Math.round(h);
    }
    if ('price_yer' in body) {
      const p = Number(body.price_yer);
      if (!Number.isFinite(p) || p < 0) {
        return res.status(400).json({ error: 'سعر الباقة غير صالح' });
      }
      updates.price_yer = p;
    }
    if ('description' in body) {
      updates.description = typeof body.description === 'string' ? body.description.trim() : null;
    }
    if ('is_active' in body) {
      updates.is_active = Boolean(body.is_active);
    }

    try {
      const updated = await updatePricingPackage(req.params.id, updates);
      if (!updated) {
        return res.status(404).json({ error: 'الباقة غير موجودة' });
      }
      return res.json({ pricing: updated, message: 'تم الحفظ بنجاح' });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تعديل الباقة',
      });
    }
  });

  app.delete('/api/admin/pricing/:id', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    try {
      await deletePricingPackage(req.params.id);
      return res.json({ deleted: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حذف الباقة',
      });
    }
  });

  app.post('/api/admin/payment-methods', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const { wallet_name, account_number, account_holder, is_active } = req.body as {
      wallet_name?: string;
      account_number?: string;
      account_holder?: string;
      is_active?: boolean;
    };
    if (!wallet_name?.trim() || !account_number?.trim() || !account_holder?.trim()) {
      return res.status(400).json({
        error: 'يرجى تعبئة اسم المحفظة ورقم المحفظة/الحساب واسم صاحب الحساب',
      });
    }

    try {
      const created = await createPaymentMethod({
        wallet_name: wallet_name.trim(),
        account_number: account_number.trim(),
        account_holder: account_holder.trim(),
        is_active: is_active !== false,
      });
      return res.json({ paymentMethod: created, message: 'تم الحفظ بنجاح' });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حفظ المحفظة',
      });
    }
  });

  app.patch('/api/admin/payment-methods/:id', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const body = req.body as Record<string, unknown>;
    const updates: Partial<{
      wallet_name: string;
      account_number: string;
      account_holder: string;
      is_active: boolean;
    }> = {};
    if (typeof body.wallet_name === 'string' && body.wallet_name.trim()) {
      updates.wallet_name = body.wallet_name.trim();
    }
    if (typeof body.account_number === 'string' && body.account_number.trim()) {
      updates.account_number = body.account_number.trim();
    }
    if (typeof body.account_holder === 'string' && body.account_holder.trim()) {
      updates.account_holder = body.account_holder.trim();
    }
    if ('is_active' in body) {
      updates.is_active = Boolean(body.is_active);
    }

    try {
      const updated = await updatePaymentMethod(req.params.id, updates);
      if (!updated) {
        return res.status(404).json({ error: 'طريقة الدفع غير موجودة' });
      }
      return res.json({ paymentMethod: updated, message: 'تم الحفظ بنجاح' });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تعديل المحفظة',
      });
    }
  });

  app.delete('/api/admin/payment-methods/:id', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    try {
      await deletePaymentMethod(req.params.id);
      return res.json({ deleted: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حذف المحفظة',
      });
    }
  });

  // -------------------- Teachers Management (Main Admin ONLY) --------------------
  app.post('/api/admin/teachers', async (req, res) => {
    const actor = verifyPanelRequest(req);
    if (!actor || actor.role !== 'admin') {
      return res.status(403).json({ error: 'هذه الصلاحية متاحة للمدير الرئيسي فقط' });
    }

    const { full_name, username, password, confirm_password } = req.body as {
      full_name?: string;
      username?: string;
      password?: string;
      confirm_password?: string;
    };

    if (!full_name?.trim() || !username?.trim() || !password) {
      return res.status(400).json({
        error: 'يرجى تعبئة اسم الأستاذة واسم المستخدم وكلمة المرور',
      });
    }
    if (password !== confirm_password) {
      return res.status(400).json({ error: 'كلمة المرور غير متطابقة' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 4 أحرف على الأقل' });
    }

    const cleanUsername = username.trim();
    if (await isUsernameTaken(cleanUsername)) {
      return res.status(409).json({ error: 'اسم المستخدم مستخدم مسبقاً' });
    }

    const { data, error } = await supabase
      .from('teachers')
      .insert({
        full_name: full_name.trim(),
        username: cleanUsername,
        password: hashPassword(password),
      })
      .select('id, username, full_name, created_at')
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.json({ teacher: data });
  });

  app.patch('/api/admin/teachers/:id', async (req, res) => {
    const actor = verifyPanelRequest(req);
    if (!actor || actor.role !== 'admin') {
      return res.status(403).json({ error: 'هذه الصلاحية متاحة للمدير الرئيسي فقط' });
    }

    const teacherId = req.params.id;
    const { full_name, username, password, confirm_password } = req.body as {
      full_name?: string;
      username?: string;
      password?: string;
      confirm_password?: string;
    };

    const updates: Record<string, string> = {};
    if (full_name?.trim()) updates.full_name = full_name.trim();
    if (username?.trim()) {
      const clean = username.trim();
      if (await isUsernameTaken(clean, 'teachers', teacherId)) {
        return res.status(409).json({ error: 'اسم المستخدم مستخدم مسبقاً' });
      }
      updates.username = clean;
    }
    if (password && password.length > 0) {
      if (password !== confirm_password) {
        return res.status(400).json({ error: 'كلمة المرور غير متطابقة' });
      }
      if (password.length < 4) {
        return res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 4 أحرف على الأقل' });
      }
      updates.password = hashPassword(password);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'لا توجد تعديلات لحفظها' });
    }

    const { data, error } = await supabase
      .from('teachers')
      .update(updates)
      .eq('id', teacherId)
      .select('id, username, full_name, created_at')
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.json({ teacher: data });
  });

  app.delete('/api/admin/teachers/:id', async (req, res) => {
    const actor = verifyPanelRequest(req);
    if (!actor || actor.role !== 'admin') {
      return res.status(403).json({ error: 'هذه الصلاحية متاحة للمدير الرئيسي فقط' });
    }
    const { error } = await supabase.from('teachers').delete().eq('id', req.params.id);
    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.json({ deleted: true });
  });

  // -------------------- Courses, Lessons & Enrollments (Admin & Teacher = 100% Equal Permissions) --------------------
  app.post('/api/admin/courses', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const {
      title,
      description,
      duration_hours,
      price,
      level,
      trainer_name,
      category,
      is_active,
    } = req.body as {
      title?: string;
      description?: string;
      duration_hours?: number | string;
      price?: number | string | null;
      level?: string;
      trainer_name?: string;
      category?: string;
      is_active?: boolean;
    };

    if (!title?.trim()) {
      return res.status(400).json({ error: 'اسم الكورس مطلوب' });
    }

    const parsedHours = Number(duration_hours) || 10;
    const parsedPrice =
      price === '' || price === null || price === undefined ? null : Number(price);

    const { data, error } = await supabase
      .from('courses')
      .insert({
        title: title.trim(),
        description: description?.trim() || '',
        duration_hours: parsedHours,
        price: Number.isFinite(parsedPrice as number) ? parsedPrice : null,
        level: level || 'مبتدئ',
        trainer_name: trainer_name?.trim() || 'فريق ارتقاء تك',
        category: category?.trim() || 'الذكاء الاصطناعي',
        is_active: is_active !== false,
      })
      .select('*')
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.json({ course: data });
  });

  app.patch('/api/admin/courses/:id', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const courseId = req.params.id;
    const body = req.body as Record<string, unknown>;
    const allowed: Record<string, unknown> = {};
    for (const key of [
      'title',
      'description',
      'duration_hours',
      'price',
      'level',
      'trainer_name',
      'category',
      'is_active',
    ]) {
      if (key in body) {
        allowed[key] = body[key];
      }
    }

    const { data, error } = await supabase
      .from('courses')
      .update(allowed)
      .eq('id', courseId)
      .select('*')
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.json({ course: data });
  });

  app.delete('/api/admin/courses/:id', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const { error } = await supabase.from('courses').delete().eq('id', req.params.id);
    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.json({ deleted: true });
  });

  app.post('/api/admin/lessons', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const {
      course_id,
      title,
      lesson_number,
      youtube_url,
      trainer_name,
      duration,
      is_free_preview,
    } = req.body as {
      course_id?: string | number;
      title?: string;
      lesson_number?: number | string;
      youtube_url?: string;
      trainer_name?: string;
      duration?: string;
      is_free_preview?: boolean;
    };

    if (!course_id || !title?.trim() || !youtube_url?.trim() || !trainer_name?.trim()) {
      return res.status(400).json({
        error: 'يرجى تعبئة اسم الكورس وعنوان الدرس ورقم الدرس ورابط الفيديو واسم المدرب',
      });
    }

    const videoId = extractYouTubeVideoId(youtube_url.trim());
    if (!videoId) {
      return res.status(400).json({
        error: 'رابط YouTube غير صالح. يرجى إدخال رابط YouTube صحيح من YouTube Studio.',
      });
    }

    const parsedNum = Number(lesson_number) || 1;
    const { data, error } = await supabase
      .from('lessons')
      .insert({
        course_id,
        title: title.trim(),
        lesson_number: parsedNum,
        youtube_url: youtube_url.trim(),
        trainer_name: trainer_name.trim(),
        duration: duration?.trim() || null,
        is_free_preview: Boolean(is_free_preview),
      })
      .select('*')
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.json({ lesson: data });
  });

  app.patch('/api/admin/lessons/:id', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const body = req.body as Record<string, unknown>;
    const allowed: Record<string, unknown> = {};
    for (const key of [
      'course_id',
      'title',
      'lesson_number',
      'youtube_url',
      'trainer_name',
      'duration',
      'is_free_preview',
    ]) {
      if (key in body) allowed[key] = body[key];
    }
    if (typeof allowed.youtube_url === 'string' && !extractYouTubeVideoId(allowed.youtube_url)) {
      return res.status(400).json({ error: 'رابط YouTube غير صالح' });
    }

    const { data, error } = await supabase
      .from('lessons')
      .update(allowed)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.json({ lesson: data });
  });

  app.delete('/api/admin/lessons/:id', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const { error } = await supabase.from('lessons').delete().eq('id', req.params.id);
    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.json({ deleted: true });
  });

  app.patch('/api/admin/enrollments/:id', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const { status, extend_days } = req.body as { status?: string; extend_days?: number };
    if (!status || !['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'حالة الاشتراك غير صالحة' });
    }

    const { data, error } = await supabase
      .from('enrollments')
      .update({ status })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const metaMap = await getEnrollmentPaymentMetaMap();
    const existingMeta = metaMap[String(req.params.id)] || {};
    if (status === 'approved') {
      const now = new Date();
      const days =
        typeof extend_days === 'number' && Number.isFinite(extend_days) && extend_days > 0
          ? extend_days
          : resolvePackageDurationDays(existingMeta.pricing_name || data.pricing_name);
      const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
      await saveEnrollmentPaymentMeta(req.params.id, {
        approved_at: now.toISOString(),
        expires_at: expiresAt,
      });
    }

    return res.json({ enrollment: data });
  });

  // Save or update 3-question quiz for a lesson (Admin & Amani equal 100% access)
  app.put('/api/admin/lessons/:lessonId/quiz', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const lessonId = req.params.lessonId;
    const questions = Array.isArray(req.body?.questions)
      ? (req.body.questions as StoredQuizQuestion[])
      : [];

    if (questions.length !== 3) {
      return res.status(400).json({ error: 'يجب إضافة 3 أسئلة اختيار من متعدد بالضبط لكل درس' });
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question?.trim()) {
        return res.status(400).json({ error: `يرجى كتابة نص السؤال رقم ${i + 1}` });
      }
      if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((o) => !String(o || '').trim())) {
        return res.status(400).json({ error: `يرجى كتابة 4 اختيارات كاملة للسؤال رقم ${i + 1}` });
      }
    }

    try {
      const saved = await saveLessonQuiz(lessonId, questions);
      return res.json({ quiz: saved, message: 'تم الحفظ بنجاح' });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حفظ الاختبار',
      });
    }
  });

  // Add or edit a single quiz question for any lesson from the dedicated Admin Quizzes tab
  app.post('/api/admin/quizzes', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const { lesson_id, id, question, options, correct_index } = req.body as {
      lesson_id?: string | number;
      id?: string;
      question?: string;
      options?: [string, string, string, string];
      correct_index?: number;
    };

    if (!lesson_id) {
      return res.status(400).json({ error: 'يرجى اختيار الدرس' });
    }
    if (!question?.trim()) {
      return res.status(400).json({ error: 'يرجى كتابة نص السؤال' });
    }
    if (
      !Array.isArray(options) ||
      options.length !== 4 ||
      options.some((o) => !String(o || '').trim())
    ) {
      return res.status(400).json({ error: 'يرجى تعبئة جميع الاختيارات الأربعة' });
    }

    try {
      const saved = await upsertQuizQuestion(lesson_id, {
        id,
        question: question.trim(),
        options: [
          options[0].trim(),
          options[1].trim(),
          options[2].trim(),
          options[3].trim(),
        ],
        correct_index: Math.min(3, Math.max(0, Number(correct_index) || 0)),
      });
      return res.json({ quiz: saved, message: 'تم حفظ الاختبار بنجاح' });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حفظ الاختبار',
      });
    }
  });

  // Delete a specific question from a lesson quiz
  app.delete('/api/admin/quizzes/:lessonId/:questionId', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    try {
      const updated = await deleteQuizQuestion(req.params.lessonId, req.params.questionId);
      return res.json({ quiz: updated, deleted: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حذف السؤال',
      });
    }
  });

  // Delete an entire lesson quiz
  app.delete('/api/admin/lessons/:lessonId/quiz', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    try {
      await deleteQuizQuestion(req.params.lessonId);
      return res.json({ deleted: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حذف الاختبار',
      });
    }
  });

  // Update About الأستاذة Amani & 3 Student Testimonials
  app.patch('/api/admin/site-content', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    const { about, testimonials } = req.body as {
      about?: { title: string; subtitle: string; bio: string };
      testimonials?: Array<{ id: string; student_name: string; quote: string; rating: number }>;
    };

    try {
      const savedAbout = about ? await saveAboutContent(about) : (await getSiteContent()).about;
      const savedTestimonials = Array.isArray(testimonials)
        ? await saveTestimonials(testimonials)
        : await getTestimonials();
      return res.json({
        about: savedAbout,
        testimonials: savedTestimonials,
        message: 'تم الحفظ بنجاح',
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حفظ المحتوى',
      });
    }
  });

  // Full Platform Backup export + record timestamp in Supabase
  app.get('/api/admin/backup', async (req, res) => {
    if (!verifyPanelRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    try {
      const [
        coursesRes,
        lessonsRes,
        studentsRes,
        enrollmentsRes,
        teachersRes,
        pricing,
        paymentMethods,
        enrollmentMeta,
        quizzes,
        quizResults,
        lessonProgress,
        certificates,
        siteContent,
        testimonials,
      ] = await Promise.all([
        supabase.from('courses').select('*'),
        supabase.from('lessons').select('*'),
        supabase.from('students').select('id, full_name, whatsapp, email, created_at'),
        supabase.from('enrollments').select('*'),
        supabase.from('teachers').select('id, username, full_name, created_at'),
        listPricingPackages(false),
        listPaymentMethods(false),
        getEnrollmentPaymentMetaMap(),
        getAllLessonQuizzes(),
        listQuizResults(),
        listAllStudentLessonProgress(),
        listAllCertificates(),
        getSiteContent(),
        getTestimonials(),
      ]);

      const lastBackupAt = await recordLastBackupTimestamp();
      const backup = {
        platform: 'منصة ارتقاء تك — Irtiqa Tech',
        exported_at: lastBackupAt,
        courses: (coursesRes.data || []).filter((c) => c.category !== INTERNAL_STORE_CATEGORY),
        lessons: lessonsRes.data || [],
        students: studentsRes.data || [],
        enrollments: (enrollmentsRes.data || []).map((e) => ({
          ...(enrollmentMeta[String(e.id)] || {}),
          ...e,
        })),
        teachers: teachersRes.data || [],
        pricing,
        payment_methods: paymentMethods,
        quizzes,
        quiz_results: quizResults,
        student_lesson_progress: lessonProgress,
        certificates,
        about: siteContent.about,
        testimonials,
      };

      return res.json({ backup, lastBackupAt });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر إنشاء النسخة الاحتياطية',
      });
    }
  });

  // -------------------- AI Chat Agent Route (Strictly from Supabase) --------------------
  app.post('/api/chat', async (req, res) => {
    const { message, history } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    };

    if (!message?.trim()) {
      return res.status(400).json({ error: 'الرسالة مطلوبة' });
    }

    try {
      const { data: rawCourses, error: coursesErr } = await supabase
        .from('courses')
        .select('id, title, description, duration_hours, price, level, trainer_name, category, is_active, created_at')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      const courses = (rawCourses || []).filter(
        (c) => c.category !== INTERNAL_STORE_CATEGORY
      );
      const dbNeedsGrant = isPermissionDeniedError(coursesErr);

      const [{ data: lessons }, pricingRows] = await Promise.all([
        supabase
          .from('lessons')
          .select('course_id, lesson_number, title, trainer_name, duration')
          .order('lesson_number', { ascending: true }),
        listPricingPackages(true),
      ]);

      const courseTitleMap = new Map(courses.map((c) => [String(c.id), c.title]));
      const pricingContext = pricingRows.map((p) => ({
        course_title: p.course_id ? courseTitleMap.get(String(p.course_id)) || null : null,
        name: p.name,
        hours: p.hours,
        price_yer: p.price_yer,
        description: p.description,
      }));

      const lessonsByCourse = new Map<string, ChatContextCourse['lessons']>();
      for (const l of lessons || []) {
        const key = String(l.course_id);
        if (!lessonsByCourse.has(key)) lessonsByCourse.set(key, []);
        lessonsByCourse.get(key)!.push({
          lesson_number: l.lesson_number,
          title: l.title,
          trainer_name: l.trainer_name,
          duration: l.duration,
        });
      }

      const coursesContext: ChatContextCourse[] = courses.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        duration_hours: c.duration_hours,
        price: c.price,
        level: c.level,
        trainer_name: c.trainer_name,
        category: c.category,
        created_at: c.created_at,
        lessons: lessonsByCourse.get(String(c.id)) || [],
      }));

      const reply = await askIrtiqaAgent(
        message.trim(),
        Array.isArray(history) ? history : [],
        coursesContext,
        dbNeedsGrant,
        pricingContext
      );

      return res.json({ reply });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالوكيل الذكي';
      return res.status(500).json({
        error: msg,
        reply: 'عذراً، تعذر الرد حالياً. يرجى المحاولة بعد قليل أو التواصل معنا على واتساب +967774907728.',
      });
    }
  });

  return app;
}
