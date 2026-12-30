'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

interface TurnstileWidgetProps {
  onSuccess?: (token: string) => void;
  onError?: (error: string) => void;
  theme?: 'light' | 'dark' | 'auto';
  size?: 'normal' | 'compact';
  tabIndex?: number;
  /** External control for lazy loading - when true, loads and renders Turnstile */
  isVisible?: boolean;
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
  tabIndex = 0,
  isVisible: externalVisible = false
}: TurnstileWidgetProps) {
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [scriptError, setScriptError] = useState(false);
  const [widgetId, setWidgetId] = useState<string | null>(null);
  const [internalVisible, setInternalVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const tokenRef = useRef<string | null>(null);
  const scriptLoadPromise = useRef<Promise<void> | null>(null);

  // Use external visibility if provided, otherwise internal state
  const isVisible = externalVisible || internalVisible;

  // Load Turnstile script on demand (when widget becomes visible)
  const ensureScriptLoaded = useCallback((): Promise<void> => {
    if (scriptLoaded) return Promise.resolve();
    if (scriptError) return Promise.reject(new Error('Script failed to load'));
    
    if (scriptLoadPromise.current) {
      return scriptLoadPromise.current;
    }

    scriptLoadPromise.current = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        setScriptLoaded(true);
        resolve();
      };
      script.onerror = () => {
        setScriptError(true);
        onError?.('Failed to load Turnstile. Please check your connection.');
        reject(new Error('Failed to load Turnstile script'));
      };
      document.body.appendChild(script);
    });

    return scriptLoadPromise.current;
  }, [scriptLoaded, scriptError, onError]);

  useEffect(() => {
    if (!isVisible || scriptLoaded || scriptError) return;
    if (window.turnstile) setScriptLoaded(true);
    else void ensureScriptLoaded().catch(() => setScriptError(true));
  }, [isVisible, scriptLoaded, scriptError, ensureScriptLoaded]);

  // Render Turnstile widget when script is loaded and visible
  useEffect(() => {
    if (!scriptLoaded || !containerRef.current || widgetId || !isVisible) return;

    const sitekey = import.meta.env['PUBLIC_TURNSTILE_SITEKEY'];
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
        onSuccess?.('');
        onError?.('Turnstile token expired. Please complete the challenge again.');
      },
      tabIndex,
    });

    setWidgetId(id);
  }, [scriptLoaded, theme, size, tabIndex, onSuccess, onError, widgetId, isVisible]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (widgetId && window.turnstile) {
        window.turnstile.remove(widgetId);
      }
    };
  }, [widgetId]);

  // Show loading state only when visible but not loaded
  if (isVisible && scriptError) {
    return (
      <div className="space-y-4" role="alert">
        <div className="p-4 bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)] rounded-lg">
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
      {isVisible && !scriptLoaded && (
        <div className="text-sm text-gray-500" aria-live="polite">
          Loading Turnstile challenge...
        </div>
      )}
    </div>
  );
}

// Export a hook for lazy loading Turnstile on user action
export function useTurnstileLazy() {
  const [isVisible, setIsVisible] = useState(false);
  
  const show = useCallback(() => {
    setIsVisible(true);
  }, []);
  
  return { isVisible, show };
}

// For internal use when not using the hook
export function TurnstileWidgetInternal({ 
  onSuccess, 
  onError, 
  theme = 'auto', 
  size = 'normal',
  tabIndex = 0 
}: Omit<TurnstileWidgetProps, 'isVisible'>) {
  return <TurnstileWidget {...{ onSuccess, onError, theme, size, tabIndex }} />;
}

// Export getToken and reset for external use if needed
export { TurnstileWidget as default };
