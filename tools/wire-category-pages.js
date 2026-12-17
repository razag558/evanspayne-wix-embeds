/**
 * Wire Blog/News category feeds + hide native News TPA (fixes mid-page footer).
 * Run in Dev Wix Editor console only.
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
  const VER = 'catPage1';
  const out = { meta, ver: VER, pages: [] };

  function pageCode(compId, category, includeUncategorized) {
    const catLiteral = JSON.stringify(category);
    const htmlLiteral = JSON.stringify('#' + compId);
    const incLiteral = includeUncategorized ? 'true' : 'false';
    return `import wixData from 'wix-data';

const HTML_ID = ${htmlLiteral};
const WANT_CATEGORY = ${catLiteral};
const INCLUDE_UNCATEGORIZED = ${incLiteral};
const COLLECTION_NAMES = ['Blog/Posts'];

$w.onReady(async function () {
  const html = $w(HTML_ID);
  if (!html || !html.postMessage) {
    console.warn('[ep-posts] missing HtmlComponent', HTML_ID);
    return;
  }

  function pushLabel(out, v) {
    if (!v) return;
    if (typeof v === 'string') {
      const s = v.toLowerCase().trim();
      if (s) out.push(s);
      return;
    }
    if (typeof v === 'object') {
      ['label', 'title', 'name', 'slug', 'url', 'displayName'].forEach(function (k) {
        if (v[k]) pushLabel(out, String(v[k]).replace(/^\\/+/, ''));
      });
      if (v._id) out.push(String(v._id).toLowerCase());
    }
  }

  function labelsOf(item, catMap) {
    const out = [];
    const cats = item.categories || item.category || [];
    const list = Array.isArray(cats) ? cats : [cats];
    list.forEach(function (c) {
      if (!c) return;
      if (typeof c === 'string') {
        pushLabel(out, c);
        if (catMap && catMap[c]) pushLabel(out, catMap[c]);
        return;
      }
      pushLabel(out, c);
      if (c && c._id && catMap && catMap[c._id]) pushLabel(out, catMap[c._id]);
    });
    if (item.categorization && item.categorization.categories) {
      item.categorization.categories.forEach(function (c) { pushLabel(out, c); });
    }
    if (Array.isArray(item.categoryIds)) {
      item.categoryIds.forEach(function (id) {
        pushLabel(out, id);
        if (catMap && catMap[id]) pushLabel(out, catMap[id]);
      });
    }
    return out;
  }

  function hasAnyCategory(item) {
    const cats = item.categories || item.category || item.categoryIds || [];
    const list = Array.isArray(cats) ? cats : [cats];
    return list.some(function (c) { return !!c; });
  }

  function matchesCategory(item, catMap, wantIds) {
    const want = String(WANT_CATEGORY || '').toLowerCase();
    const labels = labelsOf(item, catMap);
    if (wantIds && wantIds.length) {
      const cats = item.categories || item.category || [];
      const list = Array.isArray(cats) ? cats : [cats];
      const ids = list.map(function (c) {
        if (!c) return '';
        if (typeof c === 'string') return c;
        return c._id || '';
      }).filter(Boolean);
      if (Array.isArray(item.categoryIds)) item.categoryIds.forEach(function (id) { if (id) ids.push(String(id)); });
      if (ids.some(function (id) { return wantIds.indexOf(id) !== -1; })) return true;
    }
    if (labels.some(function (l) {
      return l === want || l === want + 's' || l.indexOf(want) !== -1;
    })) return true;
    if (INCLUDE_UNCATEGORIZED && !hasAnyCategory(item) && !labels.length) return true;
    return false;
  }

  async function loadCategoryInfo() {
    const map = {};
    const wantIds = [];
    const want = String(WANT_CATEGORY || '').toLowerCase();
    try {
      const res = await wixData.query('Blog/Categories').limit(100).find();
      ((res && res.items) || []).forEach(function (c) {
        if (!c || !c._id) return;
        const label = c.label || c.title || c.name || c.slug || '';
        if (label) map[c._id] = String(label);
        const hay = [label, c.slug, c.url, c.name, c.title].filter(Boolean).map(function (x) {
          return String(x).toLowerCase().replace(/^\\/+/, '');
        });
        if (hay.some(function (h) { return h === want || h === want + 's' || h.indexOf(want) !== -1; })) {
          wantIds.push(c._id);
        }
      });
    } catch (e) {}
    return { map: map, wantIds: wantIds };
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

  async function queryPosts(name) {
    let query = wixData.query(name).limit(100);
    try { query = query.include('categories'); } catch (e) {}
    try { query = query.descending('firstPublishedDate'); } catch (e) {}
    return await query.find();
  }

  function send(payload) {
    try { html.postMessage(payload); } catch (e) {}
  }

  async function loadPosts() {
    const info = await loadCategoryInfo();
    const catMap = info.map;
    const wantIds = info.wantIds;
    let lastErr = null;
    for (let i = 0; i < COLLECTION_NAMES.length; i++) {
      const name = COLLECTION_NAMES[i];
      try {
        const res = await queryPosts(name);
        const all = (res && res.items) || [];
        let matched = all.filter(function (item) { return matchesCategory(item, catMap, wantIds); });
        // If Blog page and nothing matched but posts exist, show all so the page is never blank
        if (!matched.length && INCLUDE_UNCATEGORIZED && all.length) matched = all;
        const items = matched.map(normalizeItem);
        send({
          type: 'ep-cms-posts',
          items: items,
          collection: name,
          contentType: WANT_CATEGORY.toLowerCase(),
          category: WANT_CATEGORY,
          total: all.length,
          filtered: items.length,
          categoryMapSize: Object.keys(catMap).length,
          wantIds: wantIds,
          includeUncategorized: INCLUDE_UNCATEGORIZED,
          sample: all.slice(0, 3).map(function (item) {
            return { title: item.title || item.name || '', labels: labelsOf(item, catMap) };
          })
        });
        return items;
      } catch (e) {
        lastErr = e;
      }
    }
    send({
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
        if (data === 'ep-request-posts' || (data && data.type === 'ep-request-posts')) loadPosts();
      });
    }
  } catch (e) {}

  await loadPosts();
  setTimeout(loadPosts, 1200);
  setTimeout(loadPosts, 3500);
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
    return comps[0] || null;
  }

  async function write(path, content) {
    const desc = await Promise.resolve(fs.getVirtualDescriptor(path));
    await Promise.resolve(fs.writeFile(desc, content));
  }

  async function wire(uri, category, preferRe, includeUncategorized, file) {
    const item = { uri, category };
    const pageId = findPageByUri(uri);
    item.pageId = pageId;
    if (!pageId) {
      item.err = 'page-not-found';
      out.pages.push(item);
      return item;
    }
    await Promise.resolve(ds.pages.navigateTo(pageId));
    await wait();
    await sleep(800);
    const hit = findHtmlComp(pageId, preferRe);
    if (!hit) {
      item.err = 'no-html-comp';
      out.pages.push(item);
      return item;
    }
    item.comp = hit;
    const url =
      CDN +
      '/' +
      file +
      '?siteBase=' +
      encodeURIComponent(SITE) +
      '&category=' +
      encodeURIComponent(category) +
      '&v=' +
      VER;
    ds.components.data.update(D(hit.id), {
      sourceType: 'external',
      url,
      html: '',
      allowFullScreen: true,
      freezeFrame: false
    });
    await wait();
    item.url = url;
    try {
      ds.components.layout.updateAndAdjustLayout(D(hit.id), { height: uri === 'newsep' ? 2400 : 1800 });
    } catch (e) {
      try {
        ds.components.layout.update(D(hit.id), { height: uri === 'newsep' ? 2400 : 1800 });
      } catch (e2) {
        item.layoutErr = String(e2.message || e2);
      }
    }
    await wait();
    await write('public/pages/' + pageId + '.js', pageCode(hit.id, category, includeUncategorized));
    await Promise.resolve(fs.flush());
    item.wrote = 'public/pages/' + pageId + '.js';
    out.pages.push(item);
    return item;
  }

  // Hide native Wix Blog TPA on /newsep so only category-filtered news-embed remains.
  // That also stops SITE_FOOTER sitting mid-page over the overflowing TPA gallery.
  async function hideNewsTpa() {
    const pageId = findPageByUri('newsep');
    const info = { pageId, hidden: [] };
    if (!pageId) return info;
    await Promise.resolve(ds.pages.navigateTo(pageId));
    await wait();
    await sleep(700);
    const seen = new Set();
    const walk = (ref, depth) => {
      if (!ref || seen.has(ref.id) || depth > 16) return;
      seen.add(ref.id);
      let type = '';
      try {
        type = ds.components.getType(ref) || '';
      } catch (e) {}
      if (/TPASection/i.test(type) || /^TPASection_/i.test(ref.id || '')) {
        try {
          ds.components.properties.update(D(ref.id), { isHidden: true });
          info.hidden.push({ id: ref.id, via: 'properties' });
        } catch (e) {
          try {
            ds.components.layout.update(D(ref.id), { height: 1, fixedPosition: false });
            info.hidden.push({ id: ref.id, via: 'height1', err: String(e.message || e) });
          } catch (e2) {
            info.hidden.push({ id: ref.id, err: String(e2.message || e2) });
          }
        }
      }
      (ds.components.getChildren(ref) || []).forEach((k) => walk(k, depth + 1));
    };
    walk(D(pageId), 0);
    await wait();
    out.tpa = info;
    return info;
  }

  await wire('blogs-html', 'Blog', /blogs-embed/i, true, 'blogs-embed.html');
  await wire('newsep', 'News', /news-embed/i, false, 'news-embed.html');
  await hideNewsTpa();

  const findBtn = (t) =>
    [...document.querySelectorAll('button')].find((b) => ((b.textContent || '').trim() === t));
  const save = findBtn('Save');
  if (save) {
    save.click();
    await sleep(7000);
    out.saved = true;
  }
  const publish = findBtn('Publish');
  if (publish) {
    publish.click();
    await sleep(2500);
    out.publishClicked = true;
  }
  let now = null;
  for (let i = 0; i < 20; i++) {
    now = findBtn('Publish Now');
    if (now) break;
    await sleep(400);
  }
  if (now) {
    now.click();
    await sleep(12000);
    out.published = true;
  }
  const done = findBtn('Done');
  if (done) done.click();
  return out;
})();
