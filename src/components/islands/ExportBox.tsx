'use client';

import { useState, useCallback, useMemo } from 'react';
import { generateResumePDF } from '../../lib/export/pdfmake';
import { generateResumeDOCX, type ResumeWithProjects } from '../../lib/export/docx';
import { buildResumeDocDefinition, TEMPLATE_META, parseResumeForTemplates } from '../../lib/export/pdfTemplates';
import type { ParsedResumeSections, TemplateId, TemplateOptions } from '../../lib/export/pdfTemplates';
import { exportToMarkdown, exportToJSON, generateExportFilename } from '../../lib/export/textExporters';
import fileSaver from 'file-saver';
import { generateFilename } from '../../lib/utils/filename';
import { loadPdfjs } from '../../lib/export/pdfExtractor';
import { HoverFillButton } from '@/components/ui/HoverFillButton';

const { saveAs } = fileSaver;

interface ExportBoxProps {
  resumeData: ResumeWithProjects | null;
  role: string;
  rawResumeText?: string;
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
  const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const [header = '', ...sections] = text.split(/\b(PROFESSIONAL\s+SUMMARY|EXPERIENCE|EDUCATION|SKILLS|PROJECTS)\b/);
  const identity = normalize(header);
  if (![data.name, data.contact].every(s => s.trim() && identity.includes(normalize(s)))) return false;

  const expected = [
    ['PROFESSIONAL SUMMARY', [data.summary]],
    ['EXPERIENCE', data.experience.flatMap(j => [j.title, j.company, j.start, j.end, ...j.bullets])],
    ['EDUCATION', data.education.flatMap(e => [e.degree, e.school, e.year, ...(e.descriptions ?? [])])],
    ['SKILLS', data.skills],
    ['PROJECTS', (data.projects ?? []).flatMap(p => [p.name, p.date, ...p.descriptions])],
  ] as const;
  let hasCore = false;
  for (const [heading, fields] of expected) {
    if (!fields.some(s => s.trim())) continue;
    const index = sections.findIndex((s, i) => i % 2 === 0 && normalize(s) === normalize(heading));
    if (index < 0) return false;
    const body = normalize(sections[index + 1] ?? '');
    if (!fields.every(s => body.includes(normalize(s)))) return false;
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
    skills: [...parsed.skills.featuredSkills, ...parsed.skills.descriptions],
    projects: parsed.projects,
  };
}

