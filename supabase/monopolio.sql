-- Monopolio en vivo 🎩
-- El juego de siempre, de 2 a 6 en la mesa y cada uno en su teléfono. Se juega en las dos apps: en Nosotros con tu
-- pareja (y con los del Recreo, en «Otros») y en el Recreo entre cualquiera de la familia. Los puestos que falten los
-- puede llenar la compu.
-- Las reglas NO están aquí: están en un solo archivo, public/juegos/monopolio-motor.js, que usa la Edge Function
-- `monopolio` (tira los dados, baraja, revisa cada jugada y mueve a la compu). La base guarda la partida, dice quién
-- la puede ver y quién se puede sentar con quién, y no deja que dos jugadas se pisen (version).
-- Pegar en Supabase → SQL Editor → Run, después de schema.sql, avisos.sql y familia.sql. Se puede volver a ejecutar:
-- no borra datos.

-- ========== TABLAS ==========
create table if not exists public.monopolios (
  id uuid primary key default gen_random_uuid(),
  pareja_id uuid references public.parejas(id) on delete cascade,             -- null: es de la familia (el Recreo)
  familia boolean not null default false,
  creado_por uuid not null references auth.users(id) on delete cascade,        -- quien invitó
  jugadores uuid[] not null,                                                  -- las personas de la mesa (la compu no va)
  estado text not null default 'espera' check (estado in ('espera', 'jugando', 'terminada', 'cancelada')),
  esperan uuid[] not null default '{}',                                       -- a quiénes les toca hacer algo
  partida jsonb not null check (pg_column_size(partida) <= 150000),            -- todo lo que se ve en la mesa
  version int not null default 1,                                              -- sube con cada jugada
  ganador text,                                                                -- el id de quien ganó (o compu-1…)
  apuesta text check (apuesta is null or char_length(apuesta) <= 120),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  avisado_en timestamptz,                                                      -- el último "¡Avisarle!" (monopolio_avisar)
  constraint monopolios_de_quien check (familia = (pareja_id is null))
);
create index if not exists monopolios_jugadores_idx on public.monopolios using gin (jugadores);
create index if not exists monopolios_recientes_idx on public.monopolios (actualizado_en desc);

-- El orden de las cartas de Suerte y del Arca: no lo lee nadie (si no, se sabría qué carta viene)
create table if not exists public.monopolio_mazos (
  juego_id uuid primary key references public.monopolios(id) on delete cascade,
  mazos jsonb not null
);

-- ========== SEGURIDAD (RLS) ==========
-- La mesa la ven quienes juegan en ella; los mazos, nadie. Nada se escribe directo: solo la Edge Function.
alter table public.monopolios enable row level security;
alter table public.monopolio_mazos enable row level security;
drop policy if exists "monopolios: leer" on public.monopolios;
create policy "monopolios: leer" on public.monopolios for select using (auth.uid() = any (jugadores));
-- (monopolio_mazos no tiene ninguna política: no se puede leer)

-- ========== LO QUE LLAMA LA EDGE FUNCTION ==========
-- p_quien es la persona que hace la jugada: la función ya revisó su sesión. Nadie más las puede llamar.

