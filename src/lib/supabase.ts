import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configured = Boolean(url && key)

export const supabase = createClient(url || 'https://exemplo.supabase.co', key || 'sem-chave', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

export function errMsg(e: unknown): string {
  if (!e) return 'Algo deu errado'
  if (typeof e === 'string') return e
  const m = (e as { message?: string }).message
  return m || 'Algo deu errado'
}
