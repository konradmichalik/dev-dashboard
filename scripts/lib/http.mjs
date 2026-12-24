/** Small fetch layer: timeouts, bounded retries with backoff, typed HTTP errors. */

const TIMEOUT_MS = 15_000;
const MAX_RETRY_DELAY_MS = 30_000;
const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);
const USER_AGENT = 'dev-dashboard (+https://github.com/konradmichalik/dev-dashboard)';

export class HttpError extends Error {
  constructor(status, statusText, url) {
    super(`${status} ${statusText} — ${url}`);
    this.name = 'HttpError';
    this.status = status;
  }
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Honour Retry-After (seconds) when present, otherwise back off exponentially. (pure) */
export function retryDelay(retryAfter, attempt) {
  const seconds = Number(retryAfter);
  const delay = retryAfter && Number.isFinite(seconds) ? seconds * 1000 : 500 * 2 ** (attempt - 1);
  return Math.min(delay, MAX_RETRY_DELAY_MS);
}

/** fetch() with a hard timeout and retries for transient failures only. */
export async function request(url, init = {}, attempts = 3) {
  const options = {
    ...init,
    headers: { 'User-Agent': USER_AGENT, ...init.headers },
  };
  for (let attempt = 1; ; attempt++) {
    const last = attempt >= attempts;
    let res;
    try {
      res = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (err) {
      if (last) throw new Error(`${err.name} — ${url}`, { cause: err });
      await sleep(retryDelay(null, attempt));
      continue;
    }
    if (res.ok) return res;
    // 403 is only worth retrying when the server says it is a rate limit.
    const rateLimited = res.status === 403 && res.headers.has('retry-after');
    if (last || !(RETRYABLE.has(res.status) || rateLimited)) {
      throw new HttpError(res.status, res.statusText, url);
    }
    await sleep(retryDelay(res.headers.get('retry-after'), attempt));
  }
}

export async function getJson(url, init) {
  return (await request(url, init)).json();
}

/** Promise.all with a concurrency cap; preserves input order. */
export async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
