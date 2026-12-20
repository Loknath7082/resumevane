'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface HoverFillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  className?: string;
}

/**
 * Primary CTA that reveals a right-side arrow on hover / focus-visible.
 *
 * Guardrails (Tailwind v4):
 * - Rest state AND hover reveal both live in @layer components (global.css);
 *   `max-w-0`/`opacity-0` are never applied as utilities on the arrow.
 * - `inline-flex` is only added when `className` does not already carry a
 *   responsive display class (`hidden`, `md:inline-flex`, `lg:inline-flex`).
 */
export function HoverFillButton({ children, className = '', ...props }: HoverFillButtonProps) {
  const hasResponsiveDisplay = /(^|\s)(hidden|md:inline-flex|lg:inline-flex)(\s|$)/.test(className);
  const baseDisplay = hasResponsiveDisplay ? '' : 'inline-flex';

  return (
    <button
      type="button"
      className={`hover-fill relative overflow-hidden ${baseDisplay} ${className}`.trim()}
      {...props}
    >
      <span className="relative z-10">{children}</span>
      <svg
        className="hover-fill-arrow w-4 h-4 shrink-0"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l4 4m0 0l-4 4m4-4H3" />
      </svg>
    </button>
  );
}
