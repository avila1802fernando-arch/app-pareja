-- Tu espacio 🌿 · un psicólogo personal con Claude, solo para quien esté en psico_permitidos (Fernando y Martina,
-- cada uno con su espacio aparte)
-- Sesiones individuales: lo que escribes aquí lo lees solo tú (y Claude, que contesta desde la función `psicologo`).
-- Tu pareja no ve nada: ni la tarjeta, ni las sesiones, ni que existen; y el psicólogo de cada uno solo lee lo suyo. Nada de esto escribe en `eventos`, así que no
-- hay avisos, ni campanita, ni notificaciones. El moderador de las sesiones de pareja (función `sesion`) no lee estas
-- tablas. public/psicologo.js es la otra mitad.
-- Pegar completo en Supabase → SQL Editor → Run (o con la CLI: npx supabase db query --remote=<ref> -f supabase/psicologo.sql).
-- Se puede volver a ejecutar: no borra datos.

-- ========== QUIÉN TIENE SU ESPACIO ==========
-- Una fila por cuenta con psicólogo. Cada uno ve solo su propia fila: tu pareja no puede saber quién está.
-- Solo se agrega desde aquí (SQL Editor): la app no puede escribir en esta tabla.
create table if not exists public.psico_permitidos (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);
-- Cómo le habla Claude: en masculino ('el') o en femenino ('ella')
alter table public.psico_permitidos add column if not exists trato text not null default 'el';
do $$ begin
  alter table public.psico_permitidos add constraint psico_permitidos_trato check (trato in ('el', 'ella'));
exception when duplicate_object then null; end $$;

-- ========== LAS SESIONES ==========
-- Una sola abierta a la vez. Al terminar, Claude deja el resumen (y actualiza psico_perfil).
create table if not exists public.psico_sesiones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  numero integer not null,
  estado text not null default 'abierta' check (estado in ('abierta', 'resumiendo', 'cerrada')),
  pensando_desde timestamptz,          -- Claude está escribiendo (lo pone y lo quita la función `psicologo`)
  tema text,
  tarea text,                          -- lo que te propuso para la semana (si lo aceptaste)
  resumen jsonb,
  creado_en timestamptz not null default now(),
  cerrada_en timestamptz,
  unique (usuario_id, numero)
);
create index if not exists psico_sesiones_usuario_idx on public.psico_sesiones (usuario_id, numero desc);

create table if not exists public.psico_mensajes (
  id bigint generated always as identity primary key,
  sesion_id uuid not null references public.psico_sesiones(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  de_claude boolean not null default false,
  texto text not null check (char_length(texto) between 1 and 8000),
  creado_en timestamptz not null default now()
);
create index if not exists psico_mensajes_sesion_idx on public.psico_mensajes (sesion_id, id);
create index if not exists psico_mensajes_usuario_idx on public.psico_mensajes (usuario_id, creado_en desc);

-- ========== LO QUE CLAUDE VA ENTENDIENDO DE TI ==========
-- Su formulación del caso (quién eres, lo que te trae, tus patrones, lo que te ayuda…). La reescribe al cerrar cada
-- sesión y la lee al empezar la siguiente: así no empieza de cero. Tú la puedes leer en la app.
create table if not exists public.psico_perfil (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  formulacion jsonb not null,
  actualizado_en timestamptz not null default now()
);

-- ========== QUIÉN LEE ==========
-- Cada uno lee solo lo suyo. Nadie escribe directo: solo con las funciones de abajo (y Claude, con la función).
alter table public.psico_permitidos enable row level security;
alter table public.psico_sesiones   enable row level security;
alter table public.psico_mensajes   enable row level security;
alter table public.psico_perfil     enable row level security;
drop policy if exists "psico_permitidos: el mío" on public.psico_permitidos;
create policy "psico_permitidos: el mío" on public.psico_permitidos for select using (usuario_id = auth.uid());
drop policy if exists "psico_sesiones: las mías" on public.psico_sesiones;
create policy "psico_sesiones: las mías" on public.psico_sesiones for select using (usuario_id = auth.uid());
drop policy if exists "psico_mensajes: los míos" on public.psico_mensajes;
create policy "psico_mensajes: los míos" on public.psico_mensajes for select using (usuario_id = auth.uid());
drop policy if exists "psico_perfil: el mío" on public.psico_perfil;
create policy "psico_perfil: el mío" on public.psico_perfil for select using (usuario_id = auth.uid());
-- Permisos explícitos (sin depender de lo que el proyecto dé por defecto a las tablas nuevas)
revoke all on public.psico_permitidos, public.psico_sesiones, public.psico_mensajes, public.psico_perfil from anon, authenticated;
grant select on public.psico_permitidos, public.psico_sesiones, public.psico_mensajes, public.psico_perfil to authenticated;
grant all on public.psico_permitidos, public.psico_sesiones, public.psico_mensajes, public.psico_perfil to service_role;

-- ========== LO QUE HACE LA APP ==========
create or replace function public.psico_puedo() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.psico_permitidos where usuario_id = auth.uid());
$$;

