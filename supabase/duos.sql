-- Nosotros · Juegos para dos 💞: Sintonía, Carta a ciegas y Constelaciones
-- Tres juegos de la pareja, cada uno en su teléfono, que se juegan en vivo o cuando cada uno pueda:
--   · Sintonía (sintonia): los dos responden la misma pregunta a la vez sin verse —lo que elige cada uno y lo que cree
--     que eligió el otro— y la respuesta del otro se ve recién cuando respondiste tú.
--   · Carta a ciegas (carta): escriben una carta por turnos, una línea cada uno, viendo solo las últimas palabras de
--     la línea anterior. Las líneas del otro se leen cuando la carta está terminada.
--   · Constelaciones (constelacion): se turnan para unir dos estrellas sin cruzar líneas; quien cierra un triángulo se
--     lo queda y vuelve a jugar. Todo a la vista.
-- Una tabla para los tres (duos) y una fila por cada respuesta, línea o trazo (duo_jugadas). Nada se escribe directo:
-- todo por las funciones duo_crear, duo_jugar, duo_dejar y duo_avisar. Una partida en curso por juego y por pareja.
-- public/juegos/duo.js (el marco) y sintonia.js, carta.js y constelacion.js son la otra mitad.
-- Pegar en Supabase → SQL Editor → Run, después de schema.sql y avisos.sql. Se puede volver a ejecutar: no borra datos.

-- ========== TABLAS ==========
create table if not exists public.duos (
  id uuid primary key default gen_random_uuid(),
  pareja_id uuid not null references public.parejas(id) on delete cascade,
  juego text not null check (juego in ('sintonia', 'carta', 'constelacion')),
  estado text not null default 'jugando' check (estado in ('jugando', 'terminada', 'cancelada')),
  creado_por uuid not null references auth.users(id) on delete cascade,
  turno uuid references auth.users(id) on delete set null,        -- a quién le toca (en Sintonía no hay: van a la vez)
  ronda int not null default 1,                                   -- la pregunta, la línea o el trazo que viene
  total int not null check (total between 1 and 200),             -- preguntas, líneas o el máximo de trazos posibles
  listos uuid[] not null default '{}',                            -- Sintonía: quienes ya respondieron la pregunta de ahora
  datos jsonb not null default '{}',                              -- lo público: las preguntas, el tema y la cola de la carta, las estrellas
  resultado jsonb,                                                -- al terminar: aciertos, puntos, ganador…
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  avisado_en timestamptz                                          -- el último "¡Avisarle!" (duo_avisar)
);
create unique index if not exists duos_una_a_la_vez on public.duos (pareja_id, juego) where estado = 'jugando';
create index if not exists duos_pareja_idx on public.duos (pareja_id, actualizado_en desc);

