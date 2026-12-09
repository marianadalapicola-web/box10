import { GARAGEM } from '../lib/qual'
type P = { name: string; size?: number; color?: string; stroke?: number }

const paths: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  car: 'M5 16h14M3 16v-3l2-5h14l2 5v3M6.5 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  ball: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7l4 3-1.5 5h-5L8 10z',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0',
  back: 'M15 6l-6 6 6 6',
  arrowLeft: 'M19 12H5M11 6l-6 6 6 6',
  arrow: 'M7 17L17 7M9 7h8v8',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  menu: 'M7 9h10M7 15h10',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z',
  fuel: 'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3M7 8h4',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  image: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM21 16l-5-5-9 9',
  rotate: 'M22 34a10 10 0 1 0 4-8M22 22v6h6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4',
  share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
  check: 'M5 12l5 5 9-10',
  shuffle: 'M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  logout: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H4',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  sound: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-5-5.9',
  flash: 'M13 2L4 14h7l-1 8 9-12h-7z',
  rotate24: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
  share2: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7',
}

export function Icon({ name, size = 20, color = 'currentColor', stroke = 2 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name] || ''} />
    </svg>
  )
}

export function Shield({ fill = '#f4f4f2', stripe = '#0b0b0c', size = 34, vertical = true }: { fill?: string; stripe?: string; size?: number; vertical?: boolean }) {
  return (
    <svg width={size} height={size * 38 / 34} viewBox="0 0 34 38" aria-hidden="true">
      <path d="M17 1l15 5v12c0 9-7 16-15 19C9 34 2 27 2 18V6z" fill={fill} />
      {vertical ? <path d="M17 8v22" stroke={stripe} strokeWidth="5" /> : <path d="M4 16h26" stroke={stripe} strokeWidth="5" />}
    </svg>
  )
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span style={{ width: size, height: size, borderRadius: size * 0.28, background: 'var(--lime)', color: 'var(--bg)', fontFamily: 'var(--display)', fontSize: size * 0.4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{GARAGEM ? 'G10' : 'F10'}</span>
  )
}
