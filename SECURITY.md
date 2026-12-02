# Security Policy

- Never commit Google service-account JSON keys, API keys, OAuth tokens, customer data, or `.env` files.
- Keep the MCP HTTP handler behind authentication, authorization, and rate limiting.
- Use the crawler only for sites you own or are authorized to audit.
- The crawler blocks local/private network targets and cross-host redirects, but no generic crawler can eliminate every network or DNS risk in every deployment. Apply egress controls at the hosting layer.
- Report security issues privately through GitHub Security Advisories (https://github.com/mahmoudabied/seo-geo-advisor/security/advisories/new) before public disclosure.
