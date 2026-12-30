'use client';

import { useState, useMemo, useCallback } from 'react';
import { diffWords, applyPatch } from 'diff';

interface BulletDiff {
  original: string;
  tailored: string;
  changes: Array<{ type: 'added' | 'removed' | 'unchanged'; value: string }>;
}

interface SideBySideDiffProps {
  diffs: BulletDiff[];
  onAccept: (index: number) => void;
  onReject: (index: number) => void;
  acceptedIndices?: number[];
  rejectedIndices?: number[];
}

export function SideBySideDiff({ 
  diffs, 
  onAccept, 
  onReject, 
  acceptedIndices = [], 
  rejectedIndices = [] 
}: SideBySideDiffProps) {
  const [pendingDiffs, setPendingDiffs] = useState<BulletDiff[]>(diffs);
  
  const acceptedCount = useMemo(() => acceptedIndices.length, [acceptedIndices]);
  const rejectedCount = useMemo(() => rejectedIndices.length, [rejectedIndices]);
  const pendingCount = useMemo(() => pendingDiffs.length, [pendingDiffs]);
  
  const handleAccept = useCallback((index: number) => {
    const originalIndex = diffs.indexOf(pendingDiffs[index]!);
    onAccept(originalIndex);
    
    // Remove from pending
    setPendingDiffs(prev => prev.filter((_, i) => i !== index));
  }, [diffs, pendingDiffs, onAccept]);
  
  const handleReject = useCallback((index: number) => {
    const originalIndex = diffs.indexOf(pendingDiffs[index]!);
    onReject(originalIndex);
    
    // Remove from pending
    setPendingDiffs(prev => prev.filter((_, i) => i !== index));
  }, [diffs, pendingDiffs, onReject]);
  
  const renderDiff = (changes: BulletDiff['changes']) => {
    return (
      <span className="font-mono text-sm">
        {changes.map((change, i) => (
          <span 
            key={i}
            className={
              change.type === 'added' ? 'bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)] px-1 rounded' :
              change.type === 'removed' ? 'bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)] line-through px-1 rounded' :
              'text-gray-900'
            }
          >
            {change.value}
          </span>
        ))}
      </span>
    );
  };
  
  if (pendingDiffs.length === 0 && acceptedCount + rejectedCount > 0) {
    return (
      <div className="space-y-4">
        <div className="p-4 bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)] rounded-lg" role="status">
          <h3 className="font-semibold">All changes reviewed!</h3>
          <p className="mt-1">
            {acceptedCount} accepted, {rejectedCount} rejected. Ready to generate your application pack.
          </p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="space-y-4" role="region" aria-label="Side-by-side diff review">
      {/* Summary */}
      <div className="p-4 bg-gray-50 rounded-lg">
        <h3 className="font-semibold text-gray-900 mb-2">Review Changes</h3>
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="px-2 py-1 bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)] rounded">✓ {acceptedCount} Accepted</span>
          <span className="px-2 py-1 bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)] rounded">✗ {rejectedCount} Rejected</span>
          <span className="px-2 py-1 bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)] rounded">⏳ {pendingCount} Pending</span>
        </div>
      </div>
      
      {/* Diffs */}
      <div className="space-y-4">
        {pendingDiffs.map((diff, index) => (
          <div 
            key={index} 
            className="bg-white border border-gray-200 rounded-lg p-4"
          >
            <div className="flex items-start justify-between mb-3">
              <h4 className="font-medium text-gray-900">Bullet {index + 1}</h4>
              <div className="flex gap-2">
                <button
                  onClick={() => handleAccept(index)}
                  className="px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm font-medium transition-colors focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
                  aria-label={`Accept change ${index + 1}`}
                >
                  Accept
                </button>
                <button
                  onClick={() => handleReject(index)}
                  className="px-3 py-1.5 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm font-medium transition-colors focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                  aria-label={`Reject change ${index + 1}`}
                >
                  Reject
                </button>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Original */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">Original</label>
                <div className="p-3 bg-gray-50 border border-gray-200 rounded min-h-[60px]">
                  {diff.original ? (
                    renderDiff(diff.changes.filter(c => c.type !== 'added'))
                  ) : (
                    <span className="text-gray-400 italic">No original bullet</span>
                  )}
                </div>
              </div>
              
              {/* Tailored */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">Tailored</label>
                <div className="p-3 bg-gray-50 border border-gray-200 rounded min-h-[60px]">
                  {diff.tailored ? (
                    renderDiff(diff.changes)
                  ) : (
                    <span className="text-gray-400 italic">No tailored version</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {/* Inline Diff View */}
      <details className="mt-6">
        <summary className="cursor-pointer font-medium text-gray-700 hover:text-gray-900">
          View as inline diff
        </summary>
        <div className="mt-4 space-y-3">
          {pendingDiffs.map((diff, index) => (
            <div key={index} className="p-3 bg-gray-50 rounded border">
              <p className="font-mono text-sm">
                {diff.changes.map((change, i) => (
                  <span
                    key={i}
                    className={
                      change.type === 'added' ? 'bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)] px-1 rounded' :
                      change.type === 'removed' ? 'bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)] line-through px-1 rounded' :
                      'text-gray-900'
                    }
                  >
                    {change.value}
                  </span>
                ))}
              </p>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
