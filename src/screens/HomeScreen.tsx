// src/screens/HomeScreen.tsx
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { uploadImage } from '../lib/uploadImage';

// ─── Constants ───────────────────────────────────────────────────────────────

const BG = '#121212';
const SURFACE = '#1E1E1E';
const BORDER = '#2A2A2A';
const ACCENT = '#E63946';

const GOALS = [
  { label: 'Покатушки 🏎️', value: 'drive' },
  { label: 'Кофе ☕', value: 'coffee' },
  { label: 'Секс 🔞', value: 'sex' },
  { label: 'Просто общение 💬', value: 'chat' },
];

const ORIENTATIONS = [
  { label: 'Гетеро', value: 'hetero' },
  { label: 'Гомо', value: 'homo' },
  { label: 'Би', value: 'bi' },
];

const GOAL_LABELS: Record<string, string> = {
  drive: 'Покатушки 🏎️',
  coffee: 'Кофе ☕',
  sex: 'Секс 🔞',
  chat: 'Просто общение 💬',
};

const ORIENTATION_LABELS: Record<string, string> = {
  hetero: 'Гетеро',
  homo: 'Гомо',
  bi: 'Би',
};

// ─── Types ───────────────────────────────────────────────────────────────────

interface Profile {
  id: string;
  full_name: string;
  age: number | null;
  bio: string | null;
  telegram: string | null;
  orientation: string | null;
  brand: string;
  car_model: string | null;
  year: number | null;
  goal: string | null;
  avatar_url: string | null;
  car_photo_url: string | null;
}

interface FormState {
  full_name: string;
  age: string;
  bio: string;
  telegram: string;
  orientation: string;
  brand: string;
  car_model: string;
  year: string;
  goal: string;
}

const EMPTY_FORM: FormState = {
  full_name: '',
  age: '',
  bio: '',
  telegram: '',
  orientation: '',
  brand: '',
  car_model: '',
  year: '',
  goal: '',
};

const profileToForm = (p: Profile): FormState => ({
  full_name: p.full_name ?? '',
  age: p.age != null ? String(p.age) : '',
  bio: p.bio ?? '',
  telegram: p.telegram ?? '',
  orientation: p.orientation ?? '',
  brand: p.brand ?? '',
  car_model: p.car_model ?? '',
  year: p.year != null ? String(p.year) : '',
  goal: p.goal ?? '',
});

