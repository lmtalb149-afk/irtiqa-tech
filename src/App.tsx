/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Header, type HomeSectionId } from './components/Header';
import { FloatingActions } from './components/FloatingActions';
import { FloatingScrollTopButton } from './components/FloatingScrollTopButton';
import { HomePage } from './pages/HomePage';
import { CourseDetailsPage } from './pages/CourseDetailsPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { LessonPlayerPage } from './pages/LessonPlayerPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { WHATSAPP_LINK, WHATSAPP_NUMBER } from './lib/supabaseConfig';
import type {
  AboutContent,
  AdminUser,
  AppPage,
  Course,
  PricingPackage,
  Student,
  TestimonialItem,
} from './types/irtiqa';

export default function App() {
  const [pageStack, setPageStack] = useState<AppPage[]>([{ name: 'home' }]);
  const currentPage = pageStack[pageStack.length - 1];

  const [activeSection, setActiveSection] = useState<HomeSectionId>('hero');

  // بيانات الكورسات والباقات والمحتوى الحي من Supabase
  const [courses, setCourses] = useState<Course[]>([]);
  const [pricingPackages, setPricingPackages] = useState<PricingPackage[]>([]);
  const [aboutContent, setAboutContent] = useState<AboutContent | undefined>(undefined);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  // إشارة تحديث لوحة الطالب عند العودة للوحة الطالب الرئيسية
  const [studentHomeSignal, setStudentHomeSignal] = useState(0);

  // جلسة الطالب والإدارة في ذاكرة React فقط (بدون localStorage)
  const [studentToken, setStudentToken] = useState<string | null>(null);
  const [currentStudent, setCurrentStudent] = useState<Student | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [currentAdminUser, setCurrentAdminUser] = useState<AdminUser | null>(null);

  const loadCourses = useCallback(async () => {
    setLoadingCourses(true);
    try {
      const [coursesRes, pricingRes, siteContentRes] = await Promise.all([
        fetch('/api/courses'),
        fetch('/api/pricing'),
        fetch('/api/site-content'),
      ]);
      const data = (await coursesRes.json()) as {
        courses?: Course[];
      };
      const pricingData = (await pricingRes.json()) as {
        pricing?: PricingPackage[];
      };
      const siteData = (await siteContentRes.json()) as {
        about?: AboutContent;
        testimonials?: TestimonialItem[];
      };
      setCourses(data.courses || []);
      setPricingPackages(pricingData.pricing || []);
      if (siteData.about) setAboutContent(siteData.about);
      if (Array.isArray(siteData.testimonials)) setTestimonials(siteData.testimonials);
    } catch {
      setCourses([]);
      setPricingPackages([]);
    } finally {
      setLoadingCourses(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  // تتبع القسم الظاهر أثناء التمرير في الصفحة الرئيسية
  useEffect(() => {
    if (currentPage.name !== 'home') return;
    const sectionIds: HomeSectionId[] = [
      'hero',
      'courses',
      'features',
      'how-it-works',
      'start-learning',
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id as HomeSectionId);
          }
        }
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );

    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [currentPage.name]);

  const navigateTo = (page: AppPage) => {
    setPageStack((prev) => [...prev, page]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateHome = () => {
    setPageStack([{ name: 'home' }]);
    setActiveSection('hero');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSection = (sectionId: HomeSectionId) => {
    setActiveSection(sectionId);
    if (currentPage.name !== 'home') {
      setPageStack([{ name: 'home' }]);
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const isLoggedInAdmin = Boolean(adminToken && currentAdminUser);
  const isLoggedInStudent = Boolean(studentToken && currentStudent);
  const lockPublicExit = isLoggedInAdmin || isLoggedInStudent;

  const goToStudentHome = () => {
    setPageStack([{ name: 'student' }]);
    setStudentHomeSignal((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStudentLogout = () => {
    setStudentToken(null);
    setCurrentStudent(null);
    navigateHome();
  };

  return (
    <div className="relative isolate min-h-screen flex flex-col bg-white text-[#0B1D3A] overflow-x-hidden">
      {/* علامة مائية خفيفة جداً (5%) مكررة بشكل مائل في الخلفية لا تغطي النصوص */}
      <div aria-hidden="true" className="irtiqa-watermark-layer" />

      <Header
        currentPage={currentPage}
        activeSection={activeSection}
        lockPublicExit={lockPublicExit}
        onNavigateHome={navigateHome}
        onSelectSection={handleSelectSection}
        onGoStudent={() => navigateTo({ name: 'student' })}
        onGoAdmin={() => navigateTo({ name: 'admin' })}
      />

      <div className="flex-1">
        {currentPage.name === 'home' && (
          <HomePage
            courses={courses}
            pricingPackages={pricingPackages}
            about={aboutContent}
            testimonials={testimonials}
            loading={loadingCourses}
            onOpenCourse={(courseId, preselectedPricingId) =>
              navigateTo({ name: 'course', courseId, preselectedPricingId })
            }
            onRequestEnroll={(courseId, preselectedPricingId) =>
              navigateTo({ name: 'course', courseId, preselectedPricingId })
            }
            onGoStudent={() => navigateTo({ name: 'student' })}
          />
        )}

        {currentPage.name === 'course' && (
          <CourseDetailsPage
            courseId={currentPage.courseId}
            preselectedPricingId={currentPage.preselectedPricingId}
            studentToken={studentToken}
            currentStudent={currentStudent}
            onStudentAuthenticated={(student, token) => {
              setCurrentStudent(student);
              setStudentToken(token);
            }}
            onWatchLesson={(courseId, lessonId) =>
              navigateTo({ name: 'lesson', courseId, lessonId })
            }
            onGoStudent={goToStudentHome}
            onStudentLogout={handleStudentLogout}
          />
        )}

        {currentPage.name === 'student' && (
          <StudentDashboardPage
            studentToken={studentToken}
            currentStudent={currentStudent}
            homeSignal={studentHomeSignal}
            onStudentAuthenticated={(student, token) => {
              setCurrentStudent(student);
              setStudentToken(token);
            }}
            onStudentLogout={handleStudentLogout}
            onOpenCourse={(courseId) => navigateTo({ name: 'course', courseId })}
            onStartLessonQuiz={(courseId, lessonId) =>
              navigateTo({ name: 'lesson', courseId, lessonId, startQuiz: true })
            }
            onGoHome={navigateHome}
          />
        )}

        {currentPage.name === 'lesson' && (
          <LessonPlayerPage
            courseId={currentPage.courseId}
            lessonId={currentPage.lessonId}
            startQuiz={currentPage.startQuiz}
            studentToken={studentToken}
            onSelectLesson={(courseId, lessonId) =>
              navigateTo({ name: 'lesson', courseId, lessonId })
            }
            onGoCourse={(courseId) => navigateTo({ name: 'course', courseId })}
            onGoStudent={goToStudentHome}
            onStudentLogout={handleStudentLogout}
          />
        )}

        {currentPage.name === 'admin' && (
          <AdminDashboardPage
            adminToken={adminToken}
            currentAdminUser={currentAdminUser}
            onAdminAuthenticated={(token, user) => {
              setAdminToken(token);
              setCurrentAdminUser(user);
            }}
            onAdminLogout={() => {
              setAdminToken(null);
              setCurrentAdminUser(null);
              navigateHome();
            }}
            onCoursesChanged={loadCourses}
            onGoHome={navigateHome}
          />
        )}
      </div>

      {/* تذييل هادئ ونظيف — يظهر رابط واتساب في الصفحة الرئيسية فقط */}
      <footer
        className={`relative z-10 border-t border-[#FFC91F]/50 bg-white py-8 ${
          currentPage.name === 'home' ? 'pb-44 sm:pb-24' : 'pb-10'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-[#0B1D3A]/75">
          <p className="font-semibold text-[#0B1D3A]">
            © {new Date().getFullYear()} منصة ارتقاء تك — Irtiqa Tech. جميع الحقوق محفوظة.
          </p>
          {currentPage.name === 'home' && (
            <div className="flex items-center gap-4">
              <a
                href={WHATSAPP_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0B1D3A] hover:text-[#7C5CFF] transition-colors"
              >
                واتساب: <span dir="ltr">{WHATSAPP_NUMBER}</span>
              </a>
            </div>
          )}
        </div>
      </footer>

      {/* أزرار الواتساب و "اسأل الوكيل" والعودة للأعلى تظهر في الصفحة الرئيسية العامة فقط */}
      {currentPage.name === 'home' && <FloatingActions />}
      {currentPage.name === 'home' && <FloatingScrollTopButton />}
    </div>
  );
}
