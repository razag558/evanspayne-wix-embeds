/* Evans & Payne — sticky site header + site-wide inquiry modal
   (Wix Custom Code, Body - start, All pages) */
(function () {
  var STYLE_ID = 'ep-sticky-header-style';
  if (!document.getElementById(STYLE_ID)) {
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      '#SITE_HEADER{position:sticky!important;top:0!important;z-index:10000!important;background:#fff;transition:box-shadow .2s ease}' +
      '#SITE_HEADER.ep-header-stuck{box-shadow:0 10px 28px rgba(10,25,43,.14)}' +
      '#SITE_CONTAINER,#SITE_PAGES,.main_MF,#main_MF{overflow:visible!important}' +
      '#epContactFallback{position:fixed;inset:0;z-index:2147483000;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(10,25,43,.55)}' +
      '#epContactFallback.open{display:flex}' +
      '#epContactFallback .ep-shell{position:relative;width:min(560px,100%);height:min(720px,92vh);background:#f4f4f1;box-shadow:0 24px 64px rgba(0,0,0,.28)}' +
      '#epContactFallback iframe{display:block;width:100%;height:100%;border:0;background:#f4f4f1}' +
      '#epContactFallback .ep-x{position:absolute;top:8px;right:10px;z-index:2;border:0;background:#0a192b;color:#fff;width:36px;height:36px;cursor:pointer;font-size:18px;line-height:1}';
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

  var FORM_SRC = 'https://razag558.github.io/evanspayne-wix-embeds/contact-inquiry-embed.html?v=inquiry1';
  var fallbackTimer = null;
  var lightboxOpened = false;

  function ensureFallback() {
    var root = document.getElementById('epContactFallback');
    if (root) return root;
    root = document.createElement('div');
    root.id = 'epContactFallback';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Contact enquiry');
    root.innerHTML =
      '<div class="ep-shell">' +
      '<button type="button" class="ep-x" aria-label="Close">&times;</button>' +
      '<iframe title="Contact enquiry form" src="' + FORM_SRC + '"></iframe>' +
      '</div>';
    (document.body || document.documentElement).appendChild(root);
    root.addEventListener('click', function (e) {
      if (e.target === root) closeFallback();
    });
    var x = root.querySelector('.ep-x');
    if (x) x.addEventListener('click', closeFallback);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeFallback();
    });
    return root;
  }

  function openFallback() {
    var root = ensureFallback();
    var frame = root.querySelector('iframe');
    if (frame && frame.getAttribute('src') !== FORM_SRC) frame.setAttribute('src', FORM_SRC);
    root.classList.add('open');
    try { document.documentElement.style.overflow = 'hidden'; } catch (e) {}
  }

  function closeFallback() {
    var root = document.getElementById('epContactFallback');
    if (!root) return;
    root.classList.remove('open');
    try { document.documentElement.style.overflow = ''; } catch (e) {}
  }

  function lightboxVisible() {
    try {
      if (document.querySelector('[data-testid="popupCloseButton"], .PopupCloseButtonSkin, [id*="popup-close"], [class*="popup-wrapper"], [class*="PopupPage"]')) {
        return true;
      }
      // Wix popup page often mounts with aria-label / known popup container
      if (document.querySelector('[id^="comp-"][class*="Popup"], #POPUPS_ROOT, [data-popups-root]')) return true;
    } catch (e) {}
    return false;
  }

  function openContact() {
    lightboxOpened = false;
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    // Give Velo masterPage a moment to open ContactInquiry lightbox.
    fallbackTimer = setTimeout(function () {
      fallbackTimer = null;
      if (lightboxOpened || lightboxVisible()) return;
      openFallback();
    }, 450);
  }

  function closeContact() {
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    closeFallback();
  }

  window.__epOpenContact = openContact;
  window.__epCloseContact = closeContact;

  /* HtmlComponent iframes are sandboxed without allow-top-navigation.
     Embeds post {type:'ep-navigate'|'ep-open-contact'|...} so the parent can act. */
  window.addEventListener('message', function (e) {
    var data = e && e.data;
    if (!data || typeof data.type !== 'string') return;

    if (data.type === 'ep-navigate') {
      var href = data.href;
      if (typeof href !== 'string' || !/^https?:\/\//i.test(href)) return;
      try { window.location.assign(href); } catch (err) {}
      return;
    }

    if (data.type === 'ep-open-contact') {
      openContact();
      return;
    }

    if (data.type === 'ep-close-contact') {
      closeContact();
      return;
    }

    if (data.type === 'ep-lightbox-opened') {
      lightboxOpened = true;
      closeFallback();
      return;
    }

    if (data.type === 'ep-embed-height' && typeof data.height === 'number' && data.height > 400) {
      // Cap to avoid feedback loops if an embed reports viewport-sized scrollHeight.
      var nextH = Math.min(Math.ceil(data.height) + 16, 7000);
      if (nextH < 900) return;
      var frames = document.querySelectorAll('iframe');
      for (var i = 0; i < frames.length; i++) {
        var frame = frames[i];
        var src = frame.getAttribute('src') || '';
        if (!/homepage-embed|business-rates-embed|let-us-check-embed|revaluation-embed/i.test(src)) continue;
        if (Math.abs((frame.offsetHeight || 0) - nextH) < 10) continue;
        frame.style.setProperty('height', nextH + 'px', 'important');
        var node = frame.parentElement;
        for (var depth = 0; depth < 8 && node; depth++) {
          if (node.id && /^comp-/.test(node.id)) {
            node.style.setProperty('height', nextH + 'px', 'important');
            node.style.setProperty('min-height', nextH + 'px', 'important');
          }
          node = node.parentElement;
        }
      }
      return;
    }
  });
})();
