/* Evans & Payne — sticky site header (Wix Custom Code, Body - start, All pages) */
(function () {
  var STYLE_ID = 'ep-sticky-header-style';
  if (!document.getElementById(STYLE_ID)) {
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      '#SITE_HEADER{position:sticky!important;top:0!important;z-index:10000!important;background:#fff;transition:box-shadow .2s ease}' +
      '#SITE_HEADER.ep-header-stuck{box-shadow:0 10px 28px rgba(10,25,43,.14)}' +
      '#SITE_CONTAINER,#SITE_PAGES,.main_MF,#main_MF{overflow:visible!important}';
    (document.head || document.documentElement).appendChild(style);
  }

  function sync() {
    var header = document.getElementById('SITE_HEADER');
    if (!header) return;
    header.style.setProperty('position', 'sticky', 'important');
    header.style.setProperty('top', '0', 'important');
    header.style.setProperty('z-index', '10000', 'important');
    header.classList.toggle('ep-header-stuck', (window.scrollY || window.pageYOffset || 0) > 6);
  }

  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('load', sync);
  document.addEventListener('DOMContentLoaded', sync);
  if (document.readyState !== 'loading') sync();
  else sync();
})();
