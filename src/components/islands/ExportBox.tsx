'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { createPdfBlob } from '../../lib/export/pdfmake';
import { generateResumeDOCX, type ResumeWithProjects } from '../../lib/export/docx';
import { buildResumeDocDefinition, TEMPLATE_META, parseResumeForTemplates } from '../../lib/export/pdfTemplates';
import type { ParsedResumeSections, TemplateId, TemplateOptions } from '../../lib/export/pdfTemplates';
import type { PdfTextItem } from './PDFExtractor';
import { exportToMarkdown, exportToJSON } from '../../lib/export/textExporters';
import fileSaver from 'file-saver';
import { generateCandidateFilename, isPlaceholderIdentity } from '../../lib/utils/filename';
import { loadPdfjs } from '../../lib/export/pdfExtractor';
import { HoverFillButton } from '@/components/ui/HoverFillButton';
import { formatSkillsForExport } from '../../lib/analysis/resumeParser';

const { saveAs } = fileSaver;

interface ExportBoxProps {
  resumeData: ResumeWithProjects | null;
  role: string;
  rawResumeText?: string;
  pdfItems?: PdfTextItem[];
  links?: string[];
}

interface PDFVerificationResult {
  status: 'idle' | 'verifying' | 'success' | 'warning' | 'error';
  pageCount?: number;
  textLength?: number;
  message?: string;
  hint?: string;
}

export function isCompleteExport(text: string, data: ResumeWithProjects): boolean {
  if (data.name === 'Your Name' || data.contact === 'email@example.com | +91-XXXXXXXXXX') return false;

  // Collapse all whitespace (pdfjs line wraps included) and normalize so the
  // check is order-independent and tolerant of the pdfjs text stream. Sections
  // and contact tokens no longer need to appear contiguously or in stream order.
  const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const digits = (s: string) => s.replace(/\D/g, '');
  const full = normalize(text);
  const fullCompact = full.replace(/\s+/g, '');
  const fullDigits = digits(full);

  // Candidate name must appear somewhere in the export.
  if (!data.name?.trim() || !full.includes(normalize(data.name))) return false;

  // Contact: each non-empty token (email, phone digits, link handle) must appear
  // somewhere — order-independent, tolerant of '|' separators and line wraps.
  const contactTokens = data.contact
    ?.split(/[\|•]/)
    .flatMap(part => part.trim().split(/\s+/).filter(Boolean))
    .filter(Boolean);
  for (const token of contactTokens) {
    const n = normalize(token);
    const compact = n.replace(/\s+/g, '');
    if (n && full.includes(n)) continue;
    if (compact && fullCompact.includes(compact)) continue;
    // Phone numbers may be spaced/dashed differently in the pdf stream: compare
    // digits only when a substring match fails.
    const d = digits(n);
    if (d.length >= 4 && fullDigits.includes(d)) continue;
    return false;
  }

  // Sections: every non-empty section's heading must appear, and each of its
  // key entries/bullets must appear somewhere after that heading.
  const sections: Array<[string, string[]]> = [
    ['PROFESSIONAL SUMMARY', data.summary ? [data.summary] : []],
    ['EXPERIENCE', data.experience.flatMap(j => [j.title, j.company, j.start, j.end, ...(j.bullets ?? [])])],
    ['EDUCATION', data.education.flatMap(e => [e.degree, e.school, e.year, ...(e.descriptions ?? [])])],
    ['SKILLS', data.skills],
    ['PROJECTS', (data.projects ?? []).flatMap(p => [p.name, p.date, ...(p.descriptions ?? [])])],
  ];

  let hasCore = false;
  for (const [heading, fields] of sections) {
    const nonEmpty = fields.filter(f => f.trim());
    if (nonEmpty.length === 0) continue;

    const pattern = new RegExp(`\\b${escapeRe(normalize(heading))}\\b`);
    const m = full.match(pattern);
    if (!m) return false;
    const afterHeading = m.index! + m[0].length;
    const body = full.slice(afterHeading);

    for (const field of nonEmpty) {
      const fn = normalize(field);
      const fcompact = fn.replace(/\s+/g, '');
      if (fn && body.includes(fn)) continue;
      // Tolerate pdfjs splitting hyphenated / line-wrapped words (e.g. "E-
      // Commerce" extracted as "E- Commerce") by comparing space-stripped text.
      if (fcompact && fullCompact.includes(fcompact)) continue;
      return false;
    }
    if (heading !== 'PROFESSIONAL SUMMARY') hasCore = true;
  }
  return hasCore;
}

