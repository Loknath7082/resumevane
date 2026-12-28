import type { ExportResumeData } from '../../types';
import type { Project } from '../analysis/resumeParser';

export type ResumeWithProjects = ExportResumeData & { projects?: Project[] };

let docxModule: unknown = null;

async function loadDocx() {
  if (docxModule) return docxModule;
  docxModule = await import('docx');
  return docxModule;
}

export async function generateResumeDOCX(data: ResumeWithProjects): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await loadDocx() as { Document: new (options: unknown) => { blob: Promise<Blob> }; Packer: { toBlob: (doc: unknown) => Promise<Blob> }; Paragraph: new (options: unknown) => unknown; TextRun: new (options: unknown) => unknown; HeadingLevel: Record<string, unknown> };
  
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: 'Calibri',
            size: 22,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440,
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        children: [
          new Paragraph({
            text: data.name,
            heading: HeadingLevel['TITLE'],
          }),
          new Paragraph({
            text: data.contact,
            spacing: { after: 200 },
          }),
          new Paragraph({
            text: 'PROFESSIONAL SUMMARY',
            heading: HeadingLevel['HEADING_2'],
          }),
          new Paragraph({
            text: data.summary,
            spacing: { after: 200 },
          }),
          new Paragraph({
            text: 'EXPERIENCE',
            heading: HeadingLevel['HEADING_2'],
          }),
          ...data.experience.flatMap((job) => [
            new Paragraph({
              children: [
                new TextRun({
                  text: `${job.title} @ ${job.company}`,
                  bold: true,
                }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `${job.start} – ${job.end}`,
                  size: 20,
                  color: '666666',
                }),
              ],
            }),
            ...job.bullets.map((b) =>
              new Paragraph({
                text: `• ${b}`,
                indent: { left: 720 },
              })
            ),
          ]),
          ...(data.projects?.length ? [
            new Paragraph({ text: 'PROJECTS', heading: HeadingLevel['HEADING_2'] }),
            ...data.projects.flatMap(project => [
              new Paragraph({ children: [new TextRun({ text: project.name, bold: true })] }),
              ...(project.date ? [new Paragraph({
                children: [new TextRun({ text: project.date, size: 20, color: '666666' })],
              })] : []),
              ...project.descriptions.map(text => new Paragraph({ text, bullet: { level: 0 } })),
            ]),
          ] : []),
          new Paragraph({
            text: 'EDUCATION',
            heading: HeadingLevel['HEADING_2'],
          }),
          ...data.education.map(
            (edu) =>
              new Paragraph({
                text: `${edu.degree}, ${edu.school} (${edu.year})`,
              })
          ),
          new Paragraph({
            text: 'SKILLS',
            heading: HeadingLevel['HEADING_2'],
          }),
          new Paragraph({
            text: data.skills.join(', '),
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return blob;
}
