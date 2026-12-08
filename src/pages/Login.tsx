import { useState } from 'react'
import { supabase, errMsg } from '../lib/supabase'
import { Icon, Logo } from '../components/Icon'
import { useApp } from '../lib/app'

export default function Login() {
  const { toast } = useApp()
  const [email, setEmail] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [modoEmail, setModoEmail] = useState(false)
  const volta = (() => { try { return sessionStorage.getItem('box10.voltar') || '/' } catch { return '/' } })()
  const redirectTo = window.location.origin + volta

  const oauth = async (provider: 'google' | 'apple') => {
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } })
    if (error) toast(errMsg(error), true)
  }
  const magic = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Digite um e-mail válido', true)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
    if (error) return toast(errMsg(error), true)
    setEnviado(true)
  }

  const btn = (label: string, onClick: () => void, lime = false) => (
    <button onClick={onClick} className={lime ? '' : 'hatch'} style={{ height: 60, borderRadius: 30, border: lime ? 0 : '1px solid var(--line)', background: lime ? 'var(--lime)' : 'var(--card)', color: lime ? 'var(--bg)' : 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px 0 24px', fontWeight: 700, fontSize: 16, cursor: 'pointer', width: '100%' }}>
      {label}
      <span className="icon-btn" style={{ background: lime ? 'var(--bg)' : 'var(--chip)', color: lime ? 'var(--lime)' : 'var(--text)' }}><Icon name="arrow" size={18} stroke={2.4} /></span>
    </button>
  )

  return (
    <div className="screen no-nav" style={{ position: 'relative', overflow: 'hidden' }}>
      <div className="dots-lime" style={{ position: 'absolute', left: -40, top: 120, width: 300, height: 300, borderRadius: '50%', opacity: 0.6 }} aria-hidden="true" />
      <div className="display" style={{ position: 'absolute', right: -30, top: 150, fontSize: 360, color: '#161618', letterSpacing: -6 }} aria-hidden="true">10</div>
      <div className="row" style={{ position: 'relative' }}>
        <Logo /><span className="display" style={{ fontSize: 20 }}>BOX 10</span>
      </div>
      <div style={{ marginTop: 'auto', position: 'relative', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <span className="lime" style={{ fontSize: 13, fontWeight: 600, letterSpacing: 2 }}>GARAGEM + FUTEBOL</span>
        <h1 className="display" style={{ fontSize: 64 }}>SEU CARRO.<br />SUA PELADA.<br /><span className="lime">SEU BOX.</span></h1>
        <p className="muted" style={{ margin: 0, fontSize: 15, lineHeight: 1.5, maxWidth: 300 }}>Manutenção, combustível, bolão e pelada com os amigos. Tudo num app só.</p>
      </div>
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 12, marginTop: 24 }}>
        {!modoEmail && <>
          {btn('Continuar com Google', () => oauth('google'), true)}
          {btn('Continuar com Apple', () => oauth('apple'))}
          <button onClick={() => setModoEmail(true)} style={{ background: 'none', border: 0, color: 'var(--muted)', fontSize: 14, fontWeight: 600, padding: 12, cursor: 'pointer' }}>Entrar com e-mail</button>
        </>}
        {modoEmail && !enviado && <>
          <label className="field">SEU E-MAIL
            <input className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
          </label>
          <button className="btn lime block" onClick={magic}>Receber link de acesso</button>
          <button onClick={() => setModoEmail(false)} style={{ background: 'none', border: 0, color: 'var(--muted)', fontSize: 14, padding: 10, cursor: 'pointer' }}>Voltar</button>
        </>}
        {enviado && <div className="card center"><b>Link enviado!</b><p className="muted" style={{ margin: '6px 0 0' }}>Abra o e-mail no celular e toque no link para entrar.</p></div>}
        <p className="muted small center" style={{ margin: 0 }}>Gratuito. Seus dados ficam só com você e seus grupos.</p>
      </div>
    </div>
  )
}
