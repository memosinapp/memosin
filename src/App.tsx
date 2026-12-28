// MemoSin — A memória do seu condomínio, em dia.
// Apoio ao síndico na correria do dia a dia: manutenções preventivas com
// prazos e normas, vistoria EssencialPro, cofre de laudos, emergências e
// a lista pronta para o prestador. Produto do síndico, para síndicos sem
// distinção (morador ou profissional).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './lib/supabase'
import {
  DEMO_MODE, getSession, signInDemo, signOutDemo, getProfile, setPlan, saveProfile,
  listCondominiums, saveCondominium, deleteCondominium,
  listTasks, saveTask, deleteTask, listCompletions, addCompletion,
  listInspections, getInspectionItems, saveInspection, deleteInspection,
  listEmergencies, saveEmergency, deleteEmergency,
  listAttachments, addAttachment, deleteAttachment, attachmentUrl,
  listDocuments, saveDocument, deleteDocument, documentUrl,
  type SessionUser,
} from './lib/db'
import {
  PLANS, planById, DOCUMENT_TYPES,
  type Condominium, type Task, type TaskCompletion, type Inspection,
  type Emergency, type Attachment, type VaultDocument, type Profile, type PlanId, type Rating,
} from './lib/types'
import { SERVICES, MODELS, serviceByName, categoriesOf, INSP_BLOCKS, ALL_INSP_SYSTEMS, HISTORY_QUESTIONS, OPERATION_QUESTIONS, EMERGENCY_TOPICS } from './lib/catalog'
import { todayISO, fmtDate, fmtBRL, addMonths, taskStatus, STATUS_LABEL, matchesAllTerms, uid } from './lib/utils'
import { buildPdf, downloadBlob, type PdfLine } from './lib/pdf'

export function Logo() {
  return (
    <span className="logo">
      <span className="logo-mark">M</span>
      <span>Memo<em>Sin</em></span>
    </span>
  )
}

type View = 'home' | 'planning' | 'emergencies' | 'condo' | 'plans'
type StatusFilter = 'todas' | 'vencida' | 'em_breve' | 'em_dia'

const statusChip = (t: Task) => {
  const s = taskStatus(t.next_due)
  return <span className={`chip ${s === 'vencida' ? 'bad' : s === 'em_breve' ? 'warn' : 'ok'}`}>{STATUS_LABEL[s]}</span>
}
const docStatus = (d: VaultDocument) => {
  if (!d.valid_until) return { label: 'Sem validade', cls: 'lav' }
  const s = taskStatus(d.valid_until)
  return s === 'vencida' ? { label: 'Vencido', cls: 'bad' } : s === 'em_breve' ? { label: 'Vence em 30 dias', cls: 'warn' } : { label: 'Válido', cls: 'ok' }
}
const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v.replace(/\./g, '').replace(',', '.')))
const moneyOrNull = (v: string) => (v.trim() === '' ? null : Number(v.replace(/\./g, '').replace(',', '.')))

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="btn secondary small" onClick={onClose}>Fechar</button>
        </div>
        {children}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ login
