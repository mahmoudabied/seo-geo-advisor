const truthy = value => ['1', 'true', 'yes', 'y'].includes(String(value ?? '').trim().toLowerCase());
const validScore = value => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

export function summarizeGeoVisibility(rows = []) {
  const groups = new Map();
  for (const row of rows) {
    const key = [row.engine ?? '', row.market ?? '', row.language ?? ''].join('|');
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const segments = [...groups.entries()].map(([key, group]) => {
    const [engine, market, language] = key.split('|');
    const accuracy = group.map(x => validScore(x.factual_accuracy_1_to_5)).filter(x => x !== null);
    const sentiment = group.map(x => validScore(x.sentiment_1_to_5)).filter(x => x !== null);
    const avg = values => values.length ? Number((values.reduce((a,b) => a+b, 0) / values.length).toFixed(2)) : null;
    return {
      engine, market, language, observations: group.length,
      brandMentionRate: group.length ? group.filter(x => truthy(x.brand_mentioned)).length / group.length : 0,
      brandLinkRate: group.length ? group.filter(x => truthy(x.brand_linked)).length / group.length : 0,
      averageFactualAccuracy1to5: avg(accuracy), averageSentiment1to5: avg(sentiment)
    };
  });
  return {
    generatedAt: new Date().toISOString(), observations: rows.length, segments,
    interpretationWarning: 'These rates describe only the logged prompts, engines, dates, markets, and languages. They are not global AI rankings, share of voice, or a guarantee of future responses.',
    methodNote: 'Keep prompts stable across rounds. Record exact prompt, product, locale, date, answer summary, linked/cited URL, source domains, and factual accuracy. Separate brand mentions from citations.'
  };
}

export function normalizeAiSearchRows(rows, mapping = {}) {
  const fields = {
    page: mapping.page ?? 'Page', clicks: mapping.clicks ?? 'Clicks', impressions: mapping.impressions ?? 'Impressions',
    ctr: mapping.ctr ?? 'CTR', queryGroup: mapping.queryGroup ?? 'Query group', impressionShare: mapping.impressionShare ?? 'Impression share'
  };
  return {
    generatedAt: new Date().toISOString(), sourceColumns: [...new Set(rows.flatMap(r => Object.keys(r)))],
    columnMapping: fields, rowsImported: rows.length,
    rows: rows.map(row => Object.fromEntries(Object.entries(fields).filter(([, col]) => Object.hasOwn(row, col)).map(([key, col]) => [key, row[col]]))),
    limitations: ['This normalizes user-supplied/exported data only; it does not call an undocumented Google AI report endpoint.', 'Preserve the original report type, property, export date, and report date range.']
  };
}
