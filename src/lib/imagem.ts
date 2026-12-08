// Recorta a foto no centro em formato quadrado e reduz para 400 x 400 (arquivo leve)
export async function prepararFotoPerfil(f: File, lado = 400): Promise<Blob> {
  const url = URL.createObjectURL(f)
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = () => no(new Error('Não consegui abrir essa imagem'))
      i.src = url
    })
    const m = Math.min(img.naturalWidth, img.naturalHeight)
    const c = document.createElement('canvas')
    c.width = lado; c.height = lado
    c.getContext('2d')!.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, lado, lado)
    return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Falha ao gerar a imagem'))), 'image/jpeg', 0.88))
  } finally {
    URL.revokeObjectURL(url)
  }
}
