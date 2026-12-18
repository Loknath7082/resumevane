import type { ExportResumeData } from '../../types';

let pdfMakeInstance: unknown = null;

async function loadPdfMake() {
  if (pdfMakeInstance) return pdfMakeInstance;
  
  const pdfMake = (await import('pdfmake/build/pdfmake')).default;
  const pdfFonts = await import('pdfmake/build/vfs_fonts');
  
  // Register pdfmake's built-in fonts (includes Helvetica, Times, Courier, etc.)
  (pdfMake as Record<string, unknown>)['vfs'] = (pdfFonts as Record<string, unknown>)['vfs'];
  
  pdfMakeInstance = pdfMake;
  return pdfMake;
}

export async function generateResumePDF(data: ExportResumeData) {
  const pdfMake = await loadPdfMake() as { createPdf: (definition: unknown) => { download: (filename: string) => void } };
  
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