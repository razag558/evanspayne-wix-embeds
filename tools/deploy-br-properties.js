(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ds = document.getElementById('preview').contentWindow.documentServices;
  const meta = ds.generalInfo.getMetaSiteId();
  if (meta === '4d537335-da8f-4af8-b2e6-f5ac6a6c8d3b') return { err: 'production' };
  const fs = ds.wixCode.fileSystem;

  const HTTP = `import {ok, badRequest, serverError, response} from 'wix-http-functions';
import {fetch} from 'wix-fetch';
import wixData from 'wix-data';

const VO = 'https://www.tax.service.gov.uk';
const UA = 'EvansPayneBusinessRatesCalculator/1.0 (+https://www.evanspayne.com)';
const CORS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=300'
};

const CASE_NAMES = [
  'ValuationTribualCases',
  'ValuationTribunalCases',
  'Valuation Tribual Cases',
  'valuationTribualCases',
  'Stores/ValuationTribualCases',
  'dataItem-jfweddwd-1619444667226'
];

function jsonOk(body){ return ok({ headers: CORS, body }); }
function jsonBad(body){ return badRequest({ headers: CORS, body }); }
function jsonErr(body){ return serverError({ headers: CORS, body }); }

export function options_cases(request){ return response({ status: 204, headers: CORS }); }
export function options_businessRatesProperties(request){ return response({ status: 204, headers: CORS }); }
export function options_businessRatesValuation(request){ return response({ status: 204, headers: CORS }); }

export async function get_cases(request) {
  try {
    let items = [];
    let used = null;
    const errors = [];
    for (let i = 0; i < CASE_NAMES.length; i++) {
      try {
        const res = await wixData.query(CASE_NAMES[i]).limit(100).find();
        items = (res && res.items) || [];
        used = CASE_NAMES[i];
        break;
      } catch (e) {
        errors.push({ name: CASE_NAMES[i], error: String(e && (e.message || e)) });
      }
    }
    return jsonOk({ collection: used, count: items.length, items, errors: used ? undefined : errors });
  } catch (e) {
    return jsonErr({ error: String(e && (e.message || e)) });
  }
}

function normalisePostcode(raw){
  const x = String(raw || '').toUpperCase().replace(/\\s+/g, '');
  if (!/^(GIR0AA|[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2})$/.test(x)) return '';
  return x.slice(0, -3) + ' ' + x.slice(-3);
}

function cookieFromHeaders(headers){
  try {
    if (headers && typeof headers.getSetCookie === 'function') {
      const list = headers.getSetCookie();
      if (list && list.length) return list.map(function(c){ return String(c).split(';')[0].trim(); }).filter(Boolean).join('; ');
    }
  } catch (e) {}
  try {
    const raw = headers && headers.get && headers.get('set-cookie');
    if (!raw) return '';
    return String(raw).split(/,(?=[^;]+?=)/).map(function(c){ return c.split(';')[0].trim(); }).filter(Boolean).join('; ');
  } catch (e) { return ''; }
}

function mergeCookies(a, b){
  const map = {};
  String(a + ';' + b).split(';').forEach(function(part){
    const p = part.trim();
    if (!p || p.indexOf('=') < 0) return;
    const i = p.indexOf('=');
    map[p.slice(0, i)] = p.slice(i + 1);
  });
  return Object.keys(map).map(function(k){ return k + '=' + map[k]; }).join('; ');
}

function regionFromAddress(address, postcode){
  const a = String(address || '').toUpperCase();
  const pc = String(postcode || '').toUpperCase().replace(/\\s+/g, '');
  if (pc.indexOf('BT') === 0) return 'ni';
  if (/^(CF|LL|LD|NP|SA|SY)\\d/.test(pc) || a.indexOf('WALES') >= 0) return 'wales';
  if (a.indexOf('CITY OF LONDON') >= 0) return 'city';
  if (/, LONDON\\b/.test(a) || /^(E|EC|N|NW|SE|SW|W|WC)\\d/.test(pc)) return 'london';
  return 'england';
}

function parseSearchResults(html){
  const out = [];
  const seen = {};
  const re = /href="(\\/business-rates-find\\/valuations\\/start\\/(\\d+))"[^>]*>\\s*([^<]+?)\\s*</gi;
  let m;
  while ((m = re.exec(html))) {
    const uarn = m[2];
    if (seen[uarn]) continue;
    seen[uarn] = 1;
    const address = String(m[3] || '').replace(/&amp;/gi,'&').replace(/&nbsp;/gi,' ').replace(/\\s+/g, ' ').trim();
    if (!address) continue;
    out.push({ uarn: uarn, href: m[1], address: address });
  }
  return out;
}

function parseRateableValue(html){
  const patterns = [
    /govuk-heading-xl[^>]*>\\s*£([\\d,]+)/i,
    /Current\\s+1 April 2026[\\s\\S]{0,240}?£([\\d,]+)/i,
    /This is the rateable value[\\s\\S]{0,80}?£([\\d,]+)/i
  ];
  for (let i = 0; i < patterns.length; i++) {
    const m = String(html || '').match(patterns[i]);
    if (!m) continue;
    const n = Number(String(m[1]).replace(/,/g, ''));
    if (Number.isInteger(n) && n >= 0 && n <= 1e9) return n;
  }
  return null;
}

async function fetchHtml(url, opts){
  opts = opts || {};
  const headers = Object.assign({ 'User-Agent': UA, Accept: 'text/html' }, opts.headers || {});
  const res = await fetch(url, { method: opts.method || 'GET', headers: headers, body: opts.body });
  const text = await res.text();
  return { ok: res.ok, status: res.status, text: text, cookie: cookieFromHeaders(res.headers) };
}

async function fetchRateableValue(uarn){
  const id = String(uarn || '').replace(/\\D/g, '');
  if (!id) return null;
  const page = await fetchHtml(VO + '/business-rates-find/valuations/start/' + id);
  return parseRateableValue(page.text);
}

async function lookupByPostcode(postcode, regionHint){
  const start = await fetchHtml(VO + '/business-rates-find/search');
  const csrfMatch = start.text.match(/name="csrfToken"\\s+value="([^"]+)"/);
  if (!csrfMatch) throw new Error('Could not start Valuation Office search.');
  let cookie = start.cookie || '';

  const body =
    'csrfToken=' + encodeURIComponent(csrfMatch[1]) +
    '&searchBy=Postcode' +
    '&postCodeQuery=' + encodeURIComponent(postcode) +
    '&streetQuery=&townQuery=&primaryCriteria=ADDRESS&number=&street=&town=&postCode=&baRef=' +
    '&billingAuthority=Any&specialCategoryCode=Any&descriptionCode=Any&from=&to=';

  const posted = await fetchHtml(VO + '/business-rates-find/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: cookie,
      Origin: VO,
      Referer: VO + '/business-rates-find/search'
    },
    body: body
  });
  cookie = mergeCookies(cookie, posted.cookie || '');

  const list = parseSearchResults(posted.text).slice(0, 40);
  const values = await Promise.all(list.map(function(p){
    return fetchRateableValue(p.uarn).catch(function(){ return null; });
  }));

  const properties = [];
  for (let i = 0; i < list.length; i++) {
    const rv = values[i];
    if (!Number.isInteger(rv)) continue;
    const region = regionHint || regionFromAddress(list[i].address, postcode);
    properties.push({
      address: list[i].address,
      uarn: list[i].uarn,
      rateable_value: rv,
      region: region
    });
  }

  return {
    source: 'Valuation Office rating list (public find service)',
    as_of: new Date().toISOString().slice(0, 10),
    postcode: postcode,
    count: properties.length,
    properties: properties
  };
}

export async function get_businessRatesProperties(request) {
  try {
    const q = (request && request.query) || {};
    const postcode = normalisePostcode(q.postcode || '');
    if (!postcode) return jsonBad({ error: 'Enter a full valid UK postcode.' });
    const region = String(q.region || '');
    const hint = ['england','london','city','wales'].indexOf(region) >= 0 ? region : '';
    const data = await lookupByPostcode(postcode, hint);
    return jsonOk(data);
  } catch (e) {
    return jsonErr({ error: String(e && (e.message || e)) });
  }
}

export async function get_businessRatesValuation(request) {
  try {
    const q = (request && request.query) || {};
    const uarn = String(q.uarn || '').replace(/\\D/g, '');
    if (!uarn) return jsonBad({ error: 'Missing uarn.' });
    const rateable_value = await fetchRateableValue(uarn);
    if (!Number.isInteger(rateable_value)) return jsonBad({ error: 'Rateable value not found.', uarn: uarn });
    return jsonOk({
      source: 'Valuation Office rating list (public find service)',
      uarn: uarn,
      rateable_value: rateable_value
    });
  } catch (e) {
    return jsonErr({ error: String(e && (e.message || e)) });
  }
}
`;

  const desc = await Promise.resolve(fs.getVirtualDescriptor('backend/http-functions.js'));
  await Promise.resolve(fs.writeFile(desc, HTTP));
  await Promise.resolve(fs.flush());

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
  const now = findBtn('Publish Now');
  if (now) {
    now.click();
    await sleep(14000);
  }
  const done = findBtn('Done');
  if (done) done.click();
  return { meta, saved: !!save, publishNow: !!now, done: !!done, bytes: HTTP.length };
})();
