// Cards em imagem (1080 x 1350, formato do Instagram) para compartilhar no WhatsApp e redes sociais
const W = 1080, H = 1350
const LIME = '#c8f031', BG = '#0b0b0c', CARD = '#1a1a1c', TXT = '#f4f4f2', MUTED = '#9a9a9e'
const DISPLAY = 'Anton, Impact, "Arial Black", sans-serif'
const SANS = 'Inter, system-ui, sans-serif'

async function fontes() {
  try { await Promise.all([document.fonts.load(`80px Anton`), document.fonts.load(`700 40px Inter`), document.fonts.load(`500 40px Inter`)]) } catch { /* usa a fonte reserva */ }
}

function base() {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = BG; g.fillRect(0, 0, W, H)
  return { c, g }
}

function pontinhos(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cor: string) {
  g.save(); g.fillStyle = cor
  for (let i = x; i < x + w; i += 18) for (let j = y; j < y + h; j += 18) { g.beginPath(); g.arc(i, j, 2.4, 0, Math.PI * 2); g.fill() }
  g.restore()
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(x, y, w, h, r)
}

function texto(g: CanvasRenderingContext2D, t: string, x: number, y: number, fonte: string, cor: string, max?: number, align: CanvasTextAlign = 'left') {
  g.font = fonte; g.fillStyle = cor; g.textAlign = align; g.textBaseline = 'alphabetic'
  let s = t
  if (max) while (g.measureText(s).width > max && s.length > 1) s = s.slice(0, -2) + '…'
  g.fillText(s, x, y)
}

function rodape(g: CanvasRenderingContext2D, frase: string) {
  rr(g, 60, H - 130, 76, 76, 22); g.fillStyle = LIME; g.fill()
  texto(g, '10', 98, H - 70, `44px ${DISPLAY}`, BG, undefined, 'center')
  texto(g, 'BOX 10', 156, H - 82, `40px ${DISPLAY}`, TXT)
  texto(g, frase, 156, H - 48, `500 26px ${SANS}`, MUTED)
}

function blob(c: HTMLCanvasElement) {
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Não consegui gerar a imagem'))), 'image/png'))
}

function carregar(url: string) {
  return new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image(); i.crossOrigin = 'anonymous'
    i.onload = () => ok(i); i.onerror = () => no(new Error('foto'))
    i.src = url
  })
}

export type LinhaRank = { pos: number; nome: string; valor: string; eu?: boolean }

export async function cardRanking(o: { etiqueta: string; titulo: string; sub: string; linhas: LinhaRank[] }) {
  await fontes()
  const { c, g } = base()
  g.fillStyle = LIME; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 380); g.lineTo(W - 120, 450); g.lineTo(0, 450); g.closePath(); g.fill()
  pontinhos(g, 0, 0, W, 450, 'rgba(11,11,12,.16)')
  texto(g, o.etiqueta, 60, 100, `800 30px ${SANS}`, BG)
  texto(g, o.titulo.toUpperCase(), 60, 250, `130px ${DISPLAY}`, BG, W - 120)
  texto(g, o.sub.toUpperCase(), 60, 370, `72px ${DISPLAY}`, '#3f4d0a', W - 160)
  let y = 510
  o.linhas.slice(0, 6).forEach((l) => {
    rr(g, 60, y, W - 120, 104, 28); g.fillStyle = l.eu ? TXT : CARD; g.fill()
    const corPos = l.eu ? BG : l.pos <= 3 ? LIME : MUTED
    texto(g, `${l.pos}º`, 100, y + 72, `56px ${DISPLAY}`, corPos)
    texto(g, l.nome, 210, y + 68, `700 40px ${SANS}`, l.eu ? BG : TXT, 560)
    texto(g, l.valor, W - 100, y + 70, `50px ${DISPLAY}`, l.eu ? BG : LIME, undefined, 'right')
    y += 120
  })
  rodape(g, 'Bolão, pelada e garagem com os amigos')
  return blob(c)
}

