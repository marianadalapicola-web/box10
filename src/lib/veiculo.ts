import { supabase } from './supabase'
import type { Vehicle } from './types'

// Apaga o veículo e tudo dele (fotos, manutenção, abastecimentos, modificações e placa)
export async function apagarVeiculo(v: Vehicle) {
  const { data: fotos } = await supabase.from('vehicle_photos').select('path').eq('vehicle_id', v.id)
  const { error } = await supabase.from('vehicles').delete().eq('id', v.id)
  if (error) throw error
  const paths = [...(fotos || []).map((f) => f.path), ...(v.capa_path ? [v.capa_path] : [])]
  if (paths.length) await supabase.storage.from('fotos').remove([...new Set(paths)])
}
