import { Ionicons } from '@expo/vector-icons'; // Иконки
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import { Platform } from 'react-native';
import { HapticTab } from '../../components/haptic-tab';

// ИМПОРТЫ ЭКРАНОВ
import FeedScreen from '../screens/FeedScreen'; // Свайпы!
import HomeScreen from '../screens/HomeScreen'; // Личный профиль
import { ChatNavigator } from './ChatNavigator';
// SetupProfileScreen нам тут не нужен, так как он используется только при регистрации

interface MainNavigatorProps {
  userId: string;
}

const Tab = createBottomTabNavigator();

export function MainNavigator({ userId }: MainNavigatorProps) {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarButton: HapticTab,
        headerShown: false,
        tabBarActiveTintColor: '#E53935',
        tabBarInactiveTintColor: '#888',
        tabBarStyle: {
          backgroundColor: '#1E1E1E',
          borderTopWidth: 1,
          borderTopColor: '#2A2A2A',
          height: 60,
          paddingBottom: 8,
          ...(Platform.OS === 'web' ? {
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            width: '100%',
          } : {}),
        },
        // Настройка иконок для каждой вкладки
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'help-outline';
          if (route.name === 'Свайп') iconName = 'flame';
          else if (route.name === 'Чаты') iconName = 'chatbubbles';
          else if (route.name === 'Профиль') iconName = 'person';

          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      {/* 1. Вкладка со свайпами */}
      <Tab.Screen name="Свайп" component={FeedScreen} />
      
      {/* 2. Вкладка с чатами */}
      <Tab.Screen name="Чаты">
        {(props) => <ChatNavigator {...props} userId={userId} />}
      </Tab.Screen>

      {/* 3. Вкладка профиля (HomeScreen, где редактирование и выход) */}
      <Tab.Screen name="Профиль" component={HomeScreen} />
    </Tab.Navigator>
  );
}