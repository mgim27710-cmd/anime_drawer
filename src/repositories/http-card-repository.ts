import { ApiError, type ApiClient, type ApiRequestOptions } from '@/api/http-client';
import { CardNotFoundError, CardValidationError, DuplicateCardError, type AnimeCard, type CardId, type CardPatch, type NewCardInput } from '@/domain/card';
import type { CardRepository } from '@/domain/card-repository';
import { prepareCardPatch, prepareNewCard } from '@/domain/card-rules';

const revive = (c: any): AnimeCard => ({ ...c, createdAt: new Date(c.createdAt), updatedAt: new Date(c.updatedAt) });

/**
 * 서버(API)에 카드를 저장하는 구현. 서버 에러를 도메인 에러로 바꿔서, 화면은 저장 방식을 몰라도 된다.
 * 로그인이 풀리면(401) onUnauthorized 를 부른다.
 */
export class HttpCardRepository implements CardRepository {
  constructor(
    private readonly api: ApiClient,
    private readonly token: string,
    private readonly onUnauthorized: () => void = () => undefined,
  ) {}

  async create(input: NewCardInput): Promise<AnimeCard> {
    // 보내기 전에 검증한다. JSON 은 NaN 을 null 로 바꿔 버려서 서버에서는 틀린 값인지 알 수 없다.
    return revive((await this.send('POST', '/cards', { body: prepareNewCard(input) })).card);
  }

  async get(id: CardId): Promise<AnimeCard | undefined> {
    try {
      return revive((await this.send('GET', `/cards/${id}`)).card);
    } catch (e) {
      if (e instanceof CardNotFoundError) return undefined;
      throw e;
    }
  }

  async list(): Promise<AnimeCard[]> {
    return (await this.send('GET', '/cards')).cards.map(revive);
  }

  async update(id: CardId, patch: CardPatch): Promise<AnimeCard> {
    return revive((await this.send('PATCH', `/cards/${id}`, { body: prepareCardPatch(patch) }, id)).card);
  }

  async delete(id: CardId): Promise<void> {
    await this.send('DELETE', `/cards/${id}`);
  }

  private async send(method: string, path: string, options: ApiRequestOptions = {}, id: CardId = 0): Promise<any> {
    try {
      return await this.api(method, path, { ...options, token: this.token });
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      if (e.status === 401) this.onUnauthorized();
      if (e.code === 'validation') throw new CardValidationError(e.message);
      if (e.code === 'duplicate') throw new DuplicateCardError(Number(e.body?.existingId));
      if (e.code === 'card_not_found') throw new CardNotFoundError(id || Number(path.split('/').pop()));
      throw e;
    }
  }
}
