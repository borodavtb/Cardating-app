import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, MapPin, RefreshCw, Target, X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Swiper from 'react-native-deck-swiper';
import { SafeAreaView } from 'react-native-safe-area-context';
import MatchModal from '../components/MatchModal';
import { supabase } from '../lib/supabase';

// ─── CONSTANTS ───────────────────────────────────────────────────────────────

const BG = '#121212';
const SURFACE = '#1E1E1E';
const BORDER = '#2A2A2A';
const ACCENT = '#E63946';

const { width: WINDOW_WIDTH, height: WINDOW_HEIGHT } = Dimensions.get('window');
const CARD_WIDTH = Platform.OS === 'web' ? Math.min(WINDOW_WIDTH * 0.9, 450) : WINDOW_WIDTH * 0.92;
const CARD_HEIGHT = WINDOW_HEIGHT * 0.62;
const AVATAR_SIZE = 72;

const GOAL_LABELS: Record<string, string> = {
  drive: 'Покатушки 🏎️',
  coffee: 'Кофе ☕',
  sex: 'Секс 🔞',
  chat: 'Просто общение 💬',
};

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface Profile {
  id: string;
  full_name: string;
  age: number | null;
  city: string | null;
  gender: string | null;
  bio: string | null;
  avatar_url: string | null;
  car_photo_url: string | null;
  brand: string | null;
  car_model: string | null;
  goal: string | null;
}

interface PendingMatch {
  matchId: string;
  isUser1: boolean;
  profile: {
    id: string;
    full_name: string;
    car_photo_url: string | null;
    avatar_url: string | null;
  };
}

// ─── CARD COMPONENT ───────────────────────────────────────────────────────────

