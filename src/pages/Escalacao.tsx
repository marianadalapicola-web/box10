import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { iniciais } from '../lib/format'
import { tocar } from '../lib/sound'
import { Icon, Shield } from '../components/Icon'
import { Esqueleto, TopBar, useFotoPerfil } from '../components/ui'
import Contador from '../components/Contador'
import type { Attendance, Group, Member, PeladaEvent, Profile, Vote } from '../lib/types'

type Pos = Record<string, [number, number]>

// Posições iniciais: goleiro + linhas de até 3, cada time na sua metade (A embaixo, B em cima)
export function formacao(ids: string[], lado: 'a' | 'b'): Pos {
  const out: Pos = {}
  if (!ids.length) return out
  const resto = ids.length - 1
  const nLinhas = Math.max(1, Math.ceil(resto / 3))
  const linhas: number[] = [1]
  for (let i = 0; i < nLinhas; i++) linhas.push(Math.floor(resto / nLinhas) + (i < resto % nLinhas ? 1 : 0))
  let k = 0
  linhas.forEach((qtd, li) => {
    if (!qtd) return
    const y = li === 0 ? 91 : 75 - ((li - 1) * (nLinhas > 2 ? 18 : 16)) / Math.max(1, nLinhas - 1)
    for (let j = 0; j < qtd && k < ids.length; j++, k++) {
      const x = ((j + 1) * 100) / (qtd + 1)
      out[ids[k]] = [x, lado === 'a' ? y : 100 - y]
    }
  })
  return out
}

