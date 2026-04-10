import { useCallback, useEffect, useState } from 'react';
import { IMessage } from 'react-native-gifted-chat';
import { supabase } from '../lib/supabase';

export function useChat(currentUserId: string, otherUserId: string) {
  const [messages, setMessages] = useState<IMessage[]>([]);
  const [loading, setLoading] = useState(true);

  // Создаем уникальный ID для этой пары пользователей
  const matchId = [currentUserId, otherUserId].sort().join('_');

  const fetchMessages = useCallback(async () => {
    if (!currentUserId || !otherUserId) return;

    const { data, error } = await supabase
      .from('messages')
      .select('id, text, created_at, sender_id') // Теперь точно text!
      .eq('match_id', matchId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Ошибка загрузки:', error.message);
    } else if (data) {
      const formatted = data.map(m => ({
        _id: m.id,
        text: m.text || '',
        createdAt: new Date(m.created_at),
        user: { _id: m.sender_id },
      }));
      setMessages(formatted);
    }
    setLoading(false);
  }, [currentUserId, otherUserId, matchId]);

  useEffect(() => {
    fetchMessages();

    // Слушаем только ЧУЖИЕ сообщения, чтобы не было дублей
    const channel = supabase
      .channel(`chat_${matchId}`)
      .on('postgres_changes', { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'messages',
          filter: `match_id=eq.${matchId}` 
      }, (payload) => {
        const newMessage = payload.new as any;
        
        // Если сообщение отправил НЕ я, добавляем его в список
        if (newMessage.sender_id !== currentUserId) {
          setMessages((prev) => {
            if (prev.find(m => m._id === newMessage.id)) return prev;
            return [{
              _id: newMessage.id,
              text: newMessage.text,
              createdAt: new Date(newMessage.created_at),
              user: { _id: newMessage.sender_id },
            }, ...prev];
          });
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [matchId, fetchMessages, currentUserId]);

  const sendMessage = useCallback(async (newMsgs: IMessage[] = []) => {
    const [msg] = newMsgs;
    if (!msg || !currentUserId) return;

    // 1. Добавляем в UI (оптимистично)
    setMessages((prev) => [msg, ...prev]);

    // 2. Отправляем в базу
    const { error } = await supabase.from('messages').insert({
      match_id: matchId,
      sender_id: currentUserId,
      receiver_id: otherUserId,
      text: msg.text,
    });

    if (error) console.error('Ошибка записи:', error.message);
  }, [currentUserId, otherUserId, matchId]);

  return { messages, loading, sendMessage };
}