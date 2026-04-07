import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { Platform } from 'react-native'; // Добавили Platform
import { ChatListScreen } from '../screens/ChatListScreen';
import { ChatScreen } from '../screens/ChatScreen';

export type ChatStackParamList = {
  ChatList: undefined;
  Chat: {
    otherUserId: string;
    otherUserName: string;
    otherUserPhoto: string | null;
  };
};

// 1. Описываем, что навигатор может принимать userId
interface ChatNavigatorProps {
  userId?: string;
}

const Stack = createNativeStackNavigator<ChatStackParamList>();

// 2. Добавляем пропсы в компонент
export function ChatNavigator({ userId }: ChatNavigatorProps) {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        // 3. Небольшая оптимизация фона для веба
        contentStyle: { 
          backgroundColor: '#121212',
          ...(Platform.OS === 'web' ? {
            flex: 1,
            width: '100%',
          } : {}),
        },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="ChatList" component={ChatListScreen} />
      <Stack.Screen
        name="Chat"
        component={ChatScreen}
        options={{ 
          headerShown: true,
          // Стили заголовка для темной темы
          headerStyle: { backgroundColor: '#1f1f1f' },
          headerTintColor: '#fff',
        }}
      />
    </Stack.Navigator>
  );
}