-- ============================================================
-- MemoSin — schema do Supabase (Postgres)
-- A memória do seu condomínio, em dia.
-- Como usar: no painel do Supabase, abra o Editor SQL, cole
-- este arquivo inteiro e clique em Run. Pode rodar mais de
-- uma vez sem duplicar objetos (usa IF NOT EXISTS / ON CONFLICT).
-- ============================================================

-- Os UUIDs usam gen_random_uuid(), função nativa do Postgres 13+
-- (não é preciso instalar nenhuma extensão).

-- ---------- Perfil do usuário / plano ----------
-- Identificadores de plano (usados em todo o app):
-- 'gratis' (1 condomínio), 'pro_3' (até 3, R$ 49,90/mês),
-- 'pro_6' (até 6, R$ 79,90/mês), 'pro_12' (até 12, R$ 129,90/mês),
-- 'pro_ilimitado' (acima de 12, R$ 209,90/mês).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text not null default '',
  phone text not null default '',
  plan text not null default 'gratis'
    check (plan in ('gratis', 'pro_3', 'pro_6', 'pro_12', 'pro_ilimitado')),
  created_at timestamptz not null default now()
);

-- Cria o perfil automaticamente quando um usuário se cadastra
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, plan)
  values (new.id, new.email, 'gratis')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Condomínios ----------
create table if not exists public.condominiums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  address text not null default '',
  city text not null default 'Curitiba',
  units integer,
  caretaker text not null default '',
  caretaker_contact text not null default '',
  notes text not null default '',
  -- dados da edificação (pré-preenchem a vistoria)
  building_age text not null default '',
  blocks integer,
  floors integer,
  has_basement text not null default 'Não',
  has_elevator text not null default 'Não',
  -- PMOC: capacidade de ar-condicionado nas áreas comuns (BTU/h);
  -- acima de 60.000 exige responsável técnico com ART/TRT
  -- (Portaria MS 3.523/1998, art. 6º)
  ac_capacity_btu integer,
  technical_responsible text not null default '',
  rt_registration text not null default '',
  art_number text not null default '',
  art_valid_until date,
  created_at timestamptz not null default now()
);

-- ---------- Vistorias EssencialPro ----------
create table if not exists public.inspections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  condominium_id uuid not null references public.condominiums (id) on delete cascade,
  inspected_at date not null,
  inspector text not null default '',
  building_age text not null default '',
  complexity text not null default 'Média',
  blocks integer,
  units integer,
  floors integer,
  has_basement text not null default 'Não',
  has_elevator text not null default 'Não',
  notes text not null default '',
  structure_notes text not null default '',
  follow_up_deadline date,
  history_answers jsonb not null default '{}'::jsonb,
  operation_answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Itens da vistoria (um por sistema avaliado)
create table if not exists public.inspection_items (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.inspections (id) on delete cascade,
  block text not null default '',
  system text not null,
  status text not null check (status in ('Ok', 'Atenção', 'Crítico')),
  last_execution date,
  notes text not null default '',
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- Tarefas ----------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  condominium_id uuid not null references public.condominiums (id) on delete cascade,
  title text not null,
  category text not null default '',
  service text not null default '',
  periodicity_months integer,
  last_execution date,
  next_due date,
  provider text not null default '',
  provider_contact text not null default '',
  last_paid numeric,
  notes text not null default '',
  status text not null default 'em dia',
  completed_at timestamptz,
  completed_by text,
  -- ligação com a vistoria que gerou a tarefa (nulo = tarefa manual)
  inspection_id uuid references public.inspections (id) on delete cascade,
  generated boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Histórico de conclusões (lista separada e imutável) ----------
create table if not exists public.task_completions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  executed_at date not null,
  next_due date,
  executed_by text not null default '',
  amount_paid numeric,
  notes text not null default '',
  checklist jsonb not null default '[]'::jsonb,
  photo_before text,
  photo_after text,
  created_at timestamptz not null default now()
);

-- ---------- Cofre de laudos e documentos ----------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  condominium_id uuid not null references public.condominiums (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  doc_type text not null default 'Outro',
  title text not null default '',
  issuer text not null default '',
  technical_responsible text not null default '',
  art_number text not null default '',
  issued_at date,
  valid_until date,
  next_action text not null default '',
  notes text not null default '',
  file_name text not null default '',
  file_type text not null default '',
  storage_path text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- Emergências ----------
create table if not exists public.emergencies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  condominium_id uuid not null references public.condominiums (id) on delete cascade,
  occurred_at date not null,
  system text not null,
  what_happened text not null default '',
  cause text not null default '',
  solution text not null default '',
  executed_by text not null default '',
  amount_paid numeric,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- Anexos de tarefas ----------
create table if not exists public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  file_name text not null,
  file_type text not null default '',
  storage_path text not null,
  created_at timestamptz not null default now()
);

