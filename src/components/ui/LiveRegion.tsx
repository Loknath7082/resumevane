'use client';

import { forwardRef } from 'react';
import type { ReactNode } from 'react';

interface LiveRegionProps {
  politeness?: 'polite' | 'assertive' | 'off';
  message?: string;
  children?: ReactNode;
  className?: string;
}

/**
 * React LiveRegion component for screen reader announcements
 * Wraps content with aria-live for dynamic content announcements
 */
export const LiveRegion = forwardRef<HTMLDivElement, LiveRegionProps>(
  ({ politeness = 'polite', message, children, className = '', ...props }, ref) => {
    // If message is provided, announce it
    if (message) {
      return (
        <div
          ref={ref}
          aria-live={politeness}
          aria-atomic="true"
          className={`sr-only ${className}`}
          {...props}
        >
          {message}
        </div>
      );
    }

    // Otherwise render children (for wrapping existing content)
    return (
      <div
        ref={ref}
        aria-live={politeness}
        aria-atomic="true"
        className={`sr-only ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);

LiveRegion.displayName = 'LiveRegion';