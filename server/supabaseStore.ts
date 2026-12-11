import crypto from 'node:crypto';
import { supabase, isSchemaMissingError, ensureSchemaAutoProvisioned } from './supabase.ts';

export const INTERNAL_STORE_CATEGORY = '__irtiqa_system_store__';
const PRICING_STORE_TITLE = '__irtiqa_pricing_store__';
const WALLETS_STORE_TITLE = '__irtiqa_wallets_store__';
const ENROLLMENT_META_STORE_TITLE = '__irtiqa_enrollment_meta_store__';

export interface StoredPricingRow {
  id: string;
  course_id: string | null;
  name: string;
  hours: number;
  price_yer: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface StoredWalletRow {
  id: string;
  wallet_name: string;
  account_number: string;
  account_holder: string;
  is_active: boolean;
  created_at: string;
}

export interface StoredEnrollmentMeta {
  pricing_id?: string | null;
  pricing_name?: string | null;
  pricing_hours?: number | null;
  pricing_amount_yer?: number | null;
  payment_method_id?: string | null;
  payment_method_name?: string | null;
  payment_reference?: string | null;
  receipt_image?: string | null;
  approved_at?: string | null;
  expires_at?: string | null;
}

const QUIZZES_STORE_TITLE = '__irtiqa_quizzes_store__';
const QUIZ_RESULTS_STORE_TITLE = '__irtiqa_quiz_results_store__';
const PROGRESS_STORE_TITLE = '__irtiqa_progress_store__';
const CERTIFICATES_STORE_TITLE = '__irtiqa_certificates_store__';
const TESTIMONIALS_STORE_TITLE = '__irtiqa_testimonials_store__';
const SITE_CONTENT_STORE_TITLE = '__irtiqa_site_content_store__';

export interface StoredQuizResult {
  id: string;
  student_id: string;
  course_id: string;
  lesson_id: string;
  score: number;
  total: number;
  passed: boolean;
  created_at: string;
}

export interface StoredQuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correct_index: number;
}

export interface StoredLessonProgressEntry {
  student_id: string;
  course_id: string;
  lesson_id: string;
  completed: boolean;
  quiz_score: number | null;
  quiz_total: number | null;
  quiz_passed: boolean;
  updated_at: string;
}

export interface StoredCertificate {
  certificate_number: string;
  student_id: string;
  student_name: string;
  course_id: string;
  course_title: string;
  hours: number;
  completion_date: string;
  signed_by: string;
}

export interface StoredTestimonial {
  id: string;
  student_name: string;
  quote: string;
  rating: number;
}

export interface StoredAboutContent {
  title: string;
  subtitle: string;
  bio: string;
}

const DEFAULT_ABOUT_CONTENT: StoredAboutContent = {
  title: 'من نحن — بإشراف الأستاذة Amani',
  subtitle: 'مؤسسة ومشرفة المسارات التدريبية في منصة ارتقاء تك',
  bio: 'تقود الأستاذة Amani رؤية منصة ارتقاء تك لبناء جيل عربي متمكن من أدوات الذكاء الاصطناعي التوليدي وهندسة الأوامر وتطوير التطبيقات الحديثة. تجمع بين المنهجية الأكاديمية الدقيقة والتطبيق العملي المباشر عبر YouTube Studio، مع متابعة مستمرة لمستوى كل متدرب من الصفر حتى الاحتراف.',
};

