-- Box 10 — banco de dados completo
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em "Run".

create extension if not exists pgcrypto;

-- =========================================================
-- PERFIS
-- =========================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default 'Piloto',
  avatar_url text,
  xp integer not null default 0,
  som boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), 'Piloto'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========================================================
-- GRUPOS (bolão e pelada)
-- =========================================================
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('bolao', 'pelada')),
  nome text not null check (char_length(nome) between 2 and 60),
  codigo text not null unique default upper(substr(md5(random()::text), 1, 6)),
  criador uuid not null references public.profiles(id) on delete cascade,
  campeonato text,
  dia_semana text,
  horario text,
  local text,
  caixinha numeric(10,2),
  pontos_exato integer not null default 10,
  pontos_vencedor integer not null default 5,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  papel text not null default 'membro' check (papel in ('admin', 'membro')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create or replace function public.is_member(g uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = auth.uid());
$$;

create or replace function public.is_admin(g uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = auth.uid() and papel = 'admin');
$$;

create or replace function public.shares_group(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select other = auth.uid() or exists (
    select 1 from group_members a join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- quem cria vira admin automaticamente
create or replace function public.handle_new_group()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into group_members (group_id, user_id, papel) values (new.id, new.criador, 'admin');
  if new.tipo = 'pelada' then
    insert into pelada_events (group_id, data) values (new.id, public.proxima_data(new.dia_semana));
  end if;
  return new;
end $$;

-- entrar num grupo pelo código do convite
create or replace function public.join_group(p_codigo text)
returns uuid language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  select id into g from groups where codigo = upper(trim(p_codigo));
  if g is null then raise exception 'Código de convite não encontrado'; end if;
  insert into group_members (group_id, user_id) values (g, auth.uid()) on conflict do nothing;
  return g;
end $$;

-- =========================================================
-- GARAGEM
-- =========================================================
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  tipo text not null default 'carro' check (tipo in ('carro', 'moto')),
  nome text not null default 'Meu carro',
  modelo text,
  ano text,
  motor text,
  potencia_cv numeric,
  torque_kgfm numeric,
  zero_cem_s numeric,
  porta_malas_l numeric,
  cambio text,
  combustivel text,
  odometro_km integer not null default 0,
  cor text not null default 'grafite',
  capa_path text,
  created_at timestamptz not null default now()
);

-- a placa fica numa tabela separada: só o dono enxerga
create table public.vehicle_private (
  vehicle_id uuid primary key references public.vehicles(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  placa text
);

create table public.vehicle_photos (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  angulo text not null check (angulo in ('frente', 'lateral', 'traseira', 'interior')),
  path text not null,
  created_at timestamptz not null default now()
);

create table public.vehicle_mods (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  nome text not null check (char_length(nome) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.maintenance_items (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  nome text not null,
  intervalo_km integer,
  intervalo_dias integer,
  ultimo_km integer,
  ultima_data date,
  created_at timestamptz not null default now()
);

create table public.fuel_logs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  data date not null default current_date,
  litros numeric not null check (litros > 0),
  valor numeric not null check (valor >= 0),
  km_rodados numeric not null check (km_rodados > 0),
  created_at timestamptz not null default now()
);

-- =========================================================
-- BOLÃO
-- =========================================================
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  rodada integer not null default 1,
  casa text not null,
  fora text not null,
  inicio timestamptz not null,
  gols_casa integer check (gols_casa >= 0),
  gols_fora integer check (gols_fora >= 0),
  created_at timestamptz not null default now()
);

create table public.predictions (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  gols_casa integer not null check (gols_casa between 0 and 30),
  gols_fora integer not null check (gols_fora between 0 and 30),
  pontos integer,
  created_at timestamptz not null default now(),
  unique (match_id, user_id)
);

-- =========================================================
-- PELADA
-- =========================================================
create table public.pelada_events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  data date not null,
  sorteio jsonb,
  created_at timestamptz not null default now()
);

create table public.pelada_attendance (
  event_id uuid not null references public.pelada_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  status text not null default 'vou' check (status in ('vou', 'nao')),
  pago boolean not null default false,
  gols integer not null default 0 check (gols >= 0),
  primary key (event_id, user_id)
);

create or replace function public.proxima_data(dia text)
returns date language plpgsql immutable as $$
declare
  alvo int := case upper(coalesce(dia, '')) when 'DOM' then 0 when 'SEG' then 1 when 'TER' then 2 when 'QUA' then 3
    when 'QUI' then 4 when 'SEX' then 5 when 'SÁB' then 6 when 'SAB' then 6 else null end;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if alvo is null then return hoje; end if;
  return hoje + ((alvo - extract(dow from hoje)::int + 7) % 7);
end $$;

create trigger on_group_created
  after insert on public.groups
  for each row execute function public.handle_new_group();

-- =========================================================
-- XP (só o servidor dá pontos, ninguém consegue inflar pelo app)
-- =========================================================
create table public.xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  motivo text not null,
  pontos integer not null,
  ref text not null,
  created_at timestamptz not null default now(),
  unique (user_id, motivo, ref)
);

create or replace function public.give_xp(p_user uuid, p_motivo text, p_pontos int, p_ref text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into xp_events (user_id, motivo, pontos, ref) values (p_user, p_motivo, p_pontos, p_ref)
  on conflict do nothing;
  if found then
    update profiles set xp = xp + p_pontos where id = p_user;
  end if;
end $$;
revoke execute on function public.give_xp(uuid, text, int, text) from public, anon, authenticated;

create or replace function public.xp_on_prediction() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform give_xp(new.user_id, 'palpite', 10, new.match_id::text); return new; end $$;
create trigger xp_prediction after insert on public.predictions for each row execute function public.xp_on_prediction();

create or replace function public.xp_on_fuel() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform give_xp(new.owner, 'abastecimento', 5, new.id::text); return new; end $$;
create trigger xp_fuel after insert on public.fuel_logs for each row execute function public.xp_on_fuel();

create or replace function public.xp_on_maintenance() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.ultima_data is distinct from old.ultima_data or new.ultimo_km is distinct from old.ultimo_km then
    perform give_xp(new.owner, 'manutencao', 20, new.id::text || ':' || coalesce(new.ultima_data::text, '') || ':' || coalesce(new.ultimo_km::text, ''));
  end if;
  return new;
end $$;
create trigger xp_maintenance after update on public.maintenance_items for each row execute function public.xp_on_maintenance();

create or replace function public.xp_on_attendance() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'vou' then perform give_xp(new.user_id, 'presenca', 15, new.event_id::text); end if;
  return new;
end $$;
create trigger xp_attendance after insert or update of status on public.pelada_attendance for each row execute function public.xp_on_attendance();

-- quando o admin lança o resultado, o servidor calcula os pontos de todo mundo
create or replace function public.score_match() returns trigger
language plpgsql security definer set search_path = public as $$
declare g record; p record; pts int;
begin
  if new.gols_casa is null or new.gols_fora is null then
    update predictions set pontos = null where match_id = new.id;
    return new;
  end if;
  select pontos_exato, pontos_vencedor into g from groups where id = new.group_id;
  for p in select * from predictions where match_id = new.id loop
    if p.gols_casa = new.gols_casa and p.gols_fora = new.gols_fora then
      pts := g.pontos_exato;
      perform give_xp(p.user_id, 'placar_exato', 50, new.id::text);
    elsif sign(p.gols_casa - p.gols_fora) = sign(new.gols_casa - new.gols_fora) then
      pts := g.pontos_vencedor;
    else
      pts := 0;
    end if;
    update predictions set pontos = pts where id = p.id;
  end loop;
  return new;
end $$;
create trigger score_on_result after update of gols_casa, gols_fora on public.matches for each row execute function public.score_match();

-- =========================================================
-- RANKINGS
-- =========================================================
create or replace function public.ranking_bolao(g uuid)
returns table (user_id uuid, nome text, avatar_url text, pontos bigint, exatos bigint, acertos bigint)
language sql stable security definer set search_path = public as $$
  select m.user_id, pr.nome, pr.avatar_url,
    coalesce(sum(p.pontos), 0) as pontos,
    count(*) filter (where p.pontos = gr.pontos_exato) as exatos,
    count(*) filter (where p.pontos > 0) as acertos
  from group_members m
  join profiles pr on pr.id = m.user_id
  join groups gr on gr.id = m.group_id
  left join predictions p on p.user_id = m.user_id and p.match_id in (select id from matches where group_id = g)
  where m.group_id = g and public.is_member(g)
  group by m.user_id, pr.nome, pr.avatar_url
  order by pontos desc, exatos desc, pr.nome;
$$;

create or replace function public.ranking_pelada(g uuid)
returns table (user_id uuid, nome text, avatar_url text, gols bigint, presencas bigint)
language sql stable security definer set search_path = public as $$
  select m.user_id, pr.nome, pr.avatar_url,
    coalesce(sum(a.gols), 0) as gols,
    count(a.*) filter (where a.status = 'vou') as presencas
  from group_members m
  join profiles pr on pr.id = m.user_id
  left join pelada_attendance a on a.user_id = m.user_id and a.event_id in (select id from pelada_events where group_id = g)
  where m.group_id = g and public.is_member(g)
  group by m.user_id, pr.nome, pr.avatar_url
  order by gols desc, presencas desc, pr.nome;
$$;

-- =========================================================
-- SEGURANÇA (Row Level Security)
-- =========================================================
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.vehicles enable row level security;
alter table public.vehicle_private enable row level security;
alter table public.vehicle_photos enable row level security;
alter table public.vehicle_mods enable row level security;
alter table public.maintenance_items enable row level security;
alter table public.fuel_logs enable row level security;
alter table public.matches enable row level security;
alter table public.predictions enable row level security;
alter table public.pelada_events enable row level security;
alter table public.pelada_attendance enable row level security;
alter table public.xp_events enable row level security;

-- perfis: você e quem divide grupo com você; só você edita (o XP não)
create policy "perfil visivel" on public.profiles for select using (public.shares_group(id));
create policy "perfil editavel" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (nome, avatar_url, som) on public.profiles to authenticated;

-- grupos
create policy "grupo visivel" on public.groups for select using (public.is_member(id) or criador = auth.uid());
create policy "grupo criar" on public.groups for insert with check (criador = auth.uid());
create policy "grupo editar" on public.groups for update using (public.is_admin(id));
create policy "grupo apagar" on public.groups for delete using (public.is_admin(id));

create policy "membros visiveis" on public.group_members for select using (public.is_member(group_id));
create policy "sair do grupo" on public.group_members for delete using (user_id = auth.uid() or public.is_admin(group_id));

-- garagem: o dono faz tudo; quem divide grupo só vê
create policy "veiculo ver" on public.vehicles for select using (public.shares_group(owner));
create policy "veiculo criar" on public.vehicles for insert with check (owner = auth.uid());
create policy "veiculo editar" on public.vehicles for update using (owner = auth.uid());
create policy "veiculo apagar" on public.vehicles for delete using (owner = auth.uid());

create policy "placa dono" on public.vehicle_private for all using (owner = auth.uid()) with check (owner = auth.uid());

create policy "fotos ver" on public.vehicle_photos for select using (public.shares_group(owner));
create policy "fotos dono" on public.vehicle_photos for insert with check (owner = auth.uid());
create policy "fotos apagar" on public.vehicle_photos for delete using (owner = auth.uid());

create policy "mods ver" on public.vehicle_mods for select using (public.shares_group(owner));
create policy "mods criar" on public.vehicle_mods for insert with check (owner = auth.uid());
create policy "mods apagar" on public.vehicle_mods for delete using (owner = auth.uid());

create policy "manutencao dono" on public.maintenance_items for all using (owner = auth.uid()) with check (owner = auth.uid());
create policy "combustivel dono" on public.fuel_logs for all using (owner = auth.uid()) with check (owner = auth.uid());

-- bolão
create policy "jogos ver" on public.matches for select using (public.is_member(group_id));
create policy "jogos criar" on public.matches for insert with check (public.is_admin(group_id));
create policy "jogos editar" on public.matches for update using (public.is_admin(group_id));
create policy "jogos apagar" on public.matches for delete using (public.is_admin(group_id));

-- palpites: o seu você sempre vê; o dos outros só depois que o jogo começa
create policy "palpite ver" on public.predictions for select using (
  user_id = auth.uid() or exists (
    select 1 from matches m where m.id = match_id and public.is_member(m.group_id) and m.inicio <= now()
  )
);
create policy "palpite criar" on public.predictions for insert with check (
  user_id = auth.uid() and exists (
    select 1 from matches m where m.id = match_id and public.is_member(m.group_id) and m.inicio > now()
  )
);
create policy "palpite editar" on public.predictions for update using (
  user_id = auth.uid() and exists (select 1 from matches m where m.id = match_id and m.inicio > now())
) with check (user_id = auth.uid());
revoke update on public.predictions from authenticated;
grant update (gols_casa, gols_fora) on public.predictions to authenticated;
revoke insert on public.predictions from authenticated;
grant insert (match_id, user_id, gols_casa, gols_fora) on public.predictions to authenticated;

-- pelada
create policy "evento ver" on public.pelada_events for select using (public.is_member(group_id));
create policy "evento criar" on public.pelada_events for insert with check (public.is_admin(group_id));
create policy "evento editar" on public.pelada_events for update using (public.is_admin(group_id));

create policy "presenca ver" on public.pelada_attendance for select using (
  exists (select 1 from pelada_events e where e.id = event_id and public.is_member(e.group_id))
);
create policy "presenca minha" on public.pelada_attendance for insert with check (
  user_id = auth.uid() and exists (select 1 from pelada_events e where e.id = event_id and public.is_member(e.group_id))
);
create policy "presenca editar" on public.pelada_attendance for update using (
  user_id = auth.uid() or exists (select 1 from pelada_events e where e.id = event_id and public.is_admin(e.group_id))
);

-- só o admin muda "pago" e "gols"; cada um só muda a própria presença
create or replace function public.guard_attendance() returns trigger
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  select group_id into g from pelada_events where id = new.event_id;
  if (new.pago is distinct from old.pago or new.gols is distinct from old.gols) and not public.is_admin(g) then
    raise exception 'Só o admin da pelada pode marcar pagamento e gols';
  end if;
  if new.status is distinct from old.status and new.user_id <> auth.uid() and not public.is_admin(g) then
    raise exception 'Você só pode mudar a sua presença';
  end if;
  return new;
end $$;
create trigger guard_attendance before update on public.pelada_attendance for each row execute function public.guard_attendance();
revoke insert on public.pelada_attendance from authenticated;
grant insert (event_id, user_id, status) on public.pelada_attendance to authenticated;

create policy "xp ver" on public.xp_events for select using (user_id = auth.uid());

-- =========================================================
-- FOTOS (Storage)
-- =========================================================
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false)
on conflict (id) do nothing;

create policy "fotos enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "fotos ler" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.shares_group(((storage.foldername(name))[1])::uuid));
create policy "fotos remover" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
