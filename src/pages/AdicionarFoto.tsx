import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../lib/app'
import { useGaragem } from '../lib/hooks'
import { supabase, errMsg } from '../lib/supabase'
import { enviarFoto } from '../lib/fotos'
import { tocar } from '../lib/sound'
import { Icon } from '../components/Icon'
import { Loading, Switch } from '../components/ui'
import type { Angulo } from '../lib/types'

const ANG: { id: Angulo; nome: string; dica: (c: boolean) => string }[] = [
  { id: 'frente', nome: 'Frente', dica: () => 'De frente · faróis no centro' },
  { id: 'lateral', nome: 'Lateral', dica: (c) => (c ? 'Carro inteiro de lado · boa luz' : 'Moto inteira de lado · boa luz') },
  { id: 'traseira', nome: 'Traseira', dica: () => 'De trás · lanternas no centro' },
  { id: 'interior', nome: 'Interior', dica: () => 'Do banco de trás · painel visível' },
]
const OW = 1600, OH = 1200

function Contorno({ carro }: { carro: boolean }) {
  return carro ? (
    <svg width="100%" viewBox="0 0 320 132" style={{ maxWidth: 340 }} aria-hidden="true"><g fill="none" stroke="#c8f031" strokeWidth="2.5" strokeDasharray="8 6" strokeLinejoin="round"><path d="M54 98 L12 98 L14 74 Q18 62 40 58 L92 50 Q118 24 150 20 L206 20 Q232 22 254 46 L296 56 Q312 60 312 76 L312 98 L272 98 M228 98 L98 98" /><path d="M104 50 L148 28 L204 28 Q224 30 238 48 Z" /><circle cx="76" cy="100" r="22" /><circle cx="250" cy="100" r="22" /></g></svg>
  ) : (
    <svg width="100%" viewBox="0 0 320 150" style={{ maxWidth: 320 }} aria-hidden="true"><g fill="none" stroke="#c8f031" strokeWidth="2.5" strokeDasharray="8 6" strokeLinecap="round" strokeLinejoin="round"><circle cx="66" cy="108" r="36" /><circle cx="254" cy="108" r="36" /><path d="M66 108 L118 70 L178 64 L206 44 L236 48 L254 108 M118 70 L100 50 L150 46 L178 64 M206 44 L220 22 L240 20" /></g></svg>
  )
}

