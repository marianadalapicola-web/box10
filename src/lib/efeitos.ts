// Efeitos de comemoração (confete). Respeita quem pediu menos animação no celular.
import confetti from 'canvas-confetti'

const CORES = ['#c8f031', '#f4f4f2', '#8db300', '#ddf86e']
const calmo = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function confete(forte = false) {
  if (calmo()) return
  const base = { colors: CORES, disableForReducedMotion: true, zIndex: 80 }
  if (!forte) {
    confetti({ ...base, particleCount: 60, spread: 70, startVelocity: 38, origin: { y: 0.75 } })
    return
  }
  const fim = Date.now() + 1200
  const lado = () => {
    confetti({ ...base, particleCount: 6, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } })
    confetti({ ...base, particleCount: 6, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } })
    if (Date.now() < fim) requestAnimationFrame(lado)
  }
  lado()
}

// Explosão pequena a partir de um botão (ex.: gol na pelada)
export function estouro(el: HTMLElement | null) {
  if (calmo() || !el) return
  const r = el.getBoundingClientRect()
  confetti({ colors: CORES, particleCount: 24, spread: 50, startVelocity: 22, scalar: 0.7, ticks: 90, zIndex: 80,
    origin: { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight } })
}

// Lembra no aparelho o que já foi comemorado, para não repetir
export function primeiraVez(chave: string) {
  try {
    const k = 'box10.festa.' + chave
    if (localStorage.getItem(k)) return false
    localStorage.setItem(k, '1')
    return true
  } catch { return false }
}
