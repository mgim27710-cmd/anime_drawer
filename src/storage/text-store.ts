/**
 * 문자열 하나를 읽고 쓰는 가장 작은 저장 통로. 카드 저장소는 이 인터페이스만 알고,
 * 실제로 폰 파일에 쓰는지, 브라우저에 쓰는지, 메모리에 두는지는 모른다.
 */
export interface TextStore {
  /** 아직 저장한 적이 없으면 null. */
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
}

/** 테스트용. 앱을 끄면 사라진다. */
export class MemoryTextStore implements TextStore {
  constructor(public text: string | null = null) {}
  async read() {
    return this.text;
  }
  async write(text: string) {
    this.text = text;
  }
}
