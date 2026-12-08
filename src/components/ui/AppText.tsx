import React from 'react';
import { Text as RNText, TextProps } from 'react-native';
import { useLanguageStore } from '../../stores/languageStore';
import { translateChildren } from '../../i18n/translate';

/**
 * Drop-in replacement for react-native's <Text> that translates string
 * children into the selected app language. The English source string stays in
 * the screen code, so there is a single source of truth for every label.
 */
export const AppText = React.forwardRef<React.ElementRef<typeof RNText>, TextProps>(
  ({ children, ...props }, ref) => {
    const language = useLanguageStore((state) => state.language);
    return (
      <RNText ref={ref} {...props}>
        {translateChildren(children, language) as React.ReactNode}
      </RNText>
    );
  }
);

AppText.displayName = 'AppText';

export default AppText;
