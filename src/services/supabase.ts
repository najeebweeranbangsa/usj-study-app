import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.https://iovwayowjnrzijsnirgu.supabase.co || '';
const supabaseAnonKey = process.env.sb_publishable_w - uvObopnmLHmC55rcdxag_Y7Jnyiot || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
