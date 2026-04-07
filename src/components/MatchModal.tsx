import React, { useRef } from 'react';
import {
    Dimensions,
    Image,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';
import { supabase } from '../lib/supabase'; // Проверь путь к конфигу supabase
import { markMatchSeen } from '../services/notificationService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Types ────────────────────────────────────────────────────────────────────

interface MatchedProfile {
  id: string;
  full_name: string;
  car_photo_url: string | null;
  avatar_url: string | null;
}

interface MatchModalProps {
  visible: boolean;
  matchedProfile: MatchedProfile | null;
  matchId: string | null;
  isUser1: boolean;
  onClose: () => void;
  onMessage: (otherUserId: string, otherUserName: string) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function MatchModal({
  visible,
  matchedProfile,
  matchId,
  isUser1,
  onClose,
  onMessage,
}: MatchModalProps) {
  const confettiRef = useRef<any>(null);

  const photoUri =
    matchedProfile?.avatar_url ?? matchedProfile?.car_photo_url ?? null;

  // Вспомогательная функция для пометки просмотра
  async function markAsSeen() {
    if (!matchId) return;
    try {
      const { data } = await supabase.auth.getUser();
      const userId = data.user?.id;
      if (userId) {
        await markMatchSeen(matchId, userId);
      }
    } catch (e) {
      console.error("[MatchModal] Error marking seen:", e);
    }
  }

  async function handleClose() {
    await markAsSeen();
    onClose();
  }

  async function handleMessage() {
    if (!matchedProfile) return;
    await markAsSeen();
    onClose(); 
    onMessage(matchedProfile.id, matchedProfile.full_name);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onShow={() => confettiRef.current?.start()}
    >
      <View style={styles.overlay}>
        <ConfettiCannon
          ref={confettiRef}
          count={120}
          origin={{ x: SCREEN_WIDTH / 2, y: -20 }}
          autoStart={false}
          fadeOut
          colors={['#E53935', '#FF8F00', '#43A047', '#1E88E5', '#8E24AA']}
        />

        <View style={styles.container}>
          <Text style={styles.matchEmoji}>🔥</Text>
          <Text style={styles.matchTitle}>IT'S A MATCH!</Text>
          <Text style={styles.matchSubtitle}>Вы понравились друг другу</Text>

          <View style={styles.photoWrapper}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={styles.photo} />
            ) : (
              <View style={[styles.photo, styles.photoPlaceholder]}>
                <Text style={styles.photoPlaceholderText}>🚗</Text>
              </View>
            )}
          </View>

          <Text style={styles.matchedName}>
            {matchedProfile?.full_name ?? ''}
          </Text>

          <TouchableOpacity
            style={styles.btnMessage}
            activeOpacity={0.85}
            onPress={handleMessage}
          >
            <Text style={styles.btnMessageText}>Написать</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.btnClose}
            activeOpacity={0.75}
            onPress={handleClose}
          >
            <Text style={styles.btnCloseText}>Закрыть</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: SCREEN_WIDTH * 0.85,
    borderRadius: 24,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  matchEmoji: { fontSize: 48, marginBottom: 8 },
  matchTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#E53935',
    letterSpacing: 2,
    textAlign: 'center',
  },
  matchSubtitle: {
    fontSize: 15,
    color: '#888',
    marginTop: 8,
    marginBottom: 28,
    textAlign: 'center',
  },
  photoWrapper: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 3,
    borderColor: '#E53935',
    overflow: 'hidden',
    marginBottom: 20,
  },
  photo: { width: '100%', height: '100%', resizeMode: 'cover' },
  photoPlaceholder: {
    backgroundColor: '#2A2A2A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoPlaceholderText: { fontSize: 48 },
  matchedName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 32,
    textAlign: 'center',
  },
  btnMessage: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    backgroundColor: '#E53935',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  btnMessageText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  btnClose: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    backgroundColor: '#2C2C2C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnCloseText: { color: '#888', fontSize: 16, fontWeight: '600' },
});