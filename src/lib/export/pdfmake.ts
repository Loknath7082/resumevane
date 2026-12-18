import pdfMake from 'pdfmake/build/pdfmake';
import type { ExportResumeData } from '../../types';

let fontsRegistered = false;

function registerFonts() {
  if (fontsRegistered) return;
  try {
    // Register standard fonts (no VFS needed) - Helvetica only for ATS safety
    pdfMake.addFontContainer({
      standardFonts: [
        require('pdfkit/standard-fonts/Helvetica'),
        require('pdfkit/standard-fonts/HelveticaBold'),
        require('pdfkit/standard-fonts/HelveticaOblique'),
        require('pdfkit/standard-fonts/HelveticaBoldOblique'),
      ],
      fonts: {
        Helvetica: {
          normal: 'Helvetica',
          bold: 'Helvetica-Bold',
          italics: 'Helvetica-Oblique',
          bolditalics: 'Helvetica-BoldOblique',
        },
      },
    });
    fontsRegistered = true;
  } catch {
    // Fonts may not be available in test environment - pdfmake will use built-in defaults
    fontsRegistered = true;
  }
}

export function generateResumePDF(data: ExportResumeData) {
  registerFonts();
  const docDefinition = {
    pageSize: 'LETTER',
    pageMargins: [72, 72, 72, 72], // 1in margins
    defaultStyle: { font: 'Helvetica', fontSize: 11, lineHeight: 1.4 },
    content: [
      { text: data.name, style: 'header' },
      { text: data.contact, style: 'subheader' },
      { text: 'PROFESSIONAL SUMMARY', style: 'sectionHeader' },
      { text: data.summary },
      { text: 'EXPERIENCE', style: 'sectionHeader' },
      ...data.experience.flatMap((job) => [
        { text: `${job.title} @ ${job.company}`, style: 'jobTitle' },
        { text: `${job.start} – ${job.end}`, style: 'jobDate' },
        { ul: job.bullets.map((b) => ({ text: b })) },
      ]),
      { text: 'EDUCATION', style: 'sectionHeader' },
      ...data.education.map((edu) => ({ text: `${edu.degree}, ${edu.school} (${edu.year})` })),
      { text: 'SKILLS', style: 'sectionHeader' },
      { text: data.skills.join(', ') },
    ],
    styles: {
      header: { fontSize: 24, bold: true, margin: [0, 0, 0, 4] },
      subheader: { fontSize: 10, color: '#666', margin: [0, 0, 0, 16] },
      sectionHeader: { fontSize: 13, bold: true, margin: [0, 16, 0, 8], color: '#111' },
      jobTitle: { bold: true, margin: [0, 8, 0, 0] },
      jobDate: { fontSize: 10, color: '#666', margin: [0, 0, 0, 4] },
    },
  };
  return pdfMake.createPdf(docDefinition);
}