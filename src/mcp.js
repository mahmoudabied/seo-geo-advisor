import { timingSafeEqual } from 'node:crypto';
import { McpServer, createMcpHandler, hostHeaderValidationResponse, originValidationResponse, localhostAllowedHostnames, localhostAllowedOrigins } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { skillText } from './lib/skill.js';
import { packageName, packageVersion } from './lib/package-info.js';
import {
  runSiteAudit, runPageSpeedAudit, exportSearchConsole, runGa4OrganicReport,
  auditKeywordMap, summarizeGeoVisibility, analyzeGscOpportunities, normalizeAiSearchRows
} from './index.js';

const jsonText = value => JSON.stringify(value, null, 2);
const textResult = value => ({ content: [{ type: 'text', text: jsonText(value) }] });

export function createSeoGeoMcpServer() {
  const server = new McpServer({ name: packageName, version: packageVersion });

  server.registerTool('site_audit', {
    title: 'Technical SEO website audit',
    description: 'Run a conservative, robots.txt-aware HTML crawl for technical SEO issues. Read-only; same-host only; blocks private/internal network targets. Requires authorization to crawl the site.',
    inputSchema: z.object({ url: z.string().url(), maxPages: z.number().int().min(1).max(500).default(100), delayMs: z.number().int().min(250).max(10000).default(800) })
  }, async ({ url, maxPages, delayMs }) => textResult(await runSiteAudit(url, { maxPages, delayMs })));

  server.registerTool('pagespeed_audit', {
    title: 'PageSpeed and Core Web Vitals audit',
    description: 'Get Lighthouse lab diagnostics from PageSpeed Insights and optionally separate CrUX field metrics. API keys are read from environment variables, never supplied by the model.',
    inputSchema: z.object({ url: z.string().url(), strategy: z.enum(['mobile','desktop']).default('mobile'), includeCrux: z.boolean().default(false) })
  }, async ({ url, strategy, includeCrux }) => textResult(await runPageSpeedAudit({ url, strategy, includeCrux })));

  server.registerTool('gsc_export', {
    title: 'Google Search Console performance export',
    description: 'Query the official Search Console Search Analytics API using GOOGLE_APPLICATION_CREDENTIALS and GSC_SITE_URL environment variables. Results are top rows, not a guaranteed complete inventory.',
    inputSchema: z.object({ siteUrl: z.string().optional(), startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dimensions: z.array(z.enum(['date','query','page','country','device','searchAppearance','hour','brandedClassification'])).default(['page']), type: z.enum(['discover','googleNews','news','image','video','web','webMultimodal']).default('web'), rowLimit: z.number().int().min(1).max(25000).default(10000) })
  }, async args => textResult(await exportSearchConsole({ ...args, maxRows: args.rowLimit })));

  server.registerTool('ga4_organic_report', {
    title: 'GA4 organic search report',
    description: 'Query organic-search landing page sessions, engaged sessions, engagement rate, key events and revenue from the GA4 Data API. Uses service-account credentials from environment variables.',
    inputSchema: z.object({ propertyId: z.string().regex(/^\d+$/).optional(), startDate: z.string().default('28daysAgo'), endDate: z.string().default('yesterday') })
  }, async args => textResult(await runGa4OrganicReport(args)));

  server.registerTool('keyword_map_audit', {
    title: 'Keyword-to-page mapping QA',
    description: 'Check an array of keyword map rows for missing required fields, duplicated primary keyword mappings and mapping consistency. Duplicates are review flags, not proof of cannibalization.',
    inputSchema: z.object({ rows: z.array(z.record(z.string(), z.unknown())).max(10000) })
  }, async ({ rows }) => textResult(auditKeywordMap(rows)));

  server.registerTool('geo_visibility_summary', {
    title: 'GEO visibility measurement summary',
    description: 'Summarize user-supplied AI-search observations by engine, market and language. Separates brand mentions from citations; does not scrape private AI interfaces or claim global rankings.',
    inputSchema: z.object({ observations: z.array(z.record(z.string(), z.unknown())).max(20000) })
  }, async ({ observations }) => textResult(summarizeGeoVisibility(observations)));

  server.registerTool('gsc_opportunity_analysis', {
    title: 'Search Console opportunity screening',
    description: 'Find query/page rows with high impressions and CTR below the supplied export median for the same five-position bucket. Screening heuristic only, not a universal CTR target.',
    inputSchema: z.object({ rows: z.array(z.record(z.string(), z.unknown())).max(100000), minImpressions: z.number().min(0).default(100), minPosition: z.number().min(0).default(2), maxPosition: z.number().min(0).default(20), minBucketSize: z.number().int().min(1).default(5) })
  }, async ({ rows, ...options }) => textResult(analyzeGscOpportunities(rows, options)));

  server.registerTool('gsc_ai_report_normalize', {
    title: 'Normalize exported Google AI Search report',
    description: 'Normalize a CSV-derived array of user-exported AI Search Console report rows. Does not call undocumented endpoints and preserves a caveat that report availability varies.',
    inputSchema: z.object({ rows: z.array(z.record(z.string(), z.unknown())).max(100000), mapping: z.record(z.string(), z.string()).optional() })
  }, async ({ rows, mapping }) => textResult(normalizeAiSearchRows(rows, mapping)));

  server.registerResource('seo-geo-skill', 'seo-geo://skill/SKILL.md', {
    title: 'SEO & GEO Advisor operating skill', mimeType: 'text/markdown', description: 'The agent operating instructions and quality standards.'
  }, async uri => ({ contents: [{ uri: uri.href, text: skillText }] }));

  return server;
}

/** Create an HTTP MCP handler for fetch-native hosts (Workers, Deno, Bun, Hono).
 * Authentication must be enforced by the hosting platform before this handler.
 */
export function createSeoGeoMcpHttpHandler({
  allowedHostnames = localhostAllowedHostnames(),
  allowedOrigins = localhostAllowedOrigins(),
  bearerToken = process.env.SEO_GEO_MCP_BEARER_TOKEN,
  ...handlerOptions
} = {}) {
  const handler = createMcpHandler(createSeoGeoMcpServer, handlerOptions);
  return {
    async fetch(request) {
      const hostRejection = hostHeaderValidationResponse(request, allowedHostnames);
      if (hostRejection) return hostRejection;
      const originRejection = originValidationResponse(request, allowedOrigins);
      if (originRejection) return originRejection;
      if (!bearerToken || bearerToken.length < 24) {
        return new Response('MCP bearer authentication is not configured. Set SEO_GEO_MCP_BEARER_TOKEN to a random secret of at least 24 characters.', { status: 503 });
      }
      const supplied = request.headers.get('authorization') ?? '';
      const expected = Buffer.from(`Bearer ${bearerToken}`);
      const actual = Buffer.from(supplied);
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        return new Response('Unauthorized', { status: 401, headers: { 'www-authenticate': 'Bearer' } });
      }
      return handler.fetch(request);
    }
  };
}
