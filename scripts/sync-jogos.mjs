// Atualiza os jogos dos bolões automáticos com a API gratuita football-data.org.
// Roda sozinho no GitHub (Actions) algumas vezes por dia. Não precisa rodar no computador.
//
// Secrets necessários no GitHub (Settings → Secrets and variables → Actions):
//   SUPABASE_SECRET_KEY   chave "secret" / "service_role" do Supabase (só aqui, nunca no app)
//   FOOTBALL_DATA_TOKEN   token grátis de https://www.football-data.org/client/register
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const ctx = { window: {} }
vm.createContext(ctx)
vm.runInContext(readFileSync(new URL('../public/config.js', import.meta.url), 'utf8'), ctx)
const URL_SB = (process.env.SUPABASE_URL || ctx.window.BOX10_CONFIG?.supabaseUrl || '').replace(/\/rest\/v1\/?$/, '').replace(/\/$/, '')
const KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const TOKEN = process.env.FOOTBALL_DATA_TOKEN || ''

if (!URL_SB || !KEY || !TOKEN) {
  console.log('Jogos automáticos desligados: faltam os Secrets SUPABASE_SECRET_KEY e/ou FOOTBALL_DATA_TOKEN (veja o LEIA-ME).')
  process.exit(0)
}

const sbHeaders = { apikey: KEY, 'Content-Type': 'application/json', ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}) }
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
const dia = (d) => d.toISOString().slice(0, 10)
const mais = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d }

async function sb(path, init = {}) {
  const r = await fetch(`${URL_SB}/rest/v1/${path}`, { ...init, headers: { ...sbHeaders, ...(init.headers || {}) } })
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`)
  const t = await r.text()
  return t ? JSON.parse(t) : null
}

let chamadas = 0
async function api(path) {
  if (chamadas++ > 0) await esperar(6500) // plano grátis: 10 chamadas por minuto
  const r = await fetch(`${process.env.FOOTBALL_DATA_API || 'https://api.football-data.org/v4'}/${path}`, { headers: { 'X-Auth-Token': TOKEN } })
  if (!r.ok) throw new Error(`football-data ${r.status}: ${(await r.text()).slice(0, 200)}`)
  return r.json()
}

const grupos = await sb('groups?select=id,auto_comp&auto_comp=not.is.null')
const comps = [...new Set(grupos.map((g) => g.auto_comp))]
console.log(`${grupos.length} bolão(ões) automático(s): ${comps.join(', ') || 'nenhum'}`)

// janelas de até 10 dias: resultados da última semana e jogos das próximas duas
const janelas = [[mais(-7), mais(2)], [mais(3), mais(12)]]
let total = 0
for (const comp of comps) {
  const jogos = []
  for (const [de, ate] of janelas) {
    try {
      const d = await api(`competitions/${comp}/matches?dateFrom=${dia(de)}&dateTo=${dia(ate)}`)
      jogos.push(...(d.matches || []))
    } catch (e) {
      console.log(`Aviso (${comp}): ${e.message}`)
    }
  }
  const unicos = [...new Map(jogos.map((m) => [m.id, m])).values()]
  const validos = unicos.filter((m) => !['CANCELLED', 'SUSPENDED', 'AWARDED'].includes(m.status) && m.homeTeam?.name && m.awayTeam?.name)
  for (const g of grupos.filter((x) => x.auto_comp === comp)) {
    const linhas = validos.map((m) => {
      const fim = m.status === 'FINISHED'
      return {
        group_id: g.id,
        external_id: String(m.id),
        casa: m.homeTeam.shortName || m.homeTeam.name,
        fora: m.awayTeam.shortName || m.awayTeam.name,
        inicio: m.utcDate,
        rodada: m.matchday || 1,
        gols_casa: fim ? m.score?.fullTime?.home ?? null : null,
        gols_fora: fim ? m.score?.fullTime?.away ?? null : null,
      }
    })
    if (!linhas.length) continue
    await sb('matches?on_conflict=group_id,external_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(linhas) })
    total += linhas.length
  }
  console.log(`${comp}: ${validos.length} jogos`)
}
console.log(`Pronto: ${total} jogos atualizados.`)
