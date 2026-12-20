'use client';

interface LoadingStateProps {
  variant?: 'skeleton' | 'spinner' | 'text';
  size?: 'sm' | 'md' | 'lg';
  text?: string;
  className?: string;
  'aria-label'?: string;
}

/**
 * Generic LoadingState component
 */
export function LoadingState({ 
  variant = 'skeleton', 
  size = 'md', 
  text, 
  className = '',
  'aria-label': ariaLabel = 'Loading',
}: LoadingStateProps) {
  const sizeClasses = {
    sm: 'h-6 w-6',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  };

  if (variant === 'spinner') {
    return (
      <div className={`flex items-center justify-center ${className}`} role="status" aria-label={ariaLabel}>
        <div className={`${sizeClasses[size]} border-4 border-brand border-t-transparent rounded-full animate-spin`} />
        {text && <span className="sr-only">{text}</span>}
      </div>
    );
  }

  if (variant === 'text') {
    return (
      <div className={`flex items-center justify-center text-gray-600 ${className}`} role="status" aria-label={ariaLabel}>
        <div className={`${sizeClasses[size]} border-4 border-brand border-t-transparent rounded-full animate-spin mr-2`} />
        <span>{text || 'Loading...'}</span>
      </div>
    );
  }

  // Default skeleton variant
  return (
    <div className={`animate-pulse ${className}`} aria-label={ariaLabel}>
      <div className="h-6 bg-gray-200 rounded w-3/4 mb-4" />
      <div className="h-4 bg-gray-200 rounded w-1/2 mb-2" />
      <div className="h-4 bg-gray-200 rounded w-5/6 mb-2" />
      <div className="h-4 bg-gray-200 rounded w-4/5" />
    </div>
  );
}

/**
 * Section loading state (for individual sections)
 */
export function SectionLoadingState({ text = 'Loading...' }: { text?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 text-center" role="status" aria-label={text}>
      <div className="inline-block animate-spin h-8 w-8 border-4 border-brand border-t-transparent rounded-full" />
      <p className="mt-2 text-gray-600">{text}</p>
    </div>
  );
}
