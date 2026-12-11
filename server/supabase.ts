import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanEnvValue(val: string | undefined): string {
  if (!val) return '';
  let cleaned = val.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
    (cleaned.startsWith('[') && cleaned.endsWith(']'))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

const DEFAULT_SUPABASE_URL = 'https://eawvnzmcdbaakvruhone.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_DvSKLassjbgPru1nck_VjA_jD0c0D7I';

const envUrl =
  cleanEnvValue(process.env.SUPABASE_URL) ||
  cleanEnvValue(process.env.VITE_SUPABASE_URL) ||
  cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
export const SUPABASE_URL =
  envUrl && envUrl.startsWith('http') ? envUrl : DEFAULT_SUPABASE_URL;

const envServiceKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
const envAnonKey =
  cleanEnvValue(process.env.SUPABASE_ANON_KEY) ||
  cleanEnvValue(process.env.VITE_SUPABASE_ANON_KEY) ||
  cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const SUPABASE_ANON_KEY = envAnonKey || DEFAULT_SUPABASE_ANON_KEY;

function makeClient(url: string, key: string): SupabaseClient {
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

const candidateClients: Array<{ label: string; client: SupabaseClient }> = [];
if (envServiceKey && !envServiceKey.includes('MY_')) {
  candidateClients.push({
    label: 'service_role',
    client: makeClient(SUPABASE_URL, envServiceKey),
  });
}
if (envAnonKey && !envAnonKey.includes('MY_')) {
  candidateClients.push({
    label: 'env_anon',
    client: makeClient(SUPABASE_URL, envAnonKey),
  });
}
candidateClients.push({
  label: 'default_anon',
  client: makeClient(DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY),
});

let activeClient: SupabaseClient = candidateClients[0].client;
let resolvedOnce = false;

export async function resolveWorkingSupabase(): Promise<SupabaseClient> {
  if (resolvedOnce) return activeClient;
  for (const candidate of candidateClients) {
    const { error } = await candidate.client.from('courses').select('id').limit(1);
    if (!error) {
      activeClient = candidate.client;
      resolvedOnce = true;
      return activeClient;
    }
  }
  return activeClient;
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const target = activeClient as unknown as Record<string | symbol, unknown>;
    const value = target[prop];
    return typeof value === 'function' ? value.bind(activeClient) : value;
  },
});

export const INITIAL_COURSES = [
  {
    title: 'أساسيات الذكاء الاصطناعي وهندسة الأوامر',
    description:
      'مسار تأسيسي عملي يأخذك من الصفر لفهم آلية عمل نماذج الذكاء الاصطناعي التوليدي واحتراف هندسة الأوامر (Prompt Engineering) لرفع إنتاجيتك في العمل والدراسة.',
    duration_hours: 20,
    price: null as number | null,
    level: 'مبتدئ',
    trainer_name: 'فريق ارتقاء تك',
    category: 'أساسيات الذكاء الاصطناعي',
    is_active: true,
  },
  {
    title: 'الذكاء الاصطناعي التوليدي',
    description:
      'برنامج متكامل يغطي توليد النصوص والصور والصوت والفيديو وبناء تدفقات العمل الذكية وأتمتة المهام باستخدام أحدث أدوات الذكاء الاصطناعي التوليدي.',
    duration_hours: 40,
    price: null as number | null,
    level: 'متوسط',
    trainer_name: 'فريق ارتقاء تك',
    category: 'الذكاء الاصطناعي التوليدي',
    is_active: true,
  },
  {
    title: 'إنشاء المواقع وتطبيقات الهواتف بالذكاء الاصطناعي',
    description:
      'دورة متقدمة لبناء مواقع الويب الكاملة وتطبيقات الهواتف الذكية وربطها بقواعد البيانات والواجهات البرمجية بمساعدة أدوات البرمجة بالذكاء الاصطناعي.',
    duration_hours: 60,
    price: null as number | null,
    level: 'متقدم',
    trainer_name: 'فريق ارتقاء تك',
    category: 'البرمجة وتطوير التطبيقات',
    is_active: true,
  },
  {
    title: 'صناعة المحتوى والتسويق بالذكاء الاصطناعي',
    description:
      'تعلم تخطيط الحملات التسويقية، كتابة المحتوى الإبداعي، تصميم الهويات المرئية، وإنتاج مقاطع الفيديو الإعلانية بالذكاء الاصطناعي بأسلوب احترافي.',
    duration_hours: 10,
    price: null as number | null,
    level: 'مبتدئ',
    trainer_name: 'فريق ارتقاء تك',
    category: 'التسويق وصناعة المحتوى',
    is_active: true,
  },
];

