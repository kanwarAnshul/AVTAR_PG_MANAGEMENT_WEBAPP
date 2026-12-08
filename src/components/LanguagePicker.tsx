import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import Text from './ui/AppText';
import { Colors, Typography, Spacing, BorderRadius } from '../constants/theme';
import { useThemeStore } from '../stores/themeStore';
import { useI18n } from '../hooks/useI18n';

export const LanguagePicker: React.FC = () => {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { t, language, setLanguage, options } = useI18n();

  return (
    <View>
      <Text style={[styles.title, { color: theme.text }]}>{t('language')}</Text>
      <Text style={[styles.hint, { color: theme.textSecondary }]}>{t('languageHint')}</Text>
      <View style={styles.grid}>
        {options.map((opt) => {
          const active = opt.code === language;
          return (
            <TouchableOpacity
              key={opt.code}
              onPress={() => setLanguage(opt.code)}
              style={[
                styles.chip,
                { borderColor: active ? Colors.primary : theme.border, backgroundColor: active ? Colors.primary + '18' : theme.surfaceAlt },
              ]}
            >
              <Text style={[styles.native, { color: active ? Colors.primary : theme.text }]}>{opt.nativeLabel}</Text>
              <Text style={[styles.label, { color: theme.textSecondary }]}>{opt.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  title: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm, marginBottom: 2 },
  hint: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, lineHeight: 18, marginBottom: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md, borderRadius: BorderRadius.lg, borderWidth: 1, minWidth: 96 },
  native: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
  label: { fontFamily: Typography.fontFamily.regular, fontSize: 10, marginTop: 2 },
});
