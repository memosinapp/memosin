// Camada de dados com a mesma interface nos dois modos:
// - Supabase configurado: tudo no Supabase (Auth + Postgres + Storage "anexos").
// - Sem chaves: modo demonstração, tudo em localStorage.
import { supabase, isSupabaseConfigured } from './supabase'
import type { Attachment, Condominium, Emergency, Inspection, InspectionItem, PlanId, Profile, Task, TaskCompletion, VaultDocument } from './types'
import { uid, todayISO } from './utils'

export const DEMO_MODE = !isSupabaseConfigured

const LS_KEY = 'memosin_demo_v1'
interface DemoStore {
  condos: Condominium[]; tasks: Task[]; completions: TaskCompletion[]
  inspections: Inspection[]; items: InspectionItem[]; emergencies: Emergency[]
  attachments: Attachment[]; documents: VaultDocument[]
  plan: PlanId; sessionEmail: string | null; profileName: string; profilePhone: string
}
function seed(): DemoStore {
  const c1 = 'demo-condo-solar', c2 = 'demo-condo-mar'
  return {
    condos: [
      { id: c1, name: 'Condomínio Exemplo Solar', address: 'Rua das Acácias, 100 — Centro', city: 'Curitiba', units: 24, caretaker: 'Zelador de exemplo', caretaker_contact: '(41) 90000-0001', notes: 'Condomínio de exemplo — dados fictícios para teste.', building_age: '12 anos', blocks: 2, floors: 8, has_basement: 'Sim', has_elevator: 'Sim', ac_capacity_btu: 72000, technical_responsible: '', rt_registration: '', art_number: '', art_valid_until: null, created_at: todayISO() },
      { id: c2, name: 'Condomínio Exemplo Mar', address: 'Av. das Palmeiras, 500 — Jardim das Américas', city: 'Curitiba', units: 48, caretaker: 'Zeladora de exemplo', caretaker_contact: '(41) 90000-0002', notes: 'Condomínio de exemplo — dados fictícios para teste.', building_age: '', blocks: null, floors: null, has_basement: 'Não', has_elevator: 'Não', ac_capacity_btu: null, technical_responsible: '', rt_registration: '', art_number: '', art_valid_until: null, created_at: todayISO() },
    ],
    tasks: [
      { id: 'demo-task-1', condominium_id: c1, title: 'Limpeza da caixa d’água', category: 'Hidráulica', service: 'Limpeza da caixa d’água', periodicity_months: 6, last_execution: '2026-06-10', next_due: '2026-12-10', provider: '', provider_contact: '', last_paid: null, notes: 'Tarefa de exemplo.', status: 'em dia', completed_at: null, completed_by: null, created_at: todayISO() },
      { id: 'demo-task-2', condominium_id: c1, title: 'Preventivo do SPDA', category: 'SPDA', service: 'Preventivo do SPDA', periodicity_months: 36, last_execution: '2024-01-15', next_due: '2027-01-15', provider: '', provider_contact: '', last_paid: null, notes: 'Tarefa de exemplo.', status: 'em dia', completed_at: null, completed_by: null, created_at: todayISO() },
      { id: 'demo-task-3', condominium_id: c2, title: 'Manutenção do elevador', category: 'Elevador', service: 'Manutenção do elevador', periodicity_months: 1, last_execution: '2026-10-20', next_due: '2026-11-20', provider: '', provider_contact: '', last_paid: null, notes: 'Tarefa de exemplo — vencida para testar o painel.', status: 'vencida', completed_at: null, completed_by: null, created_at: todayISO() },
    ],
    completions: [], inspections: [], items: [],
    emergencies: [
      { id: 'demo-emg-1', condominium_id: c2, occurred_at: '2026-11-28', system: 'Elevador', what_happened: 'Elevador parado entre andares (exemplo).', cause: 'Falha elétrica (exemplo).', solution: 'Chamado técnico e religado (exemplo).', executed_by: 'Técnico de exemplo', amount_paid: null, notes: 'Emergência de exemplo.', created_at: todayISO() },
    ],
    attachments: [], documents: [], plan: 'gratis', sessionEmail: null, profileName: '', profilePhone: '',
  }
}
function loadDemo(): DemoStore {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) return JSON.parse(raw) as DemoStore
  } catch { /* ignora */ }
  const s = seed()
  try { localStorage.setItem(LS_KEY, JSON.stringify(s)) } catch { /* ignora */ }
  return s
}
function saveDemo(s: DemoStore) { try { localStorage.setItem(LS_KEY, JSON.stringify(s)) } catch { /* ignora */ } }

