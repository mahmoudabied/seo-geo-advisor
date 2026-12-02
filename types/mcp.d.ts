import type { McpServer } from '@modelcontextprotocol/server';

export interface SeoGeoMcpHttpHandlerOptions {
  /** Host header values accepted by the handler. Defaults to localhost names. */
  allowedHostnames?: string[];
  /** Origin header values accepted by the handler. Defaults to localhost origins. */
  allowedOrigins?: string[];
  /** Shared secret (24+ characters). Defaults to SEO_GEO_MCP_BEARER_TOKEN. */
  bearerToken?: string;
  [option: string]: unknown;
}

export interface SeoGeoMcpHttpHandler {
  fetch(request: Request): Promise<Response>;
}

/** Create an MCP server with every SEO/GEO tool and the SKILL.md resource registered. */
export function createSeoGeoMcpServer(): McpServer;
/** Create a bearer-protected, fetch-style HTTP MCP handler. */
export function createSeoGeoMcpHttpHandler(options?: SeoGeoMcpHttpHandlerOptions): SeoGeoMcpHttpHandler;
