import { isIP } from 'node:net';
import { lookup } from 'node:dns/promises';

function isPrivateIpv4(ip) {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a,b] = p;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
    (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
}
function isPrivateIpv6(ip) {
  const value = ip.toLowerCase().split('%')[0];
  return value === '::' || value === '::1' || value.startsWith('fc') || value.startsWith('fd') ||
    /^fe[89ab]/.test(value) || value.startsWith('::ffff:') || value.startsWith('2001:db8:');
}

export function assertSafePublicUrl(input) {
  let url;
  try { url = new URL(input); } catch { throw new Error(`Invalid URL: ${input}`); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only HTTP and HTTPS URLs are allowed.');
  if (url.username || url.password) throw new Error('URLs containing credentials are not allowed.');
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Private, local, and internal hosts are blocked for SSRF protection.');
  }
  const ipType = isIP(host);
  if (ipType === 4 && isPrivateIpv4(host)) throw new Error('Private or reserved IP addresses are blocked.');
  if (ipType === 6 && isPrivateIpv6(host)) throw new Error('Private or reserved IP addresses are blocked.');
  return url;
}

export async function assertSafeResolvedHost(url) {
  const parsed = assertSafePublicUrl(String(url));
  if (isIP(parsed.hostname.replace(/^\[|\]$/g, ''))) return parsed;
  const addresses = await lookup(parsed.hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(item => item.family === 4 ? isPrivateIpv4(item.address) : isPrivateIpv6(item.address))) {
    throw new Error(`Host ${parsed.hostname} resolves to a private or reserved address; request blocked.`);
  }
  return parsed;
}

export async function safeFetch(input, options = {}, maxRedirects = 5) {
  let current = String(input);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const url = await assertSafeResolvedHost(current);
    const response = await fetch(url, { ...options, redirect: 'manual' });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get('location');
    if (!location) return response;
    if (hop === maxRedirects) throw new Error('Maximum redirect count exceeded.');
    const next = new URL(location, url).toString();
    const nextUrl = assertSafePublicUrl(next);
    if (nextUrl.hostname.toLowerCase() !== url.hostname.toLowerCase()) {
      throw new Error('Cross-host redirects are not followed by the audit crawler.');
    }
    current = next;
  }
  throw new Error('Redirect handling failed.');
}
