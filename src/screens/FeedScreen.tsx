import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import Swiper from 'react-native-deck-swiper';
import { SafeAreaView } from 'react-native-safe-area-context';
import MatchModal from '../components/MatchModal';
import { supabase } from '../lib/supabase';

// Вычисляем размеры один раз
const { width: WINDOW_WIDTH, height: WINDOW_HEIGHT } = Dimensions.get('window');
const CARD_WIDTH = Platform.OS === 'web' ? Math.min(WINDOW_WIDTH * 0.9, 400) : WINDOW_WIDTH * 0.92;
const CARD_HEIGHT = WINDOW_HEIGHT * 0.55;

// --- ИНТЕРФЕЙСЫ ---
interface Profile {
  id: string;
  full_name: string;
  car_model: string | null;
  car_photo_url: string | null;
  avatar_url: string | null;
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

  useEffect(() => {
    init();
  }, []);

  // --- УПРАВЛЕНИЕ ОЧЕРЕДЬЮ МОДАЛОК ---
  useEffect(() => {
    if (!matchModalVisible && matchQueue.length > 0) {
      const [next, ...rest] = matchQueue;
      setMatchQueue(rest);
      setActiveMatch(next);
      setMatchModalVisible(true);
    }
  }, [matchModalVisible, matchQueue]);

  // --- REALTIME ПОДПИСКА (Мгновенные мэтчи) ---
  useEffect(() => {
    if (!currentUserId) return;

    const matchChannel = supabase
      .channel('realtime_matches')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'matches' },
        (payload) => {
          const newMatch = payload.new;
          if (newMatch.user1_id === currentUserId || newMatch.user2_id === currentUserId) {
            console.log("Realtime Match!", newMatch.id);
            fetchSingleMatch(newMatch.id);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(matchChannel);
    };
  }, [currentUserId]);

  async function init() {
    setIsLoading(true);
    setIsDepleted(false);
    try {
      const { data: authData } = await supabase.auth.getSession();
      const session = authData?.session;
      if (!session?.user) { setIsLoading(false); return; }

      const uid = session.user.id;
      setCurrentUserId(uid);

      // Загружаем тех, кого уже свайпнули
      const { data: swipedData } = await supabase.from('likes').select('to_user_id').eq('from_user_id', uid);
      const swipedIds = swipedData?.map(s => s.to_user_id) || [];
      const excludeIds = [uid, ...swipedIds];

      let query = supabase.from('profiles').select('id, full_name, car_model, car_photo_url, avatar_url');
      if (excludeIds.length > 0) query = query.not('id', 'in', `(${excludeIds.join(',')})`);

      const { data, error } = await query.limit(20);
      if (error) throw error;
      
      if (!data || data.length === 0) setIsDepleted(true);
      else setProfiles(data);
    } catch (e: any) {
      console.error("Ошибка загрузки:", e.message);
    } finally {
      setIsLoading(false);
    }
  }

  // Функция для дозагрузки данных конкретного мэтча (с фиксом TypeScript ошибок)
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
    
    // ФИКС ОШИБОК TS: Supabase может вернуть профили как массивы
    const rawOtherProfile = isUser1 ? data.user2 : data.user1;
    const otherProfile: any = Array.isArray(rawOtherProfile) ? rawOtherProfile[0] : rawOtherProfile;

    if (!otherProfile) return;

    const newMatch: PendingMatch = {
      matchId: data.id,
      isUser1,
      profile: {
        id: otherProfile.id,
        full_name: otherProfile.full_name,
        car_photo_url: otherProfile.car_photo_url,
        avatar_url: otherProfile.avatar_url,
      },
    };

