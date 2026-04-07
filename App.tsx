import { NavigationContainer } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { supabase } from './src/lib/supabase';

import { WebContainer } from './src/components/WebContainer';
import { useAuth } from './src/hooks/useAuth';
import { MainNavigator } from './src/navigation/MainNavigator';

import AuthScreen from './src/screens/AuthScreen';
import SetupProfileScreen from './src/screens/SetupProfileScreen';

export default function App() {
  const { session, loading } = useAuth();
  
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [checkingProfile, setCheckingProfile] = useState(false);

  useEffect(() => {
    async function checkProfile() {
      if (session?.user) {
        setCheckingProfile(true);
        const { data } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', session.user.id)
          .single();
        
        setHasProfile(!!data);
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

    if (hasProfile === false) {
      return <SetupProfileScreen onProfileReady={() => setHasProfile(true)} />;
    }
    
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f0f0f',
  },
  navigationWrapper: {
    flex: 1,
    width: '100%',
    ...(Platform.OS === 'web' 
      ? { maxWidth: 480, alignSelf: 'center' } 
      : {}
    ),
  },
});