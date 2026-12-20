(function () {
  var root = document.documentElement;
  var saved = localStorage && localStorage.getItem('theme');
  var dark =
    saved === 'dark' ||
    (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
})();
