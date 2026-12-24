import type { TextStore } from './text-store';

/** 웹 화면 확인용. 웹에는 앱 전용 폴더가 없어 브라우저 localStorage에 둔다. */
export class WebTextStore implements TextStore {
  constructor(private readonly key: string) {}
  async read() {
    return globalThis.localStorage.getItem(this.key);
  }
  async write(text: string) {
    globalThis.localStorage.setItem(this.key, text);
  }
}