-- ---------- Índices ----------
create index if not exists idx_condominiums_owner on public.condominiums (owner_id);
create index if not exists idx_tasks_owner on public.tasks (owner_id);
create index if not exists idx_tasks_condominium on public.tasks (condominium_id);
create index if not exists idx_tasks_next_due on public.tasks (next_due);
create index if not exists idx_completions_owner on public.task_completions (owner_id);
create index if not exists idx_completions_task on public.task_completions (task_id);
create index if not exists idx_inspections_owner on public.inspections (owner_id);
create index if not exists idx_inspections_condominium on public.inspections (condominium_id);
create index if not exists idx_inspection_items_inspection on public.inspection_items (inspection_id);
create index if not exists idx_emergencies_owner on public.emergencies (owner_id);
create index if not exists idx_emergencies_condominium on public.emergencies (condominium_id);
create index if not exists idx_attachments_owner on public.task_attachments (owner_id);
create index if not exists idx_attachments_task on public.task_attachments (task_id);
create index if not exists idx_documents_owner on public.documents (owner_id);
create index if not exists idx_documents_condominium on public.documents (condominium_id);
create index if not exists idx_documents_valid_until on public.documents (valid_until);

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.condominiums enable row level security;
alter table public.tasks enable row level security;
alter table public.task_completions enable row level security;
alter table public.inspections enable row level security;
alter table public.inspection_items enable row level security;
alter table public.emergencies enable row level security;
alter table public.task_attachments enable row level security;
alter table public.documents enable row level security;

-- Políticas: cada usuário só vê e altera os próprios registros
-- (auth.uid() = owner_id; em profiles, auth.uid() = id).
-- inspection_items herdam o dono pela vistoria (inspection_id -> inspections.owner_id).

drop policy if exists "dono lê o próprio perfil" on public.profiles;
create policy "dono lê o próprio perfil" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "dono atualiza o próprio perfil" on public.profiles;
create policy "dono atualiza o próprio perfil" on public.profiles
  for update using (auth.uid() = id);
drop policy if exists "dono cria o próprio perfil" on public.profiles;
create policy "dono cria o próprio perfil" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "dono gerencia condomínios" on public.condominiums;
create policy "dono gerencia condomínios" on public.condominiums
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "dono gerencia tarefas" on public.tasks;
create policy "dono gerencia tarefas" on public.tasks
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "dono gerencia conclusões" on public.task_completions;
create policy "dono gerencia conclusões" on public.task_completions
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "dono gerencia vistorias" on public.inspections;
create policy "dono gerencia vistorias" on public.inspections
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "dono gerencia itens de vistoria" on public.inspection_items;
create policy "dono gerencia itens de vistoria" on public.inspection_items
  for all using (
    exists (select 1 from public.inspections i
            where i.id = inspection_items.inspection_id and i.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.inspections i
            where i.id = inspection_items.inspection_id and i.owner_id = auth.uid())
  );
drop policy if exists "dono gerencia emergências" on public.emergencies;
create policy "dono gerencia emergências" on public.emergencies
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "dono gerencia documentos" on public.documents;
create policy "dono gerencia documentos" on public.documents
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "dono gerencia anexos" on public.task_attachments;
create policy "dono gerencia anexos" on public.task_attachments
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- ---------- Storage: bucket "anexos" (privado) ----------
insert into storage.buckets (id, name, public)
values ('anexos', 'anexos', false)
on conflict (id) do nothing;

-- Políticas de Storage: só o dono envia/lê/apaga os próprios arquivos.
-- O caminho do arquivo começa com o id do usuário: "<user_id>/...".
drop policy if exists "dono envia anexos" on storage.objects;
create policy "dono envia anexos" on storage.objects
  for insert with check (
    bucket_id = 'anexos' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "dono lê anexos" on storage.objects;
create policy "dono lê anexos" on storage.objects
  for select using (
    bucket_id = 'anexos' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "dono apaga anexos" on storage.objects;
create policy "dono apaga anexos" on storage.objects
  for delete using (
    bucket_id = 'anexos' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------- Atualizações idempotentes (rodar de novo é seguro) ----------
alter table public.profiles add column if not exists name text not null default '';
alter table public.profiles add column if not exists phone text not null default '';
alter table public.condominiums add column if not exists building_age text not null default '';
alter table public.condominiums add column if not exists blocks integer;
alter table public.condominiums add column if not exists floors integer;
alter table public.condominiums add column if not exists has_basement text not null default 'Não';
alter table public.condominiums add column if not exists has_elevator text not null default 'Não';
alter table public.condominiums add column if not exists ac_capacity_btu integer;
alter table public.condominiums add column if not exists technical_responsible text not null default '';
alter table public.condominiums add column if not exists rt_registration text not null default '';
alter table public.condominiums add column if not exists art_number text not null default '';
alter table public.condominiums add column if not exists art_valid_until date;
alter table public.inspection_items add column if not exists last_execution date;
alter table public.task_completions add column if not exists checklist jsonb not null default '[]'::jsonb;
alter table public.task_completions add column if not exists photo_before text;
alter table public.task_completions add column if not exists photo_after text;
