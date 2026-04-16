// screens/FeedScreen.tsx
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

// ─── Constants ───────────────────────────────────────────────────────────────

const { width: WINDOW_WIDTH, height: WINDOW_HEIGHT } = Dimensions.get('window');
const CARD_WIDTH = Platform.OS === 'web' ? Math.min(WINDOW_WIDTH * 0.9, 450) : WINDOW_WIDTH * 0.92;
const CARD_HEIGHT = WINDOW_HEIGHT * 0.62;
const AVATAR_SIZE = 72;

const GOAL_LABELS: Record<string, string> = {
  track: '🏁 Трек',
  city: '🏙️ Город',
  drift: '💨 Дрифт',
  race: '🏎️ Гонки',
  offroad: '🪨 Офф-роад',
  cruise: '🛣️ Круиз',
};

// ─── Types ────────────────────────────────────────────────────────────────────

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

// ─── Card Component ───────────────────────────────────────────────────────────

interface CardProps {
  card: Profile;
}

function ProfileCard({ card }: CardProps) {
  const goalLabel = card.goal ? GOAL_LABELS[card.goal] ?? card.goal : null;
  const carLabel = [card.brand, card.car_model].filter(Boolean).join(' ') || 'Авто не указано';
  const nameAge = [card.full_name, card.age].filter(Boolean).join(', ');

  return (
    <View style={styles.card}>
      {/* Car photo — full card background */}
      {card.car_photo_url ? (
        <Image source={{ uri: card.car_photo_url }} style={styles.carImage} resizeMode="cover" />
      ) : (
        <View style={styles.carPlaceholder}>
          <Text style={styles.placeholderIcon}>🚗</Text>
        </View>
      )}

      {/* Bottom gradient overlay */}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.95)']}
        style={styles.gradient}
        locations={[0.2, 0.6, 1]}
      />

      {/* Goal badge — top right */}
      {goalLabel && (
        <View style={styles.goalBadge}>
          <Target size={11} color="#E63946" strokeWidth={2.5} />
          <Text style={styles.goalText}>{goalLabel}</Text>
        </View>
      )}

      {/* Bottom info block */}
      <View style={styles.infoBlock}>
        {/* Avatar overlapping info row */}
        <View style={styles.infoRow}>
          <View style={styles.avatarWrapper}>
            {card.avatar_url ? (
              <Image source={{ uri: card.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>
                  {card.full_name?.charAt(0)?.toUpperCase() ?? '?'}
                </Text>
              </View>
            )}
            <View style={styles.avatarRing} />
          </View>

          <View style={styles.textBlock}>
            <Text style={styles.nameText} numberOfLines={1}>
              {nameAge}
            </Text>
            {card.city && (
              <View style={styles.cityRow}>
                <MapPin size={12} color="#aaa" strokeWidth={2} />
                <Text style={styles.cityText} numberOfLines={1}>
                  {' '}{card.city}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Car label */}
        <View style={styles.carRow}>
          <Text style={styles.carText} numberOfLines={1}>
            {carLabel}
          </Text>
        </View>
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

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

  // ── Init ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    init();
  }, []);

  // ── Match queue ───────────────────────────────────────────────────────────

  useEffect(() => {
    if (!matchModalVisible && matchQueue.length > 0) {
      const [next, ...rest] = matchQueue;
      setMatchQueue(rest);
      setActiveMatch(next);
      setMatchModalVisible(true);
    }
  }, [matchModalVisible, matchQueue]);

  // ── Realtime subscription ─────────────────────────────────────────────────

  useEffect(() => {
    if (!currentUserId) return;

    const channel = supabase
      .channel('realtime_matches')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'matches' },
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

  // ── Data loading ──────────────────────────────────────────────────────────

  async function init() {
    setIsLoading(true);
    setIsDepleted(false);
    try {
      const { data: authData } = await supabase.auth.getSession();
      const session = authData?.session;
      if (!session?.user) { setIsLoading(false); return; }

      const uid = session.user.id;
      setCurrentUserId(uid);

      const { data: swipedData } = await supabase
        .from('likes')
        .select('to_user_id')
        .eq('from_user_id', uid);

      const swipedIds = swipedData?.map((s) => s.to_user_id) ?? [];
      const excludeIds = [uid, ...swipedIds];

      let query = supabase
        .from('profiles')
        .select('id, full_name, age, city, gender, bio, avatar_url, car_photo_url, brand, car_model, goal');

      if (excludeIds.length > 0) {
        query = query.not('id', 'in', `(${excludeIds.join(',')})`);
      }

      const { data, error } = await query.limit(20);
      if (error) throw error;

      if (!data || data.length === 0) setIsDepleted(true);
      else setProfiles(data);
    } catch (e: any) {
      console.error('FeedScreen init error:', e.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchSingleMatch(matchId: string) {
    if (!currentUserId) return;

    const { data, error } = await supabase
      .from('matches')
      .select(`
        id,
        user1_id,
        user2_id,
        user1:profiles!matches_user1_id_fkey(id, full_name, car_photo_url, avatar_url),
        user2:profiles!matches_user2_id_fkey(id, full_name, car_photo_url, avatar_url)
      `)
      .eq('id', matchId)
      .maybeSingle();

    if (error || !data) return;

    const isUser1 = data.user1_id === currentUserId;
    const rawOther = isUser1 ? data.user2 : data.user1;
    const other: any = Array.isArray(rawOther) ? rawOther[0] : rawOther;
    if (!other) return;

    setMatchQueue((prev) => [
      ...prev,
      {
        matchId: data.id,
        isUser1,
        profile: {
          id: other.id,
          full_name: other.full_name,
          car_photo_url: other.car_photo_url,
          avatar_url: other.avatar_url,
        },
      },
    ]);
  }

  // ── Swipe handler ─────────────────────────────────────────────────────────

  async function handleSwipe(index: number, type: 'like' | 'dislike') {
    const target = profiles[index];
    if (!target || !currentUserId) return;
    try {
      await supabase.from('likes').upsert(
        { from_user_id: currentUserId, to_user_id: target.id, type },
        { onConflict: 'from_user_id,to_user_id' }
      );
    } catch (e) {
      console.error('handleSwipe error:', e);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#E63946" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {isDepleted || profiles.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyIcon}>🏎️</Text>
          <Text style={styles.emptyTitle}>Анкеты закончились</Text>
          <Text style={styles.emptySubtitle}>Загляни позже — появятся новые</Text>
          <TouchableOpacity style={styles.refreshBtn} onPress={init} activeOpacity={0.8}>
            <RefreshCw size={16} color="#fff" strokeWidth={2.5} />
            <Text style={styles.refreshBtnText}>Обновить</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.mainWrapper}>
          {/* Swiper */}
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
                stackSeparation={10}
                stackScale={4}
                disableBottomSwipe
                disableTopSwipe
                cardHorizontalMargin={0}
                cardVerticalMargin={0}
                containerStyle={[
                  styles.swiperContainer,
                  { width: CARD_WIDTH, height: CARD_HEIGHT },
                ] as any}
              />
            </View>
          </View>

          {/* Action buttons */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.btnDislike}
              onPress={() => swiperRef.current?.swipeLeft()}
              activeOpacity={0.8}
            >
              <X size={28} color="#E63946" strokeWidth={2.5} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.btnLike}
              onPress={() => swiperRef.current?.swipeRight()}
              activeOpacity={0.8}
            >
              <Heart size={28} color="#4CAF50" strokeWidth={2.5} fill="#4CAF50" />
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
          navigation.navigate('Chat', { otherUserId: id, otherUserName: name });
        }}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#121212',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#121212',
    gap: 10,
  },
  mainWrapper: {
    flex: 1,
  },

  // ── Swiper ────────────────────────────────────────────────────────────────
  swiperAligner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 24,
  },
  swiperContainer: {
    position: Platform.OS === 'web' ? ('relative' as any) : 'absolute',
  },

  // ── Card ──────────────────────────────────────────────────────────────────
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    // Shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 14,
  },
  carImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  carPlaceholder: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    backgroundColor: '#1E1E1E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderIcon: {
    fontSize: 64,
  },
  gradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '60%',
    borderRadius: 28,
  },

  // ── Goal badge ────────────────────────────────────────────────────────────
  goalBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderWidth: 1,
    borderColor: 'rgba(230,57,70,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  goalText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },

  // ── Info block ────────────────────────────────────────────────────────────
  infoBlock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: 22,
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },

  // Avatar
  avatarWrapper: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    position: 'relative',
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
  },
  avatarFallback: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '700',
  },
  avatarRing: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: (AVATAR_SIZE + 4) / 2,
    borderWidth: 2.5,
    borderColor: '#E63946',
  },

  // Text
  textBlock: {
    flex: 1,
    gap: 4,
  },
  nameText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.2,
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cityText: {
    fontSize: 13,
    color: '#bbb',
    fontWeight: '500',
  },

  // Car row
  carRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  carText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '500',
    letterSpacing: 0.3,
  },

  // ── Action buttons ────────────────────────────────────────────────────────
  // ── Action buttons ────────────────────────────────────────────────────────
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 44,
    position: 'absolute',
    // Раньше было 40 / 28. Поднимаем выше:
    bottom: Platform.OS === 'web' ? 100 : 80, 
    left: 0,
    right: 0,
    zIndex: 999, // Гарантируем, что кнопки поверх всего
  },
  btnDislike: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1C1C1C',
    borderWidth: 2,
    borderColor: '#E63946',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#E63946',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  btnLike: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1C1C1C',
    borderWidth: 2,
    borderColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },

  // ── Empty state ───────────────────────────────────────────────────────────
  emptyIcon: {
    fontSize: 56,
    marginBottom: 8,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  emptySubtitle: {
    color: '#666',
    fontSize: 14,
    marginBottom: 12,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E63946',
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 30,
    marginTop: 4,
  },
  refreshBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.3,
  },
});