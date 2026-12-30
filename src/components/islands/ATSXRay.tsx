'use client';

import { useState, useEffect, useCallback, useImperativeHandle, forwardRef, useRef, type ChangeEvent, type ForwardedRef } from 'react';
import { detectColumns, type ColumnDetectionResult, type PageData } from '../../lib/algorithms/columnDetection';

interface ATSXRayProps {
  text: string;
  pageData: PageData[];
  onTextChange: (text: string) => void;
}

export interface ATSXRayRef {
  highlightKeyword: (keyword: string) => void;
  clearHighlight: () => void;
}

export const ATSXRay = forwardRef<ATSXRayRef, ATSXRayProps>((props, ref) => {
  const { text, pageData, onTextChange } = props;
  const [localText, setLocalText] = useState(text);
  const [detectionResult, setDetectionResult] = useState<ColumnDetectionResult>({
    isMultiColumn: false,
    columnCount: 1,
    warningMessage: '',
  });
  const [showWarning, setShowWarning] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Run column detection on mount and when pageData changes
  useEffect(() => {
    const result = detectColumns(pageData);
    setDetectionResult(result);
    setShowWarning(result.isMultiColumn);
  }, [pageData]);

  // Sync localText with parent prop
  useEffect(() => {
    setLocalText(text);
  }, [text]);

  const handleTextChange = useCallback((e: ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setLocalText(newText);
    onTextChange(newText);
  }, [onTextChange]);

  const handleCopy = async () => {
    setCopyStatus('idle');
    try {
      await navigator.clipboard.writeText(localText);
      setCopyStatus('success');
      setTimeout(() => setCopyStatus('idle'), 2000);
      return;
    } catch (err) {
      // Fallback for restricted environments (NotAllowedError, insecure context, etc.)
      try {
        const textarea = document.createElement('textarea');
        textarea.value = localText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.opacity = '0';
        textarea.style.pointerEvents = 'none';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (ok) {
          setCopyStatus('success');
          setTimeout(() => setCopyStatus('idle'), 2000);
          return;
        }
      } catch (execErr) {
        // execCommand also failed — fall through to error state
      }
      setCopyStatus('error');
      setTimeout(() => setCopyStatus('idle'), 2000);
    }
  };

  const dismissWarning = () => {
    setShowWarning(false);
  };

  // Expose methods to parent via ref
  useImperativeHandle(ref, () => ({
    highlightKeyword: (keyword: string) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const text = textarea.value;
      const index = text.toLowerCase().indexOf(keyword.toLowerCase());
      if (index >= 0) {
        textarea.focus();
        textarea.setSelectionRange(index, index + keyword.length);
        textarea.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
    clearHighlight: () => {
      const textarea = textareaRef.current;
      if (textarea) {
        textarea.setSelectionRange(0, 0);
      }
    },
  }));

  return (
    <div className="space-y-4">
      {showWarning && detectionResult.warningMessage && (
        <div
          className="p-4 bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)] rounded-lg flex items-center justify-between"
          role="alert"
          aria-live="polite"
        >
          <span className="flex-1">{detectionResult.warningMessage}</span>
          <button
            type="button"
            onClick={dismissWarning}
            className="ml-4 px-3 py-1 text-sm border border-[var(--rv-warning)]/30 rounded bg-[var(--rv-warning-bg)] text-[var(--rv-warning)] hover:bg-[var(--rv-warning)]/50 transition-colors"
            aria-label="Dismiss warning"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-[var(--rv-ink-secondary)]">ATS X-Ray View</span>
          <button
            type="button"
            onClick={handleCopy}
            className="btn-secondary text-sm px-3 py-1.5"
            aria-label="Copy extracted text to clipboard"
          >
            Copy
          </button>
          {copyStatus === 'success' && (
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Copied!</span>
          )}
          {copyStatus === 'error' && (
            <span className="text-[10px] text-red-600 dark:text-red-400 font-medium">Copy blocked</span>
          )}
        </div>
        <textarea
          ref={textareaRef}
          id="ats-xray-text"
          value={localText}
          onChange={handleTextChange}
          rows={15}
          spellCheck={false}
          className="textarea font-mono text-sm"
          aria-label="ATS X-Ray view - extracted resume text"
        />
        {/* Paste fallback: used when PDF extraction is unusable — closed by default */}
        <details className="mt-4 space-y-2 pt-2 border-t border-[var(--rv-border)]">
          <summary className="cursor-pointer list-none text-xs font-medium text-[var(--rv-ink-muted)] uppercase tracking-wider select-none hover:text-[var(--rv-ink)] transition-colors">
            PDF text look off? Edit or paste raw resume text manually
          </summary>
          <textarea
            id="ats-xray-paste"
            rows={6}
            spellCheck={false}
            className="textarea font-mono text-sm mt-2"
            placeholder="Paste your resume text here if PDF extraction doesn't work well..."
            aria-label="Paste resume text directly"
            onChange={(e) => onTextChange(e.target.value)}
          />
        </details>
      </div>
    </div>
  );
});

ATSXRay.displayName = 'ATSXRay';