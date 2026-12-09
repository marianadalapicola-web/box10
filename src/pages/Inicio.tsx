import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useGaragem, useLoad } from '../lib/hooks'
import { supabase } from '../lib/supabase'
import { nivel } from '../lib/xp'
import { situacao } from '../lib/manut'
import { diaHora, int } from '../lib/format'
import { Icon, Logo, Shield } from '../components/Icon'
import { ArrowCircle, Avatar, Ticks } from '../components/ui'
import type { Maintenance, Match } from '../lib/types'
import { useEffect } from 'react'
import { checarAvisos } from '../lib/avisos'

export default function Inicio() {
  const { profile, session } = useApp()
  const uid = session!.user.id
  const { atual } = useGaragem()
  const n = nivel(profile?.xp || 0)
  useEffect(() => { checarAvisos(uid) }, [uid])

  const jogo = useLoad(async () => {
    const { data: gs } = await supabase.from('group_members').select('group_id, groups!inner(tipo)').eq('user_id', uid).eq('groups.tipo', 'bolao')
    const ids = (gs || []).map((g: { group_id: string }) => g.group_id)
    if (!ids.length) return null
    const { data } = await supabase.from('matches').select('*').in('group_id', ids).gt('inicio', new Date().toISOString()).order('inicio').limit(1)
    const m = (data?.[0] || null) as Match | null
    if (!m) return null
    const { data: p } = await supabase.from('predictions').select('id').eq('match_id', m.id).eq('user_id', uid).maybeSingle()
    return { m, palpitou: !!p }
  }, [uid])

  const manut = useLoad(async () => {
    if (!atual) return null
    const { data } = await supabase.from('maintenance_items').select('*').eq('vehicle_id', atual.id)
    const lista = ((data || []) as Maintenance[]).map((m) => ({ m, s: situacao(m, atual) })).sort((a, b) => a.s.ordem - b.s.ordem)
    return lista[0] || null
  }, [atual?.id])

  const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  const primeiroNome = (profile?.nome || 'piloto').split(' ')[0]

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
        <span className="muted" style={{ fontSize: 13, textTransform: 'capitalize' }}>{hoje}</span>
        <h1 style={{ margin: '2px 0 0', fontSize: 28, fontWeight: 700, letterSpacing: -0.5 }}>Fala, {primeiroNome}.</h1>
      </div>

      <Link to="/perfil" className="card col" style={{ color: 'var(--text)', gap: 12 }}>
        <div className="between"><span style={{ fontSize: 22, fontWeight: 700 }}>Nível {n.nivel}</span><ArrowCircle /></div>
        <Ticks pos={n.progresso} />
        <div className="between small" style={{ fontWeight: 600 }}><span className="lime">{int(profile?.xp || 0)} XP</span><span className="muted">{int(n.fim)} XP</span></div>
        <div className="bar"><span style={{ width: `${Math.round(n.progresso * 100)}%` }} /></div>
      </Link>

      {jogo.data ? (
        <Link to={`/grupo/${jogo.data.m.group_id}`} className="card outline dots-lime col" style={{ color: 'var(--text)', gap: 10 }}>
          <div className="between"><span className="label">Próximo jogo · bolão</span><span className="display lime" style={{ fontSize: 16 }}>{jogo.data.palpitou ? 'PALPITE FEITO ✓' : 'PALPITE ↗'}</span></div>
          <div className="between">
            <div className="row"><Shield /><span className="display" style={{ fontSize: 22 }}>{jogo.data.m.casa.toUpperCase()}</span></div>
            <span className="muted small">x</span>
            <div className="row"><span className="display" style={{ fontSize: 22 }}>{jogo.data.m.fora.toUpperCase()}</span><Shield fill="var(--lime)" vertical={false} /></div>
          </div>
          <span className="muted" style={{ fontSize: 13 }}>{diaHora(jogo.data.m.inicio)}</span>
        </Link>
      ) : (
        <Link to="/futebol" className="card outline dots-lime between" style={{ color: 'var(--text)' }}>
          <span className="col" style={{ gap: 2 }}><span className="label">Bolão</span><span style={{ fontWeight: 700 }}>Nenhum jogo marcado ainda</span></span>
          <ArrowCircle />
        </Link>
      )}

      {atual ? (
        <Link to="/garagem/manutencao" className="card tight row" style={{ color: 'var(--text)', gap: 14 }}>
          <span className="icon-btn lime" style={{ borderRadius: 14 }}><Icon name="wrench" size={22} /></span>
          <span className="col grow" style={{ gap: 2 }}>
            <span style={{ fontWeight: 700 }}>{manut.data ? manut.data.m.nome : 'Manutenção'}</span>
            <span className="muted" style={{ fontSize: 13 }}>{manut.data ? `${manut.data.s.texto} · ${atual.nome}` : `Cadastre os itens do ${atual.nome}`}</span>
          </span>
          {manut.data?.s.alerta && <span className="status" style={{ background: 'var(--lime)', color: 'var(--bg)', height: 30, minWidth: 0, fontSize: 12 }}>{manut.data.s.vencido ? 'Vencido' : 'Em breve'}</span>}
        </Link>
      ) : (
        <Link to="/garagem/novo" className="card tight row" style={{ color: 'var(--text)', gap: 14 }}>
          <span className="icon-btn lime" style={{ borderRadius: 14 }}><Icon name="plus" size={22} /></span>
          <span className="col grow" style={{ gap: 2 }}><span style={{ fontWeight: 700 }}>Cadastre seu carro ou moto</span><span className="muted" style={{ fontSize: 13 }}>Para ver manutenção e consumo aqui</span></span>
        </Link>
      )}

      <div className="grid2" style={{ minHeight: 170 }}>
        <Link to="/garagem" className="card hatch" style={{ color: 'var(--text)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <span style={{ alignSelf: 'flex-end' }}><ArrowCircle /></span>
          <span className="display" style={{ fontSize: 30 }}>GARAGEM</span>
        </Link>
        <Link to="/futebol" className="card lime-bg dots" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <span style={{ alignSelf: 'flex-end' }}><ArrowCircle dark /></span>
          <span className="display" style={{ fontSize: 30 }}>FUTEBOL</span>
        </Link>
      </div>
    </div>
  )
}
