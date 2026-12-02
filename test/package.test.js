import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { skillText } from '../src/lib/skill.js';
import { packageName, packageVersion } from '../src/lib/package-info.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

test('generated files match SKILL.md and package.json (run `npm run sync` if this fails)', async () => {
  assert.equal(skillText, await readFile(new URL('../SKILL.md', import.meta.url), 'utf8'));
  assert.equal(packageName, pkg.name);
  assert.equal(packageVersion, pkg.version);
});

test('SKILL.md frontmatter names the skill and stays within description limits', () => {
  const frontmatter = skillText.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  assert.match(frontmatter, /^name: seo-geo-advisor$/m);
  const description = frontmatter.split(/^description: >\n/m)[1]?.split(/^\S/m)[0].replace(/\s+/g, ' ').trim() ?? '';
  assert.ok(description.length > 50 && description.length <= 1024, `description length ${description.length}`);
});

test('CLI prints version and help', () => {
  const run = args => execFileSync(process.execPath, ['src/cli.js', ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(run(['--version']).trim(), pkg.version);
  assert.match(run(['--help']), /seo-geo audit <url>/);
});

test('MCP stdio server lists all tools and the skill resource', async () => {
  const child = spawn(process.execPath, ['src/mcp-cli.js'], { cwd: root, stdio: ['pipe', 'pipe', 'pipe'] });
  const responses = new Map();
  let buffer = '';
  child.stdout.on('data', chunk => {
    buffer += chunk;
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim(); buffer = buffer.slice(index + 1);
      if (line) { const message = JSON.parse(line); if (message.id !== undefined) responses.set(message.id, message); }
    }
  });
  const send = message => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  const waitFor = async id => {
    for (let i = 0; i < 100 && !responses.has(id); i++) await new Promise(r => setTimeout(r, 50));
    assert.ok(responses.has(id), `no MCP response for request ${id}`);
    return responses.get(id);
  };
  try {
    send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0.0.0' } } });
    const init = await waitFor(1);
    assert.equal(init.result.serverInfo.name, pkg.name);
    assert.equal(init.result.serverInfo.version, pkg.version);
    send({ method: 'notifications/initialized' });
    send({ id: 2, method: 'tools/list', params: {} });
    const tools = (await waitFor(2)).result.tools.map(t => t.name).sort();
    assert.deepEqual(tools, ['ga4_organic_report', 'geo_visibility_summary', 'gsc_ai_report_normalize', 'gsc_export',
      'gsc_opportunity_analysis', 'keyword_map_audit', 'pagespeed_audit', 'site_audit']);
    send({ id: 3, method: 'resources/read', params: { uri: 'seo-geo://skill/SKILL.md' } });
    assert.equal((await waitFor(3)).result.contents[0].text, skillText);
    send({ id: 4, method: 'tools/call', params: { name: 'keyword_map_audit', arguments: { rows: [{ page_url: 'https://example.com/a', primary_keyword: 'x', search_intent: 'info' }] } } });
    assert.equal(JSON.parse((await waitFor(4)).result.content[0].text).issuesCount, 0);
  } finally {
    child.kill();
  }
});
