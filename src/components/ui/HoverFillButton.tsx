'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'neutral';

interface HoverFillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  className?: string;
  variant?: ButtonVariant;
  /** Active/selected state: fills the outline button with accent color. */
  active?: boolean;
}

/** Shared action button. Encodes the strict button hierarchy:
 *  - primary: solid ink fill (one per screen)
 *  - outline: neutral border at rest, fills subtle on hover/active (downloads)
 *  - ghost: subtle neutral, no fill
 *  - neutral: layout pill highlight, inverted neutral
 * All buttons render as inline-flex items-center justify-center leading-none
 * with uniform height — no arrows, so buttons feel calm and consistent. */
export function HoverFillButton({
  children,
  className = '',
  variant = 'primary',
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
      </span>
    </button>
  );
}
