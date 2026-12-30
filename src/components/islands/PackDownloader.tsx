'use client';

import { useState, useCallback } from 'react';
import { generateResumePDF } from '../../lib/export/pdfmake';
import { generateResumeDOCX } from '../../lib/export/docx';
import fileSaver from 'file-saver';
const { saveAs } = fileSaver;
import { generateFilename } from '../../lib/utils/filename';
import type { ApplicationPack } from '../../lib/ai/packSchema';

interface PackDownloaderProps {
  pack: ApplicationPack;
  role: string;
}

type DownloadStatus = 'idle' | 'pdf' | 'docx' | 'linkedin' | 'colddm' | 'interviewqa' | 'complete';

export function PackDownloader({ pack, role }: PackDownloaderProps) {
  const [downloadStatus, setDownloadStatus] = useState<DownloadStatus>('idle');
  
  const handlePDFDownload = useCallback(async () => {
    setDownloadStatus('pdf');
    try {
      const pdf = await generateResumePDF({
        name: role,
        contact: '',
        summary: pack.tailoredResumeMarkdown,
        experience: [],
        education: [],
        skills: [],
      });
      const filename = `ResumeVane_Tailored_${role.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.download(filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('PDF generation failed:', error);
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [pack.tailoredResumeMarkdown, role]);
  
  const handleDOCXDownload = useCallback(async () => {
    setDownloadStatus('docx');
    try {
      const blob = await generateResumeDOCX({
        name: role,
        contact: '',
        summary: pack.tailoredResumeMarkdown,
        experience: [],
        education: [],
        skills: [],
      });
      const filename = `ResumeVane_Tailored_${role.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.docx`;
      saveAs(blob, filename);
      setDownloadStatus('complete');
    } catch (error) {
      console.error('DOCX generation failed:', error);
    }
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [pack.tailoredResumeMarkdown, role]);
  
  const handleLinkedInDownload = useCallback(() => {
    setDownloadStatus('linkedin');
    const content = `HEADLINE\n${pack.linkedInSync.headline}\n\nABOUT\n${pack.linkedInSync.about}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const filename = `LinkedIn_Sync_${role.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.txt`;
    saveAs(blob, filename);
    setDownloadStatus('complete');
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [pack.linkedInSync, role]);
  
  const handleColdDMDownload = useCallback(() => {
    setDownloadStatus('colddm');
    const content = `SUBJECT\n${pack.coldDM.subject}\n\nBODY\n${pack.coldDM.body}\n\nCTA\n${pack.coldDM.cta}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const filename = `Cold_DM_${role.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.txt`;
    saveAs(blob, filename);
    setDownloadStatus('complete');
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [pack.coldDM, role]);
  
  const handleInterviewQADownload = useCallback(() => {
    setDownloadStatus('interviewqa');
    const content = pack.interviewQA.map((qa, i) => 
      `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}\n`
    ).join('\n---\n\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const filename = `Interview_QA_${role.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.txt`;
    saveAs(blob, filename);
    setDownloadStatus('complete');
    setTimeout(() => setDownloadStatus('idle'), 2000);
  }, [pack.interviewQA, role]);
  
  const getButtonText = (status: DownloadStatus, defaultText: string) => {
    if (downloadStatus === status) return `Generating...`;
    if (downloadStatus === 'complete') return '✓ Downloaded!';
    return defaultText;
  };
  
  return (
    <section className="border rounded-lg p-6 bg-white shadow-sm" aria-live="polite" aria-atomic="true" aria-labelledby="pack-heading">
      <h2 id="pack-heading" className="text-xl font-semibold text-gray-900 mb-4">Download Application Pack</h2>
      <p className="text-gray-600 mb-6">
        Your tailored application pack is ready. Download all 4 artifacts:
      </p>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" role="group" aria-label="Download options">
        <button
          onClick={handlePDFDownload}
          disabled={downloadStatus !== 'idle'}
          className="px-4 py-3 bg-brand text-white rounded-lg font-medium hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-left"
          aria-live="polite"
        >
          <div className="font-semibold">📄 Tailored Resume (PDF)</div>
          <div className="text-sm opacity-90">ATS-safe, 1-column layout</div>
        </button>
        
        <button
          onClick={handleDOCXDownload}
          disabled={downloadStatus !== 'idle'}
          className="px-4 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-left"
          aria-live="polite"
        >
          <div className="font-semibold">📝 Tailored Resume (DOCX)</div>
          <div className="text-sm text-gray-500">Editable Word document</div>
        </button>
        
        <button
          onClick={handleLinkedInDownload}
          disabled={downloadStatus !== 'idle'}
          className="px-4 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-left"
          aria-live="polite"
        >
          <div className="font-semibold">💼 LinkedIn Sync</div>
          <div className="text-sm text-gray-500">Headline (≤220) + About (≤2600)</div>
        </button>
        
        <button
          onClick={handleColdDMDownload}
          disabled={downloadStatus !== 'idle'}
          className="px-4 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-left"
          aria-live="polite"
        >
          <div className="font-semibold">💌 Cold DM Template</div>
          <div className="text-sm text-gray-500">Subject (≤100) + Body (≤500) + CTA (≤50)</div>
        </button>
        
        <button
          onClick={handleInterviewQADownload}
          disabled={downloadStatus !== 'idle'}
          className="px-4 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-left"
          aria-live="polite"
        >
          <div className="font-semibold">🎯 Interview Q&A (5 STAR)</div>
          <div className="text-sm text-gray-500">5 questions with STAR answers</div>
        </button>
      </div>
      
      {downloadStatus === 'complete' && (
        <div className="mt-4 p-3 bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)] rounded-lg" role="status">
          File downloaded successfully!
        </div>
      )}
    </section>
  );
}