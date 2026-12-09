import { CONFIG, nativo } from './config'

// Qual dos dois apps está sendo montado (VITE_APP=garagem ou futebol na hora do build)
export type QualApp = 'garagem' | 'futebol'
export const APP: QualApp = import.meta.env.VITE_APP === 'garagem' ? 'garagem' : 'futebol'
export const GARAGEM = APP === 'garagem'
export const FUTEBOL = APP === 'futebol'
export const NOME_APP = GARAGEM ? 'Box 10 Garagem' : 'Box 10 Futebol'
export const OUTRO: QualApp = GARAGEM ? 'futebol' : 'garagem'

// Endereço raiz do site (sem /garagem/ ou /futebol/ no final)
export function siteRaiz() {
  const base = CONFIG.siteUrl || (nativo ? '' : window.location.origin + window.location.pathname)
  if (!base) return ''
  return base.replace(/#.*$/, '').replace(/index\.html$/, '').replace(/\/?$/, '/').replace(/(garagem|futebol)\/$/, '')
}
export const siteDoApp = (qual: QualApp) => (siteRaiz() ? siteRaiz() + qual + '/' : '')
export const apkDoApp = (qual: QualApp) => (qual === 'garagem' ? CONFIG.apkGaragem : CONFIG.apkFutebol)

// Link para abrir o outro app: no Android, baixar o APK; no navegador, o site dele
export const linkOutroApp = () => (nativo ? apkDoApp(OUTRO) : siteDoApp(OUTRO)) || ''
