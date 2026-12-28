// Tipos centrais do MemoSin.
export type PlanId = 'gratis' | 'pro_3' | 'pro_6' | 'pro_12' | 'pro_ilimitado'
export interface Plan { id: PlanId; name: string; limit: number; price: string; priceNum: number }
export const PLANS: Plan[] = [
  { id: 'gratis', name: 'Grátis', limit: 1, price: 'R$ 0', priceNum: 0 },
  { id: 'pro_3', name: 'Pro até 3', limit: 3, price: 'R$ 49,90/mês', priceNum: 49.9 },
  { id: 'pro_6', name: 'Pro até 6', limit: 6, price: 'R$ 79,90/mês', priceNum: 79.9 },
  { id: 'pro_12', name: 'Pro até 12', limit: 12, price: 'R$ 129,90/mês', priceNum: 129.9 },
  { id: 'pro_ilimitado', name: 'Pro acima de 12', limit: 999, price: 'R$ 209,90/mês', priceNum: 209.9 },
]
export const planById = (id: string): Plan => PLANS.find(p => p.id === id) ?? PLANS[0]

export interface Profile {
  id: string; email: string; plan: PlanId
  // "Seus dados": saem no cabeçalho da lista exportada para o prestador.
  name: string; phone: string
}

export interface Condominium {
  id: string; name: string; address: string; city: string; units: number | null
  caretaker: string; caretaker_contact: string; notes: string; created_at: string
  // Dados da edificação (pré-preenchem a vistoria EssencialPro)
  building_age: string; blocks: number | null; floors: number | null
  has_basement: string; has_elevator: string
  // PMOC: capacidade total de ar-condicionado nas áreas comuns (BTU/h).
  // Acima de 60.000 BTU/h exige responsável técnico habilitado com ART/TRT
  // (Portaria MS 3.523/1998, art. 6º).
  ac_capacity_btu: number | null
  technical_responsible: string; rt_registration: string
  art_number: string; art_valid_until: string | null
}

export interface Task {
  id: string; condominium_id: string; title: string; category: string; service: string
  periodicity_months: number | null; last_execution: string | null; next_due: string | null
  provider: string; provider_contact: string; last_paid: number | null; notes: string
  status: string; completed_at: string | null; completed_by: string | null
  inspection_id?: string | null; generated?: boolean; created_at: string
}

export interface TaskCompletion {
  id: string; task_id: string; executed_at: string; next_due: string | null
  executed_by: string; amount_paid: number | null; notes: string; created_at: string
  // Registro de execução guiado
  checklist: string[]; photo_before?: string; photo_after?: string
}

export type Rating = 'Ok' | 'Atenção' | 'Crítico'
export interface InspectionItem {
  id: string; inspection_id: string; block: string; system: string
  status: Rating; notes: string; answers?: Record<string, string>
  // Vistoria ligada aos prazos: data da última execução gera/atualiza a
  // tarefa do serviço correspondente, mesmo com o sistema Ok.
  last_execution: string | null
}
export interface Inspection {
  id: string; condominium_id: string; inspected_at: string; inspector: string
  building_age: string; complexity: string; blocks: number | null; units: number | null; floors: number | null
  has_basement: string; has_elevator: string; notes: string; structure_notes: string
  follow_up_deadline: string | null; history_answers: Record<string, string>; operation_answers: Record<string, string>
  created_at: string; items?: InspectionItem[]
}

export interface Emergency {
  id: string; condominium_id: string; occurred_at: string; system: string; what_happened: string
  cause: string; solution: string; executed_by: string; amount_paid: number | null; notes: string; created_at: string
}

export interface Attachment {
  id: string; task_id: string; file_name: string; file_type: string
  storage_path: string; data_url?: string; created_at: string
}

// Cofre de laudos e documentos com validade.
export interface VaultDocument {
  id: string; condominium_id: string; task_id: string | null
  doc_type: string; title: string; issuer: string; technical_responsible: string
  art_number: string; issued_at: string | null; valid_until: string | null
  next_action: string; notes: string
  file_name: string; file_type: string; storage_path: string; data_url?: string
  created_at: string
}
export const DOCUMENT_TYPES = [
  'Laudo do SPDA', 'ART/TRT', 'PMOC', 'Análise da qualidade do ar',
  'Certificado de dedetização', 'Laudo de elevador (RIA)', 'AVCB / Bombeiros',
  'Apólice de seguro', 'Contrato de manutenção', 'Relatório de vistoria', 'Outro',
]
