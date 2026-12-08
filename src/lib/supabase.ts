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
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/already registered|already been registered/i.test(m)) return 'Esse e-mail já tem conta. Use Entrar.'
  if (/Email not confirmed/i.test(m)) return 'Confirme o e-mail antes de entrar (veja sua caixa de entrada).'
  if (/at least 6/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere um minuto e tente de novo.'
  return m || 'Algo deu errado'
}
