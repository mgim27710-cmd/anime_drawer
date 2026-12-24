import Constants from 'expo-constants';

const PORT = 3000;

/**
 * 서버 주소. EXPO_PUBLIC_API_URL 이 있으면 그것(배포 서버),
 * 없으면 개발 중인 PC(Expo 개발 서버와 같은 주소)의 3000번 포트를 쓴다.
 * 그래서 폰에서 QR 로 열어도 PC 의 IP 를 직접 적지 않아도 된다.
 */
export function serverUrl(env = process.env.EXPO_PUBLIC_API_URL, hostUri = Constants.expoConfig?.hostUri): string {
  if (env) return env.replace(/\/+$/, '');
  const host = hostUri?.split(':')[0] || 'localhost';
  return `http://${host}:${PORT}`;
}
