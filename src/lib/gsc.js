import { getGoogleAccessToken, googleJson } from './google-auth.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export async function exportSearchConsole({
  siteUrl = process.env.GSC_SITE_URL,
  startDate, endDate, dimensions = ['page'], type = 'web',
  credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS,
  rowLimit = 25000, maxRows = 100000, dataState = 'final'
} = {}) {
  if (!siteUrl) throw new Error('Provide siteUrl or set GSC_SITE_URL.');
  if (!ISO_DATE.test(startDate ?? '') || !ISO_DATE.test(endDate ?? '') || startDate > endDate) throw new Error('startDate and endDate must be valid YYYY-MM-DD dates, with startDate <= endDate.');
  const allowedTypes = ['discover','googleNews','news','image','video','web','webMultimodal'];
  if (!allowedTypes.includes(type)) throw new Error(`Unsupported Search Console type: ${type}`);
  const token = await getGoogleAccessToken({ credentialsPath, scopes: ['https://www.googleapis.com/auth/webmasters.readonly'] });
  const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const output = []; let startRow = 0; const pageSize = Math.max(1, Math.min(Number(rowLimit), 25000));
  while (output.length < maxRows) {
    const data = await googleJson(endpoint, token, {
      method: 'POST', body: JSON.stringify({ startDate, endDate, dimensions, type, dataState, rowLimit: Math.min(pageSize, maxRows - output.length), startRow })
    });
    const rows = data.rows ?? [];
    for (const row of rows) {
      const item = { clicks: row.clicks ?? 0, impressions: row.impressions ?? 0, ctr: row.ctr ?? 0, position: row.position ?? 0 };
      (dimensions ?? []).forEach((dimension, index) => { item[dimension] = row.keys?.[index] ?? ''; });
      output.push(item);
    }
    if (rows.length < pageSize) break;
    startRow += rows.length;
  }
  return {
    generatedAt: new Date().toISOString(), source: 'Google Search Console Search Analytics API',
    siteUrl, startDate, endDate, type, dimensions, rowsReturned: output.length,
    rowLimitPerRequest: pageSize, rows: output,
    limitation: 'Search Analytics API returns top rows and is not guaranteed to expose every query/page row. Dates are interpreted by Google in Pacific Time.'
  };
}
