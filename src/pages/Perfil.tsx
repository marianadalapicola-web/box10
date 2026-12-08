import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { nivel, COMO_GANHAR } from '../lib/xp'
import { int } from '../lib/format'
import { setSom, tocar } from '../lib/sound'
import { prepararFotoPerfil } from '../lib/imagem'
import { Icon } from '../components/Icon'
import { Avatar, Switch, Ticks } from '../components/ui'
import type { Group } from '../lib/types'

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
        <div className="between small" style={{ fontWeight: 700, position: 'relative' }}><span className="lime">{int(profile?.xp || 0)} XP</span><span className="muted">faltam {int(n.falta)} para o nível {n.nivel + 1}</span></div>
      </div>

      {ranks.data && ranks.data.length > 0 ? (
        <div className="grid2">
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
      <p className="muted small center" style={{ margin: 0 }}>Box 10 · v1.0 · Modelo 3D: Car Concept, Eric Chadwick / DGG, CC BY 4.0</p>
    </div>
  )
}