function AuthScreen({ onDone }: { onDone: (u: SessionUser) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true); setMsg('')
    try {
      if (DEMO_MODE) {
        if (!email.includes('@')) throw new Error('Informe um e-mail válido.')
        onDone(await signInDemo(email.trim()))
        return
      }
      if (mode === 'criar') {
        const { data, error } = await supabase!.auth.signUp({ email: email.trim(), password })
        if (error) throw error
        if (data.user && data.session) onDone({ id: data.user.id, email: data.user.email ?? email })
        else setMsg('Conta criada. Confirme o e-mail que enviamos e depois entre.')
      } else {
        const { data, error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        onDone({ id: data.user.id, email: data.user.email ?? email })
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Não foi possível entrar.')
    } finally { setBusy(false) }
  }
  async function google() {
    if (DEMO_MODE) { setMsg('Login com Google fica disponível quando o Supabase estiver configurado (veja o guia).'); return }
    await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
  }
  return (
    <div className="wrap" style={{ maxWidth: 520 }}>
      <div style={{ margin: '36px 0 18px' }}><Logo /></div>
      <div className="hero">
        <h1 style={{ margin: '0 0 8px', fontSize: 30 }}>A memória do seu condomínio, em dia.</h1>
        <p style={{ margin: 0, opacity: .92 }}>
          Manutenções preventivas, prazos com referência de norma, vistoria EssencialPro,
          laudos guardados e a lista pronta para o prestador — sem depender da própria cabeça.
        </p>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0 }}>{mode === 'entrar' ? 'Entrar' : 'Criar conta grátis'}</h2>
        {DEMO_MODE && <p className="chip amber">Modo demonstração — dados de exemplo, só neste navegador</p>}
        <label>E-mail</label>
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@exemplo.com" />
        {!DEMO_MODE && (<><label>Senha</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Sua senha" /></>)}
        {msg && <p className="muted">{msg}</p>}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" disabled={busy} onClick={submit}>{mode === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
          <button className="btn secondary" onClick={google}>Entrar com Google</button>
        </div>
        <p className="muted">
          {mode === 'entrar'
            ? <>Ainda não tem conta? <a href="#" onClick={e => { e.preventDefault(); setMode('criar') }}>Criar grátis</a> — 1 condomínio sem pagar nada.</>
            : <>Já tem conta? <a href="#" onClick={e => { e.preventDefault(); setMode('entrar') }}>Entrar</a>.</>}
        </p>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------- app
export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [checking, setChecking] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [condos, setCondos] = useState<Condominium[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [completions, setCompletions] = useState<TaskCompletion[]>([])
  const [inspections, setInspections] = useState<Inspection[]>([])
  const [emergencies, setEmergencies] = useState<Emergency[]>([])
  const [documents, setDocuments] = useState<VaultDocument[]>([])
  const [view, setView] = useState<View>('home')
  const [selectedCondo, setSelectedCondo] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todas')
  const [serviceFilter, setServiceFilter] = useState('')
  const [condoFilter, setCondoFilter] = useState('')
  const [emgCondoFilter, setEmgCondoFilter] = useState('')
  const [planTab, setPlanTab] = useState<'hoje' | 'semana'>('hoje')
  const [search, setSearch] = useState<string | null>(null)
  const [modal, setModal] = useState<React.ReactNode>(null)
  const [error, setError] = useState('')
  const tasksRef = useRef<HTMLDivElement>(null)

  useEffect(() => { getSession().then(u => { setUser(u); setChecking(false) }).catch(() => setChecking(false)) }, [])

  const reload = useCallback(async () => {
    if (!user) return
    try {
      const [p, c, t, comp, insp, emg, docs] = await Promise.all([
        getProfile(user.id), listCondominiums(user.id), listTasks(user.id),
        listCompletions(user.id), listInspections(user.id), listEmergencies(user.id), listDocuments(user.id),
      ])
      setProfile(p ? { ...p, name: p.name ?? '', phone: p.phone ?? '' } : { id: user.id, email: user.email, plan: 'gratis', name: '', phone: '' })
      setCondos(c); setTasks(t); setCompletions(comp); setInspections(insp); setEmergencies(emg); setDocuments(docs)
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro ao carregar os dados.') }
  }, [user])
  useEffect(() => { reload() }, [reload])

  const plan = planById(profile?.plan ?? 'gratis')
  const condoName = (id: string) => condos.find(c => c.id === id)?.name ?? 'Condomínio'
  const sortedTasks = useMemo(() => tasks.slice().sort((a, b) => (a.next_due ?? '9999').localeCompare(b.next_due ?? '9999')), [tasks])
  const counts = useMemo(() => ({
    vencida: tasks.filter(t => taskStatus(t.next_due) === 'vencida').length,
    em_breve: tasks.filter(t => taskStatus(t.next_due) === 'em_breve').length,
    em_dia: tasks.filter(t => taskStatus(t.next_due) === 'em_dia').length,
  }), [tasks])
  const emg30 = useMemo(() => {
    const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
    return emergencies.filter(e => e.occurred_at >= since)
  }, [emergencies])
  const filteredTasks = sortedTasks.filter(t =>
    (statusFilter === 'todas' || taskStatus(t.next_due) === statusFilter) &&
    (!serviceFilter || t.service === serviceFilter) &&
    (!condoFilter || t.condominium_id === condoFilter))
  const attention = sortedTasks.filter(t => taskStatus(t.next_due) !== 'em_dia').slice(0, 5)

  function goTasks(status: StatusFilter) {
    setStatusFilter(status); setView('home')
    setTimeout(() => tasksRef.current?.scrollIntoView({ behavior: 'smooth' }), 60)
  }
  async function signOut() {
    if (DEMO_MODE) await signOutDemo(); else await supabase!.auth.signOut()
    setUser(null)
  }

  // ---------------------------------------------------------- exportações
  // A lista que vai para o prestador: SEM valor pago e SEM prestador/executor.
  // Cabeçalho com nome e telefone do síndico e título com o recorte.
  function exportTitle() {
    const parts: string[] = []
    if (serviceFilter) parts.push(serviceFilter)
    else if (statusFilter === 'vencida') parts.push('Serviços vencidos')
    else if (statusFilter === 'em_breve') parts.push('Serviços que vencem em 30 dias')
    else if (statusFilter === 'em_dia') parts.push('Serviços em dia')
    else parts.push('Lista de serviços')
    if (serviceFilter && statusFilter !== 'todas') parts.push(STATUS_LABEL[statusFilter as keyof typeof STATUS_LABEL])
    if (condoFilter) parts.push(condoName(condoFilter))
    return parts.join(' — ')
  }
  function exportHeaderLines() {
    const lines: string[] = []
    if (profile?.name) lines.push(`Síndico: ${profile.name}`)
    if (profile?.phone) lines.push(`Telefone/WhatsApp do síndico: ${profile.phone}`)
    lines.push(`Gerado em ${fmtDate(todayISO())} pelo MemoSin`)
    return lines
  }
  function exportPdf() {
    const lines: PdfLine[] = []
    for (const t of filteredTasks) {
      const c = condos.find(x => x.id === t.condominium_id)
      lines.push({ text: `${t.title} — ${STATUS_LABEL[taskStatus(t.next_due)]}`, bold: true, spaceBefore: 8 })
      lines.push({ text: `Condomínio: ${c?.name ?? ''}${c?.address ? ` · ${c.address}` : ''}${c?.city ? ` · ${c.city}` : ''}` })
      lines.push({ text: `Data limite: ${fmtDate(t.next_due)} · Último serviço: ${fmtDate(t.last_execution)}` })
      if (t.notes) lines.push({ text: `Observações: ${t.notes}` })
    }
    if (!filteredTasks.length) lines.push({ text: 'Nenhum serviço neste recorte.' })
    downloadBlob(buildPdf({ title: exportTitle(), headerLines: exportHeaderLines(), lines }),
      `memosin-lista-${todayISO()}.pdf`)
  }
  function exportCsv() {
    const rows = [
      ['MemoSin — ' + exportTitle()],
      ...exportHeaderLines().map(l => [l]),
      [],
      ['Serviço', 'Condomínio', 'Endereço', 'Cidade', 'Data limite', 'Status', 'Último serviço', 'Observações'],
      ...filteredTasks.map(t => {
        const c = condos.find(x => x.id === t.condominium_id)
        return [t.title, c?.name ?? '', c?.address ?? '', c?.city ?? '', fmtDate(t.next_due),
          STATUS_LABEL[taskStatus(t.next_due)], fmtDate(t.last_execution), t.notes ?? '']
      }),
    ]
    const csv = '﻿' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n')
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `memosin-lista-${todayISO()}.csv`)
  }
  async function inspectionPdf(insp: Inspection) {
    const items = insp.items ?? await getInspectionItems(user!.id, insp.id)
    const c = condos.find(x => x.id === insp.condominium_id)
    const lines: PdfLine[] = [
      { text: `Condomínio: ${c?.name ?? ''}${c?.address ? ` · ${c.address}` : ''}`, bold: true },
      { text: `Data da vistoria: ${fmtDate(insp.inspected_at)} · Vistoriador: ${insp.inspector || '—'}` },
      { text: `Edificação: ${insp.building_age || '—'} · Blocos: ${insp.blocks ?? '—'} · Pavimentos: ${insp.floors ?? '—'} · Unidades: ${insp.units ?? '—'} · Subsolo/garagem: ${insp.has_basement} · Elevador: ${insp.has_elevator}` },
    ]
    let lastBlock = ''
    for (const it of items) {
      if (it.block !== lastBlock) { lines.push({ text: it.block, bold: true, size: 13, spaceBefore: 12 }); lastBlock = it.block }
      lines.push({ text: `${it.system}: ${it.status}`, bold: true, spaceBefore: 6 })
      for (const [q, a] of Object.entries(it.answers ?? {})) if (a) lines.push({ text: `- ${q} ${a}` })
      const sys = ALL_INSP_SYSTEMS.find(s => s.system === it.system)
      const svc = sys?.service ? serviceByName(sys.service) : undefined
      if (svc && it.last_execution) {
        lines.push({ text: `Última execução: ${fmtDate(it.last_execution)} · Prazo sugerido: ${svc.periodicity} meses · Próxima: ${fmtDate(addMonths(it.last_execution, svc.periodicity!))}` })
        lines.push({ text: `Referência: ${svc.norm}` })
      }
      if (it.notes) lines.push({ text: `Observações: ${it.notes}` })
    }
    if (insp.notes) lines.push({ text: 'Observações gerais', bold: true, size: 13, spaceBefore: 12 }, { text: insp.notes })
    downloadBlob(buildPdf({ title: 'Relatório de vistoria EssencialPro', headerLines: exportHeaderLines(), lines }),
      `memosin-vistoria-${insp.inspected_at}.pdf`)
  }

  // ------------------------------------------------------------ formulários
  function openCondoForm(existing?: Condominium) {
    if (!existing && condos.length >= plan.limit) { setView('plans'); return }
    setModal(<CondoForm key={uid()} existing={existing} onClose={() => setModal(null)}
      onSave={async data => { await saveCondominium(user!.id, data); setModal(null); reload() }}
      onDelete={existing ? async () => { await deleteCondominium(user!.id, existing.id); setModal(null); setView('home'); reload() } : undefined} />)
  }
  function openTaskForm(existing?: Task, presetCondo?: string) {
    setModal(<TaskForm key={uid()} existing={existing} condos={condos} presetCondo={presetCondo ?? condoFilter}
      onClose={() => setModal(null)}
      onSave={async data => { await saveTask(user!.id, data); setModal(null); reload() }}
      onDelete={existing ? async () => { await deleteTask(user!.id, existing.id); setModal(null); reload() } : undefined}
      userId={user!.id} />)
  }
  function openCompletion(task: Task) {
    setModal(<GuidedCompletion key={uid()} task={task} condoName={condoName(task.condominium_id)}
      history={completions.filter(c => c.task_id === task.id)}
      onClose={() => setModal(null)}
      onSave={async (comp, docFile) => {
        await addCompletion(user!.id, comp)
        await saveTask(user!.id, {
          id: task.id, last_execution: comp.executed_at, next_due: comp.next_due,
          last_paid: comp.amount_paid, completed_at: new Date().toISOString(), completed_by: comp.executed_by,
        })
        if (docFile) await saveDocument(user!.id, {
          condominium_id: task.condominium_id, task_id: task.id, doc_type: 'Relatório de vistoria',
          title: `${task.title} — ${fmtDate(comp.executed_at)}`, issued_at: comp.executed_at,
        }, docFile)
        setModal(null); reload()
      }} />)
  }
  function openEmergencyForm(existing?: Emergency, presetCondo?: string) {
    setModal(<EmergencyForm key={uid()} existing={existing} condos={condos} presetCondo={presetCondo}
      onClose={() => setModal(null)}
      onSave={async data => { await saveEmergency(user!.id, data); setModal(null); reload() }}
      onDelete={existing ? async () => { await deleteEmergency(user!.id, existing.id); setModal(null); reload() } : undefined} />)
  }
  function openDocumentForm(existing?: VaultDocument, presetCondo?: string) {
    setModal(<DocumentForm key={uid()} existing={existing} condos={condos} presetCondo={presetCondo}
      onClose={() => setModal(null)}
      onSave={async (data, file) => { await saveDocument(user!.id, data, file); setModal(null); reload() }}
      onDelete={existing ? async () => { await deleteDocument(user!.id, existing); setModal(null); reload() } : undefined} />)
  }
  function openProfileForm() {
    setModal(<ProfileForm key={uid()} profile={profile!} onClose={() => setModal(null)}
      onSave={async p => { await saveProfile(user!.id, p); setModal(null); reload() }} />)
  }
  function openInspectionForm(existing?: Inspection, presetCondo?: string) {
    setModal(<InspectionForm key={uid()} existing={existing} condos={condos} presetCondo={presetCondo}
      inspections={inspections} userId={user!.id} onClose={() => setModal(null)}
      onSaved={async () => { setModal(null); reload() }} />)
  }

  if (checking) return <div className="wrap"><Logo /><p className="muted">Carregando…</p></div>
  if (!user) return <AuthScreen onDone={setUser} />

  const selected = condos.find(c => c.id === selectedCondo)
  const searchResults = search !== null ? {
    condos: condos.filter(c => matchesAllTerms(`${c.name} ${c.address} ${c.city}`, search)),
    tasks: sortedTasks.filter(t => matchesAllTerms(`${t.title} ${t.service} ${t.provider} ${condoName(t.condominium_id)}`, search)),
    inspections: inspections.filter(i => matchesAllTerms(`vistoria ${condoName(i.condominium_id)} ${i.inspector}`, search)),
    documents: documents.filter(d => matchesAllTerms(`${d.title} ${d.doc_type} ${condoName(d.condominium_id)}`, search)),
  } : null

  return (
    <div className="wrap">
      <header className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <button onClick={() => setView('home')} style={{ background: 'none', border: 0, padding: 0 }}><Logo /></button>
        <div className="row">
          <button className="btn secondary small" onClick={() => setSearch('')}>Buscar</button>
          <button className="btn secondary small" onClick={openProfileForm}>Seus dados</button>
          <button className="btn secondary small" onClick={signOut}>Sair</button>
        </div>
      </header>
      {DEMO_MODE && <p className="chip amber">Modo demonstração — dados de exemplo fictícios, salvos só neste navegador</p>}
      {error && <p className="chip bad">{error}</p>}

      <div className="card row" style={{ justifyContent: 'space-between', margin: '10px 0 14px' }}>
        <span><b>Plano atual: {plan.name}</b> <span className="muted">· {condos.length} de {plan.limit >= 999 ? '∞' : plan.limit} condomínio(s)</span></span>
        <button className="btn secondary small" onClick={() => setView('plans')}>Ver / trocar plano</button>
      </div>

      {view === 'plans' && (
        <section>
          <h2>Planos</h2>
          <p className="muted">A assinatura acompanha quantos condomínios você cuida, do primeiro em diante. Síndico morador ou profissional, sem distinção.</p>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
            {PLANS.map(p => (
              <div key={p.id} className="card" style={p.id === plan.id ? { outline: '2.5px solid var(--blue)' } : undefined}>
                <h3 style={{ margin: '0 0 4px' }}>{p.name}</h3>
                <p style={{ margin: 0 }}><b>{p.price}</b></p>
                <p className="muted">Até {p.limit >= 999 ? 'quantos precisar' : `${p.limit} condomínio(s)`}</p>
                {p.id === plan.id
                  ? <span className="chip ok">Plano atual</span>
                  : <button className="btn small" onClick={async () => { await setPlan(user.id, p.id as PlanId); reload() }}>
                      {DEMO_MODE ? 'Trocar (demonstração)' : 'Assinar'}
                    </button>}
              </div>
            ))}
          </div>
          {!DEMO_MODE && <p className="muted">O pagamento é feito fora do app (link de assinatura); depois da confirmação, o plano é liberado na sua conta.</p>}
          <button className="btn secondary" style={{ marginTop: 14 }} onClick={() => setView('home')}>Voltar</button>
        </section>
      )}

      {view === 'planning' && (
        <PlanningView tasks={sortedTasks} condos={condos} emergencies={emergencies} documents={documents}
          inspections={inspections} tab={planTab} setTab={setPlanTab} condoName={condoName}
          onTask={t => openTaskForm(t)} onCondo={id => { setSelectedCondo(id); setView('condo') }}
          onBack={() => setView('home')} />
      )}

      {view === 'emergencies' && (
        <section>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0 }}>Emergências — últimos 30 dias</h2>
            <button className="btn danger" onClick={() => openEmergencyForm(undefined, emgCondoFilter || undefined)}>Nova emergência</button>
          </div>
          <label>Filtrar por condomínio</label>
          <select value={emgCondoFilter} onChange={e => setEmgCondoFilter(e.target.value)}>
            <option value="">Todos os condomínios</option>
            {condos.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div className="grid" style={{ marginTop: 14 }}>
            {emg30.filter(e => !emgCondoFilter || e.condominium_id === emgCondoFilter).map(e => (
              <button key={e.id} className="card" style={{ textAlign: 'left' }} onClick={() => openEmergencyForm(e)}>
                <b>{e.system}</b> <span className="chip bad">{fmtDate(e.occurred_at)}</span>
                <div className="muted">{condoName(e.condominium_id)} · {e.what_happened}</div>
                {e.solution && <div className="muted">Solução: {e.solution}</div>}
              </button>
            ))}
            {!emg30.length && <p className="muted">Nenhuma emergência nos últimos 30 dias. Que continue assim.</p>}
          </div>
          <button className="btn secondary" style={{ marginTop: 14 }} onClick={() => setView('home')}>Voltar</button>
        </section>
      )}

      {view === 'condo' && selected && (
        <CondoDetail condo={selected} tasks={sortedTasks.filter(t => t.condominium_id === selected.id)}
          inspections={inspections.filter(i => i.condominium_id === selected.id)}
          emergencies={emergencies.filter(e => e.condominium_id === selected.id)}
          documents={documents.filter(d => d.condominium_id === selected.id)}
          onBack={() => setView('home')} onEdit={() => openCondoForm(selected)}
          onTask={t => openTaskForm(t)} onNewTask={() => openTaskForm(undefined, selected.id)}
          onComplete={openCompletion} onNewInspection={() => openInspectionForm(undefined, selected.id)}
          onInspection={i => openInspectionForm(i)} onInspectionPdf={inspectionPdf}
          onNewEmergency={() => openEmergencyForm(undefined, selected.id)} onEmergency={e => openEmergencyForm(e)}
          onNewDocument={() => openDocumentForm(undefined, selected.id)} onDocument={d => openDocumentForm(d)} />
      )}

      {view === 'home' && (
        <main>
          <div className="hero">
            <h1 style={{ margin: '0 0 6px', fontSize: 26 }}>A memória do seu condomínio, em dia.</h1>
            <p style={{ margin: 0, opacity: .92 }}>Apoio na correria do dia a dia: demandas organizadas, prazos sob controle, sem depender da própria cabeça.</p>
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn amber" onClick={() => setView('planning')}>Hoje / Esta semana</button>
              <button className="btn secondary" onClick={() => openCondoForm()}>Novo condomínio</button>
            </div>
          </div>

          <div className="stat-grid" style={{ marginTop: 14 }}>
            <button className={`stat ${statusFilter === 'vencida' ? 'active' : ''}`} onClick={() => goTasks(statusFilter === 'vencida' ? 'todas' : 'vencida')}>
              <b style={{ color: 'var(--danger)' }}>{counts.vencida}</b><span className="chip bad">Vencidas</span>
            </button>
            <button className={`stat ${statusFilter === 'em_breve' ? 'active' : ''}`} onClick={() => goTasks(statusFilter === 'em_breve' ? 'todas' : 'em_breve')}>
              <b style={{ color: 'var(--warn)' }}>{counts.em_breve}</b><span className="chip warn">Vence em 30 dias</span>
            </button>
            <button className={`stat ${statusFilter === 'em_dia' ? 'active' : ''}`} onClick={() => goTasks(statusFilter === 'em_dia' ? 'todas' : 'em_dia')}>
              <b style={{ color: 'var(--mint)' }}>{counts.em_dia}</b><span className="chip ok">Em dia</span>
            </button>
            <button className="stat" onClick={() => setView('emergencies')}>
              <b style={{ color: 'var(--danger)' }}>{emg30.length}</b><span className="chip bad">Emergências 30 dias</span>
            </button>
          </div>

          {attention.length > 0 && (
            <section style={{ marginTop: 20 }}>
              <h2>Precisa da sua atenção</h2>
              <div className="grid">
                {attention.map(t => (
                  <button key={t.id} className="card row" style={{ textAlign: 'left', justifyContent: 'space-between' }} onClick={() => openTaskForm(t)}>
                    <span><b>{t.title}</b><div className="muted">{condoName(t.condominium_id)} · vence {fmtDate(t.next_due)}</div></span>
                    {statusChip(t)}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section style={{ marginTop: 22 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0 }}>Seus condomínios</h2>
              <button className="btn small" onClick={() => openCondoForm()}>Novo condomínio</button>
            </div>
            <div className="grid" style={{ marginTop: 12 }}>
              {condos.map(c => (
                <div key={c.id} className="card row" style={{ justifyContent: 'space-between' }}>
                  <button style={{ background: 'none', border: 0, textAlign: 'left', padding: 0 }}
                    onClick={() => { setSelectedCondo(c.id); setView('condo') }}>
                    <b style={{ fontSize: 17 }}>{c.name}</b>
                    <div className="muted">{c.address}{c.city ? ` · ${c.city}` : ''}{c.units ? ` · ${c.units} unidades` : ''}</div>
                    {(c.ac_capacity_btu ?? 0) > 60000 && <span className="chip warn">PMOC acima de 60.000 BTU/h — exige responsável técnico</span>}
                  </button>
                  <div className="row">
                    <button className="btn secondary small" onClick={() => { setCondoFilter(c.id); goTasks('todas') }}>Ver tarefas</button>
                    <button className="btn secondary small" onClick={() => openCondoForm(c)}>Editar</button>
                  </div>
                </div>
              ))}
              {!condos.length && <p className="muted">Nenhum condomínio ainda. Cadastre o primeiro para começar — é grátis.</p>}
            </div>
          </section>

          <section ref={tasksRef} style={{ marginTop: 22 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0 }}>Serviços e prazos</h2>
              <button className="btn small" onClick={() => openTaskForm()}>Nova tarefa</button>
            </div>
            <label>Filtrar por serviço</label>
            <select value={serviceFilter} onChange={e => setServiceFilter(e.target.value)}>
              <option value="">Todos os serviços</option>
              {categoriesOf().map(cat => (
                <optgroup key={cat} label={cat}>
                  {SERVICES.filter(s => s.category === cat).map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
                </optgroup>
              ))}
            </select>
            <label>Filtrar por condomínio</label>
            <select value={condoFilter} onChange={e => setCondoFilter(e.target.value)}>
              <option value="">Todos os condomínios</option>
              {condos.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <div className="tabs" style={{ marginTop: 12 }}>
              {(['todas', 'vencida', 'em_breve', 'em_dia'] as StatusFilter[]).map(s => (
                <button key={s} className={`tab ${statusFilter === s ? 'active' : ''}`} onClick={() => setStatusFilter(s)}>
                  {s === 'todas' ? 'Todas' : STATUS_LABEL[s as keyof typeof STATUS_LABEL]}
                </button>
              ))}
              {(statusFilter !== 'todas' || serviceFilter || condoFilter) && (
                <button className="tab" onClick={() => { setStatusFilter('todas'); setServiceFilter(''); setCondoFilter('') }}>Limpar filtros</button>
              )}
            </div>

            <div className="card" style={{ marginTop: 14, background: 'var(--lav)' }}>
              <b>Imprimir / exportar lista — {exportTitle()}</b>
              <p className="muted" style={{ margin: '6px 0' }}>
                {filteredTasks.length} serviço(s) neste recorte. A lista sai com seu nome e telefone
                {profile?.name ? '' : ' (cadastre em "Seus dados")'}, sem valor pago e sem prestador.
              </p>
              <div className="row">
                <button className="btn small" onClick={exportPdf}>Exportar lista em PDF</button>
                <button className="btn secondary small" onClick={exportCsv}>Exportar planilha CSV</button>
              </div>
            </div>

            <div className="grid" style={{ marginTop: 14 }}>
              {filteredTasks.map(t => (
                <div key={t.id} className="card">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <b>{t.title}</b>{statusChip(t)}
                  </div>
                  <div className="muted">
                    {condoName(t.condominium_id)} · data limite {fmtDate(t.next_due)}
                    {t.periodicity_months ? ` · a cada ${t.periodicity_months} mês(es)` : ''}
                    {t.last_paid != null ? ` · último serviço ${fmtBRL(t.last_paid)}` : ''}
                  </div>
                  {serviceByName(t.service)?.norm && <div className="muted">{serviceByName(t.service)!.norm}</div>}
                  <div className="row" style={{ marginTop: 10 }}>
                    <button className="btn small" onClick={() => openCompletion(t)}>Concluir</button>
                    <button className="btn secondary small" onClick={() => openTaskForm(t)}>Editar</button>
                  </div>
                </div>
              ))}
              {!filteredTasks.length && <p className="muted">Nenhum serviço neste recorte.</p>}
            </div>
          </section>

          <section style={{ marginTop: 22 }}>
            <h2>Modelos mais usados</h2>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
              {MODELS.map(m => (
                <div key={m.name} className="card">
                  <b>{m.name}</b>
                  <div className="muted">A cada {m.periodicity} mês(es){m.practiceOnly ? ' · prática de mercado' : ''}</div>
                  <div className="muted">{m.norm}</div>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {search !== null && searchResults && (
        <Modal title="Buscar" onClose={() => setSearch(null)}>
          <input autoFocus value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar condomínio, serviço, tarefa, prestador..." />
          <h3>Condomínios</h3>
          {searchResults.condos.map(c => (
            <p key={c.id}><a href="#" onClick={e => { e.preventDefault(); setSearch(null); setSelectedCondo(c.id); setView('condo') }}>{c.name}</a> <span className="muted">{c.address}</span></p>
          ))}
          <h3>Tarefas e serviços</h3>
          {searchResults.tasks.map(t => (
            <p key={t.id}><a href="#" onClick={e => { e.preventDefault(); setSearch(null); openTaskForm(t) }}>{t.title}</a> <span className="muted">{condoName(t.condominium_id)} · {fmtDate(t.next_due)}</span></p>
          ))}
          <h3>Vistorias EssencialPro</h3>
          {searchResults.inspections.map(i => (
            <p key={i.id}><a href="#" onClick={e => { e.preventDefault(); setSearch(null); openInspectionForm(i) }}>Vistoria {fmtDate(i.inspected_at)}</a> <span className="muted">{condoName(i.condominium_id)}</span></p>
          ))}
          <h3>Documentos</h3>
          {searchResults.documents.map(d => (
            <p key={d.id}><a href="#" onClick={e => { e.preventDefault(); setSearch(null); openDocumentForm(d) }}>{d.title || d.doc_type}</a> <span className="muted">{condoName(d.condominium_id)} · validade {fmtDate(d.valid_until)}</span></p>
          ))}
        </Modal>
      )}
      {modal}
    </div>
  )
}

// ------------------------------------------------------------- planejamento
function PlanningView(props: {
  tasks: Task[]; condos: Condominium[]; emergencies: Emergency[]; documents: VaultDocument[]
  inspections: Inspection[]; tab: 'hoje' | 'semana'; setTab: (t: 'hoje' | 'semana') => void
  condoName: (id: string) => string; onTask: (t: Task) => void; onCondo: (id: string) => void; onBack: () => void
}) {
  const horizon = props.tab === 'hoje' ? 0 : 7
  const limit = new Date(Date.now() + horizon * 86400000).toISOString().slice(0, 10)
  const due = props.tasks.filter(t => t.next_due && t.next_due <= limit)
  const in30 = props.tasks.filter(t => taskStatus(t.next_due) === 'em_breve')
  const docsDue = props.documents.filter(d => d.valid_until && taskStatus(d.valid_until) !== 'em_dia')
  const emgRecent = props.emergencies.filter(e => e.occurred_at >= new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10))
  const noProvider = props.tasks.filter(t => !t.provider && taskStatus(t.next_due) !== 'em_dia')
  const byCondo = props.condos.map(c => ({ condo: c, items: due.filter(t => t.condominium_id === c.id) })).filter(g => g.items.length)
  return (
    <section>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>Planejamento</h2>
        <button className="btn secondary small" onClick={props.onBack}>Voltar</button>
      </div>
      <div className="tabs" style={{ margin: '12px 0' }}>
        <button className={`tab ${props.tab === 'hoje' ? 'active' : ''}`} onClick={() => props.setTab('hoje')}>Hoje</button>
        <button className={`tab ${props.tab === 'semana' ? 'active' : ''}`} onClick={() => props.setTab('semana')}>Esta semana</button>
      </div>
      <p className="muted">
        {due.length} serviço(s) vencido(s) ou vencendo {props.tab === 'hoje' ? 'hoje' : 'nos próximos 7 dias'} ·
        {' '}{in30.length} vencem em 30 dias · {docsDue.length} documento(s) vencendo/vencido(s) ·
        {' '}{emgRecent.length} emergência(s) em 30 dias · {noProvider.length} sem prestador definido.
      </p>
      {byCondo.map(g => (
        <div key={g.condo.id} style={{ marginTop: 16 }}>
          <h3><a href="#" onClick={e => { e.preventDefault(); props.onCondo(g.condo.id) }}>{g.condo.name}</a></h3>
          <div className="grid">
            {g.items.map(t => (
              <button key={t.id} className="card row" style={{ textAlign: 'left', justifyContent: 'space-between' }} onClick={() => props.onTask(t)}>
                <span><b>{t.title}</b><div className="muted">data limite {fmtDate(t.next_due)}{t.provider ? ` · ${t.provider}` : ' · sem prestador'}</div></span>
                {statusChip(t)}
              </button>
            ))}
          </div>
        </div>
      ))}
      {!byCondo.length && <p className="muted">Nada vencido ou vencendo neste período. Tudo em dia por aqui.</p>}
      {docsDue.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <h3>Laudos e documentos vencendo</h3>
          {docsDue.map(d => (
            <p key={d.id}><span className={`chip ${docStatus(d).cls}`}>{docStatus(d).label}</span>{' '}
              <b>{d.title || d.doc_type}</b> <span className="muted">{props.condoName(d.condominium_id)} · validade {fmtDate(d.valid_until)}</span></p>
          ))}
        </div>
      )}
    </section>
  )
}

// ------------------------------------------------------- painel do condomínio
function CondoDetail(props: {
  condo: Condominium; tasks: Task[]; inspections: Inspection[]; emergencies: Emergency[]; documents: VaultDocument[]
  onBack: () => void; onEdit: () => void; onTask: (t: Task) => void; onNewTask: () => void
  onComplete: (t: Task) => void; onNewInspection: () => void; onInspection: (i: Inspection) => void
  onInspectionPdf: (i: Inspection) => void; onNewEmergency: () => void; onEmergency: (e: Emergency) => void
  onNewDocument: () => void; onDocument: (d: VaultDocument) => void
}) {
  const c = props.condo
  const pmocAlert = (c.ac_capacity_btu ?? 0) > 60000
  return (
    <section>
      <button className="btn secondary small" onClick={props.onBack}>← Voltar</button>
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
        <h2 style={{ margin: 0 }}>{c.name}</h2>
        <button className="btn secondary small" onClick={props.onEdit}>Editar condomínio</button>
      </div>
      <p className="muted">
        {c.address}{c.city ? ` · ${c.city}` : ''}{c.units ? ` · ${c.units} unidades` : ''}
        {c.building_age ? ` · edificação de ${c.building_age}` : ''}
        {c.blocks ? ` · ${c.blocks} bloco(s)` : ''}{c.floors ? ` · ${c.floors} pavimento(s)` : ''}
        {c.has_basement === 'Sim' ? ' · com subsolo/garagem' : ''}{c.has_elevator === 'Sim' ? ' · com elevador' : ''}
        {c.caretaker ? ` · zelador(a): ${c.caretaker} ${c.caretaker_contact}` : ''}
      </p>
      {c.ac_capacity_btu != null && (
        <div className="card" style={{ background: pmocAlert ? 'var(--warn-bg)' : 'var(--mint-bg)' }}>
          <b>Ar-condicionado nas áreas comuns: {c.ac_capacity_btu.toLocaleString('pt-BR')} BTU/h</b>
          {pmocAlert
            ? <p style={{ margin: '6px 0 0' }}>Acima de 60.000 BTU/h: o PMOC exige responsável técnico habilitado com ART/TRT (Portaria MS 3.523/1998, art. 6º).
                {c.technical_responsible ? ` Responsável: ${c.technical_responsible}${c.rt_registration ? ` (${c.rt_registration})` : ''}.` : ' Cadastre o responsável técnico em Editar condomínio.'}
                {c.art_number ? ` ART/TRT ${c.art_number}, validade ${fmtDate(c.art_valid_until)}.` : ''}</p>
            : <p style={{ margin: '6px 0 0' }}>Abaixo do limiar de 60.000 BTU/h para responsável técnico obrigatório; o PMOC continua recomendado (Lei 13.589/2018).</p>}
        </div>
      )}

      <div className="row" style={{ justifyContent: 'space-between', marginTop: 20 }}>
        <h3 style={{ margin: 0 }}>Serviços e prazos</h3>
        <button className="btn small" onClick={props.onNewTask}>Nova tarefa</button>
      </div>
      <div className="grid" style={{ marginTop: 10 }}>
        {props.tasks.map(t => (
          <div key={t.id} className="card">
            <div className="row" style={{ justifyContent: 'space-between' }}><b>{t.title}</b>{statusChip(t)}</div>
            <div className="muted">data limite {fmtDate(t.next_due)} · último serviço {fmtDate(t.last_execution)}
              {t.last_paid != null ? ` · ${fmtBRL(t.last_paid)}` : ''}{t.provider ? ` · ${t.provider}` : ''}</div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn small" onClick={() => props.onComplete(t)}>Concluir</button>
              <button className="btn secondary small" onClick={() => props.onTask(t)}>Editar</button>
            </div>
          </div>
        ))}
        {!props.tasks.length && <p className="muted">Nenhum serviço cadastrado neste condomínio.</p>}
      </div>

      <div className="row" style={{ justifyContent: 'space-between', marginTop: 22 }}>
        <h3 style={{ margin: 0 }}>Vistorias EssencialPro</h3>
        <button className="btn small" onClick={props.onNewInspection}>Nova vistoria</button>
      </div>
      <div className="grid" style={{ marginTop: 10 }}>
        {props.inspections.map(i => (
          <div key={i.id} className="card row" style={{ justifyContent: 'space-between' }}>
            <span><b>Vistoria de {fmtDate(i.inspected_at)}</b><div className="muted">{i.inspector || 'Sem vistoriador informado'}</div></span>
            <span className="row">
              <button className="btn secondary small" onClick={() => props.onInspection(i)}>Abrir</button>
              <button className="btn secondary small" onClick={() => props.onInspectionPdf(i)}>Relatório PDF</button>
            </span>
          </div>
        ))}
        {!props.inspections.length && <p className="muted">Nenhuma vistoria ainda. A primeira organiza o resto.</p>}
      </div>

      <div className="row" style={{ justifyContent: 'space-between', marginTop: 22 }}>
        <h3 style={{ margin: 0 }}>Cofre de laudos e documentos</h3>
        <button className="btn small" onClick={props.onNewDocument}>Novo documento</button>
      </div>
      <div className="grid" style={{ marginTop: 10 }}>
        {props.documents.map(d => (
          <button key={d.id} className="card row" style={{ textAlign: 'left', justifyContent: 'space-between' }} onClick={() => props.onDocument(d)}>
            <span><b>{d.title || d.doc_type}</b>
              <div className="muted">{d.doc_type} · validade {fmtDate(d.valid_until)}{d.art_number ? ` · ART/TRT ${d.art_number}` : ''}</div></span>
            <span className={`chip ${docStatus(d).cls}`}>{docStatus(d).label}</span>
          </button>
        ))}
        {!props.documents.length && <p className="muted">Nenhum laudo guardado. Guarde aqui SPDA, PMOC, ARTs e certificados com validade.</p>}
      </div>

      <div className="row" style={{ justifyContent: 'space-between', marginTop: 22 }}>
        <h3 style={{ margin: 0 }}>Emergências</h3>
        <button className="btn danger small" onClick={props.onNewEmergency}>Nova emergência</button>
      </div>
      <div className="grid" style={{ marginTop: 10 }}>
        {props.emergencies.map(e => (
          <button key={e.id} className="card" style={{ textAlign: 'left' }} onClick={() => props.onEmergency(e)}>
            <b>{e.system}</b> <span className="chip bad">{fmtDate(e.occurred_at)}</span>
            <div className="muted">{e.what_happened}{e.amount_paid != null ? ` · ${fmtBRL(e.amount_paid)}` : ''}</div>
          </button>
        ))}
        {!props.emergencies.length && <p className="muted">Nenhuma emergência registrada neste condomínio.</p>}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- formulários
function ProfileForm({ profile, onClose, onSave }: {
  profile: Profile; onClose: () => void; onSave: (p: { name: string; phone: string }) => Promise<void>
}) {
  const [name, setName] = useState(profile.name ?? '')
  const [phone, setPhone] = useState(profile.phone ?? '')
  return (
    <Modal title="Seus dados" onClose={onClose}>
      <p className="muted">Seu nome e telefone saem no cabeçalho da lista exportada, para o prestador saber de qual síndico ela é.</p>
      <label>Nome do síndico</label>
      <input value={name} onChange={e => setName(e.target.value)} placeholder="Seu nome" />
      <label>Telefone / WhatsApp</label>
      <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="(41) 99999-9999" />
      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn" onClick={() => onSave({ name: name.trim(), phone: phone.trim() })}>Salvar</button>
        <button className="btn secondary" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  )
}

function CondoForm({ existing, onClose, onSave, onDelete }: {
  existing?: Condominium; onClose: () => void
  onSave: (d: Partial<Condominium>) => Promise<void>; onDelete?: () => Promise<void>
}) {
  const [f, setF] = useState({
    name: existing?.name ?? '', address: existing?.address ?? '', city: existing?.city ?? 'Curitiba',
    units: existing?.units?.toString() ?? '', caretaker: existing?.caretaker ?? '',
    caretaker_contact: existing?.caretaker_contact ?? '', notes: existing?.notes ?? '',
    building_age: existing?.building_age ?? '', blocks: existing?.blocks?.toString() ?? '',
    floors: existing?.floors?.toString() ?? '', has_basement: existing?.has_basement ?? 'Não',
    has_elevator: existing?.has_elevator ?? 'Não',
    ac_capacity_btu: existing?.ac_capacity_btu?.toString() ?? '',
    technical_responsible: existing?.technical_responsible ?? '', rt_registration: existing?.rt_registration ?? '',
    art_number: existing?.art_number ?? '', art_valid_until: existing?.art_valid_until ?? '',
  })
  const set = (k: string, v: string) => setF(prev => ({ ...prev, [k]: v }))
  const btu = numOrNull(f.ac_capacity_btu)
  return (
    <Modal title={existing ? 'Editar condomínio' : 'Novo condomínio'} onClose={onClose}>
      <label>Nome do condomínio *</label>
      <input value={f.name} onChange={e => set('name', e.target.value)} />
      <label>Endereço</label>
      <input value={f.address} onChange={e => set('address', e.target.value)} placeholder="Rua, número — bairro" />
      <label>Cidade</label>
      <input value={f.city} onChange={e => set('city', e.target.value)} />
      <label>Número de unidades</label>
      <input inputMode="numeric" value={f.units} onChange={e => set('units', e.target.value)} />
      <label>Zelador(a)</label>
      <input value={f.caretaker} onChange={e => set('caretaker', e.target.value)} />
      <label>Contato do zelador(a)</label>
      <input value={f.caretaker_contact} onChange={e => set('caretaker_contact', e.target.value)} />
      <h3>Dados da edificação</h3>
      <label>Idade da edificação</label>
      <input value={f.building_age} onChange={e => set('building_age', e.target.value)} placeholder="Ex.: 26 anos" />
      <label>Número de blocos</label>
      <input inputMode="numeric" value={f.blocks} onChange={e => set('blocks', e.target.value)} />
      <label>Número de pavimentos</label>
      <input inputMode="numeric" value={f.floors} onChange={e => set('floors', e.target.value)} />
      <label>Subsolo / garagem</label>
      <select value={f.has_basement} onChange={e => set('has_basement', e.target.value)}><option>Sim</option><option>Não</option></select>
      <label>Elevador</label>
      <select value={f.has_elevator} onChange={e => set('has_elevator', e.target.value)}><option>Sim</option><option>Não</option></select>
      <h3>Ar-condicionado / PMOC</h3>
      <label>Capacidade total nas áreas comuns (BTU/h)</label>
      <input inputMode="numeric" value={f.ac_capacity_btu} onChange={e => set('ac_capacity_btu', e.target.value)} placeholder="Ex.: 72000" />
      {(btu ?? 0) > 60000 && <p className="chip warn">Acima de 60.000 BTU/h: exige responsável técnico habilitado com ART/TRT (Portaria MS 3.523/1998, art. 6º)</p>}
      <label>Responsável técnico</label>
      <input value={f.technical_responsible} onChange={e => set('technical_responsible', e.target.value)} />
      <label>Registro (CREA/CRT)</label>
      <input value={f.rt_registration} onChange={e => set('rt_registration', e.target.value)} />
      <label>Número da ART/TRT</label>
      <input value={f.art_number} onChange={e => set('art_number', e.target.value)} />
      <label>Validade da ART/TRT</label>
      <input type="date" value={f.art_valid_until} onChange={e => set('art_valid_until', e.target.value)} />
      <label>Observações</label>
      <textarea rows={3} value={f.notes} onChange={e => set('notes', e.target.value)} />
      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn" disabled={!f.name.trim()} onClick={() => onSave({
          ...(existing ? { id: existing.id } : {}),
          name: f.name.trim(), address: f.address, city: f.city, units: numOrNull(f.units),
          caretaker: f.caretaker, caretaker_contact: f.caretaker_contact, notes: f.notes,
          building_age: f.building_age, blocks: numOrNull(f.blocks), floors: numOrNull(f.floors),
          has_basement: f.has_basement, has_elevator: f.has_elevator,
          ac_capacity_btu: btu, technical_responsible: f.technical_responsible,
          rt_registration: f.rt_registration, art_number: f.art_number,
          art_valid_until: f.art_valid_until || null,
        })}>Salvar condomínio</button>
        <button className="btn secondary" onClick={onClose}>Cancelar</button>
        {onDelete && <button className="btn danger" onClick={() => { if (confirm('Excluir este condomínio e tudo dele?')) onDelete() }}>Excluir</button>}
      </div>
    </Modal>
  )
}

function TaskForm({ existing, condos, presetCondo, userId, onClose, onSave, onDelete }: {
  existing?: Task; condos: Condominium[]; presetCondo?: string; userId: string
  onClose: () => void; onSave: (d: Partial<Task>) => Promise<void>; onDelete?: () => Promise<void>
}) {
  const [condoId, setCondoId] = useState(existing?.condominium_id ?? presetCondo ?? condos[0]?.id ?? '')
  const [service, setService] = useState(existing?.service ?? '')
  const [periodicity, setPeriodicity] = useState(existing?.periodicity_months?.toString() ?? '')
  const [lastExec, setLastExec] = useState(existing?.last_execution ?? '')
  const [nextDue, setNextDue] = useState(existing?.next_due ?? '')
  const [provider, setProvider] = useState(existing?.provider ?? '')
  const [providerContact, setProviderContact] = useState(existing?.provider_contact ?? '')
  const [lastPaid, setLastPaid] = useState(existing?.last_paid?.toString() ?? '')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const svc = serviceByName(service)
  useEffect(() => {
    if (existing) listAttachments(userId, existing.id).then(setAttachments).catch(() => {})
  }, [existing, userId])
  function pickService(name: string) {
    setService(name)
    const def = serviceByName(name)
    if (def?.periodicity) {
      setPeriodicity(String(def.periodicity))
      if (lastExec) setNextDue(addMonths(lastExec, def.periodicity))
    }
  }
  function changeLastExec(v: string) {
    setLastExec(v)
    const p = numOrNull(periodicity)
    if (v && p) setNextDue(addMonths(v, p))
  }
  function changePeriodicity(v: string) {
    setPeriodicity(v)
    const p = numOrNull(v)
    if (lastExec && p) setNextDue(addMonths(lastExec, p))
  }
  async function addFile(file: File | null) {
    if (!file || !existing) return
    try { const a = await addAttachment(userId, existing.id, file); setAttachments(prev => [...prev, a]) }
    catch (e) { alert(e instanceof Error ? e.message : 'Erro ao anexar.') }
  }
  return (
    <Modal title={existing ? 'Editar tarefa' : 'Nova tarefa'} onClose={onClose}>
      <label>Condomínio *</label>
      <select value={condoId} onChange={e => setCondoId(e.target.value)}>
        <option value="">Selecione…</option>
        {condos.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <label>O que precisa ser feito *</label>
      <select value={service} onChange={e => pickService(e.target.value)}>
        <option value="">Selecione o serviço…</option>
        {categoriesOf().map(cat => (
          <optgroup key={cat} label={cat}>
            {SERVICES.filter(s => s.category === cat).map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
          </optgroup>
        ))}
      </select>
      {svc?.norm && <p className="muted">{svc.norm}</p>}
      <label>Periodicidade (meses)</label>
      <input inputMode="numeric" value={periodicity} onChange={e => changePeriodicity(e.target.value)} placeholder="Ex.: 6" />
      <label>Data da última execução</label>
      <input type="date" value={lastExec} onChange={e => changeLastExec(e.target.value)} />
      <label>Próximo vencimento (calculado, editável)</label>
      <input type="date" value={nextDue} onChange={e => setNextDue(e.target.value)} />
      <label>Prestador (só você vê)</label>
      <input value={provider} onChange={e => setProvider(e.target.value)} />
      <label>Contato do prestador</label>
      <input value={providerContact} onChange={e => setProviderContact(e.target.value)} />
      <label>Valor pago no último serviço (R$, só você vê)</label>
      <input inputMode="decimal" value={lastPaid} onChange={e => setLastPaid(e.target.value)} placeholder="Ex.: 850,00" />
      <label>Observações / detalhes</label>
      <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} />
      {existing && (
        <>
          <h3>Anexos</h3>
          <div className="row">
            {attachments.map(a => (
              <span key={a.id} className="row">
                <a href="#" onClick={async e => { e.preventDefault(); window.open(await attachmentUrl(a), '_blank') }}>{a.file_name}</a>
                <button className="btn secondary small" onClick={async () => { await deleteAttachment(userId, a); setAttachments(prev => prev.filter(x => x.id !== a.id)) }}>Excluir</button>
              </span>
            ))}
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <label className="btn secondary small" style={{ margin: 0 }}>
              Tirar foto
              <input type="file" accept="image/*" capture="environment" hidden onChange={e => addFile(e.target.files?.[0] ?? null)} />
            </label>
            <label className="btn secondary small" style={{ margin: 0 }}>
              Anexar foto ou PDF
              <input type="file" accept="image/*,application/pdf" hidden onChange={e => addFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
        </>
      )}
      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn" disabled={!condoId || !service} onClick={() => onSave({
          ...(existing ? { id: existing.id } : {}),
          condominium_id: condoId, title: service, service, category: svc?.category ?? '',
          periodicity_months: numOrNull(periodicity), last_execution: lastExec || null,
          next_due: nextDue || null, provider, provider_contact: providerContact,
          last_paid: moneyOrNull(lastPaid), notes,
        })}>Salvar tarefa</button>
        <button className="btn secondary" onClick={onClose}>Cancelar</button>
        {onDelete && <button className="btn danger" onClick={() => { if (confirm('Excluir esta tarefa?')) onDelete() }}>Excluir</button>}
      </div>
    </Modal>
  )
}

function GuidedCompletion({ task, condoName, history, onClose, onSave }: {
  task: Task; condoName: string; history: TaskCompletion[]; onClose: () => void
  onSave: (c: Omit<TaskCompletion, 'id' | 'created_at'>, docFile: File | null) => Promise<void>
}) {
  const [step, setStep] = useState(1)
  const [date, setDate] = useState(todayISO())
  const [executor, setExecutor] = useState(task.provider ?? '')
  const [paid, setPaid] = useState('')
  const [notes, setNotes] = useState('')
  const [checks, setChecks] = useState<string[]>([])
  const [photoBefore, setPhotoBefore] = useState('')
  const [photoAfter, setPhotoAfter] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)
  const nextDue = task.periodicity_months ? addMonths(date, task.periodicity_months) : null
  const CHECKS = ['Serviço executado conforme o combinado', 'Área limpa e organizada', 'Foto antes/depois registrada', 'Documento/laudo recebido']
  const readPhoto = (file: File | null, set: (v: string) => void) => {
    if (!file) return
    const r = new FileReader(); r.onload = () => set(String(r.result)); r.readAsDataURL(file)
  }
  return (
    <Modal title={`Concluir: ${task.title}`} onClose={onClose}>
      <p className="muted">{condoName} · passo {step} de 4</p>
      {step === 1 && (<>
        <label>Data da execução</label>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} />
        <label>Quem executou</label>
        <input value={executor} onChange={e => setExecutor(e.target.value)} placeholder="Prestador ou equipe" />
        <label>Valor pago (R$, só você vê)</label>
        <input inputMode="decimal" value={paid} onChange={e => setPaid(e.target.value)} placeholder="Ex.: 850,00" />
      </>)}
      {step === 2 && (<>
        <label>Foto antes</label>
        <input type="file" accept="image/*" capture="environment" onChange={e => readPhoto(e.target.files?.[0] ?? null, setPhotoBefore)} />
        {photoBefore && <img className="thumb" src={photoBefore} alt="Antes" />}
        <label>Foto depois</label>
        <input type="file" accept="image/*" capture="environment" onChange={e => readPhoto(e.target.files?.[0] ?? null, setPhotoAfter)} />
        {photoAfter && <img className="thumb" src={photoAfter} alt="Depois" />}
        <label>Documento ou laudo (vai para o cofre)</label>
        <input type="file" accept="image/*,application/pdf" onChange={e => setDocFile(e.target.files?.[0] ?? null)} />
      </>)}
      {step === 3 && (<>
        <label>Checklist de conferência</label>
        {CHECKS.map(c => (
          <label key={c} style={{ fontWeight: 400 }}>
            <input type="checkbox" style={{ width: 'auto', marginRight: 8 }} checked={checks.includes(c)}
              onChange={e => setChecks(prev => e.target.checked ? [...prev, c] : prev.filter(x => x !== c))} />{c}
          </label>
        ))}
        <label>Observações</label>
        <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} />
      </>)}
      {step === 4 && (<>
        <p><b>Resumo</b></p>
        <p className="muted">
          Executado em {fmtDate(date)} por {executor || '—'} · valor {fmtBRL(moneyOrNull(paid))}<br />
          Próximo vencimento: <b>{fmtDate(nextDue)}</b>
          {task.periodicity_months ? ` (execução + ${task.periodicity_months} mês(es))` : ''}
        </p>
        {history.length > 0 && (<>
          <h3>Histórico deste serviço</h3>
          {history.map(h => (
            <p key={h.id} className="muted">{fmtDate(h.executed_at)} · {h.executed_by || '—'} · {fmtBRL(h.amount_paid)}{h.notes ? ` · ${h.notes}` : ''}</p>
          ))}
        </>)}
      </>)}
      <div className="row" style={{ marginTop: 18 }}>
        {step > 1 && <button className="btn secondary" onClick={() => setStep(step - 1)}>Voltar</button>}
        {step < 4 && <button className="btn" onClick={() => setStep(step + 1)}>Continuar</button>}
        {step === 4 && (
          <button className="btn" onClick={() => onSave({
            task_id: task.id, executed_at: date, next_due: nextDue, executed_by: executor,
            amount_paid: moneyOrNull(paid), notes, checklist: checks,
            photo_before: photoBefore || undefined, photo_after: photoAfter || undefined,
          }, docFile)}>Registrar execução</button>
        )}
        <button className="btn secondary" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  )
}

function EmergencyForm({ existing, condos, presetCondo, onClose, onSave, onDelete }: {
  existing?: Emergency; condos: Condominium[]; presetCondo?: string; onClose: () => void
  onSave: (d: Partial<Emergency>) => Promise<void>; onDelete?: () => Promise<void>
}) {
  const [f, setF] = useState({
    condominium_id: existing?.condominium_id ?? presetCondo ?? '',
    occurred_at: existing?.occurred_at ?? todayISO(), system: existing?.system ?? 'Outro',
    what_happened: existing?.what_happened ?? '', cause: existing?.cause ?? '',
    solution: existing?.solution ?? '', executed_by: existing?.executed_by ?? '',
    amount_paid: existing?.amount_paid?.toString() ?? '', notes: existing?.notes ?? '',
  })
  const set = (k: string, v: string) => setF(prev => ({ ...prev, [k]: v }))
  return (
    <Modal title={existing ? 'Emergência' : 'Nova emergência'} onClose={onClose}>
      <label>Condomínio *</label>
      <select value={f.condominium_id} onChange={e => set('condominium_id', e.target.value)}>
        <option value="">Selecione…</option>
        {condos.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <label>Data</label>
      <input type="date" value={f.occurred_at} onChange={e => set('occurred_at', e.target.value)} />
      <label>Sistema / tópico</label>
      <select value={f.system} onChange={e => set('system', e.target.value)}>
        {EMERGENCY_TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
      </select>
      <label>O que aconteceu</label>
      <textarea rows={2} value={f.what_happened} onChange={e => set('what_happened', e.target.value)} />
      <label>Causa</label>
      <textarea rows={2} value={f.cause} onChange={e => set('cause', e.target.value)} />
      <label>Solução</label>
      <textarea rows={2} value={f.solution} onChange={e => set('solution', e.target.value)} />
      <label>Quem executou</label>
      <input value={f.executed_by} onChange={e => set('executed_by', e.target.value)} />
      <label>Valor pago (R$, só você vê)</label>
      <input inputMode="decimal" value={f.amount_paid} onChange={e => set('amount_paid', e.target.value)} />
      <label>Observações</label>
      <textarea rows={2} value={f.notes} onChange={e => set('notes', e.target.value)} />
      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn danger" disabled={!f.condominium_id} onClick={() => onSave({
          ...(existing ? { id: existing.id } : {}), ...f, amount_paid: moneyOrNull(f.amount_paid),
        })}>Salvar emergência</button>
        <button className="btn secondary" onClick={onClose}>Cancelar</button>
        {onDelete && <button className="btn secondary" onClick={() => { if (confirm('Excluir esta emergência?')) onDelete() }}>Excluir</button>}
      </div>
    </Modal>
  )
}

function DocumentForm({ existing, condos, presetCondo, onClose, onSave, onDelete }: {
  existing?: VaultDocument; condos: Condominium[]; presetCondo?: string; onClose: () => void
  onSave: (d: Partial<VaultDocument>, file: File | null) => Promise<void>; onDelete?: () => Promise<void>
}) {
  const [f, setF] = useState({
    condominium_id: existing?.condominium_id ?? presetCondo ?? '',
    doc_type: existing?.doc_type ?? 'Laudo do SPDA', title: existing?.title ?? '',
    issuer: existing?.issuer ?? '', technical_responsible: existing?.technical_responsible ?? '',
    art_number: existing?.art_number ?? '', issued_at: existing?.issued_at ?? '',
    valid_until: existing?.valid_until ?? '', next_action: existing?.next_action ?? '',
    notes: existing?.notes ?? '',
  })
  const [file, setFile] = useState<File | null>(null)
  const set = (k: string, v: string) => setF(prev => ({ ...prev, [k]: v }))
  return (
    <Modal title={existing ? 'Documento do cofre' : 'Novo documento'} onClose={onClose}>
      <label>Condomínio *</label>
      <select value={f.condominium_id} onChange={e => set('condominium_id', e.target.value)}>
        <option value="">Selecione…</option>
        {condos.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <label>Tipo</label>
      <select value={f.doc_type} onChange={e => set('doc_type', e.target.value)}>
        {DOCUMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
      </select>
      <label>Título</label>
      <input value={f.title} onChange={e => set('title', e.target.value)} placeholder="Ex.: Laudo SPDA 2026" />
      <label>Emissor</label>
      <input value={f.issuer} onChange={e => set('issuer', e.target.value)} />
      <label>Responsável técnico</label>
      <input value={f.technical_responsible} onChange={e => set('technical_responsible', e.target.value)} />
      <label>Número da ART/TRT</label>
      <input value={f.art_number} onChange={e => set('art_number', e.target.value)} />
      <label>Data de emissão</label>
      <input type="date" value={f.issued_at} onChange={e => set('issued_at', e.target.value)} />
      <label>Validade</label>
      <input type="date" value={f.valid_until} onChange={e => set('valid_until', e.target.value)} />
      <label>Próxima ação</label>
      <input value={f.next_action} onChange={e => set('next_action', e.target.value)} placeholder="Ex.: renovar com a empresa X" />
      <label>Arquivo (foto ou PDF)</label>
      <input type="file" accept="image/*,application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} />
      {existing?.file_name && (
        <p className="muted">Arquivo atual: <a href="#" onClick={async e => { e.preventDefault(); window.open(await documentUrl(existing), '_blank') }}>{existing.file_name}</a></p>
      )}
      <div className="row">
        <label className="btn secondary small" style={{ margin: 0 }}>
          Tirar foto do documento
          <input type="file" accept="image/*" capture="environment" hidden onChange={e => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {file && <span className="chip lav">{file.name}</span>}
      </div>
      <label>Observações</label>
      <textarea rows={2} value={f.notes} onChange={e => set('notes', e.target.value)} />
      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn" disabled={!f.condominium_id} onClick={() => onSave({
          ...(existing ? { id: existing.id } : {}), ...f,
          issued_at: f.issued_at || null, valid_until: f.valid_until || null,
        }, file)}>Salvar no cofre</button>
        <button className="btn secondary" onClick={onClose}>Cancelar</button>
        {onDelete && <button className="btn danger" onClick={() => { if (confirm('Excluir este documento?')) onDelete() }}>Excluir</button>}
      </div>
    </Modal>
  )
}

function InspectionForm({ existing, condos, presetCondo, inspections, userId, onClose, onSaved }: {
  existing?: Inspection; condos: Condominium[]; presetCondo?: string
  inspections: Inspection[]; userId: string; onClose: () => void; onSaved: () => Promise<void>
}) {
  const [condoId, setCondoId] = useState(existing?.condominium_id ?? presetCondo ?? '')
  const [condoSearch, setCondoSearch] = useState('')
  const [date, setDate] = useState(existing?.inspected_at ?? todayISO())
  const [inspector, setInspector] = useState(existing?.inspector ?? '')
  const [ident, setIdent] = useState({
    building_age: existing?.building_age ?? '', blocks: existing?.blocks?.toString() ?? '',
    floors: existing?.floors?.toString() ?? '', units: existing?.units?.toString() ?? '',
    has_basement: existing?.has_basement ?? 'Não', has_elevator: existing?.has_elevator ?? 'Não',
    complexity: existing?.complexity ?? 'Média', structure_notes: existing?.structure_notes ?? '',
  })
  const [ratings, setRatings] = useState<Record<string, Rating>>({})
  const [answers, setAnswers] = useState<Record<string, Record<string, string>>>({})
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({})
  const [lastExecs, setLastExecs] = useState<Record<string, string>>({})
  const [history, setHistory] = useState<Record<string, string>>(existing?.history_answers ?? {})
  const [operation, setOperation] = useState<Record<string, string>>(existing?.operation_answers ?? {})
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [loaded, setLoaded] = useState(!existing)
  const [saving, setSaving] = useState(false)

  // Pré-preenche a identificação com o cadastro do condomínio; o que faltar
  // vem da vistoria mais recente daquele condomínio.
  const prefill = useCallback((id: string) => {
    const c = condos.find(x => x.id === id)
    if (!c || existing) return
    const last = inspections.filter(i => i.condominium_id === id)
      .sort((a, b) => b.inspected_at.localeCompare(a.inspected_at))[0]
    setIdent({
      building_age: c.building_age || last?.building_age || '',
      blocks: c.blocks?.toString() || last?.blocks?.toString() || '',
      floors: c.floors?.toString() || last?.floors?.toString() || '',
      units: c.units?.toString() || last?.units?.toString() || '',
      has_basement: c.has_basement || last?.has_basement || 'Não',
      has_elevator: c.has_elevator || last?.has_elevator || 'Não',
      complexity: last?.complexity ?? 'Média', structure_notes: '',
    })
  }, [condos, inspections, existing])
  useEffect(() => { if (condoId && !existing) prefill(condoId) }, [condoId]) // eslint-disable-line
  useEffect(() => {
    if (!existing) return
    getInspectionItems(userId, existing.id).then(items => {
      const r: Record<string, Rating> = {}, a: Record<string, Record<string, string>> = {},
        n: Record<string, string> = {}, le: Record<string, string> = {}
      for (const it of items) {
        r[it.system] = it.status; a[it.system] = it.answers ?? {}; n[it.system] = it.notes
        if (it.last_execution) le[it.system] = it.last_execution
      }
      setRatings(r); setAnswers(a); setItemNotes(n); setLastExecs(le); setLoaded(true)
    }).catch(() => setLoaded(true))
  }, [existing, userId])

  const visibleCondos = condos.filter(c => matchesAllTerms(`${c.name} ${c.address} ${c.city}`, condoSearch))

  async function save() {
    if (!condoId) return
    setSaving(true)
    try {
      const items = ALL_INSP_SYSTEMS.map(s => ({
        block: s.block, system: s.system, status: ratings[s.system] ?? 'Ok',
        notes: itemNotes[s.system] ?? '', answers: answers[s.system] ?? {},
        last_execution: lastExecs[s.system] || null,
      }))
      const insp = await saveInspection(userId, {
        ...(existing ? { id: existing.id } : {}),
        condominium_id: condoId, inspected_at: date, inspector,
        building_age: ident.building_age, blocks: numOrNull(ident.blocks),
        floors: numOrNull(ident.floors), units: numOrNull(ident.units),
        has_basement: ident.has_basement, has_elevator: ident.has_elevator,
        complexity: ident.complexity, structure_notes: ident.structure_notes,
        notes, history_answers: history, operation_answers: operation,
      }, items)

      // Tarefas geradas: Atenção/Crítico viram acompanhamento; data da última
      // execução cria/atualiza a tarefa do serviço com o prazo da norma.
      const allTasks = await listTasks(userId)
      for (const s of ALL_INSP_SYSTEMS) {
        const rating = ratings[s.system] ?? 'Ok'
        if (rating !== 'Ok') {
          const title = `Acompanhar ${s.system} (vistoria EssencialPro)`
          const found = allTasks.find(t => t.condominium_id === condoId && t.title === title)
          await saveTask(userId, {
            ...(found ? { id: found.id } : {}),
            condominium_id: condoId, title, service: s.service ?? '', category: s.system,
            notes: itemNotes[s.system] ?? '', next_due: found?.next_due ?? addMonths(date, rating === 'Crítico' ? 0 : 1),
            inspection_id: insp.id, generated: true,
          })
        }
        const svc = s.service ? serviceByName(s.service) : undefined
        const le = lastExecs[s.system]
        if (svc?.periodicity && le) {
          const found = allTasks.find(t => t.condominium_id === condoId && t.service === svc.name)
          await saveTask(userId, {
            ...(found ? { id: found.id } : {}),
            condominium_id: condoId, title: svc.name, service: svc.name, category: svc.category,
            periodicity_months: svc.periodicity, last_execution: le,
            next_due: addMonths(le, svc.periodicity),
            inspection_id: insp.id, generated: found?.generated ?? true,
          })
        }
      }
      await onSaved()
    } finally { setSaving(false) }
  }

  if (!loaded) return <Modal title="Vistoria EssencialPro" onClose={onClose}><p className="muted">Carregando…</p></Modal>
  return (
    <Modal title={existing ? 'Vistoria EssencialPro' : 'Nova vistoria EssencialPro'} onClose={onClose}>
      <label>Buscar condomínio pelo nome ou endereço…</label>
      <input value={condoSearch} onChange={e => setCondoSearch(e.target.value)} placeholder="Digite parte do nome…" />
      <label>Condomínio * ({visibleCondos.length} encontrado(s))</label>
      <select value={condoId} onChange={e => setCondoId(e.target.value)} size={Math.min(5, Math.max(2, visibleCondos.length))}>
        <option value="">Selecione…</option>
        {visibleCondos.map(c => <option key={c.id} value={c.id}>{c.name}{c.address ? ` — ${c.address}` : ''}</option>)}
      </select>
      {!visibleCondos.length && <p className="muted">Nenhum condomínio encontrado com essa busca.</p>}
      <label>Data da vistoria</label>
      <input type="date" value={date} onChange={e => setDate(e.target.value)} />
      <label>Vistoriador</label>
      <input value={inspector} onChange={e => setInspector(e.target.value)} />

      <h3>Bloco 1 — Estrutura geral</h3>
      <label>Idade da edificação</label>
      <input value={ident.building_age} onChange={e => setIdent({ ...ident, building_age: e.target.value })} />
      <label>Blocos / Pavimentos / Unidades</label>
      <div className="row">
        <input style={{ flex: 1 }} inputMode="numeric" placeholder="Blocos" value={ident.blocks} onChange={e => setIdent({ ...ident, blocks: e.target.value })} />
        <input style={{ flex: 1 }} inputMode="numeric" placeholder="Pavimentos" value={ident.floors} onChange={e => setIdent({ ...ident, floors: e.target.value })} />
        <input style={{ flex: 1 }} inputMode="numeric" placeholder="Unidades" value={ident.units} onChange={e => setIdent({ ...ident, units: e.target.value })} />
      </div>
      <label>Subsolo/garagem · Elevador · Complexidade</label>
      <div className="row">
        <select style={{ flex: 1 }} value={ident.has_basement} onChange={e => setIdent({ ...ident, has_basement: e.target.value })}><option>Sim</option><option>Não</option></select>
        <select style={{ flex: 1 }} value={ident.has_elevator} onChange={e => setIdent({ ...ident, has_elevator: e.target.value })}><option>Sim</option><option>Não</option></select>
        <select style={{ flex: 1 }} value={ident.complexity} onChange={e => setIdent({ ...ident, complexity: e.target.value })}>
          <option>Baixa</option><option>Média</option><option>Alta</option>
        </select>
      </div>
      <label>Observações da estrutura</label>
      <textarea rows={2} value={ident.structure_notes} onChange={e => setIdent({ ...ident, structure_notes: e.target.value })} />

      {INSP_BLOCKS.filter(b => b.systems.length).map(block => (
        <div key={block.block}>
          <h3>{block.block}</h3>
          {block.systems.map(s => {
            const svc = s.service ? serviceByName(s.service) : undefined
            const rating = ratings[s.system] ?? 'Ok'
            return (
              <div key={s.system} className="card" style={{ marginBottom: 10 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <b>{s.system}</b>
                  <span className="rating">
                    {(['Ok', 'Atenção', 'Crítico'] as Rating[]).map(r => (
                      <button key={r} className={rating === r ? (r === 'Ok' ? 'sel-ok' : r === 'Atenção' ? 'sel-warn' : 'sel-bad') : ''}
                        onClick={() => setRatings(prev => ({ ...prev, [s.system]: r }))}>{r}</button>
                    ))}
                  </span>
                </div>
                {s.questions.map(q => (
                  <div key={q}>
                    <label style={{ fontWeight: 400 }}>{q}</label>
                    <span className="rating">
                      {['Sim', 'Não'].map(a => (
                        <button key={a} className={answers[s.system]?.[q] === a ? 'sel-na' : ''}
                          onClick={() => setAnswers(prev => ({ ...prev, [s.system]: { ...prev[s.system], [q]: a } }))}>{a}</button>
                      ))}
                    </span>
                  </div>
                ))}
                {(s.naQuestions ?? []).map(q => (
                  <div key={q}>
                    <label style={{ fontWeight: 400 }}>{q}</label>
                    <span className="rating">
                      {['Sim', 'Não', 'Não se aplica'].map(a => (
                        <button key={a} className={answers[s.system]?.[q] === a ? 'sel-na' : ''}
                          onClick={() => setAnswers(prev => ({ ...prev, [s.system]: { ...prev[s.system], [q]: a } }))}>{a}</button>
                      ))}
                    </span>
                  </div>
                ))}
                {svc?.periodicity && (
                  <>
                    <label>Data da última execução — {svc.name}</label>
                    <input type="date" value={lastExecs[s.system] ?? ''}
                      onChange={e => setLastExecs(prev => ({ ...prev, [s.system]: e.target.value }))} />
                    <p className="muted">
                      Prazo sugerido: {svc.periodicity} mês(es). {svc.norm}
                      {lastExecs[s.system] ? ` Próxima execução: ${fmtDate(addMonths(lastExecs[s.system], svc.periodicity))}.` : ''}
                    </p>
                  </>
                )}
                <label>Observações</label>
                <input value={itemNotes[s.system] ?? ''} onChange={e => setItemNotes(prev => ({ ...prev, [s.system]: e.target.value }))} />
              </div>
            )
          })}
        </div>
      ))}

      <h3>Bloco 3 — Histórico de falhas</h3>
      {HISTORY_QUESTIONS.map(q => (
        <div key={q}><label>{q}</label>
          <textarea rows={2} value={history[q] ?? ''} onChange={e => setHistory({ ...history, [q]: e.target.value })} /></div>
      ))}
      <h3>Bloco 4 — Operação</h3>
      {OPERATION_QUESTIONS.map(q => (
        <div key={q}><label>{q}</label>
          <input value={operation[q] ?? ''} onChange={e => setOperation({ ...operation, [q]: e.target.value })} /></div>
      ))}
      <label>Observações gerais</label>
      <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} />
      <p className="muted">Sistemas em Atenção ou Crítico geram tarefa de acompanhamento. Datas de última execução criam/atualizam a tarefa do serviço com o prazo da norma.</p>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn" disabled={!condoId || saving} onClick={save}>{saving ? 'Salvando…' : 'Salvar vistoria'}</button>
        <button className="btn secondary" onClick={onClose}>Cancelar</button>
        {existing && (
          <button className="btn danger" onClick={async () => {
            if (confirm('Excluir esta vistoria e as tarefas geradas por ela?')) { await deleteInspection(userId, existing.id); await onSaved() }
          }}>Excluir vistoria</button>
        )}
      </div>
    </Modal>
  )
}
