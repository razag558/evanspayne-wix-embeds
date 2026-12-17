/**
 * Add backend HTTP function for Blog/News category posts + update page embeds.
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
  const VER = 'catHttp1';
  const out = { meta, ver: VER };

  const httpFn = `import { ok, serverError } from 'wix-http-functions';
import wixData from 'wix-data';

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
  if (Array.isArray(item.categoryIds)) {
    item.categoryIds.forEach(function (id) {
      pushLabel(out, id);
      if (catMap && catMap[id]) pushLabel(out, catMap[id]);
    });
  }
  return out;
}

function matchesCategory(item, catMap, wantIds, want) {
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
  return labels.some(function (l) {
    return l === want || l === want + 's' || l.indexOf(want) !== -1;
  });
}

function normalizeItem(raw, wantCategory) {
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
  return {
    title: raw.title || raw.name || '',
    excerpt: raw.excerpt || raw.plainContent || raw.subtitle || raw.description || '',
    cover: cover,
    image: cover,
    publishDate: raw.publishDate || raw.firstPublishedDate || raw.lastPublishedDate || raw._createdDate,
    slug: slug,
    link: link,
    type: wantCategory
  };
}

export async function get_epPosts(request) {
  try {
    const wantCategory = String((request.query && (request.query.category || request.query.type)) || 'Blog');
    const want = wantCategory.toLowerCase();
    const includeAll = String((request.query && request.query.includeAll) || '') === '1';
    const map = {};
    const wantIds = [];
    try {
      const cats = await wixData.query('Blog/Categories').limit(100).find();
      ((cats && cats.items) || []).forEach(function (c) {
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

    let query = wixData.query('Blog/Posts').limit(100);
    try { query = query.include('categories'); } catch (e) {}
    try { query = query.descending('firstPublishedDate'); } catch (e) {}
    const res = await query.find();
    const all = (res && res.items) || [];
    let matched = all.filter(function (item) { return matchesCategory(item, map, wantIds, want); });
    if (!matched.length && includeAll && all.length) matched = all;
    const items = matched.map(function (item) { return normalizeItem(item, wantCategory); });
    return ok({
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: {
        items: items,
        total: all.length,
        filtered: items.length,
        category: wantCategory,
        wantIds: wantIds,
        categoryMapSize: Object.keys(map).length
      }
    });
  } catch (e) {
    return serverError({
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: { items: [], error: String(e && (e.message || e)) }
    });
  }
}
`;

  function pageCode(compId, category, includeAll) {
    const catLiteral = JSON.stringify(category);
    const htmlLiteral = JSON.stringify('#' + compId);
    const includeLiteral = includeAll ? 'true' : 'false';
    return `import wixData from 'wix-data';
import { fetch } from 'wix-fetch';

const HTML_ID = ${htmlLiteral};
const WANT_CATEGORY = ${catLiteral};
const INCLUDE_ALL_FALLBACK = ${includeLiteral};

$w.onReady(async function () {
  const html = $w(HTML_ID);
  if (!html || !html.postMessage) return;

  function send(payload) {
    try { html.postMessage(payload); } catch (e) {}
  }

  async function loadViaHttp() {
    try {
      const url = '/_functions/epPosts?category=' + encodeURIComponent(WANT_CATEGORY) +
        (INCLUDE_ALL_FALLBACK ? '&includeAll=1' : '') + '&t=' + Date.now();
      const res = await fetch(url, { method: 'get' });
      if (!res.ok) throw new Error('http ' + res.status);
      const data = await res.json();
      const body = data && data.body ? data.body : data;
      send({
        type: 'ep-cms-posts',
        items: (body && body.items) || [],
        category: WANT_CATEGORY,
        contentType: WANT_CATEGORY.toLowerCase(),
        total: body && body.total,
        filtered: body && body.filtered,
        via: 'http'
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  async function loadViaData() {
    try {
      const map = {};
      const wantIds = [];
      const want = String(WANT_CATEGORY || '').toLowerCase();
      try {
        const cats = await wixData.query('Blog/Categories').limit(100).find();
        ((cats && cats.items) || []).forEach(function (c) {
          if (!c || !c._id) return;
          const label = c.label || c.title || c.name || c.slug || '';
          if (label) map[c._id] = String(label);
          const hay = [label, c.slug, c.url].filter(Boolean).map(function (x) {
            return String(x).toLowerCase().replace(/^\\/+/, '');
          });
          if (hay.some(function (h) { return h === want || h === want + 's' || h.indexOf(want) !== -1; })) wantIds.push(c._id);
        });
      } catch (e) {}
      let query = wixData.query('Blog/Posts').limit(100);
      try { query = query.include('categories'); } catch (e) {}
      try { query = query.descending('firstPublishedDate'); } catch (e) {}
      const res = await query.find();
      const all = (res && res.items) || [];
      let matched = all.filter(function (item) {
        const cats = item.categories || item.category || [];
        const list = Array.isArray(cats) ? cats : [cats];
        const ids = list.map(function (c) { return typeof c === 'string' ? c : (c && c._id) || ''; }).filter(Boolean);
        if (Array.isArray(item.categoryIds)) item.categoryIds.forEach(function (id) { if (id) ids.push(String(id)); });
        if (wantIds.some(function (id) { return ids.indexOf(id) !== -1; })) return true;
        const labels = [];
        list.forEach(function (c) {
          if (!c) return;
          if (typeof c === 'string') {
            labels.push(c.toLowerCase());
            if (map[c]) labels.push(String(map[c]).toLowerCase());
          } else {
            ['label', 'title', 'name', 'slug'].forEach(function (k) { if (c[k]) labels.push(String(c[k]).toLowerCase()); });
            if (c._id && map[c._id]) labels.push(String(map[c._id]).toLowerCase());
          }
        });
        return labels.some(function (l) { return l === want || l.indexOf(want) !== -1; });
      });
      if (!matched.length && INCLUDE_ALL_FALLBACK && all.length) matched = all;
      const items = matched.map(function (raw) {
        const cover = raw.cover || raw.coverImage || (raw.coverMedia && (raw.coverMedia.image || raw.coverMedia.url)) || '';
        const slug = raw.slug || '';
        let link = raw.link || '';
        if (!link && slug) link = '/single-post/' + String(slug).replace(/^\\/+/, '');
        return Object.assign({}, raw, {
          title: raw.title || '',
          excerpt: raw.excerpt || raw.plainContent || '',
          cover: cover,
          image: cover,
          publishDate: raw.firstPublishedDate || raw.publishDate || raw._createdDate,
          slug: slug,
          link: link,
          type: WANT_CATEGORY
        });
      });
      send({
        type: 'ep-cms-posts',
        items: items,
        category: WANT_CATEGORY,
        contentType: WANT_CATEGORY.toLowerCase(),
        total: all.length,
        filtered: items.length,
        via: 'wix-data'
      });
      return true;
    } catch (e) {
      send({ type: 'ep-cms-posts', items: [], category: WANT_CATEGORY, error: String(e && (e.message || e)), via: 'wix-data' });
      return false;
    }
  }

  async function loadPosts() {
    const okHttp = await loadViaHttp();
    if (!okHttp) await loadViaData();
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
  setTimeout(loadPosts, 1500);
});
`;
  }

  async function write(path, content) {
    const desc = await Promise.resolve(fs.getVirtualDescriptor(path));
    await Promise.resolve(fs.writeFile(desc, content));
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
      try { type = ds.components.getType(ref) || ''; } catch (e) {}
      if (/HtmlComponent/i.test(type)) {
        const data = ds.components.data.get(ref) || {};
        comps.push({ id: ref.id, url: data.url || '' });
      }
      (ds.components.getChildren(ref) || []).forEach((k) => walk(k, depth + 1));
    };
    walk(D(pageId), 0);
    if (preferRe) {
      const hit = comps.find((c) => preferRe.test(c.url || ''));
      if (hit) return hit;
    }
    return comps[0] || null;
  }

  // Write HTTP function (backend/http-functions.js)
  try {
    await write('backend/http-functions.js', httpFn);
    out.httpWrote = 'backend/http-functions.js';
  } catch (e) {
    try {
      await write('backend/http-functions.jsw', httpFn);
      out.httpWrote = 'backend/http-functions.jsw';
    } catch (e2) {
      out.httpErr = String(e2.message || e2);
    }
  }
  await Promise.resolve(fs.flush());

  async function wire(uri, category, preferRe, includeAll, file) {
    const item = { uri, category };
    const pageId = findPageByUri(uri);
    item.pageId = pageId;
    if (!pageId) { item.err = 'page-not-found'; out[uri] = item; return item; }
    await Promise.resolve(ds.pages.navigateTo(pageId));
    await wait();
    await sleep(700);
    const hit = findHtmlComp(pageId, preferRe);
    if (!hit) { item.err = 'no-html'; out[uri] = item; return item; }
    item.compId = hit.id;
    const url = CDN + '/' + file + '?siteBase=' + encodeURIComponent(SITE) +
      '&category=' + encodeURIComponent(category) + '&v=' + VER;
    ds.components.data.update(D(hit.id), {
      sourceType: 'external',
      url,
      html: '',
      allowFullScreen: true,
      freezeFrame: false
    });
    await wait();
    try {
      ds.components.layout.updateAndAdjustLayout(D(hit.id), { height: uri === 'newsep' ? 2400 : 1800 });
    } catch (e) {
      try { ds.components.layout.update(D(hit.id), { height: uri === 'newsep' ? 2400 : 1800 }); } catch (e2) {}
    }
    await wait();
    await write('public/pages/' + pageId + '.js', pageCode(hit.id, category, includeAll));
    await Promise.resolve(fs.flush());
    item.url = url;
    item.wrote = 'public/pages/' + pageId + '.js';
    out[uri] = item;
    return item;
  }

  // Hide native blog TPA on news again
  async function hideTpa() {
    const pageId = findPageByUri('newsep');
    if (!pageId) return;
    await Promise.resolve(ds.pages.navigateTo(pageId));
    await wait();
    await sleep(600);
    const info = { hidden: [] };
    const seen = new Set();
    const walk = (ref, depth) => {
      if (!ref || seen.has(ref.id) || depth > 16) return;
      seen.add(ref.id);
      let type = '';
      try { type = ds.components.getType(ref) || ''; } catch (e) {}
      if (/TPASection/i.test(type) || /^TPASection_/i.test(ref.id || '')) {
        try {
          ds.components.properties.update(D(ref.id), { isHidden: true });
          info.hidden.push(ref.id);
        } catch (e) {
          try {
            ds.components.layout.update(D(ref.id), { height: 1 });
            info.hidden.push(ref.id + ':h1');
          } catch (e2) {}
        }
      }
      (ds.components.getChildren(ref) || []).forEach((k) => walk(k, depth + 1));
    };
    walk(D(pageId), 0);
    await wait();
    out.tpa = info;
  }

  await wire('blogs-html', 'Blog', /blogs-embed/i, true, 'blogs-embed.html');
  await wire('newsep', 'News', /news-embed/i, false, 'news-embed.html');
  await hideTpa();

  // Also bump sticky header custom-code style cache via a page note — print URL
  out.stickyBump = CDN + '/ep-sticky-header.js?v=' + VER;

  const findBtn = (t) =>
    [...document.querySelectorAll('button')].find((b) => ((b.textContent || '').trim() === t));
  const save = findBtn('Save');
  if (save) { save.click(); await sleep(8000); out.saved = true; }
  const publish = findBtn('Publish');
  if (publish) { publish.click(); await sleep(2500); out.publishClicked = true; }
  let now = null;
  for (let i = 0; i < 20; i++) {
    now = findBtn('Publish Now');
    if (now) break;
    await sleep(400);
  }
  if (now) { now.click(); await sleep(14000); out.published = true; }
  const done = findBtn('Done');
  if (done) done.click();
  return out;
})();
