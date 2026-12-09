import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useGaragem, useLoad } from '../lib/hooks'
import { supabase } from '../lib/supabase'
import { dec } from '../lib/format'
import { Foto, Loading, TopBar } from '../components/ui'
import type { Vehicle } from '../lib/types'
import { linkOutroApp } from '../lib/qual'


type V2 = Vehicle & { profiles: { nome: string } | null }
const LINHAS: { k: keyof Vehicle; nome: string; un: string; maior: boolean }[] = [
  { k: 'potencia_cv', nome: 'POTÊNCIA', un: ' cv', maior: true },
  { k: 'torque_kgfm', nome: 'TORQUE', un: ' kgfm', maior: true },
  { k: 'zero_cem_s', nome: '0 A 100', un: ' s', maior: false },
  { k: 'porta_malas_l', nome: 'PORTA-MALAS', un: ' L', maior: true },
]

function Lado({ v, dono, lime }: { v: Vehicle | null; dono: string; lime?: boolean }) {
  return (
    <div className="card tight col" style={{ gap: 8, background: lime ? 'var(--lime)' : 'var(--card)', color: lime ? 'var(--bg)' : 'var(--text)', borderRadius: 22 }}>
      <div style={{ height: 80, borderRadius: 14, background: lime ? 'rgba(11,11,12,.12)' : 'var(--chip)', overflow: 'hidden' }}>
        {v?.capa_path && <Foto path={v.capa_path} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      </div>
      <span className="display" style={{ fontSize: 20 }}>{(v?.nome || 'ESCOLHA').toUpperCase()}</span>
      <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.8 }}>{v ? `${dono}${v.modelo ? ' · ' + v.modelo : ''}` : 'um veículo abaixo'}</span>
    </div>
  )
}

export default function Comparador() {
  const { session } = useApp()
  const uid = session!.user.id
  const g = useGaragem()
  const eu = g.atual
  const [rivalId, setRivalId] = useState<string | null>(null)

  const outros = useLoad(async () => {
    const { data } = await supabase.from('vehicles').select('*, profiles(nome)').order('created_at')
    return ((data || []) as V2[]).filter((x) => x.id !== eu?.id)
  }, [eu?.id])

  if (g.loading) return <Loading />
  if (!eu) return <Navigate to="/garagem/novo" replace />
  const lista = outros.data || []
  const rival = lista.find((x) => x.id === rivalId) || lista[0] || null

  let ganhos = 0, validos = 0
  const linhas = LINHAS.map((l) => {
    const a = eu[l.k] as number | null, b = rival ? (rival[l.k] as number | null) : null
    if (a == null || b == null) return { ...l, a, b, w: 50, ganho: null as boolean | null }
    validos++
    const ganho = l.maior ? a >= b : a <= b
    if (ganho) ganhos++
    const w = l.maior ? (a / (a + b)) * 100 : (b / (a + b)) * 100
    return { ...l, a, b, w, ganho }
  })

  return (
    <div className="screen">
      <TopBar title="Comparador" back="/garagem/ficha" />
      <div className="grid2" style={{ position: 'relative' }}>
        <Lado v={eu} dono="Você" lime />
        <Lado v={rival} dono={rival?.owner === uid ? 'Você' : rival?.profiles?.nome || 'Amigo'} />
        <span className="display lime" style={{ position: 'absolute', left: '50%', top: 46, transform: 'translateX(-50%)', width: 40, height: 40, borderRadius: '50%', background: 'var(--bg)', border: '2px solid var(--lime)', fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>VS</span>
      </div>

      {lista.length ? (
        <div className="row" style={{ overflowX: 'auto', gap: 6, paddingBottom: 2 }}>
          {lista.map((x) => (
            <button key={x.id} className={'chip' + (rival?.id === x.id ? ' on' : '')} onClick={() => setRivalId(x.id)} style={{ flexShrink: 0 }}>
              {x.nome}{x.owner !== uid && x.profiles ? ` · ${x.profiles.nome.split(' ')[0]}` : ''}
            </button>
          ))}
        </div>
      ) : (
        <div className="empty">
          <span>Ainda não há outro veículo para comparar. Quando seus amigos dos grupos cadastrarem os deles, eles aparecem aqui.</span>
          {linkOutroApp() && <a href={linkOutroApp()} target="_blank" rel="noreferrer" className="btn lime small">Chamar a galera no Box 10 Futebol</a>}
        </div>
      )}

      <div className="card light col" style={{ gap: 12 }}>
        <div className="between"><span className="display" style={{ fontSize: 18 }}>FICHA LADO A LADO</span><span style={{ fontSize: 11, fontWeight: 800, color: '#3a3a3e' }}>{validos ? `VOCÊ VENCE ${ganhos} DE ${validos}` : ''}</span></div>
        {linhas.map((l) => (
          <div key={l.nome} className="col" style={{ gap: 4 }}>
            <div className="between" style={{ fontSize: 12, fontWeight: 800 }}><span>{l.a != null ? dec(Number(l.a), l.k === 'zero_cem_s' || l.k === 'torque_kgfm' ? 1 : 0) + l.un : '—'}</span><span style={{ color: '#4a4a4f', letterSpacing: 0.5 }}>{l.nome}</span><span>{l.b != null ? dec(Number(l.b), l.k === 'zero_cem_s' || l.k === 'torque_kgfm' ? 1 : 0) + l.un : '—'}</span></div>
            <div className="row" style={{ gap: 4, height: 8 }}>
              <span style={{ width: `${l.w}%`, height: 8, borderRadius: 4, background: l.ganho === null ? '#d4d4ce' : l.ganho ? '#8db300' : '#b8b8b2' }} />
              <span style={{ flex: 1, height: 8, borderRadius: 4, background: l.ganho === null ? '#d4d4ce' : l.ganho ? '#b8b8b2' : '#0b0b0c' }} />
            </div>
          </div>
        ))}
      </div>
      <p className="muted small center" style={{ margin: 0 }}>Os números vêm da ficha de cada veículo. Campos vazios ficam fora da conta.</p>
    </div>
  )
}
