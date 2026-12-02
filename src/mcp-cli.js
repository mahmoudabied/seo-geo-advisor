#!/usr/bin/env node
import { startSeoGeoMcpServer } from './mcp-stdio.js';
try {
  await startSeoGeoMcpServer();
  console.error('SEO & GEO MCP server started (stdio).');
} catch (error) {
  console.error(`SEO & GEO MCP server failed: ${error?.stack ?? error}`);
  process.exitCode = 1;
}
