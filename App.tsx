import { NavigationContainer } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { supabase } from './src/lib/supabase';

import { WebContainer } from './src/components/WebContainer';
import { MainNavigator } from './src/navigation/MainNavigator';

import AuthScreen from './src/screens/AuthScreen';
import SetupProfileScreen from './src/screens/SetupProfileScreen';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [checkingProfile, setCheckingProfile] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (!session) setHasProfile(null);
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    async function checkProfile() {
      if (!session?.user) return;
      
      setCheckingProfile(true);
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', session.user.id)
          .maybeSingle(); // 100% защита от 406

        if (error) console.log("Profile check error (ignore if new user):", error.message);
        
        setHasProfile(!!data);
      } catch (e) {
        setHasProfile(false);
      } finally {
        setCheckingProfile(false);
      }
    }
    checkProfile();
  }, [session]);

  const renderContent = () => {
    if (loading || checkingProfile) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E53935" />
        </View>
      );
    }

    if (!session) return <AuthScreen />;
    if (hasProfile === false) return <SetupProfileScreen onProfileReady={() => setHasProfile(true)} />;
    
    return <MainNavigator userId={session.user.id} />;
  };

  return (
    <WebContainer>
      <View style={styles.navigationWrapper}>
        <NavigationContainer>
          {renderContent()}
        </NavigationContainer>
      </View>
    </WebContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f0f0f' },
  navigationWrapper: {
    flex: 1, width: '100%',
    ...(Platform.OS === 'web' ? { maxWidth: 480, alignSelf: 'center' } : {}),
  },
});