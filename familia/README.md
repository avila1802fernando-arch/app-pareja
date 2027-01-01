# Recreo · juegos en familia y con amigos

App aparte (no se publica junto con la otra) para que **Eli**, **Maritza**, **Max** y **cualquier persona con el link** jueguen los cuatro juegos sin nada romántico, con un ranking donde salen también Fernando y Martina. El plan completo, con las decisiones, está en `docs/plan-familia.md`; la maqueta, en `docs/recreo-maqueta.html`.

- **Juegos**: Lluvia de estrellas, Avioncito de papel, Memoria del Ecuador y Fusión de frutas. Tienen las mismas reglas de puntaje que los de la otra app, así que los récords se pueden comparar.
- **Juegos en vivo, para dos a la vez**: UNO y Batalla naval, cada uno en su teléfono. Se reta a cualquiera de la familia («¿Con quién juegas?»); Fernando y Martina también los juegan con la familia desde la otra app, donde salen en «Otros». Estos dos no mandan notificaciones: el aviso va por WhatsApp. Son las mismas pantallas de la otra app (`batalla.js`, `uno.js`, sus motores y sus estilos, y `vivo-canal.js`, el canal de tiempo real que se vuelve a abrir solo si se cae): se cambian en `public/juegos/` y se copian aquí tal cual (la revisión avisa si quedaron distintos). Si el tiempo real se corta, con la partida abierta cada teléfono le pregunta a la base cada 5 s, así el turno igual llega.
- **Monopolio en vivo**: el de siempre, con las reglas tradicionales, en una mesa de 2 a 6 (la compu llena los puestos que falten). Se juega entre los de la familia y con Fernando y Martina (caben los cinco en la misma mesa, cada uno desde su app), y la partida queda guardada para seguirla otro día. También son los mismos archivos de la otra app (`monopolio.js`, la mesa; `monopolio-tablero.js`, el tablero; `monopolio-motor.js`, todas las reglas), con los nombres tradicionales en las casillas. Los dados y las cartas los saca la función `monopolio`, que usa una copia exacta de `monopolio-motor.js` (la revisión avisa si quedó distinta). Tiene reacciones (emojis, frases y cosas para lanzar) y micrófono para hablar en la mesa (`vivo-voz.js`, de teléfono a teléfono, no se graba).
- **Avísame cuando me toque** 🔔: el Monopolio manda una notificación al teléfono cuando te toca, hay una subasta, debes plata, te ofrecen un trato, te invitan o termina. Se activa en la mesa o en «Yo»; en el iPhone, con el Recreo puesto en la pantalla de inicio. Los teléfonos quedan en `familia_push`, las manda la función `monopolio` con las mismas claves de la otra app (`VAPID_*`; la pública va en `config.js`), y a quien ya las recibe en Nosotros le llega solo ahí.
- **Salir de una partida**: en los tres juegos en vivo, «Salir» deja elegir entre seguir después, jugar otra sin perder esta, rendirse o retirarse, y cancelarla para todos (no gana nadie). En el Monopolio, con más de dos personas solo la cancela quien armó la mesa. La hoja es `vivo-salir.js`, también compartida.
- **Base**: el mismo proyecto de Supabase, con tablas propias (`supabase/familia.sql`). Las cuentas del Recreo no pueden leer nada de la otra app. Las partidas en vivo van en las tablas de esos juegos (`supabase/batalla.sql`, `supabase/uno.sql` y `supabase/monopolio.sql`), marcadas como de familia: solo las ven quienes juegan.
- **Cuentas**: desde el 2026-12-31 cualquiera con el link se crea la suya con «Crear mi cuenta» (usuario y contraseña, sin correo); por dentro es `usuario@familia.invalid` y la crea la función `familia-cuenta`. Eli, Maritza y Max tienen además su tarjeta en «Soy de la familia de Fernando», y quien ya entró en un teléfono sale primero en la portada de ese teléfono. Fernando y Martina pueden entrar con su cuenta de siempre («Ya tengo cuenta»). Dos personas no pueden llamarse igual. Todos se ven entre todos: nombre, personaje y puntajes, y se pueden retar; en la otra app salen en «Otros».
- **Límites**: 300 cuentas en total y 30 nuevas por hora (`MAX_CUENTAS` y `CUENTAS_POR_HORA` en los secretos de Supabase). Para dejar de recibir gente nueva, el secreto `RECREO_CERRADO` en `1`: solo pasan los de `FAMILIA_PERMITIDOS`.
- **Costo**: cero.

