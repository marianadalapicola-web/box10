import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useGaragem, useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { dataCurta, hojeISO, num, reais } from '../lib/format'
import { Icon } from '../components/Icon'
import { Loading, TopBar } from '../components/ui'
import Contador from '../components/Contador'
import type { Expense, FuelLog } from '../lib/types'

export const CATEGORIAS: { id: string; nome: string }[] = [
  { id: 'manutencao', nome: 'Manutenção' },
  { id: 'documentos', nome: 'IPVA e documentos' },
  { id: 'seguro', nome: 'Seguro' },
  { id: 'acessorios', nome: 'Peças e acessórios' },
  { id: 'lavagem', nome: 'Lavagem' },
  { id: 'estacionamento', nome: 'Estacionamento e pedágio' },
  { id: 'multa', nome: 'Multa' },
  { id: 'outros', nome: 'Outros' },
]
const nomeCat = (id: string) => (id === 'combustivel' ? 'Combustível' : CATEGORIAS.find((c) => c.id === id)?.nome || 'Outros')
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export default function Gastos() {
  const { toast, session, confirmar } = useApp()
  const g = useGaragem()
  const v = g.atual
  const [novo, setNovo] = useState(false)
  const [cat, setCat] = useState('manutencao')
  const [valor, setValor] = useState('')
  const [desc, setDesc] = useState('')
  const [data, setData] = useState(hojeISO())

  const inicio = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5); return d.toISOString().slice(0, 10) })()
  const q = useLoad(async () => {
    if (!v) return null
    const [e, f] = await Promise.all([
      supabase.from('vehicle_expenses').select('*').eq('vehicle_id', v.id).gte('data', inicio).order('data', { ascending: false }),
      supabase.from('fuel_logs').select('*').eq('vehicle_id', v.id).gte('data', inicio).order('data', { ascending: false }),
    ])
    if (e.error) throw e.error
    return { gastos: (e.data || []) as Expense[], comb: (f.data || []) as FuelLog[] }
  }, [v?.id])

  if (g.loading) return <Loading />
  if (!v) return <Navigate to="/garagem/novo" replace />

  const gastos = q.data?.gastos || []
  const comb = q.data?.comb || []
  const meses = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return d.toISOString().slice(0, 7) })
  const porMes = meses.map((m) => ({
    m,
    comb: comb.filter((c) => c.data.slice(0, 7) === m).reduce((s, c) => s + Number(c.valor), 0),
    outros: gastos.filter((x) => x.data.slice(0, 7) === m).reduce((s, x) => s + Number(x.valor), 0),
  }))
  const maior = Math.max(1, ...porMes.map((p) => p.comb + p.outros))
  const esteMes = porMes[5]
  const total6 = porMes.reduce((s, p) => s + p.comb + p.outros, 0)
  const km6 = comb.reduce((s, c) => s + Number(c.km_rodados), 0)
  const porCat = [{ id: 'combustivel', v: comb.reduce((s, c) => s + Number(c.valor), 0) }, ...CATEGORIAS.map((c) => ({ id: c.id, v: gastos.filter((x) => x.categoria === c.id).reduce((s, x) => s + Number(x.valor), 0) }))].filter((x) => x.v > 0).sort((a, b) => b.v - a.v)

  const salvar = async () => {
    const n = num(valor)
    if (!(n > 0)) return toast('Digite o valor', true)
    const { error } = await supabase.from('vehicle_expenses').insert({ vehicle_id: v.id, owner: session!.user.id, categoria: cat, valor: n, descricao: desc.trim() || null, data })
    if (error) return toast(errMsg(error), true)
    toast('Gasto registrado'); setValor(''); setDesc(''); setNovo(false); q.reload()
  }
  const apagar = async (x: Expense) => {
    if (!(await confirmar({ titulo: 'Apagar este gasto?', texto: `${nomeCat(x.categoria)} · ${reais(Number(x.valor))}`, sim: 'Apagar', perigo: true }))) return
    await supabase.from('vehicle_expenses').delete().eq('id', x.id); q.reload()
  }

  return (
    <div className="screen">
      <TopBar title="Gastos do veículo" back="/garagem" right={<button className="icon-btn lime" aria-label="Novo gasto" onClick={() => setNovo(!novo)}><Icon name="plus" size={18} stroke={2.6} /></button>} />

      <div className="card light col" style={{ gap: 12 }}>
        <div className="between" style={{ alignItems: 'baseline' }}>
          <span className="col" style={{ gap: 2 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: '#4a4a4f' }}>ESTE MÊS · {v.nome.toUpperCase()}</span>
            <span style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1 }}><Contador valor={esteMes.comb + esteMes.outros} formatar={reais} /></span>
          </span>
          <span className="col" style={{ gap: 2, alignItems: 'flex-end' }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#4a4a4f' }}>CUSTO POR KM</span>
            <span className="display" style={{ fontSize: 26 }}>{km6 > 0 ? reais(total6 / km6) : '—'}</span>
          </span>
        </div>
        <div className="row colunas" style={{ alignItems: 'flex-end', gap: 8, height: 120 }}>
          {porMes.map((p, i) => (
            <div key={p.m} className="col" style={{ flex: 1, gap: 4, alignItems: 'stretch', height: '100%', justifyContent: 'flex-end' }}>
              <span style={{ height: `${(p.outros / maior) * 92}px`, background: i === 5 ? '#0b0b0c' : '#6a6a70', borderRadius: '6px 6px 0 0', minHeight: p.outros ? 3 : 0 }} title={`Outros ${reais(p.outros)}`} />
              <span style={{ height: `${(p.comb / maior) * 92}px`, background: i === 5 ? '#8db300' : '#b8b8b2', borderRadius: p.outros ? 0 : '6px 6px 0 0', minHeight: p.comb ? 3 : 0 }} title={`Combustível ${reais(p.comb)}`} />
              <span style={{ fontSize: 11, fontWeight: 700, textAlign: 'center', color: '#4a4a4f' }}>{MESES[parseInt(p.m.slice(5, 7)) - 1]}</span>
            </div>
          ))}
        </div>
        <div className="row small" style={{ gap: 14, color: '#4a4a4f', fontWeight: 600 }}>
          <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#8db300' }} />Combustível</span>
          <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#0b0b0c' }} />Outros gastos</span>
          <span style={{ marginLeft: 'auto' }}>6 meses: {reais(total6)}</span>
        </div>
      </div>

      {novo && (
        <div className="card col" style={{ gap: 10 }}>
          <b>Novo gasto</b>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>{CATEGORIAS.map((c) => <button key={c.id} className={'chip' + (cat === c.id ? ' lime' : '')} onClick={() => setCat(c.id)}>{c.nome}</button>)}</div>
          <div className="grid2">
            <label className="field">VALOR (R$)<input className="input" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="350,00" /></label>
            <label className="field">DATA<input className="input" type="date" value={data} onChange={(e) => setData(e.target.value)} /></label>
          </div>
          <label className="field">DESCRIÇÃO (OPCIONAL)<input className="input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: troca de pastilhas" maxLength={80} /></label>
          <button className="btn lime block" onClick={salvar}>Salvar gasto</button>
        </div>
      )}

      {!!porCat.length && (
        <div className="card col" style={{ gap: 10 }}>
          <b>Para onde vai o dinheiro</b>
          {porCat.map((c) => (
            <div key={c.id} className="col" style={{ gap: 4 }}>
              <div className="between small" style={{ fontWeight: 700 }}><span>{nomeCat(c.id)}</span><span className="lime">{reais(c.v)}</span></div>
              <div className="bar" style={{ height: 8 }}><span style={{ width: `${(c.v / Math.max(1, total6)) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      )}

      <div className="col" style={{ gap: 6 }}>
        <span className="muted" style={{ fontSize: 13, fontWeight: 600, paddingLeft: 4 }}>Gastos registrados</span>
        {!gastos.length && <div className="empty"><span>Nenhum gasto além de combustível. Toque no + para registrar manutenção, IPVA, seguro, lavagem…</span></div>}
        {gastos.map((x) => (
          <div key={x.id} className="card tight between" style={{ padding: '10px 8px 10px 14px', borderRadius: 18 }}>
            <span className="col" style={{ gap: 1 }}><span style={{ fontWeight: 600 }}>{x.descricao || nomeCat(x.categoria)}</span><span className="muted" style={{ fontSize: 11 }}>{nomeCat(x.categoria)} · {dataCurta(x.data)}</span></span>
            <span className="row" style={{ gap: 4 }}>
              <b>{reais(Number(x.valor))}</b>
              <button className="icon-btn" style={{ background: 'transparent', color: 'var(--muted)' }} aria-label="Apagar gasto" onClick={() => apagar(x)}><Icon name="trash" size={16} /></button>
            </span>
          </div>
        ))}
      </div>
      <p className="muted small center" style={{ margin: 0 }}>Combustível entra sozinho a partir dos abastecimentos.</p>
    </div>
  )
}
