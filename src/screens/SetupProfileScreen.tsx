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

const GENDERS = [
  { label: 'Мужской ♂️', value: 'male' },
  { label: 'Женский ♀️',   value: 'female' },
];

// ─── Types ───────────────────────────────────────────────────────────────────
interface Profile {
  id: string;
  full_name: string;
  age: number | null;
  city: string | null;
  gender: string | null;
  bio: string | null;
  telegram: string;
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

interface Props {
  onProfileReady: () => void;
}

const EMPTY_FORM: FormState = {
  full_name: '', age: '', city: '', gender: '', bio: '', telegram: '',
  brand: '', car_model: '', year: '', goal: ''
};

// ─── Sub-components ──────────────────────────────────────────────────────────
function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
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

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function SetupProfileScreen({ onProfileReady }: Props) {
  const [loading,   setLoading]   = useState(true);
  const [saving,    setSaving]    = useState(false);
  const [form,      setForm]      = useState<FormState>(EMPTY_FORM);

  const [avatarUri,   setAvatarUri]   = useState<string | null>(null);
  const [carPhotoUri, setCarPhotoUri] = useState<string | null>(null);

  useEffect(() => { 
    setLoading(false); // Для нового юзера просто выключаем лоадер
  }, []);

  const setField = (key: keyof FormState) => (value: string) =>
    setForm(f => ({ ...f, [key]: value }));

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

  const handleSave = async () => {
    const { full_name, age, city, gender, bio, telegram, brand, car_model, year, goal } = form;

    if (!full_name.trim() || !brand.trim() || !gender || !city.trim() || !age.trim()) {
      Alert.alert('Заполни поля', 'Имя, возраст, город, пол и марка машины обязательны.');
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let avatarUrl   = null;
      let carPhotoUrl = null;

      if (avatarUri)   avatarUrl   = await uploadImage(avatarUri,   user.id, 'avatars');
      if (carPhotoUri) carPhotoUrl = await uploadImage(carPhotoUri, user.id, 'cars');

      const { error } = await supabase
        .from('profiles')
        .upsert({
          id:            user.id,
          full_name:     full_name.trim(),
          age:           parseInt(age, 10) || null,
          city:          city.trim(),
          gender:        gender,
          bio:           bio.trim() || null,
          telegram:      telegram.trim(),
          brand:         brand.trim(),
          car_model:     car_model.trim() || null,
          year:          year.trim() ? parseInt(year.trim(), 10) : null,
          goal:          goal || null,
          avatar_url:    avatarUrl,
          car_photo_url: carPhotoUrl,
          updated_at:    new Date(),
        });

      if (error) throw error;

      onProfileReady(); // Переключаем App.tsx на основной навигатор
    } catch (e: any) {
      Alert.alert('Ошибка сохранения', e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <View style={styles.centered}><ActivityIndicator size="large" color={ACCENT} /></View>;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.screenTitle}>Твой гараж 🏎️</Text>
        
        <FormSection title="О тебе">
          <View style={styles.photoRow}>
            <TouchableOpacity style={styles.avatarPicker} onPress={() => pickImage(setAvatarUri)}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.photoEmoji}>📷</Text>
              )}
              <View style={styles.photoOverlay}><Text style={styles.photoOverlayText}>Фото</Text></View>
            </TouchableOpacity>

            <View style={{ flex: 1, gap: 10 }}>
              <TextInput 
                style={styles.input} 
                placeholder="Имя *" 
                placeholderTextColor="#555" 
                value={form.full_name} 
                onChangeText={setField('full_name')} 
              />
              <TextInput 
                style={styles.input} 
                placeholder="Возраст *" 
                placeholderTextColor="#555" 
                keyboardType="numeric" 
                value={form.age} 
                onChangeText={setField('age')} 
              />
              <TextInput 
                style={styles.input} 
                placeholder="Город *" 
                placeholderTextColor="#555" 
                value={form.city} 
                onChangeText={setField('city')} 
              />
            </View>
          </View>