## Probar en el computador (sin tocar la base real)

Servidor `recreo` de `.claude/launch.json` (puerto 3020), y abrir:

- `http://localhost:3020/#prueba` → la portada: crearse la cuenta o entrar (todo simulado).
- `http://localhost:3020/#prueba=maritza` → directo como Maritza.
- `http://localhost:3020/#prueba=eli-nuevo` → para ver «Elige tu personaje».
- Los juegos en vivo: `#prueba=eli` en una pestaña y `#prueba=maritza` (o `#prueba=max`, `#prueba=fernando`, `#prueba=martina`) en otra; la partida pasa de una pestaña a la otra.

En modo prueba no se crea el cliente de Supabase: nada sale hacia la base.

Revisiones automáticas, desde la raíz del repo:

```bash
node familia/herramientas/paridad.mjs
```

```bash
cd supabase/pruebas && npm install --no-package-lock && node familia.mjs
```

```bash
cd supabase/pruebas && npm run test:batalla && npm run test:uno && npm run test:monopolio
```

La primera revisa que los juegos tengan el mismo puntaje que los originales, que no haya nada romántico, que la otra app siga intacta, que los juegos en vivo sean los mismos archivos en las dos apps y que nada use algo que el navegador viejo del teléfono de Eli no entienda. La segunda prueba el SQL del Recreo en un Postgres local, y la tercera el de los juegos en vivo, también las partidas de familia.

## Publicar (con permiso de Fernando)

Desde la raíz del proyecto, en este orden:

```bash
npx supabase db query --linked --project-ref lrsrmblmqvkpltajegqw -f supabase/familia.sql
```

```bash
npx supabase secrets set --env-file .env --project-ref lrsrmblmqvkpltajegqw
```

```bash
npx supabase functions deploy familia-cuenta --project-ref lrsrmblmqvkpltajegqw --no-verify-jwt --use-api
```

Para los juegos en vivo (después de `familia.sql`; se pueden repetir):

```bash
npx supabase db query --linked --project-ref lrsrmblmqvkpltajegqw -f supabase/batalla.sql
```

```bash
npx supabase db query --linked --project-ref lrsrmblmqvkpltajegqw -f supabase/uno.sql
```

El Monopolio, además de su SQL, tiene una función:

```bash
npx supabase db query --linked --project-ref lrsrmblmqvkpltajegqw -f supabase/monopolio.sql
```

```bash
npx supabase functions deploy monopolio --project-ref lrsrmblmqvkpltajegqw --no-verify-jwt --use-api
```

Y desde `familia/` (proyecto de Vercel nuevo):

```bash
npx vercel link --yes --project recreo-familia
```

```bash
npx vercel deploy --prod --yes
```

Dirección publicada: **https://recreo-familia.vercel.app** (proyecto `recreo-familia` en Vercel, desde el 2026-10-24). Para volver a publicar después de un cambio, basta el último comando desde `familia/`.

## Si alguien olvida su contraseña

Supabase → SQL Editor (cambiar el usuario y la clave nueva):

```sql
update auth.users set encrypted_password = extensions.crypt('ClaveNueva123', extensions.gen_salt('bf', 10)), updated_at = now()
 where email = 'maritza@familia.invalid';
```

## Sacar a alguien

Supabase → SQL Editor. La persona deja de verse y ya no puede entrar; sus partidas quedan guardadas (con `false` vuelve):

```sql
update public.familia_miembros set oculto = true where nombre = 'El nombre que se ve';
```

Borrar la cuenta (Authentication → Users) borra todo lo suyo del Recreo.

## Íconos

```bash
python familia/herramientas/iconos.py
```