-- Empezar: si ya hay una abierta, vuelves a esa
create or replace function public.psico_abrir() returns public.psico_sesiones
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  s public.psico_sesiones;
begin
  if not public.psico_puedo() then return null; end if;
  perform pg_advisory_xact_lock(hashtext('nosotros:psico:' || yo));
  select * into s from public.psico_sesiones where usuario_id = yo and estado <> 'cerrada' order by creado_en desc limit 1;
  if found then return s; end if;
  insert into public.psico_sesiones (usuario_id, numero)
  values (yo, coalesce((select max(numero) from public.psico_sesiones where usuario_id = yo), 0) + 1)
  returning * into s;
  return s;
end;
$$;

create or replace function public.psico_escribir(p_sesion uuid, p_texto text) returns public.psico_mensajes
language plpgsql security definer set search_path = public as $$
declare
  s public.psico_sesiones;
  m public.psico_mensajes;
  t text := btrim(coalesce(p_texto, ''));
begin
  if t = '' or not public.psico_puedo() then return null; end if;
  select * into s from public.psico_sesiones where id = p_sesion and usuario_id = auth.uid();
  if not found or s.estado <> 'abierta' then return null; end if;
  insert into public.psico_mensajes (sesion_id, usuario_id, de_claude, texto)
  values (s.id, s.usuario_id, false, left(t, 6000))
  returning * into m;
  return m;
end;
$$;

-- Descartar una sesión abierta en la que todavía no escribiste nada
create or replace function public.psico_descartar(p_sesion uuid) returns boolean
language sql security definer set search_path = public as $$
  with b as (
    delete from public.psico_sesiones s
     where s.id = p_sesion and s.usuario_id = auth.uid() and s.estado = 'abierta'
       and not exists (select 1 from public.psico_mensajes m where m.sesion_id = s.id and not m.de_claude)
    returning 1)
  select exists (select 1 from b);
$$;

-- Borrar todo tu espacio (sesiones, mensajes, lo que Claude entendió de ti y tus herramientas: diario, revisiones,
-- plan de seguridad y recordatorio). No se puede deshacer.
create or replace function public.psico_borrar_todo() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then return 0; end if;
  delete from public.psico_sesiones where usuario_id = auth.uid();
  get diagnostics n = row_count;
  delete from public.psico_perfil where usuario_id = auth.uid();
  delete from public.psico_diario where usuario_id = auth.uid();
  delete from public.psico_cuestionarios where usuario_id = auth.uid();
  delete from public.psico_plan where usuario_id = auth.uid();
  delete from public.psico_recordatorio where usuario_id = auth.uid();
  return n;
end;
$$;

revoke all on function public.psico_puedo() from public, anon;
revoke all on function public.psico_abrir() from public, anon;
revoke all on function public.psico_escribir(uuid, text) from public, anon;
revoke all on function public.psico_descartar(uuid) from public, anon;
revoke all on function public.psico_borrar_todo() from public, anon;
grant execute on function public.psico_puedo() to authenticated;
grant execute on function public.psico_abrir() to authenticated;
grant execute on function public.psico_escribir(uuid, text) to authenticated;
grant execute on function public.psico_descartar(uuid) to authenticated;
grant execute on function public.psico_borrar_todo() to authenticated;

