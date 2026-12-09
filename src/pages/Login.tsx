import { useState } from 'react'
import { supabase, errMsg } from '../lib/supabase'
import { CONFIG, nativo } from '../lib/config'
import { Icon, Logo } from '../components/Icon'
import { useApp } from '../lib/app'
import { APP, GARAGEM, siteDoApp } from '../lib/qual'


type Modo = 'entrar' | 'criar' | 'esqueci'

export default function Login() {
  const { toast } = useApp()
  const [modo, setModo] = useState<Modo>('entrar')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [ver, setVer] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  const emailOk = () => /^\S+@\S+\.\S+$/.test(email.trim())

  const enviar = async () => {
    const e = email.trim().toLowerCase()
    if (!emailOk()) return toast('Digite um e-mail válido', true)
    setOcupado(true)
    try {
      if (modo === 'entrar') {
        if (!senha) return toast('Digite sua senha', true)
        const { error } = await supabase.auth.signInWithPassword({ email: e, password: senha })
        if (error) throw error
      } else if (modo === 'criar') {
        if (nome.trim().length < 2) return toast('Digite seu nome', true)
        if (senha.length < 6) return toast('A senha precisa ter pelo menos 6 caracteres', true)
        const { data, error } = await supabase.auth.signUp({ email: e, password: senha, options: { data: { full_name: nome.trim() } } })
        if (error) throw error
        if (!data.session) setAviso('Conta criada! Confirme pelo e-mail que enviamos e depois toque em Entrar.')
      } else {
        const volta = siteDoApp(APP) || window.location.origin + window.location.pathname
        const { error } = await supabase.auth.resetPasswordForEmail(e, { redirectTo: volta })
        if (error) throw error
        setAviso('Enviamos um link para o seu e-mail. Abra, crie a nova senha e depois entre no app com ela.')
      }
    } catch (err) {
      toast(errMsg(err), true)
    } finally {
      setOcupado(false)
    }
  }

  const google = async () => {
    const volta = window.location.origin + window.location.pathname
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: volta } })
    if (error) toast(errMsg(error), true)
  }

  const trocar = (m: Modo) => { setModo(m); setAviso(null) }
  const titulo = modo === 'entrar' ? 'Entrar' : modo === 'criar' ? 'Criar conta' : 'Receber link para nova senha'

  return (
    <div className="screen no-nav login" style={{ position: 'relative', overflow: 'hidden' }}>
      <div className="dots-lime" style={{ position: 'absolute', left: -40, top: 120, width: 300, height: 300, borderRadius: '50%', opacity: 0.6 }} aria-hidden="true" />
      <div className="display" style={{ position: 'absolute', right: -30, top: 150, fontSize: 360, color: '#161618', letterSpacing: -6 }} aria-hidden="true">10</div>
      <div className="row login-logo" style={{ position: 'relative' }}>
        <Logo /><span className="display" style={{ fontSize: 20 }}>BOX 10 <span className="lime">{GARAGEM ? 'GARAGEM' : 'FUTEBOL'}</span></span>
      </div>
      <div className="login-hero" style={{ marginTop: 'auto', position: 'relative', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="lime" style={{ fontSize: 13, fontWeight: 600, letterSpacing: 2 }}>{GARAGEM ? 'CARROS E MOTOS' : 'BOLÃO E PELADA'}</span>
        <h1 className="display" style={{ fontSize: 56 }}>{GARAGEM ? <>SEU CARRO.<br />SUA MOTO.</> : <>SEU BOLÃO.<br />SUA PELADA.</>}<br /><span className="lime">SEU BOX.</span></h1>
      </div>

      <div className="login-form" style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}>
        {modo !== 'esqueci' && (
          <div className="seg">
            <button className={modo === 'entrar' ? 'on' : ''} onClick={() => trocar('entrar')}>Entrar</button>
            <button className={modo === 'criar' ? 'on' : ''} onClick={() => trocar('criar')}>Criar conta</button>
          </div>
        )}
        {aviso ? (
          <div className="card col" style={{ gap: 10 }}>
            <span style={{ fontSize: 14, lineHeight: 1.5 }}>{aviso}</span>
            <button className="btn lime small" onClick={() => trocar('entrar')}>Voltar para Entrar</button>
          </div>
        ) : (
          <>
            {modo === 'criar' && <input className="input" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" aria-label="Seu nome" />}
            <input className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Seu e-mail" aria-label="Seu e-mail" />
            {modo !== 'esqueci' && (
              <div style={{ position: 'relative' }}>
                <input className="input" type={ver ? 'text' : 'password'} autoComplete={modo === 'criar' ? 'new-password' : 'current-password'} value={senha} onChange={(e) => setSenha(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && enviar()} placeholder={modo === 'criar' ? 'Crie uma senha (mín. 6)' : 'Sua senha'} aria-label="Senha" style={{ paddingRight: 70 }} />
                <button onClick={() => setVer(!ver)} style={{ position: 'absolute', right: 6, top: 6, height: 38, padding: '0 12px', border: 0, borderRadius: 12, background: 'var(--chip)', color: 'var(--muted)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>{ver ? 'Ocultar' : 'Ver'}</button>
              </div>
            )}
            <button className="btn lime block" disabled={ocupado} onClick={enviar} style={{ height: 58, borderRadius: 29, justifyContent: 'space-between', paddingRight: 8, paddingLeft: 24 }}>
              {ocupado ? 'Aguarde…' : titulo}
              <span className="icon-btn" style={{ background: 'var(--bg)', color: 'var(--lime)' }}><Icon name="arrow" size={18} stroke={2.4} /></span>
            </button>
            {modo === 'entrar' && <button onClick={() => trocar('esqueci')} style={{ background: 'none', border: 0, color: 'var(--muted)', fontSize: 14, fontWeight: 600, padding: 8, cursor: 'pointer' }}>Esqueci minha senha</button>}
            {modo === 'esqueci' && <button onClick={() => trocar('entrar')} style={{ background: 'none', border: 0, color: 'var(--muted)', fontSize: 14, padding: 8, cursor: 'pointer' }}>Voltar</button>}
            {CONFIG.loginGoogle && !nativo && modo !== 'esqueci' && <button className="btn block hatch" style={{ height: 54, border: '1px solid var(--line)' }} onClick={google}>Continuar com Google</button>}
          </>
        )}
      </div>
    </div>
  )
}
