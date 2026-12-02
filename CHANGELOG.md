# Changelog

## 1.0.0 — 2026-12-02

- Initial public release as `seo-geo-advisor` (previously developed as `seo-geo-agent-toolkit`).
- Skill renamed to `seo-geo-advisor`; toolkit section of SKILL.md now documents the npm tools and CLI fallback.
- GA4 report uses the `keyEvents` metric (GA4's replacement for `conversions`).
- `seo-geo mcp`, `seo-geo --version`, and a `seo-geo-advisor` bin alias for `npx seo-geo-advisor`.
- Version and embedded SKILL.md are generated from package.json / SKILL.md and verified by tests.
- Type declarations for the `mcp`, `mcp-http`, and `mcp-stdio` entry points.
- JavaScript API, CLI, MCP stdio server, and fetch-native HTTP MCP handler.
- Robots-aware technical SEO crawler with same-host limits and SSRF-oriented network checks.
- Search Console, GA4, PageSpeed Insights and optional CrUX API integrations.
- Keyword mapping QA, GSC opportunity screening, AI Search Console export normalization, and GEO visibility summaries.
- Embedded operating skill exposed as an MCP resource.