-- ========== SOLO PARA LA FUNCIÓN `psicologo` (service role) ==========
-- Claude contesta de a una llamada por vez: la que toma el turno escribe "pensando" y lo suelta al terminar.
-- Un turno colgado (más de 2 minutos) se puede volver a tomar.
create or replace function public.psico_tomar_turno(p_sesion uuid) returns boolean
language sql security definer set search_path = public as $$
  with t as (
    update public.psico_sesiones set pensando_desde = now()
     where id = p_sesion and estado = 'abierta'
       and (pensando_desde is null or pensando_desde < now() - interval '2 minutes')
    returning 1)
  select exists (select 1 from t);
$$;
create or replace function public.psico_soltar_turno(p_sesion uuid) returns void
language sql security definer set search_path = public as $$
  update public.psico_sesiones set pensando_desde = null where id = p_sesion and estado = 'abierta';
$$;
-- Terminar: pasa a "resumiendo" (ya no se escribe) mientras Claude escribe el resumen. Un cierre colgado se reintenta.
create or replace function public.psico_empezar_cierre(p_sesion uuid) returns boolean
language sql security definer set search_path = public as $$
  with t as (
    update public.psico_sesiones set estado = 'resumiendo', pensando_desde = now()
     where id = p_sesion
       and (estado = 'abierta' or (estado = 'resumiendo' and pensando_desde < now() - interval '3 minutes'))
    returning 1)
  select exists (select 1 from t);
$$;
revoke all on function public.psico_tomar_turno(uuid) from public, anon, authenticated;
revoke all on function public.psico_soltar_turno(uuid) from public, anon, authenticated;
revoke all on function public.psico_empezar_cierre(uuid) from public, anon, authenticated;
grant execute on function public.psico_tomar_turno(uuid) to service_role;
grant execute on function public.psico_soltar_turno(uuid) to service_role;
grant execute on function public.psico_empezar_cierre(uuid) to service_role;

-- ========== HERRAMIENTAS ENTRE SESIONES ==========
-- Lo que se usa entre una sesión y otra: cómo estás cada día, la revisión de cada dos semanas (cuestionarios), tu plan
-- de seguridad, cómo te fue con la tarea y un recordatorio si lo quieres. Igual que todo lo de arriba: lo lee solo la
-- persona dueña (y la función `psicologo`, para que Claude sepa cómo has estado). Nada escribe en `eventos`.

-- ¿Cómo estás hoy? Uno por día (se puede corregir, y anotar hasta una semana atrás si se te olvidó)
create table if not exists public.psico_diario (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  dia date not null,
  animo smallint not null check (animo between 0 and 10),
  emociones text[] not null default '{}' check (cardinality(emociones) <= 6),
  nota text check (nota is null or char_length(nota) <= 600),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, dia)
);

-- La revisión de cada dos semanas: PHQ-9 (ánimo), GAD-7 (ansiedad) y WHO-5 (bienestar). Son cuestionarios breves de
-- uso libre que se usan en todo el mundo para seguir el avance; no son un diagnóstico. El puntaje lo calcula la base.
create table if not exists public.psico_cuestionarios (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('phq9', 'gad7', 'who5')),
  respuestas smallint[] not null,
  puntaje smallint not null check (puntaje between 0 and 100),
  creado_en timestamptz not null default now()
);
create index if not exists psico_cuestionarios_usuario_idx on public.psico_cuestionarios (usuario_id, tipo, creado_en desc);

-- Tu plan de seguridad (el de Stanley y Brown): qué hacer si llega un momento muy difícil. Lo escribes tú.
create table if not exists public.psico_plan (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) <= 16000),
  actualizado_en timestamptz not null default now()
);

-- Recordatorio diario (si lo activas): a la hora que elijas, un aviso solo a tus teléfonos, con un texto que no dice de
-- qué se trata. Lo manda la función `recordatorios` (una vez por día, y no si ya anotaste cómo estás hoy).
create table if not exists public.psico_recordatorio (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  hora smallint not null check (hora between 0 and 23),
  ultimo_dia date,                     -- el último día (en tu hora) en que salió
  creado_en timestamptz not null default now()
);

-- Cómo te fue con la tarea de la semana (la marca la persona en la tarjeta)
alter table public.psico_sesiones add column if not exists tarea_estado text;
alter table public.psico_sesiones add column if not exists tarea_marcada_en timestamptz;
do $$ begin
  alter table public.psico_sesiones add constraint psico_sesiones_tarea_estado check (tarea_estado in ('hecha', 'a_medias', 'pendiente'));
