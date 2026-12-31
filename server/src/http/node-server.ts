import { createServer, type IncomingMessage, type Server } from 'node:http';

import type { ApiHandler } from './api';

const MAX_BODY = 64 * 1024;

class BodyError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new BodyError(413, '요청이 너무 큽니다.');
    chunks.push(chunk as Buffer);
  }
  if (size === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new BodyError(400, 'JSON 형식이 아닙니다.');
  }
}

/** ApiHandler 를 Node 기본 http 서버에 붙이는 어댑터. 프레임워크 없이 쓴다. */
export function createNodeServer(handle: ApiHandler): Server {
  return createServer(async (req, res) => {
    // 웹 화면(다른 포트)에서도 부를 수 있게 허용한다. 쿠키가 아니라 Bearer 토큰을 쓰므로
    // 다른 사이트가 사용자의 로그인 상태를 빌려 쓸 수 없다.
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    let status: number;
    let body: unknown;
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const parsed = await readJson(req);
      ({ status, body } = await handle({ method: req.method ?? 'GET', path: url.pathname, query: url.searchParams, authorization: req.headers.authorization, body: parsed }));
    } catch (e) {
      if (!(e instanceof BodyError)) throw e;
      status = e.status;
      body = { error: 'bad_request', message: e.message };
    }
    if (body === undefined) {
      res.writeHead(status).end();
    } else {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
    }
  });
}
