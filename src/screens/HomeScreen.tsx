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

const GENDERS = [
  { label: 'Мужской ♂️', value: 'male' },
  { label: 'Женский ♀️', value: 'female' },
];

const GOAL_LABELS: Record<string, string> = {
  drive: 'Покатушки 🏎️',
  coffee: 'Кофе ☕',
  sex: 'Секс 🔞',
  chat: 'Просто общение 💬',
};

const GENDER_LABELS: Record<string, string> = {
  male: 'Мужской',
  female: 'Женский',
};

interface Profile {
  id: string;
  full_name: string;
  age: number | null;
  city: string | null;
  gender: string | null;
  bio: string | null;
  telegram: string | null;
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
  city: string;
  gender: string;
  bio: string;
  telegram: string;
  brand: string;
  car_model: string;
  year: string;
  goal: string;
}

const EMPTY_FORM: FormState = {
  full_name: '', age: '', city: '', gender: '', bio: '', telegram: '',
  brand: '', car_model: '', year: '', goal: ''
};

const profileToForm = (p: Profile): FormState => ({
  full_name: p.full_name ?? '',
  age: p.age != null ? String(p.age) : '',
  city: p.city ?? '',
  gender: p.gender ?? '',
  bio: p.bio ?? '',
  telegram: p.telegram ?? '',
  brand: p.brand ?? '',
  car_model: p.car_model ?? '',
  year: p.year != null ? String(p.year) : '',
  goal: p.goal ?? '',
});

