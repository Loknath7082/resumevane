/**
 * IndexedDB Typed Schema for Magic Pass Persistence
 * Provides client-side storage for Magic Pass with cross-tab sync
 * Uses idb@^8.0.0 typed API
 */

import { openDB, type DBSchema } from 'idb';
import type { MagicPass } from '../../types/index.js';

/**
 * ResumeVaneDB - IndexedDB schema definition
 * 
 * Stores:
 * - magicPass: Magic Pass token, hash, credits, and creation timestamp
 * - auditCache: Cached audit results for resume/JD pairs
 */
interface ResumeVaneDB extends DBSchema {
  magicPass: {
    key: string;
    value: {
      pass: string;
      hash: string;
      credits: number;
      createdAt: number;
    };
  };
  auditCache: {
    key: string;
    value: {
      resume: string;
      jd: string;
      result: unknown;
      timestamp: number;
    };
  };
}

/**
 * Database promise - lazy initialization (only in browser)
 * Database name: 'resumevane', version: 1
 */
let dbPromiseInstance: Promise<unknown> | null = null;

function getDbPromise() {
  if (typeof window === 'undefined') {
    // Return a dummy promise that will never resolve during SSR
    return Promise.resolve(null);
  }
  
  if (!dbPromiseInstance) {
    dbPromiseInstance = openDB<ResumeVaneDB>('resumevane', 1, {
      upgrade(db) {
        db.createObjectStore('magicPass');
        db.createObjectStore('auditCache');
      },
    });
  }
  
  return dbPromiseInstance;
}

export const dbPromise = getDbPromise();

/**
 * Save Magic Pass to IndexedDB
 * 
 * @param pass - Raw Magic Pass token (UUID)
 * @param hash - SHA-256 hash of the pass
 * @param credits - Number of credits remaining
 */
export async function saveMagicPass(
  pass: string,
  hash: string,
  credits: number
): Promise<void> {
  const db = (await dbPromise) as { put: (store: string, value: unknown, key?: string | number) => Promise<unknown>; get: (store: string, key: string | number) => Promise<unknown> };
  await db.put('magicPass', { pass, hash, credits, createdAt: Date.now() }, 'current');
  
  // Trigger cross-tab sync
  window.dispatchEvent(new StorageEvent('storage', {
    key: 'magicPass',
    newValue: JSON.stringify({ pass, hash, credits, createdAt: Date.now() }),
  }));
}

/**
 * Get Magic Pass from IndexedDB
 * 
 * @returns MagicPass object or undefined if not found
 */
export async function getMagicPass(): Promise<MagicPass | undefined> {
  const db = (await dbPromise) as { put: (store: string, value: unknown, key?: string | number) => Promise<unknown>; get: (store: string, key: string | number) => Promise<unknown> };
  const data = await db.get('magicPass', 'current');
  return data as MagicPass | undefined;
}

/**
 * Cross-tab synchronization
 * Listens for storage events from other tabs and triggers reload
 */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === 'magicPass') {
      // Magic Pass changed in another tab - could trigger UI update
      // The actual reload/refresh logic would be implemented in the UI layer
      console.debug('[idb] Magic Pass updated in another tab');
    }
  });
}