import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  Platform,
  SafeAreaView,
  StyleSheet,
  Text // Добавили Text из react-native
  ,
  useWindowDimensions,
  View
} from 'react-native';
import {
  Bubble,
  Composer,
  GiftedChat,
  IMessage,
  InputToolbar,
  Send // Добавили Send из библиотеки
} from 'react-native-gifted-chat';
import { useChat } from '../hooks/useChat';
import { supabase } from '../lib/supabase';

export function ChatScreen({ route, navigation }: any) {
  const { otherUserId, otherUserName } = route.params;
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const { height: windowHeight } = useWindowDimensions();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id ?? null);
    });
  }, []);

  const { messages, sendMessage } = useChat(currentUserId ?? '', otherUserId);

  useLayoutEffect(() => {
    navigation.setOptions({ 
      headerTitle: otherUserName,
      headerStyle: { backgroundColor: '#1E1E1E' },
      headerTintColor: '#FFFFFF',
    });
  }, [navigation, otherUserName]);

  // 1. Кастомная кнопка отправки (фиксит наплыв)
  const renderSend = (props: any) => (
    <Send {...props} containerStyle={styles.sendContainer}>
      <View style={styles.sendButtonInside}>
        <Text style={styles.sendButtonText}>Отправить</Text>
      </View>
    </Send>
  );

  // 2. Стилизация текстового поля с отступом справа
  const renderComposer = (props: any) => (
    <Composer
      {...props}
      textInputStyle={[
        styles.webComposer,
        // Оставляем место под кнопку Отправить (примерно 80px)
        Platform.OS === 'web' && { marginRight: 80 }
      ] as any}
    />
  );

  const renderInputToolbar = (props: any) => (
    <InputToolbar
      {...props}
      containerStyle={[
        styles.webInputToolbar,
        Platform.OS === 'web' && { bottom: 70 } 
      ]}
      // Центрируем элементы внутри тулбара
      primaryStyle={{ alignItems: 'center' }}
    />
  );

  return (
    <SafeAreaView style={[styles.mainContainer, { height: windowHeight }]}>
      <View style={styles.chatWrapper}>
        <GiftedChat
          messages={messages || []}
          onSend={(msgs: IMessage[]) => sendMessage(msgs)}
          user={{ _id: currentUserId || '' }}
          
          renderBubble={(props) => (
            <Bubble
              {...props}
              wrapperStyle={{
                right: { backgroundColor: '#E53935' },
                left: { backgroundColor: '#2A2A2A' },
              }}
            />
          )}

          renderInputToolbar={renderInputToolbar}
          renderComposer={renderComposer}
          renderSend={renderSend} // Подключили новую кнопку

          {...({
            placeholder: "Напишите сообщение...",
            alwaysShowSend: true,
            minInputToolbarHeight: 60,
            wrapInSafeArea: false,
            messagesContainerStyle: { 
              paddingBottom: Platform.OS === 'web' ? 100 : 20,
              backgroundColor: '#121212'
            }
          } as any)}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: '#121212',
  },
  chatWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
  },
  webInputToolbar: {
    backgroundColor: '#1E1E1E',
    borderTopWidth: 1,
    borderTopColor: '#333',
    ...Platform.select({
      web: {
        position: 'fixed',
        left: 0,
        right: 0,
        zIndex: 9999,
        // Убрали тестовую красную полоску, оставили чистый стиль
      },
      default: {}
    }),
  } as any,
  webComposer: {
    color: '#FFFFFF',
    backgroundColor: '#2A2A2A',
    borderRadius: 20,
    paddingHorizontal: 15,
    marginTop: 5,
    marginBottom: 5,
    fontSize: 16,
    lineHeight: 20,
    ...Platform.select({
      web: { outlineStyle: 'none' } as any,
      default: {}
    })
  },
  // Стили для кнопки отправки
  sendContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    height: 44,
  },
  sendButtonInside: {
    backgroundColor: '#E53935',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  }
});