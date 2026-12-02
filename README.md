# SEO & GEO Advisor

[![npm](https://img.shields.io/npm/v/seo-geo-advisor.svg)](https://www.npmjs.com/package/seo-geo-advisor)
[![CI](https://github.com/mahmoudabied/seo-geo-advisor/actions/workflows/ci.yml/badge.svg)](https://github.com/mahmoudabied/seo-geo-advisor/actions/workflows/ci.yml)

**Package:** `seo-geo-advisor`  
**Runtime:** Node.js 20.18+  
**Interfaces:** Agent skill (`SKILL.md`), JavaScript API, command-line interface (CLI), MCP over stdio, and a fetch-native MCP HTTP handler.

An SEO and Generative Engine Optimization (GEO) advisor for AI agents. It pairs an operating skill (`SKILL.md`: workflow, evidence standards, report formats) with read-only measurement tools the agent can call: technical crawls, PageSpeed/CrUX, Search Console, GA4, keyword-map QA and AI-search visibility tracking.

## Quick start

Two pieces, and both are needed for the best results:

1. **The MCP server** gives the agent the tools (crawl, PageSpeed, Search Console, GA4, ...).
2. **The skill** (`SKILL.md`) tells the agent how to run an SEO/GEO engagement and how to read the tool output.

The skill follows the open [Agent Skills](https://agentskills.io) format, so one file works across agents. Print it with `npx -y seo-geo-advisor skill`.

| Agent | Skill folder (project / user) | MCP setup |
|---|---|---|
| Claude Code | `.claude/skills/seo-geo-advisor/` / `~/.claude/skills/seo-geo-advisor/` | `claude mcp add seo-geo -- npx -y -p seo-geo-advisor seo-geo-mcp` |
| OpenCode | `.opencode/skills/seo-geo-advisor/` / `~/.config/opencode/skills/seo-geo-advisor/` | `opencode.json`, see below |
| Antigravity (`agy`) | `.agents/skills/seo-geo-advisor/` / `~/.gemini/skills/seo-geo-advisor/` | `agy mcp add seo-geo npx -y -p seo-geo-advisor seo-geo-mcp` |
| Cursor | `.cursor/skills/` or `.agents/skills/` / `~/.cursor/skills/` (also reads `.claude/skills/`) | `.cursor/mcp.json`, see below |
| Codex | `.agents/skills/seo-geo-advisor/` / `~/.agents/skills/seo-geo-advisor/` | `~/.codex/config.toml`, see below |
| Any other MCP host | Its skills folder, or load the `seo-geo://skill/SKILL.md` MCP resource | Run `npx -y -p seo-geo-advisor seo-geo-mcp` over stdio |

Install the skill (example: project-level, shared by Antigravity, Cursor and Codex):

```bash
mkdir -p .agents/skills/seo-geo-advisor
npx -y seo-geo-advisor skill > .agents/skills/seo-geo-advisor/SKILL.md
```

Then ask: *"Audit https://your-site.com for technical SEO issues."*

## What it does

| Capability | Included |
|---|---|
| Technical SEO crawling | Robots-aware, same-host HTML crawl, sitemap discovery, indexability and on-page checks |
| Page experience | PageSpeed Insights / Lighthouse lab checks; separate optional CrUX field data |
| Search performance | Google Search Console Search Analytics API export |
| Analytics | GA4 Organic Search landing-page report |
| Search opportunities | Relative CTR and position-bucket opportunity screening |
| Keyword mapping | Missing-field, duplicate-target and primary-keyword mapping QA |
| GEO measurement | AI answer mention rate, citation/link rate, factual accuracy and sentiment summaries |
| AI Search Console data | Normalize user-exported AI report rows; no undocumented Google endpoints |
| Agent integration | MCP tools plus the complete operating skill as an MCP resource |

JavaScript-rendered (browser) crawling is not included; see [Methodology and limitations](#methodology-and-limitations).

## Install

### From the npm registry

```bash
npm install seo-geo-advisor
```

### From the package tarball

```bash
npm install ./seo-geo-advisor-1.0.0.tgz
```

The tarball can also be installed from a private file URL or artifact repository. Node.js 20.18 or newer is required. Bun and Deno may consume the package where their Node API compatibility covers the required modules; the MCP stdio command is intended for a Node-compatible process.

## CLI

```bash
# Crawl a site (obtain permission first; respects robots.txt)
npx seo-geo audit https://example.com --max-pages 100 --delay-ms 800

# Lighthouse lab diagnostics; optional CrUX field metrics
npx seo-geo pagespeed https://example.com --strategy mobile --crux

# Keyword-to-page map QA
npx seo-geo keyword-map-audit ./templates/keyword_map_template.csv

# AI/LLM prompt observation summary
npx seo-geo geo-report ./templates/geo_prompt_template.csv

# Search Console opportunity screening from an export
npx seo-geo gsc-opportunities ./gsc-query-export.csv

# Normalize an exported Google AI Search Console report
npx seo-geo ai-report-import ./ai-search-export.csv

# Google Search Console API export
npx seo-geo gsc-export --site-url 'sc-domain:example.com' --start-date 2026-11-01 --end-date 2026-11-30 --dimensions page,query

# GA4 organic landing pages
npx seo-geo ga4-report --property-id 123456789 --start-date 28daysAgo --end-date yesterday

# Print the complete agent skill
npx seo-geo skill

# Version
npx seo-geo --version
```

Reports are saved under `./reports/` by default. Use `--out ./my-report.json` to set a JSON output path for supported commands.

## Use as a JavaScript library

```js
import {
  runSiteAudit,
  runPageSpeedAudit,
  auditKeywordMap,
  summarizeGeoVisibility,
  analyzeGscOpportunities,
  exportSearchConsole,
  runGa4OrganicReport
} from 'seo-geo-advisor';

const audit = await runSiteAudit('https://example.com', {
  maxPages: 80,
  delayMs: 800
});

const keywordQa = auditKeywordMap([
  { page_url: 'https://example.com/services', primary_keyword: 'example service', search_intent: 'commercial' }
]);

console.log(audit.summary, keywordQa.issuesCount);
```

## Connect an AI agent using MCP

MCP provides a standard tool interface for compatible agent hosts. The package exposes these tools:

- `site_audit`
- `pagespeed_audit`
- `gsc_export`
- `ga4_organic_report`
- `keyword_map_audit`
- `geo_visibility_summary`
- `gsc_opportunity_analysis`
- `gsc_ai_report_normalize`

It also exposes `seo-geo://skill/SKILL.md` as a resource so the host can load the operating instructions.

### Local stdio server (per agent)

Every host runs the same command: `npx -y -p seo-geo-advisor seo-geo-mcp`. Put Google credentials in the server's `env`, never in prompts.

**Claude Code**

```bash
claude mcp add seo-geo \
  -e GOOGLE_APPLICATION_CREDENTIALS=/secure/path/google-service-account.json \
  -e GSC_SITE_URL=sc-domain:example.com -e GA4_PROPERTY_ID=123456789 \
  -- npx -y -p seo-geo-advisor seo-geo-mcp
```

**OpenCode**: `opencode.json` (project) or `~/.config/opencode/opencode.json` (global). Edit the file directly: in OpenCode 2.4.x, `opencode mcp add` writes a `mcp.servers` block that OpenCode does not load.

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "seo-geo": {
      "type": "local",
      "command": ["npx", "-y", "-p", "seo-geo-advisor", "seo-geo-mcp"],
      "enabled": true,
      "environment": {
        "GOOGLE_APPLICATION_CREDENTIALS": "/secure/path/google-service-account.json",
        "GSC_SITE_URL": "sc-domain:example.com",
        "GA4_PROPERTY_ID": "123456789"
      }
    }
  }
}
```

**Antigravity (`agy`)**: stored in `~/.gemini/config/mcp_config.json`.

```bash
agy mcp add \
  --env GOOGLE_APPLICATION_CREDENTIALS=/secure/path/google-service-account.json \
  --env GSC_SITE_URL=sc-domain:example.com --env GA4_PROPERTY_ID=123456789 \
  seo-geo npx -y -p seo-geo-advisor seo-geo-mcp
```

**Cursor**: `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global).

```json
{
  "mcpServers": {
    "seo-geo": {
      "command": "npx",
      "args": ["-y", "-p", "seo-geo-advisor", "seo-geo-mcp"],
      "env": {
        "GOOGLE_APPLICATION_CREDENTIALS": "/secure/path/google-service-account.json",
        "GSC_SITE_URL": "sc-domain:example.com",
        "GA4_PROPERTY_ID": "123456789"
      }
    }
  }
}
```

**Codex**: `~/.codex/config.toml`.

```toml
[mcp_servers.seo-geo]
command = "npx"
args = ["-y", "-p", "seo-geo-advisor", "seo-geo-mcp"]

[mcp_servers.seo-geo.env]
GOOGLE_APPLICATION_CREDENTIALS = "/secure/path/google-service-account.json"
GSC_SITE_URL = "sc-domain:example.com"
GA4_PROPERTY_ID = "123456789"
```

**VS Code (Copilot agent mode)**: `.vscode/mcp.json`.

```json
{
  "servers": {
    "seo-geo": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "-p", "seo-geo-advisor", "seo-geo-mcp"]
    }
  }
}
```

The crawler, keyword-map, opportunity and GEO tools work without any credentials; only `gsc_export` and `ga4_organic_report` need Google access, and PageSpeed/CrUX keys are optional. Host configuration formats change; check the host's current MCP documentation if a server does not appear.

**Tested** (v1.0.0, December 2026): Claude Code connected to the server; OpenCode 2.4.3 and Antigravity CLI 1.5.14 connected, listed all 8 tools, and discovered the skill from their skill folders. Cursor, Codex and VS Code configurations follow their official documentation and were not run.

### Remote HTTP MCP handler

For hosts that require a remote HTTP endpoint, the package exports `createSeoGeoMcpHttpHandler` from `seo-geo-advisor/mcp-http`. It returns a fetch-style handler that can be mounted in a Node.js web server or a compatible runtime with the Node APIs used by this package. The data collectors currently use Node DNS, crypto, and filesystem APIs, so a raw Cloudflare Worker/browser-only runtime is not a drop-in target; deploy the agent service in a Node-compatible runtime and let remote MCP clients connect to its endpoint.

```js
import { createSeoGeoMcpHttpHandler } from 'seo-geo-advisor/mcp-http';

const handler = createSeoGeoMcpHttpHandler({
  allowedHostnames: ['seo-tools.example.com'],
  allowedOrigins: ['https://your-agent-host.example'],
  bearerToken: process.env.SEO_GEO_MCP_BEARER_TOKEN
});

export default handler;
```

**Security:** the handler validates Host and Origin and requires a bearer token of at least 24 characters via `SEO_GEO_MCP_BEARER_TOKEN` (or the `bearerToken` option). It does not implement per-user identity, tenant authorization, or rate limiting. For public production hosting, also use an API gateway/OAuth layer, rate limits, TLS, and per-tenant controls. Never put the bearer token or Google service-account JSON key in source control or send either to the model.


#### Minimal Express deployment (remote MCP endpoint)

Install the HTTP adapter packages in the service project:

```bash
npm install @modelcontextprotocol/node express
```

```js
import express from 'express';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createSeoGeoMcpHttpHandler } from 'seo-geo-advisor/mcp-http';

const app = express();
const mcp = createSeoGeoMcpHttpHandler({
  allowedHostnames: ['seo-tools.example.com'],
  allowedOrigins: ['https://your-agent-host.example'],
  bearerToken: process.env.SEO_GEO_MCP_BEARER_TOKEN
});
const nodeHandler = toNodeHandler(mcp);
app.all('/mcp', (req, res) => void nodeHandler(req, res));
app.listen(3000);
```

The hosting service must also provide HTTPS, secret storage, authentication policy, rate limiting, monitoring, and network egress controls. Confirm the adapter's current instructions for your framework.

## Google API setup

Google API connectors use a service account JSON key file and the built-in JWT OAuth flow. Do not paste credentials into prompts or tool arguments.

1. Create/select a Google Cloud project.
2. Enable **Google Search Console API** and/or **Google Analytics Data API**.
3. Create a service account and store its JSON key outside the project repository.
4. Add the service-account email to the relevant Search Console property and/or GA4 property with read-only permissions.
5. Set environment variables:

```bash
GOOGLE_APPLICATION_CREDENTIALS=/secure/path/google-service-account.json
GSC_SITE_URL=sc-domain:example.com
GA4_PROPERTY_ID=123456789
PAGESPEED_API_KEY=optional-key
CRUX_API_KEY=optional-key
```

Search Console export uses the Search Analytics API `type` property and pages through up to 25,000 rows per request. Google notes that the API does not guarantee every data row is returned. Dates are in Google's Pacific Time context. GA4 sessions and Search Console clicks are different metrics and must not be equated.

### Generative AI Search Console report

The package does **not** call an undocumented Google AI report endpoint. Use the Google Search Console UI/export where those reports are available, preserve report/property/date-range context, and pass exported rows to `normalizeAiSearchRows` or the `gsc_ai_report_normalize` MCP tool. Feature availability may vary by property and rollout status.

## Methodology and limitations

- Google's current Search Central documentation remains the policy baseline; GEO is not a reason to abandon foundational SEO.
- Wix's SEO resource library contributes operational workflows for keyword mapping, competitor review, technical checks, UX, reporting, forecasting and AI brand visibility measurement. These worksheets are working aids, not ranking factors.
- Lighthouse scores are lab diagnostics. CrUX field data is queried separately and may not be available for every URL/device.
- GEO measurements are repeatable samples of logged prompts, platform, market, language and date—not universal AI rankings or a guaranteed share-of-voice statistic.
- No automatic keyword volume or difficulty is invented. Add verified values from a data provider or first-party Search Console data.
- Structured data checks in the crawler parse JSON and extract types; they do not establish schema validity or rich-result eligibility.
- The crawler is not a Googlebot rendering/indexing test. JavaScript-heavy pages need a rendered-browser validation pass.
- This toolkit is read-only: it does not publish content, change CMS metadata, modify redirects, submit disavows, or edit a website.

## Crawl safety

- Only crawl websites you own/manage or are authorized to audit.
- The crawler is same-host, conservative, capped, delayed, and respects `robots.txt` for its user agent.
- It fails closed when `robots.txt` cannot be fetched, except HTTP 404/410.
- Requests to localhost, private/reserved IPs, internal hostnames and unsafe DNS results are blocked to reduce SSRF risk.
- Cross-host redirects are not followed.
- Do not use aggressive crawl limits; use an appropriate delay and coordinate with the site owner.

## Development and releasing

```bash
npm install
npm test          # unit tests + MCP stdio smoke test
npm run check     # syntax-check every source file
npm run sync      # regenerate src/lib/skill.js and package-info.js after editing SKILL.md or the version
```

`SKILL.md` is the single source of truth for the skill. The MCP resource and the `skill` command serve a generated copy (`src/lib/skill.js`), which is regenerated automatically on `npm pack` / `npm publish`; the test suite fails if it is stale.

To release: bump the version (`npm version patch|minor|major`), update `CHANGELOG.md`, push the tag, and publish with `npm publish` (or let the GitHub Actions release workflow publish it with provenance). `prepublishOnly` runs the checks and tests first.

## License

MIT © mahmoud abied

## Official technical references

- Google Search Central: https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- Google Search Analytics API: https://developers.google.com/webmaster-tools/v1/searchanalytics/query
- Google Analytics Data API: https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport
- PageSpeed Insights API: https://developers.google.com/speed/docs/insights/v5/get-started
- Chrome UX Report API: https://developer.chrome.com/docs/crux/api/
- Model Context Protocol TypeScript SDK: https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-server
- Wix SEO resources: https://www.wix.com/seo/learn/assets
