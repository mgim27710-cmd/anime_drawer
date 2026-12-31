export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly body?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export class NetworkError extends Error {
  constructor(url: string) {
    super(`서버에 연결할 수 없어요. 서버가 켜져 있는지 확인해 주세요. (${url})`);
  }
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Pick<Response, 'status' | 'text'>>;

export type ApiRequestOptions = { body?: unknown; token?: string };
export type ApiClient = (method: string, path: string, options?: ApiRequestOptions) => Promise<any>;

const TIMEOUT_MS = 10_000;

/** 서버와 JSON 을 주고받는다. 2xx 가 아니면 ApiError, 연결이 안 되면 NetworkError. */
export function createApiClient(baseUrl: string, fetchImpl: FetchLike = fetch): ApiClient {
  return async (method, path, { body, token } = {}) => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    let status: number;
    let text: string;
    try {
      const res = await fetchImpl(baseUrl + path, {
        method,
        headers: {
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: abort.signal,
      });
      status = res.status;
      text = await res.text();
    } catch {
      throw new NetworkError(baseUrl);
    } finally {
      clearTimeout(timer);
    }

    let data: any;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      throw new ApiError(status, 'bad_response', '서버 응답을 읽을 수 없어요.');
    }
    if (status < 200 || status >= 300) {
      throw new ApiError(status, data?.error ?? 'unknown', data?.message ?? '요청에 실패했어요.', data);
    }
    return data;
  };
}
