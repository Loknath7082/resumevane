'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface HoverFillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  className?: string;
}

/**
 * Primary CTA that reveals a right-side arrow on hover / focus-visible.
 *
 * Pointer-anchored hover-fill:
 * - onPointerEnter / onFocus set --rv-fill-x / --rv-fill-y so the fill ripple
 *   expands from the pointer position (or center on keyboard focus).
 * - Rest state AND hover reveal both live in @layer components (global.css);
 *   `max-w-0`/`opacity-0` are never applied as utilities on the arrow.
 * - `inline-flex` is only added when `className` does not already carry a
 *   responsive display class (`hidden`, `md:inline-flex`, `lg:inline-flex`).
 */
export function HoverFillButton({ children, className = '', ...props }: HoverFillButtonProps) {
  const hasResponsiveDisplay = /(^|\s)(hidden|md:inline-flex|lg:inline-flex)(\s|$)/.test(className);
  const baseDisplay = hasResponsiveDisplay ? '' : 'inline-flex';

  const handlePointerEnter = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty('--rv-fill-x', `${x}px`);
    e.currentTarget.style.setProperty('--rv-fill-y', `${y}px`);
  };

  const handleFocus = (e: React.FocusEvent<HTMLButtonElement>) => {
    e.currentTarget.style.setProperty('--rv-fill-x', '50%');
    e.currentTarget.style.setProperty('--rv-fill-y', '50%');
  };

  const handleBlur = (e: React.FocusEvent<HTMLButtonElement>) => {
    e.currentTarget.style.removeProperty('--rv-fill-x');
    e.currentTarget.style.removeProperty('--rv-fill-y');
  };

  return (
    <button
      type="button"
      className={`hover-fill relative overflow-hidden ${baseDisplay} ${className}`.trim()}
      onPointerEnter={handlePointerEnter}
      onFocus={handleFocus}
      onBlur={handleBlur}
      {...props}
    >
      {/* Single centered flex row: label + arrow. `items-center` dead-centers the
         16x16 (w-4 h-4, strokeWidth 2.25) arrow vertically with the label so it
         never sits slightly above center. */}
      <span className="relative z-[2] inline-flex items-center justify-center leading-none">
        <span className="relative z-[2]">{children}</span>
        <span className="hover-fill-arrow relative z-[2] inline-flex items-center justify-center leading-none shrink-0">
          <svg
            className="block w-4 h-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.25}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.25} d="M13 5l4 4m0 0l-4 4m4-4H3" />
          </svg>
        </span>
      </span>
    </button>
  );
}
