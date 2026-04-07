// src/screens/SetupProfileScreen.tsx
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
const BG      = '#121212';
const SURFACE = '#1E1E1E';
const ACCENT  = '#E63946';
const BORDER  = '#2A2A2A';

const GOALS = [
  { label: 'Покатушки 🏎️', value: 'drive' },
  { label: 'Кофе ☕',       value: 'coffee' },
  { label: 'Секс 🔞',       value: 'sex' },
  { label: 'Просто общение 💬', value: 'chat' },
];

const ORIENTATIONS = [
  { label: 'Гетеро', value: 'hetero' },
  { label: 'Гомо',   value: 'homo' },
  { label: 'Би',     value: 'bi' },
];

// ─── Types ───────────────────────────────────────────────────────────────────
interface Profile {
  id: string;
  full_name: string;
  age: number | null;
  bio: string | null;
  telegram: string;
  orientation: string | null;
  brand: string;
  car_model: string | null; // ИСПРАВЛЕНО: было model
  year: number | null;
  goal: string | null;
  avatar_url: string | null;
  car_photo_url: string | null;
  city: string | null;
}

interface FormState {
  full_name: string;
  age: string;
  bio: string;
  telegram: string;
  orientation: string;
  brand: string;
  car_model: string; // ИСПРАВЛЕНО: было model
  year: string;
  goal: string;
  city: string;
}

interface Props {
  onProfileReady: () => void;
}

const EMPTY_FORM: FormState = {
  full_name: '', age: '', bio: '', telegram: '',
  orientation: '', brand: '', car_model: '', year: '', goal: '', city: ''
};

const profileToForm = (p: Profile): FormState => ({
  full_name:   p.full_name ?? '',
  age:         p.age != null ? String(p.age) : '',
  bio:         p.bio ?? '',
  telegram:    p.telegram ?? '',
  orientation: p.orientation ?? '',
  brand:       p.brand ?? '',
  car_model:   p.car_model ?? '', // ИСПРАВЛЕНО
  year:        p.year != null ? String(p.year) : '',
  goal:        p.goal ?? '',
  city:        p.city ?? '',
});

// ─── Sub-components ──────────────────────────────────────────────────────────
function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function FormInput({
  label, value, onChangeText, placeholder = '', multiline = false,
  keyboardType = 'default', maxLength, autoCapitalize = 'sentences',
  autoCorrect = true, inputStyle,
}: {
  label: string; value: string; onChangeText: (v: string) => void;
  placeholder?: string; multiline?: boolean; keyboardType?: any;
  maxLength?: number; autoCapitalize?: any; autoCorrect?: boolean;
  inputStyle?: object;
}) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.textArea, inputStyle]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#444"
        multiline={multiline}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
      />
    </View>
  );
}

