import { useCallback, useEffect, useState } from 'react';
import { IMessage } from 'react-native-gifted-chat';
import { supabase } from '../lib/supabase';

export function useChat(currentUserId: string, otherUserId: string) {
  const [messages, setMessages] = useState<IMessage[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMessages = useCallback(async () => {
    if (!currentUserId || !otherUserId) return;

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${currentUserId})`)
      .order('created_at', { ascending: false })
      .limit(50);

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
    fetchMessages();

    const channel = supabase
      .channel(`chat-${currentUserId}-${otherUserId}`)
      .on('postgres_changes', { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'messages',
          filter: `receiver_id=eq.${currentUserId}` 
      }, (payload) => {
        const newMessage = payload.new as any;
        if (newMessage.sender_id === otherUserId) {
          setMessages((prev) => [
            {
              _id: newMessage.id,
              text: newMessage.text,
              createdAt: new Date(newMessage.created_at),
              user: { _id: newMessage.sender_id },
            },
            ...prev,
          ]);
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [currentUserId, otherUserId, fetchMessages]);

  const sendMessage = useCallback(async (newMsgs: IMessage[] = []) => {
    const [msg] = newMsgs;
    if (!msg) return;

    setMessages((prev) => [msg, ...prev]);

    await supabase.from('messages').insert({
      sender_id: currentUserId,
      receiver_id: otherUserId,
      text: msg.text,
    });
  }, [currentUserId, otherUserId]);

  return { messages, loading, sendMessage };
}