export function ExportBox({ resumeData, role, rawResumeText }: ExportBoxProps) {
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

  const capExportText = (text: string): string => {
    if (text.length > MAX_EXPORT_CHARS) {
      setExportCapNotice(
        `Input text exceeds ${(MAX_EXPORT_CHARS / 1000).toFixed(0)}k characters and was truncated to the first ${(MAX_EXPORT_CHARS / 1000).toFixed(0)}k characters for export.`
      );
      return text.slice(0, MAX_EXPORT_CHARS);
    }
    setExportCapNotice(null);
    return text;
  };

  const isDisabled = !resumeData && !aiOutput.trim();

  // Parse raw resume text for richer sections (projects, certifications, etc.)
  const parsedSections = useMemo(() => {
    if (rawResumeText?.trim() || resumeData?.projects?.length) {
      const parsed = parseResumeForTemplates(rawResumeText ?? '');
      return { ...parsed, projects: resumeData?.projects ?? parsed.projects };
    }
    return undefined;
  }, [rawResumeText, resumeData]);

  // Build template options from UI state
  const templateOptions: TemplateOptions = useMemo(() => ({
    pageSize,
    density,
  }), [pageSize, density]);

  // Generate PDF with selected template
  const handlePDFDownload = useCallback(async () => {
    const sourceData = resumeData;
    const sourceText = capExportText((aiOutput.trim() || rawResumeText?.trim()) || '');
    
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
      const pdfMake = (await import('pdfmake/build/pdfmake')).default;
      const pdfFonts = await import('pdfmake/build/vfs_fonts');
      (pdfMake as any).vfs = (pdfFonts as any).vfs;
      const pdf: { getBlob: (callback: (blob: Blob) => void) => void } = pdfMake.createPdf(docDefinition);
      
      if (!pdf) throw new Error('Failed to create PDF');
      
      const filename = generateFilename(role, 'pdf');
      
      const blob = await new Promise<Blob>(resolve => pdf.getBlob(resolve));
      
      // --- PDF Self-Check (Reactive Resume UX) ---
      setPdfVerification({ status: 'verifying' });
      
      try {
        const pdfjs = await loadPdfjs();
        const arrayBuffer = await blob.arrayBuffer();
        const pdfDoc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
        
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
        
        const textLength = fullText.trim().length;
        const pageCount = pdfDoc.numPages;
        
        if (isCompleteExport(fullText, expected)) {
          const message = `Verified: Name, contact details and core resume sections were extracted (${pageCount} page${pageCount !== 1 ? 's' : ''})`;
          let hint: string | undefined;
          
          if (pageCount > 1 && density !== 'compact') {
            hint = 'Tip: Switch to Compact (Fit 1 Page) to fit on a single page.';
          }
          
          setPdfVerification({ 
            status: 'success', 
            pageCount, 
            textLength,
            message,
            hint,
          });
        } else {
          setPdfVerification({ 
            status: 'warning', 
            pageCount, 
            textLength,
            message: 'Download stopped: the PDF check could not confirm your name, contact details or all expected sections.',
          });
          setDownloadStatus('idle');
          return;
        }
      } catch (verifyError) {
        console.warn('PDF self-check failed:', verifyError);
        setPdfVerification({ 
          status: 'error', 
          message: 'PDF downloaded successfully. Self-check unavailable.',
        });
      }
      saveAs(blob, filename);
      setDownloadStatus('complete');
      setTimeout(() => setDownloadStatus('idle'), 2000);
    } catch (error) {
      console.error('PDF generation failed:', error);
      setDownloadError('Failed to generate PDF. Please try again.');
      setDownloadStatus('error');
      setTimeout(() => setDownloadStatus('idle'), 3000);
    }
  }, [resumeData, aiOutput, rawResumeText, selectedTemplate, templateOptions, parsedSections, role, density]);

  const handleDOCXDownload = useCallback(async () => {
    const sourceText = capExportText(aiOutput.trim());
    if (!resumeData && !sourceText) return;
    setDownloadStatus('docx');
    setDownloadError(null);
    try {
      const sections = resumeData ? parsedSections : parseResumeForTemplates(sourceText);
      const blob = await generateResumeDOCX(exportData(resumeData, sections));
      const filename = generateFilename(role, 'docx');
      saveAs(blob, filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('DOCX generation failed:', error);
      setDownloadError('Failed to generate DOCX. Please try again.');
      setDownloadStatus('error');
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [resumeData, aiOutput, role, parsedSections]);

  const handleMarkdownDownload = useCallback(() => {
    const sourceText = capExportText(aiOutput.trim());
    if (!resumeData && !sourceText) return;
    setDownloadStatus('md');
    setDownloadError(null);
    try {
      const data = resumeData || {
        name: 'Your Name',
        contact: 'email@example.com | +91-XXXXXXXXXX',
        summary: sourceText.substring(0, 500),
        experience: [],
        education: [],
        skills: [],
      };
      const markdown = exportToMarkdown(data, parsedSections);
      const blob = new Blob([markdown], { type: 'text/markdown' });
      const filename = generateExportFilename(role, 'md');
      saveAs(blob, filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('Markdown export failed:', error);
      setDownloadError('Failed to generate Markdown. Please try again.');
      setDownloadStatus('error');
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [resumeData, aiOutput, role, parsedSections]);

  const handleJSONDownload = useCallback(() => {
    const sourceText = capExportText(aiOutput.trim());
    if (!resumeData && !sourceText) return;
    setDownloadStatus('json');
    setDownloadError(null);
    try {
      const data = resumeData || {
        name: 'Your Name',
        contact: 'email@example.com | +91-XXXXXXXXXX',
        summary: sourceText.substring(0, 500),
        experience: [],
        education: [],
        skills: [],
      };
      const json = exportToJSON(data, parsedSections);
      const blob = new Blob([json], { type: 'application/json' });
      const filename = generateExportFilename(role, 'json');
      saveAs(blob, filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('JSON export failed:', error);
      setDownloadError('Failed to generate JSON. Please try again.');
      setDownloadStatus('error');
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [resumeData, aiOutput, role, parsedSections]);

  // Template card component with distinct miniature document preview
  const TemplateCard = ({ template }: { template: typeof TEMPLATE_META[0] }) => {
    const isSelected = selectedTemplate === template.id;
    const { preview, fontStyle, dividerStyle, bestFor } = template;
    
    // Font styling for the mini-preview name
    const fontClass = fontStyle === 'serif' ? 'font-serif' : fontStyle === 'mono' ? 'font-mono' : 'font-sans';
    
    // Divider styling for section headers in mini-preview
    const dividerClass = dividerStyle === 'underline' ? 'border-b border-current/40 pb-0.5' :
                         dividerStyle === 'left-border' ? 'border-l-2 border-current pl-2' :
                         dividerStyle === 'rule' ? 'border-b border-current/20 pb-0.5' :
                         'bg-current/10 rounded px-1.5 py-0.5 inline-block';
    
    // Header background treatment
    const headerBg = preview.headerStyle === 'band' ? 'bg-[var(--rv-action)] text-white' :
                     preview.headerStyle === 'centered' ? 'bg-[var(--rv-subtle)] text-[var(--rv-ink-muted)] flex items-center justify-center' :
                     preview.headerStyle === 'split' ? 'bg-[var(--rv-subtle)] text-[var(--rv-ink-muted)] flex items-center justify-between px-2' :
                     'bg-[var(--rv-subtle)] text-[var(--rv-ink-muted)] flex items-center pl-2';
    
    // Accent color for this template
    const accentStyle = { backgroundColor: preview.accentColor };
    
    return (
      <button
        type="button"
        onClick={() => setSelectedTemplate(template.id)}
        className={`relative cursor-pointer transition-all ${isSelected ? 'ring-2 ring-[var(--rv-brand)] ring-offset-2' : 'border-2 border-[var(--rv-border)] hover:border-brand/50'} rounded-xl p-3 text-left group`}
        aria-pressed={isSelected}
        aria-label={`Select ${template.name} template - ${bestFor}`}
      >
        {/* Mini Preview Thumbnail — realistic miniature resume skeleton */}
        <div className="mb-2 rounded-lg border border-[var(--rv-border)] bg-[var(--rv-card)] overflow-hidden" style={{ aspectRatio: '210/297' }}>
          {/* Header area: name + contact bar */}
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
          
          {/* Accent line */}
          {preview.hasAccentLine && (
            <div className="h-0.5 w-full" style={accentStyle} />
          )}
          
          {/* Body: Experience / Skills / Education miniature skeleton (no caption overlap) */}
          <div className="p-1.5 space-y-1.5">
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
                    <span className={`text-[6px] ${fontClass} font-bold uppercase tracking-wider text-current/70 min-w-0 truncate`}>EXPERIENCE</span>
                  </div>
                  <div className="text-[5px] text-current/50 leading-tight min-w-0">
                    <div className="pl-1">• Software Engineer, TechCorp - Jan 2023</div>
                    <div className="pl-2">• Built REST APIs handling 1M req…</div>
                    <div className="pl-2">• Reduced latency 40% via cach…</div>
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
                    <span className={`text-[6px] ${fontClass} font-bold uppercase tracking-wider text-current/70 min-w-0 truncate`}>EDUCATION</span>
                  </div>
                  <div className="text-[5px] text-current/50 leading-tight min-w-0 truncate">B.Tech Computer Science · 2022</div>
                </div>
              </>
            )}
          </div>
        </div>
        
        {/* Template Info */}
        <div className="space-y-1 min-w-0">
          <div className="font-medium text-[var(--rv-ink)] text-sm min-w-0 truncate">{template.name}</div>
          <div className="text-xs text-[var(--rv-ink-muted)] leading-tight min-w-0 truncate">{bestFor}</div>
          <div className="text-[10px] text-[var(--rv-ink-muted)] uppercase tracking-wider min-w-0 truncate">{template.audience}</div>
        </div>
        
        {/* Selection indicator */}
        {isSelected && (
          <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[var(--rv-action)] flex items-center justify-center">
            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        )}
      </button>
    );
  };

  // Layout control pills
  const LayoutPillGroup = <T extends string>({ 
    label, 
    options, 
    value, 
    onChange 
  }: { 
    label: string; 
    options: Array<{ value: T; label: string; description: string }>;
    value: T;
    onChange: (v: T) => void;
  }) => (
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
                ? 'bg-[var(--rv-action)] text-white shadow-sm'
                : 'bg-[var(--rv-subtle)] text-[var(--rv-ink-secondary)] hover:text-[var(--rv-ink)]'
            }`}
            role="radio"
            aria-checked={value === opt.value}
            aria-label={opt.description}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <section className="card-3d p-6" aria-live="polite" aria-atomic="true" aria-labelledby="export-heading">
      <h2 id="export-heading" className="text-xl font-semibold text-[var(--rv-text)] mb-4">Export Your Resume</h2>
      
      {/* AI Output Textarea — collapsed behind a toggle when a resume is already loaded */}
      {(!resumeData && !rawResumeText?.trim() && !aiOutput.trim()) ? (
        <div className="mb-6">
          <label htmlFor="ai-output" className="label">
            Paste AI-tailored resume text here (optional)
          </label>
          <textarea
            id="ai-output"
            value={aiOutput}
            onChange={(e) => setAiOutput(e.target.value)}
            placeholder="Paste AI-tailored resume text here..."
            maxLength={50000}
            rows={8}
            className="textarea text-sm"
            aria-describedby="ai-output-hint"
          />
          <p id="ai-output-hint" className="mt-1 text-xs text-gray-500">
            Maximum 50,000 characters. This text is not sent to any server.
          </p>
        </div>
      ) : (
        <details className="mb-6 group border border-[var(--rv-border)] rounded-lg">
          <summary className="flex items-center justify-between p-3 bg-[var(--rv-subtle)] rounded-lg cursor-pointer list-none hover:bg-[var(--rv-card)] transition-colors font-medium text-[var(--rv-ink)]">
            <span>✓ Using your uploaded resume - Edit or paste custom text instead</span>
            <svg className="w-4 h-4 text-[var(--rv-ink-muted)] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </summary>
          <div className="p-4">
            <label htmlFor="ai-output" className="label block mb-2 text-sm">
              Custom resume text (overrides uploaded resume)
            </label>
            <textarea
              id="ai-output"
              value={aiOutput}
              onChange={(e) => setAiOutput(e.target.value)}
              placeholder="Paste AI-tailored resume text here..."
              maxLength={50000}
              rows={6}
              className="textarea text-sm"
              aria-describedby="ai-output-hint"
            />
            <p id="ai-output-hint" className="mt-1 text-xs text-gray-500">
              Maximum 50,000 characters. This text is not sent to any server.
            </p>
          </div>
        </details>
      )}

      {exportCapNotice && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm" role="alert">
          {exportCapNotice}
        </div>
      )}

      {downloadError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm" role="alert">
          {downloadError}
        </div>
      )}

      {/* Template Picker */}
      <div className="mb-6" aria-labelledby="template-heading">
        <h3 id="template-heading" className="label mb-3">Choose Template</h3>
        <div className="grid grid-cols-2 gap-3.5" role="radiogroup" aria-label="Resume template">
          {TEMPLATE_META.map((template) => (
            <TemplateCard key={template.id} template={template} />
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-500">
          All templates are 100% single-column ATS-safe. Preview shows header style, accent line, and date alignment.
        </p>
      </div>

      {/* Layout Controls */}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4" aria-labelledby="layout-heading">
        <h3 id="layout-heading" className="label mb-3 md:col-span-2">Layout Settings</h3>
        
        <LayoutPillGroup
          label="Paper Size"
          options={[
            { value: 'A4', label: 'A4 (India / Global)', description: 'Standard A4 size 210×297mm' },
            { value: 'LETTER', label: 'US Letter', description: 'US Letter size 8.5×11in' },
          ]}
          value={pageSize}
          onChange={setPageSize}
        />
        
        <LayoutPillGroup
          label="Page Fit / Density"
          options={[
            { value: 'compact', label: 'Compact (Fit 1 Page)', description: 'Tight spacing, smaller fonts, 0.75in margins' },
            { value: 'balanced', label: 'Balanced', description: 'Standard spacing, readable fonts, 1in margins' },
            { value: 'spacious', label: 'Spacious', description: 'Generous whitespace, larger fonts, 1.25in margins' },
          ]}
          value={density}
          onChange={setDensity}
        />
      </div>

      {/* Export Buttons — uniform grid, no clipping, all buttons same height/radius */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full" role="group" aria-label="Export options">
        {/* Download PDF — primary, solid teal accent */}
        <HoverFillButton
          onClick={handlePDFDownload}
          disabled={isDisabled || downloadStatus === 'pdf'}
          className="w-full min-h-[44px] rounded-lg text-sm font-medium bg-[var(--rv-action)] text-white"
          style={{ borderRadius: '8px' }}
          aria-live="polite"
        >
          {downloadStatus === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
        </HoverFillButton>
        <button
          onClick={handleDOCXDownload}
          disabled={isDisabled || downloadStatus === 'docx'}
          className="btn-secondary w-full min-h-[44px] rounded-lg text-sm font-medium border border-[var(--rv-border)] bg-[var(--rv-card)] text-[var(--rv-ink-secondary)]"
          aria-live="polite"
        >
          <span>{downloadStatus === 'docx' ? 'Generating DOCX...' : 'Download DOCX'}</span>
        </button>
        <button
          onClick={handleMarkdownDownload}
          disabled={isDisabled || downloadStatus === 'md'}
          className="btn-secondary w-full min-h-[44px] rounded-lg text-sm font-medium border border-[var(--rv-border)] bg-[var(--rv-card)] text-[var(--rv-ink-secondary)]"
          aria-live="polite"
        >
          <span>{downloadStatus === 'md' ? 'Generating...' : 'Download Markdown'}</span>
        </button>
        <button
          onClick={handleJSONDownload}
          disabled={isDisabled || downloadStatus === 'json'}
          className="btn-secondary w-full min-h-[44px] rounded-lg text-sm font-medium border border-[var(--rv-border)] bg-[var(--rv-card)] text-[var(--rv-ink-secondary)]"
          aria-live="polite"
        >
          <span>{downloadStatus === 'json' ? 'Generating...' : 'Download JSON'}</span>
        </button>
      </div>

      {/* PDF Self-Check Status Badge */}
      {pdfVerification.status !== 'idle' && (
        <div className="mt-4" role="status" aria-live="polite">
          {pdfVerification.status === 'verifying' && (
            <div className="flex items-center gap-2 text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-lg p-3">
              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Verifying exported PDF...
            </div>
          )}
          
          {pdfVerification.status === 'success' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm bg-green-50 border border-green-200 rounded-lg p-3">
              <div className="flex items-center gap-2 text-green-800">
                <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span className="font-medium">{pdfVerification.message}</span>
              </div>
              {pdfVerification.hint && (
                <div className="flex items-center gap-1.5 text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 text-xs">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{pdfVerification.hint}</span>
                </div>
              )}
            </div>
          )}
          
          {pdfVerification.status === 'warning' && (
            <div className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{pdfVerification.message}</span>
            </div>
          )}
          
          {pdfVerification.status === 'error' && (
            <div className="flex items-center gap-2 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg p-3">
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span>{pdfVerification.message}</span>
            </div>
          )}
        </div>
      )}

      {!resumeData && !aiOutput.trim() && (
        <p className="mt-3 text-sm text-gray-600 text-center" role="status">
          Upload a resume or paste tailored text above to download.
        </p>
      )}

      {downloadStatus === 'complete' && (resumeData || aiOutput.trim()) && (
        <p className="mt-3 text-sm text-green-700 text-center" role="status" aria-live="polite">
          Download started successfully!
        </p>
      )}
    </section>
  );
}
