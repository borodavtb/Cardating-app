import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://irzierbizyyxdmlsnyha.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlyemllcmJpenl5eGRtbHNueWhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzMDMyODgsImV4cCI6MjA4OTg3OTI4OH0.u3bqQfPZKJRPvS_NDZq9HKybMD8T35RHEp_gUXbRMpY';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});