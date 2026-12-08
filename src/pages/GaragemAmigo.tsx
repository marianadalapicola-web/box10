import { useParams } from 'react-router-dom'
import { useLoad } from '../lib/hooks'
import { supabase } from '../lib/supabase'
import { dec, int } from '../lib/format'
import { Icon } from '../components/Icon'
import { Avatar, Foto, Loading, TopBar } from '../components/ui'
import type { Profile, Vehicle } from '../lib/types'

export default function GaragemAmigo() {
  const { userId } = useParams()
  const q = useLoad(async () => {
    const [p, v, m] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId!).maybeSingle(),
      supabase.from('vehicles').select('*').eq('owner', userId!).order('created_at'),
      supabase.from('vehicle_mods').select('vehicle_id, nome').eq('owner', userId!),
    ])
    return { p: p.data as Profile | null, vs: (v.data || []) as Vehicle[], mods: (m.data || []) as { vehicle_id: string; nome: string }[] }
  }, [userId])

  if (q.loading) return <Loading />
  const d = q.data
  if (!d?.p) return <div className="screen"><TopBar title="Garagem" back /><p className="muted">Essa garagem não está disponível.</p></div>

  return (
    <div className="screen">
      <TopBar title="Garagem do amigo" back />
      <div className="row"><Avatar nome={d.p.nome} url={d.p.avatar_url} size={52} /><div className="col" style={{ gap: 2 }}><b style={{ fontSize: 20 }}>{d.p.nome}</b><span className="muted small">{d.vs.length} veículo(s)</span></div></div>
      {!d.vs.length && <div className="empty">Ainda não cadastrou nenhum veículo.</div>}
      {d.vs.map((v) => (
        <div key={v.id} className="card col" style={{ gap: 12, padding: 12 }}>
          <div style={{ height: 200, borderRadius: 18, overflow: 'hidden', background: 'var(--chip)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {v.capa_path ? <Foto path={v.capa_path} alt={v.nome} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name="car" size={40} color="var(--muted)" />}
          </div>
          <div className="col" style={{ gap: 2, padding: '0 4px' }}>
            <span className="lime" style={{ fontSize: 12, fontWeight: 600, letterSpacing: 1.5 }}>{v.tipo === 'carro' ? 'CARRO' : 'MOTO'}{v.ano ? ` · ${v.ano}` : ''}</span>
            <b style={{ fontSize: 20 }}>{v.nome}</b>
            {v.modelo && <span className="muted">{v.modelo}</span>}
          </div>
          <div className="grid3">
            <div className="card tight col" style={{ background: 'var(--card-2)', gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Potência</span><b>{v.potencia_cv ? `${int(v.potencia_cv)} cv` : '—'}</b></div>
            <div className="card tight col" style={{ background: 'var(--card-2)', gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>0 a 100</span><b>{v.zero_cem_s ? `${dec(Number(v.zero_cem_s))} s` : '—'}</b></div>
            <div className="card tight col" style={{ background: 'var(--card-2)', gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Rodagem</span><b>{int(v.odometro_km)} km</b></div>
          </div>
          {d.mods.some((m) => m.vehicle_id === v.id) && (
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>{d.mods.filter((m) => m.vehicle_id === v.id).map((m, i) => <span key={i} className="chip lime" style={{ cursor: 'default' }}>{m.nome}</span>)}</div>
          )}
        </div>
      ))}
    </div>
  )
}
