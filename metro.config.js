const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 마이그레이션 .sql 파일을 import할 수 있게 한다 (babel inline-import와 짝).
config.resolver.sourceExts.push('sql');
// 웹에서 expo-sqlite는 WebAssembly로 돈다. 웹 화면 확인용.
config.resolver.assetExts.push('wasm');

// 웹 expo-sqlite가 SharedArrayBuffer를 쓰려면 이 헤더가 필요하다 (Expo 문서 SQLite > Web setup).
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
