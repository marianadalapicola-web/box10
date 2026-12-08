// Avisos locais de manutenção (aparecem quando o app é aberto).
import { supabase } from './supabase'
import { situacao } from './manut'
import type { Maintenance, Vehicle } from './types'

const KEY = 'box10.avisos'
const DIA = 'box10.avisos.dia'

export const avisosDisponiveis = () => typeof window !== 'undefined' && 'Notification' in window

export const avisosLigados = () => { try { return localStorage.getItem(KEY) === '1' && 'Notification' in window && Notification.permission === 'granted' } catch { return false } }

export async function ligarAvisos() {
  if (!('Notification' in window)) return false
  const p = await Notification.requestPermission()
  if (p !== 'granted') return false
  try { localStorage.setItem(KEY, '1') } catch { /* ok */ }
  return true
}
export const desligarAvisos = () => { try { localStorage.removeItem(KEY) } catch { /* ok */ } }

export async function checarAvisos(uid: string) {
  if (!avisosLigados()) return
  const hoje = new Date().toDateString()
  try { if (localStorage.getItem(DIA) === hoje) return; localStorage.setItem(DIA, hoje) } catch { return }
  const { data: vs } = await supabase.from('vehicles').select('*').eq('owner', uid)
  const { data: ms } = await supabase.from('maintenance_items').select('*').eq('owner', uid)
  const pend = ((ms || []) as Maintenance[]).map((m) => {
    const v = ((vs || []) as Vehicle[]).find((x) => x.id === m.vehicle_id) || null
    return { m, v, s: situacao(m, v) }
  }).filter((x) => x.s.alerta)
  if (!pend.length) return
  const corpo = pend.slice(0, 3).map((x) => `${x.m.nome} (${x.v?.nome}): ${x.s.texto}`).join('\n')
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) reg.showNotification('Box 10 · Manutenção', { body: corpo, icon: 'icons/icon-192.png', tag: 'manutencao' })
    else new Notification('Box 10 · Manutenção', { body: corpo, icon: 'icons/icon-192.png' })
  } catch { /* sem notificação */ }
}
