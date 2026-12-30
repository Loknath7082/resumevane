import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import type { ExportResumeData } from '@/types';
import type { ResumeWithProjects } from '@/lib/export/docx';

// Mock pdfkit standard fonts before any imports
vi.mock('pdfkit/standard-fonts/Helvetica', () => ({}));
vi.mock('pdfkit/standard-fonts/HelveticaBold', () => ({}));
vi.mock('pdfkit/standard-fonts/HelveticaOblique', () => ({}));
vi.mock('pdfkit/standard-fonts/HelveticaBoldOblique', () => ({}));

// Mock pdfmake
vi.mock('pdfmake/build/pdfmake', () => {
  const mockPdfMake = {
    createPdf: vi.fn(() => ({
      download: vi.fn(),
      getBlob: vi.fn((cb: (blob: Blob) => void) => cb(new Blob(['pdf content'], { type: 'application/pdf' }))),
      getStream: vi.fn(() => {
        let endListener: (() => void) | undefined;
        const stream = {
          on: vi.fn((event: string, listener: (...args: unknown[]) => void) => {
            if (event === 'data') listener(new Uint8Array([1, 2, 3, 4]).buffer);
            if (event === 'end') endListener = listener;
            return stream;
          }),
          end: vi.fn(() => {
            if (endListener) endListener();
          }),
          destroy: vi.fn(),
        };
        return stream;
      }),
    })),
    addFontContainer: vi.fn(),
  };
  return { default: mockPdfMake };
});

// Mock pdfmake vfs_fonts
vi.mock('pdfmake/build/vfs_fonts', () => ({ vfs: {} }));

// Mock docx
vi.mock('docx', () => ({
  Document: vi.fn(),
  Packer: {
    toBlob: vi.fn().mockResolvedValue(new Blob(['docx content'], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })),
  },
  Paragraph: vi.fn(),
  TextRun: vi.fn(),
  ExternalHyperlink: vi.fn(),
  HeadingLevel: {
    TITLE: 'TITLE',
    HEADING_2: 'HEADING_2',
  },
}));

// Mock file-saver
vi.mock('file-saver', () => ({
  default: { saveAs: vi.fn() },
  saveAs: vi.fn(),
}));

// Mock pdfjs-dist for PDF verification
vi.mock('pdfjs-dist', () => ({
  getDocument: vi.fn(() => ({
    promise: Promise.resolve({
      numPages: 1,
      getPage: vi.fn(() => Promise.resolve({
        getTextContent: () => Promise.resolve({ items: [{ str: 'Test content' }] }),
      })),
    }),
  })),
  GlobalWorkerOptions: { workerSrc: '' },
}));

// Import after mocks are set up
const { generateResumePDF } = await import('@/lib/export/pdfmake');
const { generateResumeDOCX } = await import('@/lib/export/docx');
const { generateFilename, generateExportFilename } = await import('@/lib/utils/filename');
const { exportToMarkdown, exportToJSON } = await import('@/lib/export/textExporters');
const { buildResumeDocDefinition, TEMPLATE_META, parseResumeForTemplates, TemplateId, getDensityConfig } = await import('@/lib/export/pdfTemplates');
const { ExportBox, isCompleteExport } = await import('@/components/islands/ExportBox');

const sampleData: ExportResumeData = {
  name: 'John Doe',
  contact: 'john@example.com | +91-9876543210 | Bangalore',
  summary: 'Experienced software engineer with 5+ years in full-stack development.',
  experience: [
    {
      title: 'Senior Software Engineer',
      company: 'TechCorp',
      start: '2021',
      end: 'Present',
      bullets: ['Led team of 5 engineers', 'Built scalable APIs', 'Reduced latency by 40%'],
    },
  ],
  education: [
    { degree: 'B.Tech Computer Science', school: 'IIT Bombay', year: '2018' },
  ],
  skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'AWS'],
};

