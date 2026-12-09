import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useApp } from '../lib/app'
import { CONFIG, linkPublico, nativo } from '../lib/config'
import { useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import PeladaView from './PeladaView'
import BolaoView from './BolaoView'
import Resenha from '../components/Resenha'
import { Icon, Shield } from '../components/Icon'
import { Avatar, Loading } from '../components/ui'
import type { Group, Member } from '../lib/types'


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
    const texto = `Bora pro ${g.tipo === 'bolao' ? 'bolão' : 'pelada'} "${g.nome}" no Box 10 Futebol!` +
      (CONFIG.apkFutebol ? `\n\n1) Baixe o app (Android): ${CONFIG.apkFutebol}` : '') +
      (link ? `\n${CONFIG.apkFutebol ? '2) ' : ''}Entre no grupo (ou abra no iPhone): ${link}` : '') +
      `\n\nOu, dentro do app, em Grupos, digite o código: ${g.codigo}`
    if (navigator.share) { try { await navigator.share({ title: 'Box 10 Futebol', text: texto }); return } catch { return } }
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

        {g.tipo === 'bolao' ? <BolaoView g={g} admin={admin} uid={uid} /> : <PeladaView g={g} admin={admin} uid={uid} membros={membros} recarregar={q.reload} />}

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
