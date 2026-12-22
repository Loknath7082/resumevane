'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { PDFExtractor } from './PDFExtractor';
import { ExportBox } from './ExportBox';
import type { ExportResumeData } from '../../types';
import { getDraft, saveDraft } from '../../lib/storage/draftStorage';

interface TemplateBuilderProps {
  role?: string;
}

export function TemplateBuilder({ role = 'Software Engineer' }: TemplateBuilderProps) {
  const [resumeText, setResumeText] = useState('');
  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [jdText, setJdText] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);

  // Build export-ready resume data from the loaded text
  const exportResumeData = useMemo((): ExportResumeData | null => {
    const sourceText = resumeText.trim();
    if (!sourceText) return null;

    const lines = sourceText.split('\n').map(l => l.trim()).filter(Boolean);
    const name = lines[0] || 'Your Name';
    const contact = lines.slice(1, 3).filter((s) => Boolean(s && s.trim())).join(' | ') || 'email@example.com | +91-XXXXXXXXXX';

    return {
      name,
      contact,
      summary: sourceText.substring(0, 500) + (sourceText.length > 500 ? '...' : ''),
      experience: [],
      education: [],
      skills: [],
    };
  }, [resumeText]);

  const handleTextExtracted = useCallback((text: string, pages: any[], fileName?: string, _pdfItems?: any[], _pdfLinkUrls?: string[]) => {
    setResumeText(text);
    setResumeFileName(fileName ?? null);
  }, []);

  const handleResumeReset = useCallback(() => {
    setResumeText('');
    setResumeFileName(null);
    setJdText('');
  }, []);

  // Auto-load saved draft on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const draft = getDraft();
    if (draft && !resumeText) {
      setResumeText(draft.resumeText);
      setResumeFileName(draft.resumeFileName);
      setJdText(draft.jdText);
      setDraftRestored(true);
    }
  }, []);

  // Auto-save draft when resume or JD changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!resumeText.trim() && !jdText.trim()) return;
    if (draftRestored) return;
    saveDraft({ resumeText, resumeFileName, jdText });
  }, [resumeText, jdText, resumeFileName, draftRestored]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Step 1: Upload / Paste Resume */}
        <section className="card p-6 flex flex-col">
          <h2 className="text-lg font-semibold text-[var(--rv-ink)] mb-4">Step 1: Upload Resume</h2>
          <PDFExtractor
            onTextExtracted={handleTextExtracted}
            onReset={handleResumeReset}
            initialText={resumeText}
            initialFileName={resumeFileName}
          />
        </section>

        {/* Step 2: Optional Job Description */}
        <section className="card p-6 flex flex-col">
          <h2 className="text-lg font-semibold text-[var(--rv-ink)] mb-4">Step 2: Tailor for a Role (Optional)</h2>
          <p className="text-[var(--rv-ink-muted)] text-sm mb-4">
            Paste a job description to tailor your resume for a specific role. Leave blank for a general export.
          </p>
          <label htmlFor="templates-jd" className="label block mb-2">Job Description</label>
          <textarea
            id="templates-jd"
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste job description here..."
            rows={4}
            className="textarea text-sm"
          />
          <p className="mt-1 text-xs text-[var(--rv-ink-muted)]">
            This is only used to tailor the export; it is not sent anywhere.
          </p>
        </section>
      </div>

      {/* Step 3: Pick Template & Export */}
      {resumeText.trim() || exportResumeData ? (
        <section className="card p-6">
          <h2 className="text-lg font-semibold text-[var(--rv-ink)] mb-4">Step 3: Pick Template & Download</h2>
          <p className="text-[var(--rv-ink-muted)] text-sm mb-4">
            Choose an ATS-safe template and download your resume in PDF, DOCX, Markdown, or JSON.
          </p>
          <ExportBox resumeData={exportResumeData} role={role} rawResumeText={resumeText} />
        </section>
      ) : (
        <div className="text-center py-8">
          <p className="text-[var(--rv-ink-muted)]">Upload or paste a resume above to enable template export.</p>
        </div>
      )}
    </div>
  );
}
