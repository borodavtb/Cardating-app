import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';

interface WebContainerProps {
  children: React.ReactNode;
}

export function WebContainer({ children }: WebContainerProps) {
  if (Platform.OS !== 'web') {
    return <>{children}</>;
  }

  return (
    <View style={styles.webOuterWrapper}>
      <View style={styles.webInnerContainer}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  webOuterWrapper: {
    flex: 1,
    backgroundColor: '#0a0a0a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webInnerContainer: {
    width: '100%',
    maxWidth: 430,
    // @ts-ignore — web-only property
    height: '95vh',
    maxHeight: 900,
    borderRadius: 40,
    borderWidth: 8,
    borderColor: '#333',
    overflow: 'hidden',
    backgroundColor: '#0f0f0f',
    // @ts-ignore — web-only property
    boxShadow: '0 40px 80px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255,255,255,0.05)',
  },
});