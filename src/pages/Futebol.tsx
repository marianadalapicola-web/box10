import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { diaHora, iniciais } from '../lib/format'
import { tocar } from '../lib/sound'
import { Icon, Shield } from '../components/Icon'
import { Loading } from '../components/ui'
import type { Group, Match } from '../lib/types'

type Item = { g: Group; membros: number; pos: number | null; info: string }

export default function Futebol() {
  const { session, toast } = useApp()
  const uid = session!.user.id
  const nav = useNavigate()
  const [codigo, setCodigo] = useState('')

  const q = useLoad(async () => {
    const { data: ms } = await supabase.from('group_members').select('group_id, groups(*)').eq('user_id', uid)
    const grupos = ((ms || []) as unknown as { groups: Group }[]).map((m) => m.groups).filter(Boolean)
    const itens: Item[] = await Promise.all(grupos.map(async (g) => {
      const fn = g.tipo === 'bolao' ? 'ranking_bolao' : 'ranking_pelada'
      const { data: r } = await supabase.rpc(fn, { g: g.id })
      const lista = (r || []) as { user_id: string }[]
      const i = lista.findIndex((x) => x.user_id === uid)
      return { g, membros: lista.length, pos: i >= 0 ? i + 1 : null, info: g.tipo === 'bolao' ? `${lista.length} palpiteiros${g.campeonato ? ' · ' + g.campeonato : ''}` : `${lista.length} jogadores${g.dia_semana ? ' · ' + g.dia_semana.toLowerCase() : ''}${g.horario ? ' ' + g.horario : ''}` }
    }))
    const boloes = grupos.filter((g) => g.tipo === 'bolao').map((g) => g.id)
    let prox: Match | null = null
    let forma: { c: string }[] = []
    if (boloes.length) {
      const { data: m } = await supabase.from('matches').select('*').in('group_id', boloes).gt('inicio', new Date().toISOString()).order('inicio').limit(1)
      prox = (m?.[0] || null) as Match | null
      const { data: ps } = await supabase.from('predictions').select('pontos, matches!inner(inicio)').eq('user_id', uid).not('pontos', 'is', null).order('created_at', { ascending: false }).limit(10)
      forma = ((ps || []) as { pontos: number }[]).reverse().map((p) => ({ c: p.pontos >= 10 ? 'var(--lime)' : p.pontos > 0 ? '#6e6e73' : '#2e2e32' }))
    }
    return { itens, prox, forma }
  }, [uid])

  const entrar = async () => {
    const c = codigo.trim()
    if (c.length < 4) return
    const { data, error } = await supabase.rpc('join_group', { p_codigo: c })
    if (error) return toast(errMsg(error), true)
    tocar('torcida'); nav(`/grupo/${data}`)
  }

  return (
    <div className="screen flush">
      <div className="dots cut" style={{ background: 'var(--lime)', color: 'var(--bg)', padding: 'calc(env(safe-area-inset-top) + 20px) 18px 26px', position: 'relative', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <svg width="100%" height="100%" viewBox="0 0 390 200" preserveAspectRatio="xMaxYMid slice" style={{ position: 'absolute', inset: 0 }} aria-hidden="true"><g fill="none" stroke="#0b0b0c" strokeOpacity=".14" strokeWidth="2"><circle cx="300" cy="110" r="52" /><path d="M300 0v200M210 40h180v140H210" /><circle cx="300" cy="110" r="4" fill="#0b0b0c" /></g></svg>
        <div className="between" style={{ position: 'relative' }}>
          <span className="icon-btn" style={{ background: 'var(--bg)', color: 'var(--lime)' }}><Icon name="ball" size={24} /></span>
          <Link to="/futebol/criar" className="icon-btn" style={{ background: 'rgba(11,11,12,.12)', color: 'var(--bg)' }} aria-label="Criar grupo"><Icon name="plus" size={20} stroke={2.4} /></Link>
        </div>
        <h1 className="display" style={{ fontSize: 60, position: 'relative' }}>BOX 10<br /><span style={{ color: 'var(--lime-dark)' }}>FUTEBOL</span></h1>
      </div>

      <div className="pad" style={{ paddingTop: 14 }}>
        {q.loading && <Loading />}
        {q.data?.prox && (
          <Link to={`/grupo/${q.data.prox.group_id}`} className="card tight row" style={{ color: 'var(--text)', borderRadius: 22, gap: 12 }}>
            <span className="avatar" style={{ width: 48, height: 48, background: 'var(--text)' }}><Shield fill="var(--bg)" stripe="var(--lime)" size={26} /></span>
            <span className="display grow" style={{ fontSize: 20, lineHeight: 1.05 }}>{diaHora(q.data.prox.inicio).split(' · ')[0]}<br /><span className="muted" style={{ fontSize: 16 }}>{diaHora(q.data.prox.inicio).split(' · ')[1]} · {q.data.prox.casa.toUpperCase()} x {q.data.prox.fora.toUpperCase()}</span></span>
            <span className="display lime" style={{ fontSize: 20 }}>PALPITE ↗</span>
          </Link>
        )}

        <div className="row" style={{ height: 50, borderRadius: 25, background: 'var(--card-2)', border: '1px solid var(--line)', padding: '0 6px 0 16px', gap: 10 }}>
          <Icon name="people" size={18} color="var(--muted)" />
          <input value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && entrar()} placeholder="CÓDIGO DE CONVITE" aria-label="Código de convite" maxLength={8} style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', color: 'var(--text)', fontSize: 13, fontWeight: 700, letterSpacing: 1, outline: 'none' }} />
          <button className="btn lime small" onClick={entrar} disabled={codigo.trim().length < 4}>Entrar</button>
        </div>

        {!!q.data?.forma.length && (
          <div className="col" style={{ gap: 6 }}>
            <div className="between label" style={{ fontSize: 11 }}><span>Seus últimos palpites</span><span>placar · vencedor · erro</span></div>
            <div className="dots-lime" style={{ height: 44, borderRadius: 12, background: 'var(--card-2)', display: 'flex', gap: 4, padding: 4 }}>
              {q.data.forma.map((f, i) => <span key={i} style={{ flex: 1, borderRadius: 8, background: f.c }} />)}
            </div>
          </div>
        )}

        <div className="between"><span className="display" style={{ fontSize: 24 }}>MEUS GRUPOS</span><Link to="/futebol/criar" style={{ fontSize: 12, fontWeight: 700, padding: '12px 0' }}>CRIAR GRUPO ↗</Link></div>
        {q.data && !q.data.itens.length && (
          <div className="empty"><strong style={{ color: 'var(--text)' }}>Nenhum grupo ainda</strong><span>Crie um bolão ou uma pelada e chame os amigos pelo link, ou entre com um código.</span><Link to="/futebol/criar" className="btn lime small">Criar grupo</Link></div>
        )}
        {q.data?.itens.map(({ g, pos, info }, i) => (
          <Link key={g.id} to={`/grupo/${g.id}`} className="row" style={{ color: 'var(--text)', gap: 12, padding: '2px 0' }}>
            <span className="avatar display" style={{ width: 46, height: 46, fontSize: 18, background: ['var(--lime)', 'var(--text)', 'var(--chip)'][i % 3], color: i % 3 === 2 ? 'var(--lime)' : 'var(--bg)', fontWeight: 400 }}>{iniciais(g.nome)}</span>
            <span className="col grow" style={{ gap: 1 }}><b style={{ fontSize: 15 }}>{g.nome}</b><span className="muted small">{g.tipo === 'bolao' ? 'Bolão' : 'Pelada'} · {info}</span></span>
            {pos && <span className="display dots-lime" style={{ fontSize: 26, padding: '2px 10px', borderRadius: 10 }}>{pos}º</span>}
          </Link>
        ))}
      </div>
    </div>
  )
}
