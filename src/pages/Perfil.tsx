import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { nivel, COMO_GANHAR } from '../lib/xp'
import { int } from '../lib/format'
import { setSom, tocar } from '../lib/sound'
import { prepararFotoPerfil } from '../lib/imagem'
import { cardNivel } from '../lib/cards'
import Contador from '../components/Contador'
import { compartilharImagem } from '../lib/compartilhar'
import { Icon } from '../components/Icon'
import { Avatar, Switch, Ticks } from '../components/ui'
import type { Group, Profile } from '../lib/types'
import { FUTEBOL, GARAGEM, NOME_APP } from '../lib/qual'


const MOTIVO: Record<string, { nome: string; icon: string }> = {
  palpite: { nome: 'Palpite enviado', icon: 'trophy' },
  placar_exato: { nome: 'Placar exato!', icon: 'trophy' },
  abastecimento: { nome: 'Abastecimento registrado', icon: 'fuel' },
  manutencao: { nome: 'Manutenção em dia', icon: 'wrench' },
  presenca: { nome: 'Presença na pelada', icon: 'ball' },
}

export default function Perfil() {
  const { profile, session, refreshProfile, toast } = useApp()
  const uid = session!.user.id
  const n = nivel(profile?.xp || 0)
  const [editando, setEditando] = useState(false)
  const [nome, setNome] = useState(profile?.nome || '')
  const [enviando, setEnviando] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)

  const trocarFoto = async (f: File | undefined) => {
    if (!f) return
    setEnviando(true)
    try {
      const blob = await prepararFotoPerfil(f)
      const path = `${uid}/perfil/${crypto.randomUUID()}.jpg`
      const { error } = await supabase.storage.from('fotos').upload(path, blob, { contentType: 'image/jpeg' })
      if (error) throw error
      const antiga = profile?.avatar_url
      const { error: e2 } = await supabase.from('profiles').update({ avatar_url: path }).eq('id', uid)
      if (e2) throw e2
      if (antiga && !/^https?:/.test(antiga)) await supabase.storage.from('fotos').remove([antiga])
      await refreshProfile()
      toast('Foto de perfil atualizada')
    } catch (e) {
      toast(errMsg(e), true)
    } finally {
      setEnviando(false)
      if (arquivo.current) arquivo.current.value = ''
    }
  }
  const tirarFoto = async () => {
    const antiga = profile?.avatar_url
    await supabase.from('profiles').update({ avatar_url: null }).eq('id', uid)
    if (antiga && !/^https?:/.test(antiga)) await supabase.storage.from('fotos').remove([antiga])
    await refreshProfile()
  }

  const ranks = useLoad(async () => {
    const { data: ms } = await supabase.from('group_members').select('groups(*)').eq('user_id', uid)
    const gs = ((ms || []) as unknown as { groups: Group }[]).map((m) => m.groups).filter(Boolean)
    const out = await Promise.all(gs.map(async (g) => {
      const { data } = await supabase.rpc(g.tipo === 'bolao' ? 'ranking_bolao' : 'ranking_pelada', { g: g.id })
      const l = (data || []) as { user_id: string; pontos?: number; gols?: number }[]
      const i = l.findIndex((x) => x.user_id === uid)
      return { g, pos: i + 1, valor: g.tipo === 'bolao' ? `${Number(l[i]?.pontos || 0)} pts` : `${Number(l[i]?.gols || 0)} gols` }
    }))
    return out.filter((x) => x.pos > 0).sort((a, b) => a.pos - b.pos)
  }, [uid])

  const geral = useLoad(async () => {
    const { data } = await supabase.from('profiles').select('id, nome, avatar_url, xp').order('xp', { ascending: false }).limit(50)
    return (data || []) as Pick<Profile, 'id' | 'nome' | 'avatar_url' | 'xp'>[]
  }, [uid, profile?.xp])
  const [verTodos, setVerTodos] = useState(false)
  const historico = useLoad(async () => {
    const { data } = await supabase.from('xp_events').select('id, motivo, pontos, created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(12)
    return (data || []) as { id: number; motivo: string; pontos: number; created_at: string }[]
  }, [uid, profile?.xp])

  const compartilhar = async () => {
    try {
      const destaques = (ranks.data || []).slice(0, 2).map((r) => `${r.pos}º ${r.g.tipo === 'bolao' ? 'palpiteiro' : 'artilheiro'} · ${r.g.nome}`)
      const img = await cardNivel({ nome: profile?.nome || '', nivel: n.nivel, xp: `${int(profile?.xp || 0)} XP`, progresso: n.progresso, destaques })
      await compartilharImagem(img, 'box10-nivel', `Cheguei no nível ${n.nivel} no Box 10!`)
    } catch (e) { toast(errMsg(e), true) }
  }

  const salvarNome = async () => {
    const t = nome.trim()
    if (t.length < 2) return
    const { error } = await supabase.from('profiles').update({ nome: t }).eq('id', uid)
    if (error) return toast(errMsg(error), true)
    setEditando(false); refreshProfile()
  }
  const trocarSom = async (on: boolean) => {
    setSom(on)
    await supabase.from('profiles').update({ som: on }).eq('id', uid)
    refreshProfile()
    if (on) tocar('motor')
  }

  return (
    <div className="screen">
      <div className="row" style={{ gap: 12 }}>
        <button onClick={() => arquivo.current?.click()} aria-label="Trocar foto de perfil" disabled={enviando} style={{ position: 'relative', border: 0, padding: 0, background: 'transparent', cursor: 'pointer', borderRadius: '50%' }}>
          <Avatar nome={profile?.nome || '?'} url={profile?.avatar_url} size={64} />
          <span style={{ position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: '50%', background: 'var(--lime)', color: 'var(--bg)', border: '2px solid var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {enviando ? <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> : <Icon name="camera" size={14} stroke={2.4} />}
          </span>
        </button>
        <input ref={arquivo} type="file" accept="image/*" hidden onChange={(e) => trocarFoto(e.target.files?.[0])} />
        <div className="col grow" style={{ gap: 2 }}>
          {editando ? (
            <div className="row" style={{ gap: 6 }}>
              <input className="input" autoFocus value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && salvarNome()} aria-label="Seu nome" style={{ height: 40 }} />
              <button className="btn lime small" onClick={salvarNome}>Ok</button>
            </div>
          ) : (
            <button onClick={() => { setNome(profile?.nome || ''); setEditando(true) }} style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer', color: 'var(--text)', fontSize: 20, fontWeight: 700 }}>{profile?.nome} <Icon name="edit" size={14} color="var(--muted)" /></button>
          )}
          <span className="muted" style={{ fontSize: 13 }}>{session?.user.email}</span>
          {profile?.avatar_url && <button onClick={tirarFoto} style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', color: 'var(--muted)', fontSize: 12, cursor: 'pointer', textDecoration: 'underline' }}>Remover foto</button>}
        </div>
      </div>

      <div className="card col" style={{ gap: 12, position: 'relative', overflow: 'hidden' }}>
        <span className="display" style={{ position: 'absolute', right: 10, top: -18, fontSize: 150, color: '#232326' }} aria-hidden="true">{String(n.nivel).padStart(2, '0')}</span>
        <span className="display" style={{ fontSize: 42, position: 'relative' }}>NÍVEL <span className="lime">{n.nivel}</span></span>
        <div style={{ position: 'relative' }}><Ticks total={30} pos={n.progresso} height={36} /></div>
        <div className="between small" style={{ fontWeight: 700, position: 'relative' }}><span className="lime"><Contador valor={profile?.xp || 0} /> XP</span><span className="muted">faltam {int(n.falta)} para o nível {n.nivel + 1}</span></div>
        <div className="bar" style={{ position: 'relative' }}><span style={{ width: `${Math.round(n.progresso * 100)}%` }} /></div>
        <button className="btn small" style={{ position: 'relative', alignSelf: 'flex-start', height: 34 }} onClick={compartilhar}><Icon name="share" size={14} />Compartilhar meu nível</button>
      </div>

      {FUTEBOL && (ranks.data && ranks.data.length > 0 ? (
        <div className="grid2 wide-4">
          {ranks.data.slice(0, 4).map((r, i) => (
            <Link key={r.g.id} to={`/grupo/${r.g.id}`} className={'card ' + (i % 2 ? 'light' : 'lime-bg dots')} style={{ padding: 14, borderRadius: 22, display: 'flex', flexDirection: 'column', gap: 2, color: 'var(--bg)' }}>
              <span className="display" style={{ fontSize: 40 }}>{r.pos}º</span>
              <span style={{ fontSize: 12, fontWeight: 800 }}>{r.g.tipo === 'bolao' ? 'PALPITEIRO' : 'ARTILHEIRO'}</span>
              <span style={{ fontSize: 12, fontWeight: 500 }}>{r.g.nome} · {r.valor}</span>
            </Link>
          ))}
        </div>
      ) : (
        <Link to="/futebol" className="card outline between" style={{ color: 'var(--text)' }}><span>Entre num grupo para aparecer nos rankings</span><Icon name="arrow" /></Link>
      ))}

      {geral.data && geral.data.length > 1 && (
        <div className="card col" style={{ gap: 8 }}>
          <div className="between"><span className="display" style={{ fontSize: 20 }}>RANKING GERAL DE XP</span><span className="muted small">você e os amigos dos grupos</span></div>
          {(verTodos ? geral.data : geral.data.slice(0, 5)).map((p, i) => (
            <div key={p.id} className="row" style={{ background: p.id === uid ? 'var(--text)' : 'transparent', color: p.id === uid ? 'var(--bg)' : 'var(--text)', borderRadius: 14, padding: '4px 8px' }}>
              <span className="display" style={{ width: 26, fontSize: 18, color: p.id === uid ? 'var(--bg)' : i < 3 ? 'var(--lime)' : 'var(--muted)' }}>{i + 1}</span>
              <Avatar nome={p.nome} url={p.avatar_url} size={30} />
              <span className="grow" style={{ fontWeight: 600, fontSize: 14 }}>{p.nome}{p.id === uid ? ' (você)' : ''}</span>
              <span className="display" style={{ fontSize: 16 }}>{int(p.xp)} XP</span>
            </div>
          ))}
          {!verTodos && geral.data.findIndex((p) => p.id === uid) >= 5 && <span className="muted small">Você está em {geral.data.findIndex((p) => p.id === uid) + 1}º</span>}
          {geral.data.length > 5 && <button className="btn small" onClick={() => setVerTodos(!verTodos)}>{verTodos ? 'Mostrar menos' : `Ver todos (${geral.data.length})`}</button>}
        </div>
      )}

      {!!historico.data?.length && (
        <div className="card col" style={{ gap: 8 }}>
          <b>Últimos pontos ganhos</b>
          {historico.data.map((h) => (
            <div key={h.id} className="between" style={{ fontSize: 13 }}>
              <span className="row" style={{ gap: 10 }}>
                <span className="icon-btn" style={{ width: 30, height: 30, background: 'var(--chip)', color: 'var(--lime)' }}><Icon name={MOTIVO[h.motivo]?.icon || 'check'} size={14} /></span>
                <span className="col" style={{ gap: 0 }}><span style={{ fontWeight: 600 }}>{MOTIVO[h.motivo]?.nome || h.motivo}</span><span className="muted" style={{ fontSize: 11 }}>{new Date(h.created_at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '')}</span></span>
              </span>
              <b className="lime">+{h.pontos} XP</b>
            </div>
          ))}
        </div>
      )}

      <div className="card col" style={{ gap: 8, padding: '14px 16px' }}>
        <b>Como ganhar XP</b>
        {COMO_GANHAR.map((x) => (
          <div key={x.acao} className="between" style={{ fontSize: 13 }}><span style={{ color: '#d0d0d4' }}>{x.acao}</span><b className="lime">+{x.pts} XP</b></div>
        ))}
      </div>

      <div className="card outline hatch between" style={{ padding: '10px 10px 10px 16px' }}>
        <span className="col" style={{ gap: 2 }}><span style={{ fontSize: 14, fontWeight: 600 }}>Sons e vibração</span><span className="muted small">Ronco do motor, apito e torcida</span></span>
        <Switch on={profile?.som ?? true} onChange={trocarSom} label="Sons e vibração" />
      </div>

      <button className="btn block" onClick={() => supabase.auth.signOut()}><Icon name="logout" size={18} />Sair da conta</button>
      <p className="muted small center" style={{ margin: 0 }}>{NOME_APP} · v1.0{GARAGEM ? ' · Modelo 3D: Car Concept, Eric Chadwick / DGG, CC BY 4.0' : ''}</p>
    </div>
  )
}
