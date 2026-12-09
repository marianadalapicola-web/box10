import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { diaHora } from '../lib/format'
import { tocar } from '../lib/sound'
import { nomeCompeticao } from '../lib/competicoes'
import { cardRanking } from '../lib/cards'
import { compartilharImagem } from '../lib/compartilhar'
import { confete, primeiraVez } from '../lib/efeitos'
import { falta, useAgora } from '../lib/tempo'
import { Icon } from '../components/Icon'
import { Avatar, Esqueleto } from '../components/ui'
import Contador from '../components/Contador'
import type { Group, Match, Prediction } from '../lib/types'

type Rank = { user_id: string; nome: string; avatar_url: string | null; pontos: number; exatos: number; acertos: number }
type PalpiteGalera = Prediction & { profiles: { nome: string; avatar_url: string | null } | null }
const RAPIDOS: [number, number][] = [[1, 0], [2, 1], [2, 0], [1, 1], [0, 0], [0, 1], [1, 2], [0, 2]]

function Stepper({ v, set, nome }: { v: number; set: (n: number) => void; nome: string }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      <button onClick={() => { tocar('clique'); set(Math.max(0, v - 1)) }} aria-label={`Menos um gol para ${nome}`} style={{ width: 40, height: 40, borderRadius: '50%', border: 0, background: 'var(--bg)', color: 'var(--text)', fontSize: 20, fontWeight: 700, cursor: 'pointer' }}>−</button>
      <span key={v} className="display surge" style={{ fontSize: 34, minWidth: 26, textAlign: 'center' }}>{v}</span>
      <button onClick={() => { tocar('clique'); set(Math.min(30, v + 1)) }} aria-label={`Mais um gol para ${nome}`} style={{ width: 40, height: 40, borderRadius: '50%', border: 0, background: 'var(--lime)', color: 'var(--bg)', fontSize: 20, fontWeight: 700, cursor: 'pointer' }}>+</button>
    </div>
  )
}

