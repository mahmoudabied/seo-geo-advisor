const PSI_ENDPOINT = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';
const CRUX_ENDPOINT = 'https://chromeuxreport.googleapis.com/v1/records:queryRecord';

export async function runPageSpeedAudit({ url, strategy = 'mobile', apiKey = process.env.PAGESPEED_API_KEY, includeCrux = false, cruxApiKey = process.env.CRUX_API_KEY } = {}) {
  try { const parsed = new URL(url); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error(); }
  catch { throw new Error('url must be a valid HTTP or HTTPS URL.'); }
  if (!['mobile', 'desktop'].includes(strategy)) throw new Error('strategy must be mobile or desktop.');
  const requestUrl = new URL(PSI_ENDPOINT);
  requestUrl.searchParams.set('url', url); requestUrl.searchParams.set('strategy', strategy);
  for (const category of ['performance','accessibility','best-practices','seo']) requestUrl.searchParams.append('category', category);
  if (apiKey) requestUrl.searchParams.set('key', apiKey);
  const response = await fetch(requestUrl, { signal: AbortSignal.timeout(120000) });
  if (!response.ok) throw new Error(`PageSpeed Insights API failed (${response.status}): ${(await response.text()).slice(0, 1000)}`);
  const raw = await response.json();
  const lighthouse = raw.lighthouseResult ?? {};
  const categoryScores = Object.fromEntries(Object.entries(lighthouse.categories ?? {}).map(([key, value]) => [key, value.score]));
  const keys = ['first-contentful-paint','largest-contentful-paint','speed-index','total-blocking-time','cumulative-layout-shift','interactive','server-response-time','uses-optimized-images','uses-text-compression','render-blocking-resources','robots-txt','is-crawlable','meta-description','document-title','link-text','image-alt'];
  const labAudits = Object.fromEntries(keys.filter(k => lighthouse.audits?.[k]).map(k => {
    const a = lighthouse.audits[k]; return [k, { title: a.title, score: a.score, displayValue: a.displayValue, numericValue: a.numericValue, details: a.details?.items?.slice(0, 10) ?? [] }];
  }));
  const result = {
    url, finalUrl: lighthouse.finalDisplayedUrl, strategy, fetchedAt: new Date().toISOString(),
    lighthouseVersion: lighthouse.lighthouseVersion, categoryScores0To1: categoryScores, labAudits,
    fieldDataSourceNote: 'Lighthouse results are lab diagnostics. This report does not treat PageSpeed Insights embedded field metrics as authoritative; use the separate CrUX API for field Core Web Vitals.'
  };
  if (includeCrux) {
    if (!cruxApiKey) result.cruxFieldData = { available: false, reason: 'Set CRUX_API_KEY to query the CrUX API.' };
    else {
      const cruxResponse = await fetch(`${CRUX_ENDPOINT}?key=${encodeURIComponent(cruxApiKey)}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url, formFactor: strategy === 'mobile' ? 'PHONE' : 'DESKTOP' }), signal: AbortSignal.timeout(30000)
      });
      if (cruxResponse.status === 404) result.cruxFieldData = { available: false, reason: 'No CrUX record for this URL/form factor.' };
      else if (!cruxResponse.ok) result.cruxFieldData = { available: false, error: `CrUX API failed (${cruxResponse.status}): ${(await cruxResponse.text()).slice(0, 700)}` };
      else {
        const data = await cruxResponse.json();
        const metrics = data.record?.metrics ?? {};
        const wanted = ['largest_contentful_paint','interaction_to_next_paint','cumulative_layout_shift','first_contentful_paint','experimental_time_to_first_byte'];
        result.cruxFieldData = {
          available: true, formFactor: strategy === 'mobile' ? 'PHONE' : 'DESKTOP',
          metrics: Object.fromEntries(wanted.filter(name => metrics[name]).map(name => [name, { p75: metrics[name].percentiles?.p75, histogram: metrics[name].histogram ?? [] }])),
          collectionPeriod: data.record?.collectionPeriod ?? {}
        };
      }
    }
  }
  return result;
}
