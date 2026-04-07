// src/hooks/useMatches.ts
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface MatchItem {
  matched_user_id: string;
  full_name: string;
  car_photo_url: string | null;
  car_model: string | null;
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
}

export function useMatches(currentUserId: string) {
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchMatches = useCallback(async () => {
    if (!currentUserId) return;
    setLoading(true);

    try {
      // Получаем матчи, где текущий пользователь участвует
      const { data: rawMatches, error } = await supabase
        .from('matches')
        .select(`
          id,
          user1_id,
          user2_id,
          profiles!matches_user1_id_fkey (
            id,
            full_name,
            car_photo_url,
            car_model
          ),
          profiles!matches_user2_id_fkey (
            id,
            full_name,
            car_photo_url,
            car_model
          )
        `)
        .or(`user1_id.eq.${currentUserId},user2_id.eq.${currentUserId}`);

      if (error) throw error;
      if (!rawMatches) return;

      // Для каждого матча получаем последнее сообщение и кол-во непрочитанных
      const enriched = await Promise.all(
        rawMatches.map(async (match) => {
          const isUser1 = match.user1_id === currentUserId;
          const otherProfile = isUser1
            ? (match as any)['profiles!matches_user2_id_fkey']
            : (match as any)['profiles!matches_user1_id_fkey'];

          // Последнее сообщение — без фильтра по is_read
          const { data: lastMsgData } = await supabase
            .from('messages')
            .select('content, created_at, is_read, sender_id')
            .eq('match_id', match.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          // Непрочитанные: отправлены не мной и is_read = false
          const { count: unreadCount } = await supabase
            .from('messages')
            .select('id', { count: 'exact', head: true })
            .eq('match_id', match.id)
            .eq('is_read', false)
            .neq('sender_id', currentUserId);

          return {
            matched_user_id: otherProfile?.id ?? '',
            full_name: otherProfile?.full_name ?? 'Неизвестно',
            car_photo_url: otherProfile?.car_photo_url ?? null,
            car_model: otherProfile?.car_model ?? null,
            last_message: lastMsgData?.content ?? null,
            last_message_at: lastMsgData?.created_at ?? null,
            unread_count: unreadCount ?? 0,
          } satisfies MatchItem;
        })
      );

      // Сортируем по дате последнего сообщения
      enriched.sort((a, b) => {
        if (!a.last_message_at) return 1;
        if (!b.last_message_at) return -1;
        return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
      });

      setMatches(enriched);
    } finally {
      setLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  return { matches, loading, refresh: fetchMatches };
}