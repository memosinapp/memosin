// Gerador de PDF de verdade (arquivo .pdf), sem dependências externas.
// Layout A4 simples: cabeçalho com a marca MemoSin, título, linhas de
// texto com quebra automática e rodapé com paginação.

export interface PdfLine { text: string; bold?: boolean; size?: number; color?: [number, number, number]; spaceBefore?: number }
export interface PdfDoc { title: string; subtitle?: string; headerLines?: string[]; lines: PdfLine[]; footer?: string }

// PDF usa WinAnsi (Latin-1): mapeia os caracteres fora dela mais comuns.
function toWinAnsi(s: string): string {
  return s
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/—/g, '-').replace(/–/g, '-').replace(/…/g, '...')
    .replace(/•/g, '-').replace(/✓/g, 'Ok').replace(/⚠/g, '!')
    .replace(/[^\x00-\xFF]/g, '')
}
const esc = (s: string) => toWinAnsi(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')

function wrap(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (!words.length) return ['']
  const out: string[] = []
  let cur = ''
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) { out.push(cur); cur = w }
    else cur = (cur + ' ' + w).trim()
  }
  if (cur) out.push(cur)
  return out
}

export function buildPdf(doc: PdfDoc): Blob {
  const W = 595, H = 842, M = 48
  const pages: string[] = []
  let ops: string[] = []
  let y = H - M

  const header = () => {
    // faixa da marca: azul vivo + marcador âmbar + nome
    ops.push('0.184 0.420 1 rg', `0 ${H - 54} ${W} 54 re f`)
    ops.push('0.949 0.663 0.231 rg', `${W - 70} ${H - 54} 16 30 re f`)
    ops.push('1 1 1 rg', 'BT /F2 20 Tf', `${M} ${H - 38} Td`, '(MemoSin) Tj', 'ET')
    ops.push('BT /F1 9 Tf', `${M + 108} ${H - 38} Td`, '(A memoria do seu condominio, em dia) Tj', 'ET')
    y = H - 54 - 34
  }
  const newPage = () => { pages.push(ops.join('\n')); ops = []; header() }
  const ensure = (h: number) => { if (y - h < M + 18) newPage() }

  header()
  const put = (text: string, size = 10.5, bold = false, color: [number, number, number] = [0.09, 0.2, 0.31], leading?: number) => {
    const maxChars = Math.floor((W - 2 * M) / (size * 0.52))
    for (const part of wrap(text, maxChars)) {
      ensure(size + 4)
      ops.push(`${color[0]} ${color[1]} ${color[2]} rg`)
      ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf`, `${M} ${y} Td`, `(${esc(part)}) Tj`, 'ET')
      y -= leading ?? size + 4.5
    }
  }

  put(doc.title, 17, true)
  if (doc.subtitle) put(doc.subtitle, 10.5, false, [0.35, 0.42, 0.52])
  for (const h of doc.headerLines ?? []) put(h, 10.5, true)
  y -= 6
  ops.push('0.93 0.90 0.85 RG', '1 w', `${M} ${y} m ${W - M} ${y} l S`)
  y -= 16
  for (const line of doc.lines) {
    if (line.spaceBefore) y -= line.spaceBefore
    if (!line.text) { y -= 6; continue }
    put(line.text, line.size ?? 10.5, line.bold ?? false, line.color)
  }
  pages.push(ops.join('\n'))

  // Monta os objetos do PDF
  const objects: string[] = []
  const add = (body: string) => { objects.push(body); return objects.length }
  const font1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  const font2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  const pageIds: number[] = []
  pages.forEach((content, i) => {
    const footer = `${doc.footer ?? 'MemoSin'}  ·  pagina ${i + 1} de ${pages.length}`
    const full = content + `\n0.55 0.6 0.68 rg\nBT /F1 8 Tf\n${M} 30 Td\n(${esc(footer)}) Tj\nET`
    const streamId = add(`<< /Length ${full.length} >>\nstream\n${full}\nendstream`)
    const pageId = add(`<< /Type /Page /Parent PAGES /MediaBox [0 0 ${W} ${H}] /Contents ${streamId} 0 R /Resources << /Font << /F1 ${font1} 0 R /F2 ${font2} 0 R >> >> >>`)
    pageIds.push(pageId)
  })
  const pagesId = add(`<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`)
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`)

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, i) => {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${body.replace('PAGES', `${pagesId} 0 R`)}\nendobj\n`
  })
  const xrefAt = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const off of offsets) pdf += `${String(off).padStart(10, '0')} 00000 n \n`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefAt}\n%%EOF`

  // Latin-1 bytes (WinAnsi)
  const bytes = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff
  return new Blob([bytes], { type: 'application/pdf' })
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
