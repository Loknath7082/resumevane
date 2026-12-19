'use client';

import { useState } from 'react';
import { generateResumePDF } from '../../lib/export/pdfmake';
import { generateResumeDOCX } from '../../lib/export/docx';
import fileSaver from 'file-saver';
const { saveAs } = fileSaver;
import { generateFilename } from '../../lib/utils/filename';
import type { ExportResumeData } from '../../types';

interface ExportBoxProps {
  resumeData: ExportResumeData | null;
  role: string;
}

export function ExportBox({ resumeData, role }: ExportBoxProps) {
  const [aiOutput, setAiOutput] = useState('');
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'pdf' | 'docx' | 'complete' | 'error'>('idle');
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const isDisabled = !resumeData || downloadStatus !== 'idle';

  const handlePDFDownload = async () => {
    if (!resumeData) return;
    setDownloadStatus('pdf');
    setDownloadError(null);
    try {
      const pdf = await generateResumePDF(resumeData);
      const filename = generateFilename(role, 'pdf');
      // Use getBlob with saveAs for reliable downloads in Chrome/Edge
      pdf.getBlob((blob: Blob) => {
        saveAs(blob, filename);
        setDownloadStatus('complete');
        setTimeout(() => setDownloadStatus('idle'), 2000);
      });
    } catch (error) {
      console.error('PDF generation failed:', error);
      setDownloadError('Failed to generate PDF. Please try again.');
      setDownloadStatus('error');
      setTimeout(() => setDownloadStatus('idle'), 3000);
    }
  };

  const handleDOCXDownload = async () => {
    if (!resumeData) return;
    setDownloadStatus('docx');
    setDownloadError(null);
    try {
      const blob = await generateResumeDOCX(resumeData);
      const filename = generateFilename(role, 'docx');
      saveAs(blob, filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('DOCX generation failed:', error);
      setDownloadError('Failed to generate DOCX. Please try again.');
      setDownloadStatus('error');
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  };

  return (
    <section className="card p-6" aria-live="polite" aria-atomic="true" aria-labelledby="export-heading">
      <h2 id="export-heading" className="text-xl font-semibold text-gray-900 mb-4">Export Your Resume</h2>
      
      <div className="mb-4">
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

      {downloadError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm" role="alert">
          {downloadError}
        </div>
      )}

      <div className="flex gap-3" role="group" aria-label="Export options">
        <button
          onClick={handlePDFDownload}
          disabled={isDisabled}
          className="btn-primary flex-1"
          aria-live="polite"
        >
          <span>{downloadStatus === 'pdf' ? 'Generating PDF...' : 'Download PDF'}</span>
        </button>
        <button
          onClick={handleDOCXDownload}
          disabled={isDisabled}
          className="btn-secondary flex-1"
          aria-live="polite"
        >
          <span>{downloadStatus === 'docx' ? 'Generating DOCX...' : 'Download DOCX'}</span>
        </button>
      </div>

      {!resumeData && (
        <p className="mt-3 text-sm text-gray-600 text-center" role="status">
          Upload a resume or paste tailored text above to download.
        </p>
      )}

      {downloadStatus === 'complete' && resumeData && (
        <p className="mt-3 text-sm text-green-700 text-center" role="status" aria-live="polite">
          Download started successfully!
        </p>
      )}
    </section>
  );
}