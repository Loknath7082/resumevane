'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { PDFExtractor, type PdfTextItem } from './PDFExtractor';
import { ExportBox } from './ExportBox';
import type { ResumeWithProjects } from '../../lib/export/docx';
import { getDraft, saveDraft, clearDraft } from '../../lib/storage/draftStorage';
import { clearExportSession, loadExportSession } from '../../lib/storage/exportSession';
import { parseResumeForTemplates } from '../../lib/export/pdfTemplates';
import { formatSkillsForExport } from '../../lib/analysis/resumeParser';

interface TemplateBuilderProps {
  role?: string;
}

export function TemplateBuilder({ role = 'Software Engineer' }: TemplateBuilderProps) {
  const [resumeText, setResumeText] = useState('');
  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [jdText, setJdText] = useState('');
  const [storageReady, setStorageReady] = useState(false);
  const [pdfItems, setPdfItems] = useState<PdfTextItem[]>([]);
  const [links, setLinks] = useState<string[]>([]);

  // Build export-ready resume data from the loaded text
  const exportResumeData = useMemo((): ResumeWithProjects | null => {
    const sourceText = resumeText.trim();
    if (!sourceText) return null;

    const parsed = parseResumeForTemplates(sourceText, pdfItems.length ? pdfItems : undefined, links);
    return {
      ...parsed.profile,
      experience: parsed.experience,
      education: parsed.education,
      skills: formatSkillsForExport(parsed.skills),
      projects: parsed.projects,
      additionalSections: parsed.additionalSections,
    };
  }, [resumeText, pdfItems, links]);

  const handleTextExtracted = useCallback((text: string, _pages: unknown[], fileName?: string, items?: PdfTextItem[], urls?: string[]) => {
    setResumeText(text);
    setResumeFileName(fileName ?? null);
    setPdfItems(items ?? []);
    setLinks(urls ?? []);
  }, []);

  const handleResumeReset = useCallback(() => {
    setResumeText('');
    setResumeFileName(null);
    setJdText('');
    setPdfItems([]);
    setLinks([]);
    clearDraft();
    clearExportSession();
  }, []);

  // Auto-load saved draft / active export session on mount. sessionStorage
  // holds the active Home <-> /templates session so /templates never resets
  // to a blank upload screen after coming from Home.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const session = loadExportSession();
    const draft = getDraft();
    const source = session ?? draft;
    if (source && !resumeText) {
      setResumeText(source.resumeText);
      setResumeFileName(source.resumeFileName);
      setJdText(source.jdText);
      if (session) {
        setPdfItems(session.pdfItems ?? []);
        setLinks(session.links ?? []);
      }
    }
    setStorageReady(true);
  }, []);

  // Auto-save draft when resume or JD changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!storageReady) return;
    if (!resumeText.trim() && !jdText.trim()) { clearDraft(); return; }
    saveDraft({ resumeText, resumeFileName, jdText });
  }, [resumeText, jdText, resumeFileName, storageReady]);

  return (
    <div className="space-y-6">
      <div className="template-hero grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-start">
        <div className="lg:pt-4">
          <h1 id="templates-heading" className="text-2xl sm:text-3xl font-bold text-[var(--rv-ink)] mb-3">Resume Templates</h1>
          <p className="text-[var(--rv-ink-secondary)] leading-relaxed max-w-lg">Choose a clean layout and download your resume. Your content stays in your browser.</p>
          <p className="mt-4 text-sm text-[var(--rv-ink-muted)]">Exports keep your content unchanged. <a href="/" className="text-brand underline" data-astro-prefetch>Compare with a job description</a> in the resume checker.</p>
        </div>
        <div className="template-upload card p-5">
        {/* Step 1: Upload / Paste Resume */}
        <section className="flex flex-col">
          <h2 className="text-lg font-semibold text-[var(--rv-ink)] mb-4">Upload your resume</h2>
          <PDFExtractor
            onTextExtracted={handleTextExtracted}
            onReset={handleResumeReset}
            initialText={resumeText}
            initialFileName={resumeFileName}
          />
        </section>

        </div>
      </div>

      {/* Step 3: Pick Template & Export */}
        <section className="py-2">
          <ExportBox resumeData={exportResumeData} role={role} rawResumeText={resumeText} pdfItems={pdfItems} links={links} />
        </section>
    </div>
  );
}
