import { Alert, AlertButton, Platform } from 'react-native';

/**
 * Cross-platform alert helper.
 * react-native-web's Alert.alert() is a no-op, so on web we surface browser
 * feedback and run the primary button callback cleanly.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }

  const text = message ? `${title}\n\n${message}` : title;
  if (typeof window !== 'undefined' && typeof window.alert === 'function') {
    window.alert(text);
  }

  const primary = buttons?.find((b) => b.style !== 'cancel') ?? buttons?.[0];
  primary?.onPress?.();
}
