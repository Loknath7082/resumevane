'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'neutral';

interface HoverFillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  className?: string;
  variant?: ButtonVariant;
  /** Show the crisp inline SVG arrow at the end of the label. */
  showArrow?: boolean;
  /** Active/selected state: fills the outline button with accent color. */
  active?: boolean;
}

/** Shared action button. Encodes the strict button hierarchy:
 *  - primary: solid Warm Copper/Amber fill (one per screen)
 *  - outline: neutral border at rest, fills accent on hover/active (downloads)
 *  - ghost: subtle neutral, no fill
 *  - neutral: layout pill highlight, inverted neutral
 */
export function HoverFillButton({
  children,
  className = '',
  variant = 'primary',
  showArrow = false,
  active = false,
  ...props
}: HoverFillButtonProps) {
  const hasResponsiveDisplay = /(^|\s)(hidden|md:inline-flex|lg:inline-flex)(\s|$)/.test(className);
  const baseDisplay = hasResponsiveDisplay ? '' : 'inline-flex';

  const variantClass = {
    primary: 'btn-primary',
    outline: 'btn-outline',
    ghost: 'btn-ghost',
    neutral: 'btn-neutral',
  }[variant];

  const classes = [
    'hover-fill',
    'btn-base',
    baseDisplay,
    variantClass,
    active ? 'btn-active' : '',
    className,
  ].filter(Boolean).join(' ');

  return (
    <button
      type="button"
      className={classes.trim()}
      {...props}
    >
      <span className="relative z-[2] inline-flex items-center justify-center leading-none">
        <span className="relative z-[2]">{children}</span>
        {showArrow && (
          <span className="rv-arrow relative z-[2] inline-flex items-center justify-center leading-none shrink-0">
            <svg
              className="h-4 w-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.5}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M5 12h14" />
              <path d="m13 6 6 6-6 6" />
            </svg>
          </span>
        )}
      </span>
    </button>
  );
}