function ChipGroup({
  items, selected, onSelect,
}: {
  items: { label: string; value: string }[];
  selected: string;
  onSelect: (v: string) => void;
}) {
  return (
    <View style={styles.chipRow}>
      {items.map(item => (
        <TouchableOpacity
          key={item.value}
          style={[styles.chip, selected === item.value && styles.chipActive]}
          onPress={() => onSelect(item.value)}
        >
          <Text style={[styles.chipText, selected === item.value && styles.chipTextActive]}>
            {item.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function PhotoPicker({
  uri, placeholder, aspect = [1, 1], onPress,
}: {
  uri: string | null; placeholder: string;
  aspect?: [number, number]; onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.photoPicker} onPress={onPress}>
      {uri ? (
        <Image source={{ uri }} style={styles.photoPreview} resizeMode="cover" />
      ) : (
        <Text style={styles.photoPlaceholder}>{placeholder}</Text>
      )}
      <View style={styles.photoOverlay}>
        <Text style={styles.photoOverlayText}>Изменить</Text>
      </View>
    </TouchableOpacity>
  );
}

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function SetupProfileScreen({ onProfileReady }: Props) {
  const [loading,   setLoading]   = useState(true);
  const [saving,    setSaving]    = useState(false);
  const [profile,   setProfile]   = useState<Profile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [form,      setForm]      = useState<FormState>(EMPTY_FORM);

  const [avatarUri,   setAvatarUri]   = useState<string | null>(null);
  const [carPhotoUri, setCarPhotoUri] = useState<string | null>(null);

  useEffect(() => { fetchProfile(); }, []);

  const setField = (key: keyof FormState) => (value: string) =>
    setForm(f => ({ ...f, [key]: value }));

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('profiles')
        .select('*') // Выбираем всё явно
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

  const handleEdit = () => {
    if (!profile) return;
    setForm(profileToForm(profile));
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setForm(EMPTY_FORM);
  };

  const handleSave = async () => {
    const { full_name, age, bio, telegram, orientation, brand, car_model, year, goal, city } = form;

    if (!full_name.trim() || !brand.trim()) {
      Alert.alert('Заполни поля', 'Имя и марка машины обязательны.');
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let avatarUrl    = profile?.avatar_url    ?? null;
      let carPhotoUrl  = profile?.car_photo_url ?? null;

      if (avatarUri) avatarUrl = await uploadImage(avatarUri, user.id, 'avatars');
      if (carPhotoUri) carPhotoUrl = await uploadImage(carPhotoUri, user.id, 'cars');

      const { data, error } = await supabase
        .from('profiles')
        .upsert({
          id:            user.id,
          full_name:     full_name.trim(),
          age:           age.trim() ? parseInt(age.trim(), 10) : null,
          bio:           bio.trim() || null,
          telegram:      telegram.trim(),
          orientation:   orientation || null,
          brand:         brand.trim(),
          car_model:     car_model.trim() || null, // ИСПРАВЛЕНО
          year:          year.trim() ? parseInt(year.trim(), 10) : null,
          goal:          goal || null,
          city:          city.trim() || null,
          avatar_url:    avatarUrl,
          car_photo_url: carPhotoUrl,
          updated_at:    new Date(),
        })
        .select()
        .single();

      if (error) throw error;

      setProfile(data);
      setIsEditing(false);
      onProfileReady(); // Уведомляем App.tsx
    } catch (e: any) {
      Alert.alert('Ошибка сохранения', e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = () => supabase.auth.signOut();

  if (loading) return <View style={styles.centered}><ActivityIndicator size="large" color={ACCENT} /></View>;

  if (!profile || isEditing) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.screenTitle}>{isEditing ? 'Настройки 🛠️' : 'Твой гараж 🏎️'}</Text>
          
          <FormSection title="О тебе">
            <PhotoPicker uri={avatarUri ?? profile?.avatar_url ?? null} placeholder="👤" onPress={() => pickImage(setAvatarUri)} />
            <FormInput label="Имя *" value={form.full_name} onChangeText={setField('full_name')} />
            
            {/* ДОБАВЛЕНО: БИО */}
            <FormInput 
              label="О себе" 
              value={form.bio} 
              onChangeText={setField('bio')} 
              multiline 
              placeholder="Расскажи о себе и машине..." 
            />
            
            <FormInput label="Город" value={form.city} onChangeText={setField('city')} />
            <FormInput label="Telegram" value={form.telegram} onChangeText={setField('telegram')} autoCapitalize="none" />
            
            {/* ДОБАВЛЕНО: ОРИЕНТАЦИЯ */}
            <Text style={styles.label}>Ориентация</Text>
            <ChipGroup 
              items={ORIENTATIONS} 
              selected={form.orientation} 
              onSelect={setField('orientation')} 
            />
          </FormSection>

          <FormSection title="Машина">
            <PhotoPicker uri={carPhotoUri ?? profile?.car_photo_url ?? null} placeholder="🚗" aspect={[16, 9]} onPress={() => pickImage(setCarPhotoUri)} />
            <FormInput label="Марка *" value={form.brand} onChangeText={setField('brand')} />
            <FormInput label="Модель" value={form.car_model} onChangeText={setField('car_model')} />
          </FormSection>

          {/* ДОБАВЛЕНО: ЦЕЛИ */}
          <FormSection title="Цель на вечер">
            <ChipGroup 
              items={GOALS} 
              selected={form.goal} 
              onSelect={setField('goal')} 
            />
          </FormSection>

          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Сохранить</Text>}
          </TouchableOpacity>
          
          {isEditing && (
            <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelEdit}>
                <Text style={styles.cancelBtnText}>Отмена</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.screenTitle}>Профиль</Text>
        <View style={styles.card}>
          {profile.car_photo_url && <Image source={{ uri: profile.car_photo_url }} style={styles.carPhoto} />}
          <View style={{ padding: 20 }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: 'bold' }}>{profile.full_name}</Text>
            <Text style={{ color: '#aaa' }}>{profile.brand} {profile.car_model}</Text>
            <Text style={{ color: ACCENT, marginTop: 10 }}>{profile.telegram}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.editBtn} onPress={handleEdit}><Text style={styles.editBtnText}>Редактировать</Text></TouchableOpacity>
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}><Text style={styles.signOutText}>Выйти</Text></TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centered:    { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG },
  container:   { flex: 1, backgroundColor: BG },
  scroll:      { padding: 20, paddingBottom: 48 },
  screenTitle: { fontSize: 26, fontWeight: '800', color: '#fff', marginBottom: 20 },
  section:      { marginBottom: 24 },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: ACCENT, textTransform: 'uppercase', marginBottom: 12 },
  inputGroup: { marginBottom: 14 },
  label:      { fontSize: 13, color: '#888', marginBottom: 6 },
  input: { backgroundColor: SURFACE, borderRadius: 12, borderWidth: 1, borderColor: BORDER, color: '#fff', padding: 12 },
  textArea: { minHeight: 80 },
  photoPicker: { width: '100%', height: 180, borderRadius: 14, backgroundColor: SURFACE, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', marginBottom: 10 },
  photoPreview: { width: '100%', height: '100%' },
  photoPlaceholder: { fontSize: 40 },
  photoOverlay: { position: 'absolute', bottom: 0, width: '100%', backgroundColor: 'rgba(0,0,0,0.5)', padding: 5, alignItems: 'center' },
  photoOverlayText: { color: '#fff', fontSize: 12 },
  saveBtn: { backgroundColor: ACCENT, borderRadius: 14, padding: 16, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: 'bold' },
  card: { backgroundColor: SURFACE, borderRadius: 16, overflow: 'hidden', marginBottom: 20 },
  carPhoto: { width: '100%', height: 200 },
  editBtn: { borderWidth: 1, borderColor: ACCENT, borderRadius: 14, padding: 14, alignItems: 'center', marginBottom: 10 },
  editBtnText: { color: ACCENT, fontWeight: 'bold' },
  signOutBtn: { padding: 14, alignItems: 'center' },
  signOutText: { color: '#555' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { padding: 8, borderRadius: 20, backgroundColor: SURFACE, borderWidth: 1, borderColor: BORDER },
  chipActive: { backgroundColor: ACCENT },
  chipText: { color: '#666' },
  chipTextActive: { color: '#fff' },
  cancelBtn: { marginTop: 15, padding: 16, alignItems: 'center' },
  cancelBtnText: { color: '#888' },
});