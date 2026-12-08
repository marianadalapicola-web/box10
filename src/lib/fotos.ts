import { supabase } from './supabase'

const cache = new Map<string, { url: string; ate: number }>()

export async function urlFoto(path: string | null | undefined): Promise<string | null> {
  if (!path) return null
  const c = cache.get(path)
  if (c && c.ate > Date.now()) return c.url
  const { data } = await supabase.storage.from('fotos').createSignedUrl(path, 3600)
  if (!data?.signedUrl) return null
  cache.set(path, { url: data.signedUrl, ate: Date.now() + 3500 * 1000 })
  return data.signedUrl
}

export async function enviarFoto(userId: string, vehicleId: string, blob: Blob): Promise<string> {
  const path = `${userId}/${vehicleId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from('fotos').upload(path, blob, { contentType: 'image/jpeg', upsert: false })
  if (error) throw error
  return path
}
