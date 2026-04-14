// src/services/notificationService.ts
import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useNotificationStore } from '../stores/notificationStore';

const POLL_INTERVAL_MS = 30_000;

export async function getUnreadCount(userId: string): Promise<number> {
  if (!userId) return 0;

  try {
    const { count, error } = await supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('receiver_id', userId)
      .eq('is_read', false);

    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function markMessagesAsRead(matchId: string, currentUserId: string): Promise<void> {
  if (!matchId || !currentUserId) return;

  const { error } = await supabase
    .from('messages')
    .update({ is_read: true })
    .eq('match_id', matchId)
    .eq('receiver_id', currentUserId)
    .eq('is_read', false);

  if (error) {
    console.warn('[notificationService] markMessagesAsRead error:', error.message);
  }
}

export async function markMatchSeen(matchId: string, currentUserId: string): Promise<void> {
  if (!matchId || !currentUserId) return;

  try {
    const { data: match, error: fetchError } = await supabase
      .from('matches')
      .select('user1_id, user2_id')
      .eq('id', matchId)
      .maybeSingle();

    if (fetchError || !match) return;

    const column =
      match.user1_id === currentUserId
        ? 'is_seen_by_user1'
        : match.user2_id === currentUserId
          ? 'is_seen_by_user2'
          : null;

    if (!column) return;

    await supabase
      .from('matches')
      .update({ [column]: true })
      .eq('id', matchId);
  } catch {
    // silent
  }
}

async function getUnseenMatchesCount(userId: string): Promise<number> {
  if (!userId) return 0;

  try {
    const { count: count1, error: err1 } = await supabase
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('user1_id', userId)
      .eq('is_seen_by_user1', false);

    const { count: count2, error: err2 } = await supabase
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('user2_id', userId)
      .eq('is_seen_by_user2', false);

    if (err1 || err2) return 0;

    return (count1 ?? 0) + (count2 ?? 0);
  } catch {
    return 0;
  }
}

export function useNotificationPoller(userId: string | null): void {
  const { setUnreadMessages, setUnseenMatches } = useNotificationStore();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!userId) return;

    const poll = async () => {
      const [messages, matches] = await Promise.all([
        getUnreadCount(userId),
        getUnseenMatchesCount(userId),
      ]);
      setUnreadMessages(messages);
      setUnseenMatches(matches);
    };

    poll();
    timerRef.current = setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [userId, setUnreadMessages, setUnseenMatches]);
}