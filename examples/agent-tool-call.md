# Platform-neutral agent tool-call guidance

Expose the MCP server to an MCP-compatible host. The host receives JSON schemas and tool descriptions from MCP and can select the following tools based on user intent:

- Site diagnostic requests → `site_audit`
- Lighthouse or Core Web Vitals requests → `pagespeed_audit`
- Organic Search Console performance → `gsc_export`
- Organic landing page, key event (conversion) or revenue analysis → `ga4_organic_report`
- Keyword-to-URL planning QA → `keyword_map_audit`
- AI visibility prompt sampling → `geo_visibility_summary`
- Search Console CTR opportunity screening → `gsc_opportunity_analysis`
- User-exported AI Search Console data → `gsc_ai_report_normalize`

Read the `seo-geo://skill/SKILL.md` resource before performing substantial audits or drafting strategy. The skill defines source hierarchy, evidence requirements, priorities, limitations and quality assurance.

Do not let the model request arbitrary credential paths or API keys. Credentials belong in the runtime environment/secret manager. Treat every audit as read-only and ask before making changes in a CMS or publishing content.
