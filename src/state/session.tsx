import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { backend, type Session } from '../lib/backend';
import type { Profile } from '../lib/types';

interface SessionCtx {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  refreshProfile: () => Promise<Profile | null>;
  updateProfile: (patch: Partial<Pick<Profile, 'full_name' | 'employee_id' | 'job_number' | 'job_site_address' | 'vehicle_number' | 'onboarded'>>) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<SessionCtx | null>(null);
const PROFILE_CACHE = 'profile-cache';

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    const { data, error } = await backend.from('profiles').select('*').eq('id', userId).single();
    if (error || !data) {
      // Offline: fall back to the cached copy so employees can still capture receipts.
      const cached = await AsyncStorage.getItem(PROFILE_CACHE).catch(() => null);
      if (cached) {
        const p = JSON.parse(cached) as Profile;
        if (p.id === userId) {
          setProfile(p);
          return p;
        }
      }
      return null;
    }
    const p = data as Profile;
    setProfile(p);
    AsyncStorage.setItem(PROFILE_CACHE, JSON.stringify(p)).catch(() => {});
    return p;
  }, []);

  useEffect(() => {
    let mounted = true;
    backend.auth.getSession().then(async ({ data }: { data: { session: Session | null } }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session) await loadProfile(data.session.user.id);
      setLoading(false);
    });
    const { data: sub } = backend.auth.onAuthStateChange((_e: string, s: Session | null) => {
      setSession(s);
      if (s) loadProfile(s.user.id);
      else setProfile(null);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => (session ? loadProfile(session.user.id) : null), [session, loadProfile]);

  const updateProfile: SessionCtx['updateProfile'] = useCallback(async (patch) => {
    if (!session) throw new Error('Not signed in');
    const { data, error } = await backend.from('profiles').update(patch).eq('id', session.user.id).select('*').single();
    if (error) throw new Error(error.message);
    setProfile(data as Profile);
    await AsyncStorage.setItem(PROFILE_CACHE, JSON.stringify(data));
  }, [session]);

  const signOut = useCallback(async () => {
    await backend.auth.signOut();
    await AsyncStorage.removeItem(PROFILE_CACHE);
    setProfile(null);
  }, []);

  return (
    <Ctx.Provider value={{ loading, session, profile, refreshProfile, updateProfile, signOut }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}
