'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { detectColumns, ColumnDetectionResult, PageDataForDetection } from '../../lib/algorithms/columnDetection';

interface ATSXRayProps {
  text: string;
  pageData: PageDataForDetection[];
  onTextChange: (text: string) => void;
}

export function ATSXRay({ text, pageData, onTextChange }: ATSXRayProps) {
  const [localText, setLocalText] = useState(text);
  const [detectionResult, setDetectionResult] = useState<ColumnDetectionResult>({
    isMultiColumn: false,
    columnCount: 1,
    warningMessage: '',
  });
  const [showWarning, setShowWarning] = useState(false);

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

  const handleTextChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setLocalText(newText);
    onTextChange(newText);
  }, [onTextChange]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(localText);
      // Could add a toast notification here
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const dismissWarning = () => {
    setShowWarning(false);
  };

  return (
    <div className="space-y-4">
      {showWarning && detectionResult.warningMessage && (
        <div
          className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg flex items-center justify-between"
          role="alert"
          aria-live="polite"
        >
          <span className="flex-1">{detectionResult.warningMessage}</span>
          <button
            type="button"
            onClick={dismissWarning}
            className="ml-4 px-3 py-1 text-sm bg-amber-100 text-amber-800 rounded hover:bg-amber-200 transition-colors"
            aria-label="Dismiss warning"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="ats-xray-text" className="block text-sm font-medium text-gray-700">
            ATS X-Ray View
          </label>
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors"
            aria-label="Copy extracted text to clipboard"
          >
            Copy
          </button>
        </div>
        <textarea
          id="ats-xray-text"
          value={localText}
          onChange={handleTextChange}
          rows={15}
          spellCheck={false}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 font-mono text-sm focus:ring-2 focus:ring-brand focus:border-transparent"
          aria-label="ATS X-Ray view — extracted resume text"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="paste-text-fallback" className="block text-sm font-medium text-gray-700">
          Or Paste Resume Text Directly
        </label>
        <textarea
          id="paste-text-fallback"
          onChange={handleTextChange}
          rows={6}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-900 focus:ring-2 focus:ring-brand focus:border-transparent"
          placeholder="Paste your resume text here if PDF extraction doesn't work well..."
          aria-label="Paste resume text directly"
        />
        <p className="text-sm text-gray-500">
          Text pasted here will run through the same audit pipeline.
        </p>
      </div>
    </div>
  );
}