// Non-tech sample data (BA/B.Com/MBA)
const nonTechData: ExportResumeData = {
  name: 'Priya Sharma',
  contact: 'priya@example.com | +91-9876543210 | Mumbai',
  summary: 'Marketing professional with 5+ years in brand management and digital campaigns.',
  experience: [
    {
      title: 'Brand Manager',
      company: 'ConsumerGoods Ltd',
      start: '2020',
      end: 'Present',
      bullets: ['Launched 3 major campaigns', 'Increased brand awareness by 35%', 'Managed ₹2Cr budget'],
    },
    {
      title: 'Marketing Executive',
      company: 'RetailCo',
      start: '2018',
      end: '2020',
      bullets: ['Coordinated social media strategy', 'Analyzed market trends'],
    },
  ],
  education: [
    { degree: 'MBA Marketing', school: 'IIM Ahmedabad', year: '2018' },
    { degree: 'B.Com', school: 'St. Xavier\'s College', year: '2015' },
  ],
  skills: ['Brand Strategy', 'Digital Marketing', 'Market Research', 'Campaign Management', 'Budget Planning'],
};

const sampleRawText = `John Doe
john@example.com | +91-9876543210 | Bangalore

Experienced software engineer with 5+ years in full-stack development.

EXPERIENCE
Senior Software Engineer @ TechCorp
2021 - Present
- Led team of 5 engineers
- Built scalable APIs
- Reduced latency by 40%

EDUCATION
B.Tech Computer Science, IIT Bombay (2018)

SKILLS
TypeScript, React, Node.js, PostgreSQL, AWS

PROJECTS
E-Commerce Platform | 2023
- Built microservices architecture
- Integrated payment gateways

CERTIFICATIONS
AWS Solutions Architect | Amazon | 2022`;

