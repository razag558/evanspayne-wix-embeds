/**
 * Evans & Payne — Blogs CMS bridge (Wix Dev editor paste / apply helper)
 *
 * Shared CMS collection: Posts (or EpPosts / BlogPosts)
 * Required field: type  (Text or Tags) — values: "Blog" | "News"
 *
 * Recommended fields:
 *   title, slug, excerpt, body (Rich Text), cover (Image),
 *   publishDate (Date), type (Blog|News), featured (Boolean)
 *
 * Page code for /blogs-html — replace COMP_ID with the HtmlComponent id
 * that loads blogs-embed.html.
 *
 * Message contract:
 *   embed  → parent: { type: 'ep-request-posts', contentType: 'blog' }
 *   parent → embed:  { type: 'ep-cms-posts', items, collection, contentType }
 */

(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ds = document.getElementById('preview').contentWindow.documentServices;
  const meta = ds.generalInfo.getMetaSiteId();
  if (meta === '4d537335-da8f-4af8-b2e6-f5ac6a6c8d3b') return { err: 'production' };
  const fs = ds.wixCode.fileSystem;
  const out = { meta };

  // Prefer real collection name once created in CMS; keep aliases for discovery.
  const PAGE = `import wixData from 'wix-data';

const COLLECTION_NAMES = [
  'Posts',
  'EpPosts',
  'BlogPosts',
  'Blogs',
  'NewsAndBlogs'
];

const TYPE_FIELD_CANDIDATES = ['type', 'postType', 'category', 'contentType'];

$w.onReady(async function () {
  // TODO: set to the HtmlComponent id on /blogs-html that loads blogs-embed.html
  const html = $w('#COMP_ID');
  if (!html || !html.postMessage) return;

  function pickType(item) {
    for (let i = 0; i < TYPE_FIELD_CANDIDATES.length; i++) {
      const key = TYPE_FIELD_CANDIDATES[i];
      if (item && item[key] != null && String(item[key]).trim()) return String(item[key]).trim();
    }
    return '';
  }

  function matchesBlog(item) {
    const t = pickType(item).toLowerCase();
    // Untyped items default to Blog so the new blogs page can be populated first.
    if (!t) return true;
    return t === 'blog' || t === 'blogs';
  }

  async function loadPosts() {
    let lastErr = null;
    for (let i = 0; i < COLLECTION_NAMES.length; i++) {
      try {
        let query = wixData.query(COLLECTION_NAMES[i]).limit(100);
        // Prefer newest first when publishDate exists; ignore sort errors.
        try { query = query.descending('publishDate'); } catch (e) {}
        const res = await query.find();
        const all = (res && res.items) || [];
        const items = all.filter(matchesBlog);
        html.postMessage({
          type: 'ep-cms-posts',
          items,
          collection: COLLECTION_NAMES[i],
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

  // Write to a staging path; rename to public/pages/<blogs-page-id>.js after page exists.
  await write('public/pages/_blogs-html-cms.js', PAGE);
  await Promise.resolve(fs.flush());

  out.wrote = 'public/pages/_blogs-html-cms.js';
  out.note = 'Replace COMP_ID, move file to public/pages/<pageId>.js, bump blogs-embed.html?v=, Save/Publish Dev.';
  return out;
})();