exception when duplicate_object then null; end $$;

alter table public.psico_diario        enable row level security;
alter table public.psico_cuestionarios enable row level security;
alter table public.psico_plan          enable row level security;
alter table public.psico_recordatorio  enable row level security;
drop policy if exists "psico_diario: el mío" on public.psico_diario;
create policy "psico_diario: el mío" on public.psico_diario for select using (usuario_id = auth.uid());
drop policy if exists "psico_cuestionarios: los míos" on public.psico_cuestionarios;
create policy "psico_cuestionarios: los míos" on public.psico_cuestionarios for select using (usuario_id = auth.uid());
drop policy if exists "psico_plan: el mío" on public.psico_plan;
create policy "psico_plan: el mío" on public.psico_plan for select using (usuario_id = auth.uid());
drop policy if exists "psico_recordatorio: el mío" on public.psico_recordatorio;
create policy "psico_recordatorio: el mío" on public.psico_recordatorio for select using (usuario_id = auth.uid());
revoke all on public.psico_diario, public.psico_cuestionarios, public.psico_plan, public.psico_recordatorio from anon, authenticated;
grant select on public.psico_diario, public.psico_cuestionarios, public.psico_plan, public.psico_recordatorio to authenticated;
grant all on public.psico_diario, public.psico_cuestionarios, public.psico_plan, public.psico_recordatorio to service_role;

-- Anotar cómo estás (p_dia: el día en tu hora; hasta 7 días atrás). Las emociones, solo de la lista de la app.
create or replace function public.psico_anotar_dia(p_dia date, p_animo integer, p_emociones text[], p_nota text)
returns public.psico_diario
language plpgsql security definer set search_path = public as $$
declare
  d public.psico_diario;
  emo text[];
  n text := nullif(left(btrim(coalesce(p_nota, '')), 600), '');
begin
  if not public.psico_puedo() or p_dia is null or p_animo is null or p_animo not between 0 and 10
     or p_dia not between current_date - 7 and current_date + 1 then return null; end if;
  select coalesce(array_agg(e order by e), '{}') into emo from (
    select distinct e from unnest(coalesce(p_emociones, '{}')) e
     where e = any (array['alegría', 'calma', 'gratitud', 'ilusión', 'cariño', 'orgullo', 'esperanza', 'cansancio',
                          'estrés', 'ansiedad', 'tristeza', 'soledad', 'rabia', 'frustración', 'miedo', 'culpa'])
  ) x;
  if cardinality(emo) > 6 then emo := emo[1:6]; end if;
  insert into public.psico_diario (usuario_id, dia, animo, emociones, nota)
  values (auth.uid(), p_dia, p_animo, emo, n)
  on conflict (usuario_id, dia) do update
    set animo = excluded.animo, emociones = excluded.emociones, nota = excluded.nota, actualizado_en = now()
  returning * into d;
  return d;
end;
$$;

-- Guardar una revisión. Si repites el mismo cuestionario antes de 12 horas, reemplaza al anterior (no se duplica).
create or replace function public.psico_responder_cuestionario(p_tipo text, p_respuestas integer[])
returns public.psico_cuestionarios
language plpgsql security definer set search_path = public as $$
declare
  c public.psico_cuestionarios;
  largo integer := case p_tipo when 'phq9' then 9 when 'gad7' then 7 when 'who5' then 5 end;
  tope integer := case p_tipo when 'who5' then 5 else 3 end;
  total integer;
begin
  if not public.psico_puedo() or largo is null or p_respuestas is null or cardinality(p_respuestas) <> largo
     or exists (select 1 from unnest(p_respuestas) r where r is null or r not between 0 and tope) then return null; end if;
  select sum(r) into total from unnest(p_respuestas) r;
  if p_tipo = 'who5' then total := total * 4; end if; -- el WHO-5 se lee de 0 a 100
  update public.psico_cuestionarios set respuestas = p_respuestas::smallint[], puntaje = total, creado_en = now()
   where id = (select id from public.psico_cuestionarios
                where usuario_id = auth.uid() and tipo = p_tipo and creado_en > now() - interval '12 hours'
                order by creado_en desc limit 1)
  returning * into c;
  if found then return c; end if;
  insert into public.psico_cuestionarios (usuario_id, tipo, respuestas, puntaje)
  values (auth.uid(), p_tipo, p_respuestas::smallint[], total)
  returning * into c;
  return c;
