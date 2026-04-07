import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    View
} from 'react-native';
import {
    Bubble,
    BubbleProps,
    GiftedChat,
    IMessage
} from 'react-native-gifted-chat';
import { useChat } from '../hooks/useChat';
import { supabase } from '../lib/supabase';
import { ChatStackParamList } from '../navigation/ChatNavigator';

type ChatRouteProp = RouteProp<ChatStackParamList, 'Chat'>;

const COLORS = {
  bg: '#121212',
  surface: '#1E1E1E',
  accent: '#E53935',
  text: '#FFFFFF',
};

export function ChatScreen() {
  const navigation = useNavigation();
  const route = useRoute<ChatRouteProp>();
  const { otherUserId, otherUserName } = route.params;
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setCurrentUserId(data.user?.id ?? null));
  }, []);

  const { messages, sendMessage } = useChat(currentUserId ?? '', otherUserId);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: otherUserName,
      headerShown: true,
      headerStyle: { backgroundColor: COLORS.surface },
      headerTintColor: COLORS.text,
    });
  }, [navigation, otherUserName]);

  const renderBubble = (props: BubbleProps<IMessage>) => (
    <Bubble
      {...props}
      wrapperStyle={{
        right: { backgroundColor: COLORS.accent },
        left: { backgroundColor: '#2A2A2A' },
      }}
      textStyle={{
        right: { color: '#fff' },
        left: { color: '#fff' },
      }}
    />
  );

  // Создаем объект пропсов отдельно, чтобы обойти проверку типов
  const chatProps: any = {
    messages: messages,
    onSend: (msgs: IMessage[]) => sendMessage(msgs),
    user: { _id: currentUserId ?? '' },
    renderBubble: renderBubble,
    placeholder: "Сообщение...",
    alwaysShowSend: true,
    scrollToBottom: true,
    // На iOS 40px отступа от края клавиатуры, на Android 0 (система сама подвинет)
    bottomOffset: Platform.OS === 'ios' ? 40 : 0,
    textInputProps: {
      placeholderTextColor: '#888',
      multiline: true,
      // Стили для самого поля ввода, чтобы на Android текст выглядел аккуратно
      style: {
        color: '#FFFFFF',
        flex: 1,
        paddingHorizontal: 12,
        // На Android добавляем чуть больше отступа сверху, на iOS оставляем стандарт
        paddingTop: Platform.OS === 'android' ? 10 : 10,
        paddingBottom: Platform.OS === 'android' ? 10 : 10,
        fontSize: 16,
      }
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        // На iOS используем padding, на Android — ничего (adjustResize сделает всё сам)
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        // На Android offset обычно не нужен, если стоит adjustResize
        keyboardVerticalOffset={Platform.OS === 'ios' ? 120 : 0} 
      >
        <GiftedChat {...chatProps} />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: COLORS.bg 
  },
});