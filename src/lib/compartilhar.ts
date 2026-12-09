import { NOME_APP } from './qual'
import { nativo } from './config'

function paraBase64(blob: Blob) {
  return new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result).split(',')[1] || '')
    r.onerror = () => no(r.error)
    r.readAsDataURL(blob)
  })
}

// Compartilha uma imagem: no app Android usa o compartilhamento do sistema; no navegador, o do celular ou baixa o arquivo
export async function compartilharImagem(blob: Blob, nome: string, texto: string) {
  const arquivo = `${nome}.png`
  if (nativo) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const data = await paraBase64(blob)
    const salvo = await Filesystem.writeFile({ path: arquivo, data, directory: Directory.Cache })
    await Share.share({ title: NOME_APP, text: texto, files: [salvo.uri], dialogTitle: 'Compartilhar' })
    return
  }
  const file = new File([blob], arquivo, { type: 'image/png' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text: texto, title: NOME_APP }) } catch { /* cancelado */ }
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = arquivo
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
