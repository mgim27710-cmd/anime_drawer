import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/theme';

type Props = { value: number | null; onChange: (value: number | null) => void; size?: number };

/** 별 5개. 별의 왼쪽 절반을 누르면 0.5점, 오른쪽 절반을 누르면 1점 단위. */
export function RatingInput({ value, onChange, size = 34 }: Props) {
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = value == null ? 0 : Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <View key={n} style={{ width: size, height: size }}>
            <Text style={[styles.star, { fontSize: size, lineHeight: size, color: colors.starEmpty }]}>★</Text>
            <View style={[StyleSheet.absoluteFill, { width: size * fill, overflow: 'hidden' }]}>
              <Text style={[styles.star, { fontSize: size, lineHeight: size, color: colors.star }]}>★</Text>
            </View>
            <Pressable
              accessibilityLabel={`${n - 0.5}점`}
              style={[styles.half, { left: 0 }]}
              onPress={() => onChange(n - 0.5)}
            />
            <Pressable accessibilityLabel={`${n}점`} style={[styles.half, { right: 0 }]} onPress={() => onChange(n)} />
          </View>
        );
      })}
      <Text style={styles.value}>{value == null ? '-' : value.toFixed(1)}</Text>
      {value != null && (
        <Pressable onPress={() => onChange(null)} hitSlop={8}>
          <Text style={styles.clear}>지우기</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  star: { position: 'absolute', left: 0, top: 0, includeFontPadding: false },
  half: { position: 'absolute', top: 0, bottom: 0, width: '50%' },
  value: { marginLeft: spacing.sm, fontSize: 16, fontWeight: '600', color: colors.text, minWidth: 28 },
  clear: { marginLeft: spacing.sm, color: colors.textSecondary, fontSize: 13 },
});
