-- Termómetro de la relación 🌡️ · cada dos semanas, cada uno responde cuatro preguntas sobre cómo siente la relación
-- (el CSI-4 de Funk y Rogge, una escala breve de satisfacción de pareja de uso libre: va de 0 a 21, y menos de 13,5
-- indica que la relación está costando). Así ven su avance y Claude, el moderador de sus sesiones, lo tiene en cuenta.
-- Lo ven los dos: tu respuesta la ves tú, tu pareja (cuando ya respondió alguna vez, para no influirse) y Claude.
-- No sale ningún aviso: no escribe en `eventos`. El Claude personal de «Tu espacio» no lo usa.
-- public/sesion.js es la otra mitad (en la tarjeta de las sesiones de pareja).
-- Pegar completo en Supabase → SQL Editor → Run (o con la CLI: npx supabase db query --remote=<ref> -f supabase/termometro.sql).
-- Se puede volver a ejecutar: no borra datos.

create table if not exists public.termometro (
  id bigint generated always as identity primary key,
  pareja_id uuid not null references public.parejas(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  respuestas smallint[] not null check (cardinality(respuestas) = 4),
  puntaje smallint not null check (puntaje between 0 and 21),
  creado_en timestamptz not null default now()
);
create index if not exists termometro_pareja_idx on public.termometro (pareja_id, creado_en desc);

-- ¿Ya respondí alguna vez? (si no, todavía no veo lo de mi pareja: así la primera respuesta es solo mía)
create or replace function public.termometro_ya_respondi() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.termometro where usuario_id = auth.uid());
$$;
revoke all on function public.termometro_ya_respondi() from public, anon;
grant execute on function public.termometro_ya_respondi() to authenticated;

alter table public.termometro enable row level security;
drop policy if exists "termometro: leer" on public.termometro;
create policy "termometro: leer" on public.termometro for select
  using (usuario_id = auth.uid() or (public.es_mi_pareja(pareja_id) and public.termometro_ya_respondi()));
revoke all on public.termometro from anon, authenticated;
grant select on public.termometro to authenticated;
grant all on public.termometro to service_role;

-- Responder: [feliz 0-6, cálida 0-5, gratificante 0-5, satisfecho 0-5]. Si respondes otra vez antes de 12 horas,
-- reemplaza a la anterior.
create or replace function public.termometro_responder(p_respuestas integer[]) returns public.termometro
language plpgsql security definer set search_path = public as $$
declare
  p uuid;
  t public.termometro;
begin
  select id into p from public.parejas
   where (usuario_a = auth.uid() or usuario_b = auth.uid()) and usuario_b is not null;
  if p is null or p_respuestas is null or cardinality(p_respuestas) <> 4
     or exists (select 1 from unnest(p_respuestas) r where r is null or r < 0)
     or p_respuestas[1] > 6 or p_respuestas[2] > 5 or p_respuestas[3] > 5 or p_respuestas[4] > 5 then return null; end if;
  update public.termometro
     set respuestas = p_respuestas::smallint[], puntaje = (select sum(r) from unnest(p_respuestas) r), creado_en = now()
   where id = (select id from public.termometro
                where usuario_id = auth.uid() and pareja_id = p and creado_en > now() - interval '12 hours'
                order by creado_en desc limit 1)
  returning * into t;
  if found then return t; end if;
  insert into public.termometro (pareja_id, usuario_id, respuestas, puntaje)
  values (p, auth.uid(), p_respuestas::smallint[], (select sum(r) from unnest(p_respuestas) r))
  returning * into t;
  return t;
end;
$$;
revoke all on function public.termometro_responder(integer[]) from public, anon;
grant execute on function public.termometro_responder(integer[]) to authenticated;
