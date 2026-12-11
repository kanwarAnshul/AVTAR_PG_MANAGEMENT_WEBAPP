import { create } from 'zustand';
import { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Profile, UserRole } from '../types';

/**
 * Stable device identifier.
 *
 * IMPORTANT: this must return the SAME value for every call during an app
 * session. The previous implementation generated a fresh random UUID on every
 * call, so `initialize()` and the login screen produced different ids.
 * `setSession()` then mistook the current device for "another device" and
 * wiped the just-created session — which is why signing in bounced back.
 *
 * Web: stored in sessionStorage so each TAB gets its own stable id (and its
 * own auth session). This allows owner + tenant to be signed in in different
 * tabs of the same browser without colliding.
 * Native: persisted in localStorage (SQLite-backed) so it survives restarts.
 * Never import Node's 'crypto' here: it does not exist in the browser bundle.
 */
const DEVICE_ID_KEY = 'avtar.deviceId';
let memoDeviceId: string | null = null;

const generateDeviceId = (): string => {
  try {
    if (typeof crypto !== 'undefined' && typeof (crypto as any).randomUUID === 'function') {
      return (crypto as any).randomUUID();
    }
  } catch {
    // fall through
  }
  return `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const readStorage = (key: string): string | null => {
  if (typeof window === 'undefined') return null;
  // Per-tab on web, persistent on native.
  const stores: Storage[] = [];
  try {
    if (typeof sessionStorage !== 'undefined') stores.push(sessionStorage);
  } catch { /* ignore */ }
  try {
    if (typeof localStorage !== 'undefined') stores.push(localStorage);
  } catch { /* ignore */ }
  // On web prefer sessionStorage (first); on native only localStorage exists.
  const ordered = typeof (globalThis as any).document !== 'undefined' ? stores : stores.reverse();
  for (const s of ordered) {
    try {
      const v = s.getItem(key);
      if (v) return v;
    } catch { /* ignore */ }
  }
  return null;
};

const writeStorage = (key: string, value: string) => {
  if (typeof window === 'undefined') return;
  try {
    // Web: per-tab.
    if (typeof (globalThis as any).document !== 'undefined' && typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(key, value);
      return;
    }
  } catch { /* fall through */ }
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch { /* ignore */ }
};

export const makeDeviceId = (): string => {
  if (memoDeviceId) return memoDeviceId;
  const stored = readStorage(DEVICE_ID_KEY);
  if (stored) {
    memoDeviceId = stored;
    return stored;
  }
  const created = generateDeviceId();
  writeStorage(DEVICE_ID_KEY, created);
  memoDeviceId = created;
  return created;
};

interface AuthState {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  role: UserRole | null;
  isLoading: boolean;
  isInitialized: boolean;
  configError: string | null;
  // Multi-device login tracking
  activeDeviceId: string | null;
  allowConcurrentSessions: boolean;

  setSession: (session: Session | null, deviceId: string) => void;
  setProfile: (profile: Profile | null) => void;
  initialize: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setActiveDeviceId: (deviceId: string) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  profile: null,
  role: null,
  isLoading: false,
  isInitialized: false,
  configError: null,
  activeDeviceId: null,
  allowConcurrentSessions: false,

  setSession: (session, deviceId) => {
    // This store belongs to *this* client only, so a differing `activeDeviceId`
    // can only be a stale/regenerated id — never another device. Never drop a
    // valid session here: the user just authenticated successfully.
    set({
      session,
      user: session?.user ?? null,
      activeDeviceId: session ? deviceId : null,
    });
  },

  setProfile: (profile) => {
    set({ profile, role: profile?.role ?? null });
  },

  initialize: async () => {
    set({ isLoading: true });
    try {
      if (!isSupabaseConfigured) {
        set({
          isLoading: false,
          isInitialized: true,
          configError:
            'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env (and EAS secrets for builds), then restart.',
        });
        return;
      }

      // Generate a device ID for tracking
      const deviceId = makeDeviceId();

      // Add a 3-second timeout so the app never hangs on startup
      const sessionPromise = supabase.auth.getSession();
      const timeoutPromise = new Promise<{ data: { session: null }; error: null }>((resolve) =>
        setTimeout(() => resolve({ data: { session: null }, error: null }), 3000)
      );

      const { data: { session } } = await Promise.race([sessionPromise, timeoutPromise]);
      set({
        session,
        user: session?.user ?? null,
        activeDeviceId: session ? deviceId : null,
      });

      if (session?.user) {
        try {
          await Promise.race([
            get().refreshProfile(),
            new Promise((resolve) => setTimeout(resolve, 2000)),
          ]);
        } catch {
          // Non-blocking profile fetch
        }
      }

      // Listen for auth changes
      supabase.auth.onAuthStateChange(async (event, session) => {
        set({ session, user: session?.user ?? null });
        if (session?.user) {
          await get().refreshProfile();
          // Update device ID on re-login or session restore
          set({ activeDeviceId: deviceId });
        } else {
          set({ activeDeviceId: null });
        }
      });
    } catch (error) {
      set({
        configError:
          error instanceof Error ? error.message : 'Unknown error during initialization',
      });
    }
    set({ isLoading: false, isInitialized: true });
  },

  signOut: async () => {
    try {
      await supabase.auth.signOut();
      set({
        session: null,
        user: null,
        profile: null,
        role: null,
        activeDeviceId: null,
      });
    } catch (error) {
      // Non-fatal
    }
  },

  refreshProfile: async () => {
    const user = get().user;
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      if (!error && data) {
        set({ profile: data as Profile, role: data.role as UserRole });
      }
    } catch (error) {
      console.error('Profile refresh error:', error);
    }
  },

  setActiveDeviceId: (deviceId: string) => {
    set({ activeDeviceId: deviceId });
  },
}));