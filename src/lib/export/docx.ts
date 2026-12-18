import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { saveAs } from 'file-saver';
import type { ExportResumeData } from '../../types';

export async function generateResumeDOCX(data: ExportResumeData): Promise<Blob> {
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
            heading: HeadingLevel.TITLE,
          }),
          new Paragraph({
            text: data.contact,
            spacing: { after: 200 },
          }),
          new Paragraph({
            text: 'PROFESSIONAL SUMMARY',
            heading: HeadingLevel.HEADING_2,
          }),
          new Paragraph({
            text: data.summary,
            spacing: { after: 200 },
          }),
          new Paragraph({
            text: 'EXPERIENCE',
            heading: HeadingLevel.HEADING_2,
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
          new Paragraph({
            text: 'EDUCATION',
            heading: HeadingLevel.HEADING_2,
          }),
          ...data.education.map(
            (edu) =>
              new Paragraph({
                text: `${edu.degree}, ${edu.school} (${edu.year})`,
              })
          ),
          new Paragraph({
            text: 'SKILLS',
            heading: HeadingLevel.HEADING_2,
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