import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { serverUrl } from '@/api/server-url';
import { Button, Field, Input } from '@/components/form';
import { errorMessage } from '@/lib/error-message';
import { useAuth } from '@/providers/auth-provider';
import { colors, spacing } from '@/theme';

/** 이메일 로그인과 가입을 한 화면에서 바꿔 가며 쓴다. */
export default function LoginScreen() {
  const { logIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isSignUp = mode === 'signup';
  const canSubmit = !busy && email.trim() !== '' && password !== '';

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      // 성공하면 _layout 의 보호 경로가 카드 목록으로 바꿔 준다.
      await (isSignUp ? signUp : logIn)(email, password);
    } catch (e) {
      setError(errorMessage(e, '로그인하지 못했어요.'));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.appName}>애니 서랍</Text>
          <Text style={styles.subtitle}>{isSignUp ? '새 계정 만들기' : '내 서랍 열기'}</Text>
        </View>

        <Field label="이메일">
          <Input
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
          />
        </Field>
        <Field label={isSignUp ? '비밀번호 (8자 이상)' : '비밀번호'}>
          <Input
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            onSubmitEditing={submit}
          />
        </Field>

        {error && <Text style={styles.error}>{error}</Text>}

        <Button title={busy ? '잠시만요…' : isSignUp ? '가입하기' : '로그인'} onPress={submit} disabled={!canSubmit} />
        <Pressable
          onPress={() => {
            setMode(isSignUp ? 'login' : 'signup');
            setError(null);
          }}>
          <Text style={styles.link}>{isSignUp ? '이미 계정이 있어요' : '계정 만들기'}</Text>
        </Pressable>

        <Text style={styles.server}>서버: {serverUrl()}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.lg, width: '100%', maxWidth: 420, alignSelf: 'center' },
  header: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xl },
  appName: { fontSize: 28, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textSecondary },
  error: { fontSize: 13, color: colors.danger },
  link: { textAlign: 'center', fontSize: 14, fontWeight: '600', color: colors.accent, paddingVertical: spacing.sm },
  server: { textAlign: 'center', fontSize: 11, color: colors.textSecondary },
});