end;
$$;

-- Guardar tu plan de seguridad: solo las partes conocidas, cada una hasta 1500 letras. Si queda vacío, se borra.
create or replace function public.psico_guardar_plan(p_plan jsonb) returns public.psico_plan
language plpgsql security definer set search_path = public as $$
declare
  limpio jsonb := '{}'::jsonb;
  k text;
  v text;
  p public.psico_plan;
begin
  if not public.psico_puedo() or p_plan is null or jsonb_typeof(p_plan) <> 'object' then return null; end if;
  foreach k in array array['senales', 'calmarme', 'distraerme', 'pedir_ayuda', 'profesionales', 'entorno', 'razones'] loop
    v := nullif(left(btrim(coalesce(p_plan ->> k, '')), 1500), '');
    if v is not null then limpio := limpio || jsonb_build_object(k, v); end if;
  end loop;
  if limpio = '{}'::jsonb then
    delete from public.psico_plan where usuario_id = auth.uid();
    return null;
  end if;
  insert into public.psico_plan (usuario_id, plan) values (auth.uid(), limpio)
  on conflict (usuario_id) do update set plan = excluded.plan, actualizado_en = now()
  returning * into p;
  return p;
end;
$$;

-- Cómo te fue con la tarea de una sesión tuya ya cerrada (null = desmarcar)
create or replace function public.psico_marcar_tarea(p_sesion uuid, p_estado text) returns public.psico_sesiones
language plpgsql security definer set search_path = public as $$
declare s public.psico_sesiones;
begin
  if not public.psico_puedo() or (p_estado is not null and p_estado not in ('hecha', 'a_medias', 'pendiente')) then return null; end if;
  update public.psico_sesiones
     set tarea_estado = p_estado, tarea_marcada_en = case when p_estado is null then null else now() end
   where id = p_sesion and usuario_id = auth.uid() and estado = 'cerrada' and tarea is not null
  returning * into s;
  return s;
end;
$$;

-- Activar el recordatorio a una hora (0 a 23, en tu hora) o apagarlo (null)
create or replace function public.psico_poner_recordatorio(p_hora integer) returns public.psico_recordatorio
language plpgsql security definer set search_path = public as $$
declare r public.psico_recordatorio;
begin
  if not public.psico_puedo() then return null; end if;
  if p_hora is null then
    delete from public.psico_recordatorio where usuario_id = auth.uid();
    return null;
  end if;
  if p_hora not between 0 and 23 then return null; end if;
  insert into public.psico_recordatorio (usuario_id, hora) values (auth.uid(), p_hora)
  on conflict (usuario_id) do update set hora = excluded.hora
  returning * into r;
  return r;
end;
$$;

revoke all on function public.psico_anotar_dia(date, integer, text[], text) from public, anon;
revoke all on function public.psico_responder_cuestionario(text, integer[]) from public, anon;
revoke all on function public.psico_guardar_plan(jsonb) from public, anon;
revoke all on function public.psico_marcar_tarea(uuid, text) from public, anon;
revoke all on function public.psico_poner_recordatorio(integer) from public, anon;
grant execute on function public.psico_anotar_dia(date, integer, text[], text) to authenticated;
grant execute on function public.psico_responder_cuestionario(text, integer[]) to authenticated;
grant execute on function public.psico_guardar_plan(jsonb) to authenticated;
grant execute on function public.psico_marcar_tarea(uuid, text) to authenticated;
grant execute on function public.psico_poner_recordatorio(integer) to authenticated;

-- ========== QUIÉN LO TIENE: FERNANDO Y MARTINA ==========
-- (Las cuentas de Nosotros son usuario@nosotros.invalid.) Para dárselo a alguien más, otra fila igual con su usuario.
insert into public.psico_permitidos (usuario_id, trato)
select u.id, x.trato from auth.users u
join (values ('fernando@nosotros.invalid', 'el'), ('martina@nosotros.invalid', 'ella')) as x(email, trato) on u.email = x.email
on conflict (usuario_id) do update set trato = excluded.trato;