-- Abrir una mesa. Con tu pareja: solo los dos (más la compu). Con la familia: cualquiera del Recreo que no
-- esté oculto (también los cuatro juntos).
-- Una mesa a la vez por cada grupo de personas: si ya hay una abierta, devuelve esa. Las olvidadas se cancelan solas
-- (una invitación a los 3 días; una partida al mes sin moverse).
create or replace function public.monopolio_crear(p_quien uuid, p_invitados uuid[], p_partida jsonb, p_estado text,
  p_esperan uuid[], p_mazos jsonb, p_apuesta text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  todos uuid[] := array(select distinct x from unnest(array_append(coalesce(p_invitados, '{}'), p_quien)) x where x is not null order by x);
  pj public.parejas;
  m public.monopolios;
begin
  if p_quien is null or cardinality(todos) < 2 or cardinality(todos) > 6 then return null; end if;
  if cardinality(todos) = 2 then
    select * into pj from public.parejas where usuario_a = any (todos) and usuario_b = any (todos);
  end if;
  if pj.id is null and (select count(*) from public.familia_miembros where usuario_id = any (todos) and not oculto) <> cardinality(todos) then
    return null;
  end if;
  perform pg_advisory_xact_lock(hashtext('monopolio:' || array_to_string(todos, ':')));
  update public.monopolios set estado = 'cancelada', esperan = '{}', actualizado_en = now(), version = version + 1
   where jugadores @> todos and jugadores <@ todos
     and ((estado = 'espera' and actualizado_en < now() - interval '3 days') or (estado = 'jugando' and actualizado_en < now() - interval '30 days'));
  select * into m from public.monopolios
   where jugadores @> todos and jugadores <@ todos and estado in ('espera', 'jugando') order by creado_en desc limit 1;
  if found then return jsonb_build_object('mesa', to_jsonb(m), 'ya', true); end if;
  insert into public.monopolios (pareja_id, familia, creado_por, jugadores, estado, esperan, partida, apuesta)
  values (pj.id, pj.id is null, p_quien, todos, p_estado, coalesce(p_esperan, '{}'), p_partida, nullif(left(btrim(coalesce(p_apuesta, '')), 120), ''))
  returning * into m;
  if p_mazos is not null then insert into public.monopolio_mazos (juego_id, mazos) values (m.id, p_mazos); end if;
  return jsonb_build_object('mesa', to_jsonb(m), 'ya', false);
end;
$$;

-- La mesa y sus mazos, si p_quien juega en ella
create or replace function public.monopolio_leer(p_id uuid, p_quien uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('mesa', to_jsonb(m), 'mazos', z.mazos)
    from public.monopolios m left join public.monopolio_mazos z on z.juego_id = m.id
   where m.id = p_id and p_quien = any (m.jugadores);
$$;

-- Guardar una jugada: solo si nadie más jugó entre medio (la versión es la misma que se leyó). Si no, no devuelve
-- nada y la función lee la mesa otra vez y vuelve a revisar la jugada.
create or replace function public.monopolio_guardar(p_id uuid, p_version int, p_partida jsonb, p_mazos jsonb, p_estado text,
  p_esperan uuid[], p_jugadores uuid[], p_ganador text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m public.monopolios;
begin
  update public.monopolios set partida = p_partida, estado = p_estado, esperan = coalesce(p_esperan, '{}'), ganador = p_ganador,
         jugadores = case when p_jugadores <@ jugadores and cardinality(p_jugadores) > 0 then p_jugadores else jugadores end,
         version = version + 1, actualizado_en = clock_timestamp()
   where id = p_id and version = p_version and estado in ('espera', 'jugando')
  returning * into m;
  if not found then return null; end if;
  if p_mazos is not null then
    insert into public.monopolio_mazos (juego_id, mazos) values (p_id, p_mazos)
    on conflict (juego_id) do update set mazos = excluded.mazos;
  end if;
  return to_jsonb(m);
end;
$$;

-- ========== AVISOS ==========
-- Solo en Nosotros (el Recreo no tiene push): al invitar, al empezar (a quien invitó, que puede haber salido de la
-- app) y el "¡Avisarle!". Los manda la función notificar, por el mismo camino que los demás (privado.llamar de
-- avisos.sql; si no está, no pasa nada). En el aviso no va la partida entera: solo lo que se necesita.
create or replace function public.monopolio_empujon(p_tipo text, m public.monopolios, p_de uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if m.pareja_id is null or to_regprocedure('privado.llamar(text, jsonb)') is null then return; end if;
  execute 'select privado.llamar($1, $2)' using 'notificar', jsonb_build_object(
    'type', p_tipo, 'table', 'monopolios', 'schema', 'public', 'de', p_de,
    'record', to_jsonb(m) - 'partida' - 'version');
end;
$$;
create or replace function public.avisar_monopolio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform public.monopolio_empujon('INSERT', new, new.creado_por);
  elsif old.estado = 'espera' and new.estado = 'jugando' and cardinality(new.jugadores) > 1 then perform public.monopolio_empujon('EMPIEZA', new, null);
  end if;
  return new;
end;
$$;
drop trigger if exists monopolios_aviso on public.monopolios;
create trigger monopolios_aviso after insert or update of estado on public.monopolios for each row execute function public.avisar_monopolio();

-- "¡Avisarle!": una push al otro para que vuelva a la mesa. Una por minuto como mucho. Devuelve si se mandó.
create or replace function public.monopolio_avisar(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  m public.monopolios;
begin
  select * into m from public.monopolios
   where id = p_id and auth.uid() = any (jugadores) and estado in ('espera', 'jugando') and pareja_id is not null for update;
  if not found or m.avisado_en > now() - interval '1 minute' then return false; end if;
  update public.monopolios set avisado_en = now() where id = p_id returning * into m;
  perform public.monopolio_empujon('AVISO', m, auth.uid());
  return true;
end;
$$;

-- ========== PERMISOS ==========
revoke all on public.monopolio_mazos from anon, authenticated;
revoke insert, update, delete, truncate on public.monopolios from anon, authenticated;
revoke all on function public.monopolio_crear(uuid, uuid[], jsonb, text, uuid[], jsonb, text) from public, anon, authenticated;
revoke all on function public.monopolio_leer(uuid, uuid) from public, anon, authenticated;
revoke all on function public.monopolio_guardar(uuid, int, jsonb, jsonb, text, uuid[], uuid[], text) from public, anon, authenticated;
revoke all on function public.monopolio_empujon(text, public.monopolios, uuid) from public, anon, authenticated;
revoke all on function public.monopolio_avisar(uuid) from public, anon;
grant execute on function public.monopolio_crear(uuid, uuid[], jsonb, text, uuid[], jsonb, text) to service_role;
grant execute on function public.monopolio_leer(uuid, uuid) to service_role;
grant execute on function public.monopolio_guardar(uuid, int, jsonb, jsonb, text, uuid[], uuid[], text) to service_role;
grant execute on function public.monopolio_avisar(uuid) to authenticated;

-- ========== TIEMPO REAL ==========
-- (los mazos no: son secretos)
do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'monopolios') then
    alter publication supabase_realtime add table public.monopolios;
  end if;
end $$;
