// Smooth scroll for paid-mode links
// This is loaded as a module to avoid inline scripts

export function initSmoothScroll() {
  document.querySelectorAll('a[href="#paid-mode"], a[href="#checkout"]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.getElementById('paid-mode') || document.getElementById('checkout');
      target?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}

// Auto-initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSmoothScroll);
} else {
  initSmoothScroll();
}