const DEFAULT_TESTIMONIALS: StoredTestimonial[] = [
  {
    id: 't-1',
    student_name: 'سارة المقطري',
    quote:
      'بدأت من الصفر في دورة أساسيات الذكاء الاصطناعي، وبفضل الشرح العملي والاختبارات بعد كل درس أصبحت أستخدم هندسة الأوامر يومياً في عملي بثقة.',
    rating: 5,
  },
  {
    id: 't-2',
    student_name: 'محمد الحداد',
    quote:
      'أسلوب الأستاذة Amani واضح ومنظم جداً، وتنظيم الباقات حسب الساعات سهّل عليّ اختيار المسار المناسب وبناء أول موقع ويب لي بالذكاء الاصطناعي.',
    rating: 5,
  },
  {
    id: 't-3',
    student_name: 'نور الهدى علي',
    quote:
      'أكثر ما أعجبني في المنصة هو وضوح خطة التقدم والشهادة المعتمدة بعد الإتمام، بالإضافة لسرعة الدعم والتواصل المباشر.',
    rating: 5,
  },
];

async function readInternalStore<T>(title: string, fallback: T): Promise<T> {
  const { data } = await supabase
    .from('courses')
    .select('id, description')
    .eq('category', INTERNAL_STORE_CATEGORY)
    .eq('title', title)
    .limit(1)
    .maybeSingle();

  if (!data?.description) return fallback;
  try {
    return JSON.parse(data.description) as T;
  } catch {
    return fallback;
  }
}

async function writeInternalStore<T>(title: string, payload: T): Promise<void> {
  const serialized = JSON.stringify(payload);
  const { data: existing } = await supabase
    .from('courses')
    .select('id')
    .eq('category', INTERNAL_STORE_CATEGORY)
    .eq('title', title)
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from('courses')
      .update({ description: serialized })
      .eq('id', existing.id);
    if (error) throw new Error(error.message);
    return;
  }

  const { error } = await supabase.from('courses').insert({
    title,
    description: serialized,
    duration_hours: 1,
    price: 0,
    level: 'مبتدئ',
    trainer_name: 'system',
    category: INTERNAL_STORE_CATEGORY,
    is_active: false,
  });
  if (error) throw new Error(error.message);
}

// -------------------- Pricing Packages --------------------

export async function listPricingPackages(activeOnly = false): Promise<StoredPricingRow[]> {
  let query = supabase
    .from('pricing')
    .select('*')
    .order('price_yer', { ascending: true });
  if (activeOnly) {
    query = query.eq('is_active', true);
  }
  const { data, error } = await query;

  if (!error) {
    const rows = (data || []).map((r) => ({
      id: String(r.id),
      course_id: r.course_id ? String(r.course_id) : null,
      name: String(r.name || ''),
      hours: Number(r.hours) || 0,
      price_yer: Number(r.price_yer) || 0,
      description: r.description ?? null,
      is_active: r.is_active !== false,
      created_at: String(r.created_at || new Date().toISOString()),
    }));
    return rows;
  }

  if (!isSchemaMissingError(error)) {
    throw new Error(error.message);
  }

  const stored = await readInternalStore<StoredPricingRow[]>(PRICING_STORE_TITLE, []);
  const filtered = activeOnly ? stored.filter((r) => r.is_active !== false) : stored;
  return [...filtered].sort((a, b) => Number(a.price_yer) - Number(b.price_yer));
}

export async function findPricingById(id: string | number): Promise<StoredPricingRow | null> {
  const all = await listPricingPackages(false);
  return all.find((p) => String(p.id) === String(id)) || null;
}

export async function createPricingPackage(input: {
  course_id: string | null;
  name: string;
  hours: number;
  price_yer: number;
  description: string | null;
  is_active: boolean;
}): Promise<StoredPricingRow> {
  const { data, error } = await supabase
    .from('pricing')
    .insert({
      course_id: input.course_id,
      name: input.name,
      hours: input.hours,
      price_yer: input.price_yer,
      description: input.description,
      is_active: input.is_active,
    })
    .select('*')
    .single();

  if (!error && data) {
    return {
      id: String(data.id),
      course_id: data.course_id ? String(data.course_id) : null,
      name: String(data.name),
      hours: Number(data.hours) || 0,
      price_yer: Number(data.price_yer) || 0,
      description: data.description ?? null,
      is_active: data.is_active !== false,
      created_at: String(data.created_at),
    };
  }

  if (error && !isSchemaMissingError(error)) {
    throw new Error(error.message);
  }

  const list = await readInternalStore<StoredPricingRow[]>(PRICING_STORE_TITLE, []);
  const created: StoredPricingRow = {
    id: crypto.randomUUID(),
    course_id: input.course_id,
    name: input.name,
    hours: input.hours,
    price_yer: input.price_yer,
    description: input.description,
    is_active: input.is_active,
    created_at: new Date().toISOString(),
  };
  list.push(created);
  await writeInternalStore(PRICING_STORE_TITLE, list);
  return created;
}

