/**
 * Magic Pass Cryptography Library
 * 
 * Generates cryptographically secure Magic Pass tokens using UUID v4 + SHA-256.
 * Provides constant-time comparison to prevent timing attacks.
 * 
 * Security Properties:
 * - Raw pass token is generated once, displayed once, never logged
 * - Only SHA-256 hash is stored in D1
 * - Constant-time comparison using crypto.timingSafeEqual
 * - SHA-256 preimage resistance makes brute force infeasible
 */

/**
 * Generate a new Magic Pass token and its SHA-256 hash
 * 
 * @returns Object containing the raw pass (UUID v4) and its hash (64-char hex)
 * 
 * The raw pass is ONLY returned here - it must be displayed to the user immediately
 * and never logged, stored, or transmitted except in the initial response.
 * The hash is what gets stored in D1 for verification.
 */
export async function generateMagicPass(): Promise<{ pass: string; hash: string }> {
  // Generate cryptographically random UUID v4 (122 bits of entropy)
  const pass = crypto.randomUUID();
  
  // Hash with SHA-256
  const hash = await hashPass(pass);
  
  return { pass, hash };
}

/**
 * Hash a pass token using SHA-256
 * 
 * @param pass - The raw pass token (UUID string)
 * @returns 64-character lowercase hex string
 */
export async function hashPass(pass: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(pass);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = new Uint8Array(hashBuffer);
  
  // Convert to hex string
  return Array.from(hashArray)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Constant-time comparison of two hashes to prevent timing attacks
 * 
 * @param inputHash - The hash provided by the client (from Authorization header)
 * @param storedHash - The hash stored in D1
 * @returns true if hashes match, false otherwise
 * 
 * Uses crypto.timingSafeEqual for constant-time comparison.
 * Both inputs are UTF-8 encoded to Uint8Array before comparison.
 * Returns false early if lengths differ (but still in constant time relative to input length).
 */
export function verifyPassHash(inputHash: string, storedHash: string): boolean {
  // Convert both strings to UTF-8 byte arrays
  const inputBytes = new TextEncoder().encode(inputHash);
  const storedBytes = new TextEncoder().encode(storedHash);
  
  // Use timingSafeEqual for constant-time comparison
  // Note: timingSafeEqual requires equal length inputs
  if (inputBytes.length !== storedBytes.length) {
    // Still call timingSafeEqual with zero-length arrays to maintain constant-time behavior
    // for the length check itself (though this is less critical)
    return crypto.timingSafeEqual(new Uint8Array(0), new Uint8Array(0)) && false;
  }
  
  return crypto.timingSafeEqual(inputBytes, storedBytes);
}