import { jsPDF } from 'jspdf';
import type { CertificateData } from '../types/irtiqa';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapArabicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function downloadCertificatePdf(cert: CertificateData): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const width = 1754;
  const height = 1240;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر إنشاء الشهادة');

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Top & bottom subtle accent bands
  ctx.fillStyle = '#EEF4FF';
  ctx.fillRect(54, 54, width - 108, height - 108);

  // Inner white certificate sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(82, 82, width - 164, height - 164);

  // Outer Navy Border
  ctx.strokeStyle = '#0B1D3A';
  ctx.lineWidth = 10;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Inner Gold Border
  ctx.strokeStyle = '#FFC91F';
  ctx.lineWidth = 5;
  ctx.strokeRect(72, 72, width - 144, height - 144);

  // Corner Purple Accent Diamonds
  ctx.fillStyle = '#7C5CFF';
  const corners = [
    [72, 72],
    [width - 72, 72],
    [72, height - 72],
    [width - 72, height - 72],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Logo at top center
  const logoImg = await loadImage('/assets/logo-transparent.png');
  if (logoImg) {
    const logoH = 125;
    const logoW = Math.round((logoImg.width / Math.max(1, logoImg.height)) * logoH);
    ctx.drawImage(logoImg, width / 2 - logoW / 2, 118, logoW, logoH);
  }

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  // Platform Name
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '800 36px Cairo, "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('منصة ارتقاء تك  —  Irtiqa Tech', width / 2, 290);

  // Certificate Title
  ctx.fillStyle = '#7C5CFF';
  ctx.font = '900 54px Cairo, "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('شهادة إتمام دورة تدريبية', width / 2, 372);

  // Decorative Gold Divider
  ctx.fillStyle = '#FFC91F';
  ctx.fillRect(width / 2 - 220, 400, 440, 6);

  // Intro line
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '600 30px "IBM Plex Sans Arabic", Cairo, sans-serif';
  ctx.fillText('تشهد منصة ارتقاء تك للتعليم التقني بأن المتدرب / المتدربة:', width / 2, 475);

  // Student Name
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '900 62px Cairo, "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(cert.student_name, width / 2, 565);

  // Gold underline under student name
  ctx.fillStyle = '#FFC91F';
  ctx.fillRect(width / 2 - 290, 588, 580, 4);

  // Completion Statement
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '600 30px "IBM Plex Sans Arabic", Cairo, sans-serif';
  ctx.fillText('قد أتم بنجاح متطلبات البرنامج التدريبي واجتاز جميع الاختبارات المقررة في دورة:', width / 2, 660);

  // Course Title (wrapped cleanly if long)
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '800 44px Cairo, "IBM Plex Sans Arabic", sans-serif';
  const courseLines = wrapArabicText(ctx, cert.course_title, 1250);
  let courseY = 738;
  for (const line of courseLines.slice(0, 2)) {
    ctx.fillText(line, width / 2, courseY);
    courseY += 56;
  }

  // Hours Badge Box
  const hoursText = `بمجموع ${cert.hours} ساعة تدريبية معتمدة`;
  ctx.fillStyle = '#EEF4FF';
  ctx.fillRect(width / 2 - 240, 835, 480, 62);
  ctx.strokeStyle = '#FFC91F';
  ctx.lineWidth = 3;
  ctx.strokeRect(width / 2 - 240, 835, 480, 62);
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '800 28px Cairo, "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(hoursText, width / 2, 876);

  // Footer Row: Date (Right), Unique Number (Center), Signature (Left)
  const formattedDate = new Date(cert.completion_date).toLocaleDateString('ar-YE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Right block: Completion Date
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '700 24px "IBM Plex Sans Arabic", Cairo, sans-serif';
  ctx.fillText('تاريخ الإتمام', width - 340, 1005);
  ctx.font = '800 26px Cairo, "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(formattedDate, width - 340, 1052);

  // Center block: Certificate ID
  ctx.fillStyle = '#7C5CFF';
  ctx.font = '700 22px "IBM Plex Sans Arabic", Cairo, sans-serif';
  ctx.fillText('رقم الشهادة الفريد', width / 2, 1005);
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '800 26px monospace';
  ctx.fillText(cert.certificate_number, width / 2, 1052);

  // Left block: Signature of الأستاذة Amani - مديرة المنصة
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '700 24px "IBM Plex Sans Arabic", Cairo, sans-serif';
  ctx.fillText('التوقيع والاعتماد', 340, 1005);
  ctx.fillStyle = '#0B1D3A';
  ctx.font = 'italic 800 30px Cairo, "IBM Plex Sans Arabic", serif';
  ctx.fillText('الأستاذة Amani - مديرة المنصة', 340, 1055);
  ctx.fillStyle = '#FFC91F';
  ctx.fillRect(190, 1072, 300, 3);

  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  pdf.addImage(imgData, 'PNG', 0, 0, 297, 210);
  pdf.save(`IrtiqaTech-Certificate-${cert.certificate_number}.pdf`);
}
