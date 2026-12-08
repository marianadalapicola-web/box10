type Config = { supabaseUrl?: string; supabaseAnonKey?: string; siteUrl?: string; apkUrl?: string; loginGoogle?: boolean }

const w = (typeof window !== 'undefined' ? (window as unknown as { BOX10_CONFIG?: Config }).BOX10_CONFIG : undefined) || {}

export const CONFIG = {
  // aceita a URL mesmo se vier com /rest/v1/ no final
  supabaseUrl: (w.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/$/, ''),
  supabaseAnonKey: (w.supabaseAnonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
  siteUrl: (w.siteUrl || '').trim(),
  apkUrl: (w.apkUrl || '').trim(),
  loginGoogle: !!w.loginGoogle,
}

// Dentro do app Android (Capacitor) ou no navegador?
export const nativo = typeof window !== 'undefined' && !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()

// Endereço público para links de convite: o site configurado, ou o endereço atual no navegador
export function linkPublico(rota: string) {
  const base = CONFIG.siteUrl || (nativo ? '' : window.location.origin + window.location.pathname)
  if (!base) return ''
  return base.replace(/#.*$/, '').replace(/\/?$/, '/') + '#' + rota
}
