// Sons gerados na hora (sem arquivos): ronco de motor, apito e torcida.
let ctx: AudioContext | null = null
let ligado = true

export function setSom(on: boolean) { ligado = on }

function ac() {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function vibrar(ms: number | number[] = 30) {
  if (ligado && 'vibrate' in navigator) navigator.vibrate(ms)
}

export function tocar(tipo: 'motor' | 'apito' | 'torcida' | 'clique') {
  if (!ligado) return
  try {
    const a = ac()
    const t = a.currentTime
    const g = a.createGain()
    g.connect(a.destination)
    if (tipo === 'motor') {
      const o = a.createOscillator(); o.type = 'sawtooth'
      const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600
      o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.45); o.frequency.exponentialRampToValueAtTime(90, t + 0.9)
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 1)
      o.connect(f); f.connect(g); o.start(t); o.stop(t + 1)
      vibrar([20, 40, 60])
    } else if (tipo === 'apito') {
      const o = a.createOscillator(); o.type = 'square'; o.frequency.value = 2900
      const lfo = a.createOscillator(); lfo.frequency.value = 28
      const lg = a.createGain(); lg.gain.value = 120; lfo.connect(lg); lg.connect(o.frequency)
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.03); g.gain.setValueAtTime(0.08, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
      o.connect(g); o.start(t); lfo.start(t); o.stop(t + 0.5); lfo.stop(t + 0.5)
      vibrar(60)
    } else if (tipo === 'torcida') {
      const len = a.sampleRate * 1.4
      const buf = a.createBuffer(1, len, a.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 2200))
      const s = a.createBufferSource(); s.buffer = buf
      const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4)
      s.connect(f); f.connect(g); s.start(t)
      vibrar([30, 50, 30, 50, 80])
    } else {
      const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = 660
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
      o.connect(g); o.start(t); o.stop(t + 0.09)
      vibrar(10)
    }
  } catch { /* som indisponível */ }
}
