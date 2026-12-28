import { createClient } from '@supabase/supabase-js'

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseUrl = rawSupabaseUrl?.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '')
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

const isPlaceholderUrl =
  !supabaseUrl ||
  supabaseUrl.includes('tu-proyecto.supabase.co') ||
  !supabaseUrl.startsWith('http')

const isPlaceholderKey =
  !supabaseAnonKey || supabaseAnonKey.includes('tu-supabase-anon-key')

export const isSupabaseConfigured = !isPlaceholderUrl && !isPlaceholderKey

// Fall back to safe dummy values when env vars are not yet configured so the UI
// can render a clear setup notice instead of crashing on module import.
export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey : 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)
