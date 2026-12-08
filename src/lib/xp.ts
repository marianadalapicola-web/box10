// Nível n começa em 50 * n * (n - 1) XP: 2 → 100, 3 → 300, 4 → 600, 5 → 1000...
export function xpParaNivel(n: number) { return 50 * n * (n - 1) }

export function nivel(xp: number) {
  let n = 1
  while (xpParaNivel(n + 1) <= xp) n++
  const inicio = xpParaNivel(n)
  const fim = xpParaNivel(n + 1)
  return { nivel: n, inicio, fim, falta: fim - xp, progresso: (xp - inicio) / (fim - inicio) }
}

export const COMO_GANHAR = [
  { acao: 'Acertar o placar exato', pts: 50 },
  { acao: 'Manutenção em dia', pts: 20 },
  { acao: 'Presença na pelada', pts: 15 },
  { acao: 'Enviar palpite', pts: 10 },
  { acao: 'Registrar abastecimento', pts: 5 },
]
