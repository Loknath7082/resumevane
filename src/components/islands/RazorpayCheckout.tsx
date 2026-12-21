'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { TurnstileWidget, useTurnstileLazy } from './TurnstileWidget';

interface RazorpayPaymentResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutProps {
  email?: string;
  onSuccess?: (pass: RazorpayPaymentResponse, credits: number) => void;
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
  const razorpayKeyId = import.meta.env['RAZORPAY_KEY_ID'];
  const turnstileSitekey = import.meta.env['TURNSTILE_SITEKEY'];
  const isCheckoutConfigured = Boolean(razorpayKeyId && turnstileSitekey);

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

      // Load script on first click
      await ensureScriptLoaded();

      setLoading(true);

      // Call our backend to create order, sending the Turnstile token
      const response = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'cf-turnstile-response': turnstileToken,
        },
      });

      if (!response.ok) {
        const errorData: { error?: string } = await response.json();
        // If Turnstile is not configured server-side (500), retry without token
        if (response.status === 500 && errorData.error?.includes('Turnstile not configured')) {
          setTurnstileToken('');
          const retryResponse = await fetch('/api/payment/create-order', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
          });
          if (!retryResponse.ok) {
            const retryData: { error?: string } = await retryResponse.json();
            throw new Error(retryData.error || 'Failed to create order');
          }
          const { order_id, amount, currency } = await retryResponse.json() as CreateOrderResponse;
          proceedToRazorpay(order_id, amount, currency);
          return;
        }
        throw new Error(errorData.error || 'Failed to create order');
      }

      const { order_id, amount, currency } = await response.json() as CreateOrderResponse;
      proceedToRazorpay(order_id, amount, currency);
    } catch (err) {
      setLoading(false);
      const message = err instanceof Error ? err.message : 'Payment failed. Please try again.';
      setError(message);
    }
  }, [ensureScriptLoaded, email, turnstileToken, showTurnstile]);

  const proceedToRazorpay = (order_id: string, amount: number, currency: string) => {
    // Get Razorpay key from environment (injected at build time)
    const keyId = import.meta.env['RAZORPAY_KEY_ID'];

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
        color: '#2563eb',
      },
      handler: (response) => {
        // Payment successful - notify parent, then the webhook handles pass issuance
        onSuccess?.(response, amount);
        window.location.href = `/payment/success?payment_id=${response.razorpay_payment_id}`;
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
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg">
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

  // When checkout keys are not configured yet, show a friendly user-facing
  // message instead of a raw technical error or a broken payment button.
  if (!isCheckoutConfigured) {
    return (
      <div className="space-y-3" role="status">
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg">
          <p className="font-medium text-amber-900">
            Paid AI Tailor checkout is currently being finalized — Free ATS Checks and Free AI Prompts are 100% available.
          </p>
          <p className="text-sm text-amber-700 mt-1">
            Razorpay and/or Turnstile keys are not provisioned yet. The paid AI Tailor pack will be available once checkout is configured.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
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
          `Upgrade to Paid Mode — ₹${import.meta.env['PUBLIC_SITE_PRICE_INR'] || 49}`
        )}
      </button>

      {turnstileError && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg" role="alert">
          {turnstileError}
        </div>
      )}

      {/* Turnstile widget — rendered when the payment flow starts and Turnstile is active */}
      <div style={{ display: turnstileToken ? 'none' : 'block' }}>
        <TurnstileWidget
          onSuccess={setTurnstileToken}
          onError={(err) => setTurnstileError(`Turnstile: ${err}`)}
          theme="auto"
          size="normal"
          isVisible={turnstileVisible || !!turnstileError}
        />
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg" role="alert">
          {error}
        </div>
      )}

      <p className="text-sm text-center text-gray-500">
        Secure payment via Razorpay. Supports UPI, Cards, NetBanking, Wallets.
        <br />
        One-time payment. No subscription. 7 credits. No expiry.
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
