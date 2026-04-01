import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './api';

// Supabase always uses HTTPS (public cloud URL), so it works in both
// development and production builds without any special configuration.
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
