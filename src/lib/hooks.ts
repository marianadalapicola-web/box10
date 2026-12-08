import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useApp, getVeiculoAtual, setVeiculoAtual } from './app'
import type { Vehicle } from './types'

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    setLoading(true)
    try { setData(await fn()); setError(null) } catch (e) { setError((e as Error).message || 'Erro ao carregar') }
    setLoading(false)
  }, deps)
  useEffect(() => { run() }, [run])
  return { data, loading, error, reload: run, setData }
}

// Os veículos do usuário e o que está selecionado
export function useGaragem() {
  const { session } = useApp()
  const uid = session?.user.id
  const q = useLoad(async () => {
    if (!uid) return [] as Vehicle[]
    const { data, error } = await supabase.from('vehicles').select('*').eq('owner', uid).order('created_at')
    if (error) throw error
    return (data || []) as Vehicle[]
  }, [uid])
  const lista = q.data || []
  const salvo = getVeiculoAtual()
  const atual = lista.find((v) => v.id === salvo) || lista[0] || null
  const escolher = (id: string) => { setVeiculoAtual(id); q.setData([...(q.data || [])]) }
  return { ...q, lista, atual, escolher }
}