// ---------- Autenticação ----------
export interface SessionUser { id: string; email: string }
export async function getSession(): Promise<SessionUser | null> {
  if (DEMO_MODE) {
    const s = loadDemo()
    return s.sessionEmail ? { id: 'demo-user', email: s.sessionEmail } : null
  }
  const { data } = await supabase!.auth.getSession()
  const u = data.session?.user
  return u ? { id: u.id, email: u.email ?? '' } : null
}
export async function signInDemo(email: string) {
  const s = loadDemo(); s.sessionEmail = email; saveDemo(s)
  return { id: 'demo-user', email }
}
export async function signOutDemo() { const s = loadDemo(); s.sessionEmail = null; saveDemo(s) }

// ---------- Perfil / plano ----------
export async function getProfile(userId: string): Promise<Profile | null> {
  if (DEMO_MODE) {
    const s = loadDemo()
    return { id: userId, email: s.sessionEmail ?? '', plan: s.plan, name: s.profileName ?? '', phone: s.profilePhone ?? '' }
  }
  const { data } = await supabase!.from('profiles').select('*').eq('id', userId).single()
  return data as Profile | null
}
export async function saveProfile(userId: string, p: { name: string; phone: string }) {
  if (DEMO_MODE) { const s = loadDemo(); s.profileName = p.name; s.profilePhone = p.phone; saveDemo(s); return }
  const { error } = await supabase!.from('profiles').upsert({ id: userId, name: p.name, phone: p.phone })
  if (error) throw error
}
export async function setPlan(userId: string, plan: PlanId) {
  if (DEMO_MODE) { const s = loadDemo(); s.plan = plan; saveDemo(s); return }
  await supabase!.from('profiles').upsert({ id: userId, plan })
}

// ---------- Condomínios ----------
export async function listCondominiums(userId: string): Promise<Condominium[]> {
  if (DEMO_MODE) return loadDemo().condos
  const { data, error } = await supabase!.from('condominiums').select('*').eq('owner_id', userId).order('name')
  if (error) throw error
  return data as Condominium[]
}
export async function saveCondominium(userId: string, c: Partial<Condominium> & { id?: string }): Promise<Condominium> {
  if (DEMO_MODE) {
    const s = loadDemo()
    if (c.id) {
      const i = s.condos.findIndex(x => x.id === c.id)
      if (i >= 0) { s.condos[i] = { ...s.condos[i], ...c } as Condominium; saveDemo(s); return s.condos[i] }
    }
    const row: Condominium = { id: uid(), name: '', address: '', city: 'Curitiba', units: null, caretaker: '', caretaker_contact: '', notes: '', building_age: '', blocks: null, floors: null, has_basement: 'Não', has_elevator: 'Não', ac_capacity_btu: null, technical_responsible: '', rt_registration: '', art_number: '', art_valid_until: null, created_at: todayISO(), ...c } as Condominium
    s.condos.push(row); saveDemo(s); return row
  }
  const payload = { ...c, owner_id: userId }
  const { data, error } = await supabase!.from('condominiums').upsert(payload).select().single()
  if (error) throw error
  return data as Condominium
}
export async function deleteCondominium(userId: string, id: string) {
  if (DEMO_MODE) { const s = loadDemo(); s.condos = s.condos.filter(x => x.id !== id); s.tasks = s.tasks.filter(x => x.condominium_id !== id); s.emergencies = s.emergencies.filter(x => x.condominium_id !== id); s.documents = (s.documents ?? []).filter(x => x.condominium_id !== id); s.inspections = s.inspections.filter(x => x.condominium_id !== id); saveDemo(s); return }
  const { error } = await supabase!.from('condominiums').delete().eq('id', id).eq('owner_id', userId)
  if (error) throw error
}

