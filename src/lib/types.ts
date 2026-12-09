export type Profile = { id: string; nome: string; avatar_url: string | null; xp: number; som: boolean }

export type Vehicle = {
  id: string; owner: string; tipo: 'carro' | 'moto'; nome: string; modelo: string | null; ano: string | null
  motor: string | null; potencia_cv: number | null; torque_kgfm: number | null; zero_cem_s: number | null
  porta_malas_l: number | null; cambio: string | null; combustivel: string | null; odometro_km: number
  cor: string; capa_path: string | null; created_at: string
}

export type Photo = { id: string; vehicle_id: string; owner: string; angulo: Angulo; path: string; created_at: string }
export type Angulo = 'frente' | 'lateral' | 'traseira' | 'interior'

export type Maintenance = {
  id: string; vehicle_id: string; owner: string; nome: string; intervalo_km: number | null; intervalo_dias: number | null
  ultimo_km: number | null; ultima_data: string | null
}

export type Combustivel = 'gasolina' | 'etanol' | 'diesel' | 'gnv'
export type FuelLog = { id: string; vehicle_id: string; data: string; litros: number; valor: number; km_rodados: number; combustivel: Combustivel | null }

export type Expense = { id: string; vehicle_id: string; data: string; categoria: string; descricao: string | null; valor: number }

export type Group = {
  id: string; tipo: 'bolao' | 'pelada'; nome: string; codigo: string; criador: string; campeonato: string | null
  dia_semana: string | null; horario: string | null; local: string | null; caixinha: number | null
  pontos_exato: number; pontos_vencedor: number; created_at: string; auto_comp: string | null; vagas: number | null
}

export type Member = { group_id: string; user_id: string; papel: 'admin' | 'membro'; nivel: number; profiles?: Profile }

export type Match = {
  id: string; group_id: string; rodada: number; casa: string; fora: string; inicio: string
  gols_casa: number | null; gols_fora: number | null
}

export type Prediction = { id: string; match_id: string; user_id: string; gols_casa: number; gols_fora: number; pontos: number | null }

export type PeladaEvent = { id: string; group_id: string; data: string; sorteio: { a: string[]; b: string[]; pos?: Record<string, [number, number]> } | null }
export type Attendance = { event_id: string; user_id: string; status: 'vou' | 'nao'; pago: boolean; gols: number; confirmado_em: string }
export type Caixa = { id: string; group_id: string; data: string; tipo: 'entrada' | 'saida'; descricao: string; valor: number }
export type Vote = { event_id: string; voter: string; voted: string }
export type Post = { id: string; group_id: string; user_id: string; texto: string; created_at: string }
