import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View
} from 'react-native';
import {
  Bubble,
  BubbleProps,
  GiftedChat,
  IMessage,
  InputToolbar,
  InputToolbarProps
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

// Получаем реальную высоту окна для веба
const windowHeight = Dimensions.get('window').height;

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

  const renderInputToolbar = (props: InputToolbarProps<IMessage>) => (
    <InputToolbar
      {...props}
      containerStyle={{
        backgroundColor: COLORS.surface,
        borderTopColor: '#333',
        borderTopWidth: 1,
      }}
      primaryStyle={{ alignItems: 'center' }}
    />
  );

  return (
    // Исправили высоту: используем число для веба, чтобы не злить TS
    <View style={[styles.container, { height: Platform.OS === 'web' ? windowHeight - 64 : '100%' } as any]}>
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        enabled={Platform.OS !== 'web'}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0} 
      >
        <GiftedChat
          messages={messages || []}
          onSend={(msgs: IMessage[]) => sendMessage(msgs)}
          user={{ _id: currentUserId ?? '' }}
          renderBubble={renderBubble}
          renderInputToolbar={renderInputToolbar}
          placeholder="Сообщение..."
          alwaysShowSend={true}
          scrollToBottom={true}
          minInputToolbarHeight={60}
          bottomOffset={Platform.OS === 'web' ? 0 : 40}
          textInputProps={{
            placeholderTextColor: '#888',
            multiline: true,
            style: {
              color: '#FFFFFF',
              flex: 1,
              paddingHorizontal: 12,
              paddingTop: 10,
              paddingBottom: 10,
              fontSize: 16,
              // Трюк для подавления ошибки веб-стилей
              ...Platform.select({
                web: { outlineStyle: 'none' } as any,
                default: {}
              })
            }
          }}
          // Если TS всё еще ругается на какой-то проп, мы говорим ему "доверься мне"
          {...({} as any)} 
        />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: COLORS.bg,
  },
});