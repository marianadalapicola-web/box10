type Config = { supabaseUrl?: string; supabaseAnonKey?: string; siteUrl?: string; apkUrl?: string; apkGaragem?: string; apkFutebol?: string; loginGoogle?: boolean }

const w = (typeof window !== 'undefined' ? (window as unknown as { BOX10_CONFIG?: Config }).BOX10_CONFIG : undefined) || {}

export const CONFIG = {
  // aceita a URL mesmo se vier com /rest/v1/ no final
  supabaseUrl: (w.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/$/, ''),
  supabaseAnonKey: (w.supabaseAnonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
  siteUrl: (w.siteUrl || '').trim(),
  apkUrl: (w.apkUrl || '').trim(),
  // links dos APKs; se não vierem, deriva do apkUrl antigo
  apkGaragem: (w.apkGaragem || (w.apkUrl || '').replace(/box10\.apk$/, 'box10-garagem.apk')).trim(),
  apkFutebol: (w.apkFutebol || (w.apkUrl || '').replace(/box10\.apk$/, 'box10-futebol.apk')).trim(),
  loginGoogle: !!w.loginGoogle,
}

// Dentro do app Android (Capacitor) ou no navegador?
export const nativo = typeof window !== 'undefined' && !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()

// Endereço público para links de convite dos grupos: sempre o Box 10 Futebol
export function linkPublico(rota: string) {
  const base = CONFIG.siteUrl || (nativo ? '' : window.location.origin + window.location.pathname)
  if (!base) return ''
  const raiz = base.replace(/#.*$/, '').replace(/index\.html$/, '').replace(/\/?$/, '/').replace(/(garagem|futebol)\/$/, '')
  return raiz + 'futebol/#' + rota
}
