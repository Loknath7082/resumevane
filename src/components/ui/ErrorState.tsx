'use client';

import type { ReactNode, ButtonHTMLAttributes } from 'react';

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
}

interface RetryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Retry button component
 */
function RetryButton({ children, onClick, disabled, className = '', size = 'md', ...props }: RetryButtonProps) {
  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2',
    lg: 'px-6 py-3 text-lg',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`bg-brand text-white rounded-lg font-medium hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Inline error state (for within components)
 */
export function InlineError({ 
  message, 
  onRetry, 
  retryLabel = 'Retry',
  className = '',
  dismissible = false,
  onDismiss,
}: ErrorStateProps) {
  return (
    <div className={`p-4 bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)] rounded-lg flex items-start justify-between gap-4 ${className}`} role="alert" aria-live="assertive">
      <div className="flex-1">
        <p className="text-sm">{message}</p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {onRetry && (
          <RetryButton onClick={onRetry} size="sm">
            {retryLabel}
          </RetryButton>
        )}
        {dismissible && onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="p-1 text-[var(--rv-danger)] hover:text-[var(--rv-danger)] rounded transition-colors"
            aria-label="Dismiss error"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