function ProfileCard({ card }: { card: Profile }) {
  const goalLabel = card.goal ? GOAL_LABELS[card.goal] ?? card.goal : null;
  const carLabel = [card.brand, card.car_model].filter(Boolean).join(' ') || 'Авто не указано';
  const nameAge = [card.full_name, card.age].filter(Boolean).join(', ');

  return (
    <View style={styles.card}>
      {card.car_photo_url ? (
        <Image source={{ uri: card.car_photo_url }} style={styles.carImage} resizeMode="cover" />
      ) : (
        <View style={styles.carPlaceholder}>
          <Text style={styles.placeholderIcon}>🚗</Text>
        </View>
      )}

      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0.9)']}
        style={styles.gradient}
      />

      {goalLabel && (
        <View style={styles.goalBadge}>
          <Target size={11} color="#fff" strokeWidth={2.5} />
          <Text style={styles.goalText}>{goalLabel}</Text>
        </View>
      )}

      <View style={styles.infoBlock}>
        <View style={styles.infoRow}>
          <View style={styles.avatarWrapper}>
            {card.avatar_url ? (
              <Image source={{ uri: card.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>{card.full_name?.charAt(0) || '?'}</Text>
              </View>
            )}
            <View style={styles.avatarRing} />
          </View>

          <View style={styles.textBlock}>
            <Text style={styles.nameText} numberOfLines={1}>{nameAge}</Text>
            {card.city && (
              <View style={styles.cityRow}>
                <MapPin size={12} color="#aaa" />
                <Text style={styles.cityText} numberOfLines={1}> {card.city}</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.carRow}>
          <Text style={styles.carText} numberOfLines={1}>{carLabel}</Text>
        </View>
      </View>
    </View>
  );
}

// ─── MAIN SCREEN ───────────────────────────────────────────────────────────────

export default function FeedScreen() {
  const navigation = useNavigation<any>();
  const swiperRef = useRef<any>(null);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDepleted, setIsDepleted] = useState(false);

  const [matchQueue, setMatchQueue] = useState<PendingMatch[]>([]);
  const [activeMatch, setActiveMatch] = useState<PendingMatch | null>(null);
  const [matchModalVisible, setMatchModalVisible] = useState(false);

  useEffect(() => { init(); }, []);

  useEffect(() => {
    if (!matchModalVisible && matchQueue.length > 0) {
      const [next, ...rest] = matchQueue;
      setMatchQueue(rest);
      setActiveMatch(next);
      setMatchModalVisible(true);
    }
  }, [matchModalVisible, matchQueue]);

  useEffect(() => {
    if (!currentUserId) return;
    const channel = supabase
      .channel('realtime_matches')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'matches' }, 
        (payload) => {
          const m = payload.new;
          if (m.user1_id === currentUserId || m.user2_id === currentUserId) {
            fetchSingleMatch(m.id);
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [currentUserId]);

  async function init() {
    setIsLoading(true);
    setIsDepleted(false);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setCurrentUserId(user.id);

      const { data: swiped } = await supabase.from('likes').select('to_user_id').eq('from_user_id', user.id);
      const excludeIds = [user.id, ...(swiped?.map(s => s.to_user_id) || [])];

      let query = supabase.from('profiles').select('*');
      if (excludeIds.length > 0) query = query.not('id', 'in', `(${excludeIds.join(',')})`);

      const { data, error } = await query.limit(20);
      if (error) throw error;
      if (!data || data.length === 0) setIsDepleted(true);
      else setProfiles(data as Profile[]);
    } catch (e: any) {
      console.error('Init error:', e.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchSingleMatch(matchId: string) {
    if (!currentUserId) return;
    const { data, error } = await supabase
      .from('matches')
      .select(`
        id, user1_id, user2_id,
        user1:profiles!user1_id(id, full_name, car_photo_url, avatar_url),
        user2:profiles!user2_id(id, full_name, car_photo_url, avatar_url)
      `)
      .eq('id', matchId)
      .maybeSingle();

    if (error || !data) return;

    const isUser1 = data.user1_id === currentUserId;
    const other = isUser1 ? data.user2 : data.user1;
    if (!other) return;

    setMatchQueue(prev => [...prev, {
      matchId: data.id,
      isUser1,
      profile: other as any
    }]);
  }

  async function handleSwipe(index: number, type: 'like' | 'dislike') {
    const target = profiles[index];
    if (!target || !currentUserId) return;
    await supabase.from('likes').upsert({ from_user_id: currentUserId, to_user_id: target.id, type });
  }

  if (isLoading) return <View style={styles.centered}><ActivityIndicator size="large" color={ACCENT} /></View>;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {isDepleted || profiles.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyIcon}>🏎️</Text>
          <Text style={styles.emptyTitle}>Анкеты закончились</Text>
          <TouchableOpacity style={styles.refreshBtn} onPress={init}>
            <RefreshCw size={16} color="#fff" />
            <Text style={styles.refreshBtnText}>Обновить</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.mainWrapper}>
          <View style={styles.swiperAligner}>
            <View style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}>
              <Swiper
                ref={swiperRef}
                cards={profiles}
                renderCard={(card) => <ProfileCard card={card} />}
                onSwipedLeft={(i) => handleSwipe(i, 'dislike')}
                onSwipedRight={(i) => handleSwipe(i, 'like')}
                onSwipedAll={() => setIsDepleted(true)}
                backgroundColor="transparent"
                stackSize={3}
                disableBottomSwipe
                disableTopSwipe
                cardHorizontalMargin={0}
                containerStyle={styles.swiperContainer as any}
              />
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.btnDislike} onPress={() => swiperRef.current?.swipeLeft()}>
              <X size={28} color={ACCENT} strokeWidth={2.5} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnLike} onPress={() => swiperRef.current?.swipeRight()}>
              <Heart size={28} color="#4CAF50" fill="#4CAF50" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      <MatchModal
  visible={matchModalVisible}
  matchedProfile={activeMatch?.profile ?? null}
  matchId={activeMatch?.matchId ?? null}
  isUser1={activeMatch?.isUser1 ?? false}
  onClose={() => setMatchModalVisible(false)}
  onMessage={(id, name) => {
    setMatchModalVisible(false);
    
    // ПРАВИЛЬНЫЙ ПУТЬ: 
    // Сначала идем во вкладку "Чаты", а внутри неё открываем экран "Chat"
    navigation.navigate('Чаты', {
      screen: 'Chat',
      params: { 
        otherUserId: id, 
        otherUserName: name 
        // Если у тебя в MatchModal есть фото, можно добавить:
        // otherUserPhoto: activeMatch?.profile.car_photo_url 
      },
    });
  }}
/>
    </SafeAreaView>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG, gap: 10 },
  mainWrapper: { flex: 1 },
  swiperAligner: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 10 },
  swiperContainer: { position: Platform.OS === 'web' ? 'relative' : 'absolute' },
  card: { width: CARD_WIDTH, height: CARD_HEIGHT, borderRadius: 28, overflow: 'hidden', backgroundColor: '#1a1a1a', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  carImage: { width: '100%', height: '100%', position: 'absolute' },
  carPlaceholder: { width: '100%', height: '100%', position: 'absolute', backgroundColor: SURFACE, justifyContent: 'center', alignItems: 'center' },
  placeholderIcon: { fontSize: 64 },
  gradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '60%' },
  goalBadge: { position: 'absolute', top: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: ACCENT },
  goalText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  infoBlock: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 20, gap: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarWrapper: { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE/2, position: 'relative' },
  avatar: { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE/2 },
  avatarFallback: { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE/2, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' },
  avatarInitial: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  avatarRing: { position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 100, borderWidth: 2, borderColor: ACCENT },
  textBlock: { flex: 1 },
  nameText: { fontSize: 22, fontWeight: 'bold', color: '#fff' },
  cityRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  cityText: { fontSize: 13, color: '#aaa' },
  carRow: { marginTop: 4 },
  carText: { fontSize: 15, color: 'rgba(255,255,255,0.7)' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 40, position: 'absolute', bottom: Platform.OS === 'web' ? 100 : 80, left: 0, right: 0, zIndex: 100 },
  btnDislike: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#1c1c1c', borderWidth: 2, borderColor: ACCENT, justifyContent: 'center', alignItems: 'center' },
  btnLike: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#1c1c1c', borderWidth: 2, borderColor: '#4CAF50', justifyContent: 'center', alignItems: 'center' },
  emptyIcon: { fontSize: 60 },
  emptyTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  refreshBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: ACCENT, paddingHorizontal: 25, paddingVertical: 12, borderRadius: 25, marginTop: 15 },
  refreshBtnText: { color: '#fff', fontWeight: 'bold' }
});