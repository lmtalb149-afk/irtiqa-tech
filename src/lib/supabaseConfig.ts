/**
 * إعدادات الاتصال بقاعدة بيانات Supabase لمنصة ارتقاء تك - Irtiqa Tech
 *
 * ملاحظة مهمة حول أماكن وضع بيانات Supabase:
 * 1. في متغيرات البيئة (.env أو لوحة Secrets في Google AI Studio):
 *    SUPABASE_URL=https://eawvnzmcdbaakvruhone.supabase.co
 *    SUPABASE_ANON_KEY=sb_publishable_DvSKLassjbgPru1nck_VjA_jD0c0D7I
 * 2. أو على الواجهة الأمامية (اختياري): VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY
 * 3. يتم استخدام المفاتيح فعلياً داخل الخادم في ملف: server/supabase.ts
 *    لحماية روابط YouTube ومنع كشفها لغير المشتركين الموافق عليهم.
 */

export const SUPABASE_PUBLIC_CONFIG = {
  // ضع رابط مشروع Supabase هنا أو عبر متغير البيئة SUPABASE_URL
  url: import.meta.env.VITE_SUPABASE_URL || 'https://eawvnzmcdbaakvruhone.supabase.co',
  // ضع مفتاح Supabase Anon هنا أو عبر متغير البيئة SUPABASE_ANON_KEY
  anonKey:
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    'sb_publishable_DvSKLassjbgPru1nck_VjA_jD0c0D7I',
};

export const WHATSAPP_NUMBER = '+967774907728';
export const WHATSAPP_LINK = 'https://wa.me/967774907728';
export const BRAND_LOGO_PATH = '/assets/logo-transparent.png';

/*
===============================================================================
أين أضع SUPABASE_URL و SUPABASE_ANON_KEY؟
-------------------------------------------------------------------------------
1) في ملف البيئة (.env) أو في لوحة الإعدادات (Settings > Secrets) أضف:
   SUPABASE_URL="https://eawvnzmcdbaakvruhone.supabase.co"
   SUPABASE_ANON_KEY="sb_publishable_DvSKLassjbgPru1nck_VjA_jD0c0D7I"
2) وإذا رغبت في تعديل القيم الافتراضية مباشرة في الكود، تجدها في:
   - server/supabase.ts (الاتصال الرئيسي الآمن من الخادم)
   - src/lib/supabaseConfig.ts (هذا الملف)
===============================================================================
*/