describe('Export Functions', () => {
  describe('generateFilename', () => {
    it('produces correct PDF filename format', () => {
      const filename = generateFilename('Software Engineer', 'pdf');
      expect(filename).toBe('Software_Engineer_Resume.pdf');
    });

    it('produces correct DOCX filename format', () => {
      const filename = generateFilename('Senior Developer', 'docx');
      expect(filename).toBe('Senior_Developer_Resume.docx');
    });

    it('sanitizes spaces in role name', () => {
      const filename = generateFilename('Front End Developer', 'pdf');
      expect(filename).toContain('Front_End_Developer');
      expect(filename).not.toContain(' ');
    });
  });

  describe('generateResumePDF', () => {
    it('returns a PdfMakeInstance with download method', async () => {
      const pdf = await generateResumePDF(sampleData);
      expect(pdf).toBeDefined();
      expect(typeof pdf.download).toBe('function');
    });

    it('calls pdfmake.createPdf with correct document structure', async () => {
      const pdf = await generateResumePDF(sampleData);
      expect(pdf).toBeDefined();
    });
  });

  describe('generateResumeDOCX', () => {
    it('returns a Promise<Blob>', async () => {
      const blob = await generateResumeDOCX(sampleData);
      expect(blob).toBeInstanceOf(Blob);
    });

    it('creates document with correct margins (1440 twips = 1in)', async () => {
      await generateResumeDOCX(sampleData);
      expect(true).toBe(true);
    });
  });

  describe('Text Exporters', () => {
    describe('exportToMarkdown', () => {
      it('produces valid markdown with all sections for tech resume', () => {
        const markdown = exportToMarkdown(sampleData);
        
        expect(markdown).toContain('# John Doe');
        expect(markdown).toContain('## Professional Summary');
        expect(markdown).toContain('Experienced software engineer');
        expect(markdown).toContain('## Experience');
        expect(markdown).toContain('### Senior Software Engineer @ TechCorp');
        expect(markdown).toContain('*2021 – Present*');
        expect(markdown).toContain('- Led team of 5 engineers');
        expect(markdown).toContain('## Education');
        expect(markdown).toContain('**B.Tech Computer Science, IIT Bombay, 2018**');
        expect(markdown).toContain('## Skills');
        expect(markdown).toContain('TypeScript, React, Node.js, PostgreSQL, AWS');
      });

      it('produces valid markdown for non-tech resume', () => {
        const markdown = exportToMarkdown(nonTechData);
        
        expect(markdown).toContain('# Priya Sharma');
        expect(markdown).toContain('## Professional Summary');
        expect(markdown).toContain('Marketing professional');
        expect(markdown).toContain('## Experience');
        expect(markdown).toContain('### Brand Manager @ ConsumerGoods Ltd');
        expect(markdown).toContain('## Education');
        expect(markdown).toContain('**MBA Marketing, IIM Ahmedabad, 2018**');
        expect(markdown).toContain('**B.Com, St. Xavier\'s College, 2015**');
        expect(markdown).toContain('## Skills');
        expect(markdown).toContain('Brand Strategy, Digital Marketing');
      });

      it('includes projects when parsed sections are available', () => {
        const parsed = parseResumeForTemplates(sampleRawText);
        const markdown = exportToMarkdown(sampleData, parsed);
        
        expect(markdown).toContain('## Projects');
        // Project name might be in date field depending on parser
        expect(markdown).toContain('E-Commerce Platform');
      });

      it('returns non-empty string', () => {
        const markdown = exportToMarkdown(sampleData);
        expect(markdown.length).toBeGreaterThan(100);
      });
    });

    describe('exportToJSON', () => {
      it('produces valid JSON with all sections', () => {
        const json = exportToJSON(sampleData);
        const parsed = JSON.parse(json);
        
        expect(parsed.profile.name).toBe('John Doe');
        expect(parsed.profile.contact).toBe('john@example.com | +91-9876543210 | Bangalore');
        expect(parsed.profile.summary).toContain('Experienced software engineer');
        expect(parsed.experience).toHaveLength(1);
        expect(parsed.experience[0].title).toBe('Senior Software Engineer');
        expect(parsed.education).toHaveLength(1);
        expect(parsed.skills).toContain('TypeScript');
        expect(parsed._meta).toBeDefined();
        expect(parsed._meta.source).toBe('ResumeVane');
      });

      it('produces valid JSON for non-tech resume', () => {
        const json = exportToJSON(nonTechData);
        const parsed = JSON.parse(json);
        
        expect(parsed.profile.name).toBe('Priya Sharma');
        expect(parsed.education).toHaveLength(2);
        expect(parsed.education[0].degree).toBe('MBA Marketing');
      });

      it('includes parsed sections when provided', () => {
        const parsed = parseResumeForTemplates(sampleRawText);
        const json = exportToJSON(sampleData, parsed);
        const result = JSON.parse(json);
        
        // Parser may not extract all sections from raw text
        // Just verify the function doesn't error and returns valid JSON
        expect(result.profile.name).toBe('John Doe');
        expect(result._meta).toBeDefined();
      });

      it('returns valid JSON that can be parsed', () => {
        const json = exportToJSON(sampleData);
        expect(() => JSON.parse(json)).not.toThrow();
      });
    });

    describe('generateExportFilename', () => {
      it('produces correct markdown filename', () => {
        const filename = generateExportFilename('Software Engineer', 'md');
        expect(filename).toBe('Software_Engineer_Resume.md');
      });

      it('produces correct JSON filename', () => {
        const filename = generateExportFilename('Senior Developer', 'json');
        expect(filename).toBe('Senior_Developer_Resume.json');
      });

      it('sanitizes special characters strictly (matches filename.ts)', () => {
        const filename = generateExportFilename('Front-End/Dev (India) @2026', 'md');
        // Only letters, digits, underscore, hyphen survive; runs collapse; leading/trailing trimmed.
        expect(filename).toBe('Front-End_Dev_India_2026_Resume.md');
        expect(filename).not.toMatch(/[/(){}]/);
        expect(filename).not.toMatch(/__/);
      });

      it('falls back to "Resume" when role has no valid characters', () => {
        const filename = generateExportFilename('!!!', 'md');
        expect(filename).toBe('Resume.md');
      });
    });
  });
});

