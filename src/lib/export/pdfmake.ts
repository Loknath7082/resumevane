import type { ExportResumeData } from '../../types';

let pdfMakeInstance: unknown = null;

export async function loadPdfMake() {
  if (pdfMakeInstance) return pdfMakeInstance;
  
  const pdfMake = (await import('pdfmake/build/pdfmake')).default;
  const pdfFonts = await import('pdfmake/build/vfs_fonts');
  
  const container = ('default' in pdfFonts ? pdfFonts.default : pdfFonts) as unknown as Record<string, unknown>;
  (pdfMake as unknown as Record<string, unknown>)['vfs'] = container['vfs'] ?? container;
  
  pdfMakeInstance = pdfMake;
  return pdfMake;
}

export async function createPdfBlob(definition: unknown): Promise<Blob> {
  const pdfMake = await loadPdfMake() as {
    createPdf: (definition: unknown) => {
      getStream: () => {
        on: (event: string, listener: (value: Uint8Array | Error) => void) => void;
        end: () => void;
        destroy: () => void;
      };
    };
  };
  // The installed 0.2 runtime's synchronous stream surfaces layout/font errors
  // to this promise; getBlob's callback path otherwise leaves them unhandled.
  return new Promise((resolve, reject) => {
    const chunks: BlobPart[] = [];
    let stream: ReturnType<ReturnType<typeof pdfMake.createPdf>['getStream']> | undefined;
    const timer = setTimeout(() => {
      stream?.destroy();
      reject(new Error('PDF generation timed out. Please retry with Compact spacing.'));
    }, 20_000);
    try {
      stream = pdfMake.createPdf(definition).getStream();
      stream.on('data', chunk => chunks.push(new Uint8Array(chunk as Uint8Array).buffer));
      stream.on('error', error => { clearTimeout(timer); reject(error); });
      stream.on('end', () => {
        clearTimeout(timer);
        const blob = new Blob(chunks, { type: 'application/pdf' });
        if (!blob.size) reject(new Error('The generated PDF is empty.'));
        else resolve(blob);
      });
      stream.end();
    } catch (error) {
      clearTimeout(timer);
      reject(error);
    }
  });
}

export async function generateResumePDF(data: ExportResumeData) {
  const pdfMake = await loadPdfMake() as { createPdf: (definition: unknown) => { download: (filename: string) => void } };
  
  const docDefinition = {
    pageSize: 'LETTER',
    pageMargins: [72, 72, 72, 72], // 1in margins
    defaultStyle: { font: 'Roboto', fontSize: 11, lineHeight: 1.4 },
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
