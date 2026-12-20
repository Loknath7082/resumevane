/**
 * Cover Letter PDF Export - Pure TypeScript pdfmake builder
 * Generates clean, ATS-safe single-page PDF using only bundled pdfmake fonts (Helvetica)
 * Zero external CDN fetches - uses VFS fonts only
 */

import type { CoverLetter } from '@/types';
import type { ExportResumeData } from '@/types';

let pdfMakeInstance: unknown = null;

async function loadPdfMake() {
  if (pdfMakeInstance) return pdfMakeInstance;
  
  const pdfMake = (await import('pdfmake/build/pdfmake')).default;
  const pdfFonts = await import('pdfmake/build/vfs_fonts');
  
  // Register pdfmake's built-in fonts (includes Helvetica via VFS)
  (pdfMake as Record<string, unknown>)['vfs'] = (pdfFonts as Record<string, unknown>)['vfs'];
  
  pdfMakeInstance = pdfMake;
  return pdfMake;
}

export interface CoverLetterPdfOptions {
  pageSize: 'A4' | 'LETTER';
  margins?: [number, number, number, number];
}

/**
 * Build pdfmake document definition for cover letter
 * Clean, professional single-page layout with proper spacing
 */
export function buildCoverLetterDocDefinition(
  coverLetter: CoverLetter,
  candidateData: Pick<ExportResumeData, 'name' | 'contact'>,
  options: CoverLetterPdfOptions = { pageSize: 'A4' }
) {
  const { pageSize, margins = [72, 72, 72, 72] } = options; // 1 inch margins
  
  const styles = {
    default: {
      font: 'Helvetica',
      fontSize: 11,
      lineHeight: 1.5,
    },
    header: {
      fontSize: 11,
      margin: [0, 0, 0, 8],
    },
    candidateName: {
      fontSize: 12,
      bold: true,
      margin: [0, 0, 0, 2],
    },
    candidateContact: {
      fontSize: 10,
      color: '#555',
      margin: [0, 0, 0, 16],
    },
    date: {
      fontSize: 11,
      margin: [0, 0, 0, 16],
    },
    greeting: {
      fontSize: 11,
      margin: [0, 0, 0, 12],
    },
    bodyParagraph: {
      fontSize: 11,
      margin: [0, 0, 0, 12],
      alignment: 'justify' as const,
    },
    signOff: {
      fontSize: 11,
      margin: [0, 24, 0, 8],
    },
    signature: {
      fontSize: 11,
      bold: true,
      margin: [0, 0, 0, 0],
    },
  };

  // Get current date in Indian format
  const today = new Date();
  const formattedDate = today.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const content: any[] = [];

  // Candidate header (name + contact)
  content.push({ text: candidateData.name, style: 'candidateName' });
  content.push({ text: candidateData.contact, style: 'candidateContact' });

  // Date
  content.push({ text: formattedDate, style: 'date' });

  // Greeting
  content.push({ text: coverLetter.greeting, style: 'greeting' });

  // Body paragraphs
  for (const paragraph of coverLetter.paragraphs) {
    content.push({ text: paragraph, style: 'bodyParagraph' });
  }

  // Sign-off
  content.push({ text: coverLetter.signOff, style: 'signOff' });
  content.push({ text: candidateData.name, style: 'signature' });

  return {
    pageSize,
    pageMargins: margins,
    defaultStyle: styles.default,
    content,
    styles,
  };
}

/**
 * Generate cover letter PDF and return blob for download
 * Uses pdfmake's getBlob() + file-saver saveAs()
 */
export async function generateCoverLetterPdf(
  coverLetter: CoverLetter,
  candidateData: Pick<ExportResumeData, 'name' | 'contact'>,
  options: CoverLetterPdfOptions = { pageSize: 'A4' }
): Promise<Blob> {
  const pdfMake = await loadPdfMake() as { 
    createPdf: (definition: unknown) => { 
      getBlob: (callback: (blob: Blob) => void) => void 
    } 
  };
  
  const docDefinition = buildCoverLetterDocDefinition(coverLetter, candidateData, options);
  const pdf = pdfMake.createPdf(docDefinition);
  
  return new Promise((resolve, reject) => {
    try {
      pdf.getBlob((blob: Blob) => {
        resolve(blob);
      });
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Generate cover letter PDF and trigger download
 * Convenience function for UI components
 */
export async function downloadCoverLetterPdf(
  coverLetter: CoverLetter,
  candidateData: Pick<ExportResumeData, 'name' | 'contact'>,
  filename: string = 'Cover_Letter.pdf',
  options: CoverLetterPdfOptions = { pageSize: 'A4' }
): Promise<void> {
  const blob = await generateCoverLetterPdf(coverLetter, candidateData, options);
  const { saveAs } = await import('file-saver');
  saveAs(blob, filename);
}