const VO = 'https://www.tax.service.gov.uk';
const UA = 'EvansPayneBusinessRatesCalculator/1.0 (+https://www.evanspayne.com)';

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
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

module.exports = async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  try {
    const uarn = String((req.query && req.query.uarn) || '').replace(/\D/g, '');
    if (!uarn) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ error: 'Missing uarn.' }));
    }
    const page = await fetch(`${VO}/business-rates-find/valuations/start/${uarn}`, {
      headers: { 'User-Agent': UA, Accept: 'text/html' },
    });
    const html = await page.text();
    const rateable_value = parseRateableValue(html);
    if (!Number.isInteger(rateable_value)) {
      res.statusCode = 404;
      return res.end(JSON.stringify({ error: 'Rateable value not found.', uarn }));
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(
      JSON.stringify({
        source: 'Valuation Office rating list (public find service)',
        uarn,
        rateable_value,
      })
    );
  } catch (e) {
    res.statusCode = 502;
    return res.end(JSON.stringify({ error: String((e && e.message) || e) }));
  }
};
