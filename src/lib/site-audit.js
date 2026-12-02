import * as cheerio from 'cheerio';
import robotsParser from 'robots-parser';
import { safeFetch, assertSafePublicUrl } from './security.js';
import { packageVersion, repositoryUrl } from './package-info.js';

const USER_AGENT = `SEO-GEO-Advisor/${packageVersion} (+${repositoryUrl})`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const normalizeUrl = raw => {
  const u = new URL(raw); u.hash = '';
  if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, '');
  return u.toString();
};
const text = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const wordCount = value => (value.match(/[\p{L}\p{N}]+/gu) ?? []).length;

async function readTextLimited(response, maxBytes = 5_000_000) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = []; let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); throw new Error(`Response exceeded ${maxBytes} byte safety limit.`); }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, total).toString('utf8');
  } finally { reader.releaseLock(); }
}

async function readSitemap(url, seen, userAgent) {
  if (seen.has(url) || seen.size >= 20) return [];
  seen.add(url);
  try {
    const response = await safeFetch(url, { headers: { 'user-agent': userAgent }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) return [];
    const xml = await readTextLimited(response, 2_000_000);
    const $ = cheerio.load(xml, { xmlMode: true });
    const locs = $('loc').map((_, el) => text($(el).text())).get().filter(Boolean);
    const isIndex = $('sitemapindex').length > 0;
    if (isIndex) {
      const out = [];
      for (const loc of locs.slice(0, 20)) out.push(...await readSitemap(new URL(loc, url).toString(), seen, userAgent));
      return out;
    }
    return locs;
  } catch { return []; }
}

async function inspectPage(url, host, userAgent) {
  const started = Date.now();
  const response = await safeFetch(url, {
    headers: { 'user-agent': userAgent, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
    signal: AbortSignal.timeout(25000)
  });
  const responseSeconds = (Date.now() - started) / 1000;
  const contentType = response.headers.get('content-type') ?? '';
  const xRobots = response.headers.get('x-robots-tag') ?? '';
  const finalUrl = response.url || url;
  const finalHost = new URL(finalUrl).hostname.toLowerCase();
  if (finalHost !== host) throw new Error(`Cross-host final URL refused: ${finalUrl}`);
  if (!contentType.toLowerCase().includes('text/html')) {
    return { page: { requestedUrl: url, finalUrl, statusCode: response.status, contentType, responseSeconds, skippedReason: 'Non-HTML response' }, internalLinks: [] };
  }
  const contentLength = Number(response.headers.get('content-length') ?? 0);
  if (contentLength > 5_000_000) {
    await response.body?.cancel();
    return { page: { requestedUrl: url, finalUrl, statusCode: response.status, contentType, responseSeconds, skippedReason: 'HTML response exceeded 5 MB safety limit' }, internalLinks: [] };
  }
  const html = await readTextLimited(response, 5_000_000);
  const $ = cheerio.load(html);
  $('script, style, noscript, template, svg').remove();
  const title = text($('title').first().text());
  const description = text($('meta[name="description" i]').attr('content'));
  const canonical = text($('link[rel~="canonical" i]').first().attr('href'));
  const h1s = $('h1').map((_, el) => text($(el).text())).get().filter(Boolean);
  const h2s = $('h2').map((_, el) => text($(el).text())).get().filter(Boolean);
  const visibleText = text($('body').text());
  const metaRobots = text($('meta[name="robots" i], meta[name="googlebot" i]').map((_, el) => $(el).attr('content')).get().join(' '));
  const noindex = /\bnoindex\b/i.test(`${metaRobots} ${xRobots}`);
  const images = $('img').toArray();
  const imgsMissingAlt = images.filter(el => !String($(el).attr('alt') ?? '').trim()).length;
  const internalLinks = [], externalLinks = [];
  $('a[href]').each((_, el) => {
    const href = text($(el).attr('href'));
    if (!href || /^(#|mailto:|tel:|javascript:|data:)/i.test(href)) return;
    try {
      const absolute = new URL(href, finalUrl);
      if (!['http:', 'https:'].includes(absolute.protocol)) return;
      if (absolute.hostname.toLowerCase() === host) internalLinks.push(normalizeUrl(absolute.toString()));
      else externalLinks.push(absolute.toString());
    } catch { /* malformed href ignored */ }
  });
  const jsonLdTypes = new Set(); let jsonLdErrors = 0, jsonLdBlocks = 0;
  const visitJsonLd = obj => {
    if (Array.isArray(obj)) return obj.forEach(visitJsonLd);
    if (!obj || typeof obj !== 'object') return;
    const types = Array.isArray(obj['@type']) ? obj['@type'] : [obj['@type']];
    for (const type of types) if (type) jsonLdTypes.add(String(type));
    Object.values(obj).forEach(visitJsonLd);
  };
  $('script[type="application/ld+json"]').each((_, el) => {
    jsonLdBlocks++;
    try { visitJsonLd(JSON.parse($(el).contents().text() || $(el).text())); }
    catch { jsonLdErrors++; }
  });
  const hreflangCount = $('link[rel~="alternate"][hreflang]').length;
  return {
    page: {
      requestedUrl: url, finalUrl, statusCode: response.status, contentType, responseSeconds: Number(responseSeconds.toFixed(3)),
      title, titleLength: title.length, metaDescription: description, metaDescriptionLength: description.length,
      canonical, h1Count: h1s.length, h1Text: h1s[0] ?? '', h2Count: h2s.length,
      wordCount: wordCount(visibleText), htmlLang: $('html').attr('lang') ?? '', metaRobots, xRobotsTag: xRobots,
      noindex, viewportPresent: $('meta[name="viewport"]').length > 0, imagesTotal: images.length,
      imagesMissingAlt: imgsMissingAlt, internalLinks: internalLinks.length, externalLinks: externalLinks.length,
      jsonLdBlocks, jsonLdParseErrors: jsonLdErrors, jsonLdTypes: [...jsonLdTypes].sort(), hreflangCount
    }, internalLinks
  };
}

function buildIssues(pages) {
  const issues = [];
  const titles = new Map(), descriptions = new Map();
  for (const page of pages) {
    if (page.skippedReason) continue;
    const add = (severity, code, message) => issues.push({ severity, code, url: page.finalUrl ?? page.requestedUrl, message });
    if (page.statusCode >= 400) add('high', 'http_error', `HTTP ${page.statusCode}`);
    if (!page.title) add('high', 'missing_title', 'Page has no document title.');
    else if (page.titleLength > 60) add('low', 'long_title_review', 'Title exceeds 60 characters; review SERP truncation, not a hard rule.');
    if (!page.metaDescription) add('medium', 'missing_meta_description', 'Page has no meta description.');
    if (page.h1Count === 0) add('medium', 'missing_h1', 'No H1 element found.');
    if (page.h1Count > 1) add('low', 'multiple_h1_review', 'Multiple H1 elements; review semantic structure.');
    if (!page.canonical) add('low', 'missing_canonical_review', 'No canonical link found; confirm whether one is needed.');
    if (page.noindex) add('high', 'noindex_directive', 'A noindex directive is present; confirm this is intentional.');
    if (!page.viewportPresent) add('medium', 'missing_viewport', 'No viewport meta tag found.');
    if (page.imagesMissingAlt) add('medium', 'images_missing_alt', `${page.imagesMissingAlt} of ${page.imagesTotal} images have missing/blank alt attributes.`);
    if (page.jsonLdParseErrors) add('medium', 'jsonld_invalid_json', `${page.jsonLdParseErrors} JSON-LD block(s) contain invalid JSON.`);
    if (page.wordCount < 80) add('low', 'low_text_volume_review', `Only ${page.wordCount} text words detected; assess page purpose and user needs. Not a universal word-count penalty.`);
    const t = page.title.toLowerCase(); if (t) titles.set(t, [...(titles.get(t) ?? []), page.finalUrl]);
    const d = page.metaDescription.toLowerCase(); if (d) descriptions.set(d, [...(descriptions.get(d) ?? []), page.finalUrl]);
  }
  for (const [value, urls] of titles) if (urls.length > 1) issues.push({ severity: 'medium', code: 'duplicate_title', urls, message: `Title is duplicated across ${urls.length} pages: ${value}` });
  for (const [value, urls] of descriptions) if (urls.length > 1) issues.push({ severity: 'low', code: 'duplicate_description', urls, message: `Meta description is duplicated across ${urls.length} pages.` });
  return issues;
}

export async function runSiteAudit(inputUrl, options = {}) {
  const startUrl = assertSafePublicUrl(inputUrl);
  const host = startUrl.hostname.toLowerCase();
  const base = `${startUrl.protocol}//${startUrl.host}`;
  const maxPages = Math.max(1, Math.min(Number(options.maxPages ?? 100), 500));
  const delayMs = Math.max(0, Math.min(Number(options.delayMs ?? 800), 10000));
  const userAgent = options.userAgent ?? USER_AGENT;
  const robotsUrl = new URL('/robots.txt', base).toString();
  let robotsText = '', robotsStatus = null, robots;
  const robotsResponse = await safeFetch(robotsUrl, { headers: { 'user-agent': userAgent }, signal: AbortSignal.timeout(15000) });
  robotsStatus = robotsResponse.status;
  if (robotsResponse.status === 200) {
    robotsText = await robotsResponse.text(); robots = robotsParser(robotsUrl, robotsText);
  } else if ([404, 410].includes(robotsResponse.status)) {
    robots = robotsParser(robotsUrl, 'User-agent: *\nAllow: /');
  } else {
    throw new Error(`robots.txt returned HTTP ${robotsResponse.status}; crawl stopped rather than assuming permission.`);
  }
  const sitemapUrls = [...robotsText.matchAll(/^\s*Sitemap:\s*(\S+)/gim)].map(m => m[1]);
  if (!sitemapUrls.length) sitemapUrls.push(new URL('/sitemap.xml', base).toString());
  const sitemapSeen = new Set(), seeds = [normalizeUrl(startUrl.toString())];
  for (const sitemap of sitemapUrls.slice(0, 10)) {
    for (const item of (await readSitemap(sitemap, sitemapSeen, userAgent)).slice(0, maxPages * 3)) {
      try { const u = new URL(item); if (u.hostname.toLowerCase() === host) seeds.push(normalizeUrl(u.toString())); } catch { /* ignore invalid sitemap URL */ }
    }
  }
  const queue = [...new Set(seeds)].slice(0, maxPages * 3), queued = new Set(queue), visited = new Set(), pages = [], errors = [];
  let skippedByRobots = 0;
  while (queue.length && visited.size < maxPages) {
    const url = queue.shift(); if (visited.has(url)) continue; visited.add(url);
    if (robots.isAllowed(url, userAgent) === false) { skippedByRobots++; continue; }
    try {
      const { page, internalLinks } = await inspectPage(url, host, userAgent); pages.push(page);
      for (const link of internalLinks) {
        if (!queued.has(link) && queue.length + visited.size < maxPages * 4) { queue.push(link); queued.add(link); }
      }
    } catch (error) { errors.push({ url, error: error?.message ?? String(error) }); }
    if (delayMs && queue.length) await sleep(delayMs);
  }
  const issues = buildIssues(pages);
  return {
    generatedAt: new Date().toISOString(), startUrl: startUrl.toString(), host, robots: { url: robotsUrl, status: robotsStatus },
    summary: { pagesVisited: visited.size, htmlPagesAnalyzed: pages.filter(p => !p.skippedReason).length, skippedNonHtmlOrLarge: pages.filter(p => p.skippedReason).length, errors: errors.length, skippedByRobots, issues: issues.length,
      high: issues.filter(x => x.severity === 'high').length, medium: issues.filter(x => x.severity === 'medium').length, low: issues.filter(x => x.severity === 'low').length },
    issues, pages, errors,
    limitations: ['This is a polite HTML crawler, not a Googlebot rendering/indexing test.', 'JavaScript-rendered content may require a browser-rendered audit.', 'SEO flags are review prompts, not automatic ranking penalties.', 'JSON-LD parsing checks syntax and extracts @type only; it does not establish schema.org validity or rich-result eligibility.']
  };
}
