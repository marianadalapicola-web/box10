import { Logo } from '../components/Icon'

export default function Setup() {
  return (
    <div className="screen no-nav" style={{ justifyContent: 'center' }}>
      <Logo size={48} />
      <h1 className="display" style={{ fontSize: 44 }}>FALTA LIGAR<br /><span className="lime">O SUPABASE</span></h1>
      <p className="muted">O app ainda não sabe qual projeto do Supabase usar. Crie o arquivo <b>.env</b> (ou as variáveis no site de hospedagem) com:</p>
      <pre className="card" style={{ whiteSpace: 'pre-wrap', fontSize: 13, margin: 0 }}>VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co{'\n'}VITE_SUPABASE_ANON_KEY=sua-chave-anon</pre>
      <p className="muted small">O passo a passo completo está no arquivo LEIA-ME.md do repositório.</p>
    </div>
  )
}
