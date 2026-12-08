import { useState } from 'react'
import { supabase, errMsg } from '../lib/supabase'
import { useApp } from '../lib/app'
import { Logo } from '../components/Icon'

export default function NovaSenha({ onPronto }: { onPronto: () => void }) {
  const { toast } = useApp()
  const [senha, setSenha] = useState('')
  const [ok, setOk] = useState(false)
  const salvar = async () => {
    if (senha.length < 6) return toast('A senha precisa ter pelo menos 6 caracteres', true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    if (error) return toast(errMsg(error), true)
    setOk(true)
  }
  return (
    <div className="screen no-nav" style={{ justifyContent: 'center' }}>
      <Logo size={44} />
      <h1 className="display" style={{ fontSize: 44 }}>NOVA<br /><span className="lime">SENHA</span></h1>
      {ok ? (
        <>
          <p className="muted">Senha trocada! Agora você já pode entrar no app (Android ou iPhone) com o seu e-mail e a senha nova.</p>
          <button className="btn lime" onClick={onPronto}>Continuar</button>
        </>
      ) : (
        <>
          <input className="input" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && salvar()} placeholder="Nova senha (mín. 6)" aria-label="Nova senha" />
          <button className="btn lime display block" onClick={salvar}>SALVAR SENHA ↗</button>
        </>
      )}
    </div>
  )
}
