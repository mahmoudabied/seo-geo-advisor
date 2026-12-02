import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, stringifyCsv } from '../src/lib/csv.js';
import { auditKeywordMap } from '../src/lib/keyword-map.js';
import { summarizeGeoVisibility } from '../src/lib/geo.js';
import { analyzeGscOpportunities } from '../src/lib/opportunities.js';
import { assertSafePublicUrl } from '../src/lib/security.js';

test('CSV parser handles quotes, commas, escaped quotes and line breaks', () => {
  const parsed = parseCsv('name,detail\n"Roll, sushi","Line 1\nLine 2"\n"A ""quote""",ok\n');
  assert.equal(parsed[0].name, 'Roll, sushi');
  assert.equal(parsed[0].detail, 'Line 1\nLine 2');
  assert.equal(parsed[1].name, 'A "quote"');
  const csv = stringifyCsv(parsed);
  assert.deepEqual(parseCsv(csv), parsed);
});

test('keyword map flags duplicate primary keywords without calling them proven cannibalization', () => {
  const report = auditKeywordMap([
    { page_url: 'https://example.com/a', primary_keyword: ' Sushi catering ', search_intent: 'commercial' },
    { page_url: 'https://example.com/b', primary_keyword: 'sushi catering', search_intent: 'transactional' }
  ]);
  assert.equal(report.issuesCount, 1);
  assert.equal(report.issues[0].issue, 'primary_keyword_mapped_to_multiple_urls');
  assert.match(report.note, /not proof of keyword cannibalization/i);
});

test('GEO summary keeps brand mentions separate from linked citations', () => {
  const report = summarizeGeoVisibility([
    { engine: 'Example AI', market: 'Canada', language: 'en', brand_mentioned: 'true', brand_linked: 'false', factual_accuracy_1_to_5: '4' },
    { engine: 'Example AI', market: 'Canada', language: 'en', brand_mentioned: 'true', brand_linked: 'true', factual_accuracy_1_to_5: '5' }
  ]);
  assert.equal(report.segments[0].brandMentionRate, 1);
  assert.equal(report.segments[0].brandLinkRate, 0.5);
  assert.equal(report.segments[0].averageFactualAccuracy1to5, 4.5);
});

test('GSC opportunity screening applies a relative position-bucket baseline', () => {
  const rows = [
    { query: 'a', clicks: 10, impressions: 1000, ctr: 0.01, position: 3 },
    { query: 'b', clicks: 100, impressions: 1000, ctr: 0.10, position: 3 },
    { query: 'c', clicks: 100, impressions: 1000, ctr: 0.10, position: 4 },
    { query: 'd', clicks: 100, impressions: 1000, ctr: 0.10, position: 4 },
    { query: 'e', clicks: 110, impressions: 1000, ctr: 0.11, position: 4 }
  ];
  const report = analyzeGscOpportunities(rows, { minBucketSize: 5, minImpressions: 100 });
  assert.equal(report.opportunitiesFound, 1);
  assert.equal(report.opportunities[0].item, 'a');
  assert.match(report.methodNote, /not a Google benchmark/i);
});

test('URL guard rejects localhost and private IPv4 destinations', () => {
  assert.throws(() => assertSafePublicUrl('http://127.0.0.1/admin'), /blocked/i);
  assert.throws(() => assertSafePublicUrl('http://10.0.0.8/'), /blocked/i);
  assert.throws(() => assertSafePublicUrl('http://service.local/'), /blocked/i);
  assert.equal(assertSafePublicUrl('https://example.com').hostname, 'example.com');
});
