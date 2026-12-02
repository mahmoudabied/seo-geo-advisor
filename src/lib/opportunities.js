const num = value => {
  const n = Number(String(value ?? '').replaceAll(',', '').replace('%', '').trim());
  return Number.isFinite(n) ? n : 0;
};
const median = values => {
  const sorted = [...values].sort((a,b) => a-b);
  if (!sorted.length) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

export function analyzeGscOpportunities(rows = [], options = {}) {
  const minImpressions = Number(options.minImpressions ?? 100);
  const minPosition = Number(options.minPosition ?? 2);
  const maxPosition = Number(options.maxPosition ?? 20);
  const minBucketSize = Number(options.minBucketSize ?? 5);
  const parsed = rows.map(row => {
    let ctr = num(row.ctr); if (ctr > 1) ctr /= 100;
    return { ...row, _clicks: num(row.clicks), _impressions: num(row.impressions), _ctr: ctr, _position: num(row.position) };
  });
  const buckets = new Map();
  for (const row of parsed) if (row._position > 0) {
    const bucket = Math.floor(row._position / 5);
    buckets.set(bucket, [...(buckets.get(bucket) ?? []), row._ctr]);
  }
  const opportunities = [];
  for (const row of parsed) {
    if (row._impressions < minImpressions || row._position < minPosition || row._position > maxPosition) continue;
    const bucket = buckets.get(Math.floor(row._position / 5)) ?? [];
    if (bucket.length < minBucketSize) continue;
    const bucketMedianCtr = median(bucket);
    if (row._ctr < bucketMedianCtr) opportunities.push({
      item: row.query || row.page || row.keys || '', clicks: row._clicks, impressions: row._impressions,
      ctr: Number(row._ctr.toFixed(4)), position: Number(row._position.toFixed(2)),
      positionBucketMedianCtr: Number(bucketMedianCtr.toFixed(4)),
      reviewReason: 'CTR is below the median for the same five-position bucket in this export. Inspect intent match, snippet, SERP features, brand demand, country/device, and page quality.'
    });
  }
  return {
    generatedAt: new Date().toISOString(), rowsChecked: parsed.length,
    opportunitiesFound: opportunities.length, opportunities,
    methodNote: 'Relative screening heuristic only. The median is calculated from this export and may be biased by sampling, query mix, branded demand, geography, device, and SERP composition. It is not a Google benchmark or causal diagnosis.'
  };
}
