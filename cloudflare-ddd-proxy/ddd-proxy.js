/**
 * Hardened Cloudflare Worker proxy for DoesTheDogDie (ddd-proxy)
 * Supports 3 API keys with automatic ordered failover (1 -> 2 -> 3).
 *
 * Configure keys as encrypted Cloudflare Worker secrets (NEVER hardcode them):
 *   npx wrangler secret put DTDD_API_KEY_1   # primary key
 *   npx wrangler secret put DTDD_API_KEY_2   # backup key
 *   npx wrangler secret put DTDD_API_KEY_3   # third fallback key
 *
 * Also supports legacy `DTDD_API_KEY` or comma-separated `DTDD_API_KEYS`
 * if any of those are already configured in Cloudflare.
 *
 * Expected client call:
 *   GET https://ddd-proxy.luca-mathias.workers.dev/?url=https%3A%2F%2Fwww.doesthedogdie.com%2Fdddsearch%3Fq%3Dinception
 *   GET https://ddd-proxy.luca-mathias.workers.dev/?url=https%3A%2F%2Fwww.doesthedogdie.com%2Fmedia%2F12345
 *   GET https://ddd-proxy.luca-mathias.workers.dev/health
 */

const DTDD_HOST = 'www.doesthedogdie.com';
const DEFAULT_ALLOWED_ORIGINS = [
  'https://filmsammlung.local',
  'https://filmsammlung.github.io'
];
const UPSTREAM_TIMEOUT_MS = 12000;
const MAX_REDIRECTS = 3;
const FAILOVER_STATUSES = new Set([401, 403, 429]);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function parseAllowedOrigins(env) {
  const raw = String((env && env.ALLOWED_ORIGINS) || '').trim();
  if (!raw) return DEFAULT_ALLOWED_ORIGINS;
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildCorsHeaders(request, allowedOrigins) {
  const origin = request.headers.get('Origin') || '';
  const headers = new Headers({
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    'Access-Control-Expose-Headers': 'Retry-After, X-DTDD-Key-Slot, X-DTDD-Final-Url, X-RateLimit-Remaining, X-RateLimit-Reset',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store'
  });

  if (allowedOrigins.includes('*')) {
    headers.set('Access-Control-Allow-Origin', '*');
  } else if (origin && allowedOrigins.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
  return headers;
}

function jsonResponse(data, status, corsHeaders) {
  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(data), { status, headers });
}

function loadApiKeys(env) {
  const ordered = [
    env && env.DTDD_API_KEY_1,
    env && env.DTDD_API_KEY_2,
    env && env.DTDD_API_KEY_3,
    env && env.DTDD_API_KEY,
    env && env.DTDD_API_KEY_BACKUP
  ];

  const listKeys = String((env && env.DTDD_API_KEYS) || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);

  const seen = new Set();
  const keys = [];
  for (const raw of [...ordered, ...listKeys]) {
    const key = String(raw || '').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
  }
  return keys;
}

function validateTargetUrl(rawTarget) {
  if (!rawTarget) {
    return { error: 'Missing url parameter' };
  }
  let parsed;
  try {
    parsed = new URL(rawTarget);
  } catch {
    return { error: 'Invalid url parameter' };
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.hostname !== DTDD_HOST ||
    parsed.port !== '' ||
    parsed.username ||
    parsed.password
  ) {
    return { error: 'Only https://www.doesthedogdie.com URLs are allowed' };
  }

  // Strictly allow only the endpoints used by Filmsammlung (prevents open-proxy SSRF)
  const isSearch = parsed.pathname === '/dddsearch';
  const isMedia = /^\/media\/\d+$/.test(parsed.pathname);
  if (!isSearch && !isMedia) {
    return { error: 'Unsupported DoesTheDogDie endpoint' };
  }

  if (isSearch) {
    const allowedParams = new URLSearchParams();
    const imdb = parsed.searchParams.get('imdb');
    const q = parsed.searchParams.get('q');
    if (imdb) allowedParams.set('imdb', imdb.trim());
    if (q) allowedParams.set('q', q.trim());
    if (!allowedParams.has('imdb') && !allowedParams.has('q')) {
      return { error: 'Search requires imdb or q parameter' };
    }
    parsed.search = allowedParams.toString();
  } else {
    const allowedParams = new URLSearchParams();
    for (const key of ['index1', 'index2']) {
      const val = parsed.searchParams.get(key);
      if (val !== null && /^-?\d+$/.test(val.trim())) {
        allowedParams.set(key, val.trim());
      }
    }
    parsed.search = allowedParams.toString();
  }

  parsed.hash = '';
  return { url: parsed.toString() };
}

async function fetchWithTimeout(url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      redirect: 'manual',
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchDtddWithSafeRedirects(startUrl, apiKey, timeoutMs) {
  let currentUrl = startUrl;
  const visited = new Set([currentUrl]);
  const chain = [];

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const upstream = await fetchWithTimeout(
      currentUrl,
      {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-API-KEY': apiKey
        }
      },
      timeoutMs
    );

    if (REDIRECT_STATUSES.has(upstream.status)) {
      const location = upstream.headers.get('Location');
      if (!location) {
        return {
          response: upstream,
          finalUrl: currentUrl,
          chain,
          redirectError: 'redirect_without_location'
        };
      }

      const nextUrl = new URL(location, currentUrl).toString();
      const validation = validateTargetUrl(nextUrl);
      chain.push({ hop, status: upstream.status, from: currentUrl, to: nextUrl });

      if (validation.error) {
        return {
          response: upstream,
          finalUrl: nextUrl,
          chain,
          redirectError: 'disallowed_redirect_target'
        };
      }

      if (visited.has(validation.url)) {
        return {
          response: upstream,
          finalUrl: validation.url,
          chain,
          redirectError: 'redirect_loop'
        };
      }

      visited.add(validation.url);
      currentUrl = validation.url;
      continue;
    }

    return {
      response: upstream,
      finalUrl: currentUrl,
      chain,
      redirectError: null
    };
  }

  return {
    response: null,
    finalUrl: currentUrl,
    chain,
    redirectError: 'too_many_redirects'
  };
}

