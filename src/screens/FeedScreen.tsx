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

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

// --- ИНТЕРФЕЙСЫ ---
interface Profile {
  id: string;
  full_name: string;
  car_model: string | null;
  car_photo_url: string | null;
  avatar_url: string | null;
}

interface MatchedProfile {
  id: string;
  full_name: string;
  car_photo_url: string | null;
  avatar_url: string | null;
}

interface PendingMatch {
  matchId: string;
  isUser1: boolean;
  profile: MatchedProfile;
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

  useEffect(() => {
    if (!matchModalVisible && matchQueue.length > 0) {
      const [next, ...rest] = matchQueue;
      setMatchQueue(rest);
      setActiveMatch(next);
      setMatchModalVisible(true);
    }
  }, [matchModalVisible, matchQueue]);

  async function init() {
    setIsLoading(true);
    setIsDepleted(false);
    try {
      const { data: authData } = await supabase.auth.getSession();
      const session = authData?.session;
      
      if (!session?.user) {
        setIsLoading(false);
        return;
      }

      const uid = session.user.id;
      setCurrentUserId(uid);

      const { data: swipedData } = await supabase
        .from('likes')
        .select('to_user_id')
        .eq('from_user_id', uid);

      const swipedIds = swipedData?.map(s => s.to_user_id) || [];
      const excludeIds = [uid, ...swipedIds];

      let query = supabase
        .from('profiles')
        .select('id, full_name, car_model, car_photo_url, avatar_url');
      
      if (excludeIds.length > 0) {
        query = query.not('id', 'in', `(${excludeIds.join(',')})`);
      }

      const { data, error } = await query.limit(20);

      if (error) throw error;
      if (!data || data.length === 0) {
        setIsDepleted(true);
      } else {
        setProfiles(data);
      }
    } catch (e: any) {
      console.error("Ошибка загрузки:", e.message);
    } finally {
      setIsLoading(false);
    }
  }

  const handleSwipe = async (index: number, type: 'like' | 'dislike') => {
    const target = profiles[index];
    if (!target || !currentUserId) return;

    try {
      await supabase.from('likes').upsert(
        { from_user_id: currentUserId, to_user_id: target.id, type },
        { onConflict: 'from_user_id,to_user_id' }
      );
    } catch (e) {
      console.error("Ошибка при свайпе:", e);
    }
  };

  const EmptyState = () => (
    <View style={styles.centered}>
      <Text style={styles.emptyEmoji}>🏎️💨</Text>
      <Text style={styles.emptyTitle}>Машины закончились</Text>
      <Text style={styles.emptySub}>Заходите позже или попробуйте обновить</Text>
      <TouchableOpacity style={styles.refreshBtn} onPress={init}>
        <Text style={styles.refreshBtnText}>Обновить список</Text>
      </TouchableOpacity>
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#E53935" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {isDepleted || profiles.length === 0 ? (
        <EmptyState />
      ) : (
        <View style={styles.mainWrapper}>
          <View style={styles.swiperContainer}>
            <Swiper
              ref={swiperRef}
              cards={profiles}
              renderCard={(card) => {
                if (!card) return null;
                return (
                  <View style={styles.card}>
                    {card.car_photo_url ? (
                      <Image source={{ uri: card.car_photo_url }} style={styles.image} />
                    ) : (
                      <View style={[styles.image, { backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' }]}>
                         <Text style={{color: '#666'}}>Нет фото</Text>
                      </View>
                    )}
                    <View style={styles.cardInfo}>
                      <Text style={styles.cardName}>{card.full_name}</Text>
                      <Text style={styles.cardSub}>{card.car_model || 'Авто не указано'}</Text>
                    </View>
                  </View>
                );
              }}
              onSwipedLeft={(i) => handleSwipe(i, 'dislike')}
              onSwipedRight={(i) => handleSwipe(i, 'like')}
              onSwipedAll={() => setIsDepleted(true)}
              backgroundColor="transparent"
              stackSize={2}
              disableBottomSwipe
              disableTopSwipe
              cardVerticalMargin={0}
              cardHorizontalMargin={10}
              animateCardOpacity
            />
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
  mainWrapper: { flex: 1, position: 'relative' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212', padding: 20 },
  swiperContainer: { 
    height: SCREEN_HEIGHT * 0.65, // Уменьшили высоту, чтобы кнопки влезли
    zIndex: 1 
  },
  card: { 
    height: SCREEN_HEIGHT * 0.55, // Уменьшили высоту карточки
    borderRadius: 20, 
    backgroundColor: '#1E1E1E', 
    overflow: 'hidden',
    ...Platform.select({
      web: { boxShadow: '0 10px 20px rgba(0,0,0,0.3)' } as any,
      default: { elevation: 5 }
    })
  },
  image: { width: '100%', height: '80%', resizeMode: 'cover' },
  cardInfo: { padding: 15 },
  cardName: { fontSize: 22, fontWeight: 'bold', color: '#fff' },
  cardSub: { fontSize: 14, color: '#aaa' },
  actions: { 
    flexDirection: 'row', 
    justifyContent: 'center', 
    gap: 40, 
    position: 'absolute',
    // ПОДНЯЛИ КНОПКИ: теперь 120 на вебе и 100 на мобилках
    bottom: Platform.OS === 'web' ? 120 : 100,
    left: 0,
    right: 0,
    zIndex: 999,
    alignItems: 'center',
    height: 100,
  },
  btnDislike: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#1E1E1E', borderWidth: 2, borderColor: '#F44336', justifyContent: 'center', alignItems: 'center' },
  btnLike: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#1E1E1E', borderWidth: 2, borderColor: '#4CAF50', justifyContent: 'center', alignItems: 'center' },
  iconX: { color: '#F44336', fontSize: 26, fontWeight: 'bold' },
  iconHeart: { color: '#4CAF50', fontSize: 26 },
  emptyEmoji: { fontSize: 60, marginBottom: 10 },
  emptyTitle: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginBottom: 5 },
  emptySub: { color: '#888', textAlign: 'center', marginBottom: 25 },
  refreshBtn: { backgroundColor: '#E53935', paddingHorizontal: 25, paddingVertical: 12, borderRadius: 25 },
  refreshBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 }
});