export default function AdicionarFoto() {
  const { toast, session } = useApp()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const g = useGaragem()
  const v = g.atual
  const [ang, setAng] = useState<Angulo>((params.get('angulo') as Angulo) || 'lateral')
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [camErro, setCamErro] = useState(false)
  const [flash, setFlash] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const arquivo = useRef<HTMLInputElement>(null)

  const pararCamera = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null }, [])

  useEffect(() => {
    if (img) return
    let vivo = true
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (!vivo) { s.getTracks().forEach((t) => t.stop()); return }
        stream.current = s
        if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}) }
      })
      .catch(() => setCamErro(true))
    if (!navigator.mediaDevices) setCamErro(true)
    return () => { vivo = false; pararCamera() }
  }, [img, pararCamera])

  useEffect(() => {
    const track = stream.current?.getVideoTracks()[0]
    const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined
    if (caps?.torch) track!.applyConstraints({ advanced: [{ torch: flash } as MediaTrackConstraintSet] }).catch(() => {})
  }, [flash])

  const capturar = () => {
    const vd = video.current
    if (!vd || !vd.videoWidth) return arquivo.current?.click()
    const c = document.createElement('canvas')
    c.width = vd.videoWidth; c.height = vd.videoHeight
    c.getContext('2d')!.drawImage(vd, 0, 0)
    const i = new Image()
    i.onload = () => { tocar('clique'); pararCamera(); setImg(i) }
    i.src = c.toDataURL('image/jpeg', 0.92)
  }

  const abrirArquivo = (f: File | undefined) => {
    if (!f) return
    const i = new Image()
    i.onload = () => { pararCamera(); setImg(i) }
    i.onerror = () => toast('Não consegui abrir essa imagem', true)
    i.src = URL.createObjectURL(f)
  }

  if (g.loading) return <Loading />
  if (!v) return <Navigate to="/garagem/novo" replace />
  const carro = v.tipo === 'carro'
  const a = ANG.find((x) => x.id === ang)!

  if (img) return <Editor img={img} carro={carro} angulo={ang} onRefazer={() => setImg(null)} onSalvo={() => nav('/garagem')} vehicleId={v.id} userId={session!.user.id} temCapa={!!v.capa_path} />

  return (
    <div style={{ position: 'relative', minHeight: '100dvh', maxWidth: 480, margin: '0 auto', background: '#1c1c1f', overflow: 'hidden' }}>
      {!camErro && <video ref={video} playsInline muted style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
      {camErro && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', padding: 40, textAlign: 'center', fontSize: 14 }}>Câmera indisponível. Toque no botão grande para tirar a foto ou escolha da galeria.</div>}
      <div className="shade-top" style={{ height: 170 }} />

      <div style={{ position: 'absolute', left: 16, right: 16, top: 'calc(env(safe-area-inset-top) + 20px)' }} className="between">
        <button className="icon-btn" style={{ background: 'rgba(26,26,28,.9)' }} aria-label="Fechar" onClick={() => nav('/garagem')}><Icon name="close" size={16} stroke={2.4} /></button>
        <span style={{ fontSize: 17, fontWeight: 700 }}>Foto {a.nome.toLowerCase()}</span>
        <button className="icon-btn" aria-label="Flash" aria-pressed={flash} onClick={() => setFlash(!flash)} style={{ background: flash ? 'var(--lime)' : 'rgba(26,26,28,.9)', color: flash ? 'var(--bg)' : 'var(--text)' }}><Icon name="flash" size={18} /></button>
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 'calc(env(safe-area-inset-top) + 80px)', display: 'flex', gap: 6, justifyContent: 'center' }}>
        {ANG.map((x) => (
          <button key={x.id} onClick={() => setAng(x.id)} style={{ height: 34, padding: '0 14px', borderRadius: 17, border: 0, fontSize: 12, fontWeight: 700, cursor: 'pointer', background: x.id === ang ? 'var(--lime)' : 'rgba(26,26,28,.9)', color: x.id === ang ? 'var(--bg)' : 'var(--text)' }}>{x.nome}</button>
        ))}
      </div>

      {ang !== 'interior' && (
        <div style={{ position: 'absolute', left: 20, right: 20, top: '38%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, pointerEvents: 'none' }}>
          <Contorno carro={carro} />
          <span style={{ fontSize: 13, fontWeight: 600, background: 'rgba(11,11,12,.75)', padding: '8px 14px', borderRadius: 16 }}>{a.dica(carro)}</span>
        </div>
      )}

      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '40px 28px calc(env(safe-area-inset-bottom) + 28px)', background: 'linear-gradient(to top, #0b0b0c 70%, rgba(11,11,12,0))' }} className="between">
        <button className="icon-btn" style={{ width: 52, height: 52, borderRadius: 14, border: '1px solid #3a3a3e' }} aria-label="Escolher da galeria" onClick={() => arquivo.current?.click()}><Icon name="image" size={22} /></button>
        <button onClick={capturar} aria-label="Tirar foto" style={{ width: 80, height: 80, borderRadius: '50%', border: '4px solid var(--lime)', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><span style={{ width: 62, height: 62, borderRadius: '50%', background: 'var(--lime)' }} /></button>
        <span style={{ width: 52 }} />
      </div>
      <input ref={arquivo} type="file" accept="image/*" capture={camErro ? 'environment' : undefined} hidden onChange={(e) => abrirArquivo(e.target.files?.[0])} />
    </div>
  )
}

type Box = { x: number; y: number; w: number; h: number }

function Editor({ img, angulo, onRefazer, onSalvo, vehicleId, userId, temCapa }: {
  img: HTMLImageElement; carro: boolean; angulo: Angulo; onRefazer: () => void; onSalvo: () => void; vehicleId: string; userId: string; temCapa: boolean
}) {
  const { toast } = useApp()
  const tela = useRef<HTMLCanvasElement>(null)
  const cover = Math.max(OW / img.naturalWidth, OH / img.naturalHeight)
  const [zoom, setZoom] = useState(1)
  const [off, setOff] = useState({ x: (OW - img.naturalWidth * cover) / 2, y: (OH - img.naturalHeight * cover) / 2 })
  const [borrar, setBorrar] = useState(angulo !== 'interior' && angulo !== 'lateral')
  const [placa, setPlaca] = useState<Box>({ x: 650, y: 780, w: 300, h: 100 })
  const [capa, setCapa] = useState(!temCapa || angulo === 'lateral')
  const [salvando, setSalvando] = useState(false)
  const arrasto = useRef<{ modo: 'img' | 'placa'; x: number; y: number } | null>(null)

  const s = cover * zoom
  const clamp = useCallback((o: { x: number; y: number }, sc: number) => ({
    x: Math.min(0, Math.max(OW - img.naturalWidth * sc, o.x)),
    y: Math.min(0, Math.max(OH - img.naturalHeight * sc, o.y)),
  }), [img])

  const desenhar = useCallback((ctx: CanvasRenderingContext2D, W: number) => {
    const k = W / OW
    ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, 0, W, W * OH / OW)
    ctx.drawImage(img, off.x * k, off.y * k, img.naturalWidth * s * k, img.naturalHeight * s * k)
    if (borrar) {
      const b = { x: placa.x * k, y: placa.y * k, w: placa.w * k, h: placa.h * k }
      const tmp = document.createElement('canvas')
      tmp.width = Math.max(4, Math.round(b.w / 14)); tmp.height = Math.max(2, Math.round(b.h / 14))
      const t = tmp.getContext('2d')!
      t.drawImage(ctx.canvas, b.x, b.y, b.w, b.h, 0, 0, tmp.width, tmp.height)
      ctx.save(); ctx.imageSmoothingEnabled = false
      ctx.drawImage(tmp, 0, 0, tmp.width, tmp.height, b.x, b.y, b.w, b.h)
      ctx.restore()
    }
  }, [img, off, s, borrar, placa])

  useEffect(() => {
    const c = tela.current
    if (!c) return
    const W = c.clientWidth * Math.min(window.devicePixelRatio, 2)
    c.width = W; c.height = W * OH / OW
    const ctx = c.getContext('2d')!
    desenhar(ctx, W)
    if (borrar) {
      const k = W / OW
      ctx.strokeStyle = '#c8f031'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2
      ctx.strokeRect(placa.x * k, placa.y * k, placa.w * k, placa.h * k)
    }
  }, [desenhar, borrar, placa])

  const ponto = (e: React.PointerEvent) => {
    const r = tela.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) * OW / r.width, y: (e.clientY - r.top) * OH / r.height }
  }
  const down = (e: React.PointerEvent) => {
    const p = ponto(e)
    const naPlaca = borrar && p.x >= placa.x && p.x <= placa.x + placa.w && p.y >= placa.y && p.y <= placa.y + placa.h
    arrasto.current = { modo: naPlaca ? 'placa' : 'img', x: p.x, y: p.y }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  const move = (e: React.PointerEvent) => {
    const a = arrasto.current
    if (!a) return
    const p = ponto(e)
    const dx = p.x - a.x, dy = p.y - a.y
    a.x = p.x; a.y = p.y
    if (a.modo === 'placa') setPlaca((b) => ({ ...b, x: Math.min(OW - b.w, Math.max(0, b.x + dx)), y: Math.min(OH - b.h, Math.max(0, b.y + dy)) }))
    else setOff((o) => clamp({ x: o.x + dx, y: o.y + dy }, s))
  }
  const mudarZoom = (z: number) => {
    const ns = cover * z
    const cx = OW / 2, cy = OH / 2
    setOff((o) => clamp({ x: cx - (cx - o.x) * ns / s, y: cy - (cy - o.y) * ns / s }, ns))
    setZoom(z)
  }

  const salvar = async () => {
    setSalvando(true)
    try {
      const c = document.createElement('canvas')
      c.width = OW; c.height = OH
      desenhar(c.getContext('2d')!, OW)
      const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Falha ao gerar a imagem'))), 'image/jpeg', 0.86))
      const path = await enviarFoto(userId, vehicleId, blob)
      const { data: antigas } = await supabase.from('vehicle_photos').select('id, path').eq('vehicle_id', vehicleId).eq('angulo', angulo)
      const { data: veh } = await supabase.from('vehicles').select('capa_path').eq('id', vehicleId).single()
      const { error } = await supabase.from('vehicle_photos').insert({ vehicle_id: vehicleId, owner: userId, angulo, path })
      if (error) throw error
      const capaAntigaSumiu = !!antigas?.some((x) => x.path === veh?.capa_path)
      if (capa || capaAntigaSumiu) await supabase.from('vehicles').update({ capa_path: path }).eq('id', vehicleId)
      if (antigas?.length) {
        await supabase.from('vehicle_photos').delete().in('id', antigas.map((x) => x.id))
        await supabase.storage.from('fotos').remove(antigas.map((x) => x.path))
      }
      tocar('motor')
      toast('Foto salva!')
      onSalvo()
    } catch (e) {
      toast(errMsg(e), true)
      setSalvando(false)
    }
  }

  return (
    <div className="screen no-nav">
      <div className="between">
        <button className="icon-btn" aria-label="Voltar" onClick={onRefazer}><Icon name="back" size={18} /></button>
        <span style={{ fontSize: 17, fontWeight: 700 }}>Ajustar foto</span>
        <span style={{ width: 44 }} />
      </div>
      <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', background: 'var(--card)' }}>
        <canvas ref={tela} onPointerDown={down} onPointerMove={move} onPointerUp={() => (arrasto.current = null)} onPointerCancel={() => (arrasto.current = null)} style={{ width: '100%', aspectRatio: '4 / 3', display: 'block', touchAction: 'none', cursor: 'grab' }} aria-label="Arraste para enquadrar a foto" />
        {[['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']].map(([h, vv]) => (
          <span key={h + vv} aria-hidden="true" style={{ position: 'absolute', [h]: 12, [vv]: 12, width: 22, height: 22, pointerEvents: 'none', [`border${h === 'left' ? 'Left' : 'Right'}`]: '3px solid var(--lime)', [`border${vv === 'top' ? 'Top' : 'Bottom'}`]: '3px solid var(--lime)' }} />
        ))}
      </div>
      <p className="muted small center" style={{ margin: 0 }}>Arraste para enquadrar{borrar ? ' · arraste a caixa tracejada até a placa' : ''}</p>
      <label className="field">ZOOM<input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => mudarZoom(parseFloat(e.target.value))} style={{ accentColor: '#c8f031' }} /></label>

      <div className="card outline hatch between" style={{ padding: '10px 10px 10px 16px' }}>
        <span className="col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>Borrar placa</b><span className="muted small">Recomendado para fotos nos grupos</span></span>
        <Switch on={borrar} onChange={setBorrar} label="Borrar placa" />
      </div>
      {borrar && <label className="field">TAMANHO DA CAIXA<input type="range" min={120} max={700} step={10} value={placa.w} onChange={(e) => { const w = parseInt(e.target.value); setPlaca((b) => ({ ...b, w, h: Math.round(w / 3), x: Math.min(OW - w, b.x), y: Math.min(OH - Math.round(w / 3), b.y) })) }} style={{ accentColor: '#c8f031' }} /></label>}
      <div className="card outline hatch between" style={{ padding: '10px 10px 10px 16px' }}>
        <span className="col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>Usar como capa</b><span className="muted small">Foto grande da garagem</span></span>
        <Switch on={capa} onChange={setCapa} label="Usar como capa" />
      </div>
      <p className="muted small center" style={{ margin: 0 }}>A foto aparece só para você e para quem está nos seus grupos.</p>
      <div className="row" style={{ marginTop: 'auto' }}>
        <button className="btn" style={{ flex: 1 }} onClick={onRefazer}>Refazer</button>
        <button className="btn lime display" style={{ flex: 2 }} disabled={salvando} onClick={salvar}>{salvando ? 'SALVANDO…' : 'SALVAR ↗'}</button>
      </div>
    </div>
  )
}
