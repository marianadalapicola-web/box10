import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { iniciais, mesCurto } from '../lib/format'
import { nivel as nivelXp } from '../lib/xp'
import { tocar } from '../lib/sound'
import { Icon } from '../components/Icon'
import { Esqueleto, TopBar, useFotoPerfil } from '../components/ui'
import Contador from '../components/Contador'
import type { Group, Member, PeladaEvent, Profile } from '../lib/types'

type Rank = { user_id: string; gols: number; presencas: number; craques: number }
type Jogo = { data: string; gols: number; pago: boolean; time: 'A' | 'B' | null; craque: boolean }

export default function FichaJogador() {
  const { id, userId } = useParams()
  const { session, toast } = useApp()
  const uid = session!.user.id
  const [aba, setAba] = useState<'perfil' | 'historico' | 'carreira'>('perfil')
  const [editando, setEditando] = useState(false)

  const q = useLoad(async () => {
    const [gr, ms, rk, ev] = await Promise.all([
      supabase.from('groups').select('*').eq('id', id!).maybeSingle(),
      supabase.from('group_members').select('group_id, user_id, papel, nivel, profiles(*)').eq('group_id', id!),
      supabase.rpc('ranking_pelada', { g: id! }),
      supabase.from('pelada_events').select('*').eq('group_id', id!).order('data', { ascending: false }).limit(40),
    ])
    const eventos = (ev.data || []) as PeladaEvent[]
    const ids = eventos.map((x) => x.id)
    const [at, vt] = ids.length
      ? await Promise.all([
          supabase.from('pelada_attendance').select('event_id, gols, pago, status').eq('user_id', userId!).in('event_id', ids),
          supabase.from('pelada_votes').select('event_id, voted').in('event_id', ids),
        ])
      : [{ data: [] }, { data: [] }]
    const jogos: Jogo[] = eventos.flatMap((x) => {
      const a = (at.data || []).find((y) => y.event_id === x.id && y.status === 'vou')
      if (!a) return []
      const cont = new Map<string, number>()
      ;(vt.data || []).filter((v) => v.event_id === x.id).forEach((v) => cont.set(v.voted, (cont.get(v.voted) || 0) + 1))
      const top = [...cont.entries()].sort((p, r) => r[1] - p[1])[0]
      const time = x.sorteio?.a.includes(userId!) ? 'A' : x.sorteio?.b.includes(userId!) ? 'B' : null
      return [{ data: x.data, gols: a.gols, pago: a.pago, time, craque: !!top && top[0] === userId }]
    })
    return { g: gr.data as Group, membros: (ms.data || []) as unknown as Member[], rank: (rk.data || []) as Rank[], jogos, proximo: eventos[0] || null }
  }, [id, userId])

  const m = q.data?.membros.find((x) => x.user_id === userId)
  const p = m?.profiles as Profile | undefined
  const src = useFotoPerfil(p?.avatar_url)

  if (!q.data) return <div className="screen"><Esqueleto linhas={4} altura={120} /></div>
  const { g, membros, rank, jogos, proximo } = q.data
  if (!g || !m) return <div className="screen"><TopBar back={`/grupo/${id}`} title="Jogador" /><div className="empty">Jogador não encontrado neste grupo.</div></div>
  const admin = membros.some((x) => x.user_id === uid && x.papel === 'admin')
  const eu = userId === uid
  const r = rank.find((x) => x.user_id === userId)
  const gols = Number(r?.gols || 0)
  const presencas = Number(r?.presencas || 0)
  const craques = Number(r?.craques || 0)
  const media = presencas ? gols / presencas : 0
  const posArt = [...rank].sort((x, y) => Number(y.gols) - Number(x.gols)).findIndex((x) => x.user_id === userId) + 1
  const melhor = jogos.reduce((s, j) => Math.max(s, j.gols), 0)
  const xp = nivelXp(p?.xp || 0)
  const nivelPelada = m.nivel || 3
  const timeAgora = proximo?.sorteio?.a.includes(userId!) ? 'TIME A' : proximo?.sorteio?.b.includes(userId!) ? 'TIME B' : null
  const primeiroNome = (p?.nome || '?').split(' ')[0]

  const setNivel = async (n: number) => {
    const { error } = await supabase.from('group_members').update({ nivel: n }).eq('group_id', g.id).eq('user_id', userId!)
    if (error) return toast(errMsg(error), true)
    tocar('clique'); toast(`Nível de ${primeiroNome}: ${n}`); q.reload()
  }

  const capsula = (ic: string, valor: React.ReactNode, rotulo: string, i: number) => (
    <div className="capsula" style={{ animationDelay: `${i * 0.06}s` }}>
      <span className="ic"><Icon name={ic} size={18} /></span>
      <span className="col" style={{ gap: 2, minWidth: 0 }}><b>{valor}</b><span>{rotulo}</span></span>
    </div>
  )
  const conquistas = [
    { nome: 'Estreia', desc: 'Jogou a primeira pelada', ok: presencas >= 1, ic: 'check' },
    { nome: 'Fominha', desc: '10 peladas jogadas', ok: presencas >= 10, ic: 'people' },
    { nome: 'Hat-trick', desc: '3 gols ou mais numa pelada', ok: melhor >= 3, ic: 'ball' },
    { nome: 'Craque da galera', desc: 'Mais votado numa pelada', ok: craques >= 1, ic: 'trophy' },
    { nome: 'Artilheiro do grupo', desc: 'Primeiro na artilharia', ok: posArt === 1 && gols > 0, ic: 'flash' },
    { nome: 'Pé quente', desc: '25 gols no grupo', ok: gols >= 25, ic: 'ball' },
  ]

  return (
    <div className="screen">
      <TopBar back={`/grupo/${id}`} title={<span className="display" style={{ fontSize: 22 }}>FICHA</span>} right={<Link to={`/grupo/${id}/escalacao`} className="icon-btn" aria-label="Ver escalação"><Icon name="people" size={18} /></Link>} />

      <div className="ficha-topo">
        <div className="foto-moldura">{src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : iniciais(p?.nome || '?')}</div>
        <div className="col grow" style={{ gap: 6, minWidth: 0 }}>
          <span className="display" style={{ fontSize: 24, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{(p?.nome || '?').toUpperCase()}{eu ? <span className="lime" style={{ fontSize: 14 }}> · VOCÊ</span> : ''}</span>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <Link to={eu ? '/garagem' : `/amigo/${userId}`} className="mini-btn"><Icon name="car" size={12} />Ver garagem</Link>
            {m.papel === 'admin' && <span className="mini-btn" style={{ cursor: 'default' }}>Admin</span>}
          </div>
          <div className="row" style={{ gap: 12, fontSize: 12, fontWeight: 800 }}>
            <span className="row" style={{ gap: 4 }}><Icon name="flash" size={13} color="var(--lime)" />Nível {xp.nivel} · {(p?.xp || 0).toLocaleString('pt-BR')} XP</span>
            {timeAgora && <span className="lime">{timeAgora}</span>}
          </div>
        </div>
      </div>

      <div className="seg">
        {(['perfil', 'historico', 'carreira'] as const).map((k) => (
          <button key={k} className={aba === k ? 'on' : ''} onClick={() => { tocar('clique'); setAba(k) }}>{k === 'perfil' ? 'Perfil' : k === 'historico' ? 'Histórico' : 'Carreira'}</button>
        ))}
      </div>

      {aba === 'perfil' && (
        <>
          <div className="ficha-corpo">
            <div className="col" style={{ gap: 8 }}>
              {capsula('ball', <Contador valor={gols} />, 'Gols no grupo', 0)}
              {capsula('people', <Contador valor={presencas} />, 'Peladas jogadas', 1)}
              {capsula('trophy', <Contador valor={craques} />, 'Vezes craque', 2)}
              {capsula('flash', <>{nivelPelada}<span style={{ fontSize: 13, color: 'var(--muted)' }}>/5</span></>, 'Nível na pelada', 3)}
              {capsula('rotate24', media.toFixed(2).replace('.', ','), 'Gols por jogo', 4)}
            </div>
            <div className="destaque">
              <div className="chao" />
              <div className="anel2" />
              <div className="anel" />
              <div className="retrato">{src ? <img src={src} alt={`Foto de ${p?.nome}`} referrerPolicy="no-referrer" /> : <span className="vazio">{iniciais(p?.nome || '?')}</span>}</div>
              <span className="camisa">{timeAgora || `NÍVEL ${nivelPelada}`}</span>
            </div>
          </div>
          {admin && (editando ? (
            <div className="card tight col" style={{ gap: 8 }}>
              <span className="small" style={{ fontWeight: 700 }}>Nível de {primeiroNome} na pelada (usado para equilibrar os times)</span>
              <div className="row" style={{ gap: 6 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} className="btn small display" style={{ flex: 1, height: 44, fontSize: 18, background: n === nivelPelada ? 'var(--lime)' : 'var(--card-2)', color: n === nivelPelada ? 'var(--bg)' : 'var(--text)' }} onClick={() => setNivel(n)}>{n}</button>
                ))}
              </div>
              <button className="btn small" onClick={() => setEditando(false)}>Pronto</button>
            </div>
          ) : <button className="btn lime display" style={{ alignSelf: 'flex-start', height: 40, fontSize: 15 }} onClick={() => setEditando(true)}><Icon name="edit" size={15} />EDITAR NÍVEL</button>)}
        </>
      )}

      {aba === 'historico' && (
        <div className="card col" style={{ gap: 10 }}>
          <b>Peladas de {primeiroNome}</b>
          {!jogos.length && <span className="muted small">Ainda não jogou nenhuma pelada neste grupo.</span>}
          {jogos.map((j) => (
            <div key={j.data} className="row" style={{ fontSize: 13 }}>
              <span className="avatar display" style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--chip)', fontWeight: 400, flexDirection: 'column', lineHeight: 1 }}><span style={{ fontSize: 17 }}>{j.data.slice(8, 10)}</span><span style={{ fontSize: 10 }}>{mesCurto(j.data)}</span></span>
              <span className="col grow" style={{ gap: 2 }}>
                <span style={{ fontWeight: 700 }}>{j.gols} gol{j.gols === 1 ? '' : 's'}{j.time ? ` · Time ${j.time}` : ''}</span>
                <span className="muted" style={{ fontSize: 11 }}>{j.pago ? 'Caixinha paga' : 'Caixinha pendente'}</span>
              </span>
              {j.craque && <span className="status" style={{ height: 26, minWidth: 0, fontSize: 11, padding: '0 10px' }}>CRAQUE</span>}
            </div>
          ))}
        </div>
      )}

      {aba === 'carreira' && (
        <>
          <div className="grid3" style={{ gap: 8 }}>
            {[{ v: posArt ? `${posArt}º` : '—', l: 'na artilharia' }, { v: String(melhor), l: 'gols num jogo (recorde)' }, { v: String(xp.nivel), l: 'nível geral no Box 10' }].map((x) => (
              <div key={x.l} className="card tight col" style={{ gap: 4 }}><span className="display lime" style={{ fontSize: 30 }}>{x.v}</span><span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>{x.l}</span></div>
            ))}
          </div>
          <div className="card col" style={{ gap: 8 }}>
            <div className="between"><b>Conquistas</b><span className="muted small" style={{ fontWeight: 700 }}>{conquistas.filter((c) => c.ok).length} de {conquistas.length}</span></div>
            {conquistas.map((c) => (
              <div key={c.nome} className={'conquista' + (c.ok ? '' : ' off')}>
                <span className="ic"><Icon name={c.ic} size={17} /></span>
                <span className="col grow" style={{ gap: 1 }}><b style={{ fontSize: 14 }}>{c.nome}</b><span className="muted" style={{ fontSize: 11 }}>{c.desc}</span></span>
                {c.ok && <Icon name="check" size={16} color="var(--lime)" />}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