function CardJogador({ p, time, nivel, gols, x, y, arrastavel, pegando, onDown }: { p?: Profile; time: 'a' | 'b'; nivel: number; gols: number; x: number; y: number; arrastavel: boolean; pegando: boolean; onDown: (e: React.PointerEvent) => void }) {
  const src = useFotoPerfil(p?.avatar_url)
  const nome = (p?.nome || '?').split(' ')[0]
  return (
    <div className={`card-jog ${time}${arrastavel ? ' arrastavel' : ''}${pegando ? ' pegando' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} onPointerDown={onDown} role="button" aria-label={`${p?.nome || 'Jogador'}, time ${time.toUpperCase()}, nível ${nivel}`}>
      <div className="foto">{src ? <img src={src} alt="" referrerPolicy="no-referrer" draggable={false} /> : iniciais(p?.nome || '?')}</div>
      <span className="niv">{nivel}</span>
      {gols > 0 && <span className="gol"><Icon name="ball" size={10} />{gols}</span>}
      <div className="nome">{nome}</div>
    </div>
  )
}

export default function Escalacao() {
  const { id } = useParams()
  const nav = useNavigate()
  const { session, toast } = useApp()
  const uid = session!.user.id
  const campo = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<Pos | null>(null)
  const [pegando, setPegando] = useState<string | null>(null)
  const arraste = useRef<{ id: string; x0: number; y0: number; moveu: boolean } | null>(null)

  const q = useLoad(async () => {
    const [gr, ms, ev] = await Promise.all([
      supabase.from('groups').select('*').eq('id', id!).maybeSingle(),
      supabase.from('group_members').select('group_id, user_id, papel, nivel, profiles(*)').eq('group_id', id!),
      supabase.from('pelada_events').select('*').eq('group_id', id!).order('data', { ascending: false }).limit(1),
    ])
    const e = (ev.data?.[0] || null) as PeladaEvent | null
    const [at, vt] = e
      ? await Promise.all([supabase.from('pelada_attendance').select('*').eq('event_id', e.id), supabase.from('pelada_votes').select('*').eq('event_id', e.id)])
      : [{ data: [] }, { data: [] }]
    return { g: gr.data as Group, membros: (ms.data || []) as unknown as Member[], e, at: (at.data || []) as Attendance[], votos: (vt.data || []) as Vote[] }
  }, [id])

  if (!q.data) return <div className="screen"><Esqueleto linhas={3} altura={160} /></div>
  const { g, membros, e, at, votos } = q.data
  if (!g) return <div className="screen"><TopBar back={`/grupo/${id}`} title="Escalação" /><div className="empty">Grupo não encontrado.</div></div>
  const admin = membros.some((m) => m.user_id === uid && m.papel === 'admin')
  const membro = (u: string) => membros.find((m) => m.user_id === u)
  const nivelDe = (u: string) => membro(u)?.nivel || 3
  const golsDe = (u: string) => at.find((a) => a.user_id === u)?.gols || 0
  const a = e?.sorteio?.a || []
  const b = e?.sorteio?.b || []
  const padrao = { ...formacao(a, 'a'), ...formacao(b, 'b') }
  const atual: Pos = { ...padrao, ...(e?.sorteio?.pos || {}), ...(pos || {}) }
  const forcaA = a.reduce((s, u) => s + nivelDe(u), 0)
  const forcaB = b.reduce((s, u) => s + nivelDe(u), 0)
  const pctA = forcaA + forcaB ? Math.round((forcaA / (forcaA + forcaB)) * 100) : 50
  const golsA = a.reduce((s, u) => s + golsDe(u), 0)
  const golsB = b.reduce((s, u) => s + golsDe(u), 0)
  const media = (l: string[]) => (l.length ? (l.reduce((s, u) => s + nivelDe(u), 0) / l.length).toFixed(1).replace('.', ',') : '—')
  const cont = new Map<string, number>()
  votos.forEach((v) => cont.set(v.voted, (cont.get(v.voted) || 0) + 1))
  const craque = [...cont.entries()].sort((x, y) => y[1] - x[1])[0]?.[0]
  const dataTxt = e ? new Date(e.data + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }).replace(/\./g, '').toUpperCase() : ''

  const salvar = async (novo: Pos) => {
    if (!e?.sorteio) return
    const { error } = await supabase.from('pelada_events').update({ sorteio: { a, b, pos: novo } }).eq('id', e.id)
    if (error) toast(errMsg(error), true)
  }
  const ponto = (ev: React.PointerEvent | PointerEvent): [number, number] => {
    const r = campo.current!.getBoundingClientRect()
    return [Math.min(94, Math.max(6, ((ev.clientX - r.left) / r.width) * 100)), Math.min(94, Math.max(6, ((ev.clientY - r.top) / r.height) * 100))]
  }
  const baixo = (u: string) => (ev: React.PointerEvent) => {
    arraste.current = { id: u, x0: ev.clientX, y0: ev.clientY, moveu: false }
    if (admin) (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId)
    const mover = (m: PointerEvent) => {
      const d = arraste.current
      if (!d || !admin) return
      if (!d.moveu && Math.hypot(m.clientX - d.x0, m.clientY - d.y0) < 6) return
      if (!d.moveu) { d.moveu = true; setPegando(u); tocar('clique') }
      const [x, y] = ponto(m)
      setPos((p) => ({ ...atual, ...(p || {}), [u]: [x, y] }))
    }
    const solta = (m: PointerEvent) => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', solta)
      const d = arraste.current
      arraste.current = null
      setPegando(null)
      if (!d) return
      if (!d.moveu) return nav(`/grupo/${id}/jogador/${u}`)
      const [x, y] = ponto(m)
      const novo = { ...atual, ...(pos || {}), [u]: [x, y] as [number, number] }
      setPos(novo)
      salvar(novo)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', solta)
  }
  const reorganizar = async () => { tocar('apito'); setPos(padrao); await salvar(padrao); toast('Posições reorganizadas') }

  const tile = (ic: string, valor: React.ReactNode, rotulo: string) => (
    <div className="tile"><span className="ic"><Icon name={ic} size={16} /></span><b>{valor}</b><span>{rotulo}</span></div>
  )

  return (
    <div className="screen">
      <TopBar back={`/grupo/${id}`} title={<span className="display" style={{ fontSize: 22 }}>ESCALAÇÃO</span>} right={admin && e?.sorteio ? <button className="icon-btn" aria-label="Reorganizar posições" onClick={reorganizar}><Icon name="rotate24" size={18} /></button> : undefined} />

      <div className="placar-topo col" style={{ gap: 10 }}>
        <span className="center muted" style={{ fontSize: 12, fontWeight: 700 }}>{g.nome}{e ? ` · ${dataTxt}` : ''}</span>
        <div className="between">
          <div className="col" style={{ alignItems: 'center', gap: 4, width: 70 }}><Shield fill="var(--lime)" stripe="#0b0b0c" size={42} /><span className="display" style={{ fontSize: 14 }}>TIME A</span></div>
          <div className="row" style={{ gap: 8 }}>
            <span className="placar-num lime"><Contador valor={golsA} /></span>
            <span className="hora-chip">{g.horario || '20:00'}</span>
            <span className="placar-num"><Contador valor={golsB} /></span>
          </div>
          <div className="col" style={{ alignItems: 'center', gap: 4, width: 70 }}><Shield fill="#f4f4f2" stripe="#0b0b0c" size={42} /><span className="display" style={{ fontSize: 14 }}>TIME B</span></div>
        </div>
        <div className="row" style={{ justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span className="chip" style={{ height: 26, fontSize: 11, cursor: 'default' }}>Nível médio {media(a)} x {media(b)}</span>
          {g.local && <span className="chip" style={{ height: 26, fontSize: 11, cursor: 'default' }}>{g.local}</span>}
        </div>
      </div>

      <div ref={campo} className="campo">
        <svg className="linhas" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden>
          <g fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="2">
            <rect x="10" y="10" width="280" height="380" rx="4" />
            <line x1="10" y1="200" x2="290" y2="200" />
            <circle cx="150" cy="200" r="38" />
            <rect x="80" y="10" width="140" height="58" /><rect x="118" y="10" width="64" height="22" />
            <rect x="80" y="332" width="140" height="58" /><rect x="118" y="368" width="64" height="22" />
            <path d="M120 68 a32 32 0 0 0 60 0" /><path d="M120 332 a32 32 0 0 1 60 0" />
          </g>
          <circle cx="150" cy="200" r="3" fill="var(--lime)" />
        </svg>
        <div className="luz" />
        <span className="display" style={{ position: 'absolute', left: 14, top: 12, fontSize: 13, color: '#f4f4f2', opacity: 0.7 }}>TIME B</span>
        <span className="display" style={{ position: 'absolute', left: 14, bottom: 12, fontSize: 13, color: 'var(--lime)', opacity: 0.85 }}>TIME A</span>
        {[...a.map((u) => ({ u, t: 'a' as const })), ...b.map((u) => ({ u, t: 'b' as const }))].map(({ u, t }) => (
          <CardJogador key={u} p={membro(u)?.profiles as Profile | undefined} time={t} nivel={nivelDe(u)} gols={golsDe(u)} x={atual[u]?.[0] ?? 50} y={atual[u]?.[1] ?? 50} arrastavel={admin} pegando={pegando === u} onDown={baixo(u)} />
        ))}
        {!e?.sorteio && (
          <div className="col" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30, textAlign: 'center' }}>
            <b style={{ fontSize: 16 }}>Os times ainda não foram sorteados</b>
            <span className="muted small">{admin ? 'Confirme a galera e toque em Sortear na tela da pelada.' : 'Quando o admin sortear, a escalação aparece aqui.'}</span>
            <Link to={`/grupo/${id}`} className="btn lime small">Ir para a pelada</Link>
          </div>
        )}
      </div>
      {e?.sorteio && <span className="muted small center">{admin ? 'Arraste os cards para posicionar. Toque para ver a ficha.' : 'Toque num jogador para ver a ficha.'}</span>}

      {e?.sorteio && (
        <div className="card col" style={{ gap: 8 }}>
          <div className="between" style={{ fontSize: 12, fontWeight: 800 }}><span className="lime">TIME A · {pctA}%</span><span className="muted">FORÇA DOS TIMES</span><span>{100 - pctA}% · TIME B</span></div>
          <div className="forca"><span style={{ width: `${pctA}%`, background: 'var(--lime)' }} /><span style={{ flex: 1, background: '#f4f4f2', transformOrigin: 'right' }} /></div>
        </div>
      )}

      <div className="tiles">
        {tile('people', a.length + b.length, 'jogadores')}
        {tile('ball', <Contador valor={golsA + golsB} />, 'gols')}
        {tile('trophy', craque ? (membro(craque)?.profiles as Profile | undefined)?.nome.split(' ')[0] || '—' : '—', 'craque')}
        {tile('flash', media(a), 'nível A')}
        {tile('flash', media(b), 'nível B')}
      </div>
    </div>
  )
}
