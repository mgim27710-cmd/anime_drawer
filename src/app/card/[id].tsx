import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Field, Input, StatusPicker } from '@/components/form';
import { Poster } from '@/components/poster';
import { RatingInput } from '@/components/rating-input';
import type { AnimeCard, WatchStatus } from '@/domain/card';
import { displayTitle, isValidDate, posterUri, todayString } from '@/lib/card-fields';
import { confirm, showError } from '@/lib/confirm';
import { errorMessage } from '@/lib/error-message';
import { deletePosterFile, pickPoster } from '@/lib/poster-file';
import { useCardRepository } from '@/providers/repository-provider';
import { colors, spacing } from '@/theme';

type Draft = {
  titleOriginal: string;
  titleKorean: string;
  rating: number | null;
  status: WatchStatus;
  oneLineReview: string;
  watchedAt: string;
  localPosterPath: string | null;
};

const toDraft = (c: AnimeCard): Draft => ({
  titleOriginal: c.titleOriginal,
  titleKorean: c.titleKorean ?? '',
  rating: c.rating,
  status: c.status,
  oneLineReview: c.oneLineReview ?? '',
  watchedAt: c.watchedAt ?? '',
  localPosterPath: c.localPosterPath,
});

export default function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cardId = Number(id);
  const [card, setCard] = useState<AnimeCard | null | undefined>(undefined);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const cards = useCardRepository();
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    cards.get(cardId).then(
      (c) => {
        setCard(c ?? null);
        if (c) setDraft(toDraft(c));
      },
      (e) => setLoadError(errorMessage(e, '카드를 불러오지 못했어요.')),
    );
  }, [cards, cardId]);

  if (loadError) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{loadError}</Text>
      </View>
    );
  }
  if (card === undefined) return null;
  if (card === null || !draft) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>카드를 찾을 수 없어요.</Text>
      </View>
    );
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft({ ...draft, [key]: value });
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(card));
  const dateError = draft.watchedAt.trim() !== '' && !isValidDate(draft.watchedAt.trim());

  const changePoster = async () => {
    const uri = await pickPoster();
    if (!uri) return;
    // 저장 전에 또 바꾸면 중간에 고른 파일은 버린다. 원래 포스터는 저장할 때 정리한다.
    if (draft.localPosterPath !== card.localPosterPath) deletePosterFile(draft.localPosterPath);
    set('localPosterPath', uri);
  };

  const save = async () => {
    setSaving(true);
    try {
      const updated = await cards.update(card.id, draft);
      if (card.localPosterPath && card.localPosterPath !== updated.localPosterPath) deletePosterFile(card.localPosterPath);
      setCard(updated);
      setDraft(toDraft(updated));
    } catch (e) {
      showError(errorMessage(e, '저장하지 못했어요.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirm('카드 삭제', `"${displayTitle(card)}" 카드를 지울까요? 되돌릴 수 없어요.`, '삭제');
    if (!ok) return;
    try {
      await cards.delete(card.id);
    } catch (e) {
      showError(errorMessage(e, '삭제하지 못했어요.'));
      return;
    }
    deletePosterFile(card.localPosterPath);
    if (draft.localPosterPath !== card.localPosterPath) deletePosterFile(draft.localPosterPath);
    router.back();
  };

  const title = displayTitle({ titleKorean: draft.titleKorean, titleEnglish: card.titleEnglish, titleOriginal: draft.titleOriginal });

  return (
    <>
      <Stack.Screen options={{ title: title || '카드' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable onPress={changePoster} style={styles.posterWrap} accessibilityLabel="포스터 바꾸기">
            <Poster uri={posterUri({ localPosterPath: draft.localPosterPath, posterUrl: card.posterUrl })} title={title} style={{ width: '100%' }} />
            <Text style={styles.posterHint}>포스터 바꾸기</Text>
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.bigTitle}>{title}</Text>
            {title !== draft.titleOriginal && <Text style={styles.muted}>{draft.titleOriginal}</Text>}
            {card.source !== 'manual' && <Text style={styles.muted}>출처: {card.source}</Text>}
          </View>
        </View>

        <Field label="별점">
          <RatingInput value={draft.rating} onChange={(v) => set('rating', v)} />
        </Field>
        <Field label="시청 상태">
          <StatusPicker value={draft.status} onChange={(s) => set('status', s)} />
        </Field>
        <Field label="한 줄 감상">
          <Input
            value={draft.oneLineReview}
            onChangeText={(v) => set('oneLineReview', v)}
            placeholder="예: 여운이 오래 남는 작품"
            maxLength={200}
          />
        </Field>
        <Field label="시청 완료일">
          <View style={styles.dateRow}>
            <Input
              style={styles.dateInput}
              value={draft.watchedAt}
              onChangeText={(v) => set('watchedAt', v)}
              placeholder="YYYY-MM-DD"
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
            <Button title="오늘" variant="secondary" onPress={() => set('watchedAt', todayString())} />
          </View>
          {dateError && <Text style={styles.error}>2026-12-23 같은 형식으로 적어 주세요.</Text>}
        </Field>
        <Field label="제목">
          <Input value={draft.titleOriginal} onChangeText={(v) => set('titleOriginal', v)} />
        </Field>
        <Field label="한국어 제목">
          <Input value={draft.titleKorean} onChangeText={(v) => set('titleKorean', v)} placeholder="비우면 영어·원제로 표시" />
        </Field>

        <View style={styles.actions}>
          <Button title={dirty ? '저장' : '저장됨'} onPress={save} disabled={!dirty || saving || dateError || !draft.titleOriginal.trim()} />
          <Button title="카드 삭제" variant="danger" onPress={remove} />
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.xl, backgroundColor: colors.background },
  header: { flexDirection: 'row', gap: spacing.lg },
  posterWrap: { width: 120, alignItems: 'center', gap: spacing.sm },
  posterHint: { fontSize: 12, color: colors.accent, fontWeight: '600' },
  headerText: { flex: 1, gap: spacing.xs, paddingTop: spacing.xs },
  bigTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.textSecondary },
  dateRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  dateInput: { flex: 1 },
  error: { fontSize: 12, color: colors.danger },
  actions: { gap: spacing.sm },
});
