import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { supabase, errMsg } from '../lib/supabase'
import { num } from '../lib/format'
import { tocar } from '../lib/sound'
import { Icon } from '../components/Icon'
import { COMPETICOES } from '../lib/competicoes'

const DIAS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM']


export default function CriarGrupo() {
  const { session, toast } = useApp()
  const nav = useNavigate()
  const [tipo, setTipo] = useState<'bolao' | 'pelada'>('bolao')
  const [nome, setNome] = useState('')
  const [exato, setExato] = useState('10')
  const [venc, setVenc] = useState('5')
  const [dia, setDia] = useState('QUI')
  const [hora, setHora] = useState('20:00')
  const [local, setLocal] = useState('')
  const [caixa, setCaixa] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [auto, setAuto] = useState('BSA')
  const [vagas, setVagas] = useState('')
  const b = tipo === 'bolao'

  const criar = async () => {
    if (nome.trim().length < 2) return toast('Dê um nome ao grupo', true)
    setSalvando(true)
    const base = { tipo, nome: nome.trim(), criador: session!.user.id }
    const extra = b
      ? { campeonato: auto ? COMPETICOES.find((c) => c.code === auto)?.nome : 'Personalizado', auto_comp: auto || null, pontos_exato: Math.max(1, Math.round(num(exato))) || 10, pontos_vencedor: Math.max(0, Math.round(num(venc))) }
      : { dia_semana: dia, horario: hora, local: local.trim() || null, caixinha: caixa ? num(caixa) : null, vagas: vagas ? Math.min(60, Math.max(2, Math.round(num(vagas)))) : null }
    const { data, error } = await supabase.from('groups').insert({ ...base, ...extra }).select('id').single()
    setSalvando(false)
    if (error || !data) return toast(errMsg(error), true)
    tocar('torcida')
    nav(`/grupo/${data.id}?novo=1`, { replace: true })
  }

  const tipoBtn = (t: 'bolao' | 'pelada', label: string, icon: string) => (
    <button onClick={() => setTipo(t)} aria-pressed={tipo === t} style={{ height: 84, borderRadius: 20, border: 0, cursor: 'pointer', padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-start', background: tipo === t ? 'var(--lime)' : 'var(--card)', color: tipo === t ? 'var(--bg)' : 'var(--text)' }}>
      <Icon name={icon} size={24} /><span className="display" style={{ fontSize: 22 }}>{label}</span>
    </button>
  )

  return (
    <div className="screen flush no-nav">
      <div className="dots-lime between" style={{ background: 'var(--card-2)', padding: 'calc(env(safe-area-inset-top) + 18px) 16px 16px', alignItems: 'flex-end' }}>
        <h1 className="display" style={{ fontSize: 44 }}>CRIAR<br /><span className="lime">GRUPO</span></h1>
        <button className="icon-btn ghost" style={{ alignSelf: 'flex-start' }} aria-label="Fechar" onClick={() => nav('/futebol')}><Icon name="close" size={16} stroke={2.4} /></button>
      </div>
      <div className="pad" style={{ paddingTop: 14 }}>
        <div className="grid2">{tipoBtn('bolao', 'BOLÃO', 'trophy')}{tipoBtn('pelada', 'PELADA', 'ball')}</div>
        <label className="field">NOME DO GRUPO<input className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder={b ? 'Ex.: Bolão da Firma' : 'Ex.: Pelada de Quinta'} maxLength={60} /></label>
        {b ? (
          <>
            <span className="label">Jogos do bolão</span>
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              {COMPETICOES.map((c) => <button key={c.code} className={'chip' + (c.code === auto ? ' lime' : '')} onClick={() => setAuto(c.code)}>{c.nome}</button>)}
              <button className={'chip' + (!auto ? ' on' : '')} onClick={() => setAuto('')}>Personalizado (eu cadastro)</button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>{auto ? 'Os jogos e os placares entram sozinhos, atualizados algumas vezes por dia. Você ainda pode cadastrar jogos extras.' : 'Você (admin) cadastra os jogos e lança os resultados.'}</p>
            <div className="grid2">
              <label className="field">PONTOS · PLACAR EXATO<input className="input" inputMode="numeric" value={exato} onChange={(e) => setExato(e.target.value)} /></label>
              <label className="field">PONTOS · VENCEDOR<input className="input" inputMode="numeric" value={venc} onChange={(e) => setVenc(e.target.value)} /></label>
            </div>
          </>
        ) : (
          <>
            <span className="label">Dia da semana</span>
            <div className="row" style={{ gap: 4 }}>{DIAS.map((d) => <button key={d} className="display" onClick={() => setDia(d)} style={{ flex: 1, height: 44, borderRadius: 14, border: 0, fontSize: 14, cursor: 'pointer', background: d === dia ? 'var(--lime)' : 'var(--card)', color: d === dia ? 'var(--bg)' : 'var(--text)' }}>{d}</button>)}</div>
            <div className="grid2">
              <label className="field">HORÁRIO<input className="input" type="time" value={hora} onChange={(e) => setHora(e.target.value)} /></label>
              <label className="field">CAIXINHA (R$)<input className="input" inputMode="decimal" value={caixa} onChange={(e) => setCaixa(e.target.value)} placeholder="15,00" /></label>
            </div>
            <label className="field">VAGAS POR PELADA (OPCIONAL)<input className="input" inputMode="numeric" value={vagas} onChange={(e) => setVagas(e.target.value)} placeholder="Ex.: 14 (quem passar vai para a lista de espera)" /></label>
            <label className="field">LOCAL<input className="input" value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Nome da quadra" /></label>
          </>
        )}
        <button className="btn lime display block" style={{ marginTop: 8 }} disabled={salvando} onClick={criar}>{salvando ? 'CRIANDO…' : 'CRIAR GRUPO ↗'}</button>
      </div>
    </div>
  )
}
