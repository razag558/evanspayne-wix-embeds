/* Rewrite https://www.evanspayne.com links to the current site host.
   Works on free Dev (*.wixsite.com/website/...) and production. */
(function () {
  function topLoc() {
    try { return window.top.location; } catch (e) { return window.location; }
  }
  function siteBase() {
    var loc = topLoc();
    var host = loc.hostname || '';
    if (/\.wixsite\.com$/i.test(host)) {
      var seg = (loc.pathname || '/').split('/').filter(Boolean)[0] || '';
      return loc.origin + (seg ? '/' + seg : '');
    }
    return loc.origin;
  }
  function rewriteProdLinks(root) {
    var base = siteBase();
    if (!base) return;
    var links = (root || document).querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var href = a.getAttribute('href') || '';
      var m = href.match(/^https?:\/\/(www\.)?evanspayne\.com(\/[^?#]*)?([?#].*)?$/i);
      if (!m) continue;
      a.setAttribute('href', base + (m[2] || '/') + (m[3] || ''));
    }
  }
  rewriteProdLinks(document);
  if (typeof window !== 'undefined') window.epRewriteProdLinks = rewriteProdLinks;
})();