function exportData(data: ResumeWithProjects | null, parsed?: ParsedResumeSections): ResumeWithProjects {
  // TemplateBuilder supplies a text preview with empty arrays until the raw resume is parsed.
  if (data && (!parsed || data.experience.length || data.education.length || data.skills.length || data.projects?.length)) {
    return { ...data, projects: data.projects ?? parsed?.projects };
  }
  if (!parsed) throw new Error('Missing resume sections');
  return {
    ...parsed.profile,
    experience: parsed.experience,
    education: parsed.education,
    skills: formatSkillsForExport(parsed.skills),
    projects: parsed.projects,
    additionalSections: parsed.additionalSections,
  };
}

// ---------------------------------------------------------------------------
// Top-level child components (declared outside ExportBox so they never remount
// on selection/click, keeping focused buttons and radios stable).
// ---------------------------------------------------------------------------

// Template card component with distinct miniature document preview
interface TemplateCardProps {
  template: typeof TEMPLATE_META[0];
  isSelected: boolean;
  onSelect: (id: string) => void;
}
function TemplateCard({ template, isSelected, onSelect }: TemplateCardProps) {
  const { preview, fontStyle, dividerStyle, bestFor } = template;
  const caption = template.id === 'academic' ? 'Education first'
    : template.id === 'awesome-cv' ? 'Modern, left-aligned'
    : template.id === 'soft-accent' ? 'Warm copper header'
    : 'Classic, understated';

  const fontClass = fontStyle === 'serif' ? 'font-serif' : fontStyle === 'mono' ? 'font-mono' : 'font-sans';

  const dividerClass = dividerStyle === 'underline' ? 'border-b border-current/40 pb-0.5'
    : dividerStyle === 'left-border' ? 'border-l-2 border-current pl-2'
    : dividerStyle === 'rule' ? 'border-b border-current/20 pb-0.5'
    : 'bg-current/10 rounded px-1.5 py-0.5 inline-block';

  const headerBg = preview.headerStyle === 'band' ? 'bg-[var(--rv-action)] text-[var(--rv-on-action)]'
    : preview.headerStyle === 'centered' ? 'bg-[var(--rv-card)] text-[var(--rv-ink)] flex items-center justify-center'
    : preview.headerStyle === 'split' ? 'bg-[var(--rv-card)] text-[var(--rv-ink)] flex items-center justify-between px-2'
    : 'bg-[var(--rv-brand-tint)] text-[var(--rv-brand)] flex items-center pl-2';

  const accentStyle = { backgroundColor: 'var(--rv-action)' };

  return (
    <div
      className={`template-card relative border-2 transition-colors ${isSelected ? 'border-[var(--rv-brand)]' : 'border-[var(--rv-border)] hover:border-[var(--rv-border-strong)]'} rounded-xl p-2.5 text-left`}
    >
      <div aria-hidden="true" className="template-paper mb-3 rounded border border-[var(--rv-border-strong)] bg-[var(--rv-card)] text-[var(--rv-ink)] overflow-hidden h-44">
        <div className={headerBg}>
          <div className="px-1.5 py-1">
            {preview.headerStyle === 'band' ? (
              <div className="text-white text-[7px] font-bold tracking-wider w-full truncate px-1.5">NAME</div>
            ) : (
              <div className={`text-[7px] ${fontClass} font-bold tracking-wider w-full truncate px-1.5`}>NAME</div>
            )}
            {preview.headerStyle !== 'split' && (
              <div className="text-[5px] text-current/40 min-w-0 truncate">email@domain.com | +91-XXXXXXXXXX</div>
            )}
          </div>
          {preview.headerStyle === 'split' && (
            <div className="px-1.5 text-[6px] text-[var(--rv-ink-muted)] min-w-0 truncate">email@domain.com | +91-XXXXXXXXXX</div>
          )}
        </div>

        {preview.hasAccentLine && (
          <div className="h-0.5 w-full" style={accentStyle} />
        )}

        <div className="p-2 space-y-2">
          {dividerStyle === 'pill' ? (
            <>
              <div className="space-y-0.5">
                <span className={`text-[6px] ${fontClass} font-bold uppercase tracking-wider text-current/70 block mb-0.5 ${dividerClass}`}>EXPERIENCE</span>
                <div className="text-[5px] text-current/50 leading-tight min-w-0">
                  <div className="pl-1">• Software Engineer, TechCorp - Jan 2023</div>
                  <div className="pl-2">• Built REST APIs handling 1M req…</div>
                  <div className="pl-2">• Reduced latency 40% via cach…</div>
                </div>
              </div>
              <div className="mt-1 space-y-0.5">
                <span className={`text-[6px] ${fontClass} font-bold uppercase tracking-wider text-current/70 block mb-0.5 ${dividerClass}`}>SKILLS</span>
                <div className="text-[5px] text-current/50 leading-tight min-w-0 truncate">React · TypeScript · Node · AWS</div>
                <span className={`text-[6px] ${fontClass} font-bold uppercase tracking-wider text-current/70 block mt-0.5 mb-0.5 ${dividerClass}`}>EDUCATION</span>
                <div className="text-[5px] text-current/50 leading-tight min-w-0 truncate">B.Tech Computer Science · 2022</div>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-0.5">
                <div className={`flex items-center gap-1.5 ${dividerClass}`}>
                  <span className={`text-[6px] ${fontClass} font-bold uppercase tracking-wider text-current/70 min-w-0 truncate`}>{template.id === 'academic' ? 'EDUCATION' : 'EXPERIENCE'}</span>
                </div>
                <div className="text-[5px] text-current/50 leading-tight min-w-0">
                  {template.id === 'academic' ? <>
                    <div className="pl-1">MSc Computer Science, 2024</div>
                    <div className="pl-2">State University</div>
                    <div className="pl-2">Research in distributed systems</div>
                  </> : <>
                    <div className="pl-1">Software Engineer · 2023</div>
                    <div className="pl-2">Built release tools for 50 teams</div>
                    <div className="pl-2">Reduced latency by 40%</div>
                  </>}
                </div>
              </div>
              <div className="mt-1 space-y-0.5">
                <div className={`flex items-center gap-1.5 ${dividerClass}`}>
                  <span className={`text-[6px] ${fontClass} font-bold uppercase tracking-wider text-current/70 min-w-0 truncate`}>SKILLS</span>
                </div>
                <div className="text-[5px] text-current/50 leading-tight min-w-0 truncate">React · TypeScript · Node · AWS</div>
              </div>
              <div className="mt-1 space-y-0.5">
                <div className={`flex items-center gap-1.5 ${dividerClass}`}>
                  <span className={`text-[6px] ${fontClass} font-bold uppercase tracking-wider text-current/70 min-w-0 truncate`}>{template.id === 'academic' ? 'RESEARCH' : 'EDUCATION'}</span>
                </div>
                <div className="text-[5px] text-current/50 leading-tight min-w-0 truncate">{template.id === 'academic' ? 'Distributed systems · 2024' : 'B.Tech Computer Science · 2022'}</div>
              </div>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSelect(template.id)}
        className="w-full text-left space-y-1 min-w-0"
        aria-pressed={isSelected}
        aria-label={`Select ${template.name} ${caption} template`}
        title={bestFor}
      >
        <span aria-hidden="true" className="absolute inset-0 rounded-xl" />
        <span className="block font-semibold text-[var(--rv-ink)] text-sm min-w-0">{template.name}</span>{' '}
        <span className="block text-xs text-[var(--rv-ink-muted)] leading-relaxed min-w-0">{caption}</span>
      </button>

      {isSelected && (
        <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[var(--rv-action)] flex items-center justify-center">
          <svg className="w-3 h-3 text-[var(--rv-on-action)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        </div>
      )}
    </div>
  );
}

// Layout control pills
interface LayoutPillGroupProps<T extends string> {
  label: string;
  options: Array<{ value: T; label: string; description: string }>;
  value: T;
  onChange: (v: T) => void;
}
function LayoutPillGroup<T extends string>({ label, options, value, onChange }: LayoutPillGroupProps<T>) {
  return (
    <div className="space-y-2">
      <label className="label text-sm">{label}</label>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 min-h-[36px] rounded-full text-sm font-medium transition-all cursor-pointer ${
              value === opt.value
                ? 'bg-[var(--rv-ink)] text-[var(--rv-on-action)]'
                : 'border border-[var(--rv-border)] bg-[var(--rv-subtle)] text-[var(--rv-ink-secondary)] hover:border-[var(--rv-ink-muted)] hover:bg-[var(--rv-card-elevated)]'
            }`}
            role="radio"
            aria-checked={value === opt.value}
            aria-label={opt.label}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-[var(--rv-ink-muted)] mt-1">
        {options.find((o) => o.value === value)?.description}
      </p>
    </div>
  );
}

export function ExportBox({ resumeData, role, rawResumeText, pdfItems, links }: ExportBoxProps) {
  const [aiOutput, setAiOutput] = useState('');
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'pdf' | 'docx' | 'md' | 'json' | 'complete' | 'error'>('idle');
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Template selection
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>('classic-ats');

  // Layout controls
  const [pageSize, setPageSize] = useState<'A4' | 'LETTER'>('A4');
  const [density, setDensity] = useState<'compact' | 'balanced' | 'spacious'>('balanced');

  // PDF Self-Check
  const [pdfVerification, setPdfVerification] = useState<PDFVerificationResult>({ status: 'idle' });

  // F-08: Cap export text at 100k characters to prevent runaway pdfmake/docx
  // processing on very large pasted inputs.
  const MAX_EXPORT_CHARS = 100_000;
  const [exportCapNotice, setExportCapNotice] = useState<string | null>(null);

  const capExportText = (text: string): string | null => {
    if (text.length > MAX_EXPORT_CHARS) {
      setExportCapNotice(
        `Input text exceeds ${(MAX_EXPORT_CHARS / 1000).toFixed(0)}k characters. Shorten it before exporting; no content has been truncated or downloaded.`
      );
      return null;
    }
    setExportCapNotice(null);
    return text;
  };

  const isDisabled = !resumeData && !aiOutput.trim() && !rawResumeText?.trim();
  const isDownloading = ['pdf', 'docx', 'md', 'json'].includes(downloadStatus);

  // Parse raw resume text for richer sections (projects, certifications, etc.)
  const parsedSections = useMemo(() => {
    const source = aiOutput.trim() || rawResumeText?.trim();
    if (source && source.length > MAX_EXPORT_CHARS) return undefined;
    if (source || resumeData?.projects?.length) {
      const parsed = aiOutput.trim()
        ? parseResumeForTemplates(source ?? '')
        : parseResumeForTemplates(source ?? '', pdfItems, links);
      return { ...parsed, projects: aiOutput.trim() ? parsed.projects : resumeData?.projects ?? parsed.projects };
    }
    return undefined;
  }, [aiOutput, rawResumeText, resumeData, pdfItems, links]);

  // Build template options from UI state
  const templateOptions: TemplateOptions = useMemo(() => ({
    pageSize,
    density,
  }), [pageSize, density]);

  // Clear stale verification whenever paper size, template, or density changes.
  useEffect(() => {
    setPdfVerification({ status: 'idle' });
    setExportCapNotice(null);
  }, [pageSize, density, selectedTemplate]);

  // Generate PDF with selected template
  const handlePDFDownload = useCallback(async () => {
    const sourceData = aiOutput.trim() ? null : resumeData;
    const sourceText = capExportText((aiOutput.trim() || rawResumeText?.trim()) || '');
    if (sourceText === null) return;

    if (!sourceData && !sourceText) return;

    setDownloadStatus('pdf');
    setDownloadError(null);
    setPdfVerification({ status: 'idle' });

    try {
      // The installed pdfmake 0.2 runtime uses callbacks; the 0.3 typings use promises.
      const sections = sourceData ? parsedSections : parseResumeForTemplates(sourceText);
      const expected = exportData(sourceData, sections);
      const context = {
        data: expected,
        options: templateOptions,
        templateId: selectedTemplate,
        parsedSections: sections,
      };
      const docDefinition = buildResumeDocDefinition(context);
      const filename = generateCandidateFilename(resumeData?.name, 'pdf');
      const blob = await createPdfBlob(docDefinition);

      // --- PDF Self-Check (Reactive Resume UX) ---
      setPdfVerification({ status: 'verifying' });

      let pageCount = 0;
      let textLength = 0;
      let verified = false;

      try {
        const pdfjs = await loadPdfjs();
        const arrayBuffer = await blob.arrayBuffer();
        const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
        let verifyTimer: ReturnType<typeof setTimeout> | undefined;
        const pdfDoc = await Promise.race([
          loadingTask.promise,
          new Promise<never>((_, reject) => {
            verifyTimer = setTimeout(() => {
              loadingTask.destroy();
              reject(new Error('PDF verification timed out'));
            }, 10_000);
          }),
        ]).finally(() => clearTimeout(verifyTimer));

        let fullText = '';
        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          const page = await pdfDoc.getPage(pageNum);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .filter((item: any) => item.str && typeof item.str === 'string')
            .map((item: any) => item.str)
            .join(' ');
          fullText += pageText + '\n';
        }

        textLength = fullText.trim().length;
        pageCount = pdfDoc.numPages;
        await pdfDoc.destroy();

        verified = isCompleteExport(fullText, expected);

        if (verified) {
          const message = `Verified: Name, contact details and core resume sections were extracted (${pageCount} page${pageCount !== 1 ? 's' : ''})`;
          let hint: string | undefined;

          if (pageCount > 1) {
            hint =
              density === 'compact'
                ? 'The resume spans more than one page even in Compact mode. Try shortening the content.'
                : 'Tip: Switch to Compact (Fit 1 Page) to fit on a single page.';
          }

          setPdfVerification({
            status: 'success',
            pageCount,
            textLength,
            message,
            hint,
          });
        } else {
          // Honest warning: verification could not confirm fidelity, but do not
          // block the download. Surface missing identity before format selection
          // is handled by the caller; here we warn and still deliver the file.
          const missingIdentity = !resumeData?.name || resumeData.name === 'Your Name' || isPlaceholderIdentity(resumeData?.name ?? '');
          setPdfVerification({
            status: 'warning',
            pageCount,
            textLength,
            message: missingIdentity
              ? 'Could not confirm a candidate name in the export. Download still available; review the PDF before applying.'
              : 'PDF check could not confirm all expected sections. Download still available; review the PDF before applying.',
          });
        }

        // Honest notice when the PDF exceeds 20 pages instead of silently truncating.
        if (pageCount > 20) {
          setPdfVerification(prev => ({
            ...prev,
            status: 'warning' as const,
            message: (prev.message || '') + ` The PDF spans ${pageCount} pages — consider trimming content for a tighter resume.`,
          }));
        }
      } catch (verifyError) {
        setPdfVerification({
          status: 'error',
          message: 'PDF generated. Automatic text verification was unavailable; review the download before applying.',
        });
      }
      saveAs(blob, filename);
      setDownloadStatus('complete');
      setTimeout(() => setDownloadStatus('idle'), 2000);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'Failed to generate PDF. Please try again.');
      setDownloadStatus('error');
      setTimeout(() => setDownloadStatus('idle'), 3000);
    }
  }, [resumeData, aiOutput, rawResumeText, selectedTemplate, templateOptions, parsedSections, density]);

  const handleDOCXDownload = useCallback(async () => {
    const sourceText = capExportText(aiOutput.trim());
    if (sourceText === null) return;
    if (!resumeData && !sourceText && !rawResumeText?.trim()) return;
    setDownloadStatus('docx');
    setDownloadError(null);
    setPdfVerification({ status: 'idle' });
    try {
      const blob = await generateResumeDOCX(exportData(sourceText ? null : resumeData, parsedSections), {
        templateId: selectedTemplate,
        pageSize,
        density,
      });
      const filename = generateCandidateFilename(resumeData?.name, 'docx');
      saveAs(blob, filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('DOCX generation failed:', error);
      setDownloadError('Failed to generate DOCX. Please try again.');
      setDownloadStatus('error');
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [resumeData, aiOutput, rawResumeText, parsedSections, selectedTemplate, pageSize, density]);

  const handleMarkdownDownload = useCallback(() => {
    const sourceText = capExportText(aiOutput.trim());
    if (sourceText === null) return;
    if (!resumeData && !sourceText && !rawResumeText?.trim()) return;
    setDownloadStatus('md');
    setDownloadError(null);
    setPdfVerification({ status: 'idle' });
    try {
      const data = exportData(sourceText ? null : resumeData, parsedSections);
      const markdown = exportToMarkdown(data, parsedSections);
      const blob = new Blob([markdown], { type: 'text/markdown' });
      const filename = generateCandidateFilename(resumeData?.name, 'md');
      saveAs(blob, filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('Markdown export failed:', error);
      setDownloadError('Failed to generate Markdown. Please try again.');
      setDownloadStatus('error');
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [resumeData, aiOutput, rawResumeText, parsedSections]);

  const handleJSONDownload = useCallback(() => {
    const sourceText = capExportText(aiOutput.trim());
    if (sourceText === null) return;
    if (!resumeData && !sourceText && !rawResumeText?.trim()) return;
    setDownloadStatus('json');
    setDownloadError(null);
    setPdfVerification({ status: 'idle' });
    try {
      const data = exportData(sourceText ? null : resumeData, parsedSections);
      const json = exportToJSON(data, parsedSections);
      const blob = new Blob([json], { type: 'application/json' });
      const filename = generateCandidateFilename(resumeData?.name, 'json');
      saveAs(blob, filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('JSON export failed:', error);
      setDownloadError('Failed to generate JSON. Please try again.');
      setDownloadStatus('error');
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [resumeData, aiOutput, rawResumeText, parsedSections]);

  return (
    <section className="export-panel" aria-labelledby="export-heading">
      <h2 id="export-heading" className="text-xl font-semibold text-[var(--rv-ink)] mb-4">Export Your Resume</h2>

      {/* AI Output Textarea — always rendered in a stable disclosure so the
           control never unmounts on first keystroke (prevents focus loss). */}
      <details
        className="mb-6 group border border-[var(--rv-border)] rounded-lg"
        open={!resumeData && !rawResumeText?.trim() && !aiOutput.trim()}
      >
        <summary className="flex items-center justify-between p-3 bg-[var(--rv-subtle)] rounded-lg cursor-pointer list-none hover:bg-[var(--rv-card)] transition-colors font-medium text-[var(--rv-ink)]">
          <span>{aiOutput.trim() ? 'Using custom resume text' : 'Using your resume'} · Edit text</span>
          <svg className="w-4 h-4 text-[var(--rv-ink-muted)] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </summary>
        <div className="p-4">
          <label htmlFor="ai-output" className="label block mb-2 text-sm">
            Paste AI-tailored resume text here (optional)
          </label>
          <textarea
            id="ai-output"
            value={aiOutput}
            onChange={(e) => setAiOutput(e.target.value)}
            placeholder="Paste AI-tailored resume text here..."
            maxLength={50000}
            rows={aiOutput.trim() || (!resumeData && !rawResumeText?.trim()) ? 8 : 6}
            className="textarea text-sm"
            aria-describedby="ai-output-hint"
          />
          <p id="ai-output-hint" className="mt-1 text-xs text-[var(--rv-ink-muted)]">
            Maximum 50,000 characters. This text is not sent to any server.
          </p>
        </div>
      </details>

      {exportCapNotice && (
        <div className="mb-4 p-3 bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)] rounded-lg text-sm" role="alert">
          {exportCapNotice}
        </div>
      )}

      {downloadError && (
        <div className="mb-4 p-3 bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)] rounded-lg text-sm" role="alert">
          {downloadError}
        </div>
      )}

      {/* Template Picker */}
      <div className="mb-6" aria-labelledby="template-heading">
        <h3 id="template-heading" className="label mb-3">Choose Template</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" role="group" aria-label="Resume template">
          {TEMPLATE_META.filter(template => ['classic-ats', 'awesome-cv', 'academic', 'soft-accent'].includes(template.id)).map((template) => (
            <TemplateCard key={template.id} template={template} isSelected={selectedTemplate === template.id} onSelect={(id) => setSelectedTemplate(id as TemplateId)} />
          ))}
        </div>
        <p className="mt-2 text-xs text-[var(--rv-ink-muted)]">
          All templates are 100% single-column ATS-safe. Preview shows header style, accent line, and date alignment.
        </p>
      </div>

      {/* Layout Controls */}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4" aria-labelledby="layout-heading">
        <h3 id="layout-heading" className="label mb-3 md:col-span-2">Layout Settings</h3>

        <LayoutPillGroup
          label="Paper Size"
          options={[
            { value: 'A4', label: 'A4 (Global)', description: 'Standard A4 size 210×297mm' },
            { value: 'LETTER', label: 'US Letter', description: 'US Letter size 8.5×11in' },
          ]}
          value={pageSize}
          onChange={setPageSize}
        />

        <LayoutPillGroup
          label="Page Fit / Density"
          options={[
            { value: 'compact', label: 'Compact', description: 'Tight spacing, smaller fonts, 0.5in margins' },
            { value: 'balanced', label: 'Balanced', description: 'Standard spacing, readable fonts, 1in margins' },
            { value: 'spacious', label: 'Spacious', description: 'Generous whitespace, larger fonts, 0.85in margins' },
          ]}
          value={density}
          onChange={setDensity}
        />
      </div>

      {/* Export actions — natural-width buttons, flex-wrap, no full-width bars. */}
      <div className="mb-6" role="group" aria-label="Export options">
        <h3 className="label mb-3">Export Your Resume</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Export formats">
          <HoverFillButton onClick={handlePDFDownload} disabled={isDisabled || isDownloading} variant="outline" active={downloadStatus === 'pdf'} showArrow className="px-4 py-2 text-sm font-semibold" aria-live="polite">
            {downloadStatus === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
          </HoverFillButton>
          <HoverFillButton onClick={handleDOCXDownload} disabled={isDisabled || isDownloading} variant="outline" active={downloadStatus === 'docx'} showArrow className="px-4 py-2 text-sm font-semibold" aria-live="polite">
            {downloadStatus === 'docx' ? 'Generating DOCX...' : 'Download DOCX'}
          </HoverFillButton>
          <HoverFillButton onClick={handleMarkdownDownload} disabled={isDisabled || isDownloading} variant="outline" active={downloadStatus === 'md'} showArrow className="px-4 py-2 text-sm font-semibold" aria-live="polite">
            {downloadStatus === 'md' ? 'Generating...' : 'Download Markdown'}
          </HoverFillButton>
          <HoverFillButton onClick={handleJSONDownload} disabled={isDisabled || isDownloading} variant="outline" active={downloadStatus === 'json'} showArrow className="px-4 py-2 text-sm font-semibold" aria-live="polite">
            {downloadStatus === 'json' ? 'Generating...' : 'Download JSON'}
          </HoverFillButton>
        </div>
      </div>

      {/* PDF Self-Check Status Badge */}
      {pdfVerification.status !== 'idle' && (
        <div className="mt-4" role="status" aria-live="polite">
          {pdfVerification.status === 'verifying' && (
            <div className="flex items-center gap-2 text-sm text-[var(--rv-brand)] bg-[var(--rv-brand-tint)] border border-[var(--rv-brand)]/30 rounded-lg p-3">
              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Verifying exported PDF...
            </div>
          )}

          {pdfVerification.status === 'success' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 rounded-lg p-3">
              <div className="flex items-center gap-2 text-[var(--rv-success)]">
                <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span className="font-medium">{pdfVerification.message}</span>
              </div>
              {pdfVerification.hint && (
                <div className="flex items-center gap-1.5 text-[var(--rv-warning)] bg-[var(--rv-warning-bg)]/50 border border-[var(--rv-warning)]/30 rounded px-2 py-1 text-xs">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{pdfVerification.hint}</span>
                </div>
              )}
            </div>
          )}

          {pdfVerification.status === 'warning' && (
            <div className="flex items-center gap-2 text-sm text-[var(--rv-warning)] bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 rounded-lg p-3">
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{pdfVerification.message}</span>
            </div>
          )}

          {pdfVerification.status === 'error' && (
            <div className="flex items-center gap-2 text-sm text-[var(--rv-danger)] bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 rounded-lg p-3">
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span>{pdfVerification.message}</span>
            </div>
          )}
        </div>
      )}

      {!resumeData && !aiOutput.trim() && (
        <p className="mt-3 text-sm text-[var(--rv-ink-muted)] text-center" role="status">
          Upload a resume or paste tailored text above to download.
        </p>
      )}

      {downloadStatus === 'complete' && (resumeData || aiOutput.trim()) && (
        <p className="mt-3 text-sm text-[var(--rv-success)] text-center" role="status" aria-live="polite">
          Download started successfully!
        </p>
      )}
    </section>
  );
}
