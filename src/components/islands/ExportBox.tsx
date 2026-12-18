'use client';

import { useState } from 'react';
import { generateResumePDF } from '../../lib/export/pdfmake';
import { generateResumeDOCX } from '../../lib/export/docx';
import fileSaver from 'file-saver';
const { saveAs } = fileSaver;
import { generateFilename } from '../../lib/utils/filename';
import type { ExportResumeData } from '../../types';

interface ExportBoxProps {
  resumeData: ExportResumeData;
  role: string;
}

export function ExportBox({ resumeData, role }: ExportBoxProps) {
  const [aiOutput, setAiOutput] = useState('');
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'pdf' | 'docx' | 'complete'>('idle');

  const handlePDFDownload = async () => {
    setDownloadStatus('pdf');
    const pdf = await generateResumePDF(resumeData);
    const filename = generateFilename(role, 'pdf');
    pdf.download(filename);
    setDownloadStatus('complete');
    setTimeout(() => setDownloadStatus('idle'), 2000);
  };

  const handleDOCXDownload = async () => {
    setDownloadStatus('docx');
    try {
      const blob = await generateResumeDOCX(resumeData);
      const filename = generateFilename(role, 'docx');
      saveAs(blob, filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('DOCX generation failed:', error);
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  };

  return (
    <section className="border rounded-lg p-6 bg-white shadow-sm" aria-live="polite" aria-atomic="true" aria-labelledby="export-heading">
      <h2 id="export-heading" className="text-xl font-semibold text-gray-900 mb-4">Export Your Resume</h2>
      
      <div className="mb-4">
        <label htmlFor="ai-output" className="block text-sm font-medium text-gray-700 mb-2">
          Paste AI-tailored resume text here (optional)
        </label>
        <textarea
          id="ai-output"
          value={aiOutput}
          onChange={(e) => setAiOutput(e.target.value)}
          placeholder="Paste AI-tailored resume text here..."
          maxLength={50000}
          rows={8}
          className="w-full border border-gray-300 rounded-md p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent resize-y"
          aria-describedby="ai-output-hint"
        />
        <p id="ai-output-hint" className="mt-1 text-xs text-gray-500">
          Maximum 50,000 characters. This text is not sent to any server.
        </p>
      </div>

      <div className="flex gap-3" role="group" aria-label="Export options">
        <button
          onClick={handlePDFDownload}
          disabled={downloadStatus !== 'idle'}
          className="flex-1 px-4 py-2 bg-brand text-white rounded-md font-medium hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          aria-live="polite"
        >
          {downloadStatus === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
        </button>
        <button
          onClick={handleDOCXDownload}
          disabled={downloadStatus !== 'idle'}
          className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          aria-live="polite"
        >
          {downloadStatus === 'docx' ? 'Generating DOCX...' : 'Download DOCX'}
        </button>
      </div>

      {downloadStatus === 'complete' && (
        <p className="mt-3 text-sm text-green-700" role="status" aria-live="polite">
          Download started successfully!
        </p>
      )}
    </section>
  );
}