-- Cada respuesta (Sintonía: {mia, suya}), línea (Carta: {texto}) o trazo (Constelaciones: {a, b, t}: las dos
-- estrellas y cuántos triángulos cerró)
create table if not exists public.duo_jugadas (
  id bigint generated always as identity primary key,
  duo_id uuid not null references public.duos(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  ronda int not null,
  dato jsonb not null,
  creado_en timestamptz not null default now(),
  unique (duo_id, usuario_id, ronda)
);
create index if not exists duo_jugadas_idx on public.duo_jugadas (duo_id, id);

-- ========== SEGURIDAD (RLS) ==========
alter table public.duos enable row level security;
alter table public.duo_jugadas enable row level security;

-- ¿Puedo ver esta jugada? La mía siempre; la del otro si la partida terminó, si es un trazo de Constelaciones o, en
-- Sintonía, si yo ya respondí esa misma pregunta. (Una función aparte: una política que se consulta a sí misma no se
-- puede.)
create or replace function public.duo_veo(p_duo uuid, p_usuario uuid, p_ronda int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.duos d
     where d.id = p_duo and public.es_mi_pareja(d.pareja_id)
       and (p_usuario = auth.uid() or d.estado = 'terminada' or d.juego = 'constelacion'
            or (d.juego = 'sintonia' and exists (select 1 from public.duo_jugadas j
                                                   where j.duo_id = p_duo and j.ronda = p_ronda and j.usuario_id = auth.uid()))));
$$;

drop policy if exists "duos: leer" on public.duos;
create policy "duos: leer" on public.duos for select using (public.es_mi_pareja(pareja_id));
drop policy if exists "duo_jugadas: leer" on public.duo_jugadas;
create policy "duo_jugadas: leer" on public.duo_jugadas for select using (public.duo_veo(duo_id, usuario_id, ronda));

-- ========== LAS REGLAS ==========
-- Las últimas palabras de una línea (lo único que el otro ve antes de seguir la carta)
create or replace function public.duo_cola(p_texto text, p_n int default 3) returns text
language sql immutable as $$
  select string_agg(w, ' ' order by n)
    from (select w, n from unnest(regexp_split_to_array(btrim(coalesce(p_texto, '')), '\s+')) with ordinality as t(w, n)
           where w <> '' order by n desc limit p_n) x;
$$;

-- Empezar una partida (si ya hay una en curso de ese juego, devuelve esa).
--   sintonia:     p_datos = {preguntas: [5 a 10 números distintos]}                      → van a la vez
--   carta:        p_datos = {tema: número}                                            → 8 líneas; empieza quien la crea
--   constelacion: p_datos = {estrellas: [[x, y] × 8 a 18, entre 0 y 1]}                → la suerte elige quién empieza
create or replace function public.duo_crear(p_juego text, p_datos jsonb) returns public.duos
language plpgsql security definer set search_path = public as $$
declare
  pj public.parejas;
  d public.duos;
  v_otro uuid;
  v_total int;
  v_turno uuid;
  v_datos jsonb;
  v_n int;
begin
  select * into pj from public.parejas
   where (usuario_a = auth.uid() or usuario_b = auth.uid()) and usuario_b is not null;
  if not found or p_juego not in ('sintonia', 'carta', 'constelacion') then return null; end if;
  perform pg_advisory_xact_lock(hashtext('nosotros:duo:' || pj.id || ':' || p_juego));
  select * into d from public.duos where pareja_id = pj.id and juego = p_juego and estado = 'jugando';
  if found then return d; end if;
  v_otro := case when pj.usuario_a = auth.uid() then pj.usuario_b else pj.usuario_a end;
  begin
    if p_juego = 'sintonia' then
      v_n := coalesce(jsonb_array_length(p_datos -> 'preguntas'), 0);
      if v_n not between 5 and 10
         or (select count(distinct x::int) from jsonb_array_elements_text(p_datos -> 'preguntas') x where x::int between 0 and 999) <> v_n
      then return null; end if;
      v_total := v_n; v_turno := null;
      v_datos := jsonb_build_object('preguntas', p_datos -> 'preguntas');
    elsif p_juego = 'carta' then
      if coalesce((p_datos ->> 'tema')::int, -1) not between 0 and 999 then return null; end if;
      v_total := 8; v_turno := auth.uid();
      v_datos := jsonb_build_object('tema', (p_datos ->> 'tema')::int);
    else
      v_n := coalesce(jsonb_array_length(p_datos -> 'estrellas'), 0);
      if v_n not between 8 and 18
         or exists (select 1 from jsonb_array_elements(p_datos -> 'estrellas') e
                     where jsonb_array_length(e) <> 2 or (e ->> 0)::numeric not between 0 and 1 or (e ->> 1)::numeric not between 0 and 1)
      then return null; end if;
      v_total := 3 * v_n - 6; -- el máximo de trazos sin cruzarse (una triangulación completa)
      v_turno := case when random() < 0.5 then auth.uid() else v_otro end;
      v_datos := jsonb_build_object('estrellas', p_datos -> 'estrellas');
    end if;
  exception when others then
    return null; -- algo que no era un número, etc.
  end;
  insert into public.duos (pareja_id, juego, creado_por, turno, total, datos)
  values (pj.id, p_juego, auth.uid(), v_turno, v_total, v_datos)
  returning * into d;
  return d;
end;
$$;

-- Jugar la ronda que viene (p_ronda tiene que ser la de ahora: así una jugada repetida o atrasada no cuenta).
--   sintonia:     p_dato = {mia: 0-3, suya: 0-3}
--   carta:        p_dato = {texto}  (hasta 140 letras)
--   constelacion: p_dato = {a, b}   (a < b) y p_extra = {triangulos: 0-2, fin: true si ya no queda ningún trazo};
--                 o p_dato = {fin: true} para cerrar una carta celeste sin trazos posibles
-- Devuelve la partida como quedó (o null si la jugada no vale).
create or replace function public.duo_jugar(p_id uuid, p_ronda int, p_dato jsonb, p_extra jsonb default null) returns public.duos
language plpgsql security definer set search_path = public as $$
declare
  d public.duos;
  pj public.parejas;
  v_otro uuid;
  v_mia int; v_suya int;
  v_texto text;
  v_a int; v_b int; v_t int; v_n int; v_fin boolean;
  v_res jsonb;
begin
  select * into d from public.duos where id = p_id for update;
  if not found or d.estado <> 'jugando' or not public.es_mi_pareja(d.pareja_id) or p_ronda is distinct from d.ronda then
    return null;
  end if;
  select * into pj from public.parejas where id = d.pareja_id;
  v_otro := case when pj.usuario_a = auth.uid() then pj.usuario_b else pj.usuario_a end;
  if v_otro is null then return null; end if;

  if d.juego = 'sintonia' then
    begin
      v_mia := (p_dato ->> 'mia')::int; v_suya := (p_dato ->> 'suya')::int;
    exception when others then return null; end;
    if v_mia not between 0 and 3 or v_suya not between 0 and 3 or auth.uid() = any (d.listos) then return null; end if;
    insert into public.duo_jugadas (duo_id, usuario_id, ronda, dato)
    values (d.id, auth.uid(), d.ronda, jsonb_build_object('mia', v_mia, 'suya', v_suya));
    if cardinality(d.listos) = 0 then
      update public.duos set listos = array[auth.uid()], actualizado_en = now() where id = d.id returning * into d;
    elsif d.ronda >= d.total then
      -- la última: cuántas adivinó cada uno (lo que creyó del otro = lo que el otro eligió) y en cuántas coincidieron
      with j as (select usuario_id u, ronda r, (dato ->> 'mia')::int mia, (dato ->> 'suya')::int suya
                   from public.duo_jugadas where duo_id = d.id),
           par as (select a.u, a.suya = b.mia acierto, a.mia = b.mia igual from j a join j b on a.r = b.r and a.u <> b.u)
      select jsonb_build_object(
               'aciertos', jsonb_build_object(auth.uid()::text, (select count(*) filter (where acierto) from par where u = auth.uid()),
                                              v_otro::text, (select count(*) filter (where acierto) from par where u = v_otro)),
               'iguales', (select count(*) filter (where igual) from par where u = auth.uid()))
        into v_res;
      update public.duos set estado = 'terminada', listos = '{}', resultado = v_res, actualizado_en = now()
       where id = d.id returning * into d;
    else
      update public.duos set ronda = ronda + 1, listos = '{}', actualizado_en = now() where id = d.id returning * into d;
    end if;

  elsif d.juego = 'carta' then
    if d.turno is distinct from auth.uid() then return null; end if;
    v_texto := btrim(regexp_replace(coalesce(p_dato ->> 'texto', ''), '\s+', ' ', 'g'));
    if char_length(v_texto) not between 1 and 140 then return null; end if;
    insert into public.duo_jugadas (duo_id, usuario_id, ronda, dato) values (d.id, auth.uid(), d.ronda, jsonb_build_object('texto', v_texto));
    if d.ronda >= d.total then
      update public.duos set estado = 'terminada', turno = null, datos = datos - 'cola', resultado = jsonb_build_object('lineas', d.total),
                             actualizado_en = now()
       where id = d.id returning * into d;
    else
      update public.duos set ronda = ronda + 1, turno = v_otro, datos = jsonb_set(datos, '{cola}', to_jsonb(public.duo_cola(v_texto))),
                             actualizado_en = now()
       where id = d.id returning * into d;
    end if;

  else -- constelacion
    if d.turno is distinct from auth.uid() then return null; end if;
    v_n := jsonb_array_length(d.datos -> 'estrellas');
    if coalesce((p_dato ->> 'fin')::boolean, false) and p_dato ->> 'a' is null then
      v_fin := true; -- (no queda ningún trazo: se cierra sin jugar)
    else
      begin
        v_a := (p_dato ->> 'a')::int; v_b := (p_dato ->> 'b')::int;
        v_t := greatest(0, least(2, coalesce((p_extra ->> 'triangulos')::int, 0)));
        v_fin := coalesce((p_extra ->> 'fin')::boolean, false);
      exception when others then return null; end;
      if v_a is null or v_b is null or v_a < 0 or v_a >= v_b or v_b >= v_n
         or exists (select 1 from public.duo_jugadas where duo_id = d.id and (dato ->> 'a')::int = v_a and (dato ->> 'b')::int = v_b)
      then return null; end if;
      insert into public.duo_jugadas (duo_id, usuario_id, ronda, dato)
      values (d.id, auth.uid(), d.ronda, jsonb_build_object('a', v_a, 'b', v_b, 't', v_t));
    end if;
    if v_fin or d.ronda >= d.total then
      with p as (select u, coalesce((select sum((dato ->> 't')::int) from public.duo_jugadas where duo_id = d.id and usuario_id = u), 0) n
                   from unnest(array[auth.uid(), v_otro]) u)
      select jsonb_build_object(
               'puntos', (select jsonb_object_agg(u::text, n) from p),
               'ganador', (select case when max(n) = min(n) then null else (array_agg(u order by n desc))[1] end from p))
        into v_res;
      update public.duos set estado = 'terminada', turno = null, resultado = v_res, actualizado_en = now()
       where id = d.id returning * into d;
    else
      update public.duos set ronda = ronda + 1, turno = case when v_t > 0 then auth.uid() else v_otro end, actualizado_en = now()
       where id = d.id returning * into d;
    end if;
  end if;
  return d;
end;
$$;

-- Dejar una partida en curso (cualquiera de los dos): queda cancelada
create or replace function public.duo_dejar(p_id uuid) returns public.duos
language sql security definer set search_path = public as $$
  update public.duos set estado = 'cancelada', turno = null, listos = '{}', actualizado_en = now()
   where id = p_id and estado = 'jugando' and public.es_mi_pareja(pareja_id)
  returning *;
$$;

-- ========== AVISOS ==========
-- La push la manda la función notificar, por el mismo camino que los demás avisos (privado.llamar de avisos.sql);
-- si avisos.sql no está, o notificar todavía no conoce los duos, no pasa nada.
-- "¡Avisarle!": una push al otro para que vuelva a la partida. Una por minuto como mucho. Devuelve si se mandó.
create or replace function public.duo_avisar(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  d public.duos;
begin
  select * into d from public.duos where id = p_id and estado = 'jugando' and public.es_mi_pareja(pareja_id) for update;
  if not found or d.avisado_en > now() - interval '1 minute' then return false; end if;
  update public.duos set avisado_en = now() where id = p_id returning * into d;
  if to_regprocedure('privado.llamar(text, jsonb)') is not null then
    execute 'select privado.llamar($1, $2)' using 'notificar', jsonb_build_object(
      'type', 'AVISO', 'table', 'duos', 'schema', 'public', 'record', to_jsonb(d), 'de', auth.uid());
  end if;
  return true;
end;
$$;

-- Solos avisan: una partida nueva (al otro), el turno de la carta (a quien le toca) y el final (a quien no jugó la
-- última). Las respuestas de Sintonía y los trazos de Constelaciones no: ahí suele estar cada uno mirando.
create or replace function public.avisar_duo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT'
      or (new.juego = 'carta' and new.estado = 'jugando' and new.turno is distinct from old.turno)
      or (old.estado = 'jugando' and new.estado = 'terminada'))
     and to_regprocedure('privado.llamar(text, jsonb)') is not null then
    execute 'select privado.llamar($1, $2)' using 'notificar', jsonb_build_object(
      'type', tg_op, 'table', 'duos', 'schema', 'public', 'de', auth.uid(),
      'record', to_jsonb(new), 'old_record', case when tg_op = 'UPDATE' then to_jsonb(old) end);
  end if;
  return new;
end;
$$;
drop trigger if exists duos_aviso on public.duos;
create trigger duos_aviso after insert or update on public.duos
  for each row execute function public.avisar_duo();

revoke all on function public.duo_crear(text, jsonb) from public, anon;
revoke all on function public.duo_jugar(uuid, int, jsonb, jsonb) from public, anon;
revoke all on function public.duo_dejar(uuid) from public, anon;
revoke all on function public.duo_avisar(uuid) from public, anon;
grant execute on function public.duo_crear(text, jsonb) to authenticated;
grant execute on function public.duo_jugar(uuid, int, jsonb, jsonb) to authenticated;
grant execute on function public.duo_dejar(uuid) to authenticated;
grant execute on function public.duo_avisar(uuid) to authenticated;

-- ========== TIEMPO REAL ==========
do $$
declare t text;
begin
  foreach t in array array['duos', 'duo_jugadas'] loop
    if not exists (select 1 from pg_publication_tables
                    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