    setMatchQueue(prev => [...prev, newMatch]);
  }

  const handleSwipe = async (index: number, type: 'like' | 'dislike') => {
    const target = profiles[index];
    if (!target || !currentUserId) return;
    try {
      await supabase.from('likes').upsert(
        { from_user_id: currentUserId, to_user_id: target.id, type },
        { onConflict: 'from_user_id,to_user_id' }
      );
    } catch (e) { console.error(e); }
  };

  if (isLoading) return <View style={styles.centered}><ActivityIndicator size="large" color="#E53935" /></View>;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {isDepleted || profiles.length === 0 ? (
        <View style={styles.centered}>
          <Text style={{fontSize: 50}}>🏎️💨</Text>
          <Text style={{color: '#fff', fontSize: 20, marginVertical: 20}}>Анкеты закончились</Text>
          <TouchableOpacity style={styles.refreshBtn} onPress={init}>
            <Text style={styles.refreshBtnText}>Обновить</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.mainWrapper}>
          <View style={styles.swiperAligner}>
            <View style={styles.swiperLimit}>
              <Swiper
                ref={swiperRef}
                cards={profiles}
                renderCard={(card) => (
                  <View style={styles.card}>
                    <View style={styles.imageBox}>
                      {card?.car_photo_url ? (
                        <Image source={{ uri: card.car_photo_url }} style={styles.image} resizeMode="contain" />
                      ) : (
                        <View style={styles.placeholder}>
                          <Text style={styles.placeholderText}>Нет фото автомобиля</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.infoBox}>
                      <Text style={styles.name} numberOfLines={1}>{card?.full_name}</Text>
                      <Text style={styles.sub} numberOfLines={1}>{card?.car_model || 'Авто не указано'}</Text>
                    </View>
                  </View>
                )}
                onSwipedLeft={(i) => handleSwipe(i, 'dislike')}
                onSwipedRight={(i) => handleSwipe(i, 'like')}
                onSwipedAll={() => setIsDepleted(true)}
                backgroundColor="transparent"
                stackSize={2}
                disableBottomSwipe
                disableTopSwipe
                cardHorizontalMargin={0}
                cardVerticalMargin={0}
                containerStyle={styles.swiperInternalContainer}
              />
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.btnDislike} onPress={() => swiperRef.current?.swipeLeft()}>
              <Text style={styles.iconX}>✕</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnLike} onPress={() => swiperRef.current?.swipeRight()}>
              <Text style={styles.iconHeart}>♥</Text>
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#121212' },
  mainWrapper: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212' },
  swiperAligner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 40,
  },
  swiperLimit: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    zIndex: 1,
  },
  swiperInternalContainer: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    position: Platform.OS === 'web' ? 'relative' : 'absolute',
  } as any,
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 24,
    backgroundColor: '#1E1E1E',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#333',
  },
  imageBox: {
    height: '75%',
    width: '100%',
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  image: { width: '100%', height: '100%' },
  placeholder: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#252525', width: '100%' },
  placeholderText: { color: '#555', fontSize: 14 },
  infoBox: {
    height: '25%',
    width: '100%',
    padding: 20,
    justifyContent: 'center',
    backgroundColor: '#1E1E1E',
  },
  name: { fontSize: 24, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  sub: { fontSize: 16, color: '#aaa' },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 40,
    position: 'absolute',
    bottom: Platform.OS === 'web' ? 100 : 80,
    left: 0,
    right: 0,
    zIndex: 999,
  },
  btnDislike: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#1E1E1E', borderWidth: 2, borderColor: '#F44336', justifyContent: 'center', alignItems: 'center' },
  btnLike: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#1E1E1E', borderWidth: 2, borderColor: '#4CAF50', justifyContent: 'center', alignItems: 'center' },
  iconX: { color: '#F44336', fontSize: 26, fontWeight: 'bold' },
  iconHeart: { color: '#4CAF50', fontSize: 26 },
  refreshBtn: { backgroundColor: '#E53935', paddingHorizontal: 25, paddingVertical: 12, borderRadius: 25 },
  refreshBtnText: { color: '#fff', fontWeight: 'bold' }
});