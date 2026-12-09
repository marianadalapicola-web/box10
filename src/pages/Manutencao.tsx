import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useGaragem, useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { situacao, SUGESTOES } from '../lib/manut'
import { hojeISO, num } from '../lib/format'
import { tocar } from '../lib/sound'
import { avisosDisponiveis, avisosLigados, ligarAvisos, desligarAvisos } from '../lib/avisos'
import { Icon } from '../components/Icon'
import { Loading, Switch, TopBar } from '../components/ui'
import type { Maintenance } from '../lib/types'

export default function Manutencao() {
  const { toast, session } = useApp()
  const g = useGaragem()
  const v = g.atual
  const [aberto, setAberto] = useState<string | null>(null)
  const [form, setForm] = useState({ nome: '', km: '', dias: '', ultimoKm: '', ultimaData: '' })
  const [novo, setNovo] = useState(false)
  const [avisos, setAvisos] = useState(avisosLigados())
  const [custo, setCusto] = useState('')

  const q = useLoad(async () => {
    if (!v) return [] as Maintenance[]
    const { data, error } = await supabase.from('maintenance_items').select('*').eq('vehicle_id', v.id).order('created_at')
    if (error) throw error
    return (data || []) as Maintenance[]
  }, [v?.id])

  if (g.loading) return <Loading />
  if (!v) return <Navigate to="/garagem/novo" replace />

  const itens = (q.data || []).map((m) => ({ m, s: situacao(m, v) })).sort((a, b) => a.s.ordem - b.s.ordem)
  const comData = itens.filter((i) => i.m.ultima_data || i.m.ultimo_km != null)
  const saude = comData.length ? Math.round(100 * comData.filter((i) => !i.s.vencido).length / comData.length - 10 * comData.filter((i) => i.s.alerta && !i.s.vencido).length / comData.length) : null

  const abrir = (m: Maintenance) => {
    if (aberto === m.id) return setAberto(null)
    setNovo(false)
    setAberto(m.id)
    setForm({ nome: m.nome, km: m.intervalo_km ? String(m.intervalo_km) : '', dias: m.intervalo_dias ? String(m.intervalo_dias) : '', ultimoKm: m.ultimo_km != null ? String(m.ultimo_km) : '', ultimaData: m.ultima_data || '' })
  }
  const campos = () => ({
    nome: form.nome.trim() || 'Item', intervalo_km: form.km ? Math.round(num(form.km)) : null, intervalo_dias: form.dias ? Math.round(num(form.dias)) : null,
    ultimo_km: form.ultimoKm ? Math.round(num(form.ultimoKm)) : null, ultima_data: form.ultimaData || null,
  })
  const salvar = async (id: string) => {
    const { error } = await supabase.from('maintenance_items').update(campos()).eq('id', id)
    if (error) return toast(errMsg(error), true)
    setAberto(null); q.reload()
  }
  const feito = async (m: Maintenance) => {
    const { error } = await supabase.from('maintenance_items').update({ ultimo_km: v.odometro_km, ultima_data: hojeISO() }).eq('id', m.id)
    if (error) return toast(errMsg(error), true)
    const c = num(custo)
    if (c > 0) await supabase.from('vehicle_expenses').insert({ vehicle_id: v.id, owner: session!.user.id, categoria: /ipva|licenciamento/i.test(m.nome) ? 'documentos' : 'manutencao', descricao: m.nome, valor: c })
    setCusto('')
    tocar('motor'); toast(`${m.nome} registrado · +20 XP`)
    setAberto(null); q.reload()
  }
  const apagar = async (id: string) => { await supabase.from('maintenance_items').delete().eq('id', id); setAberto(null); q.reload() }
  const criar = async () => {
    const { error } = await supabase.from('maintenance_items').insert({ ...campos(), vehicle_id: v.id, owner: session!.user.id })
    if (error) return toast(errMsg(error), true)
    setNovo(false); q.reload()
  }
  const trocarAvisos = async (on: boolean) => {
    if (on) { const ok = await ligarAvisos(); setAvisos(ok); if (!ok) toast('Permita as notificações no navegador', true) }
    else { desligarAvisos(); setAvisos(false) }
  }

  const formulario = (m?: Maintenance) => (
    <div className="card col" style={{ gap: 10, marginTop: -4 }}>
      {!m && <label className="field">ITEM<input className="input" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Troca de óleo" /></label>}
      {!m && <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>{SUGESTOES.map((s) => <button key={s.nome} className="chip" onClick={() => setForm({ ...form, nome: s.nome, km: s.intervalo_km ? String(s.intervalo_km) : '', dias: s.intervalo_dias ? String(s.intervalo_dias) : '' })}>{s.nome}</button>)}</div>}
      <div className="grid2">
        <label className="field">A CADA (KM)<input className="input" inputMode="numeric" value={form.km} onChange={(e) => setForm({ ...form, km: e.target.value })} placeholder="10000" /></label>
        <label className="field">A CADA (DIAS)<input className="input" inputMode="numeric" value={form.dias} onChange={(e) => setForm({ ...form, dias: e.target.value })} placeholder="365" /></label>
        <label className="field">ÚLTIMA VEZ (KM)<input className="input" inputMode="numeric" value={form.ultimoKm} onChange={(e) => setForm({ ...form, ultimoKm: e.target.value })} placeholder={String(v.odometro_km || '')} /></label>
        <label className="field">ÚLTIMA VEZ (DATA)<input className="input" type="date" value={form.ultimaData} onChange={(e) => setForm({ ...form, ultimaData: e.target.value })} /></label>
      </div>
      {m && <label className="field">QUANTO CUSTOU? (OPCIONAL, ENTRA EM GASTOS)<input className="input" inputMode="decimal" value={custo} onChange={(e) => setCusto(e.target.value)} placeholder="R$ 0,00" /></label>}
      {m ? (
        <div className="row">
          <button className="btn lime" style={{ flex: 2 }} onClick={() => feito(m)}><Icon name="check" size={18} />Feito hoje</button>
          <button className="btn light" style={{ flex: 1 }} onClick={() => salvar(m.id)}>Salvar</button>
          <button className="icon-btn ghost" aria-label="Apagar item" onClick={() => apagar(m.id)}><Icon name="trash" size={18} /></button>
        </div>
      ) : <button className="btn lime block" onClick={criar}>Adicionar item</button>}
    </div>
  )

  return (
    <div className="screen">
      <TopBar title="Manutenção" back="/garagem" right={<button className="icon-btn lime" aria-label="Adicionar item" onClick={() => { setAberto(null); setNovo(!novo); setForm({ nome: '', km: '', dias: '', ultimoKm: '', ultimaData: '' }) }}><Icon name="plus" size={18} stroke={2.6} /></button>} />

      <div className="card light col" style={{ gap: 10 }}>
        <div className="between" style={{ alignItems: 'baseline' }}>
          <span className="row" style={{ alignItems: 'baseline', gap: 6 }}>
            <span style={{ fontSize: 54, fontWeight: 800, letterSpacing: -2, lineHeight: 1 }}>{saude == null ? '—' : `${Math.max(0, saude)}%`}</span>
            <span style={{ fontSize: 18, color: '#6a6a70', fontWeight: 500 }}>/ saúde</span>
          </span>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#3a3a3e' }}>{v.nome}</span>
        </div>
        <div className="row" style={{ alignItems: 'flex-end', gap: 6, height: 48 }}>
          {itens.map(({ m, s }) => (
            <span key={m.id} title={m.nome} style={{ flex: 1, height: s.vencido ? 6 : s.alerta ? 16 : (m.ultima_data || m.ultimo_km != null) ? 44 : 24, borderRadius: 6, background: s.vencido ? '#0b0b0c' : s.alerta ? '#c8f031' : '#b8b8b2' }} />
          ))}
        </div>
        <span style={{ fontSize: 12, color: '#4a4a4f' }}>{saude == null ? 'Registre a última vez de cada item para calcular' : 'Barra baixa = perto de vencer'}</span>
      </div>

      {novo && formulario()}

      <div className="card col" style={{ gap: 8 }}>
        <div className="between" style={{ padding: '0 4px 4px' }}><span style={{ fontSize: 20, fontWeight: 700 }}>Itens</span><span className="muted small">Toque para editar</span></div>
        {!itens.length && <span className="muted">Nenhum item. Toque no + para adicionar.</span>}
        {itens.map(({ m, s }) => (
          <div key={m.id} className="col" style={{ gap: 8 }}>
            <button className="list-pill hatch" onClick={() => abrir(m)}>
              <span className="col" style={{ gap: 1, alignItems: 'flex-start' }}><span style={{ fontSize: 14, fontWeight: 600 }}>{m.nome}</span><span className="muted" style={{ fontSize: 11 }}>{s.texto}</span></span>
              <span className="status" style={{ background: s.vencido ? 'var(--text)' : s.alerta ? 'var(--lime)' : 'transparent', color: s.vencido || s.alerta ? 'var(--bg)' : 'var(--text)' }}>{s.vencido ? 'Vencido' : s.alerta ? 'Atenção' : 'Em dia'}</span>
            </button>
            {aberto === m.id && formulario(m)}
          </div>
        ))}
      </div>

      {avisosDisponiveis() && <div className="card tight between" style={{ paddingLeft: 18 }}>
        <span className="col" style={{ gap: 2 }}><span style={{ fontSize: 14, fontWeight: 600 }}>Avisar neste aparelho</span><span className="muted small">Ao abrir o app, quando faltar 500 km ou 15 dias</span></span>
        <Switch on={avisos} onChange={trocarAvisos} label="Avisar neste aparelho" />
      </div>}
    </div>
  )
}