export async function updatePricingPackage(
  id: string,
  updates: Partial<{
    course_id: string | null;
    name: string;
    hours: number;
    price_yer: number;
    description: string | null;
    is_active: boolean;
  }>
): Promise<StoredPricingRow | null> {
  const { data, error } = await supabase
    .from('pricing')
    .update(updates)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (!error && data) {
    return {
      id: String(data.id),
      course_id: data.course_id ? String(data.course_id) : null,
      name: String(data.name),
      hours: Number(data.hours) || 0,
      price_yer: Number(data.price_yer) || 0,
      description: data.description ?? null,
      is_active: data.is_active !== false,
      created_at: String(data.created_at),
    };
  }

  if (error && !isSchemaMissingError(error)) {
    throw new Error(error.message);
  }

  const list = await readInternalStore<StoredPricingRow[]>(PRICING_STORE_TITLE, []);
  const idx = list.findIndex((p) => String(p.id) === String(id));
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...updates };
  await writeInternalStore(PRICING_STORE_TITLE, list);
  return list[idx];
}

export async function deletePricingPackage(id: string): Promise<void> {
  const { error } = await supabase.from('pricing').delete().eq('id', id);
  if (!error) return;
  if (!isSchemaMissingError(error)) {
    throw new Error(error.message);
  }
  const list = await readInternalStore<StoredPricingRow[]>(PRICING_STORE_TITLE, []);
  const next = list.filter((p) => String(p.id) !== String(id));
  await writeInternalStore(PRICING_STORE_TITLE, next);
}

// -------------------- Payment Methods (Wallets) --------------------

export async function listPaymentMethods(activeOnly = false): Promise<StoredWalletRow[]> {
  let query = supabase
    .from('payment_methods')
    .select('*')
    .order('created_at', { ascending: true });
  if (activeOnly) {
    query = query.eq('is_active', true);
  }
  const { data, error } = await query;

  if (!error) {
    return (data || []).map((r) => ({
      id: String(r.id),
      wallet_name: String(r.wallet_name || ''),
      account_number: String(r.account_number || ''),
      account_holder: String(r.account_holder || ''),
      is_active: r.is_active !== false,
      created_at: String(r.created_at || new Date().toISOString()),
    }));
  }

  if (!isSchemaMissingError(error)) {
    throw new Error(error.message);
  }

  const stored = await readInternalStore<StoredWalletRow[]>(WALLETS_STORE_TITLE, []);
  return activeOnly ? stored.filter((w) => w.is_active !== false) : stored;
}

export async function findPaymentMethodById(
  id: string | number
): Promise<StoredWalletRow | null> {
  const all = await listPaymentMethods(false);
  return all.find((w) => String(w.id) === String(id)) || null;
}

export async function createPaymentMethod(input: {
  wallet_name: string;
  account_number: string;
  account_holder: string;
  is_active: boolean;
}): Promise<StoredWalletRow> {
  const { data, error } = await supabase
    .from('payment_methods')
    .insert(input)
    .select('*')
    .single();

  if (!error && data) {
    return {
      id: String(data.id),
      wallet_name: String(data.wallet_name),
      account_number: String(data.account_number),
      account_holder: String(data.account_holder),
      is_active: data.is_active !== false,
      created_at: String(data.created_at),
    };
  }

  if (error && !isSchemaMissingError(error)) {
    throw new Error(error.message);
  }

  const list = await readInternalStore<StoredWalletRow[]>(WALLETS_STORE_TITLE, []);
  const created: StoredWalletRow = {
    id: crypto.randomUUID(),
    ...input,
    created_at: new Date().toISOString(),
  };
  list.push(created);
  await writeInternalStore(WALLETS_STORE_TITLE, list);
  return created;
}

