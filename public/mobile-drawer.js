(function () {
  var toggle = document.querySelector('[data-menu-toggle]');
  var drawer = document.querySelector('[data-menu-drawer]');
  var closers = document.querySelectorAll('[data-menu-close]');
  var html = document.documentElement;

  if (!toggle || !drawer) return;

  function open() {
    drawer.classList.remove('hidden');
    toggle.setAttribute('aria-expanded', 'true');
    html.classList.add('overflow-hidden');
  }
  function close() {
    drawer.classList.add('hidden');
    toggle.setAttribute('aria-expanded', 'false');
    html.classList.remove('overflow-hidden');
  }

  toggle.addEventListener('click', function () {
    toggle.getAttribute('aria-expanded') === 'true' ? close() : open();
  });

  closers.forEach(function (el) {
    el.addEventListener('click', close);
  });

  drawer.addEventListener('click', function (e) {
    if (e.target === drawer) close();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !drawer.classList.contains('hidden')) close();
  });
})();
