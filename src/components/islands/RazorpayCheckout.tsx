'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { TurnstileWidget, useTurnstileLazy } from './TurnstileWidget';
import { generateMagicPass, hashPass } from '../../lib/crypto/magicPass';
import { dbPromise, getMagicPass, saveMagicPass } from '../../lib/storage/idb';
import { MagicPassModal } from './MagicPassModal';

// Structural shape of the IndexedDB wrapper used for Magic Pass persistence.
interface KVLike {
  get: (store: string, key: string | number) => Promise<unknown>;
  add: (store: string, value: unknown, key?: string | number) => Promise<unknown>;
  delete: (store: string, key: string | number) => Promise<unknown>;
}

interface RazorpayCheckoutProps {
  email?: string;
  onSuccess?: (pass: string, credits: number) => void;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  prefill?: {
    email?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  close: () => void;
  on: (event: string, handler: (response: { error: { code: string; description: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface CreateOrderResponse {
  order_id: string;
  amount: number;
  currency: string;
}

export function RazorpayCheckout({ email, onSuccess }: RazorpayCheckoutProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [scriptError, setScriptError] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const scriptLoadPromise = useRef<Promise<void> | null>(null);

  // Lazy-load Turnstile only when payment flow starts
  const { isVisible: turnstileVisible, show: showTurnstile } = useTurnstileLazy();

  // Graceful unconfigured state: when Razorpay key or Turnstile sitekey are
  // not configured yet, show a friendly user-facing message instead of a raw
  // technical error. Checkout stays unavailable until keys are provisioned.
  const razorpayKeyId = import.meta.env['PUBLIC_RAZORPAY_KEY_ID'];
  const turnstileSitekey = import.meta.env['PUBLIC_TURNSTILE_SITEKEY'];
  const isCheckoutConfigured = Boolean(razorpayKeyId && turnstileSitekey);
  const [pending, setPending] = useState('');
  const [restore, setRestore] = useState('');
  const [active, setActive] = useState<{ pass: string; hash: string; credits: number }>();
  const [showPass, setShowPass] = useState(false);
  const [challenge, setChallenge] = useState(0);

  useEffect(() => {
    if (!isCheckoutConfigured) return;
    void (async () => {
      const db = (await dbPromise) as KVLike;
      const saved = await getMagicPass();
      if (saved && saved.credits > 0) {
        setActive(saved);
        onSuccess?.(saved.pass, saved.credits);
      }
      setPending(((await db.get('magicPass', 'pending')) as { pass?: string } | undefined)?.pass ?? '');
    })().catch(() => setError('Browser storage is unavailable. Enable it before paying.'));
  }, [isCheckoutConfigured]);

  async function activate(pass: string) {
    if (!turnstileToken) {
      showTurnstile();
      setTurnstileError('Complete verification, then check your pass again.');
      return;
    }
    setLoading(true);
    setError(null);
    setTurnstileError(null);
    setTurnstileToken('');
    setChallenge(n => n + 1);
    try {
      const res = await fetch('/api/pass/status', { headers: {
        Authorization: `Bearer ${pass}`, 'cf-turnstile-response': turnstileToken,
      }, cache: 'no-store' });
      if (!res.ok) throw new Error('Pass inactive or expired. If you just paid, wait for confirmation and check again. Do not pay twice.');
      const { credits } = await res.json() as { credits: number };
      const hash = await hashPass(pass);
      await saveMagicPass(pass, hash, credits);
      if (pending === pass) await (await dbPromise as KVLike).delete('magicPass', 'pending');
      setPending('');
      setRestore('');
      setActive({ pass, hash, credits });
      setShowPass(true);
      onSuccess?.(pass, credits);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify pass. Retry without paying again.');
    } finally {
      setLoading(false);
    }
  }

  // Load Razorpay Checkout script on demand (when user clicks)
  const ensureScriptLoaded = useCallback((): Promise<void> => {
    if (scriptLoaded) return Promise.resolve();
    if (scriptError) return Promise.reject(new Error('Script failed to load'));

    if (scriptLoadPromise.current) {
      return scriptLoadPromise.current;
    }

    scriptLoadPromise.current = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => {
        setScriptLoaded(true);
        resolve();
      };
      script.onerror = () => {
        setScriptError(true);
        setError('Failed to load Razorpay. Please check your connection.');
        reject(new Error('Failed to load Razorpay script'));
      };
      document.body.appendChild(script);
    });

    return scriptLoadPromise.current;
  }, [scriptLoaded, scriptError]);

  const handlePayment = useCallback(async () => {
    setError(null);
    setTurnstileError(null);

    try {
      // Always collect a Turnstile token before calling create-order.
      // If TURNSTILE_SECRET is not configured server-side, create-order will
      // still proceed (middleware returns 500 only if secret is missing; we
      // can't know that from the client, so we always try with a token first).
      if (!turnstileToken) {
        // Show the Turnstile challenge and wait for a token
        showTurnstile();
        setTurnstileError('Please complete the verification challenge below before paying.');
        return;
      }

      setLoading(true);
      await ensureScriptLoaded();
      const token = await generateMagicPass();
      const db = (await dbPromise) as KVLike;
      setTurnstileToken('');
      setChallenge(n => n + 1);

      // Call our backend to create order, sending the Turnstile token
      const response = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'cf-turnstile-response': turnstileToken,
        },
        body: JSON.stringify({ passHash: token.hash }),
      });

      if (!response.ok) {
        const errorData: { error?: string } = await response.json();
        throw new Error(errorData.error || 'Failed to create order');
      }

      const { order_id, amount, currency } = await response.json() as CreateOrderResponse;
      // add (not put) also prevents two tabs from overwriting an unclaimed pass.
      await db.add('magicPass', { ...token, credits: 0, createdAt: Date.now() }, 'pending');
      setPending(token.pass);
      proceedToRazorpay(order_id, amount, currency);
    } catch (err) {
      setLoading(false);
      const message = err instanceof Error ? err.message : 'Payment failed. Please try again.';
      setError(message);
    }
  }, [ensureScriptLoaded, email, turnstileToken, showTurnstile]);

  const proceedToRazorpay = (order_id: string, amount: number, currency: string) => {
    // Get Razorpay key from environment (injected at build time)
    const keyId = razorpayKeyId;

    if (!keyId) {
      setLoading(false);
      setError('Payment not configured. Please contact support.');
      return;
    }

    // Open Razorpay Checkout
    const options: RazorpayOptions = {
      key: keyId,
      amount,
      currency,
      order_id,
      prefill: {
        email,
      },
      theme: {
        color: '#B45309',
      },
      handler: () => {
        setLoading(false);
        setTurnstileError(null);
      },
      modal: {
        ondismiss: () => {
          setLoading(false);
          setError(null);
        },
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (response: { error: { code: string; description: string } }) => {
      setLoading(false);
      setError(`Payment failed: ${response.error.description}`);
    });
    rzp.open();
  };

  if (scriptError) {
    return (
      <div className="space-y-4" role="alert">
        <div className="p-4 bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)] rounded-lg">
          Failed to load payment system. Please refresh the page and try again.
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-brand text-white rounded-lg hover:bg-brand-hover transition-colors"
        >
          Refresh Page
        </button>
      </div>
    );
  }

  // When checkout keys are not configured yet, show a clean user-facing
  // banner instead of a raw technical error or a broken payment button.
  if (!isCheckoutConfigured) {
    return (
      <div className="space-y-3" role="status">
        <div className="p-4 bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)] rounded-lg">
          <p className="font-medium">
            AI Tailor Pass is coming soon. Free ATS checks and clean PDF/DOCX exports are ready to use now.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {active && <>
        <button type="button" className="underline" onClick={() => setShowPass(true)}>Show saved Magic Pass</button>
        <MagicPassModal {...active} isOpen={showPass} onClose={() => setShowPass(false)} />
      </>}
      {pending ? <div className="space-y-3">
        <p role="status">Your pass is saved on this device. After payment, verify activation here. Keep this code private.</p>
        <details><summary>Show recovery code</summary><code className="break-all">{pending}</code></details>
        <button type="button" disabled={loading} className="btn-primary" onClick={() => activate(pending)}>Check payment and activate</button>
        <button type="button" disabled={loading} className="underline" onClick={async () => {
          if (!window.confirm('Only cancel an unpaid order. Save the recovery code first. Remove this pending pass?')) return;
          await (await dbPromise as KVLike).delete('magicPass', 'pending');
          setPending('');
        }}>Cancel unpaid order</button>
      </div> : !active?.credits && (
      <button
        type="button"
        onClick={handlePayment}
        disabled={loading}
        className="w-full px-6 py-3 bg-brand text-white rounded-lg font-medium hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
        aria-busy={loading}
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Processing...
          </span>
        ) : (
          `Upgrade to Paid Mode - ₹${import.meta.env['PUBLIC_SITE_PRICE_INR'] || 49}`
        )}
      </button>
      )}
      <details>
        <summary>Restore a Magic Pass</summary>
        <label>Private pass code<input type="password" className="input" value={restore} onChange={e => setRestore(e.target.value.trim())} /></label>
        <button type="button" disabled={loading || !restore} onClick={() => activate(restore)}>Verify and restore</button>
      </details>
      {active && <button type="button" className="underline" onClick={async () => {
        if (!window.confirm('Save your pass code first. Remove it from this browser to use another pass?')) return;
        await (await dbPromise as KVLike).delete('magicPass', 'current');
        setActive(undefined);
        onSuccess?.('', 0);
      }}>Remove saved pass</button>}

      {turnstileError && (
        <div className="p-4 bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)] rounded-lg" role="alert">
          {turnstileError}
        </div>
      )}

      {/* Turnstile widget — rendered when the payment flow starts and Turnstile is active */}
      <div style={{ display: turnstileToken ? 'none' : 'block' }}>
        <TurnstileWidget
          key={challenge}
          onSuccess={setTurnstileToken}
          onError={(err) => setTurnstileError(`Turnstile: ${err}`)}
          theme="auto"
          size="normal"
          isVisible={turnstileVisible || !!turnstileError || !!pending}
        />
      </div>

      {error && (
        <div className="p-4 bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)] rounded-lg" role="alert">
          {error}
        </div>
      )}

      <p className="text-sm text-center text-gray-500">
        Secure payment via Razorpay. Supports UPI, Cards, NetBanking, Wallets.
        <br />
        One-time payment. No subscription. 7 credits valid for one year.
      </p>

      <p className="text-xs text-center text-gray-400">
        By proceeding, you agree to our{' '}
        <a href="/terms" className="underline hover:text-brand">Terms of Service</a>{' '}
        and{' '}
        <a href="/privacy" className="underline hover:text-brand">Privacy Policy</a>.
      </p>
    </div>
  );
}
