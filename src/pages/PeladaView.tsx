import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { dataCurta, hojeISO, num, reais, mesCurto } from '../lib/format'
import { tocar } from '../lib/sound'
import { cardRanking } from '../lib/cards'
import { compartilharImagem } from '../lib/compartilhar'
import { Icon } from '../components/Icon'
import { estouro, confete } from '../lib/efeitos'
import { falta, useAgora } from '../lib/tempo'
import { Avatar, Esqueleto } from '../components/ui'
import Contador from '../components/Contador'
import type { Attendance, Caixa, Group, Member, PeladaEvent, Profile, Vote } from '../lib/types'

type Rank = { user_id: string; nome: string; avatar_url: string | null; gols: number; presencas: number; craques: number }
type Saldo = { pagamentos: number; entradas: number; saidas: number; saldo: number }

export default function PeladaView({ g, admin, uid, membros, recarregar }: { g: Group; admin: boolean; uid: string; membros: Member[]; recarregar: () => void }) {
  const { toast, refreshProfile, confirmar } = useApp()
  const [mov, setMov] = useState<{ tipo: 'entrada' | 'saida'; desc: string; valor: string } | null>(null)
  const [ajustes, setAjustes] = useState(false)
  const [vagas, setVagas] = useState(g.vagas ? String(g.vagas) : '')
  const [caixinha, setCaixinha] = useState(g.caixinha ? String(g.caixinha).replace('.', ',') : '')
  const [verCaixa, setVerCaixa] = useState(false)
  const agora = useAgora(30000)

  const q = useLoad(async () => {
    const { data: ev } = await supabase.from('pelada_events').select('*').eq('group_id', g.id).order('data', { ascending: false }).limit(1)
    const e = (ev?.[0] || null) as PeladaEvent | null
    const [at, r, cx, sd, vt] = await Promise.all([
      e ? supabase.from('pelada_attendance').select('*').eq('event_id', e.id).order('confirmado_em') : Promise.resolve({ data: [] }),
      supabase.rpc('ranking_pelada', { g: g.id }),
      supabase.from('pelada_caixa').select('*').eq('group_id', g.id).order('data', { ascending: false }).limit(20),
      supabase.rpc('saldo_caixa', { g: g.id }),
      e ? supabase.from('pelada_votes').select('*').eq('event_id', e.id) : Promise.resolve({ data: [] }),
    ])
    const { data: ult } = await supabase.from('pelada_events').select('id, data').eq('group_id', g.id).order('data', { ascending: false }).range(1, 4)
    const antigas = (ult || []) as { id: string; data: string }[]
    const { data: atAnt } = antigas.length ? await supabase.from('pelada_attendance').select('event_id, user_id, status, gols').in('event_id', antigas.map((x) => x.id)) : { data: [] }
    const { data: vtAnt } = antigas.length ? await supabase.from('pelada_votes').select('event_id, voted').in('event_id', antigas.map((x) => x.id)) : { data: [] }
    const historico = antigas.map((x) => {
      const a = (atAnt || []).filter((y) => y.event_id === x.id && y.status === 'vou')
      const cont = new Map<string, number>()
      ;(vtAnt || []).filter((v) => v.event_id === x.id).forEach((v) => cont.set(v.voted, (cont.get(v.voted) || 0) + 1))
      const craque = [...cont.entries()].sort((p1, p2) => p2[1] - p1[1])[0]?.[0] || null
      const art = [...a].sort((p1, p2) => p2.gols - p1.gols)[0]
      return { data: x.data, jogadores: a.length, gols: a.reduce((t, y) => t + y.gols, 0), craque, artilheiro: art && art.gols > 0 ? art.user_id : null }
    })
    const saldo = ((sd.data || [])[0] || { pagamentos: 0, entradas: 0, saidas: 0, saldo: 0 }) as Saldo
    return { historico, e, at: (at.data || []) as Attendance[], rank: (r.data || []) as Rank[], caixa: (cx.data || []) as Caixa[], saldo, votos: (vt.data || []) as Vote[] }
  }, [g.id])

  if (!q.data) return <Esqueleto linhas={3} altura={110} />
  const { e, at, rank, caixa, saldo, votos, historico } = q.data
  const quandoJogo = e ? new Date(e.data + 'T' + (g.horario || '20:00')).getTime() : 0
  const contagem2 = e ? falta(quandoJogo, agora) : null
  const membro = (id: string) => membros.find((m) => m.user_id === id)
  const perfil = (id: string) => membro(id)?.profiles as Profile | undefined
  const primeiro = (id: string) => (perfil(id)?.nome || '?').split(' ')[0]
  const vao = at.filter((a) => a.status === 'vou')
  const titulares = g.vagas ? vao.slice(0, g.vagas) : vao
  const espera = g.vagas ? vao.slice(g.vagas) : []
  const minha = at.find((a) => a.user_id === uid)
  const minhaPos = vao.findIndex((a) => a.user_id === uid)
  const naEspera = g.vagas != null && minhaPos >= g.vagas
  const hoje = hojeISO()
  const passou = e ? e.data < hoje : true
  const diaDoJogoOuDepois = e ? e.data <= hoje : false
  const pagos = vao.filter((a) => a.pago).length
  const fuiNoJogo = minha?.status === 'vou'
  const joguei = titulares.some((a) => a.user_id === uid)
  const meuVoto = votos.find((v) => v.voter === uid)
  const contagem = new Map<string, number>()
  votos.forEach((v) => contagem.set(v.voted, (contagem.get(v.voted) || 0) + 1))
  const lider = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0]

  const presenca = async (status: 'vou' | 'nao') => {
    if (!e) return
    const { error } = minha
      ? await supabase.from('pelada_attendance').update({ status }).eq('event_id', e.id).eq('user_id', uid)
      : await supabase.from('pelada_attendance').insert({ event_id: e.id, user_id: uid, status })
    if (error) return toast(errMsg(error), true)
    if (status === 'vou') { tocar('apito'); toast('Confirmado! +15 XP') }
    q.reload(); refreshProfile()
  }

  // Times equilibrados: ordena pelo nível (com sorte entre níveis iguais) e distribui em "zigue-zague"
  const sortear = async () => {
    if (!e || titulares.length < 2) return toast('Precisa de pelo menos 2 confirmados', true)
    const lista = titulares.map((a) => ({ id: a.user_id, n: membro(a.user_id)?.nivel || 3, r: Math.random() })).sort((x, y) => y.n - x.n || x.r - y.r)
    const a: string[] = [], b: string[] = []
    let sa = 0, sb = 0
    lista.forEach((p) => {
      const paraA = a.length === b.length ? sa <= sb : a.length < b.length
      if (paraA) { a.push(p.id); sa += p.n } else { b.push(p.id); sb += p.n }
    })
    const { error } = await supabase.from('pelada_events').update({ sorteio: { a, b } }).eq('id', e.id)
    if (error) return toast(errMsg(error), true)
    tocar('torcida'); q.reload()
  }
  const atualizar = async (a: Attendance, campos: Partial<Attendance>) => {
    const { error } = await supabase.from('pelada_attendance').update(campos).eq('event_id', a.event_id).eq('user_id', a.user_id)
    if (error) return toast(errMsg(error), true)
    q.reload()
  }
  const novaPelada = async () => {
    const dias = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']
    const alvo = dias.indexOf((g.dia_semana || '').toUpperCase())
    const d = new Date(); d.setHours(12, 0, 0, 0)
    if (alvo >= 0) d.setDate(d.getDate() + ((alvo - d.getDay() + 7) % 7))
    const { error } = await supabase.from('pelada_events').insert({ group_id: g.id, data: d.toISOString().slice(0, 10) })
    if (error) return toast(errMsg(error), true)
    q.reload()
  }
  const votar = async (voted: string) => {
    if (!e) return
    if (meuVoto) await supabase.from('pelada_votes').delete().eq('event_id', e.id).eq('voter', uid)
    const { error } = await supabase.from('pelada_votes').insert({ event_id: e.id, voter: uid, voted })
    if (error) return toast(errMsg(error), true)
    tocar('torcida'); confete(false); toast(`Voto em ${primeiro(voted)} registrado`); q.reload()
  }
  const setNivel = async (userId: string, nivel: number) => {
    const { error } = await supabase.from('group_members').update({ nivel }).eq('group_id', g.id).eq('user_id', userId)
    if (error) return toast(errMsg(error), true)
    recarregar()
  }
  const salvarMov = async () => {
    if (!mov) return
    const v = num(mov.valor)
    if (!(v > 0) || !mov.desc.trim()) return toast('Preencha descrição e valor', true)
    const { error } = await supabase.from('pelada_caixa').insert({ group_id: g.id, tipo: mov.tipo, descricao: mov.desc.trim(), valor: v })
    if (error) return toast(errMsg(error), true)
    setMov(null); q.reload()
  }
  const apagarMov = async (c: Caixa) => {
    if (!(await confirmar({ titulo: 'Apagar este lançamento?', texto: `${c.descricao} · ${reais(Number(c.valor))}`, sim: 'Apagar', perigo: true }))) return
    await supabase.from('pelada_caixa').delete().eq('id', c.id); q.reload()
  }
  const salvarAjustes = async () => {
    const { error } = await supabase.from('groups').update({
      vagas: vagas ? Math.min(60, Math.max(2, Math.round(num(vagas)))) : null,
      caixinha: caixinha ? num(caixinha) : null,
    }).eq('id', g.id)
    if (error) return toast(errMsg(error), true)
    toast('Ajustes salvos'); setAjustes(false); recarregar()
  }
  const compartilhar = async () => {
    try {
      const img = await cardRanking({ etiqueta: 'PELADA · ARTILHARIA', titulo: g.nome, sub: 'Artilharia', linhas: rank.slice(0, 6).map((r, i) => ({ pos: i + 1, nome: r.nome, valor: `${Number(r.gols)} GOLS`, eu: r.user_id === uid })) })
      await compartilharImagem(img, 'box10-artilharia', `Artilharia da ${g.nome} no Box 10`)
    } catch (err) { toast(errMsg(err), true) }
  }

  const time = (nome: string, ids: string[], cor: string) => (
    <div className="card tight col" style={{ gap: 6 }}>
      <div className="between"><span className="display" style={{ fontSize: 18, color: cor }}>{nome}</span><span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>nível {ids.reduce((s, id) => s + (membro(id)?.nivel || 3), 0)}</span></div>
      {ids.map((id, i) => (
        <span key={id} className="row" style={{ gap: 8, fontSize: 13, fontWeight: 600 }}>
          <span style={{ width: 20, height: 20, borderRadius: '50%', background: cor, color: 'var(--bg)', fontSize: 10, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
          <Link to={`/grupo/${g.id}/jogador/${id}`} style={{ color: 'inherit' }}>{primeiro(id)}</Link>
        </span>
      ))}
    </div>
  )
  const corte = 'polygon(0 0, 100% 0, 100% 80%, 82% 100%, 0 100%)'

  return (
    <>
      <div className="grid3">
        <div className="card light" style={{ padding: 10, borderRadius: 16, clipPath: corte }}><div className="display" style={{ fontSize: 28 }}>{titulares.length}{g.vagas ? <span style={{ fontSize: 18, color: '#6a6a70' }}>/{g.vagas}</span> : ''}</div><div style={{ fontSize: 11, fontWeight: 800 }}>CONFIRMADOS</div></div>
        <button className="card lime-bg dots" onClick={() => setVerCaixa(!verCaixa)} style={{ padding: 10, borderRadius: 16, clipPath: corte, border: 0, textAlign: 'left', cursor: 'pointer' }}><div className="display" style={{ fontSize: 22, lineHeight: 1.3 }}><Contador valor={Number(saldo.saldo)} formatar={reais} /></div><div style={{ fontSize: 11, fontWeight: 800 }}>CAIXA ↗</div></button>
        <div className="card light" style={{ padding: 10, borderRadius: 16, clipPath: corte }}><div className="display" style={{ fontSize: 22, lineHeight: 1.3 }}>{e ? dataCurta(e.data).toUpperCase() : '—'}</div><div style={{ fontSize: 11, fontWeight: 800 }}>{g.horario || 'DATA'}</div></div>
      </div>
      {e && !passou && (
        <div className="card tight between" style={{ background: 'var(--card-2)', border: '1px solid var(--line)' }}>
          <span className="col" style={{ gap: 1 }}><span className="label" style={{ fontSize: 11 }}>{e.data === hoje ? 'É hoje' : 'Próxima pelada'}</span><b style={{ fontSize: 15 }}>{new Date(e.data + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}{g.horario ? ` · ${g.horario}` : ''}</b></span>
          <span className={'display' + (contagem2 ? ' lime' : '')} style={{ fontSize: 20, textAlign: 'right' }}>{contagem2 ? `EM ${contagem2.toUpperCase()}` : <span className="ao-vivo" style={{ color: 'var(--danger)' }}>ROLANDO</span>}</span>
        </div>
      )}
      {(g.local || g.caixinha) && <span className="muted small">{g.local ? `Local: ${g.local}` : ''}{g.local && g.caixinha ? ' · ' : ''}{g.caixinha ? `Caixinha: ${reais(Number(g.caixinha))} por pelada` : ''}</span>}

      {verCaixa && (
        <div className="card col" style={{ gap: 10 }}>
          <div className="between"><b>Caixa da pelada</b><span className="display lime" style={{ fontSize: 22 }}>{reais(Number(saldo.saldo))}</span></div>
          <div className="grid3 small" style={{ fontWeight: 700 }}>
            <span className="col" style={{ gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Caixinhas pagas</span>{reais(Number(saldo.pagamentos))}</span>
            <span className="col" style={{ gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Outras entradas</span>{reais(Number(saldo.entradas))}</span>
            <span className="col" style={{ gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Gastos</span>{reais(Number(saldo.saidas))}</span>
          </div>
          {caixa.map((c) => (
            <div key={c.id} className="between" style={{ fontSize: 13 }}>
              <span className="col" style={{ gap: 1 }}><span style={{ fontWeight: 600 }}>{c.descricao}</span><span className="muted" style={{ fontSize: 11 }}>{dataCurta(c.data)}</span></span>
              <span className="row" style={{ gap: 2 }}><b style={{ color: c.tipo === 'entrada' ? 'var(--lime)' : 'var(--danger)' }}>{c.tipo === 'entrada' ? '+' : '−'}{reais(Number(c.valor))}</b>{admin && <button className="icon-btn" style={{ width: 30, height: 30, background: 'transparent', color: 'var(--muted)' }} aria-label="Apagar lançamento" onClick={() => apagarMov(c)}><Icon name="trash" size={14} /></button>}</span>
            </div>
          ))}
          {admin && (mov ? (
            <div className="col" style={{ gap: 8 }}>
              <div className="seg" style={{ height: 44 }}><button className={mov.tipo === 'saida' ? 'on' : ''} onClick={() => setMov({ ...mov, tipo: 'saida' })}>Gasto</button><button className={mov.tipo === 'entrada' ? 'on' : ''} onClick={() => setMov({ ...mov, tipo: 'entrada' })}>Entrada</button></div>
              <div className="row" style={{ gap: 6 }}>
                <input className="input" value={mov.desc} onChange={(x) => setMov({ ...mov, desc: x.target.value })} placeholder={mov.tipo === 'saida' ? 'Ex.: aluguel da quadra' : 'Ex.: patrocínio'} aria-label="Descrição" style={{ height: 44 }} />
                <input className="input" value={mov.valor} onChange={(x) => setMov({ ...mov, valor: x.target.value })} inputMode="decimal" placeholder="R$" aria-label="Valor" style={{ height: 44, width: 100 }} />
              </div>
              <div className="row"><button className="btn small" style={{ flex: 1 }} onClick={() => setMov(null)}>Cancelar</button><button className="btn lime small" style={{ flex: 2 }} onClick={salvarMov}>Lançar</button></div>
            </div>
          ) : <button className="btn outline small" onClick={() => setMov({ tipo: 'saida', desc: '', valor: '' })}><Icon name="plus" size={16} />Lançar gasto ou entrada</button>)}
        </div>
      )}

      {e && !passou && (
        <div className="row">
          <button className="btn display" style={{ flex: 1, height: 50, background: fuiNoJogo ? 'var(--lime)' : 'var(--card)', color: fuiNoJogo ? 'var(--bg)' : 'var(--text)' }} onClick={() => presenca(fuiNoJogo ? 'nao' : 'vou')}>
            {fuiNoJogo ? (naEspera ? `ESPERA · ${minhaPos - (g.vagas || 0) + 1}º` : 'EU VOU ✓') : g.vagas && vao.length >= g.vagas ? 'ENTRAR NA ESPERA' : 'CONFIRMAR'}
          </button>
          {admin && <button className="btn light display" style={{ flex: 1, height: 50 }} onClick={sortear}><Icon name="shuffle" size={18} />SORTEAR</button>}
        </div>
      )}
      {fuiNoJogo && !passou && <span className="muted small center">Toque de novo no botão para desistir{espera.length ? ' (o primeiro da espera entra no lugar)' : ''}.</span>}
      {admin && passou && <button className="btn lime display block" onClick={novaPelada}>MARCAR A PRÓXIMA PELADA ↗</button>}
      {!admin && passou && <div className="empty">A última pelada já passou. O admin marca a próxima.</div>}

      <Link to={`/grupo/${g.id}/escalacao`} className="card between" style={{ background: 'linear-gradient(120deg, #13230f, #1a1a1c 70%)', border: '1px solid rgba(200,240,49,.35)', color: 'var(--text)' }}>
        <span className="col" style={{ gap: 2 }}><span className="display" style={{ fontSize: 22 }}>ESCALAÇÃO NO CAMPO</span><span className="muted small">{e?.sorteio ? (admin ? 'Veja os times com as fotos e arraste as posições' : 'Veja os times com as fotos de cada um') : 'Aparece depois do sorteio dos times'}</span></span>
        <span className="icon-btn lime"><Icon name="arrow" size={18} /></span>
      </Link>
      {e?.sorteio && <><span className="muted small">Times equilibrados pelo nível de cada jogador</span><div className="grid2">{time('TIME A', e.sorteio.a, 'var(--lime)')}{time('TIME B', e.sorteio.b, 'var(--text)')}</div></>}

      {e && diaDoJogoOuDepois && titulares.length > 1 && (
        <div className="card light col" style={{ gap: 10 }}>
          <div className="between"><span className="display" style={{ fontSize: 22 }}>CRAQUE DA PELADA</span>{lider && <span style={{ fontSize: 12, fontWeight: 800 }}>{primeiro(lider[0]).toUpperCase()} · {lider[1]} VOTO{lider[1] > 1 ? 'S' : ''}</span>}</div>
          {joguei ? (
            <>
              <span style={{ fontSize: 13, color: '#4a4a4f' }}>{meuVoto ? `Seu voto: ${primeiro(meuVoto.voted)}. Toque em outro para mudar.` : 'Quem jogou mais? Vote em um dos que foram.'}</span>
              <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                {titulares.filter((a) => a.user_id !== uid).map((a) => (
                  <button key={a.user_id} className="chip" onClick={() => votar(a.user_id)} style={{ background: meuVoto?.voted === a.user_id ? 'var(--bg)' : '#fff', color: meuVoto?.voted === a.user_id ? 'var(--lime)' : 'var(--bg)', borderColor: 'transparent' }}>{primeiro(a.user_id)}{contagem.get(a.user_id) ? ` · ${contagem.get(a.user_id)}` : ''}</button>
                ))}
              </div>
            </>
          ) : <span style={{ fontSize: 13, color: '#4a4a4f' }}>Só quem jogou vota.</span>}
        </div>
      )}

      <div className="card col" style={{ gap: 8 }}>
        <div className="between"><b>Confirmados{g.vagas ? ` · ${titulares.length}/${g.vagas}` : ''}</b>{admin && <span className="muted small">pago e gols</span>}</div>
        {!titulares.length && <span className="muted small">Ninguém confirmou ainda.</span>}
        {titulares.map((a) => {
          const p = perfil(a.user_id)
          return (
            <div key={a.user_id} className="row">
              <Avatar nome={p?.nome || '?'} url={p?.avatar_url} size={34} />
              <span className="grow" style={{ fontWeight: 600, fontSize: 14 }}>{primeiro(a.user_id)}</span>
              {admin ? (
                <>
                  <button className={'chip' + (a.pago ? ' lime' : '')} style={{ height: 32 }} onClick={() => atualizar(a, { pago: !a.pago })}>{a.pago ? 'Pago' : 'Pagar'}</button>
                  <button className="icon-btn ghost" style={{ width: 32, height: 32 }} aria-label="Menos um gol" onClick={() => atualizar(a, { gols: Math.max(0, a.gols - 1) })}>−</button>
                  <span className="display" style={{ minWidth: 22, textAlign: 'center' }}>{a.gols}</span>
                  <button className="icon-btn lime" style={{ width: 32, height: 32 }} aria-label="Mais um gol" onClick={(ev) => { tocar('torcida'); estouro(ev.currentTarget); atualizar(a, { gols: a.gols + 1 }) }}>+</button>
                </>
              ) : <span className="muted small">{a.pago ? 'pago · ' : ''}{a.gols} gol{a.gols === 1 ? '' : 's'}</span>}
            </div>
          )
        })}
        {!!espera.length && <>
          <span className="label" style={{ marginTop: 6 }}>Lista de espera</span>
          {espera.map((a, i) => <span key={a.user_id} className="row muted" style={{ fontSize: 14, fontWeight: 600 }}><span className="display" style={{ width: 24 }}>{i + 1}º</span>{primeiro(a.user_id)}</span>)}
        </>}
        {pagos > 0 && <span className="muted small">{pagos} de {titulares.length} pagaram a caixinha</span>}
      </div>

      <div className="card col" style={{ gap: 8 }}>
        <div className="between"><span className="display" style={{ fontSize: 18 }}>ARTILHARIA</span><button className="btn small" style={{ height: 32 }} onClick={compartilhar}><Icon name="share" size={14} />Compartilhar</button></div>
        {rank.slice(0, 6).map((r, i) => (
          <div key={r.user_id} className="row">
            <span className="display" style={{ width: 24, color: i < 3 ? 'var(--lime)' : 'var(--muted)', fontSize: 18 }}>{i + 1}</span>
            <Avatar nome={r.nome} url={r.avatar_url} size={30} />
            <Link to={`/grupo/${g.id}/jogador/${r.user_id}`} className="grow" style={{ fontWeight: 600, fontSize: 14, color: 'inherit' }}>{r.nome.split(' ')[0]}{r.user_id === uid ? ' (você)' : ''}</Link>
            <span className="muted small">{Number(r.craques) ? `craque ${Number(r.craques)}x · ` : ''}{Number(r.presencas)} {Number(r.presencas) === 1 ? 'jogo' : 'jogos'}</span>
            <span className="display" style={{ fontSize: 18, minWidth: 34, textAlign: 'right' }}>{Number(r.gols)}</span>
          </div>
        ))}
      </div>

      {!!historico.length && (
        <div className="card col" style={{ gap: 8 }}>
          <b>Últimas peladas</b>
          {historico.map((h) => (
            <div key={h.data} className="row" style={{ fontSize: 13 }}>
              <span className="avatar display" style={{ width: 42, height: 42, borderRadius: 12, background: 'var(--chip)', fontWeight: 400, fontSize: 13, flexDirection: 'column', lineHeight: 1 }}><span style={{ fontSize: 17 }}>{h.data.slice(8, 10)}</span><span style={{ fontSize: 10 }}>{mesCurto(h.data)}</span></span>
              <span className="col grow" style={{ gap: 1 }}>
                <span style={{ fontWeight: 600 }}>{h.jogadores} jogadores · {h.gols} gols</span>
                <span className="muted" style={{ fontSize: 11 }}>{h.craque ? `Craque: ${primeiro(h.craque)}` : 'Sem craque votado'}{h.artilheiro ? ` · Artilheiro: ${primeiro(h.artilheiro)}` : ''}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      {admin && (
        <div className="card outline col" style={{ gap: 10 }}>
          <button onClick={() => setAjustes(!ajustes)} className="between" style={{ background: 'none', border: 0, padding: 0, color: 'var(--text)', cursor: 'pointer' }}><b>Ajustes da pelada (admin)</b><Icon name={ajustes ? 'close' : 'edit'} size={16} /></button>
          {ajustes && <>
            <div className="grid2">
              <label className="field">VAGAS<input className="input" inputMode="numeric" value={vagas} onChange={(x) => setVagas(x.target.value)} placeholder="Sem limite" /></label>
              <label className="field">CAIXINHA (R$)<input className="input" inputMode="decimal" value={caixinha} onChange={(x) => setCaixinha(x.target.value)} placeholder="0,00" /></label>
            </div>
            <span className="label">Nível dos jogadores (para equilibrar os times)</span>
            {membros.map((m) => (
              <div key={m.user_id} className="between">
                <span style={{ fontSize: 14, fontWeight: 600 }}>{(m.profiles?.nome || '?').split(' ')[0]}</span>
                <span className="row" style={{ gap: 4 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} onClick={() => setNivel(m.user_id, n)} aria-label={`Nível ${n}`} style={{ width: 30, height: 30, borderRadius: 8, border: 0, cursor: 'pointer', fontWeight: 800, fontSize: 12, background: n <= (m.nivel || 3) ? 'var(--lime)' : 'var(--chip)', color: n <= (m.nivel || 3) ? 'var(--bg)' : 'var(--muted)' }}>{n}</button>
                  ))}
                </span>
              </div>
            ))}
            <span className="muted small">O nível só aparece para os admins.</span>
            <button className="btn lime" onClick={salvarAjustes}>Salvar vagas e caixinha</button>
          </>}
        </div>
      )}
    </>
  )
}
