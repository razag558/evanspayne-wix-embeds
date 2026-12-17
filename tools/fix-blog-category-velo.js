/**
 * Fix Blog/News category matching for /blogs-html and /newsep.
 * Resolves Wix Blog category IDs → labels via Blog/Categories + .include('categories').
 * Also queries with hasSome(categories, [id]) when the category ID is known.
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
    if (Array.isArray(item.categoryLabels)) item.categoryLabels.forEach(function (c) { pushLabel(out, c); });
    if (item.categoryLabel) pushLabel(out, item.categoryLabel);
    return out;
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
      if (Array.isArray(item.categoryIds)) {
        item.categoryIds.forEach(function (id) { if (id) ids.push(String(id)); });
      }
      if (ids.some(function (id) { return wantIds.indexOf(id) !== -1; })) return true;
    }
    if (!labels.length) return false;
    return labels.some(function (l) {
      return l === want || l === want + 's' || l.indexOf(want) !== -1;
    });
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

  async function queryPosts(name, wantIds) {
    let query = wixData.query(name).limit(100);
    try { query = query.include('categories'); } catch (e) {}
    try { query = query.descending('firstPublishedDate'); } catch (e) {}
    if (wantIds && wantIds.length) {
      try {
        const byCat = await wixData.query(name)
          .hasSome('categories', wantIds)
          .limit(100)
          .find();
        if (byCat && byCat.items && byCat.items.length) return byCat;
      } catch (e) {}
      try {
        const byCat2 = await wixData.query(name)
          .hasSome('categoryIds', wantIds)
          .limit(100)
          .find();
        if (byCat2 && byCat2.items && byCat2.items.length) return byCat2;
      } catch (e) {}
    }
    return await query.find();
  }

  async function loadPosts() {
    const info = await loadCategoryInfo();
    const catMap = info.map;
    const wantIds = info.wantIds;
    let lastErr = null;
    for (let i = 0; i < COLLECTION_NAMES.length; i++) {
      const name = COLLECTION_NAMES[i];
      try {
        const res = await queryPosts(name, wantIds);
        const all = (res && res.items) || [];
        let matched = all.filter(function (item) { return matchesCategory(item, catMap, wantIds); });
        // If hasSome already scoped results, keep them even when client labels are empty
        if (!matched.length && wantIds.length && all.length) {
          matched = all;
        }
        const items = matched.map(normalizeItem);
        const sample = all.slice(0, 5).map(function (item) {
          return { title: item.title || item.name || '', labels: labelsOf(item, catMap) };
        });
        html.postMessage({
          type: 'ep-cms-posts',
          items: items,
          collection: name,
          contentType: WANT_CATEGORY.toLowerCase(),
          category: WANT_CATEGORY,
          total: all.length,
          filtered: items.length,
          categoryMapSize: Object.keys(catMap).length,
          wantIds: wantIds,
          sample: sample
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
    return comps.find((c) => /evanspayne-wix-embeds|embed\\.html/i.test(c.url || '')) || comps[0] || null;
  }

  async function write(path, content) {
    const desc = await Promise.resolve(fs.getVirtualDescriptor(path));
    await Promise.resolve(fs.writeFile(desc, content));
  }

  async function wire(uri, category, preferRe) {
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
    await sleep(700);
    const hit = findHtmlComp(pageId, preferRe);
    if (!hit) {
      item.err = 'no-html-comp';
      out.pages.push(item);
      return item;
    }
    item.comp = hit;
    // Cache-bust embed URL so client picks up any parallel CDN changes
    try {
      const data = ds.components.data.get({ id: hit.id, type: 'DESKTOP' }) || {};
      const cur = String(data.url || '');
      if (cur) {
        const u = new URL(cur);
        u.searchParams.set('category', category);
        u.searchParams.set('v', 'catFix3');
        ds.components.data.update({ id: hit.id, type: 'DESKTOP' }, { sourceType: 'url', url: u.toString() });
        await wait();
        item.url = u.toString();
      }
    } catch (e) {
      item.urlErr = String(e && e.message || e);
    }
    await write('public/pages/' + pageId + '.js', pageCode(hit.id, category));
    await Promise.resolve(fs.flush());
    item.wrote = 'public/pages/' + pageId + '.js';
    out.pages.push(item);
    return item;
  }

  await wire('blogs-html', 'Blog', /blogs-embed/i);
  await wire('newsep', 'News', /news-embed/i);

  const findBtn = (t) =>
    [...document.querySelectorAll('button')].find((b) => ((b.textContent || '').trim() === t));
  const save = findBtn('Save');
  if (save) {
    save.click();
    await sleep(6500);
    out.saved = true;
  }
  const publish = findBtn('Publish');
  if (publish) {
    publish.click();
    await sleep(2500);
    out.publishClicked = true;
  }
  let now = null;
  for (let i = 0; i < 16; i++) {
    now = findBtn('Publish Now');
    if (now) break;
    await sleep(400);
  }
  if (now) {
    now.click();
    await sleep(5000);
    out.published = true;
  }
  return out;
})();