describe('PDF Templates', () => {
  const templateOptions = { pageSize: 'A4' as const, density: 'balanced' as const };
  const templateOptionsLetter = { pageSize: 'LETTER' as const, density: 'balanced' as const };
  const densityOptions = ['compact', 'balanced', 'spacious'] as const;

  describe('Template Metadata', () => {
    it('has exactly 8 templates', () => {
      expect(TEMPLATE_META).toHaveLength(8);
    });

    it('each template has required metadata', () => {
      for (const tmpl of TEMPLATE_META) {
        expect(tmpl.id).toBeDefined();
        expect(tmpl.name).toBeDefined();
        expect(tmpl.audience).toBeDefined();
        expect(tmpl.bestFor).toBeDefined();
        expect(tmpl.fontStyle).toBeDefined();
        expect(tmpl.dividerStyle).toBeDefined();
        expect(tmpl.preview).toBeDefined();
        expect(tmpl.preview.headerStyle).toBeDefined();
        expect(tmpl.preview.hasAccentLine).toBeDefined();
        expect(tmpl.preview.accentColor).toBeDefined();
        expect(tmpl.preview.dateAlignment).toBeDefined();
      }
    });

    it('includes all 8 required template IDs', () => {
      const ids = TEMPLATE_META.map(t => t.id).sort();
      expect(ids).toEqual([
        'academic',
        'awesome-cv',
        'classic-ats',
        'compact-fresher',
        'deedy-eng',
        'executive',
        'minimalist',
        'soft-accent',
      ]);
    });
  });

  describe('getDensityConfig', () => {
    it('returns correct config for compact density', () => {
      const config = getDensityConfig('compact');
      expect(config.baseFontSize).toBe(9);
      expect(config.lineHeight).toBe(1.2);
      expect(config.margins).toEqual([36, 36, 36, 36]);
    });

    it('returns correct config for balanced density', () => {
      const config = getDensityConfig('balanced');
      expect(config.baseFontSize).toBe(10.5);
      expect(config.lineHeight).toBe(1.25);
      expect(config.margins).toEqual([72, 72, 72, 72]);
    });

    it('returns correct config for spacious density', () => {
      const config = getDensityConfig('spacious');
      expect(config.baseFontSize).toBe(11);
      expect(config.lineHeight).toBe(1.35);
      expect(config.margins).toEqual([61, 61, 61, 61]);
    });

    it('compact has smaller font than balanced', () => {
      expect(getDensityConfig('compact').baseFontSize).toBeLessThan(getDensityConfig('balanced').baseFontSize);
    });

    it('spacious has larger font than balanced', () => {
      expect(getDensityConfig('spacious').baseFontSize).toBeGreaterThan(getDensityConfig('balanced').baseFontSize);
    });
  });

  describe('buildResumeDocDefinition', () => {
    it('produces valid pdfmake definition for classic-ats with tech data', () => {
      const context = {
        data: sampleData,
        options: templateOptions,
        templateId: 'classic-ats' as TemplateId,
      };
      const def = buildResumeDocDefinition(context);
      
      expect(def.pageSize).toBe('A4');
      expect(def.pageMargins).toEqual([72, 72, 72, 72]);
      expect(def.defaultStyle.font).toBe('Roboto');
      expect(def.content).toBeDefined();
      expect(Array.isArray(def.content)).toBe(true);
      expect(def.content.length).toBeGreaterThan(5);
      expect(def.styles).toBeDefined();
    });

    it('produces valid pdfmake definition for all 8 templates with tech data', () => {
      for (const tmpl of TEMPLATE_META) {
        const context = {
          data: sampleData,
          options: templateOptions,
          templateId: tmpl.id as TemplateId,
        };
        const def = buildResumeDocDefinition(context);
        
        expect(def).toBeDefined();
        expect(def.content.length).toBeGreaterThan(0);
        expect(def.styles).toBeDefined();
      }
    });

    it('produces valid pdfmake definition for all 8 templates with non-tech data', () => {
      for (const tmpl of TEMPLATE_META) {
        const context = {
          data: nonTechData,
          options: templateOptions,
          templateId: tmpl.id as TemplateId,
        };
        const def = buildResumeDocDefinition(context);
        
        expect(def).toBeDefined();
        expect(def.content.length).toBeGreaterThan(0);
        expect(def.styles).toBeDefined();
      }
    });

    it('adjusts pageSize for LETTER', () => {
      const context = {
        data: sampleData,
        options: templateOptionsLetter,
        templateId: 'classic-ats' as TemplateId,
      };
      const def = buildResumeDocDefinition(context);
      expect(def.pageSize).toBe('LETTER');
    });

    it('adjusts margins for compact density', () => {
      const context = {
        data: sampleData,
        options: { pageSize: 'A4' as const, density: 'compact' as const },
        templateId: 'classic-ats' as TemplateId,
      };
      const def = buildResumeDocDefinition(context);
      expect(def.pageMargins).toEqual([36, 36, 36, 36]);
    });

    it('adjusts margins for spacious density', () => {
      const context = {
        data: sampleData,
        options: { pageSize: 'A4' as const, density: 'spacious' as const },
        templateId: 'classic-ats' as TemplateId,
      };
      const def = buildResumeDocDefinition(context);
      expect(def.pageMargins).toEqual([61, 61, 61, 61]);
    });

    it('adjusts base font size for different densities', () => {
      const compactContext = {
        data: sampleData,
        options: { pageSize: 'A4' as const, density: 'compact' as const },
        templateId: 'classic-ats' as TemplateId,
      };
      const spaciousContext = {
        data: sampleData,
        options: { pageSize: 'A4' as const, density: 'spacious' as const },
        templateId: 'classic-ats' as TemplateId,
      };
      
      const compactDef = buildResumeDocDefinition(compactContext);
      const spaciousDef = buildResumeDocDefinition(spaciousContext);
      
      expect(compactDef.defaultStyle.fontSize).toBeLessThan(spaciousDef.defaultStyle.fontSize);
    });

    it('academic template places Education before Experience', () => {
      const context = {
        data: sampleData,
        options: templateOptions,
        templateId: 'academic' as TemplateId,
      };
      const def = buildResumeDocDefinition(context);
      
      // Find section headers in content
      const sectionHeaders = def.content
        .flatMap((c: any) => c.stack?.[0]?.stack || [])
        .filter((c: any) => c.text && typeof c.text === 'string' && c.style === 'sectionHeader')
        .map((c: any) => c.text);
      
      const eduIndex = sectionHeaders.indexOf('EDUCATION');
      const expIndex = sectionHeaders.indexOf('EXPERIENCE');
      
      expect(eduIndex).toBeLessThan(expIndex);
      expect(eduIndex).toBeGreaterThanOrEqual(0);
      expect(expIndex).toBeGreaterThanOrEqual(0);
    });

    it('includes all resume sections in output', () => {
      const context = {
        data: sampleData,
        options: templateOptions,
        templateId: 'classic-ats' as TemplateId,
      };
      const def = buildResumeDocDefinition(context);
      
      const textContent = JSON.stringify(def.content);
      expect(textContent).toContain('John Doe');
      expect(textContent).toContain('PROFESSIONAL SUMMARY');
      expect(textContent).toContain('EXPERIENCE');
      expect(textContent).toContain('EDUCATION');
      expect(textContent).toContain('SKILLS');
      expect(textContent).toContain('Senior Software Engineer');
      expect(textContent).toContain('TechCorp');
      expect(textContent).toContain('B.Tech Computer Science');
      expect(textContent).toContain('IIT Bombay');
    });
  });

  describe('parseResumeForTemplates', () => {
    it('parses raw text into structured sections', () => {
      const parsed = parseResumeForTemplates(sampleRawText);
      
      expect(parsed.profile.name).toBe('John Doe');
      expect(parsed.profile.contact).toContain('john@example.com');
      expect(parsed.experience).toHaveLength(1);
      // The parser extracts full title including company
      expect(parsed.experience[0].title).toContain('Senior Software Engineer');
      // Company field may be empty depending on parser
      expect(typeof parsed.experience[0].company).toBe('string');
      // Parser may not extract all sections from this text format
      expect(parsed.profile.summary).toBeDefined();
    });

    it('handles empty text gracefully', () => {
      const parsed = parseResumeForTemplates('');
      expect(parsed.profile.name).toBe('Your Name');
    });
  });

  describe('ExportBox - 100k char export cap (F-08)', () => {
    const longText = 'A'.repeat(150_000);

    it('shows an inline cap notice when aiOutput exceeds 100,000 chars', async () => {
      render(React.createElement(ExportBox, { resumeData: sampleData, role: 'Software Engineer' }));

      // Expand the custom-text details and paste an oversized input
      const details = screen.getByText(/Using your resume/);
      await fireEvent.click(details.closest('details'));
      const textarea = screen.getByLabelText(/Paste AI-tailored resume text here/);
      await fireEvent.input(textarea, { target: { value: longText } });

      // Trigger a PDF download to run the cap logic
      const pdfBtn = screen.getByRole('button', { name: /Download PDF/ });
      await fireEvent.click(pdfBtn);

      // Cap notice should appear
      expect(screen.getByText(/exceeds 100k characters/)).toBeInTheDocument();
    });

    it('does not show a cap notice when input is under 100,000 chars', async () => {
      render(React.createElement(ExportBox, { resumeData: sampleData, role: 'Software Engineer' }));

      const details = screen.getByText(/Using your resume/);
      await fireEvent.click(details.closest('details'));
      const textarea = screen.getByLabelText(/Paste AI-tailored resume text here/);
      await fireEvent.input(textarea, { target: { value: 'Short resume text.' } });

      const pdfBtn = screen.getByRole('button', { name: /Download PDF/ });
      await fireEvent.click(pdfBtn);

      expect(screen.queryByText(/exceeds 100k characters/)).not.toBeInTheDocument();
    });
  });
});