export const AUTO_SCHEMA_DDL = `
CREATE TABLE IF NOT EXISTS public.admins (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  username text NOT NULL UNIQUE,
  password text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teachers (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  username text NOT NULL UNIQUE,
  password text NOT NULL,
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pricing (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id uuid,
  name text NOT NULL,
  hours integer NOT NULL DEFAULT 0,
  price_yer numeric NOT NULL DEFAULT 0,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pricing
  ADD COLUMN IF NOT EXISTS course_id uuid,
  ADD COLUMN IF NOT EXISTS hours integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.payment_methods (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_name text NOT NULL,
  account_number text NOT NULL,
  account_holder text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS password text;

ALTER TABLE public.enrollments
  ADD COLUMN IF NOT EXISTS pricing_id uuid,
  ADD COLUMN IF NOT EXISTS pricing_name text,
  ADD COLUMN IF NOT EXISTS pricing_hours integer,
  ADD COLUMN IF NOT EXISTS pricing_amount_yer numeric,
  ADD COLUMN IF NOT EXISTS payment_method_id uuid,
  ADD COLUMN IF NOT EXISTS payment_method_name text,
  ADD COLUMN IF NOT EXISTS payment_reference text,
  ADD COLUMN IF NOT EXISTS receipt_image text;

CREATE TABLE IF NOT EXISTS public.lesson_quizzes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  lesson_id uuid NOT NULL UNIQUE,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_lesson_progress (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id uuid NOT NULL,
  course_id uuid NOT NULL,
  lesson_id uuid NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  quiz_score integer,
  quiz_total integer,
  quiz_passed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  student_name text NOT NULL,
  quote text NOT NULL,
  rating integer NOT NULL DEFAULT 5,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quiz_results (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id uuid NOT NULL,
  course_id uuid NOT NULL,
  lesson_id uuid NOT NULL,
  score integer NOT NULL DEFAULT 0,
  total integer NOT NULL DEFAULT 3,
  passed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admins TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teachers TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.students TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pricing TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_methods TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enrollments TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_quizzes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_lesson_progress TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.testimonials TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_results TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER TABLE public.admins DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_quizzes DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_lesson_progress DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_results DISABLE ROW LEVEL SECURITY;`;

let schemaProvisionAttempted = false;

/**
 * محاولة إنشاء الجداول والأعمدة الناقصة تلقائياً عبر Supabase Management API أو RPC عند الإقلاع
 * دون مطالبة المستخدم بأي خطوة يدوية.
 */
export async function ensureSchemaAutoProvisioned(): Promise<void> {
  if (schemaProvisionAttempted) return;
  schemaProvisionAttempted = true;

  const [pricingCheck, pmCheck, qrCheck, lqCheck] = await Promise.all([
    activeClient.from('pricing').select('id, course_id, hours').limit(1),
    activeClient.from('payment_methods').select('id').limit(1),
    activeClient.from('quiz_results').select('id').limit(1),
    activeClient.from('lesson_quizzes').select('id').limit(1),
  ]);

  if (!pricingCheck.error && !pmCheck.error && !qrCheck.error && !lqCheck.error) {
    return;
  }

  // 1) إذا توفر رمز إدارة Supabase في البيئة، نفذ DDL تلقائياً
  const accessToken = cleanEnvValue(process.env.SUPABASE_ACCESS_TOKEN);
  if (accessToken) {
    try {
      const match = SUPABASE_URL.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co/i);
      const projectRef = match?.[1];
      if (projectRef) {
        await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ query: AUTO_SCHEMA_DDL }),
        });
      }
    } catch {
      // تجاهل وسنستخدم طبقة التخزين المتكاملة في Supabase أدناه
    }
  }

  // 2) إذا توفرت دالة RPC لتنفيذ SQL
  for (const fnName of ['exec_sql', 'run_sql']) {
    try {
      const { error } = await activeClient.rpc(fnName, { sql: AUTO_SCHEMA_DDL });
      if (!error) break;
    } catch {
      // ignore
    }
  }
}

export function isPermissionDeniedError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42501' ||
    (error.message?.toLowerCase().includes('permission denied') ?? false)
  );
}

export function isSchemaMissingError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    error.code === 'PGRST204' ||
    error.code === '42P01' ||
    error.code === '42703' ||
    (error.message?.includes('Could not find the table') ?? false) ||
    (error.message?.includes('Could not find the') ?? false) ||
    (error.message?.includes('does not exist') ?? false)
  );
}

export function extractYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
    /[?&]v=([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}
