import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/**
 * 비밀번호 해시. Node 내장 scrypt 만 쓴다(추가 라이브러리 없음).
 * 저장 형식: scrypt$N$r$p$salt$hash (base64). 나중에 강도를 올려도 옛 해시를 계속 확인할 수 있게 값을 같이 적는다.
 */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, stored: string): Promise<boolean>;
}

type Params = { N: number; r: number; p: number };
const KEY_LEN = 64;

function derive(password: string, salt: Buffer, { N, r, p }: Params): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, KEY_LEN, { N, r, p, maxmem: 256 * N * r }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export class ScryptPasswordHasher implements PasswordHasher {
  /** 기본값은 N=2^15 (약 32MB). 테스트에서는 빠르게 낮춘다. */
  constructor(private readonly params: Params = { N: 2 ** 15, r: 8, p: 1 }) {}

  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await derive(password, salt, this.params);
    const { N, r, p } = this.params;
    return ['scrypt', N, r, p, salt.toString('base64'), key.toString('base64')].join('$');
  }

  async verify(password: string, stored: string): Promise<boolean> {
    const [alg, N, r, p, salt, hash] = stored.split('$');
    if (alg !== 'scrypt' || !salt || !hash) return false;
    const expected = Buffer.from(hash, 'base64');
    const key = await derive(password, Buffer.from(salt, 'base64'), { N: Number(N), r: Number(r), p: Number(p) });
    return key.length === expected.length && timingSafeEqual(key, expected);
  }
}
