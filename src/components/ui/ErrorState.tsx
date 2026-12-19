'use client';

import type { ReactNode, ButtonHTMLAttributes } from 'react';

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
  variant?: 'inline' | 'card' | 'page';
  dismissible?: boolean;
  onDismiss?: () => void;
  title?: string;
}

interface RetryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Retry button component
 */
export function RetryButton({ children, onClick, disabled, className = '', size = 'md', ...props }: RetryButtonProps) {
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
    <div className={`p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg flex items-start justify-between gap-4 ${className}`} role="alert" aria-live="assertive">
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
            className="p-1 text-red-600 hover:text-red-800 rounded transition-colors"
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

/**
 * Card error state (for section-level errors)
 */
export function CardError({ 
  message, 
  onRetry, 
  retryLabel = 'Try Again',
  className = '',
  title = 'Something went wrong',
}: ErrorStateProps & { title?: string }) {
  return (
    <div className={`bg-white rounded-xl border border-red-200 p-6 ${className}`} role="alert" aria-live="assertive">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600" aria-hidden="true">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-medium text-red-800 mb-1">{title}</h3>
          <p className="text-red-700 text-sm">{message}</p>
          {onRetry && (
            <RetryButton onClick={onRetry} className="mt-3">
              {retryLabel}
            </RetryButton>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Page-level error state
 */
export function PageError({ 
  message, 
  onRetry, 
  retryLabel = 'Reload Page',
  className = '',
  title = 'Unable to load',
}: ErrorStateProps & { title?: string }) {
  return (
    <div className={`min-h-screen bg-gray-50 flex items-center justify-center p-4 ${className}`} role="alert" aria-live="assertive">
      <div className="max-w-md w-full text-center">
        <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4" aria-hidden="true">
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">{title}</h2>
        <p className="text-gray-600 mb-6">{message}</p>
        {onRetry && (
          <RetryButton onClick={onRetry}>
            {retryLabel}
          </RetryButton>
        )}
      </div>
    </div>
  );
}

/**
 * Network error state (specialized for network failures)
 */
export function NetworkError({ 
  onRetry, 
  retryLabel = 'Check Connection & Retry',
  className = '',
}: Omit<ErrorStateProps, 'message'>) {
  return (
    <CardError
      title="Connection Problem"
      message="Unable to connect to the server. Please check your internet connection and try again."
      onRetry={onRetry}
      retryLabel={retryLabel}
      className={className}
    />
  );
}

/**
 * API error state (specialized for API failures)
 */
export function ApiError({ 
  message = 'An unexpected error occurred. Please try again.',
  onRetry, 
  retryLabel = 'Retry',
  className = '',
}: Omit<ErrorStateProps, 'message'> & { message?: string }) {
  return (
    <CardError
      title="Request Failed"
      message={message}
      onRetry={onRetry}
      retryLabel={retryLabel}
      className={className}
    />
  );
}

/**
 * Empty state (for when no data is available)
 */
export function EmptyState({ 
  title = 'No data available',
  message = 'There\'s nothing to show here yet.',
  action,
  className = '',
}: {
  title?: string;
  message?: string;
  action?: { label: string; onClick: () => void };
  className?: string;
}) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200 p-8 text-center ${className}`} role="status">
      <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4" aria-hidden="true">
        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      </div>
      <h3 className="text-lg font-medium text-gray-900 mb-1">{title}</h3>
      <p className="text-gray-500 mb-6">{message}</p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="px-4 py-2 bg-brand text-white rounded-lg font-medium hover:bg-brand-hover transition-colors"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}