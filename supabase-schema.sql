-- ================================================================
-- SCHEMA VISTORIAPRO
-- Execute no Supabase: SQL Editor > New query > cole tudo > Run
-- ================================================================

-- Perfis de usuário (vinculado ao auth.users do Supabase)
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  role text not null check (role in ('admin', 'vistoriador', 'cliente')),
  name text,
  phone text,
  created_at timestamptz default now()
);

-- Clientes
create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  company text,
  user_id uuid references auth.users on delete set null,
  created_at timestamptz default now()
);

-- Vistoriadores
create table if not exists inspectors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  active boolean default true,
  user_id uuid references auth.users on delete set null,
  created_at timestamptz default now()
);

-- Vistorias
create table if not exists inspections (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  address text not null,
  neighborhood text not null,
  city text not null,
  type text not null,
  purpose text not null,
  area numeric not null,
  furnished boolean default false,
  rooms integer default 0,
  bathrooms integer default 0,
  available_datetime timestamptz,
  client_id uuid references clients on delete set null,
  inspector_id uuid references inspectors on delete set null,
  price numeric not null default 0,
  status text not null default 'agendada',
  details text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Fotos
create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid references inspections on delete cascade,
  data_url text,
  caption text default '',
  room text default '',
  created_at timestamptz default now()
);

-- Laudos
create table if not exists laudos (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid references inspections on delete cascade unique,
  type text not null default 'entrada' check (type in ('entrada', 'saida')),
  keys_count integer,
  cleanliness text,
  energy_meter text,
  gas_meter text,
  water_meter text,
  general_observations text,
  items jsonb default '[]',
  status text not null default 'rascunho' check (status in ('rascunho', 'finalizado')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Configurações da empresa (uma linha só)
create table if not exists company_settings (
  id integer primary key default 1,
  name text default 'VistoriaPro',
  phone text default '',
  pricing jsonb
);
insert into company_settings (id) values (1) on conflict do nothing;

-- ================================================================
-- RLS — Row Level Security (controle de acesso por usuário)
-- ================================================================
alter table profiles enable row level security;
alter table clients enable row level security;
alter table inspectors enable row level security;
alter table inspections enable row level security;
alter table photos enable row level security;
alter table laudos enable row level security;
alter table company_settings enable row level security;

-- Função auxiliar para pegar o papel do usuário logado
create or replace function get_my_role()
returns text language sql security definer stable as $$
  select role from profiles where id = auth.uid();
$$;

-- PROFILES: cada um vê o próprio perfil; admin vê todos
create policy "profile_select" on profiles for select
  using (id = auth.uid() or get_my_role() = 'admin');
create policy "profile_insert" on profiles for insert
  with check (id = auth.uid());
create policy "profile_update" on profiles for update
  using (id = auth.uid() or get_my_role() = 'admin');

-- CLIENTS: admin vê todos; cliente vê só o próprio
create policy "clients_admin" on clients for all
  using (get_my_role() = 'admin');
create policy "clients_self" on clients for select
  using (user_id = auth.uid());

-- INSPECTORS: admin vê todos; vistoriador vê só o próprio
create policy "inspectors_admin" on inspectors for all
  using (get_my_role() = 'admin');
create policy "inspectors_self" on inspectors for select
  using (user_id = auth.uid());

-- INSPECTIONS: admin vê tudo; vistoriador vê as atribuídas a ele; cliente vê as suas
create policy "inspections_admin" on inspections for all
  using (get_my_role() = 'admin');
create policy "inspections_inspector" on inspections for select
  using (
    get_my_role() = 'vistoriador' and
    inspector_id in (select id from inspectors where user_id = auth.uid())
  );
create policy "inspections_inspector_update" on inspections for update
  using (
    get_my_role() = 'vistoriador' and
    inspector_id in (select id from inspectors where user_id = auth.uid())
  );
create policy "inspections_client" on inspections for select
  using (
    get_my_role() = 'cliente' and
    client_id in (select id from clients where user_id = auth.uid())
  );

-- PHOTOS: admin tudo; vistoriador insere/lê nas vistorias dele; cliente lê nas vistorias dele
create policy "photos_admin" on photos for all
  using (get_my_role() = 'admin');
create policy "photos_inspector" on photos for all
  using (
    get_my_role() = 'vistoriador' and
    inspection_id in (
      select i.id from inspections i
      join inspectors ins on ins.id = i.inspector_id
      where ins.user_id = auth.uid()
    )
  );
create policy "photos_client" on photos for select
  using (
    get_my_role() = 'cliente' and
    inspection_id in (
      select i.id from inspections i
      join clients c on c.id = i.client_id
      where c.user_id = auth.uid()
    )
  );

-- LAUDOS: admin tudo; cliente lê laudos das próprias vistorias
create policy "laudos_admin" on laudos for all
  using (get_my_role() = 'admin');
create policy "laudos_inspector" on laudos for all
  using (
    get_my_role() = 'vistoriador' and
    inspection_id in (
      select i.id from inspections i
      join inspectors ins on ins.id = i.inspector_id
      where ins.user_id = auth.uid()
    )
  );
create policy "laudos_client" on laudos for select
  using (
    get_my_role() = 'cliente' and
    inspection_id in (
      select i.id from inspections i
      join clients c on c.id = i.client_id
      where c.user_id = auth.uid()
    )
  );

-- COMPANY SETTINGS: admin tudo; outros leem
create policy "settings_admin" on company_settings for all
  using (get_my_role() = 'admin');
create policy "settings_read" on company_settings for select
  using (auth.role() = 'authenticated');

-- ================================================================
-- TRIGGER: cria perfil automaticamente ao criar usuário no Auth
-- ================================================================
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, role, name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'cliente'),
    coalesce(new.raw_user_meta_data->>'name', new.email)
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
