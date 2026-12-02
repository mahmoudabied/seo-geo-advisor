#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import {
  runSiteAudit, runPageSpeedAudit, exportSearchConsole, runGa4OrganicReport,
  auditKeywordMap, summarizeGeoVisibility, analyzeGscOpportunities, normalizeAiSearchRows,
  loadCsvFile, saveJsonReport, saveCsvReport, defaultReportPath
} from './index.js';
import { packageName, packageVersion } from './lib/package-info.js';

const help = `SEO & GEO Advisor (${packageName}) v${packageVersion}

Usage (also available as "seo-geo-advisor" and "npx seo-geo-advisor"):
  seo-geo audit <url> [--max-pages 100] [--delay-ms 800] [--out report.json]
  seo-geo pagespeed <url> [--strategy mobile|desktop] [--crux]
  seo-geo gsc-export --site-url <property> --start-date YYYY-MM-DD --end-date YYYY-MM-DD [--dimensions page,query]
  seo-geo ga4-report --property-id <id> [--start-date 28daysAgo] [--end-date yesterday]
  seo-geo keyword-map-audit <file.csv>
  seo-geo geo-report <observations.csv>
  seo-geo gsc-opportunities <gsc-export.csv>
  seo-geo ai-report-import <google-ai-report-export.csv>
  seo-geo skill                  Print the bundled SKILL.md
  seo-geo mcp                    Start the MCP server on stdio
  seo-geo --version

Environment variables:
  GOOGLE_APPLICATION_CREDENTIALS  Service-account JSON key file path
  GSC_SITE_URL                    Search Console property, e.g. sc-domain:example.com
  GA4_PROPERTY_ID                 Numeric Google Analytics 4 property ID
  PAGESPEED_API_KEY               Optional PageSpeed Insights API key
  CRUX_API_KEY                    Optional Chrome UX Report API key

Examples:
  seo-geo audit https://example.com --max-pages 80 --delay-ms 800
  seo-geo gsc-export --site-url sc-domain:example.com --start-date 2026-11-01 --end-date 2026-11-30 --dimensions page,query
  seo-geo mcp
`;

function parseArgs(argv) {
  const positional = [], flags = {};
  for (let i = 0; i < argv.length; i++) {
    const item = argv[i];
    if (!item.startsWith('--')) { positional.push(item); continue; }
    const [key, inline] = item.slice(2).split('=', 2);
    if (inline !== undefined) flags[key] = inline;
    else if (argv[i + 1] && !argv[i + 1].startsWith('--')) flags[key] = argv[++i];
    else flags[key] = true;
  }
  return { positional, flags };
}
const write = async (data, prefix, out) => {
  const path = await saveJsonReport(data, out || defaultReportPath(prefix));
  console.log(JSON.stringify({ saved: path, summary: data.summary ?? data }, null, 2));
};
const [command, ...argv] = process.argv.slice(2);

try {
  if (!command || ['--help','-h','help'].includes(command)) { console.log(help); process.exit(0); }
  if (['--version','-v','version'].includes(command)) { console.log(packageVersion); process.exit(0); }
  if (command === 'skill') { console.log(await readFile(new URL('../SKILL.md', import.meta.url), 'utf8')); process.exit(0); }
  if (command === 'mcp') { const { startSeoGeoMcpServer } = await import('./mcp-stdio.js'); await startSeoGeoMcpServer(); }
  else {
    const { positional, flags } = parseArgs(argv);
    if (command === 'audit') {
      if (!positional[0]) throw new Error('Missing URL.');
      const result = await runSiteAudit(positional[0], { maxPages: Number(flags['max-pages'] ?? 100), delayMs: Number(flags['delay-ms'] ?? 800) });
      await write(result, 'site_audit', flags.out);
    } else if (command === 'pagespeed') {
      if (!positional[0]) throw new Error('Missing URL.');
      const result = await runPageSpeedAudit({ url: positional[0], strategy: flags.strategy ?? 'mobile', includeCrux: Boolean(flags.crux) });
      await write(result, 'pagespeed', flags.out);
    } else if (command === 'gsc-export') {
      const result = await exportSearchConsole({ siteUrl: flags['site-url'], startDate: flags['start-date'], endDate: flags['end-date'], dimensions: String(flags.dimensions ?? 'page').split(',').map(s => s.trim()).filter(Boolean), type: flags.type ?? 'web', maxRows: Number(flags['max-rows'] ?? 100000) });
      await write(result, 'gsc_export', flags.out);
      if (!flags.out) await saveCsvReport(result.rows, defaultReportPath('gsc_export','csv'));
    } else if (command === 'ga4-report') {
      const result = await runGa4OrganicReport({ propertyId: flags['property-id'], startDate: flags['start-date'], endDate: flags['end-date'] });
      await write(result, 'ga4_organic_report', flags.out);
      if (!flags.out) await saveCsvReport(result.rows, defaultReportPath('ga4_organic','csv'));
    } else if (command === 'keyword-map-audit') {
      if (!positional[0]) throw new Error('Missing CSV file.');
      const rows = await loadCsvFile(positional[0]); const result = auditKeywordMap(rows); await write(result, 'keyword_map_audit', flags.out);
      if (!flags.out) await saveCsvReport(result.issues, defaultReportPath('keyword_map_issues','csv'));
    } else if (command === 'geo-report') {
      if (!positional[0]) throw new Error('Missing CSV file.');
      const result = summarizeGeoVisibility(await loadCsvFile(positional[0])); await write(result, 'geo_visibility', flags.out);
    } else if (command === 'gsc-opportunities') {
      if (!positional[0]) throw new Error('Missing CSV file.');
      const result = analyzeGscOpportunities(await loadCsvFile(positional[0]), { minImpressions: flags['min-impressions'], minPosition: flags['min-position'], maxPosition: flags['max-position'] });
      await write(result, 'gsc_opportunities', flags.out);
      if (!flags.out) await saveCsvReport(result.opportunities, defaultReportPath('gsc_opportunities','csv'));
    } else if (command === 'ai-report-import') {
      if (!positional[0]) throw new Error('Missing CSV file.');
      const result = normalizeAiSearchRows(await loadCsvFile(positional[0])); await write(result, 'gsc_ai_report_import', flags.out);
    } else throw new Error(`Unknown command: ${command}\n\n${help}`);
  }
} catch (error) {
  console.error(`Error: ${error?.message ?? error}`); process.exitCode = 1;
}
