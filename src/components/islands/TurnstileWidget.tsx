'use client';

import { useState, useEffect, useRef } from 'react';

interface TurnstileWidgetProps {
  onSuccess?: (token: string) => void;
  onError?: (error: string) => void;
  theme?: 'light' | 'dark' | 'auto';
  size?: 'normal' | 'compact';
  tabIndex?: number;
}

declare global {
  interface Window {
    turnstile: {
      render: (container: string | HTMLElement, options: {
        sitekey: string;
        theme?: string;
        size?: string;
        callback?: (token: string) => void;
        'error-callback'?: () => void;
        'expired-callback'?: () => void;
        'retry'?: 'auto' | 'never';
        tabIndex?: number;
      }) => string;
      remove: (widgetId: string) => void;
      reset: (widgetId: string) => void;
      getResponse: (widgetId: string) => string | undefined;
    };
  }
}

export function TurnstileWidget({ 
  onSuccess, 
  onError, 
  theme = 'auto', 
  size = 'normal',
  tabIndex = 0 
}: TurnstileWidgetProps) {
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [scriptError, setScriptError] = useState(false);
  const [widgetId, setWidgetId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const tokenRef = useRef<string | null>(null);

  // Dynamically load Turnstile script
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      setScriptLoaded(true);
    };
    script.onerror = () => {
      setScriptError(true);
      onError?.('Failed to load Turnstile. Please check your connection.');
    };
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
      // Clean up widget if it exists
      if (widgetId && window.turnstile) {
        window.turnstile.remove(widgetId);
      }
    };
  }, [widgetId, onError]);

  // Render Turnstile widget when script is loaded
  useEffect(() => {
    if (!scriptLoaded || !containerRef.current || widgetId) return;

    const sitekey = import.meta.env['TURNSTILE_SITEKEY'];
    if (!sitekey) {
      onError?.('Turnstile sitekey not configured');
      return;
    }

    const id = window.turnstile.render(containerRef.current, {
      sitekey,
      theme,
      size,
      callback: (token: string) => {
        tokenRef.current = token;
        onSuccess?.(token);
      },
      'error-callback': () => {
        onError?.('Turnstile challenge failed. Please try again.');
      },
      'expired-callback': () => {
        onError?.('Turnstile token expired. Please complete the challenge again.');
      },
      tabIndex,
    });

    setWidgetId(id);
  }, [scriptLoaded, theme, size, tabIndex, onSuccess, onError]);

  if (scriptError) {
    return (
      <div className="space-y-4" role="alert">
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg">
          Failed to load Turnstile. Please refresh the page and try again.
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

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="turnstile-widget" />
      {!scriptLoaded && (
        <div className="text-sm text-gray-500" aria-live="polite">
          Loading Turnstile challenge...
        </div>
      )}
    </div>
  );
}

// Export getToken and reset for external use if needed
export { TurnstileWidget as default };