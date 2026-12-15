/**
 * Vercel serverless function: GET /api/business-rates/properties?postcode=
 * Looks up England/Wales premises + rateable values from the public VO find service.
 */
const VO = 'https://www.tax.service.gov.uk';
const UA = 'EvansPayneBusinessRatesCalculator/1.0 (+https://www.evanspayne.com)';

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'public, max-age=300');
}

function normalisePostcode(raw) {
  const x = String(raw || '')
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!/^(GIR0AA|[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2})$/.test(x)) return '';
  return `${x.slice(0, -3)} ${x.slice(-3)}`;
}

function cookieFromResponse(res) {
  if (typeof res.headers.getSetCookie === 'function') {
    const list = res.headers.getSetCookie();
    if (list && list.length) return list.map((c) => c.split(';')[0].trim()).filter(Boolean).join('; ');
  }
  const raw = res.headers.get('set-cookie');
  if (!raw) return '';
  return String(raw)
    .split(/,(?=[^;]+?=)/)
    .map((c) => c.split(';')[0].trim())
    .filter(Boolean)
    .join('; ');
}

function mergeCookies(a, b) {
  const map = new Map();
  for (const part of `${a};${b}`.split(';')) {
    const p = part.trim();
    if (!p || !p.includes('=')) continue;
    const i = p.indexOf('=');
    map.set(p.slice(0, i), p.slice(i + 1));
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function regionFromAddress(address, postcode) {
  const a = String(address || '').toUpperCase();
  const pc = String(postcode || '').toUpperCase().replace(/\s+/g, '');
  if (pc.startsWith('BT')) return 'ni';
  if (/^(CF|LL|LD|NP|SA|SY)\d/.test(pc) || a.includes('WALES')) return 'wales';
  if (a.includes('CITY OF LONDON')) return 'city';
  if (a.includes(', LONDON') || /^(E|EC|N|NW|SE|SW|W|WC)\d/.test(pc)) return 'london';
  return 'england';
}

function parseSearchResults(html) {
  const out = [];
  const seen = new Set();
  const re =
    /<a[^>]*href="([^"]*?\/business-rates-find\/valuations\/start\/(\d+))"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(String(html || '')))) {
    const uarn = m[2];
    if (seen.has(uarn)) continue;
    seen.add(uarn);
    const address = decodeHtml(m[3]);
    if (!address || address.length < 5) continue;
    if (/skip to|sign in|register|back|search again/i.test(address)) continue;
    out.push({ uarn, href: m[1], address });
  }
  return out;
}

function parseRateableValue(html) {
  const patterns = [
    /govuk-heading-xl[^>]*>\s*£([\d,]+)/i,
    /Current\s+1 April 2026[\s\S]{0,240}?£([\d,]+)/i,
    /This is the rateable value[\s\S]{0,80}?£([\d,]+)/i,
  ];
  for (const re of patterns) {
    const m = String(html || '').match(re);
    if (!m) continue;
    const n = Number(String(m[1]).replace(/,/g, ''));
    if (Number.isInteger(n) && n >= 0 && n <= 1e9) return n;
  }
  return null;
}

async function fetchText(url, opts = {}) {
  const headers = Object.assign({ 'User-Agent': UA, Accept: 'text/html' }, opts.headers || {});
  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers,
    body: opts.body,
    redirect: 'follow',
  });
  return { res, text: await res.text(), cookie: cookieFromResponse(res) };
}

async function lookup(postcode, regionHint) {
  const start = await fetchText(`${VO}/business-rates-find/search`);
  const csrf = (start.text.match(/name="csrfToken"\s+value="([^"]+)"/) || [])[1];
  if (!csrf) throw new Error('Could not start Valuation Office search.');
  let cookie = start.cookie;

  const body = new URLSearchParams({
    csrfToken: csrf,
    searchBy: 'Postcode',
    postCodeQuery: postcode,
    streetQuery: '',
    townQuery: '',
    primaryCriteria: 'ADDRESS',
    number: '',
    street: '',
    town: '',
    postCode: '',
    baRef: '',
    billingAuthority: 'Any',
    specialCategoryCode: 'Any',
    descriptionCode: 'Any',
    from: '',
    to: '',
  });

  const posted = await fetchText(`${VO}/business-rates-find/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: cookie,
      Origin: VO,
      Referer: `${VO}/business-rates-find/search`,
    },
    body: body.toString(),
  });
  cookie = mergeCookies(cookie, posted.cookie);

  const list = parseSearchResults(posted.text).slice(0, 40);
  const values = await Promise.all(
    list.map(async (p) => {
      try {
        const page = await fetchText(`${VO}/business-rates-find/valuations/start/${p.uarn}`);
        return parseRateableValue(page.text);
      } catch (e) {
        return null;
      }
    })
  );

  const properties = [];
  for (let i = 0; i < list.length; i++) {
    const rv = values[i];
    if (!Number.isInteger(rv)) continue;
    properties.push({
      address: list[i].address,
      uarn: list[i].uarn,
      rateable_value: rv,
      region: regionHint || regionFromAddress(list[i].address, postcode),
    });
  }

  return {
    source: 'Valuation Office rating list (public find service)',
    as_of: new Date().toISOString().slice(0, 10),
    postcode,
    count: properties.length,
    properties,
  };
}

module.exports = async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== 'GET') {
    res.statusCode = 405;
    return res.end(JSON.stringify({ error: 'Method not allowed' }));
  }
  try {
    const postcode = normalisePostcode(req.query && req.query.postcode);
    if (!postcode) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ error: 'Enter a full valid UK postcode.' }));
    }
    const region = String((req.query && req.query.region) || '');
    const hint = ['england', 'london', 'city', 'wales'].includes(region) ? region : '';
    const data = await lookup(postcode, hint);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify(data));
  } catch (e) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: String((e && e.message) || e) }));
  }
};
