import { Alert, AlertButton, Platform } from 'react-native';
import { useLanguageStore } from '../stores/languageStore';
import { translateText } from './translate';

let installed = false;

/**
 * Alert.alert() is available on native and a no-op on web/PWA.
 * - On native: translate title/message/button copy through the phrase dictionary.
 * - On web/PWA: polyfill using window.confirm / window.alert so confirmation
 *   prompts, errors, and post-alert callbacks (e.g. receipt PDF) work reliably.
 */
export const installAlertTranslation = (): void => {
  if (installed) return;
  installed = true;

  const original = Alert.alert.bind(Alert);

  Alert.alert = (
    title?: string,
    message?: string,
    buttons?: AlertButton[],
    options?: { cancelable?: boolean; onDismiss?: () => void }
  ) => {
    const language = useLanguageStore.getState().language;
    const localizedTitle = typeof title === 'string' ? translateText(title, language) : title;
    const localizedMessage = typeof message === 'string' ? translateText(message, language) : message;
    const localizedButtons = Array.isArray(buttons)
      ? buttons.map((button) => ({
          ...button,
          text: typeof button?.text === 'string' ? translateText(button.text, language) : button?.text,
        }))
      : buttons;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const text = [localizedTitle, localizedMessage].filter(Boolean).join('\n\n');
      const btnList = Array.isArray(localizedButtons) ? localizedButtons : [];
      const cancelBtn = btnList.find((b) => b.style === 'cancel');
      const confirmBtn =
        btnList.find((b) => b.style !== 'cancel') ?? btnList[btnList.length - 1];

      if (btnList.length > 1 || (cancelBtn && confirmBtn)) {
        const accepted = window.confirm(text);
        if (accepted) {
          confirmBtn?.onPress?.();
        } else {
          cancelBtn?.onPress?.();
        }
      } else {
        window.alert(text);
        confirmBtn?.onPress?.();
      }
      return;
    }

    return original(localizedTitle, localizedMessage, localizedButtons, options);
  };
};
