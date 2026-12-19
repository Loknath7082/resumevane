'use client';

import { useEffect } from 'react';

export function SmoothScroll() {
  useEffect(() => {
    const initSmoothScroll = () => {
      document.querySelectorAll('a[href="#paid-mode"], a[href="#checkout"]').forEach(link => {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          const target = document.getElementById('paid-mode') || document.getElementById('checkout');
          target?.scrollIntoView({ behavior: 'smooth' });
        });
      });
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initSmoothScroll);
    } else {
      initSmoothScroll();
    }
  }, []);

  return null;
}