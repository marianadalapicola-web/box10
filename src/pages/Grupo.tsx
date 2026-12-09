import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useApp } from '../lib/app'
import { CONFIG, linkPublico, nativo } from '../lib/config'
import { useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { diaHora } from '../lib/format'
import { nomeCompeticao } from '../lib/competicoes'
import { cardRanking } from '../lib/cards'
import { compartilharImagem } from '../lib/compartilhar'
import PeladaView from './PeladaView'
import Resenha from '../components/Resenha'
import { tocar } from '../lib/sound'
import { Icon, Shield } from '../components/Icon'
import { Avatar, Loading } from '../components/ui'
import type { Group, Match, Member, Prediction } from '../lib/types'

type Rank = { user_id: string; nome: string; avatar_url: string | null; pontos?: number; exatos?: number; acertos?: number; gols?: number; presencas?: number }

export default function Grupo() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { session, toast, confirmar } = useApp()
  const uid = session!.user.id
  const nav = useNavigate()

  const q = useLoad(async () => {
    const { data: g, error } = await supabase.from('groups').select('*').eq('id', id!).maybeSingle()
    if (error) throw error
    if (!g) return null
    const { data: ms } = await supabase.from('group_members').select('group_id, user_id, papel, nivel, profiles(*)').eq('group_id', id!)
    return { g: g as Group, membros: (ms || []) as unknown as Member[] }
  }, [id])

  if (q.loading) return <Loading />
  if (!q.data) return <div className="screen"><p className="muted">Grupo não encontrado ou você não faz parte dele.</p><Link to="/futebol" className="btn lime">Voltar</Link></div>

  const { g, membros } = q.data
  const admin = membros.some((m) => m.user_id === uid && m.papel === 'admin')
  const link = linkPublico(`/g/${g.codigo}`)

  const compartilhar = async () => {
    const texto = `Bora pro ${g.tipo === 'bolao' ? 'bolão' : 'pelada'} "${g.nome}" no Box 10!` +
      (CONFIG.apkUrl ? `\n\n1) Baixe o app (Android): ${CONFIG.apkUrl}` : '') +
      (link ? `\n${CONFIG.apkUrl ? '2) ' : ''}Entre no grupo: ${link}` : '') +
      `\n\nOu, dentro do app, em Futebol, digite o código: ${g.codigo}`
    if (navigator.share) { try { await navigator.share({ title: 'Box 10', text: texto }); return } catch { return } }
    const wa = `https://wa.me/?text=${encodeURIComponent(texto)}`
    if (nativo) window.location.href = wa
    else window.open(wa, '_blank')
  }
  const copiar = async () => { try { await navigator.clipboard.writeText(link || g.codigo); toast(link ? 'Link copiado' : 'Código copiado') } catch { toast(link || g.codigo) } }
  const sair = async () => {
    const unico = admin && membros.filter((m) => m.papel === 'admin').length === 1
    if (!(await confirmar(unico ? { titulo: 'Apagar o grupo?', texto: 'Você é o único admin. O grupo some para todos, com jogos, palpites e peladas.', sim: 'Apagar', perigo: true } : { titulo: 'Sair deste grupo?', sim: 'Sair', perigo: true }))) return
    const r = admin && membros.filter((m) => m.papel === 'admin').length === 1
      ? await supabase.from('groups').delete().eq('id', g.id)
      : await supabase.from('group_members').delete().eq('group_id', g.id).eq('user_id', uid)
    if (r.error) return toast(errMsg(r.error), true)
    nav('/futebol', { replace: true })
  }

  return (
    <div className="screen flush">
      <div className="dots-lime" style={{ background: 'var(--card-2)', padding: 'calc(var(--sat) + 18px) 16px 18px', position: 'relative', clipPath: 'polygon(0 0, 100% 0, 100% 100%, 12% 100%, 0 88%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <button className="icon-btn ghost" style={{ position: 'absolute', left: 16, top: 'calc(var(--sat) + 18px)' }} aria-label="Voltar" onClick={() => nav('/futebol')}><Icon name="arrowLeft" size={18} /></button>
        <span className="avatar" style={{ width: 56, height: 56, background: 'var(--text)', border: '3px solid var(--lime)' }}><Shield fill="var(--bg)" stripe="var(--lime)" size={26} /></span>
        <h1 className="display center" style={{ fontSize: 38 }}>{g.nome.toUpperCase()}</h1>
        <span className="display lime row" style={{ fontSize: 18, gap: 6 }}><Icon name="people" size={18} />{membros.length} {g.tipo === 'bolao' ? (membros.length === 1 ? 'PALPITEIRO' : 'PALPITEIROS') : membros.length === 1 ? 'JOGADOR' : 'JOGADORES'}</span>
      </div>

      <div className="pad" style={{ paddingTop: 12 }}>
        {(params.get('novo') || membros.length < 2) && (
          <div className="card col" style={{ gap: 10 }}>
            <div className="between"><span className="label">Convite · código {g.codigo}</span><button className="btn small" style={{ height: 30 }} onClick={copiar}><Icon name="copy" size={14} />Copiar</button></div>
            <span style={{ fontSize: 14, fontWeight: 600, wordBreak: 'break-all' }}>{link || `Código: ${g.codigo}`}</span>
            <button className="btn outline display block" style={{ height: 46, fontSize: 16 }} onClick={compartilhar}>CONVIDAR PELO WHATSAPP ↗</button>
          </div>
        )}

        {g.tipo === 'bolao' ? <Bolao g={g} admin={admin} uid={uid} /> : <PeladaView g={g} admin={admin} uid={uid} membros={membros} recarregar={q.reload} />}

        <Resenha groupId={g.id} uid={uid} admin={admin} membros={membros} />

        <div className="card col" style={{ gap: 10 }}>
          <div className="between"><b>Membros</b><button className="btn small" style={{ height: 30 }} onClick={compartilhar}><Icon name="share" size={14} />Convidar</button></div>
          {membros.map((m) => (
            <Link key={m.user_id} to={m.user_id === uid ? '/garagem' : `/amigo/${m.user_id}`} className="row" style={{ color: 'var(--text)' }}>
              <Avatar nome={m.profiles?.nome || '?'} url={m.profiles?.avatar_url} size={36} />
              <span className="grow" style={{ fontWeight: 600 }}>{m.profiles?.nome}{m.user_id === uid ? ' (você)' : ''}</span>
              {m.papel === 'admin' && <span className="chip lime" style={{ height: 24, fontSize: 11, cursor: 'default' }}>ADMIN</span>}
              <span className="muted small">garagem ↗</span>
            </Link>
          ))}
          <button className="btn small" style={{ color: 'var(--danger)', alignSelf: 'flex-start' }} onClick={sair}>{admin && membros.filter((m) => m.papel === 'admin').length === 1 ? 'Apagar grupo' : 'Sair do grupo'}</button>
        </div>
      </div>
    </div>
  )
}

/* ============================== BOLÃO ============================== */

function Stepper({ v, set, off }: { v: number; set: (n: number) => void; off?: boolean }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      <button disabled={off} onClick={() => set(Math.max(0, v - 1))} aria-label="Menos um gol" style={{ width: 40, height: 40, borderRadius: '50%', border: 0, background: 'var(--bg)', color: 'var(--text)', fontSize: 20, fontWeight: 700, cursor: 'pointer' }}>−</button>
      <span className="display" style={{ fontSize: 34, minWidth: 26, textAlign: 'center' }}>{v}</span>
      <button disabled={off} onClick={() => set(Math.min(30, v + 1))} aria-label="Mais um gol" style={{ width: 40, height: 40, borderRadius: '50%', border: 0, background: 'var(--lime)', color: 'var(--bg)', fontSize: 20, fontWeight: 700, cursor: 'pointer' }}>+</button>
    </div>
  )
}

function Bolao({ g, admin, uid }: { g: Group; admin: boolean; uid: string }) {
  const { toast, refreshProfile, confirmar } = useApp()
  const [rasc, setRasc] = useState<Record<string, { c: number; f: number }>>({})
  const [form, setForm] = useState({ casa: '', fora: '', quando: '', rodada: '1' })
  const [res, setRes] = useState<Record<string, { c: string; f: string }>>({})
  const [novoJogo, setNovoJogo] = useState(false)

  const q = useLoad(async () => {
    const [m, p, r] = await Promise.all([
      supabase.from('matches').select('*').eq('group_id', g.id).order('inicio'),
      supabase.from('predictions').select('*').eq('user_id', uid),
      supabase.rpc('ranking_bolao', { g: g.id }),
    ])
    return { jogos: (m.data || []) as Match[], meus: (p.data || []) as Prediction[], rank: (r.data || []) as Rank[] }
  }, [g.id])

  if (!q.data) return <Loading />
  const agora = Date.now()
  const abertos = q.data.jogos.filter((j) => new Date(j.inicio).getTime() > agora)
  const fechados = q.data.jogos.filter((j) => new Date(j.inicio).getTime() <= agora).reverse()
  const meu = (mid: string) => q.data!.meus.find((p) => p.match_id === mid)
  const rank = q.data.rank
  const eu = rank.find((r) => r.user_id === uid)
  const lider = rank[0]

  const palpitar = async (j: Match) => {
    const r = rasc[j.id] || { c: meu(j.id)?.gols_casa ?? 0, f: meu(j.id)?.gols_fora ?? 0 }
    const p = meu(j.id)
    const { error } = p
      ? await supabase.from('predictions').update({ gols_casa: r.c, gols_fora: r.f }).eq('id', p.id)
      : await supabase.from('predictions').insert({ match_id: j.id, user_id: uid, gols_casa: r.c, gols_fora: r.f })
    if (error) return toast(errMsg(error), true)
    tocar('apito'); toast(p ? 'Palpite atualizado' : 'Palpite enviado · +10 XP')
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

  return (
    <>
      {g.auto_comp && <div className="card tight row" style={{ gap: 10, background: 'var(--card-2)', border: '1px solid var(--line)' }}><span className="icon-btn lime" style={{ width: 36, height: 36 }}><Icon name="rotate24" size={16} /></span><span className="col" style={{ gap: 1 }}><b style={{ fontSize: 13 }}>Jogos automáticos · {nomeCompeticao(g.auto_comp)}</b><span className="muted" style={{ fontSize: 11 }}>Jogos e placares entram sozinhos, algumas vezes por dia</span></span></div>}
      <div className="between">
        <span className="display" style={{ fontSize: 22 }}>PALPITES</span>
        <Link to={`/grupo/${g.id}/tabela`} style={{ fontSize: 12, fontWeight: 800, padding: '10px 0' }}>TABELA ↗</Link>
      </div>
      {!abertos.length && <div className="empty">{admin ? 'Cadastre os próximos jogos para a turma palpitar.' : 'Nenhum jogo aberto. O admin cadastra os próximos jogos.'}</div>}
      {abertos.map((j) => {
        const p = meu(j.id)
        const r = rasc[j.id] || { c: p?.gols_casa ?? 0, f: p?.gols_fora ?? 0 }
        const mudou = !p || p.gols_casa !== r.c || p.gols_fora !== r.f
        return (
          <div key={j.id} className="card light col" style={{ gap: 10, padding: 14, borderRadius: 22 }}>
            <div className="between"><span className="display" style={{ fontSize: 17 }}>RODADA {j.rodada} · {diaHora(j.inicio)}</span>{admin && <button className="icon-btn" style={{ width: 32, height: 32, background: 'transparent', color: '#6a6a70' }} aria-label="Apagar jogo" onClick={() => apagarJogo(j)}><Icon name="trash" size={16} /></button>}</div>
            <div className="grid2">
              {[{ t: j.casa, v: r.c, k: 'c' as const }, { t: j.fora, v: r.f, k: 'f' as const }].map((x) => (
                <div key={x.k} className="col" style={{ background: '#fff', borderRadius: 16, padding: '10px 6px', alignItems: 'center', gap: 6 }}>
                  <span className="display" style={{ fontSize: 17, textAlign: 'center' }}>{x.t.toUpperCase()}</span>
                  <Stepper v={x.v} set={(n) => setRasc({ ...rasc, [j.id]: { ...r, [x.k]: n } })} />
                </div>
              ))}
            </div>
            <button className="btn display" onClick={() => palpitar(j)} disabled={!mudou} style={{ height: 46, background: mudou ? 'var(--lime)' : 'var(--bg)', color: mudou ? 'var(--bg)' : 'var(--lime)' }}>{p ? (mudou ? 'ATUALIZAR PALPITE ↗' : 'PALPITE ENVIADO ✓') : 'CONFIRMAR PALPITE ↗'}</button>
          </div>
        )
      })}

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

      <div className="card col" style={{ gap: 12 }}>
        <div className="between"><span className="display" style={{ fontSize: 18 }}>TOP 5 DO GRUPO</span><button className="btn small" style={{ height: 32 }} onClick={compartilhar}><Icon name="share" size={14} />Compartilhar</button></div>
        <span className="muted small" style={{ fontWeight: 700, marginTop: -6 }}>{g.pontos_exato} pts placar exato · {g.pontos_vencedor} pts vencedor</span>
        <div className="between">
          {rank.slice(0, 5).map((r, i) => (
            <span key={r.user_id} className="col" style={{ alignItems: 'center', gap: 4 }}>
              <Avatar nome={r.nome} url={r.avatar_url} size={46} bg={i === 0 ? 'var(--text)' : i < 3 ? 'var(--lime)' : '#4a4a4f'} fg={i < 3 ? 'var(--bg)' : 'var(--text)'} />
              <span style={{ width: 22, height: 22, marginTop: -14, borderRadius: '50%', background: 'var(--bg)', border: '2px solid var(--lime)', color: 'var(--lime)', fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
              <span style={{ fontSize: 11, fontWeight: 700 }}>{Number(r.pontos)} pts</span>
            </span>
          ))}
        </div>
        {eu && lider && eu.user_id !== lider.user_id && [['PONTOS', Number(eu.pontos), Number(lider.pontos)], ['PLACAR EXATO', Number(eu.exatos), Number(lider.exatos)]].map(([n, a, b]) => (
          <div key={n as string} className="col" style={{ gap: 4 }}>
            <div className="between" style={{ fontSize: 12, fontWeight: 700 }}><span className="lime">{a} · você</span><span className="muted" style={{ letterSpacing: 1 }}>{n}</span><span>líder · {b}</span></div>
            <div className="row" style={{ gap: 4, height: 6 }}><span style={{ width: `${((a as number) + (b as number)) ? ((a as number) / ((a as number) + (b as number))) * 100 : 50}%`, height: 6, borderRadius: 3, background: 'var(--lime)' }} /><span style={{ flex: 1, height: 6, borderRadius: 3, background: '#4a4a4f' }} /></div>
          </div>
        ))}
        {eu && lider && eu.user_id === lider.user_id && Number(eu.pontos) > 0 && <span className="lime" style={{ fontWeight: 700, fontSize: 13 }}>Você é o líder do bolão!</span>}
      </div>

      {!!fechados.length && <span className="display" style={{ fontSize: 22 }}>RESULTADOS</span>}
      {fechados.map((j) => {
        const p = meu(j.id)
        const temRes = j.gols_casa != null && j.gols_fora != null
        const r = res[j.id] || { c: '', f: '' }
        return (
          <div key={j.id} className="card tight col" style={{ gap: 8 }}>
            <div className="between">
              <span className="display" style={{ fontSize: 17 }}>{j.casa.toUpperCase()}</span>
              <span className="display lime" style={{ fontSize: 20 }}>{temRes ? `${j.gols_casa} x ${j.gols_fora}` : 'x'}</span>
              <span className="display" style={{ fontSize: 17 }}>{j.fora.toUpperCase()}</span>
            </div>
            <span className="muted small center">{p ? `Seu palpite: ${p.gols_casa} x ${p.gols_fora}${p.pontos != null ? ` · ${p.pontos} pts` : ''}` : 'Você não palpitou'}{!temRes ? ' · aguardando resultado' : ''}</span>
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
    </>
  )
}
