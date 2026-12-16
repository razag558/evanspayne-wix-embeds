(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ds = document.getElementById('preview').contentWindow.documentServices;
  if (!ds) return { err: 'no-ds' };
  const meta = ds.generalInfo.getMetaSiteId();
  if (meta === '4d537335-da8f-4af8-b2e6-f5ac6a6c8d3b') return { err: 'production' };
  const fs = ds.wixCode.fileSystem;
  const wait = () => new Promise((r) => ds.waitForChangesApplied(r));
  const D = (id) => ({ id, type: 'DESKTOP' });
  const out = { meta, pageId: 'spi9e', compId: 'comp-mxppn920' };

  const PAGE = `import wixData from 'wix-data';

const HTML_ID = '#comp-mxppn920';
const COLLECTION_NAMES = [
  'Blog/Posts',
  'Posts',
  'EpPosts',
  'BlogPosts',
  'Blogs',
  'NewsAndBlogs'
];

const TYPE_FIELD_CANDIDATES = ['type', 'postType', 'category', 'contentType'];

$w.onReady(async function () {
  const html = $w(HTML_ID);
  if (!html || !html.postMessage) return;

  function pickType(item) {
    for (let i = 0; i < TYPE_FIELD_CANDIDATES.length; i++) {
      const key = TYPE_FIELD_CANDIDATES[i];
      if (item && item[key] != null && String(item[key]).trim()) return String(item[key]).trim();
    }
    return '';
  }

  function matchesBlog(item, collection) {
    // Native Wix Blog feed → show on blogs page
    if (collection === 'Blog/Posts') return true;
    const t = pickType(item).toLowerCase();
    if (!t) return true;
    return t === 'blog' || t === 'blogs';
  }

  function normalizeItem(raw, collection) {
    if (!raw || typeof raw !== 'object') return raw;
    const cover =
      raw.cover ||
      raw.coverImage ||
      (raw.coverMedia && (raw.coverMedia.image || raw.coverMedia.url)) ||
      raw.image ||
      raw.photo ||
      '';
    const slug = raw.slug || raw.postPageUrl || raw.url || '';
    let link = raw.link || raw.url || raw.href || '';
    if (!link && slug && collection === 'Blog/Posts') {
      link = '/single-post/' + String(slug).replace(/^\\/+/, '');
    }
    return Object.assign({}, raw, {
      title: raw.title || raw.name || '',
      excerpt: raw.excerpt || raw.plainContent || raw.subtitle || raw.description || '',
      cover: cover,
      image: cover,
      publishDate: raw.publishDate || raw.firstPublishedDate || raw.lastPublishedDate || raw._createdDate,
      slug: slug,
      link: link,
      type: pickType(raw) || (collection === 'Blog/Posts' ? 'Blog' : '')
    });
  }

  async function loadPosts() {
    let lastErr = null;
    for (let i = 0; i < COLLECTION_NAMES.length; i++) {
      const name = COLLECTION_NAMES[i];
      try {
        let query = wixData.query(name).limit(50);
        try {
          if (name === 'Blog/Posts') query = query.descending('firstPublishedDate');
          else query = query.descending('publishDate');
        } catch (e) {}
        const res = await query.find();
        const all = (res && res.items) || [];
        const items = all.filter((it) => matchesBlog(it, name)).map((it) => normalizeItem(it, name));
        if (!items.length && name !== 'Blog/Posts') {
          // keep searching CMS aliases if empty
          continue;
        }
        html.postMessage({
          type: 'ep-cms-posts',
          items,
          collection: name,
          contentType: 'blog',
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
      contentType: 'blog',
      error: String(lastErr && (lastErr.message || lastErr))
    });
    return [];
  }

  try {
    if (html.onMessage) {
      html.onMessage((event) => {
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

  async function write(path, content) {
    const desc = await Promise.resolve(fs.getVirtualDescriptor(path));
    await Promise.resolve(fs.writeFile(desc, content));
  }

  await write('public/pages/spi9e.js', PAGE);
  await Promise.resolve(fs.flush());
  out.wrote = 'public/pages/spi9e.js';

  // Bump blogs embed cache
  try {
    await Promise.resolve(ds.pages.navigateTo('spi9e'));
    await wait();
    await sleep(800);
    const url =
      'https://razag558.github.io/evanspayne-wix-embeds/blogs-embed.html?siteBase=' +
      encodeURIComponent('https://an6119.wixsite.com/website') +
      '&v=blogsCms2';
    ds.components.data.update(D('comp-mxppn920'), {
      sourceType: 'external',
      url,
      html: '',
      allowFullScreen: true,
      freezeFrame: false
    });
    await wait();
    out.afterUrl = (ds.components.data.get(D('comp-mxppn920')) || {}).url;
  } catch (e) {
    out.bumpErr = String(e.message || e);
  }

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
