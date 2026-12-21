/**
 * C-3: Routes exempt from Bearer-token auth.
 *
 * - webhook: HMAC-protected instead of Bearer-auth.
 * - create-order: public payment endpoint — new customers have no Magic Pass yet.
 *   rateLimit, turnstile, and securityHeaders still apply via the outer
 *   middleware sequence (onRequest: securityHeaders → auth → rateLimit → turnstile).
 *
 * All other /api/* routes require a valid Magic Pass (Bearer token).
 */
export function isAuthExemptRoute(pathname: string): boolean {
  if (pathname.startsWith('/api/payment/webhook')) return true;
  if (pathname.startsWith('/api/payment/create-order')) return true;
  return false;
}
