/**
 * Browser-only draft storage using localStorage
 * Key: resumevane_draft_v1
 * Features:
 * - Auto-saves resume text, file name, and JD text
 * - Restores on reload
 * - Safe for private/incognito browsing (try/catch)
 * - Skips saving if payload > 500KB
 * - Provides one-click clear functionality
 */

const STORAGE_KEY = 'resumevane_draft_v1';
const MAX_PAYLOAD_SIZE = 500 * 1024; // 500KB

export interface DraftData {
  resumeText: string;
  resumeFileName: string | null;
  jdText: string;
  timestamp: number;
}

/**
 * Check if we're in a browser environment
 */
function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

/**
 * Safely get item from localStorage
 */
function safeGetItem(key: string): string | null {
  if (!isBrowser()) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    // Private/incognito mode or quota exceeded
    return null;
  }
}

/**
 * Safely set item in localStorage
 */
function safeSetItem(key: string, value: string): boolean {
  if (!isBrowser()) return false;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    // Private/incognito mode or quota exceeded
    return false;
  }
}

/**
 * Safely remove item from localStorage
 */
function safeRemoveItem(key: string): boolean {
  if (!isBrowser()) return false;
  try {
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get the current draft from localStorage
 * Returns null if no draft exists or if data is corrupted
 */
export function getDraft(): DraftData | null {
  const raw = safeGetItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as DraftData;
    
    // Validate structure
    if (
      typeof parsed.resumeText !== 'string' ||
      typeof parsed.jdText !== 'string' ||
      typeof parsed.timestamp !== 'number' ||
      (parsed.resumeFileName !== null && typeof parsed.resumeFileName !== 'string')
    ) {
      return null;
    }

    // Optional: expire drafts older than 30 days
    const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
    if (Date.now() - parsed.timestamp > THIRTY_DAYS) {
      clearDraft();
      return null;
    }

    return parsed;
  } catch {
    // Corrupted data
    return null;
  }
}

/**
 * Save draft to localStorage
 * Returns true if saved successfully, false otherwise
 */
export function saveDraft(data: Omit<DraftData, 'timestamp'>): boolean {
  const payload: DraftData = {
    ...data,
    timestamp: Date.now(),
  };

  const json = JSON.stringify(payload);
  
  // Skip if payload exceeds 500KB
  if (json.length > MAX_PAYLOAD_SIZE) {
    return false;
  }

  return safeSetItem(STORAGE_KEY, json);
}

/**
 * Clear draft from localStorage
 */
export function clearDraft(): boolean {
  return safeRemoveItem(STORAGE_KEY);
}

/**
 * Check if a draft exists in localStorage
 */
export function hasDraft(): boolean {
  return getDraft() !== null;
}

/**
 * Get draft size in bytes (for debugging)
 */
export function getDraftSize(): number {
  const raw = safeGetItem(STORAGE_KEY);
  return raw ? raw.length : 0;
}