import { create } from 'zustand';
import { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Profile, UserRole } from '../types';
import { v4 as uuidv4 } from 'crypto';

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
    // Check if already logged in on another device (when not allowing concurrent)
    if (!get().allowConcurrentSessions && get().activeDeviceId && get().activeDeviceId !== deviceId) {
      // Already logged in on another device - clear session here
      // The UI will show a message to logout first
      set({
        session: null,
        user: null,
        profile: null,
        role: null,
        activeDeviceId: null,
      });
    } else {
      set({
        session,
        user: session?.user ?? null,
        activeDeviceId: deviceId,
      });
    }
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
      const deviceId = uuidv4();

      // Add a 3-second timeout so the app never hangs on startup
      const sessionPromise = supabase.auth.getSession();
      const timeoutPromise = new Promise<{ data: { session: null }; error: null }>((resolve) =>
        setTimeout(() => resolve({ data: { session: null }, error: null }), 3000)
      );

      const { data: { session } } = await Promise.race([sessionPromise, timeoutPromise]);
      set({ session, user: session?.user ?? null, activeDeviceId: deviceId });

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
      set({ configError: error?.message ?? 'Unknown error during initialization' });
    }
    set({ isLoading: false, isInitialized: true });
  },

  setSession: (session, deviceId) => {
    // Check if already logged in on another device (when not allowing concurrent)
    if (!get().allowConcurrentSessions && get().activeDeviceId && get().activeDeviceId !== deviceId) {
      // Already logged in on another device - clear session here
      // The UI will show a message to logout first
      set({
        session: null,
        user: null,
        profile: null,
        role: null,
        activeDeviceId: null,
      });
    } else {
      set({
        session,
        user: session?.user ?? null,
        activeDeviceId: deviceId,
      });
    }
  },

  setProfile: (profile) => {
    set({ profile, role: profile?.role ?? null });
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