export default function HomeScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [ownerPhotoUri, setOwnerPhotoUri] = useState<string | null>(null);
  const [carPhotoUri, setCarPhotoUri] = useState<string | null>(null);

  useEffect(() => { fetchProfile(); }, []);

  const setField = (key: keyof FormState) => (value: string) =>
    setForm(f => ({ ...f, [key]: value }));

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase.from('profiles').select().eq('id', user.id).maybeSingle();
      if (error) throw error;
      if (data) setProfile(data as Profile);
    } catch (e: any) {
      console.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async (onPicked: (uri: string) => void) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Нет доступа', 'Разреши доступ к фото');
    const result = await ImagePicker.launchImageLibraryAsync({ 
      mediaTypes: ImagePicker.MediaTypeOptions.Images, 
      allowsEditing: true, 
      aspect: [1, 1], 
      quality: 0.8 
    });
    if (!result.canceled && result.assets[0]) onPicked(result.assets[0].uri);
  };

  const handleSave = async () => {
    if (!form.full_name.trim() || !form.brand.trim() || !form.city.trim() || !form.gender) {
      return Alert.alert('Ошибка', 'Заполни Имя, Город, Пол и Марку авто');
    }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let avatarUrl = profile?.avatar_url ?? null;
      let carPhotoUrl = profile?.car_photo_url ?? null;

      if (ownerPhotoUri) avatarUrl = await uploadImage(ownerPhotoUri, user.id, 'avatars');
      if (carPhotoUri) carPhotoUrl = await uploadImage(carPhotoUri, user.id, 'cars');

      const { data, error } = await supabase.from('profiles').upsert({
        id: user.id,
        full_name: form.full_name.trim(),
        age: form.age ? parseInt(form.age, 10) : null,
        city: form.city.trim(),
        gender: form.gender,
        bio: form.bio.trim() || null,
        telegram: form.telegram.trim() || null,
        brand: form.brand.trim(),
        car_model: form.car_model.trim(),
        year: form.year ? parseInt(form.year, 10) : null,
        goal: form.goal,
        avatar_url: avatarUrl,
        car_photo_url: carPhotoUrl,
        updated_at: new Date(),
      }).select().maybeSingle();

      if (error) throw error;
      if (data) setProfile(data as Profile);
      setIsEditing(false);
      setOwnerPhotoUri(null);
      setCarPhotoUri(null);
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    } finally {
      setSaving(false);
    }
  };

  const PhotoPickerBlock = ({ uri, fallbackUrl, label, wide = false, onPress }: any) => {
    const displayUri = uri ?? fallbackUrl ?? null;
    return (
      <TouchableOpacity 
        style={[styles.photoPicker, wide ? styles.photoPickerWide : styles.photoPickerSquare]} 
        onPress={onPress}
      >
        {displayUri ? (
          <Image source={{ uri: displayUri }} style={styles.photoImage} />
        ) : (
          <View style={styles.photoPlaceholder}>
            <Text style={styles.photoPlaceholderEmoji}>{wide ? '🚗' : '📷'}</Text>
          </View>
        )}
        <View style={styles.photoOverlay}>
          <Text style={styles.photoOverlayText}>{label}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) return <View style={styles.centered}><ActivityIndicator size="large" color={ACCENT} /></View>;

  if (isEditing) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent} 
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.screenTitle}>Редактировать</Text>
          
          <Text style={styles.label}>О ТЕБЕ</Text>
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 15 }}>
              <PhotoPickerBlock 
                uri={ownerPhotoUri} 
                fallbackUrl={profile?.avatar_url} 
                label="Твое фото" 
                onPress={() => pickImage(setOwnerPhotoUri)} 
              />
              <View style={{ flex: 1, gap: 10 }}>
                <TextInput style={styles.input} placeholder="Имя *" value={form.full_name} onChangeText={setField('full_name')} placeholderTextColor="#555" />
                <TextInput style={styles.input} placeholder="Возраст" keyboardType="numeric" value={form.age} onChangeText={setField('age')} placeholderTextColor="#555" />
                <TextInput style={styles.input} placeholder="Город *" value={form.city} onChangeText={setField('city')} placeholderTextColor="#555" />
              </View>
            </View>
            <TextInput 
              style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]} 
              placeholder="О себе (био)..." 
              multiline 
              value={form.bio} 
              onChangeText={setField('bio')} 
              placeholderTextColor="#555" 
            />
            <TextInput 
              style={[styles.input, { marginTop: 10 }]} 
              placeholder="Telegram (@username)" 
              value={form.telegram} 
              onChangeText={setField('telegram')} 
              placeholderTextColor="#555" 
              autoCapitalize="none" 
            />
          </View>

          <Text style={styles.label}>ПОЛ</Text>
          <View style={styles.chipRow}>
            {GENDERS.map(g => (
              <TouchableOpacity 
                key={g.value} 
                style={[styles.chip, form.gender === g.value && styles.activeChip]} 
                onPress={() => setField('gender')(g.value)}
              >
                <Text style={[styles.chipText, form.gender === g.value && styles.activeChipText]}>{g.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>МАШИНА</Text>
          <View style={styles.card}>
            <PhotoPickerBlock 
              wide 
              uri={carPhotoUri} 
              fallbackUrl={profile?.car_photo_url} 
              label="Фото машины" 
              onPress={() => pickImage(setCarPhotoUri)} 
            />
            <View style={{ gap: 10, marginTop: 10 }}>
              <TextInput style={styles.input} placeholder="Марка *" value={form.brand} onChangeText={setField('brand')} placeholderTextColor="#555" />
              <TextInput style={styles.input} placeholder="Модель" value={form.car_model} onChangeText={setField('car_model')} placeholderTextColor="#555" />
              <TextInput style={styles.input} placeholder="Год" keyboardType="numeric" value={form.year} onChangeText={setField('year')} placeholderTextColor="#555" />
            </View>
          </View>

          <Text style={styles.label}>ЦЕЛЬ НА СЕГОДНЯ</Text>
          <View style={styles.chipRow}>
            {GOALS.map(goal => (
              <TouchableOpacity 
                key={goal.value} 
                style={[styles.chip, form.goal === goal.value && styles.activeChip]} 
                onPress={() => setField('goal')(goal.value)}
              >
                <Text style={[styles.chipText, form.goal === goal.value && styles.activeChipText]}>{goal.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
            <Text style={styles.saveBtnText}>{saving ? 'Сохранение...' : 'Обновить профиль'}</Text>
          </TouchableOpacity>
          
          <TouchableOpacity onPress={() => setIsEditing(false)} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Отмена</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.screenTitle}>Мой профиль</Text>
        
        <View style={styles.card}>
          {profile?.avatar_url && (
            <Image source={{ uri: profile.avatar_url }} style={styles.viewAvatar} resizeMode="cover" />
          )}
          <View style={styles.cardRow}>
            <Text style={styles.viewLabel}>Имя, Возраст</Text>
            <Text style={styles.viewValue}>{profile?.full_name}{profile?.age ? `, ${profile.age}` : ''}</Text>
          </View>
          <View style={styles.cardRow}>
            <Text style={styles.viewLabel}>Город</Text>
            <Text style={styles.viewValue}>{profile?.city || '—'}</Text>
          </View>
          <View style={styles.cardRow}>
            <Text style={styles.viewLabel}>Пол</Text>
            <Text style={styles.viewValue}>{profile?.gender ? GENDER_LABELS[profile.gender] : '—'}</Text>
          </View>
          {profile?.bio && (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.viewLabel}>О себе</Text>
              <Text style={[styles.viewValue, { textAlign: 'left', marginTop: 4 }]}>{profile.bio}</Text>
            </View>
          )}
        </View>

        <Text style={styles.label}>МАШИНА</Text>
        <View style={styles.card}>
          {profile?.car_photo_url && (
            <Image source={{ uri: profile.car_photo_url }} style={styles.viewCar} resizeMode="cover" />
          )}
          <View style={styles.cardRow}>
            <Text style={styles.viewLabel}>Авто</Text>
            <Text style={styles.viewValue}>{profile?.brand} {profile?.car_model}</Text>
          </View>
          <View style={styles.cardRow}>
            <Text style={styles.viewLabel}>Цель</Text>
            <Text style={[styles.viewValue, { color: ACCENT }]}>{profile?.goal ? GOAL_LABELS[profile.goal] : '—'}</Text>
          </View>
        </View>

        <TouchableOpacity 
          style={styles.editBtn} 
          onPress={() => { setForm(profileToForm(profile!)); setIsEditing(true); }}
        >
          <Text style={styles.editBtnText}>Редактировать профиль</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.signOutBtn} onPress={() => supabase.auth.signOut()}>
          <Text style={styles.signOutText}>Выйти</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 120 },

  screenTitle: { fontSize: 26, fontWeight: 'bold', color: '#fff', marginBottom: 25 },
  label: { color: ACCENT, fontSize: 11, fontWeight: 'bold', marginBottom: 10, letterSpacing: 1 },
  
  card: { backgroundColor: SURFACE, borderRadius: 16, padding: 15, marginBottom: 20 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  
  viewLabel: { color: '#666', fontSize: 14 },
  viewValue: { color: '#fff', fontWeight: 'bold', fontSize: 14, textAlign: 'right' },
  
  input: { backgroundColor: BG, color: '#fff', padding: 12, borderRadius: 10, marginBottom: 5, borderWidth: 1, borderColor: BORDER },
  
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  chip: { paddingVertical: 8, paddingHorizontal: 15, borderRadius: 20, backgroundColor: SURFACE, borderWidth: 1, borderColor: BORDER },
  activeChip: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipText: { color: '#666', fontSize: 13 },
  activeChipText: { color: '#fff', fontWeight: 'bold' },
  
  saveBtn: { backgroundColor: ACCENT, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 20 },
  saveBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  
  editBtn: { borderWidth: 1, borderColor: ACCENT, padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  editBtnText: { color: ACCENT, fontWeight: 'bold' },
  
  signOutBtn: { alignItems: 'center', marginTop: 20, padding: 10 },
  signOutText: { color: '#444' },
  
  photoPicker: { backgroundColor: BG, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: BORDER, justifyContent: 'center', alignItems: 'center' },
  photoPickerSquare: { width: 100, height: 100 },
  photoPickerWide: { width: '100%', height: 150 },
  photoImage: { width: '100%', height: '100%' },
  photoPlaceholder: { alignItems: 'center' },
  photoPlaceholderEmoji: { fontSize: 30 },
  photoOverlay: { position: 'absolute', bottom: 0, width: '100%', backgroundColor: 'rgba(0,0,0,0.6)', padding: 3 },
  photoOverlayText: { color: '#fff', fontSize: 10, textAlign: 'center' },
  
  viewAvatar: { width: '100%', height: 220, borderRadius: 12, marginBottom: 15 },
  viewCar: { width: '100%', height: 180, borderRadius: 12, marginBottom: 15 },
  
  cancelBtn: { alignItems: 'center', marginTop: 15, padding: 10 },
  cancelText: { color: '#666' }
});