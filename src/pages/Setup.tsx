import { Logo } from '../components/Icon'

export default function Setup() {
  return (
    <div className="screen no-nav" style={{ justifyContent: 'center' }}>
      <Logo size={48} />
      <h1 className="display" style={{ fontSize: 44 }}>FALTA LIGAR<br /><span className="lime">O SUPABASE</span></h1>
      <p className="muted">O app ainda não sabe qual projeto do Supabase usar. No GitHub, abra o arquivo <b>public/config.js</b>, toque no lápis e preencha:</p>
      <pre className="card" style={{ whiteSpace: 'pre-wrap', fontSize: 13, margin: 0 }}>supabaseUrl: 'https://SEU-PROJETO.supabase.co',{'\n'}supabaseAnonKey: 'sua-chave-anon',</pre>
      <p className="muted small">Depois de salvar, o GitHub gera o app novo sozinho em alguns minutos. O passo a passo completo está no LEIA-ME.md.</p>
    </div>
  )
}