function looksLikeJsonBody(contentType, bodyText) {
  const ct = String(contentType || '').toLowerCase();
  const trimmed = String(bodyText || '').trim();
  if (ct.includes('application/json') || ct.includes('+json')) return true;
  if (ct.includes('text/html') || /^<!doctype html|^<html/i.test(trimmed)) return false;
  return trimmed.startsWith('{') || trimmed.startsWith('[');
}

export default {
  async fetch(request, env) {
    const reqUrl = new URL(request.url);
    const allowedOrigins = parseAllowedOrigins(env);
    const corsHeaders = buildCorsHeaders(request, allowedOrigins);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'GET') {
      return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
    }

    const keys = loadApiKeys(env);
    const rawTarget = reqUrl.searchParams.get('url');

    if (reqUrl.pathname === '/health' || (reqUrl.pathname === '/' && !rawTarget)) {
      return jsonResponse({ ok: true, service: 'ddd-proxy', configuredKeys: keys.length }, 200, corsHeaders);
    }

    const origin = request.headers.get('Origin');
    if (origin && !allowedOrigins.includes('*') && !allowedOrigins.includes(origin)) {
      return jsonResponse({ error: 'Origin not allowed' }, 403, corsHeaders);
    }

    if (keys.length === 0) {
      return jsonResponse(
        { error: 'No DTDD API keys configured (set DTDD_API_KEY_1..3 as Worker secrets).' },
        503,
        corsHeaders
      );
    }

    // Match original Worker behavior: accept either ?url=https://www.doesthedogdie.com/...
    // or direct paths like /dddsearch?q=... and /media/12345
    const candidateUrl = rawTarget || `https://${DTDD_HOST}${reqUrl.pathname}${reqUrl.search}`;
    const validation = validateTargetUrl(candidateUrl);
    if (validation.error) {
      return jsonResponse({ error: validation.error }, 400, corsHeaders);
    }

    let lastAttempt = null;
    let lastKeySlot = 0;
    let lastRetryAfter = null;
    let lastNetworkError = null;

    for (let i = 0; i < keys.length; i++) {
      const slot = i + 1;
      try {
        const attempt = await fetchDtddWithSafeRedirects(validation.url, keys[i], UPSTREAM_TIMEOUT_MS);
        lastAttempt = attempt;
        lastKeySlot = slot;

        const upstream = attempt.response;
        if (!upstream) {
          if (i < keys.length - 1) continue;
          break;
        }

        const retryAfter = upstream.headers.get('Retry-After');
        if (retryAfter) lastRetryAfter = retryAfter;

        // Fail over on auth failure, rate limit, or upstream 5xx errors
        if (FAILOVER_STATUSES.has(upstream.status) || upstream.status >= 500) {
          if (i < keys.length - 1) continue;
        }
        break;
      } catch (err) {
        lastNetworkError = err;
        if (i < keys.length - 1) continue;
      }
    }

    if (!lastAttempt || !lastAttempt.response) {
      return jsonResponse(
        {
          error: 'All upstream attempts failed',
          detail: lastNetworkError && lastNetworkError.name === 'AbortError' ? 'timeout' : 'network_error',
          redirectError: lastAttempt ? lastAttempt.redirectError : null,
          chain: lastAttempt ? lastAttempt.chain : []
        },
        502,
        corsHeaders
      );
    }

    const upstream = lastAttempt.response;
    const body = await upstream.text();

    if (lastAttempt.redirectError) {
      return jsonResponse(
        {
          error: 'non_json_upstream_response',
          detail: lastAttempt.redirectError,
          upstreamStatus: upstream.status,
          finalUrl: lastAttempt.finalUrl,
          chain: lastAttempt.chain
        },
        502,
        corsHeaders
      );
    }

    const upstreamContentType = upstream.headers.get('Content-Type') || '';
    if (upstream.ok && !looksLikeJsonBody(upstreamContentType, body)) {
      return jsonResponse(
        {
          error: 'non_json_upstream_response',
          upstreamStatus: upstream.status,
          contentType: upstreamContentType,
          finalUrl: lastAttempt.finalUrl,
          chain: lastAttempt.chain
        },
        502,
        corsHeaders
      );
    }

    const outHeaders = new Headers(corsHeaders);
    outHeaders.set('Content-Type', upstreamContentType || 'application/json; charset=utf-8');
    outHeaders.set('X-DTDD-Key-Slot', String(lastKeySlot));
    outHeaders.set('X-DTDD-Final-Url', lastAttempt.finalUrl);

    for (const h of ['Retry-After', 'X-RateLimit-Remaining', 'X-RateLimit-Reset']) {
      const val = upstream.headers.get(h);
      if (val) outHeaders.set(h, val);
    }
    if (lastRetryAfter && !outHeaders.has('Retry-After')) {
      outHeaders.set('Retry-After', lastRetryAfter);
    }

    return new Response(body, {
      status: upstream.status,
      headers: outHeaders
    });
  }
};