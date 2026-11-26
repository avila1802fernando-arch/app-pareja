-- La hora exacta en que se ven · la cuenta regresiva al segundo del Inicio
-- Agrega a eventos_cal la marca de que la hora de `inicio` es la exacta (también está en schema.sql). No cambia ningún
-- evento: todos quedan como estaban, contando días, hasta que alguien ponga la hora desde la app.
-- Pegar en Supabase → SQL Editor → Run (o con la CLI: npx supabase db query --linked -f supabase/hora-exacta.sql).
-- Se puede volver a ejecutar: no hace nada si ya está. Mientras no se corra, la app sigue contando días.
alter table public.eventos_cal add column if not exists hora_exacta boolean not null default false;
notify pgrst, 'reload schema';
