import type { Maintenance, Vehicle } from './types'

export type Situacao = { texto: string; alerta: boolean; vencido: boolean; ordem: number }

export function situacao(m: Maintenance, v: Vehicle | null): Situacao {
  const partes: string[] = []
  let alerta = false, vencido = false, ordem = Infinity
  if (m.intervalo_km && m.ultimo_km != null && v) {
    const falta = m.ultimo_km + m.intervalo_km - v.odometro_km
    ordem = Math.min(ordem, falta / 30)
    if (falta <= 0) { vencido = true; partes.push(`Passou ${Math.abs(falta).toLocaleString('pt-BR')} km`) }
    else { partes.push(`Faltam ${falta.toLocaleString('pt-BR')} km`); if (falta <= 500) alerta = true }
  }
  if (m.intervalo_dias && m.ultima_data) {
    const fim = new Date(m.ultima_data + 'T12:00:00').getTime() + m.intervalo_dias * 86400000
    const dias = Math.ceil((fim - Date.now()) / 86400000)
    ordem = Math.min(ordem, dias)
    if (dias <= 0) { vencido = true; partes.push(dias === 0 ? 'Vence hoje' : `Venceu há ${Math.abs(dias)} dias`) }
    else { partes.push(`Faltam ${dias} dias`); if (dias <= 15) alerta = true }
  }
  if (!partes.length) partes.push(m.ultima_data || m.ultimo_km != null ? 'Sem intervalo definido' : 'Registre a última vez')
  return { texto: partes.join(' · '), alerta: alerta || vencido, vencido, ordem }
}

export const SUGESTOES = [
  { nome: 'Troca de óleo', intervalo_km: 10000, intervalo_dias: 365 },
  { nome: 'Revisão', intervalo_km: 10000, intervalo_dias: 365 },
  { nome: 'Rodízio de pneus', intervalo_km: 10000, intervalo_dias: null },
  { nome: 'Filtro de ar', intervalo_km: 15000, intervalo_dias: null },
  { nome: 'IPVA', intervalo_km: null, intervalo_dias: 365 },
  { nome: 'Licenciamento', intervalo_km: null, intervalo_dias: 365 },
]