export async function updatePaymentMethod(
  id: string,
  updates: Partial<{
    wallet_name: string;
    account_number: string;
    account_holder: string;
    is_active: boolean;
  }>
): Promise<StoredWalletRow | null> {
  const { data, error } = await supabase
    .from('payment_methods')
    .update(updates)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (!error && data) {
    return {
      id: String(data.id),
      wallet_name: String(data.wallet_name),
      account_number: String(data.account_number),
      account_holder: String(data.account_holder),
      is_active: data.is_active !== false,
      created_at: String(data.created_at),
    };
  }

  if (error && !isSchemaMissingError(error)) {
    throw new Error(error.message);
  }

  const list = await readInternalStore<StoredWalletRow[]>(WALLETS_STORE_TITLE, []);
  const idx = list.findIndex((w) => String(w.id) === String(id));
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...updates };
  await writeInternalStore(WALLETS_STORE_TITLE, list);
  return list[idx];
}

export async function deletePaymentMethod(id: string): Promise<void> {
  const { error } = await supabase.from('payment_methods').delete().eq('id', id);
  if (!error) return;
  if (!isSchemaMissingError(error)) {
    throw new Error(error.message);
  }
  const list = await readInternalStore<StoredWalletRow[]>(WALLETS_STORE_TITLE, []);
  const next = list.filter((w) => String(w.id) !== String(id));
  await writeInternalStore(WALLETS_STORE_TITLE, next);
}

// -------------------- Enrollment Payment & Expiry Metadata --------------------

export async function saveEnrollmentPaymentMeta(
  enrollmentId: string | number,
  meta: StoredEnrollmentMeta
): Promise<void> {
  const map = await readInternalStore<Record<string, StoredEnrollmentMeta>>(
    ENROLLMENT_META_STORE_TITLE,
    {}
  );
  map[String(enrollmentId)] = {
    ...(map[String(enrollmentId)] || {}),
    ...meta,
  };
  await writeInternalStore(ENROLLMENT_META_STORE_TITLE, map);
}

export async function getEnrollmentPaymentMetaMap(): Promise<
  Record<string, StoredEnrollmentMeta>
> {
  return readInternalStore<Record<string, StoredEnrollmentMeta>>(
    ENROLLMENT_META_STORE_TITLE,
    {}
  );
}

// -------------------- Lesson Quizzes (3 MCQs per Lesson) --------------------

export async function getAllLessonQuizzes(): Promise<Record<string, StoredQuizQuestion[]>> {
  const { data, error } = await supabase.from('lesson_quizzes').select('*');
  if (!error && Array.isArray(data)) {
    const out: Record<string, StoredQuizQuestion[]> = {};
    for (const row of data) {
      if (row.lesson_id && Array.isArray(row.questions)) {
        out[String(row.lesson_id)] = row.questions as StoredQuizQuestion[];
      }
    }
    return out;
  }
  if (error && !isSchemaMissingError(error)) {
    throw new Error(error.message);
  }
  return readInternalStore<Record<string, StoredQuizQuestion[]>>(QUIZZES_STORE_TITLE, {});
}

export async function getLessonQuiz(lessonId: string | number): Promise<StoredQuizQuestion[]> {
  const all = await getAllLessonQuizzes();
  return all[String(lessonId)] || [];
}

