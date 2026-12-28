// Utilidades: datas, status, busca sem acentos.
export const norm = (s: string) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }
export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}
export const fmtBRL = (v: number | null | undefined) => v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
/** Soma meses com ajuste de fim de mês: 31/01 + 1 mês = 28/02 (ou 29). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const target = new Date(y, m - 1 + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  const day = Math.min(d, lastDay)
  return `${target.getFullYear()}-${String(target.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
}
export type TaskStatus = 'vencida' | 'em_breve' | 'em_dia'
export function taskStatus(nextDue: string | null): TaskStatus {
  if (!nextDue) return 'em_dia'
  const today = todayISO()
  if (nextDue < today) return 'vencida'
  const diff = (new Date(nextDue).getTime() - new Date(today).getTime()) / 86400000
  return diff <= 30 ? 'em_breve' : 'em_dia'
}
export const STATUS_LABEL: Record<TaskStatus, string> = { vencida: 'Vencida', em_breve: 'Vence em 30 dias', em_dia: 'Em dia' }
/** Busca global: todos os termos precisam casar (ignora acentos/maiúsculas). */
export function matchesAllTerms(haystack: string, query: string): boolean {
  const terms = norm(query).split(/\s+/).filter(Boolean)
  if (!terms.length) return true
  const h = norm(haystack)
  return terms.every(t => h.includes(t))
}
export const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`)
