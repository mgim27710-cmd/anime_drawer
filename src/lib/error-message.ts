import { ApiError, NetworkError } from '@/api/http-client';
import { CardValidationError, DuplicateCardError } from '@/domain/card';

/** 사용자에게 보여 줄 문장. 우리가 만든 에러는 그 문장을, 그 밖은 기본 문장을 쓴다. */
export function errorMessage(e: unknown, fallback: string): string {
  const known = e instanceof NetworkError || e instanceof ApiError || e instanceof CardValidationError || e instanceof DuplicateCardError;
  return known ? e.message : fallback;
}
