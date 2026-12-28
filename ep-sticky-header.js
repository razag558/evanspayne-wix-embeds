/* Evans & Payne — sticky site header + site-wide inquiry modal
   (Wix Custom Code, Body - start, All pages) */
(function () {
  var STYLE_ID = 'ep-sticky-header-style';
  var HEADER_BASE_H = 90;
  if (!document.getElementById(STYLE_ID)) {
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      /* Reserve real header height so page HTML does not start under the sticky bar.
         Absolute Wix children leave #SITE_HEADER at 0px without this. */
      '#SITE_HEADER{position:sticky!important;top:var(--ep-sticky-top,0px)!important;z-index:10000!important;background:#fff!important;min-height:' +
      HEADER_BASE_H +
      'px!important;height:' +
      HEADER_BASE_H +
      'px!important;overflow:visible!important;transition:box-shadow .2s ease}' +
      '#SITE_HEADER.ep-header-stuck{box-shadow:0 10px 28px rgba(10,25,43,.14)}' +
      '#SITE_CONTAINER,#SITE_PAGES,.main_MF,#main_MF{overflow:visible!important}' +
      '#epContactFallback{position:fixed;inset:0;z-index:2147483000;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(10,25,43,.48)}' +
      '#epContactFallback.open{display:flex}' +
      '#epContactFallback .ep-shell{position:relative;width:min(560px,100%);height:auto;max-height:min(780px,94vh);background:#fff;border-radius:14px;box-shadow:0 18px 50px rgba(10,25,43,.28);overflow:hidden}' +
      '#epContactFallback iframe{display:block;width:100%;height:500px;max-height:calc(94vh - 28px);border:0;background:#fff;border-radius:14px}' +
      '#epContactFallback .ep-x{position:absolute;top:12px;right:12px;z-index:2;border:1px solid #d5dde5;background:#fff;color:#334155;width:32px;height:32px;border-radius:999px;cursor:pointer;font-size:18px;line-height:1;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 2px rgba(10,25,43,.08)}' +
      '#epContactFallback .ep-x:hover{background:#f4f7fa;color:#0a192b}';
    (document.head || document.documentElement).appendChild(style);
  }

  function findHeaderFrame() {
    var frames = document.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) {
      if (/wix-header-embed\.html/i.test(frames[i].getAttribute('src') || '')) return frames[i];
    }
    return null;
  }

  var headerMenuOpen = false;

  function closedHeaderHeight() {
    var frame = findHeaderFrame();
    if (!frame) return HEADER_BASE_H;
    var h = Math.ceil(frame.getBoundingClientRect().height || 0);
    /* Closed bar only — ignore tall open-menu iframe heights for the default reservation. */
    if (h >= 70 && h <= 120) return h;
    return HEADER_BASE_H;
  }

  /* Free Wix sites pin #WIX_ADS to the top. A sticky header at top:0 slides
     under that banner and clips the logo as soon as the page scrolls. */
  function wixAdsOffset() {
    var ads = document.getElementById('WIX_ADS');
    if (!ads) return 0;
    var cs = window.getComputedStyle(ads);
    if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
    var r = ads.getBoundingClientRect();
    if (!(r.height > 0) || r.bottom <= 0 || r.top > 1) return 0;
    return Math.max(0, Math.round(r.bottom));
  }

  function applyStickyTop(header) {
    var top = wixAdsOffset();
    document.documentElement.style.setProperty('--ep-sticky-top', top + 'px');
    if (header) header.style.setProperty('top', top + 'px', 'important');
    return top;
  }

  function reserveHeaderSpace() {
    var header = document.getElementById('SITE_HEADER');
    if (!header) return;
    /* While the mobile menu is open the iframe is tall; keep SITE_HEADER matched so items aren't clipped. */
    var h = headerMenuOpen
      ? Math.min(
          720,
          Math.max(
            HEADER_BASE_H,
            Math.ceil((findHeaderFrame() && findHeaderFrame().getBoundingClientRect().height) || HEADER_BASE_H)
          )
        )
      : closedHeaderHeight();
    header.style.setProperty('position', 'sticky', 'important');
    applyStickyTop(header);
    header.style.setProperty('z-index', '10000', 'important');
    header.style.setProperty('background', '#fff', 'important');
    header.style.setProperty('min-height', h + 'px', 'important');
    header.style.setProperty('height', h + 'px', 'important');
    header.style.setProperty('overflow', 'visible', 'important');
    header.classList.toggle('ep-header-open', !!headerMenuOpen);
  }

  function viewportWidth() {
    return (
      window.innerWidth ||
      document.documentElement.clientWidth ||
      (window.visualViewport && visualViewport.width) ||
      1200
    );
  }

  function fitEmbedFrame(frame, w) {
    if (!frame || !(w > 0)) return;
    frame.style.setProperty('width', w + 'px', 'important');
    frame.style.setProperty('max-width', '100%', 'important');
    frame.style.setProperty('left', '0', 'important');
    frame.setAttribute('width', String(w));
    var node = frame.parentElement;
    var depth = 0;
    while (node && depth < 8) {
      var id = node.id || '';
      if (id === 'SITE_HEADER' || id === 'SITE_CONTAINER' || id === 'SITE_PAGES') break;
      if (node.style) {
        node.style.setProperty('width', w + 'px', 'important');
        node.style.setProperty('max-width', '100%', 'important');
        node.style.setProperty('left', '0', 'important');
        node.style.setProperty('overflow', 'visible', 'important');
      }
      if (/^comp-/i.test(id)) break;
      node = node.parentElement;
      depth++;
    }
    try {
      frame.contentWindow.postMessage({ type: 'ep-viewport', width: w }, '*');
    } catch (e) {}
  }

  /* Wix often sizes HtmlComponents ~1000px+ on mobile and clips them. */
  function fitHeaderFrameWidth() {
    var w = Math.round(viewportWidth());
    if (!(w > 0)) return;
    /* Only constrain on phone/tablet widths — leave desktop embeds alone. */
    if (w > 960) return;
    var frames = document.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) {
      var src = frames[i].getAttribute('src') || '';
      if (/evanspayne-wix-embeds/i.test(src)) fitEmbedFrame(frames[i], w);
    }
  }

  function sync() {
    var header = document.getElementById('SITE_HEADER');
    if (!header) return;
    fitHeaderFrameWidth();
    reserveHeaderSpace();
    header.classList.toggle('ep-header-stuck', (window.scrollY || window.pageYOffset || 0) > 6);
  }

  /* Scrolling must stay cheap: only toggle the shadow class (rAF-throttled).
     Layout work (sync) runs on resize/load, never per scroll event. */
  var scrollTick = false;
  var lastStuck = null;
  function onScrollLight() {
    if (scrollTick) return;
    scrollTick = true;
    window.requestAnimationFrame(function () {
      scrollTick = false;
      var header = document.getElementById('SITE_HEADER');
      if (!header) return;
      applyStickyTop(header);
      var stuck = (window.scrollY || window.pageYOffset || 0) > 6;
      if (stuck !== lastStuck) {
        lastStuck = stuck;
        header.classList.toggle('ep-header-stuck', stuck);
      }
    });
  }
  window.addEventListener('scroll', onScrollLight, { passive: true });
  window.addEventListener('resize', sync);
  window.addEventListener('load', sync);
  document.addEventListener('DOMContentLoaded', sync);
  if (document.readyState !== 'loading') sync();
  else sync();
  setTimeout(sync, 300);
  setTimeout(sync, 1200);
  setInterval(function () {
    fitHeaderFrameWidth();
    applyStickyTop(document.getElementById('SITE_HEADER'));
  }, 1500);

  function currentSiteBase() {
    try {
      var host = location.hostname || '';
      if (/\.wixsite\.com$/i.test(host)) {
        var seg = (location.pathname || '/').split('/').filter(Boolean)[0] || '';
        return location.origin + (seg ? '/' + seg : '');
      }
      if (/(^|\.)evanspayne\.com$/i.test(host)) return location.origin;
    } catch (e) {}
    return 'https://an6119.wixsite.com/website';
  }
  var FORM_SRC =
    'https://razag558.github.io/evanspayne-wix-embeds/contact-inquiry-embed.html?siteBase=' +
    encodeURIComponent(currentSiteBase()) +
    '&v=inquiryNoPhoneLabel1';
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
    if (frame) frame.setAttribute('src', FORM_SRC);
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
    h = Math.min(Math.max(h, 380), Math.floor(window.innerHeight * 0.92));
    var root = document.getElementById('epContactFallback');
    if (!root) return;
    var frame = root.querySelector('iframe');
    var shell = root.querySelector('.ep-shell');
    if (frame) frame.style.height = h + 'px';
    if (shell) shell.style.height = 'auto';
  }

  window.__epOpenContact = openContact;
  window.__epCloseContact = closeContact;

  /* Wix HtmlComponent iframes omit allow-top-navigation*, so target=_top is blocked.
     Patch sandbox (and keep ep-navigate as the reliable fallback). */
  function unlockEmbedNavigation() {
    try {
      var frames = document.querySelectorAll('iframe');
      for (var i = 0; i < frames.length; i++) {
        var f = frames[i];
        var src = f.getAttribute('src') || '';
        if (!/evanspayne-wix-embeds|razag558\.github\.io/i.test(src)) continue;
        var s = f.getAttribute('sandbox');
        if (s == null) continue;
        var next = s;
        /* Match whole tokens only — \ballow-top-navigation\b also hits
           allow-top-navigation-by-user-activation and skips the broader flag. */
        if (!/(?:^|\s)allow-top-navigation(?:\s|$)/.test(next)) {
          next += (next ? ' ' : '') + 'allow-top-navigation';
        }
        if (!/(?:^|\s)allow-top-navigation-by-user-activation(?:\s|$)/.test(next)) {
          next += ' allow-top-navigation-by-user-activation';
        }
        if (next !== s) f.setAttribute('sandbox', next);
      }
    } catch (err) {}
  }
  unlockEmbedNavigation();
  setTimeout(unlockEmbedNavigation, 400);
  setTimeout(unlockEmbedNavigation, 1500);
  setTimeout(unlockEmbedNavigation, 4000);
  setInterval(unlockEmbedNavigation, 3000);

  /* Embeds post {type:'ep-navigate'|'ep-open-contact'|...} so the parent can act. */
  window.addEventListener('message', function (e) {
    var data = e && e.data;
    if (!data || typeof data.type !== 'string') return;

    if (data.type === 'ep-navigate') {
      var href = data.href;
      if (typeof href !== 'string') return;
      if (!/^(https?:\/\/|tel:|mailto:)/i.test(href)) return;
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

    if (data.type === 'ep-header-height' && typeof data.height === 'number') {
      sizeHeaderFrame(data.height, data.overlay === 1, data.dd);
      return;
    }

    if (data.type === 'ep-footer-height' && typeof data.height === 'number') {
      sizeFooterFrame(data.height);
      return;
    }

    if (data.type === 'ep-scroll-active') {
      window.__epScrollActive = !!data.active;
      if (window.__epScrollActive) {
        window.__epScrollActiveUntil = Date.now() + 220;
      }
      return;
    }

    if (data.type === 'ep-embed-height' && data.autofit === 1 && typeof data.height === 'number') {
      fitEmbedToContent(e.source, data.height, data.page);
      return;
    }

    /* Embeds cannot download files from Wix HtmlComponent sandboxes (no allow-downloads). */
    if (data.type === 'ep-download' && typeof data.dataUrl === 'string' && typeof data.filename === 'string') {
      try {
        var a = document.createElement('a');
        a.href = data.dataUrl;
        a.download = data.filename;
        a.rel = 'noopener';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch (err) {}
      return;
    }

    /* HtmlComponent embeds use overflow:hidden; forward wheel/touch so the Wix page scrolls. */
    if (data.type === 'ep-request-frame-view' || data.type === 'ep-modal-lock') {
      if (data.type === 'ep-modal-lock') {
        if (data.lock) {
          if (!scrollLocked) {
            savedScrollY = window.scrollY || window.pageYOffset || 0;
            lockScroll();
          }
          window.__epCaseModal = e.source;
        } else if (window.__epCaseModal === e.source) {
          window.__epCaseModal = null;
          if (!lightboxOpened) unlockScroll();
        }
      }
      var viewFrame = epFindFrameBySource(e.source);
      var viewSource = e.source;
      function replyView() {
        if (!viewFrame) return;
        try { viewSource.postMessage(epFrameView(viewFrame), '*'); } catch (viewErr) {}
      }
      replyView();
      setTimeout(replyView, 40);
      return;
    }
    if(data.type==='ep-scroll-to'&&typeof data.y==='number'){var _fs=document.querySelectorAll('iframe'),_f=null;for(var _i=0;_i<_fs.length;_i++){try{if(_fs[_i].contentWindow===e.source){_f=_fs[_i];break}}catch(_e){}}if(!_f)return;var _r=_f.getBoundingClientRect(),_o=typeof data.offset==='number'?data.offset:90,_t=(window.scrollY||window.pageYOffset||0)+_r.top+Number(data.y)-_o-8;try{window.scrollTo({top:Math.max(0,_t),behavior:data.behavior==='smooth'?'smooth':'auto'})}catch(_e2){window.scrollTo(0,Math.max(0,_t))}return;}
    if (data.type === 'ep-wheel') {
      if (window.__epCaseModal) return;
      /* Immediate 1:1 scroll — batching makes upward motion feel like it pauses. */
      var dx = Number(data.deltaX) || 0, dy = Number(data.deltaY) || 0;
      window.__epScrollActiveUntil = Date.now() + 220;
      if (dx || dy) {
        try { window.scrollBy(dx, dy); } catch (err) {}
      }
      return;
    }
  });

  /* ---------- Auto-fit: size every page/footer HTML embed to its real content ----------
     Embeds post {type:'ep-embed-height', height}. We find the iframe that sent it, then set the
     height on the iframe and on every Wix wrapper that exactly wraps it (grid rows or height),
     so the page flows straight into the footer with no clipping and no dead space. */
  var EP_FIT_MIN = 120;
  var EP_FIT_MAX = 30000;
  var fitFrames = [];

  function epFindFrameBySource(src) {
    var frames = document.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) {
      try { if (frames[i].contentWindow === src) return frames[i]; } catch (err) {}
    }
    return null;
  }

  function epFrameView(frame) {
    var r = frame.getBoundingClientRect();
    var header = document.getElementById('SITE_HEADER');
    var headerBottom = header ? header.getBoundingClientRect().bottom : 0;
    var viewBottom = window.innerHeight || document.documentElement.clientHeight || 700;
    var top = Math.max(0, Math.round(Math.max(0, headerBottom) - r.top));
    var bottom = Math.min(r.height, viewBottom - r.top);
    var height = Math.max(0, Math.round(bottom - top));
    return { type: 'ep-frame-view', top: top, height: height };
  }

  function epPushCaseModalView() {
    if (!window.__epCaseModal) return;
    var frame = epFindFrameBySource(window.__epCaseModal);
    if (!frame) return;
    try { window.__epCaseModal.postMessage(epFrameView(frame), '*'); } catch (err) {}
  }
  window.addEventListener('resize', epPushCaseModalView);

  function epFitRecord(frame) {
    for (var i = 0; i < fitFrames.length; i++) if (fitFrames[i].frame === frame) return fitFrames[i];
    var rec = { frame: frame, chain: null, h: 0 };
    fitFrames.push(rec);
    return rec;
  }

  function epBuildChain(frame) {
    /* Every ancestor up to the page container keeps a constant offset from the iframe
       (section padding, sibling sections, ...). Record it once, before we resize anything. */
    var fr = frame.getBoundingClientRect();
    var fTop = fr.top + window.pageYOffset;
    var fBottom = fr.bottom + window.pageYOffset;
    /* Native content that really sits below the embed (if any) must keep its room;
       an empty, oversized Wix section must not. */
    var below = 0;
    var lowestEl = null;
    var pages = document.getElementById('PAGES_CONTAINER');
    if (pages && pages.contains(frame)) {
      var wrapper = frame.parentElement;
      while (wrapper && !/^comp-/.test(wrapper.id || '') && wrapper !== pages) wrapper = wrapper.parentElement;
      var all = pages.getElementsByTagName('*');
      var lowest = fBottom;
      for (var k = 0; k < all.length; k++) {
        var el0 = all[k];
        if (el0.children.length || (wrapper && wrapper.contains(el0))) continue;
        var tn = el0.tagName;
        if (tn === 'SCRIPT' || tn === 'STYLE' || tn === 'LINK' || tn === 'NOSCRIPT' || tn === 'TEMPLATE') continue;
        var visual = /^(IMG|IFRAME|VIDEO|CANVAS|svg|INPUT|BUTTON|SELECT|TEXTAREA|WIX-IFRAME)$/i.test(tn) || /\S/.test(el0.textContent || '');
        if (!visual) continue;
        var r0 = el0.getBoundingClientRect();
        if (r0.width < 2 || r0.height < 2) continue;
        var bot = r0.bottom + window.pageYOffset;
        if (bot > lowest) { lowest = bot; lowestEl = el0; }
      }
      below = Math.max(0, Math.round(lowest - fBottom));
    }
    var chain = [];
    var node = frame.parentElement;
    var depth = 0;
    while (node && depth < 24) {
      var id = node.id || '';
      if (id === 'SITE_CONTAINER' || id === 'masterPage' || node === document.body) break;
      var nr = node.getBoundingClientRect();
      var above = Math.max(0, Math.round(fTop - (nr.top + window.pageYOffset)));
      chain.push({ el: node, off: above + (lowestEl && node.contains(lowestEl) ? below : 0) });
      if (id === 'PAGES_CONTAINER') break;
      node = node.parentElement;
      depth++;
    }
    return chain;
  }

  function epWatchFit(rec) {
    if (!rec || rec.watched || !window.MutationObserver || !rec.frame) return;
    rec.watched = true;
    var obs = new MutationObserver(function () {
      if (!rec.h || !document.contains(rec.frame)) return;
      var cur = Math.round(rec.frame.getBoundingClientRect().height);
      if (Math.abs(rec.h - cur) > 200) epApplyFit(rec);
    });
    obs.observe(rec.frame, { attributes: true, attributeFilter: ['style', 'height'] });
  }

  function epApplyFit(rec) {
    var px = rec.h + 'px';
    var frame = rec.frame;
    frame.style.setProperty('height', px, 'important');
    frame.style.setProperty('min-height', px, 'important');
    frame.style.setProperty('max-height', 'none', 'important');
    frame.setAttribute('height', String(rec.h));
    frame.setAttribute('data-ep-fit', '1');
    var chain = rec.chain || [];
    for (var i = 0; i < chain.length; i++) {
      var el = chain[i].el;
      var v = (rec.h + chain[i].off) + 'px';
      var cs = window.getComputedStyle(el);
      var rows = String(cs.gridTemplateRows || '').trim();
      if (cs.display === 'grid' && /^[\d.]+px$/.test(rows)) {
        el.style.setProperty('grid-template-rows', v, 'important');
      }
      el.style.setProperty('height', v, 'important');
      el.style.setProperty('min-height', v, 'important');
      el.style.setProperty('max-height', 'none', 'important');
    }
  }

  function epFitMayShrink(rec) {
    if (!rec) return false;
    if (rec.page === 'case-studies') return true;
    var src = '';
    try { src = (rec.frame && rec.frame.getAttribute('src')) || ''; } catch (e) {}
    /* Homepage height drops after the hero settles. Grow-only fitting left a
       blank band above the footer, so this page may shrink once scrolling stops. */
    return /homepage-embed\.html/i.test(src);
  }

  function fitEmbedToContent(src, height, page) {
    var frame = epFindFrameBySource(src);
    if (!frame) return;
    /* Header has its own sizing (menu open/closed); never auto-fit it here. */
    if (/wix-header-embed\.html/i.test(frame.getAttribute('src') || '')) return;
    var h = Math.ceil(Number(height) || 0);
    if (!isFinite(h) || h < EP_FIT_MIN) return;
    if (h > EP_FIT_MAX) h = EP_FIT_MAX;
    var rec = epFitRecord(frame);
    if (!rec.chain) rec.chain = epBuildChain(frame);
    if (page) rec.page = page;
    if (Math.abs(h - rec.h) < 4) return;
    var firstFit = !rec.h;
    /* Never shrink (or grow) an already fitted iframe while the user is scrolling —
       mid-scroll height changes feel like the page "takes breaks", especially scrolling up.
       The first fit is different: until it lands, Wix leaves a tall default iframe, and
       holding that correction until scrolling pauses makes the page snap shorter. */
    var scrolling =
      window.__epScrollActive ||
      (window.__epScrollActiveUntil && Date.now() < window.__epScrollActiveUntil);
    if (scrolling && rec.h) {
      rec.pendingH = h;
      return;
    }
    /* Prefer grow-only. Case studies and the homepage report the real content
       height, so those pages may shrink once scrolling has settled and the extra gap is real. */
    if (rec.h && h < rec.h - 8) {
      if (epFitMayShrink(rec)) {
        rec.h = h;
        rec.pendingH = 0;
        epApplyFit(rec);
        return;
      }
      rec.pendingH = h;
      return;
    }
    rec.h = h;
    rec.pendingH = 0;
    epApplyFit(rec);
    epWatchFit(rec);
    if (firstFit && scrolling) {
      var maxY = Math.max(0, (document.documentElement.scrollHeight || 0) - (window.innerHeight || 0));
      if ((window.scrollY || window.pageYOffset || 0) > maxY + 2) window.scrollTo(0, maxY);
    }
  }

  /* Wix can re-render and put the HtmlComponent back on its tall default height.
     Restore the fitted size whenever the frame drifts, including while scrolling —
     leaving that reset in place is what makes the page jump. Tiny diffs stay ignored. */
  setInterval(function () {
    var scrolling =
      window.__epScrollActive ||
      (window.__epScrollActiveUntil && Date.now() < window.__epScrollActiveUntil);
    for (var i = 0; i < fitFrames.length; i++) {
      var rec = fitFrames[i];
      if (!rec.h || !document.contains(rec.frame)) continue;
      if (!scrolling && rec.pendingH && rec.pendingH > rec.h + 8) {
        rec.h = rec.pendingH;
        rec.pendingH = 0;
        epApplyFit(rec);
        epWatchFit(rec);
        continue;
      }
      if (!scrolling && epFitMayShrink(rec) && rec.pendingH && rec.pendingH < rec.h - 8) {
        rec.h = rec.pendingH;
        rec.pendingH = 0;
        epApplyFit(rec);
        continue;
      }
      if (!scrolling) rec.pendingH = 0;
      var cur = Math.round(rec.frame.getBoundingClientRect().height);
      /* Wix's default iframe is thousands of pixels off. A small layout settle
         must not be pulled back and forth, or the page blinks. */
      if (Math.abs(rec.h - cur) > 200) epApplyFit(rec);
    }
  }, 400);

  function findFooterFrame() {
    var frames = document.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) {
      if (/wix-footer-embed\.html/i.test(frames[i].getAttribute('src') || '')) return frames[i];
    }
    return null;
  }

  function sizeFooterFrame(height) {
    var h = Math.ceil(Number(height) || 0);
    if (!isFinite(h) || h < 280) return;
    if (h > 1600) h = 1600;
    var frame = findFooterFrame();
    if (!frame) return;
    frame.style.setProperty('height', h + 'px', 'important');
    frame.style.setProperty('min-height', h + 'px', 'important');
    frame.setAttribute('height', String(h));
    var node = frame.parentElement;
    var depth = 0;
    while (node && depth < 8) {
      var id = node.id || '';
      if (node.style) {
        node.style.setProperty('height', h + 'px', 'important');
        node.style.setProperty('min-height', h + 'px', 'important');
        node.style.setProperty('overflow', 'visible', 'important');
      }
      if (id === 'SITE_FOOTER') {
        node.style.setProperty('height', h + 'px', 'important');
        node.style.setProperty('min-height', h + 'px', 'important');
        break;
      }
      if (id === 'SITE_CONTAINER') break;
      node = node.parentElement;
      depth++;
    }
  }

  /* Wix Thunderbolt sometimes leaves page HtmlComponents as empty shells (URL is in
     siteassets props, but no iframe mounts). Repair by injecting the published URL. */
  function repairEmptyHtmlEmbeds() {
    function parseMap(text) {
      var map = {};
      var re = /"(comp-[^"]+)"\s*:\s*\{[^{}]*"url"\s*:\s*"(https:[^"]*evanspayne-wix-embeds[^"]*)"/g;
      var m;
      while ((m = re.exec(text))) {
        map[m[1]] = m[2].replace(/&amp;/g, '&').replace(/\\u0026/g, '&');
      }
      return map;
    }
    function applyMap(map) {
      var filled = 0;
      Object.keys(map).forEach(function (id) {
        var el = document.getElementById(id);
        if (!el || el.querySelector('iframe') || el.querySelector('wix-iframe')) return;
        var url = map[id];
        if (!url || /wix-header-embed|wix-footer-embed/i.test(url)) return;
        var iframe = document.createElement('iframe');
        iframe.className = 'xxJnkq';
        iframe.title = 'Embedded Content';
        iframe.setAttribute('allow', 'fullscreen');
        iframe.setAttribute('loading', 'eager');
        iframe.src = url;
        iframe.style.cssText = 'width:100%;height:100%;border:0;display:block;min-height:480px;background:#fff';
        el.appendChild(iframe);
        filled++;
      });
      return filled;
    }
    function run() {
      var entries = performance.getEntriesByType('resource').map(function (e) { return e.name; }).filter(function (u) {
        return /module=thunderbolt-features/.test(u);
      });
      if (!entries.length) return;
      var i = 0;
      function next() {
        if (i >= entries.length) return;
        var u = entries[i++];
        fetch(u, { cache: 'force-cache' }).then(function (r) { return r.text(); }).then(function (t) {
          var map = parseMap(t);
          if (Object.keys(map).length) applyMap(map);
          next();
        }).catch(next);
      }
      next();
    }
    run();
    setTimeout(run, 1200);
    setTimeout(run, 3500);
    setTimeout(run, 7000);
  }
  /* repairEmptyHtmlEmbeds fetches and parses Wix feature bundles on startup.
     On iPhone/WebKit that work delays the header HtmlComponent, so the logo bar
     stays missing for several seconds after the page content is already visible.
     Wait until the header iframe exists, and mount it ourselves if Wix is late. */
  function headerHost() {
    return document.querySelector('#SITE_HEADER [id^="comp-"]');
  }

  function ensureHeaderFrame() {
    if (findHeaderFrame()) return findHeaderFrame();
    var host = headerHost();
    if (!host) return null;
    if (host.querySelector('iframe') || host.querySelector('wix-iframe')) return null;
    var iframe = document.createElement('iframe');
    iframe.setAttribute('data-ep-header-fallback', '1');
    iframe.setAttribute('title', 'Site header');
    iframe.setAttribute('scrolling', 'no');
    iframe.src =
      'https://razag558.github.io/evanspayne-wix-embeds/wix-header-embed.html?siteBase=' +
      encodeURIComponent(currentSiteBase()) +
      '&v=caseNav1';
    iframe.style.cssText = 'display:block;width:100%;height:90px;border:0;background:#fff';
    host.appendChild(iframe);
    return iframe;
  }

  function dropDuplicateHeaderFallback() {
    var frames = document.querySelectorAll('#SITE_HEADER iframe');
    var nativeFrame = null;
    var fallback = null;
    for (var i = 0; i < frames.length; i++) {
      if (!/wix-header-embed\.html/i.test(frames[i].getAttribute('src') || '')) continue;
      if (frames[i].getAttribute('data-ep-header-fallback') === '1') fallback = frames[i];
      else nativeFrame = frames[i];
    }
    if (nativeFrame && fallback && fallback.parentNode) fallback.parentNode.removeChild(fallback);
  }

  function startEmbedRepair() {
    var tries = 0;
    var started = false;
    (function tick() {
      if (started) return;
      dropDuplicateHeaderFallback();
      if (!findHeaderFrame()) ensureHeaderFrame();
      if (findHeaderFrame() || tries >= 24) {
        started = true;
        if (!findHeaderFrame()) ensureHeaderFrame();
        repairEmptyHtmlEmbeds();
        return;
      }
      tries++;
      setTimeout(tick, 150);
    })();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startEmbedRepair);
  else startEmbedRepair();
  setInterval(function () {
    dropDuplicateHeaderFallback();
    if (!findHeaderFrame()) ensureHeaderFrame();
  }, 500);

  /* Wix Blog TPA sections often overflow a short ClassicSection; SITE_FOOTER then
     sits mid-page over the gallery. On /newsep we prefer the category-filtered
     news-embed HTML component — collapse any visible TPA feed so the footer
     stays at the bottom. Otherwise grow the page section to clear the TPA. */
  function hasNewsEmbed() {
    var frames = document.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) {
      if (/news-embed\.html/i.test(frames[i].getAttribute('src') || '')) return true;
    }
    return false;
  }

  function collapseBlogTpaForNewsEmbed() {
    if (!hasNewsEmbed()) return false;
    var collapsed = false;
    var tpas = document.querySelectorAll('[id^="TPASection_"]');
    for (var i = 0; i < tpas.length; i++) {
      var tpa = tpas[i];
      var tr = tpa.getBoundingClientRect();
      if (!tr.height || tr.height < 40) continue;
      tpa.style.setProperty('display', 'none', 'important');
      tpa.style.setProperty('height', '0px', 'important');
      tpa.style.setProperty('min-height', '0px', 'important');
      tpa.style.setProperty('max-height', '0px', 'important');
      tpa.style.setProperty('overflow', 'hidden', 'important');
      tpa.style.setProperty('visibility', 'hidden', 'important');
      tpa.setAttribute('data-ep-news-tpa-hidden', '1');
      collapsed = true;
    }
    return collapsed;
  }

  function pinFooterBelowContent() {
    try {
      var footer = document.getElementById('SITE_FOOTER');
      if (!footer || !footer.style) return;
      var pages = document.getElementById('SITE_PAGES') || document.getElementById('PAGES_CONTAINER');
      var bottom = 0;
      if (pages) {
        var pr = pages.getBoundingClientRect();
        bottom = Math.max(bottom, pr.bottom + (window.pageYOffset || 0));
      }
      var newsFrame = null;
      var frames = document.querySelectorAll('iframe');
      for (var i = 0; i < frames.length; i++) {
        if (/news-embed\.html|blogs-embed\.html/i.test(frames[i].getAttribute('src') || '')) {
          newsFrame = frames[i];
          break;
        }
      }
      if (newsFrame) {
        var nr = newsFrame.getBoundingClientRect();
        bottom = Math.max(bottom, nr.bottom + (window.pageYOffset || 0));
      }
      var tpas = document.querySelectorAll('[id^="TPASection_"]');
      for (var t = 0; t < tpas.length; t++) {
        if (tpas[t].getAttribute('data-ep-news-tpa-hidden') === '1') continue;
        var tr = tpas[t].getBoundingClientRect();
        if (tr.height > 40) bottom = Math.max(bottom, tr.bottom + (window.pageYOffset || 0));
      }
      if (bottom < 400) return;
      var fr = footer.getBoundingClientRect();
      var fTop = fr.top + (window.pageYOffset || 0);
      /* Footer sitting clearly above page content → force it under the content. */
      if (fTop + 80 < bottom) {
        footer.style.setProperty('position', 'relative', 'important');
        footer.style.setProperty('top', 'auto', 'important');
        footer.style.setProperty('transform', 'none', 'important');
        footer.style.setProperty('margin-top', Math.max(0, Math.ceil(bottom - fTop)) + 'px', 'important');
      }
    } catch (err) {}
  }

  function fitOverflowingTpaSections() {
    try {
      if (collapseBlogTpaForNewsEmbed()) {
        pinFooterBelowContent();
        return;
      }
      var tpas = document.querySelectorAll('[id^="TPASection_"]');
      if (!tpas.length) {
        pinFooterBelowContent();
        return;
      }
      for (var i = 0; i < tpas.length; i++) {
        var tpa = tpas[i];
        var tr = tpa.getBoundingClientRect();
        if (!tr.height || tr.height < 200) continue;
        var section = tpa.closest('section') || document.getElementById('comp-ll6h62ro');
        if (!section) continue;
        var sr = section.getBoundingClientRect();
        var top = sr.top + (window.pageYOffset || 0);
        var blogBottom = tr.bottom + (window.pageYOffset || 0);
        var needed = Math.ceil(blogBottom - top + 48);
        if (needed < 800) continue;
        if (Math.round(sr.height) >= needed - 8) continue;
        var pages = document.getElementById('SITE_PAGES');
        var pagesContainer = document.getElementById('PAGES_CONTAINER');
        var nodes = [section, pages, pagesContainer];
        for (var n = 0; n < nodes.length; n++) {
          var el = nodes[n];
          if (!el || !el.style) continue;
          el.style.setProperty('height', needed + 'px', 'important');
          el.style.setProperty('min-height', needed + 'px', 'important');
          el.style.setProperty('max-height', 'none', 'important');
          el.style.setProperty('overflow', 'visible', 'important');
        }
      }
      pinFooterBelowContent();
    } catch (err) {}
  }
  fitOverflowingTpaSections();
  setTimeout(fitOverflowingTpaSections, 400);
  setTimeout(fitOverflowingTpaSections, 800);
  setTimeout(fitOverflowingTpaSections, 2000);
  setTimeout(fitOverflowingTpaSections, 4500);
  setInterval(fitOverflowingTpaSections, 1500);

  function sizeHeaderFrame(height, overlay, dd) {
    var h = Math.ceil(Number(height) || 0);
    if (!isFinite(h) || h < 70) h = HEADER_BASE_H;
    if (h > 720) h = 720;
    /* overlay = desktop dropdown: the iframe grows over the page but the header row keeps its height. */
    var open = h > HEADER_BASE_H + 24;
    headerMenuOpen = open && !overlay;
    var frame = findHeaderFrame();
    if (!frame) return;
    frame.style.setProperty('height', h + 'px', 'important');
    frame.style.setProperty('min-height', (headerMenuOpen ? h : HEADER_BASE_H) + 'px', 'important');
    frame.setAttribute('height', String(h));
    if (open && overlay && dd) {
      var w = Math.round(frame.getBoundingClientRect().width) || viewportWidth();
      var l = Math.max(0, Math.floor(Number(dd.l) || 0) - 24);
      var r = Math.min(w, Math.ceil(Number(dd.r) || 0) + 24);
      var B = HEADER_BASE_H + 'px';
      frame.style.setProperty('clip-path', 'polygon(0px 0px,' + w + 'px 0px,' + w + 'px ' + B + ',' + r + 'px ' + B + ',' + r + 'px ' + h + 'px,' + l + 'px ' + h + 'px,' + l + 'px ' + B + ',0px ' + B + ')', 'important');
    } else {
      frame.style.removeProperty('clip-path');
    }
    var keep = open && overlay ? HEADER_BASE_H : Math.max(h, HEADER_BASE_H);
    var node = frame.parentElement;
    var depth = 0;
    while (node && depth < 8) {
      var id = node.id || '';
      if (node.style) {
        node.style.setProperty('height', keep + 'px', 'important');
        node.style.setProperty('min-height', (headerMenuOpen ? h : HEADER_BASE_H) + 'px', 'important');
        node.style.setProperty('overflow', 'visible', 'important');
        node.style.setProperty('z-index', open ? '10001' : '', 'important');
      }
      if (id === 'SITE_HEADER' || id === 'SITE_CONTAINER') break;
      node = node.parentElement;
      depth++;
    }
    reserveHeaderSpace();
  }
})();
