import { Alert, AlertButton } from 'react-native';
import { useLanguageStore } from '../stores/languageStore';
import { translateText } from './translate';

let installed = false;

/**
 * Alert.alert() is available on native and a no-op on web/PWA. On native, route
 * its title/message/button copy through the same phrase dictionary as the rest
 * of the UI so dialogs follow the selected language too.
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

    return original(localizedTitle, localizedMessage, localizedButtons, options);
  };
};
