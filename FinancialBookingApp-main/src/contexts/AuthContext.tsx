import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, UserProfile } from '../lib/supabase';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string, role: 'client' | 'advisor') => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: Error | null }>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    console.log('[Auth] mount, location=', window.location.href);
    supabase.auth.getSession().then(({ data: { session } }) => {
      console.log('[Auth] getSession (mount) =>', session);
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id, session.user);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      console.log('[Auth] onAuthStateChange =>', _event, session);
      console.log('[Auth] location (auth change) =', window.location.href);
      supabase.auth.getSession().then(({ data: { session } }) =>
        console.log('[Auth] getSession (auth change) =>', session)
      );
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id, session.user);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // ✅ FIXED: now inserts into 'user_profiles' (was 'profiles' before)
  async function createProfileFromUser(user: User) {
    const metadata = (user.user_metadata ?? {}) as Record<string, any>;
    const full_name = metadata.full_name || user.email || '';
    const role = metadata.role === 'advisor' ? 'advisor' : 'client';

    const { data, error } = await supabase
      .from('user_profiles')   // ✅ FIXED
      .insert({
        id: user.id,
        email: user.email,
        full_name,
        role,
        metadata,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select('*')
      .maybeSingle();

    if (error) {
      console.error('[Auth] createProfileFromUser error =>', error);
      return null;
    }

    if (data) {
      return data as UserProfile;
    }

    return null;
  }

  // ✅ FIXED: only uses 'user_profiles', removed confusing fallback to 'profiles'
  async function fetchProfile(userId: string, user?: User) {
    const { data, error } = await supabase
      .from('user_profiles')   // ✅ correct table
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as UserProfile);
      setLoading(false);
      return;
    }

    if (error) {
      console.error('[Auth] fetchProfile error =>', error);
    }

    // Profile not found — create it from user metadata
    if (user) {
      const createdProfile = await createProfileFromUser(user);
      if (createdProfile) {
        setProfile(createdProfile);
      }
    }

    setLoading(false);
  }

  // ✅ FIXED: better error handling, checks for duplicate email
  async function signUp(
    email: string,
    password: string,
    fullName: string,
    role: 'client' | 'advisor'
  ) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role: role
        }
      }
    });

    if (error) return { error };

    // Supabase returns user with empty identities if email already registered
    if (data?.user?.identities?.length === 0) {
      return { error: new Error('This email is already registered. Please sign in instead.') };
    }

    return { error: null };
  }

  async function signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    // ✅ Handle email not confirmed
    if (error?.message?.toLowerCase().includes('email not confirmed') ||
        error?.message?.toLowerCase().includes('email_not_confirmed')) {

      // Auto-resend confirmation email
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: email
      });

      if (resendError) {
        console.error('[Auth] resend confirmation error =>', resendError);
        return {
          error: new Error(
            'Your email is not verified. Please check your inbox for the confirmation email.'
          )
        };
      }

      return {
        error: new Error(
          'Your email is not verified. We have resent the confirmation link — please check your inbox and spam folder.'
        )
      };
    }

    // ✅ Handle invalid credentials clearly
    if (error?.message?.toLowerCase().includes('invalid login credentials') ||
        error?.message?.toLowerCase().includes('invalid_credentials')) {
      return {
        error: new Error('Incorrect email or password. Please try again.')
      };
    }

    return { error };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setSession(null);
  }

  async function resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    return { error };
  }

  async function updatePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({
      password: newPassword
    });
    return { error };
  }

  // ✅ Already correct — uses 'user_profiles'
  async function updateProfile(updates: Partial<UserProfile>) {
    if (!user) return { error: new Error('No user logged in') };

    const { error } = await supabase
      .from('user_profiles')   // ✅ correct
      .update(updates)
      .eq('id', user.id);

    if (!error) {
      setProfile(prev => prev ? { ...prev, ...updates } : null);
    }
    return { error };
  }

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      session,
      loading,
      signUp,
      signIn,
      signOut,
      resetPassword,
      updatePassword,
      updateProfile
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}