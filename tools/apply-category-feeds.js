/**
 * Wire /blogs-html → category Blog, and /newsep (or news-html) → category News.
 * Paste/run in Dev Wix Editor console.
 */
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const preview = document.getElementById('preview');
  const ds = preview && preview.contentWindow && preview.contentWindow.documentServices;
  if (!ds) return { err: 'no-ds' };
  const meta = ds.generalInfo.getMetaSiteId();
  if (meta === '4d537335-da8f-4af8-b2e6-f5ac6a6c8d3b') return { err: 'production' };
  const fs = ds.wixCode.fileSystem;
  const wait = () => new Promise((r) => ds.waitForChangesApplied(r));
  const D = (id) => ({ id, type: 'DESKTOP' });
  const SITE = 'https://an6119.wixsite.com/website';
  const CDN = 'https://razag558.github.io/evanspayne-wix-embeds';
  const out = { meta, pages: [] };

  function pageCode(compId, category) {
    const catLiteral = JSON.stringify(category);
    const htmlLiteral = JSON.stringify('#' + compId);
    return `import wixData from 'wix-data';

const HTML_ID = ${htmlLiteral};
const WANT_CATEGORY = ${catLiteral};
const COLLECTION_NAMES = ['Blog/Posts'];

$w.onReady(async function () {
  const html = $w(HTML_ID);
  if (!html || !html.postMessage) return;

  function labelsOf(item) {
    const out = [];
    function push(v) {
      if (!v) return;
      if (typeof v === 'string') {
        out.push(v.toLowerCase().trim());
        return;
      }
      if (typeof v === 'object') {
        ['label', 'title', 'name', 'slug', 'url'].forEach(function (k) {
          if (v[k]) out.push(String(v[k]).toLowerCase().replace(/^\\/+/, '').trim());
        });
      }
    }
    const cats = item.categories || item.category || [];
    if (Array.isArray(cats)) cats.forEach(push);
    else push(cats);
    if (item.categorization && item.categorization.categories) {
      item.categorization.categories.forEach(push);
    }
    if (Array.isArray(item.categoryLabels)) item.categoryLabels.forEach(push);
    if (item.categoryLabel) push(item.categoryLabel);
    return out;
  }

  function matchesCategory(item) {
    const want = String(WANT_CATEGORY || '').toLowerCase();
    const labels = labelsOf(item);
    if (!labels.length) return false; // uncategorised posts stay off filtered pages
    return labels.some(function (l) {
      return l === want || l === want + 's' || l.indexOf(want) !== -1;
    });
  }

  function normalizeItem(raw) {
    if (!raw || typeof raw !== 'object') return raw;
    const cover =
      raw.cover ||
      raw.coverImage ||
      (raw.coverMedia && (raw.coverMedia.image || raw.coverMedia.url)) ||
      raw.image ||
      raw.photo ||
      '';
    const slug = raw.slug || '';
    let link = raw.link || raw.url || raw.href || '';
    if (!link && slug) link = '/single-post/' + String(slug).replace(/^\\/+/, '');
    return Object.assign({}, raw, {
      title: raw.title || raw.name || '',
      excerpt: raw.excerpt || raw.plainContent || raw.subtitle || raw.description || '',
      cover: cover,
      image: cover,
      publishDate: raw.publishDate || raw.firstPublishedDate || raw.lastPublishedDate || raw._createdDate,
      slug: slug,
      link: link,
      type: WANT_CATEGORY
    });
  }

  async function loadPosts() {
    let lastErr = null;
    for (let i = 0; i < COLLECTION_NAMES.length; i++) {
      const name = COLLECTION_NAMES[i];
      try {
        let query = wixData.query(name).limit(100);
        try { query = query.descending('firstPublishedDate'); } catch (e) {}
        const res = await query.find();
        const all = (res && res.items) || [];
        const items = all.filter(matchesCategory).map(normalizeItem);
        html.postMessage({
          type: 'ep-cms-posts',
          items,
          collection: name,
          contentType: WANT_CATEGORY.toLowerCase(),
          category: WANT_CATEGORY,
          total: all.length,
          filtered: items.length
        });
        return items;
      } catch (e) {
        lastErr = e;
      }
    }
    html.postMessage({
      type: 'ep-cms-posts',
      items: [],
      contentType: WANT_CATEGORY.toLowerCase(),
      category: WANT_CATEGORY,
      error: String(lastErr && (lastErr.message || lastErr))
    });
    return [];
  }

  try {
    if (html.onMessage) {
      html.onMessage(function (event) {
        const data = event && event.data;
        if (data === 'ep-request-posts' || (data && data.type === 'ep-request-posts')) {
          loadPosts();
        }
      });
    }
  } catch (e) {}

  await loadPosts();
});
`;
  }

  function findPageByUri(uri) {
    const pages = ds.pages.getPageIdList ? ds.pages.getPageIdList() : [];
    for (const id of pages) {
      try {
        const d = ds.pages.data.get(id) || {};
        if ((d.pageUriSEO || '') === uri) return id;
      } catch (e) {}
    }
    return null;
  }

  function findHtmlComp(pageId, preferRe) {
    const comps = [];
    const seen = new Set();
    const walk = (ref, depth) => {
      if (!ref || seen.has(ref.id) || depth > 14) return;
      seen.add(ref.id);
      let type = '';
      try {
        type = ds.components.getType(ref) || '';
      } catch (e) {}
      if (/HtmlComponent/i.test(type)) {
        const data = ds.components.data.get(ref) || {};
        comps.push({ id: ref.id, url: data.url || '' });
      }
      (ds.components.getChildren(ref) || []).forEach((k) => walk(k, depth + 1));
    };
    walk({ id: pageId, type: 'DESKTOP' }, 0);
    if (preferRe) {
      const hit = comps.find((c) => preferRe.test(c.url || ''));
      if (hit) return hit;
    }
    return comps.find((c) => /evanspayne-wix-embeds|embed\.html/i.test(c.url || '')) || comps[0] || null;
  }

  async function write(path, content) {
    const desc = await Promise.resolve(fs.getVirtualDescriptor(path));
    await Promise.resolve(fs.writeFile(desc, content));
  }

  async function wirePage(spec) {
    const item = { uri: spec.uri, category: spec.category, file: spec.file };
    let pageId = findPageByUri(spec.uri);
    item.pageId = pageId;
    if (!pageId) {
      item.err = 'page-not-found';
      out.pages.push(item);
      return item;
    }

    await Promise.resolve(ds.pages.navigateTo(pageId));
    await wait();
    await sleep(900);

    let hit = findHtmlComp(pageId, spec.preferRe);
    // For newsep, if only native blog exists, try any HtmlComponent (hero); else report
    if (!hit && spec.allowMissingHtml) {
      item.err = 'no-html-comp';
      out.pages.push(item);
      return item;
    }
    if (!hit) {
      item.err = 'no-html-comp';
      out.pages.push(item);
      return item;
    }
    item.comp = hit;

    await write('public/pages/' + pageId + '.js', pageCode(hit.id, spec.category));
    await Promise.resolve(fs.flush());
    item.wrote = 'public/pages/' + pageId + '.js';

    const url =
      CDN +
      '/' +
      spec.file +
      '?siteBase=' +
      encodeURIComponent(SITE) +
      '&category=' +
      encodeURIComponent(spec.category) +
      '&v=' +
      spec.tag;
    ds.components.data.update(D(hit.id), {
      sourceType: 'external',
      url,
      html: '',
      allowFullScreen: true,
      freezeFrame: false
    });
    await wait();
    try {
      ds.components.layout.updateAndAdjustLayout(D(hit.id), { height: spec.height || 1800 });
    } catch (e) {
      try {
        ds.components.layout.update(D(hit.id), { height: spec.height || 1800 });
      } catch (e2) {}
    }
    await wait();
    item.afterUrl = (ds.components.data.get(D(hit.id)) || {}).url;
    out.pages.push(item);
    return item;
  }

  // Blogs page
  await wirePage({
    uri: 'blogs-html',
    category: 'Blog',
    file: 'blogs-embed.html',
    tag: 'catBlog1',
    preferRe: /blogs-embed/i,
    height: 1800
  });

  // News: prefer newsep; if it has no listing embed, create/use news-html
  let news = await wirePage({
    uri: 'newsep',
    category: 'News',
    file: 'news-embed.html',
    tag: 'catNews1',
    preferRe: /news-embed|blogs-embed/i,
    height: 1800,
    allowMissingHtml: true
  });

  if (news && news.err === 'no-html-comp') {
    // Duplicate blogs-html as news-html listing page
    const SOURCE = findPageByUri('blogs-html') || 'spi9e';
    let pageId = findPageByUri('news-html');
    if (!pageId) {
      let ret = null;
      try {
        if (ds.pages.duplicate) ret = await Promise.resolve(ds.pages.duplicate(SOURCE));
        else if (ds.pages.duplicatePage) ret = await Promise.resolve(ds.pages.duplicatePage(SOURCE));
        await wait();
        pageId = (ret && (ret.id || ret.pageId || (ret.pageRef && ret.pageRef.id))) || null;
      } catch (e) {
        out.newsDupErr = String(e.message || e);
      }
    }
    if (pageId) {
      try {
        ds.pages.data.update(pageId, {
          title: 'News (HTML)',
          pageUriSEO: 'news-html',
          pageTitleSEO: 'News | Evans & Payne LLP',
          descriptionSEO: 'Business rates news and updates from Evans & Payne LLP.'
        });
        await wait();
      } catch (e) {}
      // temporarily set uri so wirePage finds it
      news = await wirePage({
        uri: 'news-html',
        category: 'News',
        file: 'news-embed.html',
        tag: 'catNews1',
        preferRe: /news-embed|blogs-embed/i,
        height: 1800
      });
      out.newsFallback = 'news-html';
    }
  }

  // If news-html was created, point header/footer News links there via bump note
  out.newsTarget = (out.newsFallback === 'news-html' || findPageByUri('news-html')) ? 'news-html' : 'newsep';

  const findBtn = (t) =>
    [...document.querySelectorAll('button')].find((b) => ((b.textContent || '').trim() === t));
  const save = findBtn('Save');
  if (save) {
    save.click();
    await sleep(6000);
  }
  const publish = findBtn('Publish');
  if (publish) publish.click();
  await sleep(2500);
  let now = null;
  for (let i = 0; i < 16; i++) {
    now = findBtn('Publish Now');
    if (now) break;
    await sleep(400);
  }
  if (now) {
    now.click();
    await sleep(14000);
  }
  const done = findBtn('Done');
  if (done) done.click();
  out.saved = !!save;
  out.publishNow = !!now;
  return out;
})();
