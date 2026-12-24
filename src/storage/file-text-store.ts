import { File, Paths } from 'expo-file-system';

import type { TextStore } from './text-store';

/**
 * 폰의 앱 전용 폴더에 있는 파일 하나에 저장한다(expo-file-system, Expo 기본 모듈).
 * 쓰는 도중 앱이 꺼져도 원본이 깨지지 않게, 임시 파일에 다 쓴 다음 원본 자리로 옮긴다.
 *
 * File 객체는 매번 새로 만든다. move() 는 그 객체의 경로를 옮긴 곳으로 바꿔 버리므로,
 * 하나를 계속 들고 있으면 두 번째 저장부터 "임시 파일"이 사실은 원본을 가리키게 된다.
 */
export class FileTextStore implements TextStore {
  constructor(private readonly fileName: string) {}

  private main() {
    return new File(Paths.document, this.fileName);
  }

  private temp() {
    return new File(Paths.document, `${this.fileName}.tmp`);
  }

  async read(): Promise<string | null> {
    const main = this.main();
    if (main.exists) return main.text();
    // 옮기기 직전에 꺼졌다면 임시 파일이 최신이다.
    const temp = this.temp();
    if (temp.exists) return temp.text();
    return null;
  }

  async write(text: string): Promise<void> {
    const temp = this.temp();
    if (!temp.exists) temp.create();
    await temp.write(text);
    await temp.move(this.main(), { overwrite: true });
  }
}