export async function saveLessonQuiz(
  lessonId: string | number,
  questions: StoredQuizQuestion[]
): Promise<StoredQuizQuestion[]> {
  const cleanQuestions: StoredQuizQuestion[] = questions.slice(0, 10).map((q, idx) => ({
    id: q.id || `q-${idx + 1}`,
    question: String(q.question || '').trim(),
    options: [
      String(q.options?.[0] || '').trim(),
      String(q.options?.[1] || '').trim(),
      String(q.options?.[2] || '').trim(),
      String(q.options?.[3] || '').trim(),
    ],
    correct_index: Math.min(3, Math.max(0, Number(q.correct_index) || 0)),
  }));

  const { data: existing, error: selErr } = await supabase
    .from('lesson_quizzes')
    .select('id')
    .eq('lesson_id', String(lessonId))
    .maybeSingle();

  if (!selErr) {
    if (cleanQuestions.length === 0) {
      if (existing?.id) {
        await supabase.from('lesson_quizzes').delete().eq('id', existing.id);
      }
      return [];
    }
    if (existing?.id) {
      const { error } = await supabase
        .from('lesson_quizzes')
        .update({
          questions: cleanQuestions,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);
      if (!error) return cleanQuestions;
    } else {
      const { error } = await supabase.from('lesson_quizzes').insert({
        lesson_id: String(lessonId),
        questions: cleanQuestions,
      });
      if (!error) return cleanQuestions;
    }
  } else if (!isSchemaMissingError(selErr)) {
    throw new Error(selErr.message);
  }

  const all = await readInternalStore<Record<string, StoredQuizQuestion[]>>(
    QUIZZES_STORE_TITLE,
    {}
  );
  if (cleanQuestions.length === 0) {
    delete all[String(lessonId)];
  } else {
    all[String(lessonId)] = cleanQuestions;
  }
  await writeInternalStore(QUIZZES_STORE_TITLE, all);
  return cleanQuestions;
}

export async function upsertQuizQuestion(
  lessonId: string | number,
  input: {
    id?: string;
    question: string;
    options: [string, string, string, string];
    correct_index: number;
  }
): Promise<StoredQuizQuestion[]> {
  const existing = await getLessonQuiz(lessonId);
  const nextItem: StoredQuizQuestion = {
    id: input.id?.trim() || `q-${crypto.randomUUID().slice(0, 8)}`,
    question: String(input.question || '').trim(),
    options: [
      String(input.options?.[0] || '').trim(),
      String(input.options?.[1] || '').trim(),
      String(input.options?.[2] || '').trim(),
      String(input.options?.[3] || '').trim(),
    ],
    correct_index: Math.min(3, Math.max(0, Number(input.correct_index) || 0)),
  };

  const idx = existing.findIndex((q) => q.id === nextItem.id);
  const nextList =
    idx >= 0
      ? existing.map((q, i) => (i === idx ? nextItem : q))
      : [...existing, nextItem];

  return saveLessonQuiz(lessonId, nextList);
}

export async function deleteQuizQuestion(
  lessonId: string | number,
  questionId?: string
): Promise<StoredQuizQuestion[]> {
  if (!questionId) {
    return saveLessonQuiz(lessonId, []);
  }
  const existing = await getLessonQuiz(lessonId);
  const nextList = existing.filter((q) => q.id !== questionId);
  return saveLessonQuiz(lessonId, nextList);
}

// -------------------- quiz_results Table Persistence (Auto-Create / Auto-Fallback) --------------------

export async function listQuizResults(): Promise<StoredQuizResult[]> {
  const { data, error } = await supabase
    .from('quiz_results')
    .select('*')
    .order('created_at', { ascending: false });

  if (!error && Array.isArray(data)) {
    return data.map((r) => ({
      id: String(r.id),
      student_id: String(r.student_id),
      course_id: String(r.course_id),
      lesson_id: String(r.lesson_id),
      score: Number(r.score) || 0,
      total: Number(r.total) || 3,
      passed: Boolean(r.passed),
      created_at: String(r.created_at || new Date().toISOString()),
    }));
  }
  if (error && !isSchemaMissingError(error)) {
    throw new Error(error.message);
  }
  return readInternalStore<StoredQuizResult[]>(QUIZ_RESULTS_STORE_TITLE, []);
}

export async function saveQuizResult(input: {
  student_id: string | number;
  course_id: string | number;
  lesson_id: string | number;
  score: number;
  total: number;
  passed: boolean;
}): Promise<StoredQuizResult> {
  const rowPayload = {
    student_id: String(input.student_id),
    course_id: String(input.course_id),
    lesson_id: String(input.lesson_id),
    score: Number(input.score) || 0,
    total: Number(input.total) || 3,
    passed: Boolean(input.passed),
  };

  let { data, error } = await supabase
    .from('quiz_results')
    .insert(rowPayload)
    .select('*')
    .single();

  if (error && isSchemaMissingError(error)) {
    await ensureSchemaAutoProvisioned();
    const retry = await supabase
      .from('quiz_results')
      .insert(rowPayload)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (!error && data) {
    return {
      id: String(data.id),
      student_id: String(data.student_id),
      course_id: String(data.course_id),
      lesson_id: String(data.lesson_id),
      score: Number(data.score) || 0,
      total: Number(data.total) || 3,
      passed: Boolean(data.passed),
      created_at: String(data.created_at || new Date().toISOString()),
    };
  }

  if (error && !isSchemaMissingError(error)) {
    throw new Error(error.message);
  }

  const created: StoredQuizResult = {
    id: crypto.randomUUID(),
    ...rowPayload,
    created_at: new Date().toISOString(),
  };
  const existing = await readInternalStore<StoredQuizResult[]>(QUIZ_RESULTS_STORE_TITLE, []);
  await writeInternalStore(QUIZ_RESULTS_STORE_TITLE, [created, ...existing]);
  return created;
}

// -------------------- Student Lesson Progress & Quiz Scores --------------------

export async function listAllStudentLessonProgress(): Promise<StoredLessonProgressEntry[]> {
  const { data, error } = await supabase.from('student_lesson_progress').select('*');
  if (!error && Array.isArray(data)) {
    return data.map((r) => ({
      student_id: String(r.student_id),
      course_id: String(r.course_id),
      lesson_id: String(r.lesson_id),
      completed: Boolean(r.completed),
      quiz_score: r.quiz_score !== null && r.quiz_score !== undefined ? Number(r.quiz_score) : null,
      quiz_total: r.quiz_total !== null && r.quiz_total !== undefined ? Number(r.quiz_total) : null,
      quiz_passed: Boolean(r.quiz_passed),
      updated_at: String(r.updated_at || new Date().toISOString()),
    }));
  }
  if (error && !isSchemaMissingError(error)) {
    throw new Error(error.message);
  }
  const map = await readInternalStore<Record<string, StoredLessonProgressEntry>>(
    PROGRESS_STORE_TITLE,
    {}
  );
  return Object.values(map);
}

export async function getStudentCourseProgressMap(
  studentId: string | number,
  courseId: string | number
): Promise<Record<string, StoredLessonProgressEntry>> {
  const all = await listAllStudentLessonProgress();
  const map: Record<string, StoredLessonProgressEntry> = {};
  for (const row of all) {
    if (
      String(row.student_id) === String(studentId) &&
      String(row.course_id) === String(courseId)
    ) {
      map[String(row.lesson_id)] = row;
    }
  }
  return map;
}

export async function upsertStudentLessonProgress(
  entry: Omit<StoredLessonProgressEntry, 'updated_at'>
): Promise<StoredLessonProgressEntry> {
  const now = new Date().toISOString();
  const payload: StoredLessonProgressEntry = { ...entry, updated_at: now };

  const { data: existing, error: selErr } = await supabase
    .from('student_lesson_progress')
    .select('id, completed, quiz_passed, quiz_score')
    .eq('student_id', entry.student_id)
    .eq('lesson_id', entry.lesson_id)
    .maybeSingle();

  if (!selErr) {
    const mergedCompleted = Boolean(existing?.completed) || entry.completed;
    const mergedPassed = Boolean(existing?.quiz_passed) || entry.quiz_passed;
    const mergedScore =
      entry.quiz_score !== null
        ? Math.max(Number(existing?.quiz_score ?? -1), entry.quiz_score)
        : existing?.quiz_score ?? null;

    if (existing?.id) {
      const { error: updErr } = await supabase
        .from('student_lesson_progress')
        .update({
          completed: mergedCompleted,
          quiz_passed: mergedPassed,
          quiz_score: mergedScore,
          quiz_total: entry.quiz_total,
          updated_at: now,
        })
        .eq('id', existing.id);
      if (!updErr) {
        return {
          ...payload,
          completed: mergedCompleted,
          quiz_passed: mergedPassed,
          quiz_score: mergedScore,
        };
      }
    } else {
      const { error: insErr } = await supabase
        .from('student_lesson_progress')
        .insert(payload);
      if (!insErr) return payload;
    }
  } else if (!isSchemaMissingError(selErr)) {
    throw new Error(selErr.message);
  }

  const key = `${entry.student_id}:${entry.lesson_id}`;
  const map = await readInternalStore<Record<string, StoredLessonProgressEntry>>(
    PROGRESS_STORE_TITLE,
    {}
  );
  const prev = map[key];
  const merged: StoredLessonProgressEntry = {
    ...payload,
    completed: Boolean(prev?.completed) || entry.completed,
    quiz_passed: Boolean(prev?.quiz_passed) || entry.quiz_passed,
    quiz_score:
      entry.quiz_score !== null
        ? Math.max(Number(prev?.quiz_score ?? -1), entry.quiz_score)
        : prev?.quiz_score ?? null,
  };
  map[key] = merged;
  await writeInternalStore(PROGRESS_STORE_TITLE, map);
  return merged;
}

// -------------------- Completion Certificates --------------------

export async function listAllCertificates(): Promise<StoredCertificate[]> {
  const map = await readInternalStore<Record<string, StoredCertificate>>(
    CERTIFICATES_STORE_TITLE,
    {}
  );
  return Object.values(map);
}

export async function getOrCreateCertificate(input: {
  student_id: string | number;
  student_name: string;
  course_id: string | number;
  course_title: string;
  hours: number;
}): Promise<StoredCertificate> {
  const key = `${input.student_id}:${input.course_id}`;
  const map = await readInternalStore<Record<string, StoredCertificate>>(
    CERTIFICATES_STORE_TITLE,
    {}
  );
  if (map[key]) {
    return {
      ...map[key],
      student_name: input.student_name,
      course_title: input.course_title,
      hours: input.hours,
      signed_by: 'الأستاذة Amani - مديرة المنصة',
    };
  }
  const year = new Date().getFullYear();
  const hashSuffix = crypto
    .createHash('sha256')
    .update(`${key}:${Date.now()}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  const created: StoredCertificate = {
    certificate_number: `IRTQ-${year}-${hashSuffix}`,
    student_id: String(input.student_id),
    student_name: input.student_name,
    course_id: String(input.course_id),
    course_title: input.course_title,
    hours: Number(input.hours) || 10,
    completion_date: new Date().toISOString(),
    signed_by: 'الأستاذة Amani - مديرة المنصة',
  };
  map[key] = created;
  await writeInternalStore(CERTIFICATES_STORE_TITLE, map);
  return created;
}

// -------------------- Testimonials & About Amani & Backup Timestamp --------------------

export async function getTestimonials(): Promise<StoredTestimonial[]> {
  const { data, error } = await supabase
    .from('testimonials')
    .select('*')
    .order('sort_order', { ascending: true });

  if (!error && Array.isArray(data)) {
    if (data.length > 0) {
      return data.slice(0, 3).map((r) => ({
        id: String(r.id),
        student_name: String(r.student_name || ''),
        quote: String(r.quote || ''),
        rating: Math.min(5, Math.max(1, Number(r.rating) || 5)),
      }));
    }
    return DEFAULT_TESTIMONIALS;
  }

  if (error && !isSchemaMissingError(error)) {
    throw new Error(error.message);
  }

  const stored = await readInternalStore<StoredTestimonial[]>(TESTIMONIALS_STORE_TITLE, []);
  return stored.length > 0 ? stored.slice(0, 3) : DEFAULT_TESTIMONIALS;
}

export async function saveTestimonials(
  items: StoredTestimonial[]
): Promise<StoredTestimonial[]> {
  const clean: StoredTestimonial[] = items.slice(0, 3).map((item, idx) => ({
    id: item.id || `t-${idx + 1}`,
    student_name: String(item.student_name || '').trim() || `طالب ${idx + 1}`,
    quote: String(item.quote || '').trim() || 'تجربة تعليمية رائعة ومثرية في منصة ارتقاء تك.',
    rating: Math.min(5, Math.max(1, Math.round(Number(item.rating) || 5))),
  }));

  const { error: checkErr } = await supabase.from('testimonials').select('id').limit(1);
  if (!checkErr) {
    await supabase.from('testimonials').delete().neq('sort_order', -9999);
    const { data: inserted, error: insErr } = await supabase
      .from('testimonials')
      .insert(
        clean.map((t, idx) => ({
          student_name: t.student_name,
          quote: t.quote,
          rating: t.rating,
          sort_order: idx,
        }))
      )
      .select('*');
    if (!insErr && Array.isArray(inserted)) {
      return inserted.map((r) => ({
        id: String(r.id),
        student_name: String(r.student_name),
        quote: String(r.quote),
        rating: Number(r.rating) || 5,
      }));
    }
  } else if (!isSchemaMissingError(checkErr)) {
    throw new Error(checkErr.message);
  }

  await writeInternalStore(TESTIMONIALS_STORE_TITLE, clean);
  return clean;
}

interface SiteContentStorePayload {
  about?: StoredAboutContent;
  last_backup_at?: string | null;
}

export async function getSiteContent(): Promise<{
  about: StoredAboutContent;
  last_backup_at: string | null;
}> {
  const data = await readInternalStore<SiteContentStorePayload>(SITE_CONTENT_STORE_TITLE, {});
  return {
    about: {
      title: data.about?.title || DEFAULT_ABOUT_CONTENT.title,
      subtitle: data.about?.subtitle || DEFAULT_ABOUT_CONTENT.subtitle,
      bio: data.about?.bio || DEFAULT_ABOUT_CONTENT.bio,
    },
    last_backup_at: data.last_backup_at || null,
  };
}

export async function saveAboutContent(about: StoredAboutContent): Promise<StoredAboutContent> {
  const current = await readInternalStore<SiteContentStorePayload>(SITE_CONTENT_STORE_TITLE, {});
  const nextAbout: StoredAboutContent = {
    title: about.title.trim() || DEFAULT_ABOUT_CONTENT.title,
    subtitle: about.subtitle.trim() || DEFAULT_ABOUT_CONTENT.subtitle,
    bio: about.bio.trim() || DEFAULT_ABOUT_CONTENT.bio,
  };
  await writeInternalStore(SITE_CONTENT_STORE_TITLE, {
    ...current,
    about: nextAbout,
  });
  return nextAbout;
}

export async function recordLastBackupTimestamp(): Promise<string> {
  const current = await readInternalStore<SiteContentStorePayload>(SITE_CONTENT_STORE_TITLE, {});
  const now = new Date().toISOString();
  await writeInternalStore(SITE_CONTENT_STORE_TITLE, {
    ...current,
    last_backup_at: now,
  });
  return now;
}
