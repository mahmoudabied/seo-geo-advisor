const norm = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const required = ['page_url', 'primary_keyword', 'search_intent'];

export function auditKeywordMap(rows = []) {
  const issues = [], byKeyword = new Map(), byUrl = new Map();
  rows.forEach((row, index) => {
    const line = index + 2;
    const url = String(row.page_url ?? '').trim();
    const keyword = norm(row.primary_keyword);
    const intent = norm(row.search_intent);
    const add = (severity, issue, value) => issues.push({ row: line, severity, issue, value });
    if (!url) add('high', 'missing_page_url', '');
    else {
      try { const parsed = new URL(url); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error(); }
      catch { add('medium', 'url_not_absolute_http', url); }
    }
    if (!keyword) add('high', 'missing_primary_keyword', url);
    else byKeyword.set(keyword, [...(byKeyword.get(keyword) ?? []), { line, url, intent }]);
    if (!intent) add('medium', 'missing_search_intent', url);
    if (url) byUrl.set(url.replace(/\/$/, ''), [...(byUrl.get(url.replace(/\/$/, '')) ?? []), { line, keyword, intent }]);
  });
  for (const [keyword, mapped] of byKeyword) {
    const urls = [...new Set(mapped.map(x => x.url).filter(Boolean))].sort();
    if (urls.length > 1) issues.push({ row: mapped.map(x => x.line).join(';'), severity: 'medium', issue: 'primary_keyword_mapped_to_multiple_urls', value: `${keyword} => ${urls.join(' | ')}` });
  }
  for (const [url, mapped] of byUrl) {
    const kws = [...new Set(mapped.map(x => x.keyword).filter(Boolean))].sort();
    if (kws.length > 1) issues.push({ row: mapped.map(x => x.line).join(';'), severity: 'low', issue: 'multiple_primary_keywords_same_url', value: `${url} => ${kws.join(' | ')}` });
  }
  return {
    generatedAt: new Date().toISOString(), rowsChecked: rows.length, issuesCount: issues.length, issues,
    schema: { requiredColumns: required },
    note: 'Duplicate mappings are review flags, not proof of keyword cannibalization. Compare intent, content, SERPs, internal links, and Search Console query/page data before changing URLs.'
  };
}
