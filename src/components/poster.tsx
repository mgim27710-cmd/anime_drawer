import { Image } from 'expo-image';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { colors, radius } from '@/theme';

type Props = { uri: string | null; title: string; style?: ViewStyle };

/** 2:3 포스터. 이미지가 없으면 제목 첫 글자로 빈자리를 채운다. */
export function Poster({ uri, title, style }: Props) {
  return (
    <View style={[styles.frame, style]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <Text style={styles.initial}>{title.trim().charAt(0) || '?'}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    aspectRatio: 2 / 3,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 28, fontWeight: '700', color: colors.textSecondary },
});
