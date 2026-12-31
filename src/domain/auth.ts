/** 로그인 도메인. 화면은 이 인터페이스만 알고 HTTP 를 모른다. */
export type LoginSession = { token: string };

export interface AuthClient {
  signUp(email: string, password: string): Promise<LoginSession>;
  logIn(email: string, password: string): Promise<LoginSession>;
  logOut(token: string): Promise<void>;
}

/** 로그인 토큰 보관. 폰은 보안 저장소, 웹은 localStorage. */
export interface TokenStore {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
}
