import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createSeoGeoMcpServer } from './mcp.js';

export async function startSeoGeoMcpServer() {
  await serveStdio(createSeoGeoMcpServer);
}
