# Blogs + News CMS setup (Dev)

## Model

One shared Wix CMS collection for articles. Distinguish with a **`type`** field:

| type value | Where it shows |
|---|---|
| `Blog` | New page `/blogs-html` (`blogs-embed.html`) |
| `News` | Reserved for CMS-driven news later (existing `/newsep` Wix Blog stays live) |

Untyped items are treated as **Blog** on the blogs page so you can migrate gradually.

## Collection fields

Create collection **`Posts`** (aliases tried by Velo: `EpPosts`, `BlogPosts`, `Blogs`, `NewsAndBlogs`):

| Field | Type | Notes |
|---|---|---|
| `title` | Text | Required |
| `slug` | Text | Used for detail URL path |
| `excerpt` | Text | Card summary |
| `body` | Rich Text | Full article (optional for listing) |
| `cover` | Image | Card image |
| `publishDate` | Date | Sort / display |
| **`type`** | Text or Tags | `Blog` or `News` |
| `featured` | Boolean | Optional; featured blogs sort first |
| `link` | URL / Text | Optional absolute override URL |

## Embeds (CDN)

After pushing `_embeds_repo` to GitHub Pages:

- Hero (optional separate HtmlComponent):  
  `https://razag558.github.io/evanspayne-wix-embeds/blogs-hero-embed.html?siteBase=…&v=blogsCms1`
- Listing (main page body):  
  `https://razag558.github.io/evanspayne-wix-embeds/blogs-embed.html?siteBase=…&v=blogsCms1`

Local mirrors:

- `pages/wix-embeds/blogs-hero-embed.html`
- `pages/wix-embeds/blogs-embed.html`
- `_host/` and `_host/_embeds_repo/` copies

## Message bridge

Same pattern as Business Rates case studies:

1. Embed posts `{ type: 'ep-request-posts', contentType: 'blog' }`
2. Page Velo queries CMS, filters `type === Blog` (or empty), then  
   `html.postMessage({ type: 'ep-cms-posts', items, collection, contentType: 'blog' })`

Helper to paste/apply in the Wix Dev editor: `_host/_blogs_cms_velo.js`  
(staging file `public/pages/_blogs-html-cms.js` — rename to the real page id and replace `#COMP_ID`).

## Wix Dev page checklist

1. CMS → create **Posts** (+ `type` field) → add a sample Blog item.
2. Add page **Blogs (HTML)** with URI `blogs-html`.
3. Drop an HtmlComponent; set URL to the CDN `blogs-embed.html` with `siteBase` + `?v=blogsCms1`.
4. Attach page code from `_blogs_cms_velo.js` (set HtmlComponent id).
5. Save / Publish **Dev only** (`an6119.wixsite.com/website`).
6. Optional: second HtmlComponent above the listing with `blogs-hero-embed.html` if you want a split layout like `/newsep`.

## Nav (this pass)

- Header: **News** → `/newsep` (before Contact us)
- Footer: **News** → `/newsep` (after Modern Slavery Act Statement)
- **Blogs** is not in header/footer yet — page only until requested.
