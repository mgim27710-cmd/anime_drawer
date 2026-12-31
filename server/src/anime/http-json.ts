export type GetJson = (url: string) => Promise<unknown>;

type Options = {
  fetch?: (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'headers' | 'json'>>;
  sleep?: (ms: number) => Promise<void>;
  /** 다시 시도까지 모두 합친 제한 시간. 앱이 10초를 기다리므로 그보다 짧아야 한다. */
  totalMs?: number;
  now?: () => number;
};

const MAX_RETRIES = 2;
const DEFAULT_WAIT_MS = 1_000;

/** Retry-After 는 초 또는 날짜로 온다. */
export function retryAfterMs(header: string | null, now: number): number {
  if (!header) return DEFAULT_WAIT_MS;
  const ms = /^\d+$/.test(header.trim()) ? Number(header) * 1000 : Date.parse(header) - now;
  return Number.isNaN(ms) ? DEFAULT_WAIT_MS : Math.max(0, ms);
}

/** 외부 API 에서 JSON 을 읽는다. 429 면 Retry-After 만큼 기다렸다 최대 2번 다시 한다. 제한 시간을 넘길 것 같으면 바로 포기한다. */
export function createGetJson({
  fetch: fetchImpl = fetch,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  totalMs = 8_000,
  now = Date.now,
}: Options = {}): GetJson {
  return async (url) => {
    const deadline = now() + totalMs;
    for (let attempt = 0; ; attempt++) {
      const res = await fetchImpl(url, {
        headers: { Accept: 'application/vnd.api+json, application/json' },
        signal: AbortSignal.timeout(Math.max(1, deadline - now())),
      });
      if (res.ok) return res.json();
      const wait = retryAfterMs(res.headers.get('retry-after'), now());
      if (res.status !== 429 || attempt >= MAX_RETRIES || now() + wait >= deadline) throw new Error(`외부 API 응답 ${res.status}`);
      await sleep(wait);
    }
  };
}