// ---------- Tarefas ----------
export async function listTasks(userId: string): Promise<Task[]> {
  if (DEMO_MODE) return loadDemo().tasks
  const { data, error } = await supabase!.from('tasks').select('*').eq('owner_id', userId).order('next_due')
  if (error) throw error
  return data as Task[]
}
export async function saveTask(userId: string, t: Partial<Task> & { id?: string }): Promise<Task> {
  if (DEMO_MODE) {
    const s = loadDemo()
    if (t.id) {
      const i = s.tasks.findIndex(x => x.id === t.id)
      if (i >= 0) { s.tasks[i] = { ...s.tasks[i], ...t } as Task; saveDemo(s); return s.tasks[i] }
    }
    const row: Task = { id: uid(), condominium_id: '', title: '', category: '', service: '', periodicity_months: null, last_execution: null, next_due: null, provider: '', provider_contact: '', last_paid: null, notes: '', status: 'em dia', completed_at: null, completed_by: null, created_at: todayISO(), ...t } as Task
    s.tasks.push(row); saveDemo(s); return row
  }
  const { data, error } = await supabase!.from('tasks').upsert({ ...t, owner_id: userId }).select().single()
  if (error) throw error
  return data as Task
}
export async function deleteTask(userId: string, id: string) {
  if (DEMO_MODE) { const s = loadDemo(); s.tasks = s.tasks.filter(x => x.id !== id); saveDemo(s); return }
  const { error } = await supabase!.from('tasks').delete().eq('id', id).eq('owner_id', userId)
  if (error) throw error
}
// Histórico de conclusões (lista separada e imutável)
export async function listCompletions(userId: string, taskId?: string): Promise<TaskCompletion[]> {
  if (DEMO_MODE) {
    const all = loadDemo().completions.slice().sort((a, b) => b.executed_at.localeCompare(a.executed_at))
    return taskId ? all.filter(c => c.task_id === taskId) : all
  }
  let q = supabase!.from('task_completions').select('*').eq('owner_id', userId).order('executed_at', { ascending: false })
  if (taskId) q = q.eq('task_id', taskId)
  const { data, error } = await q
  if (error) throw error
  return data as TaskCompletion[]
}
export async function addCompletion(userId: string, c: Omit<TaskCompletion, 'id' | 'created_at'>): Promise<TaskCompletion> {
  if (DEMO_MODE) {
    const s = loadDemo()
    const row: TaskCompletion = { id: uid(), created_at: todayISO(), ...c }
    s.completions.push(row); saveDemo(s); return row
  }
  const { data, error } = await supabase!.from('task_completions').insert({ ...c, owner_id: userId }).select().single()
  if (error) throw error
  return data as TaskCompletion
}

