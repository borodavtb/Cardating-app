import { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { authApi } from '../api/auth';
import { supabase } from '../lib/supabase';
import { AuthCredentials } from '../types/auth';

export const useAuth = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authApi.getSession().then(setSession).finally(() => setLoading(false));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (credentials: AuthCredentials) => {
    setLoading(true);
    try {
      await authApi.signIn(credentials);
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (credentials: AuthCredentials) => {
    setLoading(true);
    try {
      await authApi.signUp(credentials);
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    setLoading(true);
    try {
      await authApi.signOut();
    } finally {
      setLoading(false);
    }
  };

  return { session, loading, signIn, signUp, signOut };
};
export default useAuth;