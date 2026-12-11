import { GoogleGenAI, ThinkingLevel } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface ChatContextCourse {
  id: string | number;
  title: string;
  description: string | null;
  duration_hours: number;
  price: number | string | null;
  level: string;
  trainer_name: string | null;
  category: string | null;
  created_at: string;
  lessons: Array<{
    lesson_number: number;
    title: string;
    trainer_name: string | null;
    duration: string | null;
  }>;
}

export interface ChatContextPricing {
  course_title: string | null;
  name: string;
  hours: number;
  price_yer: number;
  description: string | null;
}

export async function askIrtiqaAgent(
  userMessage: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  coursesContext: ChatContextCourse[],
  dbNeedsGrant: boolean,
  pricingContext: ChatContextPricing[] = []
): Promise<string> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const systemInstruction = `أنت الوكيل الذكي الرسمي لمنصة "ارتقاء تك" (Irtiqa Tech) لتعليم الذكاء الاصطناعي أون لاين.
قواعد صارمة يجب الالتزام بها حرفياً:
1. اعتمد في إجاباتك فقط على بيانات قاعدة بيانات Supabase المرفقة أدناه. لا تخترع أي كورس أو باقة أو سعر أو مدرب أو مدة غير موجودة في البيانات المرفقة.
2. إذا سأل الطالب عن سعر كورس وكان السعر غير موجود في البيانات (null أو فارغ أو 0 أو غير محدد) ولم تتوفر باقة اشتراك مرتبطة به، أو سأل عن كورس غير موجود في قاعدة البيانات، قل له نصاً: "تواصل معنا على واتساب +967774907728". وإذا توفرت باقات اشتراك بالريال اليمني مرتبطة بالكورس في قائمة الباقات المرفقة فاذكر له اسم الباقة وعدد الساعات والسعر بالريال اليمني بدقة.
3. تجيب على:
   - أنواع وأقسام الكورسات المتوفرة في المنصة
   - ما هو الجديد (أحدث الكورسات أو الدروس المضافة حسب تاريخ الإنشاء)
   - من هو المدرب لكل كورس أو درس (وإذا كان trainer_name غير محدد null أخبره أنه لم يُحدد بعد في قاعدة البيانات)
   - مدة الكورسات بالساعات
   - باقات وأسعار الاشتراكات بالريال اليمني حسب الدورة وعدد الساعات
   - ترشيح الكورس المناسب للطالب (مبتدئ أو متوسط أو متقدم) بناءً على مستواه واهتماماته التي يذكرها.
4. لا تذكر أي روابط يوتيوب أبداً.
5. أسلوبك عربي واضح ومهذب ومختصر ومباشر.

حالة قاعدة البيانات الحالية: ${dbNeedsGrant ? 'بانتظار تفعيل الصلاحيات في Supabase.' : 'متصلة ومحدثة.'}

باقات الاشتراكات النشطة حسب الدورة والساعات من Supabase:
${JSON.stringify(pricingContext, null, 2)}

بيانات الكورسات والدروس الحية من Supabase:
${JSON.stringify(coursesContext, null, 2)}`;

  const formattedHistory = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'الطالب' : 'الوكيل'}: ${m.content}`)
    .join('\n');

  const fullPrompt = formattedHistory
    ? `المحادثة السابقة:\n${formattedHistory}\n\nسؤال الطالب الحالي: ${userMessage}`
    : userMessage;

  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: fullPrompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return (
    response.text?.trim() ||
    'عذراً، لم أتمكن من معالجة سؤالك حالياً. يمكنك التواصل معنا على واتساب +967774907728.'
  );
}
