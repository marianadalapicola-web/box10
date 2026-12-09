-- Box 10 — melhorias (dezembro/2026)
-- Rode DEPOIS do 0001. Cole tudo no SQL Editor do Supabase e clique em "Run".
-- Pode rodar mais de uma vez sem problema.

-- =========================================================
-- GARAGEM: tipo de combustível e gastos
-- =========================================================
alter table public.fuel_logs add column if not exists combustivel text
  check (combustivel in ('gasolina', 'etanol', 'diesel', 'gnv'));

create table if not exists public.vehicle_expenses (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  data date not null default current_date,
  categoria text not null default 'outros' check (categoria in ('manutencao', 'documentos', 'seguro', 'acessorios', 'lavagem', 'estacionamento', 'multa', 'outros')),
  descricao text,
  valor numeric(10,2) not null check (valor >= 0),
  created_at timestamptz not null default now()
);
alter table public.vehicle_expenses enable row level security;
drop policy if exists "gastos dono" on public.vehicle_expenses;
create policy "gastos dono" on public.vehicle_expenses for all using (owner = auth.uid()) with check (owner = auth.uid());

-- =========================================================
-- BOLÃO: jogos automáticos (API de futebol)
-- =========================================================
alter table public.groups add column if not exists auto_comp text;
alter table public.matches add column if not exists external_id text;
create unique index if not exists matches_grupo_externo on public.matches (group_id, external_id);

-- =========================================================
-- PELADA: vagas, lista de espera, caixa, nível e craque
-- =========================================================
alter table public.groups add column if not exists vagas integer check (vagas is null or vagas between 2 and 60);
alter table public.pelada_attendance add column if not exists confirmado_em timestamptz not null default now();
alter table public.group_members add column if not exists nivel integer not null default 3 check (nivel between 1 and 5);

-- a ordem de chegada vale para a lista de espera
create or replace function public.attendance_hora() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' or (new.status = 'vou' and old.status is distinct from 'vou') then
    new.confirmado_em := now();
  end if;
  return new;
end $$;
drop trigger if exists attendance_hora on public.pelada_attendance;
create trigger attendance_hora before insert or update of status on public.pelada_attendance
  for each row execute function public.attendance_hora();

-- só o admin muda nível e papel dos membros
drop policy if exists "membro editar" on public.group_members;
create policy "membro editar" on public.group_members for update using (public.is_admin(group_id)) with check (public.is_admin(group_id));

