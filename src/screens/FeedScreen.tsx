// src/screens/FeedScreen.tsx
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Dimensions,
    Image,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import Swiper from 'react-native-deck-swiper';
import { SafeAreaView } from 'react-native-safe-area-context';
import MatchModal from '../components/MatchModal';
import { supabase } from '../lib/supabase';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Profile {
  id: string;
  full_name: string;
  car_model: string | null;
  brand: string;
  bio: string | null;
  city: string | null;
  telegram: string;
  orientation: string | null;
  goal: string | null;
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
  const [swipedInSession, setSwipedInSession] = useState<string[]>([]);
  const [matchQueue, setMatchQueue] = useState<PendingMatch[]>([]);
  const [activeMatch, setActiveMatch] = useState<PendingMatch | null>(null);
  const [matchModalVisible, setMatchModalVisible] = useState(false);

  useEffect(() => {
    initLoad();
  }, []);

  useEffect(() => {
    if (!matchModalVisible && matchQueue.length > 0) {
      const [next, ...rest] = matchQueue;
      setMatchQueue(rest);
      setActiveMatch(next);
      setMatchModalVisible(true);
    }
  }, [matchModalVisible, matchQueue]);

  async function initLoad() {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setCurrentUserId(user.id);
      await Promise.all([loadProfiles(user.id), checkUnseenMatches(user.id)]);
    } catch (err) {
      console.error('FeedScreen initLoad error:', err);
    } finally {
      setIsLoading(false);
    }
  }

  async function loadProfiles(userId: string) {
    const { data: likedRows, error: likesError } = await supabase
      .from('likes')
      .select('to_user_id')
      .eq('from_user_id', userId)
      .eq('type', 'like');

    if (likesError) throw likesError;

    const permanentlyExcluded: string[] = [
      userId,
      ...(likedRows ?? []).map((r: { to_user_id: string }) => r.to_user_id),
    ];

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .not('id', 'in', `(${permanentlyExcluded.join(',')})`)
      .limit(50);

    if (error) throw error;

    setProfiles(data ?? []);
    setIsDepleted((data ?? []).length === 0);
  }

  async function checkUnseenMatches(userId: string) {
    const { data, error } = await supabase
      .from('matches')
      .select(`
        id,
        user1_id,
        user2_id,
        is_seen_by_user1,
        is_seen_by_user2,
        user1:profiles!matches_user1_id_fkey(id, full_name, car_photo_url, avatar_url),
        user2:profiles!matches_user2_id_fkey(id, full_name, car_photo_url, avatar_url)
      `)
      .or(
        `and(user1_id.eq.${userId},is_seen_by_user1.eq.false),` +
        `and(user2_id.eq.${userId},is_seen_by_user2.eq.false)`
      )
      .order('created_at', { ascending: true });

    if (error) {
      console.error('checkUnseenMatches error:', error);
      return;
    }

    const pending: PendingMatch[] = (data ?? []).map((m: any) => {
      const isUser1 = m.user1_id === userId;
      const otherProfile = isUser1 ? m.user2 : m.user1;
      return {
        matchId: m.id,
        isUser1,
        profile: {
          id: otherProfile.id,
          full_name: otherProfile.full_name,
          car_photo_url: otherProfile.car_photo_url,
          avatar_url: otherProfile.avatar_url,
        },
      };
    });

    if (pending.length > 0) setMatchQueue(pending);
  }

  async function handleSwipeAction(cardIndex: number, type: 'like' | 'dislike') {
    setProfiles((prev) => {
      const targetProfile = prev[cardIndex];
      if (!targetProfile || !currentUserId) return prev;
      processSwipe(targetProfile, type);
      return prev;
    });
  }

  async function processSwipe(targetProfile: Profile, type: 'like' | 'dislike') {
    if (!currentUserId) return;

    try {
      if (type === 'dislike') {
        setSwipedInSession((prev) => [...prev, targetProfile.id]);
        await supabase
          .from('likes')
          .upsert(
            { from_user_id: currentUserId, to_user_id: targetProfile.id, type: 'dislike' },
            { onConflict: 'from_user_id,to_user_id' }
          );
        return;
      }

      // Upsert like
      const { error: insertError } = await supabase
        .from('likes')
        .upsert(
          { from_user_id: currentUserId, to_user_id: targetProfile.id, type: 'like' },
          { onConflict: 'from_user_id,to_user_id' }
        );
      if (insertError) throw insertError;

      // Check mutual like
      const { data: mutualLike, error: mutualError } = await supabase
        .from('likes')
        .select('id')
        .eq('from_user_id', targetProfile.id)
        .eq('to_user_id', currentUserId)
        .eq('type', 'like')
        .maybeSingle();

      if (mutualError) throw mutualError;
      if (!mutualLike) return;

      // Check if match already exists to avoid duplicates
      const { data: existingMatch } = await supabase
        .from('matches')
        .select('id')
        .or(
          `and(user1_id.eq.${currentUserId},user2_id.eq.${targetProfile.id}),` +
          `and(user1_id.eq.${targetProfile.id},user2_id.eq.${currentUserId})`
        )
        .maybeSingle();

      if (existingMatch) return;

      // Create match: user1 = target (they liked first), user2 = current user
      const { data: newMatch, error: matchError } = await supabase
        .from('matches')
        .insert({
          user1_id: targetProfile.id,
          user2_id: currentUserId,
          is_seen_by_user1: false,
          is_seen_by_user2: true,
        })
        .select('id')
        .single();

      if (matchError) throw matchError;

      const pending: PendingMatch = {
        matchId: newMatch.id,
        isUser1: false,
        profile: {
          id: targetProfile.id,
          full_name: targetProfile.full_name,
          car_photo_url: targetProfile.car_photo_url,
          avatar_url: targetProfile.avatar_url,
        },
      };

      setMatchQueue((prev) => [...prev, pending]);
    } catch (err) {
      console.error('processSwipe error:', err);
    }
  }

  function handleMatchClose() {
    setMatchModalVisible(false);
    setActiveMatch(null);
  }

  function handleMatchMessage(otherUserId: string, otherUserName: string) {
    setMatchModalVisible(false);
    setActiveMatch(null);
    navigation.navigate('Сообщения', {
      screen: 'Chat',
      params: { otherUserId, otherUserName },
    });
  }

  const sessionIgnoredSet = new Set(swipedInSession);
  const visibleProfiles = profiles.filter((p) => !sessionIgnoredSet.has(p.id));

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#E53935" />
        <Text style={styles.loadingText}>Загружаем тачки...</Text>
      </View>
    );
  }

  if (isDepleted || visibleProfiles.length === 0) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>🏎️</Text>
          <Text style={styles.emptyTitle}>Машины закончились</Text>
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={() => {
              setSwipedInSession([]);
              if (currentUserId) loadProfiles(currentUserId);
            }}
          >
            <Text style={styles.refreshText}>Обновить</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.swiperContainer}>
        <Swiper
          ref={swiperRef}
          cards={visibleProfiles}
          cardIndex={0}
          renderCard={(profile: Profile) => (
            <View style={styles.card}>
              {profile?.car_photo_url ? (
                <Image source={{ uri: profile.car_photo_url }} style={styles.image} />
              ) : (
                <View style={[styles.image, styles.imagePlaceholder]}>
                  <Text style={styles.imagePlaceholderText}>Нет фото</Text>
                </View>
              )}
              <View style={styles.cardInfo}>
                <Text style={styles.cardName}>{profile?.full_name || 'Без имени'}</Text>
                <Text style={styles.cardSub}>
                  {profile?.city || 'Город не указан'} · {profile?.car_model || 'Авто не указано'}
                </Text>
              </View>
            </View>
          )}
          onSwipedLeft={(i) => handleSwipeAction(i, 'dislike')}
          onSwipedRight={(i) => handleSwipeAction(i, 'like')}
          onSwipedAll={() => setIsDepleted(true)}
          backgroundColor="transparent"
          stackSize={2}
          verticalSwipe={false}
          cardVerticalMargin={20}
          cardHorizontalMargin={15}
          containerStyle={{ height: SCREEN_HEIGHT * 0.7 }}
          overlayLabels={{
            left: {
              title: 'NOPE',
              style: { label: styles.overlayNope, wrapper: styles.overlayWrapperLeft },
            },
            right: {
              title: 'LIKE',
              style: { label: styles.overlayLike, wrapper: styles.overlayWrapperRight },
            },
          }}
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

      <MatchModal
        visible={matchModalVisible}
        matchedProfile={activeMatch?.profile ?? null}
        matchId={activeMatch?.matchId ?? null}
        isUser1={activeMatch?.isUser1 ?? false}
        onClose={handleMatchClose}
        onMessage={handleMatchMessage}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#121212' },
  centered: { flex: 1, backgroundColor: '#121212', justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#fff', marginTop: 10 },
  swiperContainer: { height: SCREEN_HEIGHT * 0.72, zIndex: 1 },
  card: { height: SCREEN_HEIGHT * 0.6, borderRadius: 20, backgroundColor: '#1E1E1E', overflow: 'hidden', elevation: 5 },
  image: { width: '100%', height: '75%', resizeMode: 'cover' },
  imagePlaceholder: { backgroundColor: '#2A2A2A', justifyContent: 'center', alignItems: 'center' },
  imagePlaceholderText: { color: '#555' },
  cardInfo: { padding: 15 },
  cardName: { fontSize: 22, fontWeight: 'bold', color: '#fff' },
  cardSub: { fontSize: 14, color: '#aaa', marginTop: 4 },
  actions: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 40, height: 100, marginTop: -20, zIndex: 10 },
  btnDislike: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#1E1E1E', borderWidth: 2, borderColor: '#F44336', justifyContent: 'center', alignItems: 'center' },
  btnLike: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#1E1E1E', borderWidth: 2, borderColor: '#4CAF50', justifyContent: 'center', alignItems: 'center' },
  iconX: { color: '#F44336', fontSize: 26, fontWeight: 'bold' },
  iconHeart: { color: '#4CAF50', fontSize: 26 },
  overlayLike: { fontSize: 32, fontWeight: 'bold', color: '#4CAF50', borderWidth: 4, borderColor: '#4CAF50', padding: 10, borderRadius: 10 },
  overlayNope: { fontSize: 32, fontWeight: 'bold', color: '#F44336', borderWidth: 4, borderColor: '#F44336', padding: 10, borderRadius: 10 },
  overlayWrapperLeft: { alignItems: 'flex-end', marginTop: 40, marginRight: 20 },
  overlayWrapperRight: { alignItems: 'flex-start', marginTop: 40, marginLeft: 20 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyEmoji: { fontSize: 60 },
  emptyTitle: { color: '#fff', fontSize: 20, marginTop: 10 },
  refreshBtn: { marginTop: 20, padding: 10, backgroundColor: '#1E1E1E', borderRadius: 10 },
  refreshText: { color: '#E53935' },
});