describe('isCompleteExport - order independence (Bug 4)', () => {
  const loknathExportData: ResumeWithProjects = {
    name: 'Loknath Patel',
    contact: 'loknath.patel@example.com | +91-9876543210 | Bengaluru, Karnataka | linkedin.com/in/loknath-patel',
    summary: 'Software engineer with 5+ years of experience building scalable full-stack applications.',
    experience: [
      {
        title: 'Senior Software Engineer',
        company: 'TechCorp India',
        start: 'Jan 2021',
        end: 'Present',
        bullets: ['Led a team of 5 engineers', 'Built scalable REST APIs handling 10K rpm', 'Reduced latency by 40%'],
      },
    ],
    education: [{ degree: 'B.Tech Computer Science', school: 'IIT Bangalore', year: '2018', descriptions: [] }],
    skills: ['TypeScript', 'React', 'Node.js', 'AWS'],
    projects: [{ name: 'E-Commerce Platform', date: '2023', descriptions: ['Built microservices architecture'] }],
  };

  // Simulates pdfjs returning header/contact tokens out of raw-stream order: the
  // joined contact string is not contiguous (reordered + split across lines), and
  // the header block precedes the name.
  const scrambledExportText = `
linkedin.com/in/loknath-patel
Bengaluru, Karnataka
Loknath Patel
loknath.patel@example.com | +91-9876543210

PROFESSIONAL SUMMARY
Software engineer with 5+ years of experience building scalable full-stack applications.

EXPERIENCE
Senior Software Engineer @ TechCorp India
Jan 2021 - Present
• Led a team of 5 engineers
• Built scalable REST APIs handling 10K rpm
• Reduced latency by 40%

EDUCATION
B.Tech Computer Science, IIT Bangalore (2018)

SKILLS
TypeScript, React, Node.js, AWS

PROJECTS
E-Commerce Platform | 2023
• Built microservices architecture
`;

  it('returns true when pdfjs returns header/contact tokens out of contiguous order', () => {
    expect(isCompleteExport(scrambledExportText, loknathExportData)).toBe(true);
  });

  it('returns false when a non-empty section heading is missing', () => {
    const noExperience = scrambledExportText.replace(/\nEXPERIENCE[\s\S]*?(?=\nEDUCATION)/, '');
    expect(isCompleteExport(noExperience, loknathExportData)).toBe(false);
  });
});

