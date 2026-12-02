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
      '#epContactFallback .ep-shell{position:relative;width:min(520px,100%);height:auto;max-height:min(640px,90vh);background:#f4f4f1;box-shadow:0 24px 64px rgba(0,0,0,.28);overflow:hidden}' +
      '#epContactFallback iframe{display:block;width:100%;height:560px;max-height:calc(90vh - 36px);border:0;background:#f4f4f1}' +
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

  var FORM_SRC = 'https://razag558.github.io/evanspayne-wix-embeds/contact-inquiry-embed.html?v=inquiry3';
  var fallbackTimer = null;
  var lightboxOpened = false;
  var savedScrollY = 0;
  var scrollLocked = false;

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

  function lockScroll() {
    if (scrollLocked) return;
    scrollLocked = true;
    var body = document.body;
    body.style.position = 'fixed';
    body.style.top = '-' + (savedScrollY || 0) + 'px';
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
  }

  function unlockScroll() {
    if (!scrollLocked) return;
    scrollLocked = false;
    var y = savedScrollY || 0;
    var body = document.body;
    body.style.position = '';
    body.style.top = '';
    body.style.left = '';
    body.style.right = '';
    body.style.width = '';
    window.scrollTo(0, y);
    setTimeout(function () { window.scrollTo(0, y); }, 0);
  }

  function openFallback() {
    var root = ensureFallback();
    var frame = root.querySelector('iframe');
    if (frame && frame.getAttribute('src') !== FORM_SRC) frame.setAttribute('src', FORM_SRC);
    lockScroll();
    root.classList.add('open');
  }

  function closeFallback() {
    var root = document.getElementById('epContactFallback');
    if (!root) {
      unlockScroll();
      return;
    }
    root.classList.remove('open');
    unlockScroll();
  }

  function lightboxVisible() {
    try {
      if (document.querySelector('[data-testid="popupCloseButton"], .PopupCloseButtonSkin, [id*="popup-close"], [class*="popup-wrapper"], [class*="PopupPage"]')) {
        return true;
      }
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
    // Capture and lock scroll immediately so Wix/lightbox cannot jump the page.
    savedScrollY = window.scrollY || window.pageYOffset || 0;
    lockScroll();
    // Give Velo masterPage a moment to open ContactInquiry lightbox.
    fallbackTimer = setTimeout(function () {
      fallbackTimer = null;
      if (lightboxOpened || lightboxVisible()) {
        var fb = document.getElementById('epContactFallback');
        if (fb) fb.classList.remove('open');
        return;
      }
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

  function sizeFallbackFrame(height) {
    var h = Math.ceil(Number(height) || 0);
    if (!(h > 200)) return;
    h = Math.min(Math.max(h, 420), Math.floor(window.innerHeight * 0.9));
    var root = document.getElementById('epContactFallback');
    if (!root) return;
    var frame = root.querySelector('iframe');
    var shell = root.querySelector('.ep-shell');
    if (frame) frame.style.height = h + 'px';
    if (shell) shell.style.height = 'auto';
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
      // Keep existing locked scroll; close duplicate fallback if any.
      if (!scrollLocked) lockScroll();
      var fb = document.getElementById('epContactFallback');
      if (fb) fb.classList.remove('open');
      return;
    }

    if (data.type === 'ep-inquiry-height' && typeof data.height === 'number') {
      sizeFallbackFrame(data.height);
      return;
    }
  });
})();
