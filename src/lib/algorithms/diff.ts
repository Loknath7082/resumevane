/**
 * Side-by-Side Diff using jsdiff
 * Provides bullet-level Accept/Reject functionality
 */

import { diffWords } from 'diff';

export interface DiffResult {
  value: string;
  added?: boolean;
  removed?: boolean;
}

/**
 * Compute word-level diffs between original and tailored text
 * 
 * @param original - Original text
 * @param tailored - Tailored text
 * @returns Array of diff results
 */
export function computeBulletDiffs(original: string, tailored: string): DiffResult[] {
  return diffWords(original, tailored);
}

/**
 * Handle Accept action - return tailored text
 * 
 * @param diffs - Diff results from computeBulletDiffs
 * @returns Tailored text
 */
export function handleAccept(diffs: DiffResult[]): string {
  return diffs
    .filter(d => d.added || !d.removed)
    .map(d => d.value)
    .join('')
    .trim();
}

/**
 * Handle Reject action - return original text
 * 
 * @param diffs - Diff results from computeBulletDiffs
 * @returns Original text
 */
export function handleReject(diffs: DiffResult[]): string {
  return diffs
    .filter(d => d.removed || !d.added)
    .map(d => d.value)
    .join('')
    .trim();
}

/**
 * Apply patch based on action
 * 
 * @param original - Original text
 * @param diffs - Diff results
 * @param action - 'accept' or 'reject'
 * @returns Patched text
 */
export function applyPatch(original: string, diffs: DiffResult[], action: 'accept' | 'reject'): string {
  if (action === 'accept') {
    return handleAccept(diffs);
  }
  return handleReject(diffs);
}