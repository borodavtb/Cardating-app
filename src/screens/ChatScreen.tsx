import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from 'react-native';
import {
  Bubble,
  Composer,
  GiftedChat,
  IMessage,
  InputToolbar,
  Send
} from 'react-native-gifted-chat';
import { useChat } from '../hooks/useChat';
import { supabase } from '../lib/supabase';

const ACCENT = '#E63946';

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

  const renderSend = (props: any) => (
    <Send {...props} containerStyle={styles.sendContainer}>
      <View style={styles.sendButtonInside}>
        <Text style={styles.sendButtonText}>Отправить</Text>
      </View>
    </Send>
  );

  // ИСПРАВЛЕНО: Убрали props.composerHeight, оставили только базовый стиль
  const renderComposer = (props: any) => (
    <Composer
      {...props}
      placeholder="Напишите..."
      textInputStyle={styles.webComposer}
    />
  );

  const renderInputToolbar = (props: any) => (
    <InputToolbar
      {...props}
      containerStyle={styles.webInputToolbar}
      primaryStyle={{ alignItems: 'flex-end' }}
    />
  );

  return (
    <SafeAreaView style={styles.mainContainer}>
      <View style={[styles.chatWrapper, { height: windowHeight }]}>
        <GiftedChat
          messages={messages || []}
          onSend={(msgs: IMessage[]) => sendMessage(msgs)}
          user={{ _id: currentUserId || '' }}
          
          renderBubble={(props) => (
            <Bubble
              {...props}
              wrapperStyle={{
                right: { backgroundColor: ACCENT },
                left: { backgroundColor: '#FFFFFF' },
              }}
              textStyle={{
                right: { color: '#FFFFFF' },
                left: { color: '#000000' },
              }}
            />
          )}

          renderInputToolbar={renderInputToolbar}
          renderComposer={renderComposer}
          renderSend={renderSend}

          {...({
            alwaysShowSend: true,
            minInputToolbarHeight: 60,
            scrollToBottom: true,
            infiniteScroll: true,
            // Для веба отключаем автоматическое управление высотой, если оно глючит
            keyboardShouldPersistTaps: 'never',
            messagesContainerStyle: { 
              backgroundColor: '#121212',
              // Небольшой паддинг снизу, чтобы последнее сообщение не перекрывалось
              paddingBottom: Platform.OS === 'web' ? 70 : 10,
            }
          } as any)}
        />
        {/* Компенсация высоты нижнего меню на вебе */}
        {Platform.OS === 'web' && <View style={{ height: 60, backgroundColor: '#121212' }} />}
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
    overflow: 'hidden', // Чтобы ничего не вылезало за края
  },
  webInputToolbar: {
    backgroundColor: '#1E1E1E',
    borderTopWidth: 1,
    borderTopColor: '#333',
    position: 'relative', 
    width: '100%',
    // Важно для фикса высоты:
    marginTop: 0,
    paddingTop: 0,
  } as any,
  webComposer: {
    color: '#FFFFFF',
    backgroundColor: '#2A2A2A',
    borderRadius: 20,
    paddingHorizontal: 15,
    marginTop: 8,
    marginBottom: 8,
    fontSize: 16,
    lineHeight: 20,
    // ФИКС ВЫСОТЫ И ШИРИНЫ:
    flex: 1,
    minHeight: 40,
    maxHeight: 150,
    // На вебе ставим auto, чтобы он схлопывался после удаления текста
    height: Platform.OS === 'web' ? ('auto' as any) : undefined,
    ...Platform.select({
      web: { 
        outlineStyle: 'none',
      } as any,
      default: {}
    })
  },
  sendContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    height: 50,
  },
  sendButtonInside: {
    backgroundColor: ACCENT,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  }
});