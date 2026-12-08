import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useGaragem, useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { num } from '../lib/format'
import { Icon } from '../components/Icon'
import { Foto, Loading, TopBar } from '../components/ui'

const CAMPOS: { k: string; nome: string; ph: string; numero?: boolean }[] = [
  { k: 'modelo', nome: 'Marca e modelo', ph: 'Ex.: Fiat Pulse' },
  { k: 'ano', nome: 'Ano', ph: 'Ex.: 2022' },
  { k: 'motor', nome: 'Motor', ph: 'Ex.: 1.0 turbo' },
  { k: 'potencia_cv', nome: 'Potência (cv)', ph: 'Ex.: 130', numero: true },
  { k: 'torque_kgfm', nome: 'Torque (kgfm)', ph: 'Ex.: 20,4', numero: true },
  { k: 'zero_cem_s', nome: '0 a 100 (s)', ph: 'Ex.: 9,4', numero: true },
  { k: 'porta_malas_l', nome: 'Porta-malas (L)', ph: 'Ex.: 370', numero: true },
  { k: 'cambio', nome: 'Câmbio', ph: 'Ex.: automático' },
  { k: 'combustivel', nome: 'Combustível', ph: 'Ex.: flex' },
]

export default function Ficha() {
  const { toast, session } = useApp()
  const nav = useNavigate()
  const g = useGaragem()
  const v = g.atual
  const [vals, setVals] = useState<Record<string, string>>({})
  const [nome, setNome] = useState('')
  const [placa, setPlaca] = useState('')
  const [novo, setNovo] = useState('')
  const [salvando, setSalvando] = useState(false)

  const mods = useLoad(async () => {
    if (!v) return []
    const { data } = await supabase.from('vehicle_mods').select('*').eq('vehicle_id', v.id).order('created_at')
    return (data || []) as { id: string; nome: string }[]
  }, [v?.id])

  useEffect(() => {
    if (!v) return
    const o: Record<string, string> = {}
    CAMPOS.forEach((c) => { const x = (v as unknown as Record<string, unknown>)[c.k]; o[c.k] = x == null ? '' : c.numero ? String(x).replace('.', ',') : String(x) })
    setVals(o); setNome(v.nome)
    supabase.from('vehicle_private').select('placa').eq('vehicle_id', v.id).maybeSingle().then(({ data }) => setPlaca(data?.placa || ''))
  }, [v?.id])

  if (g.loading) return <Loading />
  if (!v) return <Navigate to="/garagem/novo" replace />

  const preenchidos = CAMPOS.filter((c) => (vals[c.k] || '').trim()).length + (placa.trim() ? 1 : 0)

  const salvar = async () => {
    setSalvando(true)
    const up: Record<string, unknown> = { nome: nome.trim() || v.nome }
    CAMPOS.forEach((c) => { const t = (vals[c.k] || '').trim(); up[c.k] = t ? (c.numero ? num(t) : t) : null })
    const { error } = await supabase.from('vehicles').update(up).eq('id', v.id)
    const { error: e2 } = await supabase.from('vehicle_private').upsert({ vehicle_id: v.id, owner: session!.user.id, placa: placa.trim().toUpperCase() || null })
    setSalvando(false)
    if (error || e2) return toast(errMsg(error || e2), true)
    toast('Ficha salva')
    g.reload()
  }

  const addMod = async () => {
    const t = novo.trim()
    if (!t) return
    const { error } = await supabase.from('vehicle_mods').insert({ vehicle_id: v.id, owner: session!.user.id, nome: t.slice(0, 60) })
    if (error) return toast(errMsg(error), true)
    setNovo(''); mods.reload()
  }
  const tirarMod = async (id: string) => { await supabase.from('vehicle_mods').delete().eq('id', id); mods.reload() }

  const apagar = async () => {
    if (!window.confirm(`Tirar "${v.nome}" da garagem? Fotos, manutenção e abastecimentos dele também serão apagados.`)) return
    const { data: fotos } = await supabase.from('vehicle_photos').select('path').eq('vehicle_id', v.id)
    const { error } = await supabase.from('vehicles').delete().eq('id', v.id)
    if (error) return toast(errMsg(error), true)
    if (fotos?.length) await supabase.storage.from('fotos').remove(fotos.map((f) => f.path))
    toast('Veículo removido')
    nav('/garagem', { replace: true })
  }

  return (
    <div className="screen">
      <TopBar title="Ficha do veículo" back="/garagem" right={<Link to="/garagem/comparar" className="btn lime small" style={{ height: 44, borderRadius: 22 }}>Comparar ↗</Link>} />

      <div className="card tight row">
        <div style={{ width: 110, height: 76, borderRadius: 16, background: 'var(--chip)', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {v.capa_path ? <Foto path={v.capa_path} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name={v.tipo === 'carro' ? 'car' : 'camera'} color="var(--muted)" />}
        </div>
        <div className="col grow" style={{ gap: 4 }}>
          <span className="lime" style={{ fontSize: 12, fontWeight: 600, letterSpacing: 1.5 }}>{v.tipo === 'carro' ? 'CARRO' : 'MOTO'}</span>
          <input className="input" aria-label="Apelido" value={nome} onChange={(e) => setNome(e.target.value)} style={{ height: 38, fontSize: 18, fontWeight: 700, padding: '0 10px', borderRadius: 12, background: 'transparent' }} />
          <span className="muted small">{preenchidos} de {CAMPOS.length + 1} campos preenchidos</span>
        </div>
      </div>

      <div className="grid2">
        {CAMPOS.map((c) => (
          <label key={c.k} className="card tight col" style={{ gap: 4, fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>{c.nome}
            <input value={vals[c.k] || ''} onChange={(e) => setVals({ ...vals, [c.k]: e.target.value })} placeholder={c.ph} inputMode={c.numero ? 'decimal' : undefined} style={{ border: 0, background: 'transparent', color: 'var(--text)', fontSize: 16, fontWeight: 700, padding: 0, width: '100%', outline: 'none' }} />
          </label>
        ))}
        <label className="card tight col" style={{ gap: 4, fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>Placa (só você vê)
          <input value={placa} onChange={(e) => setPlaca(e.target.value)} placeholder="ABC1D23" style={{ border: 0, background: 'transparent', color: 'var(--text)', fontSize: 16, fontWeight: 700, padding: 0, width: '100%', outline: 'none', textTransform: 'uppercase' }} />
        </label>
      </div>
      <button className="btn lime block" disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar ficha'}</button>

      <div className="card outline hatch col" style={{ gap: 10 }}>
        <div className="between"><b>Modificações</b><span className="muted small">{(mods.data || []).length} {(mods.data || []).length === 1 ? 'item' : 'itens'}</span></div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {(mods.data || []).map((m) => (
            <button key={m.id} className="chip lime" onClick={() => tirarMod(m.id)} aria-label={`Remover ${m.nome}`}>{m.nome} ×</button>
          ))}
        </div>
        <div className="row" style={{ gap: 6 }}>
          <input className="input" value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addMod()} placeholder="Ex.: rodas aro 18" aria-label="Nova modificação" style={{ height: 44, borderRadius: 22, fontSize: 14 }} />
          <button className="btn light small" style={{ height: 44 }} onClick={addMod}>Adicionar</button>
        </div>
      </div>

      <button className="btn block" style={{ color: 'var(--danger)' }} onClick={apagar}><Icon name="trash" size={18} />Tirar da garagem</button>
    </div>
  )
}
