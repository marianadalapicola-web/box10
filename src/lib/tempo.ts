import { useEffect, useState } from 'react'

// Relógio que atualiza a cada "ms" (para contagens regressivas)
export function useAgora(ms = 30000) {
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return agora
}

export function falta(alvo: number, agora: number) {
  const d = alvo - agora
  if (d <= 0) return null
  const min = Math.floor(d / 60000), h = Math.floor(min / 60), dias = Math.floor(h / 24)
  if (dias >= 2) return `${dias} dias`
  if (dias === 1) return `1 dia e ${h - 24}h`
  if (h >= 1) return `${h}h ${String(min % 60).padStart(2, '0')}min`
  return `${min} min`
}
