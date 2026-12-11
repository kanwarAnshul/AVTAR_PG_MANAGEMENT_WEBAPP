import React, { useState, useEffect } from 'react';
import { Redirect, router } from 'expo-router';
import { useAuthStore } from '../src/stores/authStore';
import { LoadingView } from '../src/components/ui';
import {
  fetchTerms,
  fetchTermsGateEnabled,
  fetchTermsUpdatedAt,
  getRegistrationStatus,
} from '../src/services/messaging';

type GateState = 'idle' | 'checking' | 'allow' | 'required';
type ApprovalState = 'idle' | 'checking' | 'allow' | 'pending';

export default function Index() {
  const { session, profile, isInitialized, configError, signOut, refreshProfile } = useAuthStore();
  const [safetyReady, setSafetyReady] = useState(false);
  const [gate, setGate] = useState<GateState>('idle');
  const [approval, setApproval] = useState<ApprovalState>('idle');

  const sessionId = session?.user?.id ?? null;
  const profileId = profile?.id ?? null;
  const profileRole = profile?.role ?? null;
  const termsAcceptedAt = profile?.terms_accepted_at ?? null;

  useEffect(() => {
    const timer = setTimeout(() => setSafetyReady(true), 2500);
    return () => clearTimeout(timer);
  }, []);

  // If a session exists but the profile has not arrived yet (slow network or a
  // deep link straight into a portal), fetch it so the role router does not
  // briefly fall through to the tenant portal.
  useEffect(() => {
    if (session && !profile) {
      refreshProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, profile?.id]);

  // ── Owner approval gate (tenants only) ──────────────────────
  // The profile row is created at signup, but a tenant may only enter
  // the app once the owner has approved the submitted registration.
  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (!sessionId || !profileId) return;
      if (profileRole !== 'tenant') {
        if (alive) setApproval('allow');
        return;
      }
      if (alive) setApproval('checking');
      try {
        const status = await getRegistrationStatus();
        if (!alive) return;
        if (!status) {
          // Account confirmed but KYC not submitted yet — finish registration.
          const category = (session?.user?.user_metadata as any)?.category;
          router.replace(
            category === 'employee'
              ? '/(auth)/register/employee'
              : '/(auth)/register/student'
          );
          return;
        }
        if (status.status !== 'approved') {
          setApproval('pending');
          await signOut();
          if (alive) {
            router.replace({
              pathname: '/(auth)/register/pending',
              params: {
                status: status.status,
                reason: status.reason ?? '',
              },
            } as any);
          }
          return;
        }
        if (alive) setApproval('allow');
      } catch {
        // Never lock a tenant out because of a temporary network issue.
        if (alive) setApproval('allow');
      }
    };
    check();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, profileId, profileRole]);

  // ── Terms & Conditions gate (tenants only) ──────────────────
  // A tenant must accept the Terms once, and again whenever the owner
  // updates the terms text. Wardens and the owner are never gated.
  useEffect(() => {
    let alive = true;

    const check = async () => {
      if (!sessionId || !profileId) return;
      if (profileRole !== 'tenant') {
        if (alive) setGate('allow');
        return;
      }
      if (alive) setGate('checking');
      try {
        const [enabled, terms, updatedAt] = await Promise.all([
          fetchTermsGateEnabled(),
          fetchTerms(),
          fetchTermsUpdatedAt(),
        ]);
        if (!alive) return;
        if (!enabled || !terms.trim()) {
          setGate('allow'); // gate switched off, or nothing published yet
          return;
        }
        const acceptedAt = termsAcceptedAt ? new Date(termsAcceptedAt).getTime() : 0;
        const changedAt = updatedAt ? new Date(updatedAt).getTime() : 0;
        setGate(acceptedAt >= changedAt ? 'allow' : 'required');
      } catch {
        if (alive) setGate('allow'); // never lock a user out on a blip
      }
    };

    check();
    return () => {
      alive = false;
    };
  }, [sessionId, profileId, profileRole, termsAcceptedAt]);

  if (!isInitialized && !safetyReady) {
    return <LoadingView message="Starting AVTAR PG..." />;
  }

  // Approval/terms checks must stay ahead of the "no session" redirect.
  // A pending tenant is signed out by the gate below; if the session check
  // wins that render race, the user is bounced to Welcome instead of the
  // exact "Pending your approval then you can login it" screen.
  if (approval === 'checking' || approval === 'pending') {
    return <LoadingView message="Checking owner approval..." />;
  }
  if (gate === 'checking') {
    return <LoadingView message="Checking Terms & Conditions..." />;
  }
  if (gate === 'required') {
    return <Redirect href="/(auth)/terms-accept" />;
  }

  if (!session) return <Redirect href="/(auth)/welcome" />;

  // Real auth only: no session means welcome; role from live profile.
  if (configError) return <Redirect href="/(auth)/welcome" />;

  // Give the profile (and therefore the role) a moment to arrive so a
  // tenant is never routed past the terms gate on a slow start.
  if (session && !profile && !safetyReady) {
    return <LoadingView message="Loading your account..." />;
  }

  // Role-based redirect
  switch (profile?.role) {
    case 'owner':  return <Redirect href="/owner/home" />;
    case 'warden': return <Redirect href="/warden/home" />;
    default:       return <Redirect href="/tenant/home" />;
  }
}
