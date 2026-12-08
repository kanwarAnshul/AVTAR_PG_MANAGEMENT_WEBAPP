import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Text from '../../../src/components/ui/AppText';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, BorderRadius } from '../../../src/constants/theme';
import { useThemeStore } from '../../../src/stores/themeStore';

/**
 * Approval gate screen. Shown after registration AND when a tenant tries
 * to sign in before the Super Admin approves their submitted details.
 * Login is only available after approval of the owner.
 */
export default function PendingScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const params = useLocalSearchParams<{ status?: string; reason?: string }>();
  const status = params.status ?? 'pending';
  const reason = (params.reason ?? '').trim();

  const rejected = status === 'rejected';
  const resubmission = status === 'resubmission';
  const emailConfirmation = status === 'email_confirmation';

  const title = emailConfirmation
    ? 'Confirm Your Email'
    : rejected
    ? 'Registration Not Approved'
    : resubmission
    ? 'Please Resubmit Your Details'
    : 'Pending your approval then you can login it';

  const subtitle = emailConfirmation
    ? 'Your account was created. Open the confirmation email from Supabase, tap the link, then sign in — the app will take you back here to upload your KYC documents and submit them for owner approval.'
    : rejected
    ? reason
      ? `Owner reason: ${reason}. Contact the PG office to correct your details.`
      : 'The owner did not approve this registration. Contact the PG office.'
    : resubmission
    ? 'Update your details and submit them again for owner approval.'
    : 'Your details have been sent to the owner. Login unlocks only after the owner approves your registration.';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={styles.container}>
        <Text style={styles.icon}>{emailConfirmation ? '📧' : rejected ? '⛔' : '⏳'}</Text>
        <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>

        <View style={[styles.timeline, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}>
          {emailConfirmation ? (
            <>
              <TimelineStep icon="📧" label="Confirm your email" active />
              <TimelineStep icon="📄" label="Upload KYC details" />
              <TimelineStep icon="👑" label="Owner approval" />
              <TimelineStep icon="🎉" label="Login unlocked" />
            </>
          ) : (
            <>
              <TimelineStep icon="✅" label="All details submitted" done />
              <TimelineStep
                icon="🔍"
                label="Owner review"
                active={!rejected && !resubmission}
                done={rejected || resubmission}
              />
              <TimelineStep icon="👑" label="Owner approval" active={resubmission} />
              <TimelineStep icon="🎉" label="Login unlocked" />
            </>
          )}
        </View>

        <View style={[styles.infoBox, { backgroundColor: Colors.info + '15', borderColor: Colors.info + '30' }]}>
          <Text style={[styles.infoText, { color: theme.info }]}>
            📧 A notification is sent to you as soon as the owner makes a decision. You can safely close this screen.
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => router.replace('/(auth)/login')}
          style={[styles.btn, { backgroundColor: Colors.primary }]}
        >
          <Text style={styles.btnText}>Back to Login</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const TimelineStep: React.FC<{ icon: string; label: string; done?: boolean; active?: boolean }> = ({
  icon, label, done, active,
}) => {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  return (
    <View style={styles.step}>
      <Text style={[styles.stepIcon, { opacity: done || active ? 1 : 0.4 }]}>{icon}</Text>
      <Text style={[styles.stepLabel, {
        color: done ? Colors.success : active ? Colors.primary : theme.textMuted,
        fontFamily: active ? Typography.fontFamily.semiBold : Typography.fontFamily.regular,
      }]}>{label}</Text>
      {active && <View style={[styles.activeDot, { backgroundColor: Colors.primary }]} />}
    </View>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 72, marginBottom: Spacing.xl },
  title: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.xl, textAlign: 'center', marginBottom: Spacing.sm },
  subtitle: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.base, textAlign: 'center', marginBottom: Spacing['3xl'], lineHeight: 22 },
  timeline: { width: '100%', borderRadius: BorderRadius.xl, borderWidth: 1, padding: Spacing.base, marginBottom: Spacing.xl, gap: Spacing.base },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  stepIcon: { fontSize: 20 },
  stepLabel: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.sm, flex: 1 },
  activeDot: { width: 8, height: 8, borderRadius: 4 },
  infoBox: { width: '100%', padding: Spacing.md, borderRadius: BorderRadius.lg, borderWidth: 1, marginBottom: Spacing.xl },
  infoText: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.sm, lineHeight: 20 },
  btn: { paddingVertical: Spacing.md, paddingHorizontal: Spacing['3xl'], borderRadius: BorderRadius.lg },
  btnText: { color: '#FFF', fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.base },
});
