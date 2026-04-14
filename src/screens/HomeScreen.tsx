import { useNavigation } from '@react-navigation/native';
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

// --- (Constants & Types remain same as you provided) ---
const BG = '#121212';
const SURFACE = '#1E1E1E';
const BORDER = '#2A2A2A';
const ACCENT = '#E63946';

const GOALS = [{ label: 'Покатушки 🏎️', value: 'drive' }, { label: 'Кофе ☕', value: 'coffee' }, { label: 'Секс 🔞', value: 'sex' }, { label: 'Просто общение 💬', value: 'chat' }];
const ORIENTATIONS = [{ label: 'Гетеро', value: 'hetero' }, { label: 'Гомо', value: 'homo' }, { label: 'Би', value: 'bi' }];
const GOAL_LABELS: Record<string, string> = { drive: 'Покатушки 🏎️', coffee: 'Кофе ☕', sex: 'Секс 🔞', chat: 'Просто общение 💬' };
const ORIENTATION_LABELS: Record<string, string> = { hetero: 'Гетеро', homo: 'Гомо', bi: 'Би' };

interface Profile { id: string; full_name: string; age: number | null; bio: string | null; telegram: string | null; orientation: string | null; brand: string; car_model: string | null; year: number | null; goal: string | null; avatar_url: string | null; car_photo_url: string | null; }
interface FormState { full_name: string; age: string; bio: string; telegram: string; orientation: string; brand: string; car_model: string; year: string; goal: string; }
const EMPTY_FORM: FormState = { full_name: '', age: '', bio: '', telegram: '', orientation: '', brand: '', car_model: '', year: '', goal: '' };
const profileToForm = (p: Profile): FormState => ({ full_name: p.full_name ?? '', age: p.age != null ? String(p.age) : '', bio: p.bio ?? '', telegram: p.telegram ?? '', orientation: p.orientation ?? '', brand: p.brand ?? '', car_model: p.car_model ?? '', year: p.year != null ? String(p.year) : '', goal: p.goal ?? '' });

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [ownerPhotoUri, setOwnerPhotoUri] = useState<string | null>(null);
  const [carPhotoUri, setCarPhotoUri] = useState<string | null>(null);

  useEffect(() => { fetchProfile(); }, []);

  const setField = (key: keyof FormState) => (value: string) => setForm(f => ({ ...f, [key]: value }));

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('profiles')
        .select()
        .eq('id', user.id)
        .maybeSingle(); // ФИКС: был .single()

      if (error) throw error;
      if (data) setProfile(data as Profile);
    } catch (e: any) {
      console.error('Fetch profile error:', e.message);
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async (onPicked: (uri: string) => void) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Нет доступа', 'Разреши доступ к фото');
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!result.canceled && result.assets[0]) onPicked(result.assets[0].uri);
  };

  const handleEdit = () => { if (!profile) return; setForm(profileToForm(profile)); setIsEditing(true); };
  const handleCancelEdit = () => { setIsEditing(false); setOwnerPhotoUri(null); setCarPhotoUri(null); };

  const handleSave = async () => {
    if (!form.full_name.trim() || !form.brand.trim() || !form.car_model.trim() || !form.goal || !form.orientation) {
      return Alert.alert('Ошибка', 'Заполни основные поля');
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Пользователь не найден');

      let avatarUrl = profile?.avatar_url ?? null;
      let carPhotoUrl = profile?.car_photo_url ?? null;

      if (ownerPhotoUri) avatarUrl = await uploadImage(ownerPhotoUri, user.id, 'avatars');
      if (carPhotoUri) carPhotoUrl = await uploadImage(carPhotoUri, user.id, 'cars');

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
          updated_at: new Date(),
        })
        .select()
        .maybeSingle(); // ФИКС: был .single()

      if (error) throw error;
      if (data) setProfile(data as Profile);
      
      setIsEditing(false);
      setOwnerPhotoUri(null);
      setCarPhotoUri(null);
      Alert.alert('Успех', 'Данные сохранены! 🏎️');
    } catch (e: any) {
      Alert.alert('Ошибка сохранения', e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    }
  };

  const PhotoPickerBlock = ({ uri, fallbackUrl, label, wide = false, onPress }: any) => {
    const displayUri = uri ?? fallbackUrl ?? null;
    return (
      <TouchableOpacity style={[styles.photoPicker, wide ? styles.photoPickerWide : styles.photoPickerSquare]} onPress={onPress} activeOpacity={0.8}>
        {displayUri ? (
          <>
            <Image source={{ uri: displayUri }} style={wide ? styles.photoPickerImageWide : styles.photoPickerImageSquare} resizeMode="cover" />
            <View style={styles.photoPickerOverlay}><Text style={styles.photoPickerOverlayText}>Изменить</Text></View>
          </>
        ) : (
          <View style={styles.photoPickerEmpty}><Text style={styles.photoPickerEmoji}>{wide ? '🚗' : '📷'}</Text><Text style={styles.photoPickerHint}>{label}</Text></View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) return <View style={styles.centered}><ActivityIndicator size="large" color={ACCENT} /></View>;

  // (The rest of JSX: rendering logic for Setup, Edit and View modes remains the same)
  // --- Rendering UI Logic ---
  if (!profile && !isEditing) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Text style={styles.screenTitle}>Создай профиль 🏎️</Text>
          <Text style={styles.sectionLabel}>О СЕБЕ</Text>
          <View style={styles.card}>
             <View style={styles.cardRow}>
                <PhotoPickerBlock uri={ownerPhotoUri} label="Фото" onPress={() => pickImage(setOwnerPhotoUri)} />
                <View style={{ flex: 1, gap: 8 }}>
                  <TextInput style={styles.input} placeholder="Имя" placeholderTextColor="#555" value={form.full_name} onChangeText={setField('full_name')} />
                  <TextInput style={styles.input} placeholder="Возраст" placeholderTextColor="#555" keyboardType="numeric" value={form.age} onChangeText={setField('age')} />
                </View>
             </View>
             <TextInput style={[styles.input, { margin: 12 }]} placeholder="О себе..." placeholderTextColor="#555" multiline value={form.bio} onChangeText={setField('bio')} />
             <TextInput style={[styles.input, { margin: 12 }]} placeholder="Telegram" placeholderTextColor="#555" value={form.telegram} onChangeText={setField('telegram')} />
          </View>

          <Text style={styles.sectionLabel}>ОРИЕНТАЦИЯ</Text>
          <View style={styles.chipRow}>
            {ORIENTATIONS.map(o => (
              <TouchableOpacity key={o.value} style={[styles.chip, form.orientation === o.value && styles.chipActive]} onPress={() => setField('orientation')(o.value)}>
                <Text style={[styles.chipText, form.orientation === o.value && styles.chipTextActive]}>{o.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionLabel}>МАШИНА</Text>
          <View style={styles.card}>
            <PhotoPickerBlock uri={carPhotoUri} label="Фото машины" wide onPress={() => pickImage(setCarPhotoUri)} />
            <View style={{ padding: 12, gap: 8 }}>
              <TextInput style={styles.input} placeholder="Марка" placeholderTextColor="#555" value={form.brand} onChangeText={setField('brand')} />
              <TextInput style={styles.input} placeholder="Модель" placeholderTextColor="#555" value={form.car_model} onChangeText={setField('car_model')} />
              <TextInput style={styles.input} placeholder="Год" placeholderTextColor="#555" keyboardType="numeric" value={form.year} onChangeText={setField('year')} />
            </View>
          </View>

          <Text style={styles.sectionLabel}>ЦЕЛЬ</Text>
          <View style={styles.chipRow}>
            {GOALS.map(g => (
              <TouchableOpacity key={g.value} style={[styles.chip, form.goal === g.value && styles.chipActive]} onPress={() => setField('goal')(g.value)}>
                <Text style={[styles.chipText, form.goal === g.value && styles.chipTextActive]}>{g.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={[styles.saveBtn, saving && styles.saveBtnDisabled]} onPress={handleSave} disabled={saving}>
             <Text style={styles.saveBtnText}>{saving ? 'Сохраняем...' : 'Погнали! 🚀'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (isEditing) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Text style={styles.screenTitle}>Редактировать</Text>
          <Text style={styles.sectionLabel}>О СЕБЕ</Text>
          <View style={styles.card}>
             <View style={styles.cardRow}>
                <PhotoPickerBlock uri={ownerPhotoUri} fallbackUrl={profile?.avatar_url} label="Фото" onPress={() => pickImage(setOwnerPhotoUri)} />
                <View style={{ flex: 1, gap: 8 }}>
                  <TextInput style={styles.input} placeholder="Имя" value={form.full_name} onChangeText={setField('full_name')} />
                  <TextInput style={styles.input} placeholder="Возраст" keyboardType="numeric" value={form.age} onChangeText={setField('age')} />
                </View>
             </View>
             <TextInput style={[styles.input, { margin: 12 }]} placeholder="О себе..." multiline value={form.bio} onChangeText={setField('bio')} />
             <TextInput style={[styles.input, { margin: 12 }]} placeholder="Telegram" value={form.telegram} onChangeText={setField('telegram')} />
          </View>
          <Text style={styles.sectionLabel}>ОРИЕНТАЦИЯ</Text>
          <View style={styles.chipRow}>
            {ORIENTATIONS.map(o => (
              <TouchableOpacity key={o.value} style={[styles.chip, form.orientation === o.value && styles.chipActive]} onPress={() => setField('orientation')(o.value)}>
                <Text style={[styles.chipText, form.orientation === o.value && styles.chipTextActive]}>{o.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.sectionLabel}>МАШИНА</Text>
          <View style={styles.card}>
            <PhotoPickerBlock uri={carPhotoUri} fallbackUrl={profile?.car_photo_url} label="Фото машины" wide onPress={() => pickImage(setCarPhotoUri)} />
            <View style={{ padding: 12, gap: 8 }}>
              <TextInput style={styles.input} placeholder="Марка" value={form.brand} onChangeText={setField('brand')} />
              <TextInput style={styles.input} placeholder="Модель" value={form.car_model} onChangeText={setField('car_model')} />
              <TextInput style={styles.input} placeholder="Год" keyboardType="numeric" value={form.year} onChangeText={setField('year')} />
            </View>
          </View>
          <Text style={styles.sectionLabel}>ЦЕЛЬ</Text>
          <View style={styles.chipRow}>
            {GOALS.map(g => (
              <TouchableOpacity key={g.value} style={[styles.chip, form.goal === g.value && styles.chipActive]} onPress={() => setField('goal')(g.value)}>
                <Text style={[styles.chipText, form.goal === g.value && styles.chipTextActive]}>{g.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={[styles.saveBtn, saving && styles.saveBtnDisabled]} onPress={handleSave} disabled={saving}>
             <Text style={styles.saveBtnText}>{saving ? 'Сохраняем...' : 'Обновить данные'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelEdit}><Text style={styles.cancelText}>Отмена</Text></TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.screenTitle}>Мой профиль</Text>
        <Text style={styles.sectionLabel}>О СЕБЕ</Text>
        <View style={styles.card}>
          {profile?.avatar_url && <Image source={{ uri: profile.avatar_url }} style={styles.profilePhoto} resizeMode="cover" />}
          <View style={styles.cardRow}><Text style={styles.cardLabel}>Имя</Text><Text style={styles.cardValue}>{profile?.full_name}</Text></View>
          <View style={styles.divider} />
          <View style={styles.cardRow}><Text style={styles.cardLabel}>Telegram</Text><Text style={[styles.cardValue, styles.cardValueAccent]}>{profile?.telegram || '—'}</Text></View>
        </View>
        <Text style={styles.sectionLabel}>МАШИНА</Text>
        <View style={styles.card}>
          {profile?.car_photo_url && <Image source={{ uri: profile.car_photo_url }} style={styles.carPhoto} resizeMode="cover" />}
          <View style={styles.cardRow}><Text style={styles.cardLabel}>Авто</Text><Text style={styles.cardValue}>{profile?.brand} {profile?.car_model}</Text></View>
        </View>
        <TouchableOpacity style={styles.editBtn} onPress={handleEdit}><Text style={styles.editBtnText}>Редактировать профиль</Text></TouchableOpacity>
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}><Text style={styles.signOutText}>Выйти из аккаунта</Text></TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  centered: { flex: 1, backgroundColor: BG, justifyContent: 'center', alignItems: 'center' },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 48, gap: 8 },
  screenTitle: { fontSize: 26, fontWeight: '800', color: '#fff', marginBottom: 8 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: ACCENT, textTransform: 'uppercase', letterSpacing: 1.2, marginTop: 8, marginBottom: 4, marginLeft: 4 },
  card: { backgroundColor: SURFACE, borderRadius: 16, borderWidth: 1, borderColor: BORDER, overflow: 'hidden' },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 13, paddingHorizontal: 16, gap: 12 },
  cardLabel: { fontSize: 14, color: '#666', fontWeight: '500', flexShrink: 0 },
  cardValue: { fontSize: 14, color: '#fff', fontWeight: '600', flex: 1, textAlign: 'right' },
  cardValueAccent: { color: ACCENT },
  divider: { height: 1, backgroundColor: BORDER, marginHorizontal: 16 },
  profilePhoto: { width: '100%', height: 220 },
  carPhoto: { width: '100%', height: 200 },
  photoPicker: { overflow: 'hidden', borderWidth: 1, borderColor: BORDER, backgroundColor: BG, borderRadius: 12 },
  photoPickerSquare: { width: 100, height: 100, margin: 12 },
  photoPickerWide: { width: '100%', height: 180, borderRadius: 0, borderWidth: 0 },
  photoPickerImageSquare: { width: 100, height: 100 },
  photoPickerImageWide: { width: '100%', height: 180 },
  photoPickerOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  photoPickerOverlayText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  photoPickerEmpty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 6, padding: 8 },
  photoPickerEmoji: { fontSize: 26 },
  photoPickerHint: { fontSize: 11, color: '#555', textAlign: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: BORDER, backgroundColor: BG },
  chipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipText: { color: '#777', fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  input: { backgroundColor: BG, borderWidth: 1, borderColor: BORDER, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: '#fff', fontSize: 15 },
  saveBtn: { backgroundColor: ACCENT, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  cancelBtn: { paddingVertical: 14, alignItems: 'center' },
  cancelText: { color: '#555', fontSize: 15, fontWeight: '600' },
  editBtn: { backgroundColor: SURFACE, borderWidth: 1, borderColor: ACCENT, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  editBtnText: { color: ACCENT, fontSize: 15, fontWeight: '700' },
  signOutBtn: { borderWidth: 1, borderColor: BORDER, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  signOutText: { color: '#555', fontSize: 15, fontWeight: '600' },
});