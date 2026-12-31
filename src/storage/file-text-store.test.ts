import { FileTextStore } from './file-text-store';

// 진짜 파일 모듈은 폰에서만 돈다. 경로별 내용을 담는 가짜로 바꿔 "임시 파일에 쓰고 옮기기" 순서를 검사한다.
const mockDisk = new Map<string, string>();
jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(_dir: unknown, name: string) {
      this.uri = `doc/${name}`;
    }
    get exists() {
      return mockDisk.has(this.uri);
    }
    create() {
      if (mockDisk.has(this.uri)) throw new Error('already exists');
      mockDisk.set(this.uri, '');
    }
    async text() {
      return mockDisk.get(this.uri)!;
    }
    async write(t: string) {
      if (!mockDisk.has(this.uri)) throw new Error('no file');
      mockDisk.set(this.uri, t);
    }
    async move(dest: File, opts?: { overwrite?: boolean }) {
      if (mockDisk.has(dest.uri) && !opts?.overwrite) throw new Error('dest exists');
      mockDisk.set(dest.uri, mockDisk.get(this.uri)!);
      mockDisk.delete(this.uri);
      this.uri = dest.uri;
    }
  }
  return { File, Paths: { document: 'doc' } };
});

beforeEach(() => mockDisk.clear());

it('처음에는 null, 쓰면 읽히고, 다시 써도 덮어쓴다', async () => {
  const store = new FileTextStore('cards.json');
  expect(await store.read()).toBeNull();
  await store.write('one');
  await store.write('two');
  expect(await new FileTextStore('cards.json').read()).toBe('two');
  expect([...mockDisk.keys()]).toEqual(['doc/cards.json']);
});

it('옮기기 직전에 꺼져 임시 파일만 남았으면 그것을 읽는다', async () => {
  mockDisk.set('doc/cards.json.tmp', 'latest');
  expect(await new FileTextStore('cards.json').read()).toBe('latest');
});