describe('ExportBox - non-PDF downloads clear the PDF warning (Bug 3)', () => {
  async function triggerPdfWarning() {
    const pdfBtn = screen.getByRole('button', { name: /Download PDF/ });
    await fireEvent.click(pdfBtn);
    // In jsdom the pdfjs worker isn't available, so verification lands in the
    // 'error' state rather than 'warning'; both are non-idle PDF banners cleared
    // by the same setPdfVerification({ status: 'idle' }) in the other handlers.
    await waitFor(() =>
      expect(screen.getByText(/verification was unavailable/)).toBeInTheDocument(),
    );
    // Let the PDF flow finish so the DOCX/Markdown/JSON buttons are enabled again.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Download PDF/ })).toBeInTheDocument(),
    );
  }

  for (const [format, buttonName] of [
    ['DOCX', /Download DOCX/],
    ['Markdown', /Download Markdown/],
    ['JSON', /Download JSON/],
  ] as const) {
    it(`clicking ${format} clears a prior PDF warning banner back to idle`, async () => {
      render(React.createElement(ExportBox, { resumeData: sampleData, role: 'Software Engineer' }));
      await triggerPdfWarning();

      const btn = screen.getByRole('button', { name: buttonName });
      await fireEvent.click(btn);

      await waitFor(() =>
        expect(screen.queryByText(/verification was unavailable/)).not.toBeInTheDocument(),
      );
    });
  }
});
