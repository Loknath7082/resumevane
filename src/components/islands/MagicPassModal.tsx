'use client';

import { useEffect, useRef, useCallback } from 'react';
import { saveMagicPass, getMagicPass } from '../../lib/storage/idb.js';

interface MagicPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  pass: string;
  hash: string;
  credits: number;
}

export function MagicPassModal({ isOpen, onClose, pass, hash, credits }: MagicPassModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);
  const focusableElementsRef = useRef<HTMLElement[]>([]);

  // Save to IndexedDB on mount
  useEffect(() => {
    if (isOpen) {
      saveMagicPass(pass, hash, credits);
    }
  }, [isOpen, pass, hash, credits]);

  // Cross-tab sync
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'resumevane_magic_pass' && e.newValue) {
        try {
          const data = JSON.parse(e.newValue);
          // Could trigger a re-fetch or update local state
          console.log('Magic pass updated in another tab:', data);
        } catch {
          // Ignore parse errors
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Focus trap
  useEffect(() => {
    if (!isOpen || !modalRef.current) return;

    // Save current focus
    previousActiveElement.current = document.activeElement as HTMLElement;

    // Get focusable elements
    const focusableSelectors = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    focusableElementsRef.current = Array.from(
      modalRef.current.querySelectorAll(focusableSelectors)
    ) as HTMLElement[];

    // Focus first element
    if (focusableElementsRef.current.length > 0) {
      focusableElementsRef.current[0]?.focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      const focusable = focusableElementsRef.current;
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      // These should always exist since we checked length > 0, but TypeScript needs assurance
      if (!first || !last) return;

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      // Restore focus
      if (previousActiveElement.current) {
        previousActiveElement.current.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(pass);
      // Could show toast here
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  }, [pass]);

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="magic-pass-title"
    >
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div 
          ref={modalRef}
          className="relative w-full max-w-md bg-white rounded-xl shadow-xl p-6"
        >
          <h2 id="magic-pass-title" className="text-xl font-semibold text-gray-900 mb-2">
            Your Magic Pass
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            Shown once — copy now and save securely. This pass will never be shown again.
          </p>

          {/* Pass Display */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Magic Pass
            </label>
            <div className="flex items-center gap-2">
              <code 
                className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg font-mono text-sm text-gray-900 select-all"
                aria-label="Magic pass token"
              >
                {pass}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="px-4 py-2 bg-brand text-white rounded-lg hover:bg-brand-hover transition-colors focus:ring-2 focus:ring-brand focus:ring-offset-2"
                aria-label="Copy magic pass to clipboard"
              >
                Copy
              </button>
            </div>
          </div>

          {/* Credits */}
          <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm font-medium text-green-800">
              Credits: <span className="font-mono">{credits}</span> / 7
            </p>
            <p className="text-xs text-green-700 mt-1">
              Each AI tailoring uses 1 credit. No expiry.
            </p>
          </div>

          {/* Warning */}
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-sm text-amber-800">
              ⚠️ <strong>This pass will never be shown again.</strong> Copy it now and save it securely.
              You'll need it to access paid mode features.
            </p>
          </div>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 focus:ring-2 focus:ring-brand focus:ring-offset-2 transition-colors"
          >
            I've Saved My Pass
          </button>
        </div>
      </div>
    </div>
  );
}