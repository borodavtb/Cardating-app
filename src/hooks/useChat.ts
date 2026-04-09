import { useCallback, useEffect, useState } from 'react';
import { IMessage } from 'react-native-gifted-chat';
import { supabase } from '../lib/supabase';

export function useChat(currentUserId: string, otherUserId: string) {
  const [messages, setMessages] = useState<IMessage[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMessages = useCallback(async () => {
    if (!currentUserId || !otherUserId) return;

    // Исправленный запрос: убираем лишние пробелы и проверяем синтаксис .or
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${currentUserId})`)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Ошибка загрузки сообщений:', error.message);
    }

    if (data) {
      const giftedMsgs: IMessage[] = data.map((m) => ({
        _id: m.id,
        text: m.text,
        createdAt: new Date(m.created_at),
        user: { _id: m.sender_id },
      }));
      setMessages(giftedMsgs);
    }
    setLoading(false);
  }, [currentUserId, otherUserId]);

  useEffect(() => {
    if (!currentUserId || !otherUserId) return;

    fetchMessages();

    // Настройка Realtime: исправили формат фильтра (убрали лишнее)
    const channel = supabase
      .channel(`chat_${currentUserId}_${otherUserId}`)
      .on('postgres_changes', { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'messages',
          // ВАЖНО: фильтр должен быть простым
          filter: `receiver_id=eq.${currentUserId}` 
      }, (payload) => {
        const newMessage = payload.new as any;
        // Проверяем, что сообщение именно от текущего собеседника
        if (newMessage.sender_id === otherUserId) {
          const formattedMsg: IMessage = {
            _id: newMessage.id,
            text: newMessage.text,
            createdAt: new Date(newMessage.created_at),
            user: { _id: newMessage.sender_id },
          };
          
          setMessages((prev) => {
            // Предотвращаем дублирование сообщений
            if (prev.find(m => m._id === formattedMsg._id)) return prev;
            return [formattedMsg, ...prev];
          });
        }
      })
      .subscribe();

    return () => { 
      supabase.removeChannel(channel); 
    };
  }, [currentUserId, otherUserId, fetchMessages]);

  const sendMessage = useCallback(async (newMsgs: IMessage[] = []) => {
    const [msg] = newMsgs;
    if (!msg || !currentUserId || !otherUserId) return;

    // Оптимистичное обновление (сразу показываем сообщение юзеру)
    setMessages((prev) => [msg, ...prev]);

    const { error } = await supabase.from('messages').insert({
      sender_id: currentUserId,
      receiver_id: otherUserId,
      text: msg.text,
    });

    if (error) {
      console.error('Ошибка отправки сообщения:', error.message);
      // Если не отправилось, можно добавить логику удаления сообщения из стейта
    }
  }, [currentUserId, otherUserId]);

  return { messages, loading, sendMessage };
}