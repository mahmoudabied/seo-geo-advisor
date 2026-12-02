import { createSign } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const tokenCache = new Map();
const b64url = value => Buffer.from(value).toString('base64url');

export async function getGoogleAccessToken({ credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes = [] } = {}) {
  if (!credentialsPath) throw new Error('Set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON key file.');
  const key = JSON.parse(await readFile(credentialsPath, 'utf8'));
  if (!key.client_email || !key.private_key || !key.token_uri) throw new Error('Service-account JSON is missing client_email, private_key, or token_uri.');
  const scope = scopes.join(' ');
  const cacheKey = `${key.client_email}|${scope}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.accessToken;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ iss: key.client_email, scope, aud: key.token_uri, iat: now, exp: now + 3600 }));
  const assertion = `${header}.${payload}`;
  const signer = createSign('RSA-SHA256'); signer.update(assertion); signer.end();
  const jwt = `${assertion}.${signer.sign(key.private_key).toString('base64url')}`;
  const response = await fetch(key.token_uri, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt })
  });
  if (!response.ok) throw new Error(`Google OAuth token exchange failed (${response.status}): ${(await response.text()).slice(0, 800)}`);
  const data = await response.json();
  tokenCache.set(cacheKey, { accessToken: data.access_token, expiresAt: Date.now() + Number(data.expires_in ?? 3600) * 1000 });
  return data.access_token;
}

export async function googleJson(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(options.headers ?? {}) }
  });
  if (!response.ok) throw new Error(`Google API request failed (${response.status}): ${(await response.text()).slice(0, 1200)}`);
  return response.json();
}