-- caixa da quadra (entradas extras e gastos)
create table if not exists public.pelada_caixa (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  data date not null default current_date,
  tipo text not null check (tipo in ('entrada', 'saida')),
  descricao text not null,
  valor numeric(10,2) not null check (valor > 0),
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.pelada_caixa enable row level security;
drop policy if exists "caixa ver" on public.pelada_caixa;
drop policy if exists "caixa admin" on public.pelada_caixa;
drop policy if exists "caixa editar" on public.pelada_caixa;
drop policy if exists "caixa apagar" on public.pelada_caixa;
create policy "caixa ver" on public.pelada_caixa for select using (public.is_member(group_id));
create policy "caixa admin" on public.pelada_caixa for insert with check (public.is_admin(group_id));
create policy "caixa editar" on public.pelada_caixa for update using (public.is_admin(group_id));
create policy "caixa apagar" on public.pelada_caixa for delete using (public.is_admin(group_id));

-- saldo: pagamentos da caixinha + entradas - gastos
create or replace function public.saldo_caixa(g uuid)
returns table (pagamentos numeric, entradas numeric, saidas numeric, saldo numeric)
language sql stable security definer set search_path = public as $$
  with p as (
    select count(*) * coalesce((select caixinha from groups where id = g), 0) as v
    from pelada_attendance a join pelada_events e on e.id = a.event_id
    where e.group_id = g and a.pago and a.status = 'vou'
  ), c as (
    select coalesce(sum(valor) filter (where tipo = 'entrada'), 0) as ent,
           coalesce(sum(valor) filter (where tipo = 'saida'), 0) as sai
    from pelada_caixa where group_id = g
  )
  select p.v, c.ent, c.sai, p.v + c.ent - c.sai from p, c where public.is_member(g);
$$;

-- votação do craque da pelada
create table if not exists public.pelada_votes (
  event_id uuid not null references public.pelada_events(id) on delete cascade,
  voter uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  voted uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, voter)
);
alter table public.pelada_votes enable row level security;
drop policy if exists "votos ver" on public.pelada_votes;
drop policy if exists "votar" on public.pelada_votes;
drop policy if exists "mudar voto" on public.pelada_votes;
create policy "votos ver" on public.pelada_votes for select using (
  exists (select 1 from pelada_events e where e.id = event_id and public.is_member(e.group_id))
);
-- vota quem foi, em quem foi, a partir do dia da pelada, e não em si mesmo
create policy "votar" on public.pelada_votes for insert with check (
  voter = auth.uid() and voted <> auth.uid()
  and exists (select 1 from pelada_events e where e.id = event_id and public.is_member(e.group_id)
              and e.data <= (now() at time zone 'America/Sao_Paulo')::date)
  and exists (select 1 from pelada_attendance a where a.event_id = pelada_votes.event_id and a.user_id = auth.uid() and a.status = 'vou')
  and exists (select 1 from pelada_attendance a where a.event_id = pelada_votes.event_id and a.user_id = voted and a.status = 'vou')
);
create policy "mudar voto" on public.pelada_votes for delete using (voter = auth.uid());

-- ranking da pelada agora conta também os prêmios de craque
drop function if exists public.ranking_pelada(uuid);
create or replace function public.ranking_pelada(g uuid)
returns table (user_id uuid, nome text, avatar_url text, gols bigint, presencas bigint, craques bigint)
language sql stable security definer set search_path = public as $$
  with votos as (
    select v.event_id, v.voted, count(*) as n from pelada_votes v
    join pelada_events e on e.id = v.event_id where e.group_id = g group by v.event_id, v.voted
  ), melhor as (
    select event_id, max(n) as n from votos group by event_id
  ), craque as (
    select v.voted as user_id, count(*) as craques from votos v join melhor m on m.event_id = v.event_id and m.n = v.n group by v.voted
  )
  select m.user_id, pr.nome, pr.avatar_url,
    coalesce((select sum(a.gols) from pelada_attendance a join pelada_events e on e.id = a.event_id where e.group_id = g and a.user_id = m.user_id), 0)::bigint as gols,
    (select count(*) from pelada_attendance a join pelada_events e on e.id = a.event_id where e.group_id = g and a.user_id = m.user_id and a.status = 'vou')::bigint as presencas,
    coalesce((select craques from craque c where c.user_id = m.user_id), 0)::bigint as craques
  from group_members m
  join profiles pr on pr.id = m.user_id
  where m.group_id = g and public.is_member(g)
  order by gols desc, craques desc, presencas desc, pr.nome;
$$;

-- =========================================================
-- RESENHA (mural de cada grupo)
-- =========================================================
create table if not exists public.group_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  texto text not null check (char_length(trim(texto)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists group_posts_grupo on public.group_posts (group_id, created_at desc);
alter table public.group_posts enable row level security;
drop policy if exists "resenha ver" on public.group_posts;
drop policy if exists "resenha postar" on public.group_posts;
drop policy if exists "resenha apagar" on public.group_posts;
create policy "resenha ver" on public.group_posts for select using (public.is_member(group_id));
create policy "resenha postar" on public.group_posts for insert with check (user_id = auth.uid() and public.is_member(group_id));
create policy "resenha apagar" on public.group_posts for delete using (user_id = auth.uid() or public.is_admin(group_id));

-- mensagens novas aparecem na hora (tempo real)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'group_posts') then
    alter publication supabase_realtime add table public.group_posts;
  end if;
end $$;
