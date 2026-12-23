import { Alert, Platform } from 'react-native';

/** 확인 창. 웹에서는 Alert 버튼이 동작하지 않아서 브라우저 confirm을 쓴다. */
export function confirm(title: string, message: string, okLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: '취소', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export function showError(message: string) {
  if (Platform.OS === 'web') window.alert(message);
  else Alert.alert('알림', message);
}
