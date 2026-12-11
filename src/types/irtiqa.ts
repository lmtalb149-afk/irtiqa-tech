export type CourseLevel = 'مبتدئ' | 'متوسط' | 'متقدم';

export type EnrollmentStatus = 'pending' | 'approved' | 'rejected';

export interface Course {
  id: string | number;
  title: string;
  description: string | null;
  duration_hours: number;
  price: number | string | null;
  level: CourseLevel | string;
  trainer_name: string | null;
  category: string | null;
  is_active: boolean;
  created_at: string;
  lesson_count?: number;
}

export interface LessonPublic {
  id: string | number;
  course_id: string | number;
  lesson_number: number;
  title: string;
  trainer_name: string | null;
  duration: string | null;
  is_free_preview: boolean;
  created_at: string;
  completed?: boolean;
  unlocked?: boolean;
  has_quiz?: boolean;
  quiz_passed?: boolean;
  quiz_score?: number | null;
  quiz_total?: number | null;
}

export interface LessonAdmin extends LessonPublic {
  youtube_url: string;
}

export interface QuizQuestionPublic {
  id: string;
  question: string;
  options: [string, string, string, string];
}

export interface QuizQuestionAdmin extends QuizQuestionPublic {
  correct_index: number;
}

export interface LessonQuizResult {
  score: number;
  total: number;
  passed: boolean;
  completed_at: string;
}

export interface CertificateData {
  certificate_number: string;
  student_name: string;
  course_title: string;
  hours: number;
  completion_date: string;
  signed_by: string;
}

export interface AdminCertificateRecord extends CertificateData {
  enrollment_id?: string | number;
  student_id: string | number;
  course_id: string | number;
  progress_percent: number;
}

export interface QuizResultRecord {
  id: string;
  student_id: string;
  course_id: string;
  lesson_id: string;
  score: number;
  total: number;
  passed: boolean;
  created_at: string;
}

export interface TestimonialItem {
  id: string;
  student_name: string;
  quote: string;
  rating: number;
}

export interface AboutContent {
  title: string;
  subtitle: string;
  bio: string;
}

export interface Student {
  id: string | number;
  full_name: string;
  whatsapp: string;
  email: string;
  created_at: string;
}

export interface AdminUser {
  id: string | number;
  username: string;
  full_name?: string;
  role: 'admin' | 'teacher';
}

export interface TeacherRecord {
  id: string | number;
  username: string;
  full_name: string;
  created_at: string;
}

export interface PricingPackage {
  id: string | number;
  course_id: string | number | null;
  course_title?: string | null;
  name: string;
  hours: number;
  price_yer: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface PaymentMethod {
  id: string | number;
  wallet_name: string;
  account_number: string;
  account_holder: string;
  is_active: boolean;
  created_at: string;
}

export interface EnrollmentLessonProgressItem {
  id: string | number;
  lesson_number: number;
  title: string;
  duration: string | null;
  completed: boolean;
  unlocked: boolean;
  has_quiz: boolean;
  quiz_passed: boolean;
  quiz_score: number | null;
  quiz_total?: number | null;
}

export interface Enrollment {
  id: string | number;
  student_id: string | number;
  course_id: string | number;
  status: EnrollmentStatus;
  progress_percent: number;
  pricing_id?: string | number | null;
  pricing_name?: string | null;
  pricing_hours?: number | null;
  pricing_amount_yer?: number | null;
  payment_method_id?: string | number | null;
  payment_method_name?: string | null;
  payment_reference?: string | null;
  receipt_image?: string | null;
  approved_at?: string | null;
  expires_at?: string | null;
  is_expired?: boolean;
  days_remaining?: number | null;
  completed_lessons_count?: number;
  total_lessons_count?: number;
  lessons_progress?: EnrollmentLessonProgressItem[];
  created_at: string;
  course?: Course;
  student?: Student;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export type AppPage =
  | { name: 'home' }
  | { name: 'course'; courseId: string | number; preselectedPricingId?: string | number }
  | { name: 'student' }
  | { name: 'lesson'; courseId: string | number; lessonId: string | number; startQuiz?: boolean }
  | { name: 'admin' };
