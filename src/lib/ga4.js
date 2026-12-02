import { getGoogleAccessToken, googleJson } from './google-auth.js';

export async function runGa4OrganicReport({
  propertyId = process.env.GA4_PROPERTY_ID,
  startDate = '28daysAgo', endDate = 'yesterday',
  credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
} = {}) {
  if (!/^\d+$/.test(String(propertyId ?? ''))) throw new Error('Provide a numeric GA4 propertyId or set GA4_PROPERTY_ID.');
  const token = await getGoogleAccessToken({ credentialsPath, scopes: ['https://www.googleapis.com/auth/analytics.readonly'] });
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`;
  const payload = {
    dateRanges: [{ startDate, endDate }],
    dimensions: [{ name: 'landingPagePlusQueryString' }],
    metrics: [
      { name: 'sessions' }, { name: 'engagedSessions' }, { name: 'engagementRate' },
      { name: 'keyEvents' }, { name: 'totalRevenue' }
    ],
    dimensionFilter: {
      filter: { fieldName: 'sessionDefaultChannelGroup', stringFilter: { matchType: 'EXACT', value: 'Organic Search' } }
    },
    limit: '100000'
  };
  const response = await googleJson(url, token, { method: 'POST', body: JSON.stringify(payload) });
  const rows = (response.rows ?? []).map(row => ({
    landingPage: row.dimensionValues?.[0]?.value ?? '',
    sessions: Number(row.metricValues?.[0]?.value ?? 0),
    engagedSessions: Number(row.metricValues?.[1]?.value ?? 0),
    engagementRate: Number(row.metricValues?.[2]?.value ?? 0),
    keyEvents: Number(row.metricValues?.[3]?.value ?? 0),
    totalRevenue: Number(row.metricValues?.[4]?.value ?? 0)
  }));
  return {
    generatedAt: new Date().toISOString(), source: 'Google Analytics Data API', propertyId: String(propertyId),
    startDate, endDate, channelFilter: 'Organic Search', rowsReturned: rows.length, rows,
    note: 'GA4 sessions are not equivalent to Search Console clicks. Key events (formerly "conversions") and revenue depend on event configuration, attribution, consent, and reporting identity.'
  };
}
