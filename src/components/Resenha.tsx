import { useCallback, useEffect, useState } from 'react'
import { supabase, errMsg } from '../lib/supabase'
import { useApp } from '../lib/app'
import { tocar } from '../lib/sound'
import { Icon } from './Icon'
import { Avatar } from './ui'
import type { Member, Post } from '../lib/types'

function quando(iso: string) {
  const d = new Date(iso), min = Math.round((Date.now() - d.getTime()) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `${min} min`
  if (min < 1440) return `${Math.round(min / 60)} h`
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')
}

// Mural de conversa do grupo (atualiza na hora quando alguém posta)
export default function Resenha({ groupId, uid, admin, membros }: { groupId: string; uid: string; admin: boolean; membros: Member[] }) {
  const { toast, confirmar } = useApp()
  const [posts, setPosts] = useState<Post[]>([])
  const [texto, setTexto] = useState('')
  const [todos, setTodos] = useState(false)
  const [enviando, setEnviando] = useState(false)

  const carregar = useCallback(async () => {
    const { data } = await supabase.from('group_posts').select('*').eq('group_id', groupId).order('created_at', { ascending: false }).limit(50)
    setPosts((data || []) as Post[])
  }, [groupId])

  useEffect(() => {
    carregar()
    const canal = supabase.channel(`resenha-${groupId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_posts', filter: `group_id=eq.${groupId}` }, () => carregar())
      .subscribe()
    return () => { supabase.removeChannel(canal) }
  }, [groupId, carregar])

  const postar = async () => {
    const t = texto.trim()
    if (!t) return
    setEnviando(true)
    const { error } = await supabase.from('group_posts').insert({ group_id: groupId, user_id: uid, texto: t.slice(0, 500) })
    setEnviando(false)
    if (error) return toast(errMsg(error), true)
    setTexto(''); tocar('clique'); carregar()
  }
  const apagar = async (p: Post) => {
    if (!(await confirmar({ titulo: 'Apagar esta mensagem?', sim: 'Apagar', perigo: true }))) return
    await supabase.from('group_posts').delete().eq('id', p.id); carregar()
  }
  const perfil = (id: string) => membros.find((m) => m.user_id === id)?.profiles

  const lista = todos ? posts : posts.slice(0, 6)
  return (
    <div className="card col" style={{ gap: 12 }}>
      <div className="between"><span className="display" style={{ fontSize: 22 }}>RESENHA</span><span className="muted small">{posts.length ? `${posts.length} mensagens` : 'manda a primeira'}</span></div>
      <div className="row" style={{ gap: 6, alignItems: 'flex-end' }}>
        <textarea className="input" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} rows={2} placeholder="Zoeira liberada (com respeito)…" aria-label="Escrever mensagem" style={{ height: 'auto', minHeight: 50, padding: '12px 14px', resize: 'none', fontSize: 15, fontWeight: 500 }} />
        <button className="icon-btn lime" style={{ width: 50, height: 50 }} disabled={enviando || !texto.trim()} onClick={postar} aria-label="Enviar"><Icon name="arrow" size={18} stroke={2.6} /></button>
      </div>
      {lista.map((p) => {
        const pr = perfil(p.user_id)
        const meu = p.user_id === uid
        return (
          <div key={p.id} className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
            <Avatar nome={pr?.nome || '?'} url={pr?.avatar_url} size={34} />
            <div className="col grow" style={{ gap: 3, background: meu ? 'rgba(200,240,49,.12)' : 'var(--card-2)', borderRadius: '4px 16px 16px 16px', padding: '8px 12px' }}>
              <div className="between"><b style={{ fontSize: 13, color: meu ? 'var(--lime)' : 'var(--text)' }}>{pr?.nome?.split(' ')[0] || 'Alguém'}</b><span className="muted" style={{ fontSize: 11 }}>{quando(p.created_at)}</span></div>
              <span style={{ fontSize: 14, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{p.texto}</span>
            </div>
            {(meu || admin) && <button className="icon-btn" style={{ width: 32, height: 32, background: 'transparent', color: 'var(--muted)' }} aria-label="Apagar mensagem" onClick={() => apagar(p)}><Icon name="trash" size={14} /></button>}
          </div>
        )
      })}
      {posts.length > 6 && <button className="btn small" onClick={() => setTodos(!todos)}>{todos ? 'Mostrar menos' : `Ver todas (${posts.length})`}</button>}
    </div>
  )
}