// ─── Component ───────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const [ownerPhotoUri, setOwnerPhotoUri] = useState<string | null>(null);
  const [carPhotoUri, setCarPhotoUri] = useState<string | null>(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const setField = (key: keyof FormState) => (value: string) =>
    setForm(f => ({ ...f, [key]: value }));

  // ─── Fetch ──────────────────────────────────────────────────────────────

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('profiles')
        .select()
        .eq('id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      if (data) setProfile(data);
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    } finally {
      setLoading(false);
    }
  };

  // ─── Image picker ────────────────────────────────────────────────────────

  const pickImage = async (onPicked: (uri: string) => void) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Нет доступа', 'Разреши доступ к фото в настройках.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      onPicked(result.assets[0].uri);
    }
  };

  // ─── Edit ────────────────────────────────────────────────────────────────

  const handleEdit = () => {
    if (!profile) return;
    setForm(profileToForm(profile));
    setOwnerPhotoUri(null);
    setCarPhotoUri(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setOwnerPhotoUri(null);
    setCarPhotoUri(null);
    setForm(EMPTY_FORM);
  };

  // ─── Save ────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (
      !form.full_name.trim() ||
      !form.brand.trim() ||
      !form.car_model.trim() ||
      !form.year.trim() ||
      !form.goal ||
      !form.orientation
    ) {
      Alert.alert('Заполни все поля', 'Укажи имя, марку, модель, год, ориентацию и цель.');
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let avatarUrl = profile?.avatar_url ?? null;
      let carPhotoUrl = profile?.car_photo_url ?? null;

      if (ownerPhotoUri) {
        avatarUrl = await uploadImage(ownerPhotoUri, user.id, 'avatars');
      }

      if (carPhotoUri) {
        carPhotoUrl = await uploadImage(carPhotoUri, user.id, 'cars');
      }

      const { data, error } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          full_name: form.full_name.trim(),
          age: form.age ? Number(form.age) : null,
          bio: form.bio.trim() || null,
          telegram: form.telegram.trim() || null,
          orientation: form.orientation,
          brand: form.brand.trim(),
          car_model: form.car_model.trim(),
          year: form.year ? Number(form.year) : null,
          goal: form.goal,
          avatar_url: avatarUrl,
          car_photo_url: carPhotoUrl,
        })
        .select()
        .single();

      if (error) throw error;

      setProfile(data);
      setIsEditing(false);
      setOwnerPhotoUri(null);
      setCarPhotoUri(null);
      setForm(EMPTY_FORM);
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    } finally {
      setSaving(false);
    }
  };

  // ─── Sign out ────────────────────────────────────────────────────────────

  const handleSignOut = async () => {
    Alert.alert('Выход', 'Уверен, что хочешь выйти?', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Выйти',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
        },
      },
    ]);
  };

  // ─── Render helpers ──────────────────────────────────────────────────────

  const PhotoPickerBlock = ({
    uri,
    fallbackUrl,
    label,
    wide = false,
    onPress,
  }: {
    uri: string | null;
    fallbackUrl?: string | null;
    label: string;
    wide?: boolean;
    onPress: () => void;
  }) => {
    const displayUri = uri ?? fallbackUrl ?? null;
    return (
      <TouchableOpacity
        style={[styles.photoPicker, wide ? styles.photoPickerWide : styles.photoPickerSquare]}
        onPress={onPress}
        activeOpacity={0.8}
      >
        {displayUri ? (
          <>
            <Image
              source={{ uri: displayUri }}
              style={wide ? styles.photoPickerImageWide : styles.photoPickerImageSquare}
              resizeMode="cover"
            />
            <View style={styles.photoPickerOverlay}>
              <Text style={styles.photoPickerOverlayText}>Изменить</Text>
            </View>
          </>
        ) : (
          <View style={styles.photoPickerEmpty}>
            <Text style={styles.photoPickerEmoji}>{wide ? '🚗' : '📷'}</Text>
            <Text style={styles.photoPickerHint}>{label}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // ─── Loading ─────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={ACCENT} />
      </View>
    );
  }

  // ─── Setup form (new user) ────────────────────────────────────────────────

  if (!profile && !isEditing) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.screenTitle}>Твой гараж 🏎️</Text>

          <Text style={styles.sectionLabel}>О СЕБЕ</Text>
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <PhotoPickerBlock
                uri={ownerPhotoUri}
                label="Добавить фото"
                onPress={() => pickImage(setOwnerPhotoUri)}
              />
              <View style={{ flex: 1, gap: 8 }}>
                <TextInput
                  style={styles.input}
                  placeholder="Имя"
                  placeholderTextColor="#555"
                  value={form.full_name}
                  onChangeText={setField('full_name')}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Возраст"
                  placeholderTextColor="#555"
                  keyboardType="numeric"
                  value={form.age}
                  onChangeText={setField('age')}
                />
              </View>
            </View>
            <View style={styles.divider} />
            <TextInput
              style={[styles.input, { margin: 12 }]}
              placeholder="О себе..."
              placeholderTextColor="#555"
              multiline
              numberOfLines={3}
              value={form.bio}
              onChangeText={setField('bio')}
            />
            <View style={styles.divider} />
            <TextInput
              style={[styles.input, { margin: 12 }]}
              placeholder="Telegram (@username)"
              placeholderTextColor="#555"
              autoCapitalize="none"
              value={form.telegram}
              onChangeText={setField('telegram')}
            />
          </View>

          <Text style={styles.sectionLabel}>ОРИЕНТАЦИЯ</Text>
          <View style={styles.chipRow}>
            {ORIENTATIONS.map(o => (
              <TouchableOpacity
                key={o.value}
                style={[styles.chip, form.orientation === o.value && styles.chipActive]}
                onPress={() => setField('orientation')(o.value)}
              >
                <Text style={[styles.chipText, form.orientation === o.value && styles.chipTextActive]}>
                  {o.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionLabel}>МАШИНА</Text>
          <View style={styles.card}>
            <PhotoPickerBlock
              uri={carPhotoUri}
              label="Фото машины"
              wide
              onPress={() => pickImage(setCarPhotoUri)}
            />
            <View style={{ padding: 12, gap: 8 }}>
              <TextInput
                style={styles.input}
                placeholder="Марка (BMW, Toyota...)"
                placeholderTextColor="#555"
                value={form.brand}
                onChangeText={setField('brand')}
              />
              <TextInput
                style={styles.input}
                placeholder="Модель"
                placeholderTextColor="#555"
                value={form.car_model}
                onChangeText={setField('car_model')}
              />
              <TextInput
                style={styles.input}
                placeholder="Год выпуска"
                placeholderTextColor="#555"
                keyboardType="numeric"
                value={form.year}
                onChangeText={setField('year')}
              />
            </View>
          </View>

          <Text style={styles.sectionLabel}>ЦЕЛЬ НА СЕГОДНЯ</Text>
          <View style={styles.chipRow}>
            {GOALS.map(g => (
              <TouchableOpacity
                key={g.value}
                style={[styles.chip, form.goal === g.value && styles.chipActive]}
                onPress={() => setField('goal')(g.value)}
              >
                <Text style={[styles.chipText, form.goal === g.value && styles.chipTextActive]}>
                  {g.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>Сохранить и погнали 🚀</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Edit mode ────────────────────────────────────────────────────────────

  if (isEditing) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.screenTitle}>Редактировать</Text>

          <Text style={styles.sectionLabel}>О СЕБЕ</Text>
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <PhotoPickerBlock
                uri={ownerPhotoUri}
                fallbackUrl={profile?.avatar_url}
                label="Фото профиля"
                onPress={() => pickImage(setOwnerPhotoUri)}
              />
              <View style={{ flex: 1, gap: 8 }}>
                <TextInput
                  style={styles.input}
                  placeholder="Имя"
                  placeholderTextColor="#555"
                  value={form.full_name}
                  onChangeText={setField('full_name')}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Возраст"
                  placeholderTextColor="#555"
                  keyboardType="numeric"
                  value={form.age}
                  onChangeText={setField('age')}
                />
              </View>
            </View>
            <View style={styles.divider} />
            <TextInput
              style={[styles.input, { margin: 12 }]}
              placeholder="О себе..."
              placeholderTextColor="#555"
              multiline
              numberOfLines={3}
              value={form.bio}
              onChangeText={setField('bio')}
            />
            <View style={styles.divider} />
            <TextInput
              style={[styles.input, { margin: 12 }]}
              placeholder="Telegram (@username)"
              placeholderTextColor="#555"
              autoCapitalize="none"
              value={form.telegram}
              onChangeText={setField('telegram')}
            />
          </View>

          <Text style={styles.sectionLabel}>ОРИЕНТАЦИЯ</Text>
          <View style={styles.chipRow}>
            {ORIENTATIONS.map(o => (
              <TouchableOpacity
                key={o.value}
                style={[styles.chip, form.orientation === o.value && styles.chipActive]}
                onPress={() => setField('orientation')(o.value)}
              >
                <Text style={[styles.chipText, form.orientation === o.value && styles.chipTextActive]}>
                  {o.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionLabel}>МАШИНА</Text>
          <View style={styles.card}>
            <PhotoPickerBlock
              uri={carPhotoUri}
              fallbackUrl={profile?.car_photo_url}
              label="Фото машины"
              wide
              onPress={() => pickImage(setCarPhotoUri)}
            />
            <View style={{ padding: 12, gap: 8 }}>
              <TextInput
                style={styles.input}
                placeholder="Марка"
                placeholderTextColor="#555"
                value={form.brand}
                onChangeText={setField('brand')}
              />
              <TextInput
                style={styles.input}
                placeholder="Модель"
                placeholderTextColor="#555"
                value={form.car_model}
                onChangeText={setField('car_model')}
              />
              <TextInput
                style={styles.input}
                placeholder="Год выпуска"
                placeholderTextColor="#555"
                keyboardType="numeric"
                value={form.year}
                onChangeText={setField('year')}
              />
            </View>
          </View>

          <Text style={styles.sectionLabel}>ЦЕЛЬ НА СЕГОДНЯ</Text>
          <View style={styles.chipRow}>
            {GOALS.map(g => (
              <TouchableOpacity
                key={g.value}
                style={[styles.chip, form.goal === g.value && styles.chipActive]}
                onPress={() => setField('goal')(g.value)}
              >
                <Text style={[styles.chipText, form.goal === g.value && styles.chipTextActive]}>
                  {g.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>Обновить данные</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelEdit}>
            <Text style={styles.cancelText}>Отмена</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── View mode ────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.screenTitle}>Мой профиль</Text>

        {/* О себе */}
        <Text style={styles.sectionLabel}>О СЕБЕ</Text>
        <View style={styles.card}>
          {profile?.avatar_url ? (
            <Image
              source={{ uri: profile.avatar_url }}
              style={styles.profilePhoto}
              resizeMode="cover"
            />
          ) : null}
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>Имя</Text>
            <Text style={styles.cardValue}>{profile?.full_name || '—'}</Text>
          </View>
          {profile?.age != null && (
            <>
              <View style={styles.divider} />
              <View style={styles.cardRow}>
                <Text style={styles.cardLabel}>Возраст</Text>
                <Text style={styles.cardValue}>{profile.age}</Text>
              </View>
            </>
          )}
          {profile?.bio ? (
            <>
              <View style={styles.divider} />
              <View style={styles.cardRow}>
                <Text style={styles.cardLabel}>О себе</Text>
                <Text style={[styles.cardValue, { flexShrink: 1 }]}>{profile.bio}</Text>
              </View>
            </>
          ) : null}
          {profile?.telegram ? (
            <>
              <View style={styles.divider} />
              <View style={styles.cardRow}>
                <Text style={styles.cardLabel}>Telegram</Text>
                <Text style={[styles.cardValue, styles.cardValueAccent]}>{profile.telegram}</Text>
              </View>
            </>
          ) : null}
          {profile?.orientation ? (
            <>
              <View style={styles.divider} />
              <View style={styles.cardRow}>
                <Text style={styles.cardLabel}>Ориентация</Text>
                <Text style={styles.cardValue}>
                  {ORIENTATION_LABELS[profile.orientation] ?? profile.orientation}
                </Text>
              </View>
            </>
          ) : null}
        </View>

        {/* Машина */}
        <Text style={styles.sectionLabel}>МАШИНА</Text>
        <View style={styles.card}>
          {profile?.car_photo_url ? (
            <Image
              source={{ uri: profile.car_photo_url }}
              style={styles.carPhoto}
              resizeMode="cover"
            />
          ) : null}
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>Марка</Text>
            <Text style={styles.cardValue}>{profile?.brand || '—'}</Text>
          </View>
          {profile?.car_model ? (
            <>
              <View style={styles.divider} />
              <View style={styles.cardRow}>
                <Text style={styles.cardLabel}>Модель</Text>
                <Text style={styles.cardValue}>{profile.car_model}</Text>
              </View>
            </>
          ) : null}
          {profile?.year != null ? (
            <>
              <View style={styles.divider} />
              <View style={styles.cardRow}>
                <Text style={styles.cardLabel}>Год</Text>
                <Text style={styles.cardValue}>{profile.year}</Text>
              </View>
            </>
          ) : null}
          {profile?.goal ? (
            <>
              <View style={styles.divider} />
              <View style={styles.cardRow}>
                <Text style={styles.cardLabel}>Цель</Text>
                <Text style={[styles.cardValue, styles.cardValueAccent]}>
                  {GOAL_LABELS[profile.goal] ?? profile.goal}
                </Text>
              </View>
            </>
          ) : null}
        </View>

        <TouchableOpacity style={styles.editBtn} onPress={handleEdit}>
          <Text style={styles.editBtnText}>Редактировать профиль</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <Text style={styles.signOutText}>Выйти из аккаунта</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  centered: { flex: 1, backgroundColor: BG, justifyContent: 'center', alignItems: 'center' },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 48, gap: 8 },

  screenTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 8,
  },

  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: ACCENT,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginTop: 8,
    marginBottom: 4,
    marginLeft: 4,
  },

  card: {
    backgroundColor: SURFACE,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: 'hidden',
  },

  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 13,
    paddingHorizontal: 16,
    gap: 12,
  },
  cardLabel: { fontSize: 14, color: '#666', fontWeight: '500', flexShrink: 0 },
  cardValue: { fontSize: 14, color: '#fff', fontWeight: '600', flex: 1, textAlign: 'right' },
  cardValueAccent: { color: ACCENT },
  divider: { height: 1, backgroundColor: BORDER, marginHorizontal: 16 },

  // Photos (view mode)
  profilePhoto: {
    width: '100%',
    height: 220,
  },
  carPhoto: {
    width: '100%',
    height: 200,
  },

  // Photo picker (edit mode)
  photoPicker: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
    borderRadius: 12,
  },
  photoPickerSquare: { width: 100, height: 100, margin: 12 },
  photoPickerWide: { width: '100%', height: 180, borderRadius: 0, borderWidth: 0 },
  photoPickerImageSquare: { width: 100, height: 100 },
  photoPickerImageWide: { width: '100%', height: 180 },
  photoPickerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoPickerOverlayText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  photoPickerEmpty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 6, padding: 8 },
  photoPickerEmoji: { fontSize: 26 },
  photoPickerHint: { fontSize: 11, color: '#555', textAlign: 'center' },

  // Chips
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
  },
  chipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipText: { color: '#777', fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: '#fff', fontWeight: '700' },

  // Inputs
  input: {
    backgroundColor: BG,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 15,
  },

  // Buttons
  saveBtn: {
    backgroundColor: ACCENT,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: ACCENT,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  cancelBtn: { paddingVertical: 14, alignItems: 'center' },
  cancelText: { color: '#555', fontSize: 15, fontWeight: '600' },

  editBtn: {
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: ACCENT,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  editBtnText: { color: ACCENT, fontSize: 15, fontWeight: '700' },

  signOutBtn: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  signOutText: { color: '#555', fontSize: 15, fontWeight: '600' },
});
