import { createClient } from '@supabase/supabase-js'
import { CONFIG } from './config'

export const configured = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey)

export const supabase = createClient(CONFIG.supabaseUrl || 'https://exemplo.supabase.co', CONFIG.supabaseAnonKey || 'sem-chave', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
})

export function errMsg(e: unknown): string {
  if (!e) return 'Algo deu errado'
  if (typeof e === 'string') return e
  const m = (e as { message?: string }).message || ''
  if (/Token has expired|invalid/i.test(m) && /otp|token/i.test(m)) return 'Código inválido ou vencido. Peça outro.'
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere um minuto e tente de novo.'
  return m || 'Algo deu errado'
}
