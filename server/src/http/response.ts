export type ApiResponse = { status: number; body?: unknown };

export const json = (status: number, body?: unknown): ApiResponse => ({ status, body });
export const error = (status: number, code: string, message: string, extra?: object) => json(status, { error: code, message, ...extra });
export const methodNotAllowed = () => error(405, 'method_not_allowed', '지원하지 않는 요청입니다.');

export const field = (body: unknown, key: string): unknown =>
  typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[key] : undefined;
