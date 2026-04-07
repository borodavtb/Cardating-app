import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { supabase } from './supabase';
const { decode } = require('base64-arraybuffer');

export const uploadImage = async (
  uri: string,
  userId: string,
  folder: 'avatars' | 'cars'
): Promise<string> => {
  try {
    console.log('--- Start Upload ---', Platform.OS);

    const fileName = `${Date.now()}.jpg`;
    const path = `${userId}/${folder}/${fileName}`;

    if (Platform.OS === 'web') {
      let uploadData: ArrayBuffer | Blob;

      if (uri.startsWith('data:')) {
        const base64 = uri.split(',')[1];
        uploadData = decode(base64);
      } else {
        const response = await fetch(uri);
        uploadData = await response.blob();
      }

      const { error: uploadError } = await supabase.storage
        .from('photos')
        .upload(path, uploadData, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (uploadError) throw uploadError;
    } else {
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: 'base64' as any,
      });

      const arrayBuffer = decode(base64);

      const { error: uploadError } = await supabase.storage
        .from('photos')
        .upload(path, arrayBuffer, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (uploadError) throw uploadError;
    }

    const { data } = supabase.storage.from('photos').getPublicUrl(path);

    console.log('Upload Success! URL:', data.publicUrl);
    return data.publicUrl;
  } catch (error: any) {
    console.error('Full Upload Error:', error);
    throw new Error(`Загрузка не удалась: ${error.message}`);
  }
};