import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useGaragem, useLoad } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { situacao } from '../lib/manut'
import { dec, int, num } from '../lib/format'
import { tocar } from '../lib/sound'
import { apagarVeiculo } from '../lib/veiculo'
import { cardCarro } from '../lib/cards'
import { compartilharImagem } from '../lib/compartilhar'
import { urlFoto } from '../lib/fotos'
import Contador from '../components/Contador'
import { Icon } from '../components/Icon'
import { Foto, Loading, TopBar } from '../components/ui'
import { CORES } from '../lib/cores'
import type { FuelLog, Maintenance, Photo, Angulo } from '../lib/types'

const Car3D = lazy(() => import('../components/Car3D'))
const ANGULOS: Angulo[] = ['frente', 'lateral', 'traseira', 'interior']
const NOME_ANG: Record<Angulo, string> = { frente: 'Frente', lateral: 'Lateral', traseira: 'Traseira', interior: 'Interior' }

export default function Garagem() {
  const { toast, confirmar } = useApp()
  const g = useGaragem()
  const v = g.atual
  const [vista, setVista] = useState<'3d' | 'foto'>('3d')
  const [auto, setAuto] = useState(true)
  const [editKm, setEditKm] = useState<string | null>(null)

  const extra = useLoad(async () => {
    if (!v) return null
    const [f, m, c] = await Promise.all([
      supabase.from('vehicle_photos').select('*').eq('vehicle_id', v.id).order('created_at', { ascending: false }),
      supabase.from('maintenance_items').select('*').eq('vehicle_id', v.id),
      supabase.from('fuel_logs').select('*').eq('vehicle_id', v.id).order('data', { ascending: false }).limit(3),
    ])
    return { fotos: (f.data || []) as Photo[], manut: (m.data || []) as Maintenance[], comb: (c.data || []) as FuelLog[] }
  }, [v?.id])

  useEffect(() => {
    if (v && (v.tipo === 'moto' || v.capa_path)) setVista(v.tipo === 'moto' ? 'foto' : v.capa_path ? 'foto' : '3d')
  }, [v?.id])

  if (g.loading) return <Loading />
  if (!v) return <Navigate to="/garagem/novo" replace />

  const carro = v.tipo === 'carro'
  const em3d = carro && vista === '3d'
  const fotos = extra.data?.fotos || []
  const porAngulo = (a: Angulo) => fotos.find((f) => f.angulo === a)
  const comb = extra.data?.comb || []
  const media = comb.length ? comb.reduce((s, c) => s + c.km_rodados / c.litros, 0) / comb.length : null
  const prox = (extra.data?.manut || []).map((m) => ({ m, s: situacao(m, v) })).sort((a, b) => a.s.ordem - b.s.ordem)[0]

  const salvar = async (campos: Record<string, unknown>) => {
    const { error } = await supabase.from('vehicles').update(campos).eq('id', v.id)
    if (error) return toast(errMsg(error), true)
    g.reload()
  }
  const usarCapa = async (path: string) => { await salvar({ capa_path: path }); setVista('foto'); toast('Capa atualizada') }
  const apagar = async () => {
    const ok = await confirmar({ titulo: `Apagar "${v.nome}"?`, texto: 'Fotos, manutenção, abastecimentos e modificações dele também serão apagados. Não dá para desfazer.', sim: 'Apagar', perigo: true })
    if (!ok) return
    try { await apagarVeiculo(v) } catch (e) { return toast(errMsg(e), true) }
    toast('Veículo apagado')
    g.reload()
  }
  const compartilhar = async () => {
    try {
      const foto = await urlFoto(v.capa_path)
      const dados = [
        { k: 'Potência', v: v.potencia_cv ? `${int(v.potencia_cv)} CV` : '—' },
        { k: 'Consumo', v: media ? `${dec(media)} KM/L` : '—' },
        { k: v.ano ? 'Ano' : 'Rodagem', v: v.ano || `${int(v.odometro_km)} KM` },
      ]
      const img = await cardCarro({ tipo: carro ? 'Carro' : 'Moto', nome: v.nome, modelo: v.modelo || '', foto, dados })
      await compartilharImagem(img, 'box10-garagem', `Minha garagem no Box 10: ${v.nome}`)
    } catch (e) { toast(errMsg(e), true) }
  }
  const salvarKm = async () => {
    const km = Math.round(num(editKm || ''))
    setEditKm(null)
    if (km > 0) await salvar({ odometro_km: km })
  }

  return (
    <div className="screen">
      <TopBar title="Minha garagem" right={<Link to="/garagem/manutencao" className="icon-btn" aria-label="Manutenção"><Icon name="wrench" size={18} /></Link>} />

      <div className="row" style={{ overflowX: 'auto', gap: 6, paddingBottom: 2 }}>
          {g.lista.map((x) => (
            <button key={x.id} className={'chip' + (x.id === v.id ? ' lime' : '')} onClick={() => g.escolher(x.id)}>{x.nome}</button>
          ))}
          <Link to="/garagem/novo" className="chip" aria-label="Adicionar veículo"><Icon name="plus" size={16} />Veículo</Link>
      </div>

      <div className="stage">
        {em3d && <Suspense fallback={null}><Car3D cor={v.cor} auto={auto} /></Suspense>}
        {!em3d && (v.capa_path ? <Foto path={v.capa_path} alt={`Foto do ${v.nome}`} className="photo" /> : (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--muted)' }}>
            <Icon name="camera" size={32} />
            <span style={{ fontSize: 14 }}>{carro ? 'Adicione a foto do seu carro' : 'Adicione a foto da sua moto'}</span>
            <Link to="/garagem/foto" className="btn lime small">Adicionar foto ↗</Link>
          </div>
        ))}
        {!em3d && v.capa_path && <><div className="shade-top" /><div className="shade-bottom" /></>}

        <div style={{ position: 'absolute', left: 18, top: 16, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="lime" style={{ fontSize: 12, fontWeight: 600, letterSpacing: 1.5 }}>{carro ? 'CARRO' : 'MOTO'}{v.modelo ? ` · ${v.modelo.toUpperCase()}` : ''}</span>
          <Link to="/garagem/ficha" style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)' }}>{v.nome} <span className="lime" style={{ fontSize: 13 }}>Ficha ↗</span></Link>
          {em3d && <span className="muted small">Arraste para girar</span>}
        </div>

        {em3d && (
          <div style={{ position: 'absolute', right: 8, top: 8, display: 'flex', flexDirection: 'column' }}>
            {Object.entries(CORES).map(([id, c]) => (
              <button key={id} onClick={() => { tocar('clique'); salvar({ cor: id }) }} aria-label={'Cor ' + c.nome} style={{ width: 44, height: 44, border: 0, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: c.hex, boxShadow: v.cor === id ? '0 0 0 2px #0b0b0c, 0 0 0 4px #c8f031' : '0 0 0 1px #3a3a3e' }} />
              </button>
            ))}
          </div>
        )}

        {carro && (
          <div style={{ position: 'absolute', left: 12, bottom: 22, height: 44, borderRadius: 22, background: 'rgba(26,26,28,.92)', border: '1px solid var(--line-2)', padding: 3, display: 'flex', gap: 2 }}>
            {(['3d', 'foto'] as const).map((k) => (
              <button key={k} onClick={() => { tocar(k === '3d' ? 'motor' : 'clique'); setVista(k) }} style={{ width: 58, border: 0, borderRadius: 19, fontSize: 13, fontWeight: 700, cursor: 'pointer', background: vista === k ? 'var(--lime)' : 'transparent', color: vista === k ? 'var(--bg)' : 'var(--text)' }}>{k === '3d' ? '3D' : 'Foto'}</button>
            ))}
          </div>
        )}

        {em3d && (
          <button onClick={() => setAuto(!auto)} aria-label="Girar automaticamente" aria-pressed={auto} style={{ position: 'absolute', right: 12, bottom: 18, width: 56, height: 64, border: 0, padding: 0, background: 'transparent', cursor: 'pointer' }}>
            <svg width="56" height="64" viewBox="0 0 64 72" aria-hidden="true"><path d="M32 2c14 0 28 8 28 22 0 18-14 36-28 46C18 60 4 42 4 24 4 10 18 2 32 2z" fill="#1a1a1c" stroke="#2e2e32" strokeWidth="2" /><path d="M22 34a10 10 0 1 0 4-8M22 22v6h6" fill="none" stroke={auto ? '#c8f031' : '#6e6e73'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
        {em3d && <span style={{ position: 'absolute', left: 0, right: 0, bottom: 4, textAlign: 'center', fontSize: 9, color: 'var(--muted-2)', pointerEvents: 'none' }}>Modelo 3D: Car Concept · Eric Chadwick / DGG · CC BY 4.0</span>}
      </div>

      <div className="row" style={{ gap: 8 }}>
        {ANGULOS.map((a) => {
          const f = porAngulo(a)
          const capa = f && f.path === v.capa_path
          return f ? (
            <button key={a} onClick={() => usarCapa(f.path)} aria-label={`Usar foto ${NOME_ANG[a]} como capa`} style={{ flex: 1, height: 56, borderRadius: 16, overflow: 'hidden', border: capa ? '2px solid var(--lime)' : '0', padding: 0, position: 'relative', background: 'var(--card)', cursor: 'pointer' }}>
              <Foto path={f.path} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <span style={{ position: 'absolute', left: 0, right: 0, bottom: 3, fontSize: 9, fontWeight: 700, color: '#fff', textShadow: '0 1px 3px #000' }}>{NOME_ANG[a]}</span>
            </button>
          ) : (
            <Link key={a} to={`/garagem/foto?angulo=${a}`} style={{ flex: 1, height: 56, borderRadius: 16, background: 'var(--card)', color: 'var(--muted-2)', fontSize: 10, fontWeight: 600, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 6 }}>{NOME_ANG[a]}</Link>
          )
        })}
        <Link to="/garagem/foto" aria-label="Adicionar foto" style={{ width: 56, height: 56, borderRadius: 16, border: '2px dashed var(--lime)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--lime)', flexShrink: 0 }}><Icon name="plus" size={22} stroke={2.4} /></Link>
      </div>

      <div className="grid3">
        {editKm === null ? (
          <button className="card tight col" style={{ gap: 4, border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setEditKm(String(v.odometro_km || ''))}>
            <span className="muted" style={{ fontSize: 11 }}>Rodagem ✎</span>
            <span style={{ fontSize: 16, fontWeight: 700 }}><Contador valor={v.odometro_km} /> km</span>
          </button>
        ) : (
          <div className="card tight col" style={{ gap: 4 }}>
            <input className="input" autoFocus inputMode="numeric" aria-label="Quilometragem atual" value={editKm} onChange={(e) => setEditKm(e.target.value)} onBlur={salvarKm} onKeyDown={(e) => e.key === 'Enter' && salvarKm()} style={{ height: 36, fontSize: 14, padding: '0 8px', borderRadius: 10 }} />
          </div>
        )}
        <Link to="/garagem/combustivel" className="card tight col" style={{ gap: 4, color: 'var(--text)' }}>
          <span className="muted" style={{ fontSize: 11 }}>Consumo</span>
          <span className="lime" style={{ fontSize: 16, fontWeight: 700 }}>{media ? `${dec(media)} km/L` : '—'}</span>
        </Link>
        <Link to="/garagem/manutencao" className="card tight col" style={{ gap: 4, color: 'var(--text)' }}>
          <span className="muted" style={{ fontSize: 11 }}>{prox ? prox.m.nome : 'Manutenção'}</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: prox?.s.alerta ? 'var(--lime)' : 'var(--text)' }}>{prox ? prox.s.texto.split(' · ')[0].replace(/^Faltam /, '') : 'Cadastrar'}</span>
        </Link>
      </div>

      <div className="grid2">
        <Link to="/garagem/gastos" className="card light" style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 14, borderRadius: 22, color: 'var(--bg)' }}>
          <span className="display" style={{ fontSize: 22 }}>GASTOS ↗</span>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#4a4a4f' }}>Quanto o {v.tipo === 'carro' ? 'carro' : 'moto'} custa por mês</span>
        </Link>
        <Link to="/garagem/comparar" className="card outline hatch" style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 14, borderRadius: 22, color: 'var(--text)' }}>
          <span className="display lime" style={{ fontSize: 22 }}>VS ↗</span>
          <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Comparar com os amigos</span>
        </Link>
      </div>

      <button className="btn outline block" onClick={compartilhar}><Icon name="share" size={18} />Compartilhar meu {carro ? 'carro' : 'moto'}</button>

      <div className="row" style={{ gap: 8 }}>
        <Link to="/garagem/ficha" className="btn small" style={{ flex: 1 }}><Icon name="edit" size={16} />Editar ficha</Link>
        <button className="btn small" style={{ flex: 1, color: 'var(--danger)' }} onClick={apagar}><Icon name="trash" size={16} />Apagar veículo</button>
      </div>
    </div>
  )
}