          <View style={{ marginTop: 15, gap: 10 }}>
            <TextInput 
              style={[styles.input, styles.textArea]} 
              placeholder="О себе (био)..." 
              placeholderTextColor="#555" 
              multiline 
              value={form.bio} 
              onChangeText={setField('bio')} 
            />
            <TextInput 
              style={styles.input} 
              placeholder="Telegram (@username)" 
              placeholderTextColor="#555" 
              autoCapitalize="none" 
              value={form.telegram} 
              onChangeText={setField('telegram')} 
            />
          </View>
        </FormSection>

        <FormSection title="Твой пол">
          <ChipGroup 
            items={GENDERS} 
            selected={form.gender} 
            onSelect={setField('gender')} 
          />
        </FormSection>

        <FormSection title="Машина">
          <TouchableOpacity style={styles.carPhotoPicker} onPress={() => pickImage(setCarPhotoUri)}>
            {carPhotoUri ? (
              <Image source={{ uri: carPhotoUri }} style={styles.carPhotoImage} />
            ) : (
              <View style={styles.carPlaceholder}>
                <Text style={styles.photoEmoji}>🚗</Text>
                <Text style={styles.photoHint}>Добавить фото авто</Text>
              </View>
            )}
          </TouchableOpacity>
          <View style={{ gap: 10, marginTop: 10 }}>
            <TextInput style={styles.input} placeholder="Марка (напр. BMW) *" placeholderTextColor="#555" value={form.brand} onChangeText={setField('brand')} />
            <TextInput style={styles.input} placeholder="Модель" placeholderTextColor="#555" value={form.car_model} onChangeText={setField('car_model')} />
            <TextInput style={styles.input} placeholder="Год выпуска" placeholderTextColor="#555" keyboardType="numeric" value={form.year} onChangeText={setField('year')} />
          </View>
        </FormSection>

        <FormSection title="Цель на сегодня">
          <ChipGroup 
            items={GOALS} 
            selected={form.goal} 
            onSelect={setField('goal')} 
          />
        </FormSection>

        <TouchableOpacity 
          style={[styles.saveBtn, saving && { opacity: 0.7 }]} 
          onPress={handleSave} 
          disabled={saving}
        >
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Сохранить и погнали 🚀</Text>}
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.signOutBtn} onPress={() => supabase.auth.signOut()}>
          <Text style={styles.signOutText}>Отмена (Выйти)</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centered:    { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG },
  container:   { flex: 1, backgroundColor: BG },
  scroll:      { padding: 20, paddingBottom: 60 },
  screenTitle: { fontSize: 28, fontWeight: '900', color: '#fff', marginBottom: 25 },
  section:      { marginBottom: 30 },
  sectionTitle: { fontSize: 12, fontWeight: '800', color: ACCENT, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 15 },
  
  photoRow: { flexDirection: 'row', gap: 15, alignItems: 'center' },
  avatarPicker: { width: 110, height: 110, borderRadius: 20, backgroundColor: SURFACE, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: BORDER },
  avatarImage: { width: '100%', height: '100%' },
  
  carPhotoPicker: { width: '100%', height: 180, borderRadius: 20, backgroundColor: SURFACE, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: BORDER },
  carPhotoImage: { width: '100%', height: '100%' },
  carPlaceholder: { alignItems: 'center', gap: 5 },
  
  photoEmoji: { fontSize: 32 },
  photoHint: { color: '#555', fontSize: 12 },
  photoOverlay: { position: 'absolute', bottom: 0, width: '100%', backgroundColor: 'rgba(0,0,0,0.6)', paddingVertical: 4 },
  photoOverlayText: { color: '#fff', fontSize: 10, textAlign: 'center', fontWeight: 'bold' },

  input: { backgroundColor: SURFACE, borderRadius: 12, borderWidth: 1, borderColor: BORDER, color: '#fff', padding: 14, fontSize: 15 },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 25, backgroundColor: SURFACE, borderWidth: 1, borderColor: BORDER },
  chipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipText: { color: '#888', fontSize: 14, fontWeight: '600' },
  chipTextActive: { color: '#fff' },

  saveBtn: { backgroundColor: ACCENT, borderRadius: 16, padding: 18, alignItems: 'center', marginTop: 10, shadowColor: ACCENT, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5 },
  saveBtnText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  
  signOutBtn: { marginTop: 20, padding: 10, alignItems: 'center' },
  signOutText: { color: '#555', fontSize: 14 },
});