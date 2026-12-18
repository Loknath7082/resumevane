'use client';

import { useState, useRef, useCallback, useEffect } from 'react';

interface PDFExtractorProps {
  onTextExtracted: (text: string, pageData: PageData[]) => void;
}

interface PageData {
  pageNumber: number;
  text: string;
  items: Array<{ str: string; transform: number[]; width: number; height: number; fontName: string }>;
}

interface TextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
  dir: string;
  hasEOL: boolean;
}

interface PdfjsModule {
  getDocument: (options: { data: ArrayBuffer }) => {
    promise: Promise<{
      numPages: number;
      getPage: (pageNum: number) => Promise<{
        getTextContent: () => Promise<{ items: unknown[] }>
      }>
    }>
  };
  GlobalWorkerOptions: { workerSrc: string };
}

export function PDFExtractor({ onTextExtracted }: PDFExtractorProps) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pdfjsLoaded, setPdfjsLoaded] = useState(false);
  const [pdfjsError, setPdfjsError] = useState<string | null>(null);

  // Dynamically load pdfjs-dist on mount
  useEffect(() => {
    let mounted = true;
    
    const loadPdfjs = async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        // Set workerSrc BEFORE any getDocument() call
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        // Store pdfjs globally for use in handleFile
        (window as unknown as { __pdfjs?: unknown }).__pdfjs = pdfjs;
        if (mounted) {
          setPdfjsLoaded(true);
        }
      } catch {
        if (mounted) {
          setPdfjsError('Failed to load PDF parser. Please try again.');
        }
      }
    };
    
    loadPdfjs();
    
    return () => { mounted = false; };
  }, []);

  const handleFile = useCallback(async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setError('File size exceeds 5MB limit. Please use a smaller PDF or paste text directly.');
      return;
    }

    if (!pdfjsLoaded) {
      setError('PDF parser still loading. Please wait a moment.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const pdfjs = (window as unknown as { __pdfjs?: PdfjsModule }).__pdfjs;
      if (!pdfjs) throw new Error('PDF.js not loaded');

      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;

      let fullText = '';
      const pageData: PageData[] = [];

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();

        // Filter for TextItem only (has 'str' property)
        const textItems = textContent.items
          .filter((item: unknown): item is TextItem => 
            typeof item === 'object' && item !== null && 'str' in item && typeof (item as Record<string, unknown>)['str'] === 'string'
          );

        const pageText = textItems.map((item: TextItem) => item.str).join(' ');

        fullText += pageText + '\n';

        pageData.push({
          pageNumber: pageNum,
          text: pageText,
          items: textItems,
        });
      }

      setText(fullText);
      onTextExtracted(fullText, pageData);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to extract text from PDF';
      setError(message);
      setText('');
    } finally {
      setLoading(false);
    }
  }, [pdfjsLoaded]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handlePaste = (e: React.FormEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    const pastedText = e.currentTarget.value;
    if (pastedText.trim()) {
      setText(pastedText);
      onTextExtracted(pastedText, []);
    }
  };

  const clearFile = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setText('');
    setError(null);
  };

  if (pdfjsError) {
    return (
      <div className="space-y-4">
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg" role="alert">
          {pdfjsError}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="pdf-upload" className="block text-sm font-medium text-gray-700 mb-2">
          Upload Resume PDF (max 5MB)
        </label>
        <div className="flex items-center gap-4">
          <input
            ref={fileInputRef}
            id="pdf-upload"
            type="file"
            accept=".pdf"
            onChange={handleFileSelect}
            className="sr-only"
            aria-describedby="pdf-upload-hint"
            disabled={!pdfjsLoaded || loading}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading || !pdfjsLoaded}
            className="px-4 py-2 bg-brand text-white rounded-lg hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Extracting...' : !pdfjsLoaded ? 'Loading parser...' : 'Choose PDF'}
          </button>
          {text && (
            <button
              type="button"
              onClick={clearFile}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
        <p id="pdf-upload-hint" className="mt-1 text-sm text-gray-500">
          Maximum 5MB. Text is extracted client-side — your resume never leaves your browser.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg" role="alert">
          {error}
        </div>
      )}

      {text && (
        <div className="space-y-2">
          <label htmlFor="extracted-text" className="block text-sm font-medium text-gray-700">
            Extracted Text (copyable)
          </label>
          <textarea
            id="extracted-text"
            value={text}
            readOnly
            rows={10}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-900 font-mono text-sm focus:ring-2 focus:ring-brand focus:border-transparent"
            aria-label="Extracted resume text"
          />
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="paste-text" className="block text-sm font-medium text-gray-700">
          Or Paste Resume Text Directly
        </label>
        <textarea
          id="paste-text"
          onSubmit={handlePaste}
          rows={6}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-brand focus:border-transparent"
          placeholder="Paste your resume text here if PDF extraction doesn't work well..."
          aria-label="Paste resume text directly"
        />
        <p className="text-sm text-gray-500">
          Press Ctrl+Enter (Cmd+Enter on Mac) to submit pasted text.
        </p>
      </div>
    </div>
  );
}