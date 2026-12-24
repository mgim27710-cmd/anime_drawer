import { createHash, randomBytes } from 'node:crypto';

/** 로그인 토큰. 원문은 앱에만 주고, DB 에는 SHA-256 값만 저장한다. */
export const newSessionToken = (): string => randomBytes(32).toString('base64url');
export const hashToken = (token: string): Buffer => createHash('sha256').update(token).digest();
