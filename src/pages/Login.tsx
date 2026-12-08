import { useState } from 'react'
import { supabase, errMsg } from '../lib/supabase'
import { CONFIG, nativo } from '../lib/config'
import { Icon, Logo } from '../components/Icon'
import { useApp } from '../lib/app'

export default function Login() {
  const { toast } = useApp()
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [etapa, setEtapa] = useState<'email' | 'codigo'>('email')
  const [ocupado, setOcupado] = useState(false)

  const enviar = async () => {
    const e = email.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(e)) return toast('Digite um e-mail válido', true)
    setOcupado(true)
    const { error } = await supabase.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } })
    setOcupado(false)
    if (error) return toast(errMsg(error), true)
    setEtapa('codigo')
  }
  const confirmar = async () => {
    const t = codigo.replace(/\D/g, '')
    if (t.length < 6) return toast('Digite o código que chegou no e-mail', true)
    setOcupado(true)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: t, type: 'email' })
    setOcupado(false)
    if (error) toast(errMsg(error), true)
  }
  const google = async () => {
    const volta = window.location.origin + window.location.pathname
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: volta } })
    if (error) toast(errMsg(error), true)
  }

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
        {etapa === 'email' ? (
          <>
            <label className="field">SEU E-MAIL
              <input className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && enviar()} placeholder="voce@email.com" />
            </label>
            <button className="btn lime block" disabled={ocupado} onClick={enviar} style={{ height: 60, borderRadius: 30, justifyContent: 'space-between', paddingRight: 8, paddingLeft: 24 }}>
              {ocupado ? 'Enviando…' : 'Receber código de acesso'}
              <span className="icon-btn" style={{ background: 'var(--bg)', color: 'var(--lime)' }}><Icon name="arrow" size={18} stroke={2.4} /></span>
            </button>
            {CONFIG.loginGoogle && !nativo && <button className="btn block hatch" style={{ height: 56, border: '1px solid var(--line)' }} onClick={google}>Continuar com Google</button>}
          </>
        ) : (
          <>
            <p style={{ margin: 0, fontSize: 14 }}>Enviamos um código para <b>{email}</b>. Abra o e-mail e digite aqui:</p>
            <input className="input display" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && confirmar()} placeholder="000000" aria-label="Código de acesso" style={{ height: 64, fontSize: 32, letterSpacing: 10, textAlign: 'center' }} />
            <button className="btn lime display block" disabled={ocupado} onClick={confirmar}>{ocupado ? 'ENTRANDO…' : 'ENTRAR ↗'}</button>
            <div className="between">
              <button onClick={() => { setEtapa('email'); setCodigo('') }} style={{ background: 'none', border: 0, color: 'var(--muted)', fontSize: 14, padding: 10, cursor: 'pointer' }}>Trocar e-mail</button>
              <button onClick={enviar} disabled={ocupado} style={{ background: 'none', border: 0, color: 'var(--lime)', fontSize: 14, fontWeight: 700, padding: 10, cursor: 'pointer' }}>Reenviar código</button>
            </div>
          </>
        )}
        <p className="muted small center" style={{ margin: 0 }}>Sem senha: você entra com um código no e-mail. Grátis.</p>
      </div>
    </div>
  )
}
