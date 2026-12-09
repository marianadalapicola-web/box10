import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useGaragem, useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { dataCurta, dec, hojeISO, num, reais } from '../lib/format'
import { tocar } from '../lib/sound'
import { Icon } from '../components/Icon'
import { Loading, Switch, Ticks, TopBar } from '../components/ui'
import Contador from '../components/Contador'
import type { Combustivel as Tipo, FuelLog } from '../lib/types'

const TIPOS: { id: Tipo; nome: string }[] = [{ id: 'gasolina', nome: 'Gasolina' }, { id: 'etanol', nome: 'Etanol' }, { id: 'diesel', nome: 'Diesel' }, { id: 'gnv', nome: 'GNV' }]
const lerPreco = (k: string) => { try { return localStorage.getItem('box10.preco.' + k) || '' } catch { return '' } }
const salvarPreco = (k: string, v: string) => { try { localStorage.setItem('box10.preco.' + k, v) } catch { /* ok */ } }

export default function Combustivel() {
  const { toast, session } = useApp()
  const g = useGaragem()
  const v = g.atual
  const [litros, setLitros] = useState('')
  const [valor, setValor] = useState('')
  const [km, setKm] = useState('')
  const [data, setData] = useState(hojeISO())
  const [somar, setSomar] = useState(true)
  const [tipo, setTipo] = useState<Tipo>('gasolina')
  const [pE, setPE] = useState(lerPreco('etanol'))
  const [pG, setPG] = useState(lerPreco('gasolina'))
  const [salvando, setSalvando] = useState(false)

  const q = useLoad(async () => {
    if (!v) return [] as FuelLog[]
    const { data, error } = await supabase.from('fuel_logs').select('*').eq('vehicle_id', v.id).order('data', { ascending: false }).order('created_at', { ascending: false }).limit(30)
    if (error) throw error
    return (data || []) as FuelLog[]
  }, [v?.id])

  if (g.loading) return <Loading />
  if (!v) return <Navigate to="/garagem/novo" replace />

  const hist = q.data || []
  const ult = hist.slice(0, 3)
  const media = ult.length ? ult.reduce((s, c) => s + c.km_rodados / c.litros, 0) / ult.length : null
  const moto = v.tipo === 'moto'
  const [min, max] = moto ? [15, 45] : [6, 18]
  const l = num(litros), r = num(valor), k = num(km)
  const kml = l > 0 && k > 0 ? k / l : null
  const mediaDe = (t: Tipo) => { const x = hist.filter((h) => h.combustivel === t).slice(0, 5); return x.length ? x.reduce((a, h) => a + h.km_rodados / h.litros, 0) / x.length : null }
  const mE = mediaDe('etanol'), mG = mediaDe('gasolina')
  const relacao = mE && mG ? mE / mG : 0.7
  const precoE = num(pE), precoG = num(pG)
  const calc = precoE > 0 && precoG > 0 ? { razao: precoE / precoG, etanol: precoE / precoG < relacao } : null
  const totalMes = hist.filter((h) => h.data.slice(0, 7) === hojeISO().slice(0, 7)).reduce((s, h) => s + Number(h.valor), 0)

  const salvar = async () => {
    if (!(l > 0 && k > 0)) return toast('Preencha litros e km rodados', true)
    setSalvando(true)
    const { error } = await supabase.from('fuel_logs').insert({ vehicle_id: v.id, owner: session!.user.id, litros: l, valor: r, km_rodados: k, data, combustivel: tipo })
    if (!error && somar) await supabase.from('vehicles').update({ odometro_km: v.odometro_km + Math.round(k) }).eq('id', v.id)
    setSalvando(false)
    if (error) return toast(errMsg(error), true)
    tocar('motor'); toast('Abastecimento salvo · +5 XP')
    setLitros(''); setValor(''); setKm('')
    q.reload(); if (somar) g.reload()
  }
  const apagar = async (id: string) => { await supabase.from('fuel_logs').delete().eq('id', id); q.reload() }

  return (
    <div className="screen">
      <TopBar title="Combustível" back="/garagem" />

      <div className="card col" style={{ gap: 12 }}>
        <div className="between"><span style={{ fontSize: 20, fontWeight: 700 }}>Consumo médio</span><span className="muted small">últimos {ult.length || 3} tanques</span></div>
        <div className="row" style={{ alignItems: 'baseline', gap: 6 }}>
          <span className="lime" style={{ fontSize: 48, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1 }}>{media ? <Contador valor={media} formatar={(n) => dec(n)} /> : '—'}</span>
          <span className="muted" style={{ fontSize: 16, fontWeight: 600 }}>km/L</span>
        </div>
        <Ticks total={30} pos={media ? (media - min) / (max - min) : 0} height={26} />
        <div className="between small muted" style={{ fontWeight: 600 }}><span>{min} km/L</span><span>Gasto no mês: {reais(totalMes)}</span><span>{max} km/L</span></div>
      </div>

      <div className="card light col" style={{ gap: 12 }}>
        <div className="between"><span className="display" style={{ fontSize: 22 }}>ÁLCOOL OU GASOLINA?</span><span style={{ fontSize: 11, fontWeight: 800, color: '#3a3a3e' }}>{mE && mG ? `SEU CARRO: ${Math.round(relacao * 100)}%` : 'REGRA DOS 70%'}</span></div>
        <div className="grid2">
          <label className="field" style={{ color: '#4a4a4f' }}>ETANOL (R$/L)<input className="input" inputMode="decimal" value={pE} onChange={(e) => { setPE(e.target.value); salvarPreco('etanol', e.target.value) }} placeholder="4,29" style={{ background: '#fff', color: 'var(--bg)', border: 0 }} /></label>
          <label className="field" style={{ color: '#4a4a4f' }}>GASOLINA (R$/L)<input className="input" inputMode="decimal" value={pG} onChange={(e) => { setPG(e.target.value); salvarPreco('gasolina', e.target.value) }} placeholder="6,19" style={{ background: '#fff', color: 'var(--bg)', border: 0 }} /></label>
        </div>
        {calc ? (
          <div className="col" style={{ gap: 4, background: 'var(--bg)', color: 'var(--text)', borderRadius: 18, padding: '14px 16px' }}>
            <span className="display" style={{ fontSize: 30, color: 'var(--lime)' }}>ABASTEÇA COM {calc.etanol ? 'ETANOL' : 'GASOLINA'}</span>
            <span className="muted small">O etanol está custando {Math.round(calc.razao * 100)}% da gasolina. Compensa se for até {Math.round(relacao * 100)}%.</span>
            {mE && mG && <span className="muted small">Por km: etanol {reais(precoE / mE)} · gasolina {reais(precoG / mG)}</span>}
          </div>
        ) : <span style={{ fontSize: 12, color: '#4a4a4f' }}>Digite os preços da bomba. Quando você registrar tanques com etanol e com gasolina, a conta usa o consumo real do seu carro.</span>}
      </div>

      <div className="card outline hatch col" style={{ gap: 12 }}>
        <b>Novo abastecimento</b>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{TIPOS.map((t) => <button key={t.id} className={'chip' + (tipo === t.id ? ' lime' : '')} onClick={() => setTipo(t.id)}>{t.nome}</button>)}</div>
        <div className="grid3">
          <label className="field" style={{ fontSize: 11 }}>Litros<input className="input" inputMode="decimal" value={litros} onChange={(e) => setLitros(e.target.value)} placeholder="38,5" style={{ height: 46, padding: '0 12px' }} /></label>
          <label className="field" style={{ fontSize: 11 }}>Valor (R$)<input className="input" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="226,00" style={{ height: 46, padding: '0 12px' }} /></label>
          <label className="field" style={{ fontSize: 11 }}>Km rodados<input className="input" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="472" style={{ height: 46, padding: '0 12px' }} /></label>
        </div>
        <label className="field" style={{ fontSize: 11 }}>Data<input className="input" type="date" value={data} onChange={(e) => setData(e.target.value)} style={{ height: 46 }} /></label>
        <div className="between"><span className="small muted">Somar os km ao hodômetro</span><Switch on={somar} onChange={setSomar} label="Somar ao hodômetro" /></div>
        <div className="row">
          <div className="grow" style={{ height: 50, borderRadius: 25, background: 'var(--card)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, color: '#b4b4b8' }}>
            <b style={{ color: 'var(--text)' }}>{kml ? dec(kml) : '–'}</b> km/L · <b style={{ color: 'var(--text)' }}>{kml && r ? reais(r / k) : '–'}</b>/km
          </div>
          <button className="btn lime" style={{ height: 50 }} disabled={salvando} onClick={salvar}>Salvar</button>
        </div>
      </div>

      <div className="col" style={{ gap: 6 }}>
        <span className="muted" style={{ fontSize: 13, fontWeight: 600, paddingLeft: 4 }}>Histórico</span>
        {!hist.length && <span className="muted small" style={{ paddingLeft: 4 }}>Nenhum abastecimento ainda.</span>}
        {hist.map((h, i) => (
          <div key={h.id} className="card tight between" style={{ padding: '10px 8px 10px 14px', borderRadius: 18 }}>
            <span className="col" style={{ gap: 1 }}><span style={{ fontWeight: 600 }}>{dataCurta(h.data)}</span><span className="muted" style={{ fontSize: 11 }}>{h.combustivel ? TIPOS.find((t) => t.id === h.combustivel)?.nome + ' · ' : ''}{dec(Number(h.litros))} L · {reais(Number(h.valor))}</span></span>
            <span className="row" style={{ gap: 4 }}>
              <span style={{ fontWeight: 700, color: i === 0 ? 'var(--lime)' : 'var(--text)' }}>{dec(h.km_rodados / h.litros)} km/L</span>
              <button className="icon-btn" style={{ background: 'transparent', color: 'var(--muted)' }} aria-label="Apagar abastecimento" onClick={() => apagar(h.id)}><Icon name="trash" size={16} /></button>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
