import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Profile } from './types'
import { setSom, tocar } from './sound'
import { nivel } from './xp'
import { confete } from './efeitos'

type Ctx = {
  session: Session | null
  profile: Profile | null
  loading: boolean
  refreshProfile: () => Promise<void>
  toast: (msg: string, erro?: boolean) => void
  recuperando: boolean
  confirmar: (o: Confirmacao) => Promise<boolean>
  fimRecuperacao: () => void
}

export type Confirmacao = { titulo: string; texto?: string; sim?: string; perigo?: boolean }

const AppCtx = createContext<Ctx>(null as unknown as Ctx)
export const useApp = () => useContext(AppCtx)

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [recuperando, setRecuperando] = useState(() => /type=recovery/.test(window.location.hash))
  const [msg, setMsg] = useState<{ t: string; e: boolean } | null>(null)
  const timer = useRef<number>()
  const [subiu, setSubiu] = useState<number | null>(null)
  const [conf, setConf] = useState<(Confirmacao & { r: (v: boolean) => void }) | null>(null)
  const confirmar = useCallback((o: Confirmacao) => new Promise<boolean>((r) => setConf({ ...o, r })), [])
  const responder = (v: boolean) => { conf?.r(v); setConf(null) }

  const toast = useCallback((t: string, e = false) => {
    setMsg({ t, e })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 2600)
  }, [])

  const loadProfile = useCallback(async (uid: string | undefined) => {
    if (!uid) { setProfile(null); return }
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
    if (data) {
      const p = data as Profile
      setProfile(p); setSom(p.som)
      // comemora quando sobe de nível
      const n = nivel(p.xp).nivel, k = 'box10.nivel.' + p.id
      try {
        const antes = parseInt(localStorage.getItem(k) || '0')
        if (antes && n > antes) { setSubiu(n); setTimeout(() => { confete(true); tocar('torcida') }, 150) }
        localStorage.setItem(k, String(n))
      } catch { /* sem armazenamento */ }
    }
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadProfile(data.session?.user.id)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'PASSWORD_RECOVERY') setRecuperando(true)
      setSession(s)
      loadProfile(s?.user.id)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const refreshProfile = useCallback(() => loadProfile(session?.user.id), [loadProfile, session])

  return (
    <AppCtx.Provider value={{ session, profile, loading, refreshProfile, toast, recuperando, fimRecuperacao: () => setRecuperando(false), confirmar }}>
      {children}
      {msg && <div className={'toast' + (msg.e ? ' err' : '')} role="status">{msg.t}</div>}
      {subiu && (
        <div role="dialog" aria-modal="true" aria-label="Subiu de nível" onClick={() => setSubiu(null)} style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(0,0,0,.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div className="surge col" style={{ alignItems: 'center', gap: 6, textAlign: 'center' }}>
            <span className="lime" style={{ fontSize: 13, fontWeight: 800, letterSpacing: 3 }}>SUBIU DE NÍVEL</span>
            <span className="display" style={{ fontSize: 64 }}>NÍVEL</span>
            <span className="display lime" style={{ fontSize: 180, lineHeight: 0.9, animation: 'sobe .7s cubic-bezier(.2,.8,.2,1) both' }}>{subiu}</span>
            <span className="muted" style={{ fontSize: 14, maxWidth: 260 }}>Continue palpitando, indo na pelada e cuidando da garagem para subir mais.</span>
            <button className="btn lime display" style={{ marginTop: 14, minWidth: 200 }} onClick={() => setSubiu(null)}>BORA ↗</button>
          </div>
        </div>
      )}
      {conf && (
        <div role="dialog" aria-modal="true" aria-label={conf.titulo} onClick={() => responder(false)} style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,.7)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} className="card col" style={{ width: '100%', maxWidth: 448, gap: 14, padding: 20, marginBottom: 'var(--sab)' }}>
            <b style={{ fontSize: 19 }}>{conf.titulo}</b>
            {conf.texto && <span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>{conf.texto}</span>}
            <div className="row">
              <button className="btn" style={{ flex: 1 }} onClick={() => responder(false)}>Cancelar</button>
              <button className="btn" autoFocus style={{ flex: 1, background: conf.perigo ? 'var(--danger)' : 'var(--lime)', color: conf.perigo ? '#fff' : 'var(--bg)' }} onClick={() => responder(true)}>{conf.sim || 'Confirmar'}</button>
            </div>
          </div>
        </div>
      )}
    </AppCtx.Provider>
  )
}

// Veículo escolhido na garagem (fica salvo no aparelho)
const KEY = 'box10.veiculo'
export const getVeiculoAtual = () => { try { return localStorage.getItem(KEY) } catch { return null } }
export const setVeiculoAtual = (id: string) => { try { localStorage.setItem(KEY, id) } catch { /* sem armazenamento */ } }