export async function cardCarro(o: { tipo: string; nome: string; modelo: string; foto: string | null; dados: { k: string; v: string }[] }) {
  await fontes()
  const { c, g } = base()
  g.save(); rr(g, 40, 40, W - 80, 760, 48); g.clip()
  const grad = g.createRadialGradient(W / 2, 520, 40, W / 2, 520, 620)
  grad.addColorStop(0, '#26262a'); grad.addColorStop(1, '#0b0b0c')
  g.fillStyle = grad; g.fillRect(40, 40, W - 80, 760)
  let temFoto = false
  if (o.foto) {
    try {
      const img = await carregar(o.foto)
      const s = Math.max((W - 80) / img.naturalWidth, 760 / img.naturalHeight)
      g.drawImage(img, 40 + (W - 80 - img.naturalWidth * s) / 2, 40 + (760 - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s)
      temFoto = true
    } catch { /* sem foto */ }
  }
  if (!temFoto) {
    g.strokeStyle = LIME; g.lineWidth = 6; g.setLineDash([22, 16]); g.lineJoin = 'round'
    g.save(); g.translate(140, 300); g.scale(2.5, 2.5)
    g.beginPath(); g.moveTo(54, 98); g.lineTo(12, 98); g.lineTo(14, 74); g.quadraticCurveTo(18, 62, 40, 58); g.lineTo(92, 50); g.quadraticCurveTo(118, 24, 150, 20); g.lineTo(206, 20); g.quadraticCurveTo(232, 22, 254, 46); g.lineTo(296, 56); g.quadraticCurveTo(312, 60, 312, 76); g.lineTo(312, 98); g.lineTo(272, 98); g.moveTo(228, 98); g.lineTo(98, 98)
    g.moveTo(98, 100); g.arc(76, 100, 22, 0, Math.PI * 2); g.moveTo(272, 100); g.arc(250, 100, 22, 0, Math.PI * 2)
    g.lineWidth = 2.4; g.stroke(); g.restore(); g.setLineDash([])
  }
  const sombra = g.createLinearGradient(0, 520, 0, 800); sombra.addColorStop(0, 'rgba(11,11,12,0)'); sombra.addColorStop(1, 'rgba(11,11,12,.92)')
  g.fillStyle = sombra; g.fillRect(40, 520, W - 80, 280)
  g.restore()
  texto(g, o.tipo.toUpperCase() + (o.modelo ? ` · ${o.modelo.toUpperCase()}` : ''), 90, 700, `700 30px ${SANS}`, LIME, W - 180)
  texto(g, o.nome.toUpperCase(), 90, 780, `84px ${DISPLAY}`, TXT, W - 180)
  const cols = o.dados.slice(0, 3), cw = (W - 120 - 2 * 24) / 3
  cols.forEach((d, i) => {
    const x = 60 + i * (cw + 24)
    rr(g, x, 850, cw, 200, 36); g.fillStyle = i === 1 ? LIME : CARD; g.fill()
    texto(g, d.k, x + 30, 910, `600 28px ${SANS}`, i === 1 ? BG : MUTED)
    texto(g, d.v, x + 30, 1000, `58px ${DISPLAY}`, i === 1 ? BG : TXT, cw - 50)
  })
  rodape(g, 'Minha garagem no Box 10')
  return blob(c)
}

export async function cardNivel(o: { nome: string; nivel: number; xp: string; progresso: number; destaques: string[] }) {
  await fontes()
  const { c, g } = base()
  pontinhos(g, 0, 0, W, 520, 'rgba(200,240,49,.22)')
  texto(g, String(o.nivel).padStart(2, '0'), W + 40, 620, `620px ${DISPLAY}`, '#1c1c1f', undefined, 'right')
  texto(g, 'NÍVEL', 60, 240, `150px ${DISPLAY}`, TXT)
  texto(g, String(o.nivel), 60, 560, `260px ${DISPLAY}`, LIME)
  texto(g, o.nome, 60, 650, `700 50px ${SANS}`, TXT, W - 120)
  const n = 34, at = Math.round(Math.max(0, Math.min(1, o.progresso)) * (n - 1)), sp = (W - 120) / (n - 1)
  for (let i = 0; i < n; i++) {
    const h = i === at ? 120 : i < at ? 74 : 54
    g.fillStyle = i === at ? LIME : i < at ? '#5a5a5f' : '#2e2e32'
    rr(g, 60 + i * sp - 4, 760 - h / 2, 8, h, 4); g.fill()
  }
  texto(g, o.xp, 60, 890, `56px ${DISPLAY}`, LIME)
  let y = 960
  o.destaques.slice(0, 2).forEach((d, i) => {
    rr(g, 60, y, W - 120, 100, 28); g.fillStyle = i === 0 ? LIME : CARD; g.fill()
    texto(g, d, 100, y + 64, `700 36px ${SANS}`, i === 0 ? BG : TXT, W - 200)
    y += 116
  })
  rodape(g, 'Suba de nível no Box 10')
  return blob(c)
}
