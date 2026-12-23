import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Field, Input } from '@/components/form';
import { Poster } from '@/components/poster';
import { CardValidationError } from '@/domain/card';
import { showError } from '@/lib/confirm';
import { deletePosterFile, pickPoster } from '@/lib/poster-file';
import { useCardWriter } from '@/providers/repository-provider';
import { colors, spacing } from '@/theme';

/** 검색에 없는 작품을 직접 넣는 화면. 별점·감상은 저장 후 상세 화면에서 채운다. */
export default function NewCardScreen() {
  const [title, setTitle] = useState('');
  const [titleKorean, setTitleKorean] = useState('');
  const [poster, setPoster] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const cardWriter = useCardWriter();

  const choosePoster = async () => {
    const uri = await pickPoster();
    if (!uri) return;
    deletePosterFile(poster); // 다시 고르면 앞에 복사해 둔 파일은 필요 없다.
    setPoster(uri);
  };

  const save = async () => {
    setSaving(true);
    try {
      const card = await cardWriter.create({ titleOriginal: title, titleKorean, localPosterPath: poster });
      router.replace({ pathname: '/card/[id]', params: { id: String(card.id) } });
    } catch (e) {
      showError(e instanceof CardValidationError ? e.message : '저장하지 못했어요.');
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Pressable onPress={choosePoster} style={styles.posterWrap} accessibilityLabel="포스터 고르기">
        <Poster uri={poster} title={titleKorean || title || '+'} style={{ width: '100%' }} />
        <Text style={styles.posterHint}>{poster ? '포스터 바꾸기' : '갤러리에서 포스터 고르기'}</Text>
      </Pressable>

      <Field label="제목 (필수)">
        <Input value={title} onChangeText={setTitle} placeholder="예: Sousou no Frieren" autoFocus />
      </Field>
      <Field label="한국어 제목">
        <Input value={titleKorean} onChangeText={setTitleKorean} placeholder="예: 장송의 프리렌" />
      </Field>

      <View style={styles.actions}>
        <Button title="저장" onPress={save} disabled={saving || !title.trim()} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, backgroundColor: colors.background },
  posterWrap: { alignSelf: 'center', width: 140, alignItems: 'center', gap: spacing.sm },
  posterHint: { fontSize: 13, color: colors.accent, fontWeight: '600' },
  actions: { marginTop: spacing.sm },
});
