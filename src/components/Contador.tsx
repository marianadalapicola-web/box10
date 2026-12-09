import { useEffect, useRef, useState } from 'react'

// Número que sobe até o valor (anima quando aparece ou muda)
export default function Contador({ valor, formatar = (n) => Math.round(n).toLocaleString('pt-BR'), ms = 900 }: { valor: number; formatar?: (n: number) => string; ms?: number }) {
  const [v, setV] = useState(0)
  const de = useRef(0)
  useEffect(() => {
    const calmo = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (calmo) { setV(valor); de.current = valor; return }
    const ini = performance.now(), a = de.current, b = valor
    let raf = 0
    const passo = (t: number) => {
      const p = Math.min(1, (t - ini) / ms)
      const e = 1 - Math.pow(1 - p, 3)
      setV(a + (b - a) * e)
      if (p < 1) raf = requestAnimationFrame(passo)
      else de.current = b
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [valor, ms])
  return <>{formatar(v)}</>
}
