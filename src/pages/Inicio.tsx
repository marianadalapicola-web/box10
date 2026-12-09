import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useGaragem, useLoad } from '../lib/hooks'
import { supabase } from '../lib/supabase'
import { nivel } from '../lib/xp'
import { situacao } from '../lib/manut'
import { diaHora, hojeISO, int, reais, mesCurto } from '../lib/format'
import { checarAvisos } from '../lib/avisos'
import { falta, useAgora } from '../lib/tempo'
import { Icon, Logo, Shield } from '../components/Icon'
import { ArrowCircle, Avatar, Ticks } from '../components/ui'
import Contador from '../components/Contador'
import { FUTEBOL, GARAGEM, OUTRO, linkOutroApp } from '../lib/qual'
import type { Group, Maintenance, Match, PeladaEvent } from '../lib/types'

const DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export default function Inicio() {
  const { profile, session } = useApp()
  const uid = session!.user.id
  const { atual } = useGaragem()
  const n = nivel(profile?.xp || 0)
  const agora = useAgora(30000)
  useEffect(() => { checarAvisos(uid) }, [uid])

  const futebol = useLoad(async () => {
    if (!FUTEBOL) return { jogo: null, pelada: null }
    const { data: ms } = await supabase.from('group_members').select('group_id, groups(*)').eq('user_id', uid)
    const gs = ((ms || []) as unknown as { groups: Group }[]).map((m) => m.groups).filter(Boolean)
    const boloes = gs.filter((g) => g.tipo === 'bolao').map((g) => g.id)
    const peladas = gs.filter((g) => g.tipo === 'pelada')
    let jogo: { m: Match; palpitou: boolean; abertos: number; semPalpite: number } | null = null
    if (boloes.length) {
      const { data } = await supabase.from('matches').select('*').in('group_id', boloes).gt('inicio', new Date().toISOString()).order('inicio').limit(30)
      const lista = (data || []) as Match[]
      if (lista.length) {
        const { data: ps } = await supabase.from('predictions').select('match_id').eq('user_id', uid).in('match_id', lista.map((m) => m.id))
        const feitos = new Set((ps || []).map((p) => p.match_id))
        jogo = { m: lista[0], palpitou: feitos.has(lista[0].id), abertos: lista.length, semPalpite: lista.filter((m) => !feitos.has(m.id)).length }
      }
    }
    let pelada: { g: Group; e: PeladaEvent; vao: number; eu: boolean } | null = null
    if (peladas.length) {
      const { data: evs } = await supabase.from('pelada_events').select('*').in('group_id', peladas.map((p) => p.id)).gte('data', hojeISO()).order('data').limit(1)
      const e = (evs?.[0] || null) as PeladaEvent | null
      if (e) {
        const { data: at } = await supabase.from('pelada_attendance').select('user_id, status').eq('event_id', e.id).eq('status', 'vou')
        pelada = { g: peladas.find((p) => p.id === e.group_id)!, e, vao: (at || []).length, eu: (at || []).some((a) => a.user_id === uid) }
      }
    }
    return { jogo, pelada }
  }, [uid])

  const semana = useLoad(async () => {
    const ini = new Date(); ini.setHours(0, 0, 0, 0); ini.setDate(ini.getDate() - 6)
    const { data } = await supabase.from('xp_events').select('pontos, created_at').eq('user_id', uid).gte('created_at', ini.toISOString())
    const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(ini); d.setDate(ini.getDate() + i); return { d, xp: 0 } })
    ;(data || []).forEach((x) => {
      const d = new Date(x.created_at); d.setHours(0, 0, 0, 0)
      const i = Math.round((d.getTime() - ini.getTime()) / 86400000)
      if (dias[i]) dias[i].xp += x.pontos
    })
    return { dias, total: dias.reduce((s, d) => s + d.xp, 0) }
  }, [uid, profile?.xp])

  const garagem = useLoad(async () => {
    if (!atual || !GARAGEM) return null
    const mes = hojeISO().slice(0, 7) + '-01'
    const [m, e, f] = await Promise.all([
      supabase.from('maintenance_items').select('*').eq('vehicle_id', atual.id),
      supabase.from('vehicle_expenses').select('valor').eq('owner', uid).gte('data', mes),
      supabase.from('fuel_logs').select('valor, km_rodados').eq('owner', uid).gte('data', mes),
    ])
    const lista = ((m.data || []) as Maintenance[]).map((x) => ({ m: x, s: situacao(x, atual) })).sort((a, b) => a.s.ordem - b.s.ordem)
    const gasto = [...(e.data || []), ...(f.data || [])].reduce((s, x) => s + Number(x.valor), 0)
    const km = (f.data || []).reduce((s, x) => s + Number(x.km_rodados), 0)
    return { prox: lista[0] || null, alertas: lista.filter((x) => x.s.alerta).length, gasto, km }
  }, [atual?.id, uid])

  const h = new Date().getHours()
  const saudacao = h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  const hoje0 = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  const hoje = hoje0.charAt(0).toUpperCase() + hoje0.slice(1)
  const primeiroNome = (profile?.nome || 'piloto').split(' ')[0]
  const jogo = futebol.data?.jogo
  const pelada = futebol.data?.pelada
  const maxDia = Math.max(1, ...(semana.data?.dias.map((d) => d.xp) || [1]))
  const fecha = jogo ? falta(new Date(jogo.m.inicio).getTime(), agora) : null

  return (
    <div className="screen">
      <div className="between">
        <span className="so-celular"><Logo /></span><span />
        <Link to="/perfil" className="row" style={{ background: 'var(--card)', borderRadius: 24, padding: 4, gap: 6 }} aria-label="Perfil">
          <Avatar nome={profile?.nome || '?'} url={profile?.avatar_url} size={36} />
          <span className="icon-btn ghost" style={{ width: 36, height: 36 }}><Icon name="menu" size={16} /></span>
        </Link>
      </div>

      <div>
        <span className="muted" style={{ fontSize: 13 }}>{hoje}</span>
        <h1 style={{ margin: '2px 0 0', fontSize: 28, fontWeight: 700, letterSpacing: -0.5 }}>{saudacao}, {primeiroNome}.</h1>
      </div>

      <Link to="/perfil" className="card col" style={{ color: 'var(--text)', gap: 12 }}>
        <div className="between">
          <span className="col" style={{ gap: 2 }}>
            <span style={{ fontSize: 22, fontWeight: 700 }}>Nível {n.nivel}</span>
            {!!semana.data?.total && <span className="lime small" style={{ fontWeight: 700 }}>+{int(semana.data.total)} XP nos últimos 7 dias</span>}
          </span>
          <ArrowCircle />
        </div>
        <Ticks pos={n.progresso} />
        <div className="between small" style={{ fontWeight: 600 }}><span className="lime"><Contador valor={profile?.xp || 0} /> XP</span><span className="muted">faltam {int(n.falta)} para o nível {n.nivel + 1}</span></div>
        <div className="bar"><span style={{ width: `${Math.round(n.progresso * 100)}%` }} /></div>
      </Link>

      {FUTEBOL && <>
      {jogo ? (
        <Link to={`/grupo/${jogo.m.group_id}`} className="card outline dots-lime col" style={{ color: 'var(--text)', gap: 10 }}>
          <div className="between"><span className="label">Próximo jogo · bolão</span><span className={'display lime' + (jogo.palpitou ? '' : ' pulsa')} style={{ fontSize: 16, borderRadius: 10, padding: '2px 6px' }}>{jogo.palpitou ? 'PALPITE FEITO ✓' : 'PALPITE ↗'}</span></div>
          <div className="between">
            <div className="row" style={{ minWidth: 0 }}><Shield /><span className="display" style={{ fontSize: 22, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{jogo.m.casa.toUpperCase()}</span></div>
            <span className="muted small">x</span>
            <div className="row" style={{ minWidth: 0 }}><span className="display" style={{ fontSize: 22, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{jogo.m.fora.toUpperCase()}</span><Shield fill="var(--lime)" vertical={false} /></div>
          </div>
          <div className="between" style={{ fontSize: 13 }}>
            <span className="muted">{diaHora(jogo.m.inicio)}</span>
            {fecha && <span style={{ fontWeight: 700, color: jogo.palpitou ? 'var(--muted)' : 'var(--lime)' }}>fecha em {fecha}</span>}
          </div>
          {jogo.semPalpite > 1 && <span className="small" style={{ fontWeight: 600, color: '#d0d0d4' }}>Você ainda não palpitou em {jogo.semPalpite} de {jogo.abertos} jogos abertos</span>}
        </Link>
      ) : (
        <Link to="/futebol" className="card outline dots-lime between" style={{ color: 'var(--text)' }}>
          <span className="col" style={{ gap: 2 }}><span className="label">Bolão</span><span style={{ fontWeight: 700 }}>Nenhum jogo aberto agora</span></span>
          <ArrowCircle />
        </Link>
      )}

      {pelada && (
        <Link to={`/grupo/${pelada.g.id}`} className="card tight row" style={{ color: 'var(--text)', gap: 14 }}>
          <span className="avatar display" style={{ width: 52, height: 52, borderRadius: 16, background: 'var(--text)', color: 'var(--bg)', fontSize: 15, fontWeight: 400, flexDirection: 'column', lineHeight: 1 }}>
            <span style={{ fontSize: 20 }}>{pelada.e.data.slice(8, 10)}</span><span style={{ fontSize: 11 }}>{mesCurto(pelada.e.data)}</span>
          </span>
          <span className="col grow" style={{ gap: 2 }}>
            <span style={{ fontWeight: 700 }}>{pelada.g.nome}</span>
            <span className="muted" style={{ fontSize: 13 }}>{pelada.e.data === hojeISO() ? 'É hoje' : falta(new Date(pelada.e.data + 'T' + (pelada.g.horario || '20:00')).getTime(), agora) ? `Em ${falta(new Date(pelada.e.data + 'T' + (pelada.g.horario || '20:00')).getTime(), agora)}` : 'Hoje'}{pelada.g.horario ? ` · ${pelada.g.horario}` : ''} · {pelada.vao}{pelada.g.vagas ? `/${pelada.g.vagas}` : ''} confirmados</span>
          </span>
          <span className="status" style={{ height: 30, minWidth: 0, fontSize: 12, background: pelada.eu ? 'var(--lime)' : 'var(--chip)', color: pelada.eu ? 'var(--bg)' : 'var(--text)' }}>{pelada.eu ? 'Vou ✓' : 'Confirmar'}</span>
        </Link>
      )}

      </>}

      {GARAGEM && atual && (
        <Link to="/garagem" className="card hatch col" style={{ color: 'var(--text)', gap: 6 }}>
          <div className="between"><span className="label">{atual.tipo === 'moto' ? 'Sua moto' : 'Seu carro'}</span><ArrowCircle /></div>
          <span className="display" style={{ fontSize: 32, lineHeight: 1 }}>{atual.nome.toUpperCase()}</span>
          <span className="row" style={{ gap: 6, fontSize: 13, fontWeight: 700 }}><Icon name="car" size={14} color="var(--lime)" /><Contador valor={atual.odometro_km} /> km no painel</span>
        </Link>
      )}

      <div className="grid2">
        <Link to="/perfil" className="card tight col" style={{ color: 'var(--text)', gap: 8 }}>
          <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>SUA SEMANA</span>
          <div className="row colunas" style={{ alignItems: 'flex-end', gap: 5, height: 46 }}>
            {(semana.data?.dias || Array.from({ length: 7 }, () => ({ d: new Date(), xp: 0 }))).map((d, i) => (
              <span key={i} style={{ flex: 1, height: Math.max(4, (d.xp / maxDia) * 46), borderRadius: 4, background: i === 6 ? 'var(--lime)' : d.xp ? '#6e6e73' : '#2e2e32', animationDelay: `${i * 0.05}s` }} title={`${d.xp} XP`} />
            ))}
          </div>
          <div className="row" style={{ gap: 5 }}>{(semana.data?.dias || []).map((d, i) => <span key={i} className="muted" style={{ flex: 1, textAlign: 'center', fontSize: 10, fontWeight: 700 }}>{DIAS[d.d.getDay()]}</span>)}</div>
        </Link>
        {GARAGEM ? (
          <Link to={atual ? '/garagem/gastos' : '/garagem/novo'} className="card tight col" style={{ color: 'var(--text)', gap: 4 }}>
            <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>GASTOS DO MÊS</span>
            <span className="display" style={{ fontSize: 28 }}>{garagem.data ? <Contador valor={garagem.data.gasto} formatar={reais} /> : '—'}</span>
            <span className="muted" style={{ fontSize: 12 }}>{garagem.data?.km ? `${int(garagem.data.km)} km rodados` : 'com o carro'}</span>
          </Link>
        ) : (
          <Link to="/futebol/criar" className="card tight col" style={{ color: 'var(--text)', gap: 6, justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>NOVO GRUPO</span>
            <span className="icon-btn lime" style={{ width: 40, height: 40 }}><Icon name="plus" size={20} /></span>
            <span className="muted" style={{ fontSize: 12 }}>Bolão ou pelada</span>
          </Link>
        )}
      </div>

      {GARAGEM && <>
      {atual ? (
        <Link to="/garagem/manutencao" className="card tight row" style={{ color: 'var(--text)', gap: 14 }}>
          <span className="icon-btn lime" style={{ borderRadius: 14 }}><Icon name="wrench" size={22} /></span>
          <span className="col grow" style={{ gap: 2 }}>
            <span style={{ fontWeight: 700 }}>{garagem.data?.prox ? garagem.data.prox.m.nome : 'Manutenção'}</span>
            <span className="muted" style={{ fontSize: 13 }}>{garagem.data?.prox ? `${garagem.data.prox.s.texto} · ${atual.nome}` : `Cadastre os itens do ${atual.nome}`}</span>
          </span>
          {!!garagem.data?.alertas && <span className="status" style={{ background: 'var(--lime)', color: 'var(--bg)', height: 30, minWidth: 0, fontSize: 12 }}>{garagem.data.alertas} {garagem.data.alertas === 1 ? 'alerta' : 'alertas'}</span>}
        </Link>
      ) : (
        <Link to="/garagem/novo" className="card tight row" style={{ color: 'var(--text)', gap: 14 }}>
          <span className="icon-btn lime" style={{ borderRadius: 14 }}><Icon name="plus" size={22} /></span>
          <span className="col grow" style={{ gap: 2 }}><span style={{ fontWeight: 700 }}>Cadastre seu carro ou moto</span><span className="muted" style={{ fontSize: 13 }}>Para ver manutenção e consumo aqui</span></span>
        </Link>
      )}

      </>}

      <div className="grid2" style={{ minHeight: 150 }}>
        <Link to={GARAGEM ? '/garagem/combustivel' : '/futebol'} className="card hatch" style={{ color: 'var(--text)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <span style={{ alignSelf: 'flex-end' }}><ArrowCircle /></span>
          <span className="display" style={{ fontSize: 30 }}>{GARAGEM ? 'COMBUSTÍVEL' : 'MEUS GRUPOS'}</span>
        </Link>
        <Link to={GARAGEM ? '/garagem' : '/futebol'} className="card lime-bg dots" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <span style={{ alignSelf: 'flex-end' }}><ArrowCircle dark /></span>
          <span className="display" style={{ fontSize: 30 }}>{GARAGEM ? 'GARAGEM' : 'BOLÃO E PELADA'}</span>
        </Link>
      </div>

      {linkOutroApp() && (
        <a href={linkOutroApp()} target="_blank" rel="noreferrer" className="card outline between" style={{ color: 'var(--text)' }}>
          <span className="col" style={{ gap: 2 }}>
            <span className="label">Conheça também</span>
            <span className="display" style={{ fontSize: 22 }}>BOX 10 <span className="lime">{OUTRO.toUpperCase()}</span></span>
            <span className="muted small">{OUTRO === 'futebol' ? 'Bolão, pelada e escalação com a galera. Mesma conta.' : 'Garagem, manutenção, combustível e gastos. Mesma conta.'}</span>
          </span>
          <ArrowCircle />
        </a>
      )}
    </div>
  )
}
