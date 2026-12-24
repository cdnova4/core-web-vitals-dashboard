export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetches a URL, retrying with exponential backoff (plus jitter) on 429 and
 * 5xx responses or network errors. Any other status is returned as-is for
 * the caller to inspect (e.g. a 404 from CrUX means "no data", not a failure).
 */
export async function fetchWithRetry(
  url: string,
  init?: RequestInit,
  opts: RetryOptions = {}
): Promise<Response> {
  const retries = opts.retries ?? 4;
  const baseDelayMs = opts.baseDelayMs ?? 500;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    let res: Response | null = null;
    try {
      res = await fetch(url, init);
    } catch (err) {
      lastError = err;
    }

    const shouldRetry = res ? res.status === 429 || res.status >= 500 : true;

    if (res && !shouldRetry) {
      return res;
    }

    if (attempt === retries) {
      if (res) return res;
      throw lastError instanceof Error
        ? lastError
        : new Error(`Request to ${url} failed after ${retries + 1} attempts`);
    }

    const retryAfterHeader = res?.headers.get("retry-after");
    const retryAfterMs = retryAfterHeader ? Number(retryAfterHeader) * 1000 : NaN;
    const backoffMs = baseDelayMs * 2 ** attempt + Math.random() * 250;
    await sleep(Number.isFinite(retryAfterMs) ? retryAfterMs : backoffMs);
  }

  // Unreachable, but keeps TypeScript satisfied.
  throw lastError instanceof Error ? lastError : new Error(`Request to ${url} failed`);
}
