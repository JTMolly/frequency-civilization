// Only record the public entry point. No story answers, account or test result.
(function () {
  'use strict';
  var portal = document.getElementById('echoPortal');
  if (!portal || new URLSearchParams(location.search).get('from') === 'selftest') return;
  function metric(name, entry) {
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', name, {
          lang: document.documentElement.lang,
          entry: entry,
          transport_type: 'beacon'
        });
      }
    } catch (_) { /* Analytics must never prevent navigation. */ }
  }
  portal.querySelectorAll('a[data-gate]').forEach(function (link) {
    link.addEventListener('click', function () {
      metric('home_galaxy_click', link.dataset.gate);
    });
  });
  var seen = false, inView = false;
  function view() {
    if (seen || document.hidden || !inView) return;
    seen = true;
    metric('home_galaxy_view', 'hero');
    observer.disconnect();
    document.removeEventListener('visibilitychange', view);
  }
  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (records) {
      inView = records.some(function (record) { return record.intersectionRatio >= 0.5; });
      view();
    }, {threshold: [0.5]});
    observer.observe(portal.querySelector('.echo-enter'));
    document.addEventListener('visibilitychange', view);
  }
})();
