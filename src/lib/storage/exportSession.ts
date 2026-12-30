/**
 * Session-scoped export session persistence (sessionStorage).
 *
 * Persists the parsed resume + active results state across the Home
 * <-> /templates navigation so clicking "Format & Export in 4 ATS Templates"
 * and then going Back / Home restores the uploaded resume and opens the
 * results view immediately instead of resetting to a blank upload screen.
 *
 * sessionStorage is used (not localStorage) so the state is scoped to the
 * current tab and cleared when the tab closes — a draft that was intentionally
 * abandoned does not linger forever.
 *
 * Key: resumevane_export_session_v1
 */

import type { PdfTextItem } from '@/components/islands/PDFExtractor';

const STORAGE_KEY = 'resumevane_export_session_v1';

export interface ExportSession {
  resumeText: string;
  resumeFileName: string | null;
  jdText: string;
  showResults: boolean;
  activeTab: 'readability' | 'keywords' | 'phrases' | 'extra' | 'ai-tailor';
  pdfItems?: PdfTextItem[];
  links?: string[];
}

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof sessionStorage !== 'undefined';
}

function safeGetItem(key: string): string | null {
  if (!isBrowser()) return null;
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): boolean {
  if (!isBrowser()) return false;
  try {
    sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadExportSession(): ExportSession | null {
  const raw = safeGetItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ExportSession;
    if (
      typeof parsed.resumeText !== 'string' ||
      typeof parsed.jdText !== 'string' ||
      typeof parsed.showResults !== 'boolean' ||
      (parsed.resumeFileName !== null && typeof parsed.resumeFileName !== 'string')
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveExportSession(data: ExportSession): boolean {
  const json = JSON.stringify(data);
  return safeSetItem(STORAGE_KEY, json);
}

export function clearExportSession(): boolean {
  if (!isBrowser()) return false;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