// ---------- Vistorias ----------
export async function listInspections(userId: string): Promise<Inspection[]> {
  if (DEMO_MODE) return loadDemo().inspections
  const { data, error } = await supabase!.from('inspections').select('*').eq('owner_id', userId).order('inspected_at', { ascending: false })
  if (error) throw error
  return data as Inspection[]
}
export async function getInspectionItems(_userId: string, inspectionId: string): Promise<InspectionItem[]> {
  if (DEMO_MODE) return loadDemo().items.filter(i => i.inspection_id === inspectionId)
  const { data, error } = await supabase!.from('inspection_items').select('*').eq('inspection_id', inspectionId)
  if (error) throw error
  return data as InspectionItem[]
}
export async function saveInspection(userId: string, insp: Partial<Inspection> & { id?: string }, items: Array<Partial<InspectionItem>>): Promise<Inspection> {
  if (DEMO_MODE) {
    const s = loadDemo()
    let row: Inspection
    if (insp.id) {
      const i = s.inspections.findIndex(x => x.id === insp.id)
      row = { ...s.inspections[i], ...insp } as Inspection
      s.inspections[i] = row
      s.items = s.items.filter(x => x.inspection_id !== row.id)
    } else {
      row = { id: uid(), condominium_id: '', inspected_at: todayISO(), inspector: '', building_age: '', complexity: 'Média', blocks: null, units: null, floors: null, has_basement: 'Não', has_elevator: 'Não', notes: '', structure_notes: '', follow_up_deadline: null, history_answers: {}, operation_answers: {}, created_at: todayISO(), ...insp } as Inspection
      s.inspections.push(row)
    }
    for (const it of items) s.items.push({ id: uid(), inspection_id: row.id, block: '', system: '', status: 'Ok', notes: '', answers: {}, last_execution: null, ...it } as InspectionItem)
    saveDemo(s); return row
  }
  const { data, error } = await supabase!.from('inspections').upsert({ ...insp, owner_id: userId }).select().single()
  if (error) throw error
  const row = data as Inspection
  if (insp.id) await supabase!.from('inspection_items').delete().eq('inspection_id', row.id)
  if (items.length) {
    const { error: e2 } = await supabase!.from('inspection_items').insert(items.map(it => ({ ...it, inspection_id: row.id })))
    if (e2) throw e2
  }
  return row
}
export async function deleteInspection(userId: string, id: string) {
  if (DEMO_MODE) {
    const s = loadDemo()
    s.inspections = s.inspections.filter(x => x.id !== id)
    s.items = s.items.filter(x => x.inspection_id !== id)
    s.tasks = s.tasks.filter(x => x.inspection_id !== id) // exclui tarefas geradas pela vistoria
    saveDemo(s); return
  }
  // tarefas geradas pela vistoria são excluídas junto (inspection_id)
  await supabase!.from('tasks').delete().eq('inspection_id', id).eq('owner_id', userId)
  const { error } = await supabase!.from('inspections').delete().eq('id', id).eq('owner_id', userId)
  if (error) throw error
}

// ---------- Emergências ----------
export async function listEmergencies(userId: string): Promise<Emergency[]> {
  if (DEMO_MODE) return loadDemo().emergencies.slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
  const { data, error } = await supabase!.from('emergencies').select('*').eq('owner_id', userId).order('occurred_at', { ascending: false })
  if (error) throw error
  return data as Emergency[]
}
export async function saveEmergency(userId: string, e: Partial<Emergency> & { id?: string }): Promise<Emergency> {
  if (DEMO_MODE) {
    const s = loadDemo()
    if (e.id) {
      const i = s.emergencies.findIndex(x => x.id === e.id)
      if (i >= 0) { s.emergencies[i] = { ...s.emergencies[i], ...e } as Emergency; saveDemo(s); return s.emergencies[i] }
    }
    const row: Emergency = { id: uid(), condominium_id: '', occurred_at: todayISO(), system: 'Outro', what_happened: '', cause: '', solution: '', executed_by: '', amount_paid: null, notes: '', created_at: todayISO(), ...e } as Emergency
    s.emergencies.push(row); saveDemo(s); return row
  }
  const { data, error } = await supabase!.from('emergencies').upsert({ ...e, owner_id: userId }).select().single()
  if (error) throw error
  return data as Emergency
}
export async function deleteEmergency(userId: string, id: string) {
  if (DEMO_MODE) { const s = loadDemo(); s.emergencies = s.emergencies.filter(x => x.id !== id); saveDemo(s); return }
  const { error } = await supabase!.from('emergencies').delete().eq('id', id).eq('owner_id', userId)
  if (error) throw error
}

