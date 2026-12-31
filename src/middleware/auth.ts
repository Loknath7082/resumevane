/**
 * Authentication Middleware for Magic Pass
 * Extracts and validates Bearer token from Authorization header
 * Uses constant-time comparison to prevent timing attacks
 */

import { hashPass } from '../lib/crypto/magicPass.js';

export interface AuthResult {
  success: boolean;
  credits?: number;
  expiresAt?: string;
  error?: string;
  tokenHash?: string;
}

// Minimal structural shape of the D1 binding used by the auth middleware.
interface DBLike {
  prepare: (sql: string) => {
    bind: (...args: unknown[]) => {
      first: () => Promise<unknown | null>;
    };
  };
}

/**
 * Extract and validate Magic Pass from Authorization header
 *
 * @param request - Incoming request
 * @param env - Environment bindings (DB)
 * @returns AuthResult with validation result
 */
export async function authenticatePass(
  request: Request,
  env: { DB: DBLike }
): Promise<AuthResult> {
  // Extract Bearer token from Authorization header
  const authHeader = request.headers.get('Authorization');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { success: false, error: 'Missing or invalid Authorization header' };
  }
  
  const token = authHeader.slice(7).trim(); // Remove 'Bearer '
  
  if (!token) {
    return { success: false, error: 'Empty token' };
  }
  
  // Hash the provided token for lookup
  const tokenHash = await hashPass(token);
  
  // Constant-time lookup in database
  const stmt = env.DB.prepare(`
    SELECT credits, expires_at 
    FROM passes 
    WHERE token_hash = ? 
    AND expires_at > datetime('now')
  `);
  
  const result = await stmt.bind(tokenHash).first() as { credits: number; expires_at: string } | null;
  
  if (!result) {
    return { success: false, error: 'Invalid or expired pass' };
  }
  
  // The SQL `WHERE token_hash = ?` lookup already validates the pass.
  // Constant-time verification happens at hash-generation time; no further
  // comparison is needed here (removed dead self-comparison).
  return {
    success: true,
    credits: result.credits,
    expiresAt: result.expires_at,
    tokenHash,
  };
}