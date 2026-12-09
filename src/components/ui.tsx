import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Icon, Logo } from './Icon'
import { urlFoto } from '../lib/fotos'
import { iniciais } from '../lib/format'
import { tocar } from '../lib/sound'
import { GARAGEM } from '../lib/qual'

export function Nav() {
  const item = (to: string, icon: string, label: string) => (
    <NavLink to={to} end className={({ isActive }) => (isActive ? 'active' : '')} aria-label={label} onClick={() => tocar('clique')}>
      <Icon name={icon} /><span className="nav-label">{label}</span>
    </NavLink>
  )
  return (
    <nav className="nav">
      <span className="nav-logo"><Logo size={36} /><span className="col" style={{ gap: 0 }}><span className="display" style={{ fontSize: 24, lineHeight: 1 }}>BOX 10</span><span className="lime" style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2 }}>{GARAGEM ? 'GARAGEM' : 'FUTEBOL'}</span></span></span>
      {item('/', 'home', 'Início')}
      {GARAGEM ? <>{item('/garagem', 'car', 'Garagem')}{item('/garagem/manutencao', 'wrench', 'Manutenção')}</> : item('/futebol', 'ball', 'Grupos')}
      {item('/perfil', 'user', 'Perfil')}
    </nav>
  )
}

export function TopBar({ title, back, right }: { title?: ReactNode; back?: string | true; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <div className="between">
      {back ? (
        <button className="icon-btn" aria-label="Voltar" onClick={() => (back === true ? nav(-1) : nav(back))}><Icon name="back" size={18} /></button>
      ) : <span style={{ width: 44 }} />}
      <span style={{ fontSize: 17, fontWeight: 700 }}>{title}</span>
      {right || <span style={{ width: 44 }} />}
    </div>
  )
}

export function Ticks({ total = 28, pos, height = 30 }: { total?: number; pos: number; height?: number }) {
  const at = Math.round(Math.max(0, Math.min(1, pos)) * (total - 1))
  return (
    <div className="ticks" style={{ height }} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} style={{ height: i === at ? height : i < at ? height * 0.62 : height * 0.45, background: i === at ? 'var(--lime)' : i < at ? '#5a5a5f' : '#2e2e32' }} />
      ))}
    </div>
  )
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button className={'switch' + (on ? ' on' : '')} role="switch" aria-checked={on} aria-label={label} onClick={() => { tocar('clique'); onChange(!on) }}><span /></button>
  )
}

// A foto de perfil pode ser um endereço (ex.: Google) ou um arquivo enviado ao app (caminho no Storage)
// URL assinada da foto de perfil (ou nula)
export function useFotoPerfil(url?: string | null) {
  const [src, setSrc] = useState<string | null>(url && /^https?:/.test(url) ? url : null)
  useEffect(() => {
    let ok = true
    if (!url) setSrc(null)
    else if (/^https?:/.test(url)) setSrc(url)
    else urlFoto(url).then((u) => ok && setSrc(u))
    return () => { ok = false }
  }, [url])
  return src
}

export function Avatar({ nome, url, size = 40, bg, fg }: { nome: string; url?: string | null; size?: number; bg?: string; fg?: string }) {
  const [src, setSrc] = useState<string | null>(url && /^https?:/.test(url) ? url : null)
  useEffect(() => {
    let ok = true
    if (!url) setSrc(null)
    else if (/^https?:/.test(url)) setSrc(url)
    else urlFoto(url).then((u) => ok && setSrc(u))
    return () => { ok = false }
  }, [url])
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.36, background: bg, color: fg }}>
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : iniciais(nome)}
    </span>
  )
}

export function Foto({ path, alt, style, className }: { path: string | null | undefined; alt: string; style?: React.CSSProperties; className?: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => { let ok = true; urlFoto(path).then((u) => ok && setUrl(u)); return () => { ok = false } }, [path])
  if (!url) return null
  return <img src={url} alt={alt} style={style} className={className} />
}

export function Loading() {
  return <div className="loading-screen"><div className="spinner" aria-label="Carregando" /></div>
}

// Blocos cinzas que brilham enquanto os dados carregam
export function Esqueleto({ linhas = 3, altura = 80 }: { linhas?: number; altura?: number }) {
  return <div className="col" style={{ gap: 12 }} aria-label="Carregando">{Array.from({ length: linhas }, (_, i) => <div key={i} className="esqueleto" style={{ height: altura }} />)}</div>
}

export function ArrowCircle({ dark }: { dark?: boolean }) {
  return (
    <span className="icon-btn" style={{ width: 40, height: 40, background: dark ? 'var(--bg)' : 'var(--chip)', color: dark ? 'var(--lime)' : 'var(--text)' }}>
      <Icon name="arrow" size={16} stroke={2.2} />
    </span>
  )
}

export function Empty({ title, text, to, cta }: { title: string; text: string; to?: string; cta?: string }) {
  return (
    <div className="empty">
      <strong style={{ color: 'var(--text)', fontSize: 16 }}>{title}</strong>
      <span style={{ fontSize: 14 }}>{text}</span>
      {to && cta && <Link className="btn lime small" to={to}>{cta}</Link>}
    </div>
  )
}