// ---------- Anexos ----------
export async function listAttachments(userId: string, taskId: string): Promise<Attachment[]> {
  if (DEMO_MODE) return loadDemo().attachments.filter(a => a.task_id === taskId)
  const { data, error } = await supabase!.from('task_attachments').select('*').eq('task_id', taskId).eq('owner_id', userId)
  if (error) throw error
  return data as Attachment[]
}
export async function addAttachment(userId: string, taskId: string, file: File): Promise<Attachment> {
  if (file.size > 8 * 1024 * 1024) throw new Error('Arquivo maior que 8 MB.')
  if (DEMO_MODE) {
    const s = loadDemo()
    const dataUrl = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file) })
    const row: Attachment = { id: uid(), task_id: taskId, file_name: file.name, file_type: file.type, storage_path: `demo/${taskId}/${file.name}`, data_url: dataUrl, created_at: todayISO() }
    s.attachments.push(row); saveDemo(s); return row
  }
  const path = `${userId}/${taskId}/${Date.now()}-${file.name}`
  const { error: upErr } = await supabase!.storage.from('anexos').upload(path, file)
  if (upErr) throw upErr
  const { data, error } = await supabase!.from('task_attachments').insert({ owner_id: userId, task_id: taskId, file_name: file.name, file_type: file.type, storage_path: path }).select().single()
  if (error) throw error
  return data as Attachment
}
export async function deleteAttachment(userId: string, a: Attachment) {
  if (DEMO_MODE) { const s = loadDemo(); s.attachments = s.attachments.filter(x => x.id !== a.id); saveDemo(s); return }
  await supabase!.storage.from('anexos').remove([a.storage_path])
  const { error } = await supabase!.from('task_attachments').delete().eq('id', a.id).eq('owner_id', userId)
  if (error) throw error
}
export async function attachmentUrl(a: Attachment): Promise<string> {
  if (a.data_url) return a.data_url
  const { data } = await supabase!.storage.from('anexos').createSignedUrl(a.storage_path, 3600)
  return data?.signedUrl ?? '#'
}

// ---------- Cofre de laudos e documentos ----------
export async function listDocuments(userId: string): Promise<VaultDocument[]> {
  if (DEMO_MODE) return (loadDemo().documents ?? []).slice().sort((a, b) => (a.valid_until ?? '9999').localeCompare(b.valid_until ?? '9999'))
  const { data, error } = await supabase!.from('documents').select('*').eq('owner_id', userId).order('valid_until')
  if (error) throw error
  return data as VaultDocument[]
}
export async function saveDocument(userId: string, doc: Partial<VaultDocument> & { id?: string }, file?: File | null): Promise<VaultDocument> {
  if (file && file.size > 8 * 1024 * 1024) throw new Error('Arquivo maior que 8 MB.')
  if (DEMO_MODE) {
    const s = loadDemo(); s.documents = s.documents ?? []
    let dataUrl = doc.data_url
    if (file) dataUrl = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file) })
    if (doc.id) {
      const i = s.documents.findIndex(x => x.id === doc.id)
      if (i >= 0) { s.documents[i] = { ...s.documents[i], ...doc, ...(file ? { file_name: file.name, file_type: file.type, data_url: dataUrl } : {}) } as VaultDocument; saveDemo(s); return s.documents[i] }
    }
    const row: VaultDocument = { id: uid(), condominium_id: '', task_id: null, doc_type: 'Outro', title: '', issuer: '', technical_responsible: '', art_number: '', issued_at: null, valid_until: null, next_action: '', notes: '', file_name: file?.name ?? '', file_type: file?.type ?? '', storage_path: file ? `demo/doc/${file.name}` : '', data_url: dataUrl, created_at: todayISO(), ...doc } as VaultDocument
    s.documents.push(row); saveDemo(s); return row
  }
  const payload: Record<string, unknown> = { ...doc, owner_id: userId }
  delete payload.data_url
  if (file) {
    const path = `${userId}/documentos/${Date.now()}-${file.name}`
    const { error: upErr } = await supabase!.storage.from('anexos').upload(path, file)
    if (upErr) throw upErr
    payload.storage_path = path; payload.file_name = file.name; payload.file_type = file.type
  }
  const { data, error } = await supabase!.from('documents').upsert(payload).select().single()
  if (error) throw error
  return data as VaultDocument
}
export async function deleteDocument(userId: string, doc: VaultDocument) {
  if (DEMO_MODE) { const s = loadDemo(); s.documents = (s.documents ?? []).filter(x => x.id !== doc.id); saveDemo(s); return }
  if (doc.storage_path) await supabase!.storage.from('anexos').remove([doc.storage_path])
  const { error } = await supabase!.from('documents').delete().eq('id', doc.id).eq('owner_id', userId)
  if (error) throw error
}
export async function documentUrl(doc: VaultDocument): Promise<string> {
  if (doc.data_url) return doc.data_url
  if (!doc.storage_path) return '#'
  const { data } = await supabase!.storage.from('anexos').createSignedUrl(doc.storage_path, 3600)
  return data?.signedUrl ?? '#'
}