export default function BolaoView({ g, admin, uid }: { g: Group; admin: boolean; uid: string }) {
  const { toast, refreshProfile, confirmar } = useApp()
  const agora = useAgora(30000)
  const [aba, setAba] = useState<'abertos' | 'resultados' | 'ranking'>('abertos')
  const [rasc, setRasc] = useState<Record<string, { c: number; f: number }>>({})
  const [form, setForm] = useState({ casa: '', fora: '', quando: '', rodada: '1' })
  const [res, setRes] = useState<Record<string, { c: string; f: string }>>({})
  const [novoJogo, setNovoJogo] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null)

  const q = useLoad(async () => {
    const [m, p, r] = await Promise.all([
      supabase.from('matches').select('*').eq('group_id', g.id).order('inicio'),
      supabase.from('predictions').select('*').eq('user_id', uid),
      supabase.rpc('ranking_bolao', { g: g.id }),
    ])
    const jogos = (m.data || []) as Match[]
    const iniciados = jogos.filter((j) => new Date(j.inicio).getTime() <= Date.now()).map((j) => j.id)
    const { data: gal } = iniciados.length ? await supabase.from('predictions').select('*, profiles(nome, avatar_url)').in('match_id', iniciados) : { data: [] }
    return { jogos, meus: (p.data || []) as Prediction[], rank: (r.data || []) as Rank[], galera: (gal || []) as PalpiteGalera[] }
  }, [g.id])

  // comemora placar exato (uma vez por jogo, neste aparelho)
  useEffect(() => {
    if (!q.data) return
    const exatos = q.data.meus.filter((p) => p.pontos === g.pontos_exato && q.data!.jogos.some((j) => j.id === p.match_id))
    const novo = exatos.filter((p) => primeiraVez('exato.' + p.id))
    if (novo.length) {
      const j = q.data.jogos.find((x) => x.id === novo[novo.length - 1].match_id)
      setTimeout(() => { confete(true); tocar('torcida'); toast(`Placar exato em ${j?.casa} x ${j?.fora}! +50 XP`) }, 300)
    }
  }, [q.data, g.pontos_exato, toast])

  if (!q.data) return <Esqueleto linhas={3} altura={150} />
  const { jogos, meus, rank, galera } = q.data
  const abertos = jogos.filter((j) => new Date(j.inicio).getTime() > agora)
  const fechados = jogos.filter((j) => new Date(j.inicio).getTime() <= agora).reverse()
  const meu = (mid: string) => meus.find((p) => p.match_id === mid)
  const eu = rank.find((r) => r.user_id === uid)
  const minhaPos = rank.findIndex((r) => r.user_id === uid) + 1
  const lider = rank[0]
  const feitos = abertos.filter((j) => meu(j.id)).length

  // estatísticas pessoais
  const comResultado = fechados.filter((j) => j.gols_casa != null && meu(j.id))
  const acertos = comResultado.filter((j) => (meu(j.id)?.pontos || 0) > 0).length
  const aproveitamento = comResultado.length ? Math.round((acertos / comResultado.length) * 100) : 0
  let sequencia = 0
  for (const j of comResultado) { if ((meu(j.id)?.pontos || 0) > 0) sequencia++; else break }

  const palpitar = async (j: Match) => {
    const r = rasc[j.id] || { c: meu(j.id)?.gols_casa ?? 0, f: meu(j.id)?.gols_fora ?? 0 }
    const p = meu(j.id)
    const { error } = p
      ? await supabase.from('predictions').update({ gols_casa: r.c, gols_fora: r.f }).eq('id', p.id)
      : await supabase.from('predictions').insert({ match_id: j.id, user_id: uid, gols_casa: r.c, gols_fora: r.f })
    if (error) return toast(errMsg(error), true)
    tocar('apito')
    if (!p) confete(false)
    toast(p ? 'Palpite atualizado' : 'Palpite enviado · +10 XP')
    q.reload(); refreshProfile()
  }
  const addJogo = async () => {
    if (!form.casa.trim() || !form.fora.trim() || !form.quando) return toast('Preencha os times e a data', true)
    const { error } = await supabase.from('matches').insert({ group_id: g.id, casa: form.casa.trim(), fora: form.fora.trim(), inicio: new Date(form.quando).toISOString(), rodada: parseInt(form.rodada) || 1 })
    if (error) return toast(errMsg(error), true)
    setForm({ casa: '', fora: '', quando: '', rodada: form.rodada }); setNovoJogo(false); q.reload()
  }
  const lancar = async (j: Match) => {
    const r = res[j.id]
    if (!r || r.c === '' || r.f === '') return
    const { error } = await supabase.from('matches').update({ gols_casa: parseInt(r.c), gols_fora: parseInt(r.f) }).eq('id', j.id)
    if (error) return toast(errMsg(error), true)
    tocar('torcida'); toast('Resultado lançado. Pontos calculados!'); q.reload(); refreshProfile()
  }
  const apagarJogo = async (j: Match) => { if (await confirmar({ titulo: `Apagar ${j.casa} x ${j.fora}?`, texto: 'Os palpites desse jogo também serão apagados.', sim: 'Apagar', perigo: true })) { await supabase.from('matches').delete().eq('id', j.id); q.reload() } }
  const compartilhar = async () => {
    try {
      const img = await cardRanking({ etiqueta: `BOLÃO · ${(g.campeonato || 'RANKING').toUpperCase()}`, titulo: g.nome, sub: 'Ranking', linhas: rank.slice(0, 6).map((r, i) => ({ pos: i + 1, nome: r.nome, valor: `${Number(r.pontos)} PTS`, eu: r.user_id === uid })) })
      await compartilharImagem(img, 'box10-ranking', `Ranking do ${g.nome} no Box 10`)
    } catch (e) { toast(errMsg(e), true) }
  }

  // agrupa os jogos abertos por dia
  const porDia = new Map<string, Match[]>()
  abertos.forEach((j) => {
    const k = new Date(j.inicio).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    porDia.set(k, [...(porDia.get(k) || []), j])
  })

  const pontosBadge = (p?: Prediction) => {
    if (!p || p.pontos == null) return null
    const exato = p.pontos === g.pontos_exato
    return <span className="status" style={{ height: 26, minWidth: 0, fontSize: 11, padding: '0 10px', background: exato ? 'var(--lime)' : p.pontos > 0 ? 'var(--text)' : 'var(--chip)', color: p.pontos > 0 ? 'var(--bg)' : 'var(--muted)' }}>{exato ? 'EXATO ' : ''}+{p.pontos}</span>
  }
  const seg = (k: typeof aba, nome: string, n?: number) => (
    <button className={'display' + (aba === k ? ' on' : '')} onClick={() => { tocar('clique'); setAba(k) }} style={{ fontSize: 15, fontWeight: 400 }}>{nome}{n != null ? ` · ${n}` : ''}</button>
  )

  return (
    <>
      {g.auto_comp && <div className="card tight row" style={{ gap: 10, background: 'var(--card-2)', border: '1px solid var(--line)' }}><span className="icon-btn lime" style={{ width: 36, height: 36 }}><Icon name="rotate24" size={16} /></span><span className="col" style={{ gap: 1 }}><b style={{ fontSize: 13 }}>Jogos automáticos · {nomeCompeticao(g.auto_comp)}</b><span className="muted" style={{ fontSize: 11 }}>Jogos e placares entram sozinhos, algumas vezes por dia</span></span></div>}

      <div className="card col" style={{ gap: 12 }}>
        <div className="between"><span className="label">Seu desempenho</span><Link to={`/grupo/${g.id}/tabela`} style={{ fontSize: 12, fontWeight: 800 }}>TABELA ↗</Link></div>
        <div className="grid3" style={{ gap: 6 }}>
          <div className="col" style={{ gap: 2 }}><span className="display lime" style={{ fontSize: 34 }}>{minhaPos ? <><Contador valor={minhaPos} />º</> : '—'}</span><span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>de {rank.length} no grupo</span></div>
          <div className="col" style={{ gap: 2 }}><span className="display" style={{ fontSize: 34 }}><Contador valor={Number(eu?.pontos || 0)} /></span><span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>pontos</span></div>
          <div className="col" style={{ gap: 2 }}><span className="display" style={{ fontSize: 34 }}><Contador valor={aproveitamento} />%</span><span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>aproveitamento</span></div>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="chip" style={{ cursor: 'default', height: 30 }}>{Number(eu?.exatos || 0)} placar{Number(eu?.exatos || 0) === 1 ? '' : 'es'} exato{Number(eu?.exatos || 0) === 1 ? '' : 's'}</span>
          <span className="chip" style={{ cursor: 'default', height: 30 }}>{acertos} de {comResultado.length} acerto{comResultado.length === 1 ? '' : 's'}</span>
          {sequencia >= 2 && <span className="chip lime" style={{ cursor: 'default', height: 30 }}>Sequência de {sequencia} acertos</span>}
          {lider && eu && lider.user_id !== uid && <span className="chip" style={{ cursor: 'default', height: 30 }}>{Number(lider.pontos) - Number(eu.pontos)} pts do líder</span>}
        </div>
      </div>

      <div className="seg">{seg('abertos', 'ABERTOS', abertos.length)}{seg('resultados', 'RESULTADOS', fechados.length)}{seg('ranking', 'RANKING')}</div>

      {aba === 'abertos' && <>
        {!!abertos.length && (
          <div className="col" style={{ gap: 6 }}>
            <div className="between small" style={{ fontWeight: 700 }}><span>{feitos} de {abertos.length} palpites feitos</span><span className="lime">+{(abertos.length - feitos) * 10} XP disponíveis</span></div>
            <div className="bar" style={{ height: 8 }}><span style={{ width: `${(feitos / abertos.length) * 100}%` }} /></div>
          </div>
        )}
        {!abertos.length && <div className="empty">{admin ? 'Nenhum jogo aberto. Cadastre os próximos jogos para a turma palpitar.' : 'Nenhum jogo aberto agora. Os próximos aparecem aqui.'}</div>}
        {[...porDia.entries()].map(([dia, lista]) => (
          <div key={dia} className="col" style={{ gap: 10 }}>
            <span className="label" style={{ textTransform: 'capitalize', letterSpacing: 0.5 }}>{dia}</span>
            {lista.map((j) => {
              const p = meu(j.id)
              const r = rasc[j.id] || { c: p?.gols_casa ?? 0, f: p?.gols_fora ?? 0 }
              const mudou = !p || p.gols_casa !== r.c || p.gols_fora !== r.f
              const fecha = falta(new Date(j.inicio).getTime(), agora)
              const urgente = new Date(j.inicio).getTime() - agora < 3 * 3600000
              return (
                <div key={j.id} className="card light col" style={{ gap: 10, padding: 14, borderRadius: 22 }}>
                  <div className="between">
                    <span className="display" style={{ fontSize: 16 }}>RODADA {j.rodada} · {diaHora(j.inicio).split(' · ')[1]}</span>
                    <span className="row" style={{ gap: 4 }}>
                      {fecha && <span style={{ fontSize: 11, fontWeight: 800, color: urgente && !p ? '#b42318' : '#4a4a4f' }}>{urgente && !p ? 'FECHA EM ' : 'fecha em '}{fecha}</span>}
                      {admin && <button className="icon-btn" style={{ width: 30, height: 30, background: 'transparent', color: '#6a6a70' }} aria-label="Apagar jogo" onClick={() => apagarJogo(j)}><Icon name="trash" size={15} /></button>}
                    </span>
                  </div>
                  <div className="grid2">
                    {[{ t: j.casa, v: r.c, k: 'c' as const }, { t: j.fora, v: r.f, k: 'f' as const }].map((x) => (
                      <div key={x.k} className="col" style={{ background: '#fff', borderRadius: 16, padding: '10px 6px', alignItems: 'center', gap: 6 }}>
                        <span className="display" style={{ fontSize: 17, textAlign: 'center', lineHeight: 1.05 }}>{x.t.toUpperCase()}</span>
                        <Stepper v={x.v} nome={x.t} set={(n) => setRasc({ ...rasc, [j.id]: { ...r, [x.k]: n } })} />
                      </div>
                    ))}
                  </div>
                  <div className="row" style={{ gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
                    {RAPIDOS.map(([c, f]) => (
                      <button key={`${c}${f}`} onClick={() => { tocar('clique'); setRasc({ ...rasc, [j.id]: { c, f } }) }} style={{ flexShrink: 0, height: 30, padding: '0 10px', borderRadius: 15, border: 0, cursor: 'pointer', fontWeight: 800, fontSize: 12, background: r.c === c && r.f === f ? 'var(--bg)' : '#dcdcd6', color: r.c === c && r.f === f ? 'var(--lime)' : '#3a3a3e' }}>{c} x {f}</button>
                    ))}
                  </div>
                  <button className="btn display" onClick={() => palpitar(j)} disabled={!mudou} style={{ height: 46, background: mudou ? 'var(--lime)' : 'var(--bg)', color: mudou ? 'var(--bg)' : 'var(--lime)' }}>{p ? (mudou ? 'ATUALIZAR PALPITE ↗' : `PALPITE ENVIADO · ${p.gols_casa} x ${p.gols_fora} ✓`) : 'CONFIRMAR PALPITE ↗'}</button>
                </div>
              )
            })}
          </div>
        ))}
        {admin && (novoJogo ? (
          <div className="card col" style={{ gap: 10 }}>
            <b>Novo jogo</b>
            <div className="grid2">
              <input className="input" placeholder="Mandante" value={form.casa} onChange={(e) => setForm({ ...form, casa: e.target.value })} aria-label="Mandante" />
              <input className="input" placeholder="Visitante" value={form.fora} onChange={(e) => setForm({ ...form, fora: e.target.value })} aria-label="Visitante" />
            </div>
            <div className="row">
              <label className="field grow">DATA E HORA<input className="input" type="datetime-local" value={form.quando} onChange={(e) => setForm({ ...form, quando: e.target.value })} /></label>
              <label className="field" style={{ width: 90 }}>RODADA<input className="input" inputMode="numeric" value={form.rodada} onChange={(e) => setForm({ ...form, rodada: e.target.value })} /></label>
            </div>
            <div className="row"><button className="btn" style={{ flex: 1 }} onClick={() => setNovoJogo(false)}>Cancelar</button><button className="btn lime" style={{ flex: 2 }} onClick={addJogo}>Adicionar jogo</button></div>
          </div>
        ) : <button className="btn outline block" onClick={() => setNovoJogo(true)}><Icon name="plus" size={18} />Cadastrar jogo</button>)}
      </>}

      {aba === 'resultados' && <>
        {!fechados.length && <div className="empty">Os jogos que já começaram aparecem aqui, com o placar e os palpites da galera.</div>}
        {fechados.map((j) => {
          const p = meu(j.id)
          const temRes = j.gols_casa != null && j.gols_fora != null
          const aoVivo = !temRes && agora - new Date(j.inicio).getTime() < 2.5 * 3600000
          const r = res[j.id] || { c: '', f: '' }
          const deles = galera.filter((x) => x.match_id === j.id)
          const casa = deles.filter((x) => x.gols_casa > x.gols_fora).length
          const emp = deles.filter((x) => x.gols_casa === x.gols_fora).length
          const fora = deles.length - casa - emp
          const pct = (n: number) => (deles.length ? Math.round((n / deles.length) * 100) : 0)
          const expandido = aberto === j.id
          return (
            <div key={j.id} className="card tight col" style={{ gap: 10 }}>
              <div className="between small"><span className="muted" style={{ fontWeight: 700 }}>Rodada {j.rodada} · {diaHora(j.inicio)}</span>{aoVivo ? <span className="ao-vivo" style={{ fontSize: 11, fontWeight: 800, color: 'var(--danger)' }}>AO VIVO</span> : pontosBadge(p)}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 8 }}>
                <span className="display" style={{ fontSize: 18 }}>{j.casa.toUpperCase()}</span>
                <span className="display lime" style={{ fontSize: 26, textAlign: 'center', minWidth: 70 }}>{temRes ? `${j.gols_casa} x ${j.gols_fora}` : 'x'}</span>
                <span className="display" style={{ fontSize: 18, textAlign: 'right' }}>{j.fora.toUpperCase()}</span>
              </div>
              <span className="muted small center">{p ? `Seu palpite: ${p.gols_casa} x ${p.gols_fora}` : 'Você não palpitou'}{!temRes && !aoVivo ? ' · aguardando resultado' : ''}</span>
              {!!deles.length && (
                <>
                  <div className="col" style={{ gap: 4 }}>
                    <div className="row" style={{ height: 8, borderRadius: 4, overflow: 'hidden', gap: 2 }}>
                      <span style={{ width: `${pct(casa)}%`, background: 'var(--lime)' }} /><span style={{ width: `${pct(emp)}%`, background: '#6e6e73' }} /><span style={{ width: `${pct(fora)}%`, background: 'var(--text)' }} />
                    </div>
                    <div className="between" style={{ fontSize: 11, fontWeight: 700 }}><span className="lime">{pct(casa)}% {j.casa}</span><span className="muted">{pct(emp)}% empate</span><span>{pct(fora)}% {j.fora}</span></div>
                  </div>
                  <button className="btn small" onClick={() => setAberto(expandido ? null : j.id)}>{expandido ? 'Esconder palpites' : `Ver palpites da galera (${deles.length})`}</button>
                  {expandido && deles.sort((a, b) => (b.pontos ?? -1) - (a.pontos ?? -1)).map((x) => (
                    <div key={x.id} className="row surge">
                      <Avatar nome={x.profiles?.nome || '?'} url={x.profiles?.avatar_url} size={28} />
                      <span className="grow" style={{ fontSize: 13, fontWeight: 600 }}>{(x.profiles?.nome || '?').split(' ')[0]}{x.user_id === uid ? ' (você)' : ''}</span>
                      <span className="display" style={{ fontSize: 16 }}>{x.gols_casa} x {x.gols_fora}</span>
                      {pontosBadge(x)}
                    </div>
                  ))}
                </>
              )}
              {admin && (
                <div className="row" style={{ gap: 6 }}>
                  <input className="input" inputMode="numeric" aria-label={`Gols ${j.casa}`} placeholder={j.gols_casa != null ? String(j.gols_casa) : 'Gols'} value={r.c} onChange={(e) => setRes({ ...res, [j.id]: { ...r, c: e.target.value.replace(/\D/g, '') } })} style={{ height: 42, textAlign: 'center' }} />
                  <input className="input" inputMode="numeric" aria-label={`Gols ${j.fora}`} placeholder={j.gols_fora != null ? String(j.gols_fora) : 'Gols'} value={r.f} onChange={(e) => setRes({ ...res, [j.id]: { ...r, f: e.target.value.replace(/\D/g, '') } })} style={{ height: 42, textAlign: 'center' }} />
                  <button className="btn lime small" style={{ height: 42 }} onClick={() => lancar(j)}>{temRes ? 'Corrigir' : 'Lançar'}</button>
                </div>
              )}
            </div>
          )
        })}
      </>}

      {aba === 'ranking' && (
        <div className="card col" style={{ gap: 14 }}>
          <div className="between"><span className="display" style={{ fontSize: 20 }}>RANKING</span><button className="btn small" style={{ height: 32 }} onClick={compartilhar}><Icon name="share" size={14} />Compartilhar</button></div>
          <span className="muted small" style={{ fontWeight: 700, marginTop: -8 }}>{g.pontos_exato} pts placar exato · {g.pontos_vencedor} pts vencedor</span>
          {rank.length >= 2 && (
            <div className="row colunas" style={{ alignItems: 'flex-end', justifyContent: 'center', gap: 10, height: 190 }}>
              {[1, 0, 2].filter((i) => rank[i]).map((i) => {
                const r = rank[i]
                const alt = i === 0 ? 120 : i === 1 ? 90 : 66
                return (
                  <div key={r.user_id} className="col" style={{ alignItems: 'center', gap: 6, width: 96 }}>
                    <Avatar nome={r.nome} url={r.avatar_url} size={i === 0 ? 54 : 44} bg={i === 0 ? 'var(--lime)' : 'var(--chip)'} fg={i === 0 ? 'var(--bg)' : 'var(--text)'} />
                    <span style={{ fontSize: 12, fontWeight: 700, maxWidth: 96, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.nome.split(' ')[0]}</span>
                    <div className="col" style={{ width: '100%', height: alt, borderRadius: '14px 14px 0 0', background: i === 0 ? 'var(--lime)' : i === 1 ? 'var(--text)' : '#4a4a4f', color: i === 2 ? 'var(--text)' : 'var(--bg)', alignItems: 'center', justifyContent: 'center', gap: 0, animationDelay: `${i * 0.1}s` }}>
                      <span className="display" style={{ fontSize: 30 }}>{i + 1}º</span>
                      <span style={{ fontSize: 11, fontWeight: 800 }}>{Number(r.pontos)} pts</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {rank.map((r, i) => (
            <div key={r.user_id} className="row" style={{ background: r.user_id === uid ? 'var(--text)' : 'transparent', color: r.user_id === uid ? 'var(--bg)' : 'var(--text)', borderRadius: 14, padding: '6px 8px' }}>
              <span className="display" style={{ width: 28, fontSize: 18, color: r.user_id === uid ? 'var(--bg)' : i < 3 ? 'var(--lime)' : 'var(--muted)' }}>{i + 1}</span>
              <Avatar nome={r.nome} url={r.avatar_url} size={32} />
              <span className="col grow" style={{ gap: 0 }}><span style={{ fontWeight: 700, fontSize: 14 }}>{r.nome}{r.user_id === uid ? ' (você)' : ''}</span><span style={{ fontSize: 11, opacity: 0.7 }}>{Number(r.exatos)} exato{Number(r.exatos) === 1 ? '' : 's'} · {Number(r.acertos)} acerto{Number(r.acertos) === 1 ? '' : 's'}</span></span>
              <span className="display" style={{ fontSize: 20 }}>{Number(r.pontos)}</span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
