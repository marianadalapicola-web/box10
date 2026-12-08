import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp, setVeiculoAtual } from '../lib/app'
import { supabase, errMsg } from '../lib/supabase'
import { num } from '../lib/format'
import { SUGESTOES } from '../lib/manut'
import { tocar } from '../lib/sound'
import { TopBar } from '../components/ui'

export default function NovoVeiculo() {
  const { toast, session } = useApp()
  const nav = useNavigate()
  const [tipo, setTipo] = useState<'carro' | 'moto'>('carro')
  const [nome, setNome] = useState('')
  const [modelo, setModelo] = useState('')
  const [ano, setAno] = useState('')
  const [km, setKm] = useState('')
  const [sugestoes, setSugestoes] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const criar = async () => {
    setSalvando(true)
    const { data, error } = await supabase.from('vehicles').insert({
      owner: session!.user.id, tipo, nome: nome.trim() || (tipo === 'carro' ? 'Meu carro' : 'Minha moto'),
      modelo: modelo.trim() || null, ano: ano.trim() || null, odometro_km: Math.round(num(km)),
    }).select().single()
    if (error || !data) { setSalvando(false); return toast(errMsg(error), true) }
    if (sugestoes) {
      const itens = SUGESTOES.filter((s) => tipo === 'carro' || s.nome !== 'Rodízio de pneus')
        .map((s) => ({ vehicle_id: data.id, owner: session!.user.id, nome: s.nome, intervalo_km: s.intervalo_km, intervalo_dias: s.intervalo_dias }))
      await supabase.from('maintenance_items').insert(itens)
    }
    setVeiculoAtual(data.id)
    tocar('motor')
    toast('Veículo na garagem!')
    nav('/garagem', { replace: true })
  }

  return (
    <div className="screen">
      <TopBar title="Novo veículo" back="/" />
      <h1 className="display" style={{ fontSize: 44 }}>BOTE NA<br /><span className="lime">GARAGEM</span></h1>
      <div className="seg">
        <button className={tipo === 'carro' ? 'on' : ''} onClick={() => setTipo('carro')}>Carro</button>
        <button className={tipo === 'moto' ? 'on' : ''} onClick={() => setTipo('moto')}>Moto</button>
      </div>
      <label className="field">APELIDO<input className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder={tipo === 'carro' ? 'Ex.: Meu carro, Pretinho' : 'Ex.: Minha moto'} /></label>
      <label className="field">MARCA E MODELO<input className="input" value={modelo} onChange={(e) => setModelo(e.target.value)} placeholder={tipo === 'carro' ? 'Ex.: Fiat Pulse' : 'Ex.: Honda CG 160'} /></label>
      <div className="grid2">
        <label className="field">ANO<input className="input" inputMode="numeric" value={ano} onChange={(e) => setAno(e.target.value)} placeholder="2022" /></label>
        <label className="field">KM ATUAL<input className="input" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} placeholder="45.000" /></label>
      </div>
      <button className="card outline between" style={{ border: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left', color: 'var(--text)' }} onClick={() => setSugestoes(!sugestoes)} aria-pressed={sugestoes}>
        <span className="col" style={{ gap: 2 }}><b>Itens de manutenção sugeridos</b><span className="muted small">Óleo, revisão, filtro, IPVA, licenciamento</span></span>
        <span className={'switch' + (sugestoes ? ' on' : '')}><span /></span>
      </button>
      <button className="btn lime display block" disabled={salvando} onClick={criar}>{salvando ? 'SALVANDO…' : 'COLOCAR NA GARAGEM ↗'}</button>
    </div>
  )
}
