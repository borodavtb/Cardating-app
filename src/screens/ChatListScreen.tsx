import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { supabase } from '../lib/supabase';
import { ChatStackParamList } from '../navigation/ChatNavigator';

type Nav = NativeStackNavigationProp<ChatStackParamList, 'ChatList'>;

const COLORS = {
  bg: '#121212',
  surface: '#1E1E1E',
  border: '#2A2A2A',
  accent: '#E63946', // Поправил под наш новый ACCENT
  text: '#FFFFFF',
  textMuted: '#888888',
  avatarBg: '#2A2A2A',
};

interface ChatItem {
  match_id: string;
  matched_user_id: string;
  full_name: string;
  car_photo_url: string | null;
  car_model: string | null;
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
}

function formatTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
}

// ─── ИСПРАВЛЕННАЯ ФУНКЦИЯ ЗАГРУЗКИ ───
async function fetchChats(userId: string): Promise<ChatItem[]> {
  const { data: matchRows, error } = await supabase
    .from('matches')
    .select(`
      id,
      user1_id,
      user2_id,
      user1:profiles!user1_id(id, full_name, car_photo_url, car_model),
      user2:profiles!user2_id(id, full_name, car_photo_url, car_model)
    `)
    .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Ошибка fetchChats:', error.message);
    return [];
  }
  if (!matchRows?.length) return [];

  const matchIds = matchRows.map((m: any) => m.id);

  // Последние сообщения
  const { data: lastMessages } = await supabase
    .from('messages')
    .select('match_id, text, created_at')
    .in('match_id', matchIds)
    .order('created_at', { ascending: false });

  // Непрочитанные
  const { data: unreadMessages } = await supabase
    .from('messages')
    .select('match_id')
    .in('match_id', matchIds)
    .eq('receiver_id', userId)
    .eq('is_read', false);

  const lastMsgMap: Record<string, { text: string; created_at: string }> = {};
  for (const msg of lastMessages ?? []) {
    if (!lastMsgMap[msg.match_id]) {
      lastMsgMap[msg.match_id] = { text: msg.text, created_at: msg.created_at };
    }
  }

  const unreadCountMap: Record<string, number> = {};
  for (const msg of unreadMessages ?? []) {
    unreadCountMap[msg.match_id] = (unreadCountMap[msg.match_id] ?? 0) + 1;
  }

  return matchRows.map((m: any) => {
    const isUser1 = m.user1_id === userId;
    // Обрабатываем возможный массив (Supabase quirk)
    const rawOther = isUser1 ? m.user2 : m.user1;
    const other = Array.isArray(rawOther) ? rawOther[0] : rawOther;
    
    if (!other) return null; // Защита от битых связей

    const lastMsg = lastMsgMap[m.id];

    return {
      match_id: m.id,
      matched_user_id: other.id,
      full_name: other.full_name,
      car_photo_url: other.car_photo_url,
      car_model: other.car_model,
      last_message: lastMsg?.text ?? null,
      last_message_at: lastMsg?.created_at ?? null,
      unread_count: unreadCountMap[m.id] ?? 0,
    };
  }).filter(Boolean) as ChatItem[]; // Убираем null
}

export function ChatListScreen() {
  const navigation = useNavigation<Nav>();
  const [userId, setUserId] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadInitial();
  }, []);

  async function loadInitial() {
    const { data } = await supabase.auth.getUser();
    const id = data.user?.id ?? null;
    setUserId(id);
    if (id) load(id);
  }

  async function load(id: string) {
    setLoading(true);
    try {
      const result = await fetchChats(id);
      setChats(result);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  if (loading && !chats.length) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Сообщения</Text>
      <FlatList
        data={chats}
        keyExtractor={(item) => item.match_id}
        style={styles.list}
        contentContainerStyle={{ paddingBottom: 100 }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Совпадений пока нет 🔥</Text>
            <Text style={styles.emptySubText}>Свайпай больше в ленте!</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.item}
            onPress={() =>
              navigation.navigate('Chat', {
                otherUserId: item.matched_user_id,
                otherUserName: item.full_name,
                otherUserPhoto: item.car_photo_url,
              })
            }
          >
            <View style={styles.avatarWrapper}>
              {item.car_photo_url ? (
                <Image source={{ uri: item.car_photo_url }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>{item.full_name?.[0] ?? '?'}</Text>
                </View>
              )}
              {item.unread_count > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {item.unread_count > 99 ? '99+' : item.unread_count}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.info}>
              <View style={styles.infoTop}>
                <Text style={styles.name}>{item.full_name}</Text>
                <Text style={styles.time}>{formatTime(item.last_message_at)}</Text>
              </View>
              <Text
                style={[styles.lastMsg, item.unread_count > 0 && styles.lastMsgUnread]}
                numberOfLines={1}
              >
                {item.last_message ?? item.car_model ?? 'Начните разговор 🔥'}
              </Text>
            </View>
          </TouchableOpacity>
        )}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => userId && load(userId)}
            tintColor={COLORS.accent}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg },
  list: { flex: 1 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100, gap: 8 },
  emptyText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  emptySubText: { color: COLORS.textMuted, fontSize: 14 },
  header: { fontSize: 28, fontWeight: '900', color: COLORS.text, paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 },
  item: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  avatarWrapper: { marginRight: 14, position: 'relative' },
  avatar: { width: 60, height: 60, borderRadius: 15, backgroundColor: COLORS.surface }, // Квадратные со скруглением под стиль авто
  avatarFallback: { backgroundColor: COLORS.avatarBg, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: COLORS.text, fontSize: 20, fontWeight: '700' },
  badge: { position: 'absolute', top: -4, right: -4, backgroundColor: COLORS.accent, borderRadius: 10, minWidth: 20, height: 20, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: COLORS.bg },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  info: { flex: 1 },
  infoTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  time: { fontSize: 12, color: COLORS.textMuted },
  lastMsg: { fontSize: 14, color: COLORS.textMuted },
  lastMsgUnread: { color: COLORS.accent, fontWeight: '700' },
});