import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/**
 * 갤러리에서 포스터를 고르고 앱 전용 폴더로 복사한 뒤 그 주소를 돌려준다.
 * 이미지 선택기가 주는 주소는 임시 캐시라 언젠가 지워지므로, 복사해 둬야 카드 포스터가 사라지지 않는다.
 * 사용자가 취소하면 null.
 */
export async function pickPoster(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [2, 3], // 애니 포스터 비율
    quality: 0.8,
  });
  if (result.canceled || !result.assets[0]) return null;
  const picked = result.assets[0].uri;

  // 웹에는 앱 전용 폴더가 없어서 고른 주소를 그대로 쓴다(웹은 화면 확인용).
  if (Platform.OS === 'web') return picked;

  const dir = new Directory(Paths.document, 'posters');
  if (!dir.exists) dir.create({ intermediates: true });
  const ext = picked.split('.').pop()?.split('?')[0] || 'jpg';
  const dest = new File(dir, `${Date.now()}.${ext}`);
  new File(picked).copy(dest);
  return dest.uri;
}

/** 카드를 지우거나 포스터를 바꿀 때 예전 파일을 정리한다. 앱 폴더 밖 파일은 건드리지 않는다. */
export function deletePosterFile(uri: string | null | undefined) {
  if (!uri || Platform.OS === 'web') return;
  try {
    const postersDir = new Directory(Paths.document, 'posters').uri;
    if (!uri.startsWith(postersDir)) return;
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // 파일 정리 실패는 카드 데이터에 영향이 없으므로 무시한다.
  }
}
