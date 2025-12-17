import { createClient } from '@supabase/supabase-js';

const SUPABASE_PROJECT_URL = 'https://nryorqbkfinaxylhdwrz.supabase.co';
const SUPABASE_ANON_PUBLIC_KEY = 'sb_publishable_LSkPhLpAIrRyLEP4XKnZxA_XUQWDg_N';

export const supabase = createClient(SUPABASE_PROJECT_URL, SUPABASE_ANON_PUBLIC_KEY);