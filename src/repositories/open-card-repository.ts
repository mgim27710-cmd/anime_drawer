import { Platform } from 'react-native';

import type { CardRepository } from '@/domain/card-repository';
import { FileTextStore } from '@/storage/file-text-store';
import { WebTextStore } from '@/storage/web-text-store';

import { JsonCardRepository } from './json-card-repository';

const CARDS_FILE = 'cards.json';

/**
 * 앱이 쓸 카드 저장소를 고른다. 어떤 구현을 쓸지 아는 곳은 여기 한 군데다.
 * 서버(AWS) 저장소를 붙일 때도 이 함수만 바뀌고 화면은 그대로다.
 */
export function openCardRepository(): Promise<CardRepository> {
  const store = Platform.OS === 'web' ? new WebTextStore(CARDS_FILE) : new FileTextStore(CARDS_FILE);
  return JsonCardRepository.open(store);
}
