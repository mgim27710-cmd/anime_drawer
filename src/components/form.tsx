import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { WATCH_STATUSES, type WatchStatus } from '@/domain/card';
import { STATUS_LABELS } from '@/lib/card-fields';
import { colors, radius, spacing } from '@/theme';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.textSecondary} {...props} style={[styles.input, props.style]} />;
}

export function StatusPicker({ value, onChange }: { value: WatchStatus; onChange: (s: WatchStatus) => void }) {
  return (
    <View style={styles.chips}>
      {WATCH_STATUSES.map((s) => {
        const selected = s === value;
        return (
          <Pressable
            key={s}
            onPress={() => onChange(s)}
            style={[styles.chip, selected && styles.chipSelected]}
            accessibilityState={{ selected }}>
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{STATUS_LABELS[s]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && { backgroundColor: colors.accent },
        variant === 'secondary' && { backgroundColor: colors.surface },
        variant === 'danger' && { backgroundColor: 'transparent' },
        (pressed || disabled) && { opacity: 0.6 },
      ]}>
      <Text
        style={[
          styles.buttonText,
          variant === 'primary' && { color: colors.accentText },
          variant === 'danger' && { color: colors.danger },
        ]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.background,
  },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 14, color: colors.text },
  chipTextSelected: { color: colors.accentText, fontWeight: '600' },
  button: { borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: spacing.lg, alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600', color: colors.text },
});
