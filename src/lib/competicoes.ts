// Campeonatos da API gratuita football-data.org (jogos automáticos no bolão)
export const COMPETICOES: { code: string; nome: string }[] = [
  { code: 'BSA', nome: 'Brasileirão Série A' },
  { code: 'CL', nome: 'Champions League' },
  { code: 'PL', nome: 'Premier League' },
  { code: 'PD', nome: 'La Liga' },
  { code: 'SA', nome: 'Serie A (Itália)' },
  { code: 'BL1', nome: 'Bundesliga' },
  { code: 'FL1', nome: 'Ligue 1' },
  { code: 'PPL', nome: 'Liga Portugal' },
]
export const nomeCompeticao = (code: string | null | undefined) => COMPETICOES.find((c) => c.code === code)?.nome || code || ''
