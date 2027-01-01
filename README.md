# Nosotros ❤️

App de pareja a distancia. Funciona en Android (Chrome) y en iPhone (iOS 16.4 o superior, instalada en pantalla de inicio), con notificaciones aunque el teléfono esté bloqueado.

Costo: **US$0**. Supabase (base de datos, login, funciones) y Vercel (hosting) en sus planes gratuitos, sin tarjeta.

## Qué hace

- **Inicio**
  - Cada vez que uno entra, el otro recibe "te extraño".
  - **Relojes**: la hora de cada uno, con la diferencia. Se calcula sola con la zona horaria de cada perfil: Ecuador está siempre en UTC−5 y Chile en UTC−3 con su horario de verano (septiembre–abril) o UTC−4 el resto del año, así que se ve "+2 h" o "+1 h".
  - **Cuenta regresiva**: el corazón muestra los días que faltan para el próximo *viaje* o *cita* del calendario, con una barra de cuánto de la espera ya pasó. Con **la hora exacta** (el botón de debajo, o la casilla del evento en el calendario) sale además una cuenta en vivo con días, horas, minutos y segundos, hasta el mismo instante para los dos: se escribe en la hora de uno de los dos lugares, se guarda como instante (`timestamptz`) y cada uno ve la suya, con el horario de verano de Chile ya contado. Si uno la cambia, al otro le cambia al instante; al llegar a cero lo celebra y, si el viaje se atrasa, se cambia la hora y sigue contando. El temporizador es uno solo y corre únicamente mientras la cuenta está en pantalla. En el **último mes** la barra se vuelve un camino en arco: el puntito de cada uno (rosa uno, turquesa el otro) se acerca un poco cada día al corazón del medio. En la **última semana** aparece el dorado: el corazón grande brilla en oro y sale un calendario de papel con los días tachados a mano, hoy encerrado en un círculo y el día en que se ven como corazón. Todo se pinta junto con la cuenta, sin temporizadores propios, y sin animaciones si el teléfono pide menos movimiento. Desde la **Nochebuena de 2026** (`EMPIEZA`, en `guirnalda.js`; para viajes mucho más lejanos, desde 100 días antes) el corazón se rodea de una guirnalda (`public/guirnalda.js` y `guirnalda.css`) que florece un poco más cada día, en vez de la barra: una flor por día, rosas de Ecuador por un lado y copihues de Chile por el otro, hasta juntarse arriba en un girasol que se abre el día en que se ven. Las flores de un 5 o un 8 son distintas (rosa dorada, copihue blanco), el corazón se va dorando de a poco, en el último mes se prende una luz por día y en la última semana el girasol se va abriendo. La primera vez que se abre la app cada día, la guirnalda crece desde el lazo y al final se abre la flor de hoy. La cuenta al segundo también cambia de diseño por etapas (`public/cuenta.js` y `cuenta.css`): una carta con estampillas y el matasellos de la fecha (más de 60 días), un pasaje con el avioncito que avanza (60 a 31), el tablero del aeropuerto con números que giran y una luz más por día (30 a 15), un cielo que aclara cada hora sobre los Andes (14 a 1) y, el último día, el sol; en la última hora quedan minutos y segundos, y en el último minuto, solo los segundos. Los últimos diez días tienen, además, una frase distinta cada uno. Los dos ven la misma.
  - **La fiesta de las últimas 24 horas**: cuando falta un día justo para un *viaje* (o un encuentro que diga «primera vez»), la pantalla se quiebra desde el corazón, explota y queda otra app: una feria de noche con los colores de las dos banderas (`public/fiesta.js` y `fiesta.css`). Dura unos tres segundos y se salta con un toque. Hay un letrero de focos con las horas que quedan (cada hora que pasa se prende uno de los 24 del marco), dos mechas encendidas que se queman desde cada país hacia el corazón, un corazón que late cada vez más rápido y fuegos artificiales más seguidos según se acerca la hora; al tocar el cielo sale uno ahí. Los últimos diez segundos ocupan toda la pantalla y, en cero, el letrero dice «JUNTOS». Sigue hasta 12 horas después. Explota una vez por teléfono (en `localStorage`, `fiesta-vista`), solo cuando se está viendo el Inicio; el botón «Que explote otra vez» la repite. Sin la hora exacta empieza la víspera y dice «MAÑANA» y «HOY». Con «menos movimiento» cambia directo, sin explosión. Para verla antes: `/?ensayo=24` (horas), `/?ensayo=30m` o `/?ensayo=20s`; solo cambia en ese teléfono y no guarda nada.
  - **Cuánto llevamos**: debajo de la cuenta, dos matasellos unidos por las ondas del correo: los meses desde que se conocieron y los meses de novios (las fechas se cambian en Ajustes). Los meses van por calendario (del 5 al 5, del 8 al 8; en un mes sin ese día, el último), y el anillo de puntitos son los días de ese mes, que se llena hasta el próximo. El día es el mismo en los dos teléfonos: el de la pregunta del día, que cambia a medianoche de quien vive más al oeste (Ecuador); así el 5 y el 8 empiezan a la vez para los dos (en Chile a las 2:00, o a la 1:00 en invierno) y nadie ve un número distinto. Ese día el matasellos se estampa en dorado («¡Hoy cumplimos 7 meses de conocernos!»), una sola vez y cuando de verdad está en pantalla (no detrás del saludo del día); con menos movimiento queda puesto, sin animación. Abajo dice cuánto falta para el próximo.
  - **Estoy libre para hablar**: el otro lo ve en vivo y recibe una push; si los dos están libres, aparece "¡Los dos están libres!". Se apaga sola a las 2 horas.
  - **Señales**: abrazo 🤗, beso 😘, pienso en ti 💭, buenos días ☀️ y buenas noches 🌙. Llegan como push con vibración y, con la app abierta, llueven emojis por la pantalla.
  - **Ánimo**: cada uno comparte cómo se siente (y una nota corta); si es triste o con estrés, la push le sugiere al otro mandar un abrazo.
  - **Fotos de perfil** de los dos y **momentos 📸**: una foto del día con un texto, que le aparece al otro en el Inicio. Las fotos van a un bucket **privado** de Supabase Storage: solo las ve la pareja (no están en el código ni en GitHub).
  - **Dibujos ✏️**: un lienzo para dibujarle algo al otro con el dedo. Pinceles (lápiz, marcador, spray y neón), borrador, línea y formas (cuadrado, círculo, corazón y estrella, con o sin relleno), balde de pintura, stickers y texto con las letras de la app; 23 colores y uno a elección, grosor, opacidad, y deshacer y rehacer (hasta 50 pasos). El fondo puede ser un color, un papel (cuadros, rayas, puntos o corazones) o una foto, y se cambia cuando quieras sin tocar lo dibujado. Llega como un momento más (la imagen con su fondo, así que del otro lado se ve igual) y también se puede guardar en el teléfono. Si se cierra sin enviar, el dibujo sigue ahí al volver a abrirlo (`public/dibujo.js`).
  - **Distancia 📍**: "N km nos separan", con la ubicación de cada uno redondeada a ~10 km (se activa en Ajustes).
  - **Días especiales**: el día del mes en que se conocieron y en que se hicieron novios se celebran en el Inicio, se marcan en el calendario y les llega un aviso a los dos a las 9:00.
  - **Dormir juntos 🌙**: "Me voy a dormir" le avisa al otro; si los dos están acostados se ve su nochecita (los dos tapaditos, cuánto llevan y la hora de cada uno). "Buenos días ☀️" cierra la noche y se puede contar qué se soñó. Cuenta las noches que durmieron juntos y la racha (`public/noche.js`).
  - **Concentrarnos juntos ⏳**: un rato de estudio o trabajo a la par. Uno propone (minutos, rondas, descanso y en qué va a trabajar), el otro dice «¡Vamos!» y corre el mismo reloj en los dos teléfonos, con cuenta regresiva, dos velitas que se consumen, pausa y «+5 min» para los dos, campanitas y la pantalla encendida. Suma los minutos de foco de la semana (`public/focus.js`, tabla `focos`).
- **Juntos**
  - **Sesión de pareja 💬**: un rato para hablar de ustedes con **Claude** como especialista en parejas (trabaja con el método Gottman, la terapia focalizada en las emociones, el diálogo Imago y la comunicación no violenta; no es un psicólogo con licencia). Cada uno escribe desde su teléfono y Claude contesta en la misma conversación: un tema por vez, turnos para escucharse, el ciclo que se les repite y lo que hay debajo de cada reclamo, sin tomar partido. Se ve cuando el otro está adentro y cuando está escribiendo, y en lo que escribes aparece ✓ (enviado) y ✓✓ en turquesa cuando el otro ya lo vio. Con el **micrófono** se dicta en vez de escribir (lo hace el reconocimiento de voz del teléfono; si el teléfono no lo permite, queda el micrófono del teclado). Al tocar «Terminar», Claude escribe un **resumen** (cómo llegaron, lo que siente y necesita cada uno, el ciclo que se les repite, lo que hacen bien juntos, su acuerdo y un ejercicio para la semana) que queda guardado para los dos y que Claude vuelve a leer en la sesión siguiente. El ejercicio y el acuerdo de la semana quedan en una notita en Juntos. Necesita una llave de Anthropic (paso 8) y tiene un costo pequeño (`public/sesion.js`, función `sesion`).
  - **Pregunta del día**: la misma para los dos. La respuesta del otro solo se puede leer después de responder. Racha 🔥 de días seguidos e historial.
  - **Cartas**: para leer con calma, en papel y con letra manuscrita. Se pueden **sellar hasta una fecha** (el aniversario, el día del viaje…): hasta entonces solo se ve de quién es y cuándo se abre, y llega un aviso cuando ya se puede abrir.
  - **Cuando nos veamos**: lista compartida de cosas para hacer juntos, para ir tachando.
  - **Nuestro girasol 🌻**: una planta que riegan los dos (una vez por día cada uno) y crece por etapas hasta florecer; si siguen regando, se vuelve un ramo.
  - **Frasco de razones 🫙**: "te quiero porque…". El otro no puede leerlas hasta sacarlas del frasco (lo asegura la base de datos).
  - **Vales de amor 🎟️**: "un abrazo de 10 minutos", "tú eliges la película"… para canjear cuando se vean; a quien lo regaló le llega un aviso al canjearlo.
  - **Nuestros momentos**: el álbum con las fotos del día de los dos.
- **Juegos** 🎮 · Cuatro minijuegos para jugar cada uno en su teléfono, con el **récord de cada uno** en cada juego y la corona 👑 para quien va ganando, tres juegos en vivo y tres juegos para dos, en vivo o por turnos (`public/juegos/`):
  - **Monopolio en vivo** 🎩: el de siempre, con las reglas tradicionales: comprar o subastar, alquileres, monopolios, casas y hoteles (32 y 12; cuando quedan pocas, las últimas se subastan), hipotecas, tratos, suerte y arca comunal, impuestos, dobles y cárcel, hasta que queda una sola persona sin quebrar (o a 40 o 20 rondas, si quieren una más corta). Es una mesa de 2 a 6: con tu pareja, con los del Recreo o todos juntos, y la compu 🤖 llena los puestos que falten. El tablero lleva los nombres tradicionales (Kentucky, Marvin, el Muelle, los cuatro ferrocarriles…), igual en las dos apps. Los dados y las cartas los saca el servidor (la función `monopolio`), así que nadie los puede arreglar. La partida queda guardada: se juega en vivo o cada uno cuando pueda, con aviso 🔔, apuesta y práctica contra la compu.
    - En el centro del tablero hay una **ciudad que crece**: cada propiedad comprada levanta su edificio, con más pisos por cada casa y una torre por el hotel. El cielo pasa de día a noche con las rondas, y al final queda la foto de la ciudad con el podio. En el computador, el tablero ocupa la pantalla.
    - Cuando te toca **suena una campana** 🔔 y vibra el teléfono, aunque la mesa esté cerrada. Con la app cerrada llega una **notificación** (turno, subasta, deuda, trato y final), solo a quien no está mirando la mesa (`supabase/functions/monopolio/avisos.js`). El iPhone no deja vibrar desde una web: ahí vibra solo la notificación.
    - **Reacciones**: emojis, frases y cosas para lanzar a alguien (🍅💐💸). Viaja solo cuál es, nunca un texto libre.
    - **Micrófono** 🎙️ para hablar mientras juegan (`vivo-voz.js`): va directo de un teléfono al otro (WebRTC, sin servidor ni costo) y no se graba; si la red no deja, pasa por el canal de la mesa. Al ir directo, los teléfonos de quienes entran a la voz conocen la dirección de red (IP) de los otros.
  - **UNO en vivo** 🃏: las cartas de siempre. Del mismo color o número, salta, reversa, +2 y +4, y hay que decir "¡UNO!" cuando queda una (si el otro te pilla sin decirlo, robas dos). Gana quien se queda sin cartas y se lleva los puntos de lo que le quedó al otro. Las manos son secretas de verdad: la base baraja, reparte y revisa cada jugada (`supabase/uno.sql`). Con apuesta, aviso 🔔 y práctica contra la compu 🤖.
  - **Batalla naval en vivo** ⚓: cada uno acomoda su flota en secreto y se turnan para disparar (si aciertas, vuelves a disparar). Se puede apostar algo ("Quien pierde canta una canción…"), se ve si el otro tiene la batalla abierta y, si no, se le manda un aviso 🔔. Las flotas son secretas de verdad: los disparos los resuelve la base (`supabase/batalla.sql`). También se puede practicar contra la compu 🤖.
  - **Sintonía** 💞 (a la vez): 7 preguntas con cuatro respuestas. Cada uno elige lo suyo y lo que cree que eligió el otro, y sella su postal; la del otro se ve recién cuando sellaste la tuya (lo cuida la base). Si eligieron lo mismo, cae el matasellos «Misma onda». Al final, el % de sintonía y cuánto adivinó cada uno.
  - **Carta a ciegas** 💌 (por turnos): una carta de 8 líneas, una cada uno, viendo solo las últimas tres palabras de la línea anterior. Las líneas del otro se leen cuando la carta está terminada: se desdobla y queda guardada en «Cartas guardadas».
  - **Constelaciones** ✦ (por turnos): 12 estrellas en una carta celeste. Por turnos, cada uno une dos con su tinta (rosa tú, turquesa el otro) sin cruzar trazos; quien cierra un triángulo vacío se lo queda y vuelve a jugar.
  - Los tres son solo de la pareja (no van al Recreo), se juegan en vivo o cuando cada uno pueda, avisan por push (la invitación, el turno de la carta, el final y «Avisarle») y muestran si el otro tiene el juego abierto (`supabase/duos.sql`).
  - **Salir de una partida** 🚪: en los tres juegos en vivo, «Salir» (arriba de la partida, en el menú del Monopolio y al lado de cada una en la lista) deja elegir: seguir después, jugar otra sin perder esta, rendirse o retirarse, o cancelarla (no gana nadie y no cuenta). A la otra persona le dice quién la canceló. En el Monopolio, si en la mesa hay más de dos personas, cancelarla para todos solo lo puede hacer quien la armó. Se puede tener una partida de UNO y una batalla con cada persona a la vez, y varias mesas de Monopolio.
  - **Con los del Recreo** 🎮: en los tres juegos en vivo, al elegir con quién jugar, debajo de tu pareja salen en **Otros** las personas del Recreo (la app de juegos aparte: Eli, Maritza, Max y quien se haya creado una cuenta con el link). Se juega igual, cada uno desde su app, pero las de UNO y batalla naval no mandan push: el aviso va por WhatsApp (las del Monopolio sí avisan). Solo le aparece a quien también es del Recreo.
  - **Atrapa los corazones**: 90 segundos y 6 niveles tocando corazones (la postal "edición revancha", ahora para los dos). Cada corazón dice algo bonito con el nombre de quien juega.
  - **Vuelo hasta ti**: un corazón con alas vuela los km que los separan (los reales si activaron la ubicación) esquivando nubes de tormenta.
  - **Memoria de nosotros**: cuatro rondas contra el reloj para encontrar parejas (el girasol, las cartas, la misma luna…).
  - **Fusión de corazones**: como el 2048, de «me gustas» hasta «el primer abrazo» 🫂.
  - **Marcador del amor**: cuántos récords tiene cada uno. Si le quitas un récord al otro, le llega un aviso 🏆; al terminar se le puede **retar** 😏.
  - **Premio secreto** 💌: cada uno esconde un mensaje que el otro solo puede leer cuando le quita un récord.
- **Agenda** · El calendario y los horarios, en la misma pestaña (arriba se elige cuál ver).
- **Horarios** · Cuadrícula semanal donde cada uno marca cuándo normalmente puede. Se ven los dos horarios y las **horas en común**, siempre con las dos horas locales.
- **Calendario** · Llamadas, citas, viajes, aniversarios. Vista mes y lista de próximos. Al crear o cambiar algo, el otro recibe una push; **30 minutos antes** les llega un recordatorio a los dos.
- **Ajustes** · Nombre, zona horaria, "juntos desde", notificaciones y cerrar sesión.
- **Campanita 🔔** · Arriba a la derecha, en todas las pestañas. Cada push que manda la app (señales, cartas, calendario, recordatorios…) queda guardada ahí durante 3 meses, aunque se borre del teléfono o ese teléfono no tenga las push activadas. El número son las que todavía no se vieron; tocar una lleva a lo suyo. Las guarda `enviarPush` (`supabase/functions/_shared/push.ts`) en la tabla `notificaciones`, así que hay que volver a publicar `notificar` y `recordatorios`.

## Estilo visual: correo aéreo entre los dos

Para que nada se vea de plantilla, todo sale de la papelería de cartas entre Ecuador y Chile (sección "CORREO AÉREO" al final de `public/styles.css` y tokens al principio):

- **Botones**: tinta sólida con un filete fino adentro y el canto de un sello abajo (`--filete`, `--accent-hondo`); los secundarios con borde punteado de recortable. Nada de píldoras con degradado y brillo.
- **Íconos**: los del sprite de `index.html` (`<svg class="ico"><use href="#i-…"/></svg>`, en JS `iconoSvg("…")`), con el mismo trazo que la barra. Los emojis van en los textos (mensajes, avisos, ideas de vales), no como íconos de botones o listas.
- **Campos**: renglón de carta (línea de tinta abajo; las áreas de texto con renglones).
- **Títulos de sección**: subrayado a mano (`--garabato`); los antetítulos (`.eyebrow`) escritos con Caveat.
- **Detalles**: estampillas perforadas ("nuestro amor en números", íconos de los juegos), cinta adhesiva en las tarjetas destacadas, rayas de correo aéreo en rosa y turquesa (`--aereo`, un color de cada uno) arriba de las ventanas y del marcador, avisos como notita amarilla, boletos de feria en la sala de juegos y un matasellos "Por avión · EC ⇄ CL" en la entrada.

## Estructura

```
public/                 ← la app (HTML, CSS, JS, íconos, service worker)
  config.js             ← TUS claves públicas (editar)
  preguntas.js          ← las preguntas del día (puedes agregar las tuyas)
  guirnalda.js          ← la guirnalda que rodea el corazón y florece hasta el viaje (dibujo; app.js le dice cuántos faltan)
  cuenta.js             ← los diseños de la cuenta al segundo: la carta, el pasaje, el tablero y el cielo
  fiesta.js             ← las últimas 24 horas: la explosión, el letrero de focos, los fuegos y los últimos diez segundos (fiesta.css, todo el diseño)
  juegos/               ← la sala de juegos (sala.js), cada minijuego (corazones, vuelo, memoria, fusion), la batalla naval (batalla.js, batalla-motor.js), el UNO (uno.js, uno-motor.js),
                          el Monopolio (monopolio.js, la mesa; monopolio-tablero.js, el tablero dibujado; y monopolio-motor.js, todas las reglas)
                          y los juegos para dos (duo.js, el marco común con duo.css, y sintonia.js, carta.js y constelacion.js; solo en Nosotros)
                          (la batalla, el UNO y el Monopolio, con sus estilos, son los mismos archivos en familia/juegos/; lo de la pareja va aparte, en vivo-pareja.js;
                          vivo-canal.js, también compartido, es el canal de tiempo real que se vuelve a abrir solo si se cae; index.html lo carga
                          para todos los canales de la app y, cuando uno vuelve, se recarga lo que ese canal muestra)
supabase/schema.sql     ← tablas y seguridad (pegar en el SQL Editor; se puede repetir)
supabase/avisos.sql     ← la base avisa a las funciones: triggers + tarea cada 5 min (editar 2 valores y pegar)
supabase/batalla.sql    ← la batalla naval en vivo: flotas secretas, turnos y avisos (pegar después de avisos.sql y familia.sql)
supabase/uno.sql        ← el UNO en vivo: manos secretas, el mazo, las jugadas y avisos (pegar después de avisos.sql y familia.sql)
supabase/monopolio.sql  ← el Monopolio en vivo: las partidas, quién se sienta con quién, los mazos secretos y avisos (pegar después de avisos.sql y familia.sql)
supabase/duos.sql       ← los juegos para dos (Sintonía, Carta a ciegas y Constelaciones): partidas, jugadas secretas hasta su momento y avisos (después de avisos.sql)
supabase/hora-exacta.sql ← la cuenta regresiva al segundo: la marca de hora exacta en eventos_cal (ya viene en schema.sql; se puede repetir)
supabase/psicologo.sql  ← Tu espacio: el psicólogo personal, privado, y sus herramientas (solo psico_permitidos; se puede repetir)
supabase/termometro.sql ← el termómetro de la relación (cuatro preguntas cada dos semanas; se puede repetir)
supabase/functions/
  _shared/push.ts       ← código común para enviar push
  notificar/index.ts    ← push por "te extraño", señales, ánimo, cartas, pregunta del día, calendario y sesiones
  recordatorios/index.ts← recordatorios 30 min antes, cartas que ya se pueden abrir, apaga "estoy libre" vencidos y el recordatorio de Tu espacio
  sesion/index.ts       ← Claude modera las sesiones de pareja (instrucciones.ts: cómo modera y el formato del resumen)
  psicologo/index.ts    ← Claude como psicólogo personal (instrucciones.ts: cómo trabaja, la seguridad y lo que guarda al cerrar)
  monopolio/index.ts    ← la mesa del Monopolio (mesa.js): dados, cartas y la compu; motor.js es una copia exacta de public/juegos/monopolio-motor.js
public/vercel.json     ← encabezados para Vercel (va dentro de public: ahí lo lee)
```

---

## Paso 1 · Cuentas (10 min)

Crea cuenta, con el mismo correo, en:
- https://github.com
- https://supabase.com  (elige "Sign in with GitHub")
- https://vercel.com    (elige "Continue with GitHub")

Sube esta carpeta a un repositorio nuevo en GitHub llamado `nosotros` (puede ser privado). Desde tu PC con Windows:

```bash
git init
git add .
git commit -m "Nosotros"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/nosotros.git
git push -u origin main
```

## Paso 2 · Supabase: proyecto y base de datos (10 min)

1. En Supabase → **New project**. Nombre `nosotros`, región **South America (São Paulo)**. Guarda la contraseña de la base de datos aunque no la vas a usar.
2. Cuando termine de crearse: menú **SQL Editor** → **New query** → pega todo el contenido de `supabase/schema.sql` → **Run**. Debe decir "Success". (Puedes volver a correrlo cuando el archivo cambie: no borra nada.)
3. Menú **Project Settings → API**. Copia:
   - **Project URL** → en `public/config.js`, campo `SUPABASE_URL`
   - **anon public** key → campo `SUPABASE_ANON_KEY`
4. Menú **Authentication → Sign In / Providers**: deja activo **Email** (por dentro las cuentas usan un correo interno). *Confirm email* da igual: la función `cuenta` crea las cuentas ya confirmadas. Recomendado: **desactiva "Allow new users to sign up"**, así nadie puede registrarse por fuera de la app (la función `cuenta` sí puede, y tiene un tope de 6 cuentas).

> **Usuario y contraseña, sin correo.** Supabase exige un email, así que cada cuenta usa uno interno `usuario@nosotros.invalid`. El dominio `.invalid` no existe: nunca se envía ni se recibe nada, y nadie puede pedir "recuperar contraseña" por ustedes. Si alguien olvida su contraseña, se cambia desde **Ajustes** (con la sesión abierta) o, sin sesión, en **SQL Editor** (cambia el usuario y la clave nueva):
>
> ```sql
> update auth.users set encrypted_password = extensions.crypt('ClaveNueva123', extensions.gen_salt('bf', 10)), updated_at = now()
>  where email = 'martina@nosotros.invalid';
> ```
>
> **Nunca borres un usuario** en Authentication → Users: se borra en cascada la pareja y con ella **toda la historia de los dos** (cartas, fotos, calendario, girasol…), también lo que escribió el otro.

## Paso 3 · Claves de notificación (2 min)

En tu PC (necesitas Node.js instalado):

```bash
npx web-push generate-vapid-keys
```

Te da una **Public Key** y una **Private Key**.
- La pública va en `public/config.js`, campo `VAPID_PUBLIC_KEY`.
- La privada la usarás en el paso 5. No la subas a GitHub.

Haz commit y push de `config.js` ya rellenado.

## Paso 4 · Vercel: publicar la app (5 min)

1. En Vercel → **Add New → Project** → importa el repo `nosotros`.
2. En *Root Directory* escribe `public`. Framework: **Other**. Deploy.
3. Al terminar tendrás una URL tipo `https://nosotros-xxxx.vercel.app`. Esa es la app.
4. Vuelve a Supabase → **Authentication → URL Configuration** → en *Site URL* pega esa URL.

Desde ahora cada `git push` vuelve a publicar solo.

**Si el repo no aparece al importar** (tu Vercel está conectado a otra cuenta de GitHub), publica con la CLI, desde la carpeta del proyecto:

```bash
cd public
npx vercel login
npx vercel link --yes --project nosotros
npx vercel deploy --prod
```

Con esta forma, cada vez que haya cambios se publica repitiendo `npx vercel deploy --prod` dentro de `public`. `public/.vercelignore` evita que se suban archivos locales como `.env.local`.

## Paso 5 · Funciones que envían las push (10 min)

La CLI de Supabase se usa con `npx` (no hace falta instalarla; Supabase no permite `npm install -g`).

Crea un archivo `.env` en la carpeta del proyecto (ya está en `.gitignore`, no se sube) con:

```
VAPID_PUBLIC_KEY=la publica
VAPID_PRIVATE_KEY=la privada
VAPID_SUBJECT=https://tu-app.vercel.app
WEBHOOK_SECRET=una-clave-larga-inventada
```

Luego, dentro de la carpeta del proyecto:

```bash
npx supabase login
npx supabase link --project-ref TU_PROJECT_REF     # el "ref" está en Project Settings → General
npx supabase secrets set --env-file .env
npx supabase functions deploy cuenta --no-verify-jwt
npx supabase functions deploy notificar --no-verify-jwt
npx supabase functions deploy recordatorios --no-verify-jwt
```

`cuenta` es la que crea las cuentas desde la app: sin ella, "Crear una cuenta nueva" no funciona.

**App solo para ustedes dos:** agrega al `.env` la línea `USUARIOS_PERMITIDOS=fernando,martina` (y vuelve a correr `secrets set`). Así la función `cuenta` solo deja crear esos dos usuarios y rechaza a cualquier otro.

Al terminar te muestra las URLs de las funciones, parecidas a
`https://TU_REF.supabase.co/functions/v1/notificar` y `.../recordatorios`.

## Paso 6 · Avisos: la base de datos llama a las funciones (5 min)

Un solo script, `supabase/avisos.sql`, deja todo cableado: un trigger en `eventos` (entrar, "te extraño", señales, "estoy libre", ánimo, pregunta del día, cartas…) y otro en `eventos_cal` (agendar, cambiar o cancelar) que llaman a `notificar`, y una tarea cada 5 minutos que llama a `recordatorios`.

1. Supabase → **Database → Extensions**: activa **pg_cron** y **pg_net**.
2. Abre `supabase/avisos.sql` y cambia las dos líneas marcadas con ◀:
   - `TU_REF` por el *Reference ID* del proyecto (Project Settings → General)
   - `TU_WEBHOOK_SECRET` por la misma clave del paso 5
3. Pega el archivo en **SQL Editor** → **Run**. Se puede volver a correr: si lo corres sin cambiar esas dos líneas, se queda con los valores que ya había.
4. Para la **batalla naval** ⚓ y el **UNO** 🃏: pega también `supabase/batalla.sql` y `supabase/uno.sql` → **Run** (después de `avisos.sql`, así el reto y el "¡Avisarle!" llegan como push, y de `familia.sql`, para jugar también con los del Recreo). Se pueden volver a correr.
   Para el **Monopolio** 🎩: `supabase/monopolio.sql` → **Run** (también después de `avisos.sql` y `familia.sql`) y su función: `npx supabase functions deploy monopolio --no-verify-jwt --use-api`.
   Para **Sintonía**, **Carta a ciegas** y **Constelaciones**: `supabase/duos.sql` → **Run** (después de `avisos.sql`). Sin él, sus tarjetas dicen «Muy pronto» y nada se rompe.

No crees **Database Webhooks** en el panel: hacen lo mismo y cada aviso llegaría doble (si ya los tenías de una versión anterior, `avisos.sql` los quita).

Desde entonces, cada 5 minutos la función `recordatorios` manda el aviso de lo que empieza en 30 minutos, avisa de las cartas selladas que ya se pueden abrir y apaga los "estoy libre" vencidos. Para comprobar que corre: `select * from cron.job_run_details order by start_time desc limit 5;` (debe decir `succeeded`).

## Paso 7 · Instalar en los teléfonos

**Android (Chrome)**
1. Abre la URL de Vercel. Chrome ofrece "Agregar a pantalla de inicio" (o menú ⋮ → *Instalar app*).
2. Abre la app desde el ícono y toca **Crear una cuenta nueva** (usuario y contraseña). Entras directo al Inicio: no hay códigos, la pareja se arma sola (el primero que entra la crea y el otro queda unido apenas crea su cuenta). Los dos usuarios van en `USUARIOS` de `public/config.js`, iguales a `USUARIOS_PERMITIDOS` de la función `cuenta`. Tu nombre sale del usuario y se cambia en **Ajustes**.
3. En **Ajustes**, toca **Activar notificaciones** y acepta. Revisa ahí que la zona horaria sea la tuya (la app toma la del teléfono).

**iPhone (Safari, iOS 16.4+)**
1. Abre la URL en **Safari** (no en Chrome ni desde WhatsApp).
2. Botón Compartir → **Agregar a pantalla de inicio** → Agregar.
3. Abre la app **desde el ícono** (es obligatorio: fuera de ahí iOS no permite notificaciones).
4. Crea su cuenta con su usuario (o entra con el usuario y la contraseña que le pasaste): queda unida a la pareja sola y entra directo al Inicio.

**Desde el computador** también funciona: abre la misma URL en Chrome, Edge o Safari y entra con el mismo usuario. Se ve con menú a la izquierda y en dos columnas. (Las notificaciones en el computador llegan solo si el navegador está abierto.)
5. En **Ajustes**, toca **Activar notificaciones** y acepta. iPhone también pide tener activas las notificaciones en Ajustes → Notificaciones → Nosotros.

## Paso 8 · Sesiones de pareja con Claude (10 min, tiene costo)

Claude se usa con una llave de la API de Anthropic. Es aparte del plan de claude.ai (Pro o Max): se paga por uso, con saldo que se carga antes. Cada sesión cuesta más o menos **entre 30 centavos y 1 dólar** (sale más barata si escriben seguido; las pausas de más de 5 minutos la encarecen un poco), así que US$5 alcanzan para unas 10 a 15 sesiones. Además, la función tiene un tope de 150 respuestas de Claude por día.

1. En https://console.anthropic.com crea una cuenta y carga saldo (**Billing**). Recomendado: en **Limits** pon un límite de gasto mensual (por ejemplo, US$5).
2. En **API Keys** → **Create Key** (nombre `nosotros`). Copia la llave: empieza con `sk-ant-` y solo se muestra una vez.
3. Pégala en el `.env` de la carpeta del proyecto (el mismo del paso 5, que no se sube a GitHub), en una línea nueva:
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```
4. Supabase → SQL Editor: vuelve a correr **todo** `supabase/schema.sql` (crea las tablas de las sesiones).
5. Dentro de la carpeta del proyecto:
   ```bash
   npx supabase secrets set --env-file .env
   npx supabase functions deploy sesion --no-verify-jwt
   npx supabase functions deploy notificar --no-verify-jwt
   ```
   `sesion` revisa ella misma quién la llama (le pregunta a Supabase Auth) y que la sesión sea de su pareja: sin sesión abierta en la app no llega a hablar con Claude. La llave nunca llega al teléfono.
6. Publica la app (`git push`, o `npx vercel deploy --prod` dentro de `public`).

Para probar: en **Juntos** toca **Empezar nuestra primera sesión**. Claude saluda en unos segundos y al otro le llega el aviso.

Ajustes (constantes al inicio de `supabase/functions/sesion/index.ts`): `MODELO` (Claude Opus 5.5), `ESFUERZO_CHARLA` y `ESFUERZO_RESUMEN` (cuánto piensa antes de contestar), `ESPERA_MS` (si escriben dos mensajes seguidos, Claude los contesta juntos) y `TOPE_DIARIO`. Cómo modera y cómo escribe el resumen está en `instrucciones.ts`. Si Claude rechaza algo por sus reglas de seguridad, Anthropic lo reintenta solo con otro modelo (`fallbacks: "default"`).

### Tu espacio: un psicólogo personal (solo para quien lo tenga)

Sesiones individuales con Claude como psicólogo (enfoque integrador: terapia cognitivo-conductual, ACT, DBT, esquemas, compasión, apego, entrevista motivacional; con protocolo de crisis). Aparece como una tarjeta en el Inicio **solo** en las cuentas de `psico_permitidos` (hoy, `fernando` y `martina`, cada uno con su espacio aparte y con `trato` para que Claude le hable en masculino o en femenino). La base no deja que nadie más lo lea (ni el otro, ni siquiera saber que existe), no hay avisos para el otro, el moderador de pareja no lo lee y el psicólogo de cada uno solo lee lo de esa persona (más los resúmenes de las sesiones de pareja, que ya leen los dos). Al terminar cada sesión, Claude deja un resumen y pone al día «lo que entiende de ti» (su formulación del caso), que vuelve a leer la vez siguiente. Desde esa ventana se puede borrar todo. Usa la misma llave y cuesta parecido a una sesión de pareja (tope: 120 respuestas por día).

1. Supabase → SQL Editor: corre **todo** `supabase/psicologo.sql` (o `npx supabase db query --remote=<ref> -f supabase/psicologo.sql`). Al final agrega a `fernando` y a `martina`; para dárselo a otra cuenta, otra fila igual con su usuario. Trae también las herramientas entre sesiones (ver abajo).
2. `npx supabase functions deploy psicologo --no-verify-jwt --use-api` y, para el recordatorio diario, `npx supabase functions deploy recordatorios --no-verify-jwt --use-api`
3. Publica la app. Pruebas de la base: `node supabase/pruebas/psicologo.mjs` (o `npm run test:psico` en supabase/pruebas).

Cómo trabaja el psicólogo y qué guarda al cerrar está en `supabase/functions/psicologo/instrucciones.ts`.

**Herramientas entre sesiones** (en el mismo cuaderno de Tu espacio; `public/seguimiento.js` y `seguimiento.css`): ¿cómo estás hoy? (ánimo del 0 al 10, emociones y una nota; uno por día), la revisión de cada dos semanas (PHQ-9, GAD-7 y WHO-5: cuestionarios breves de uso libre para ver el avance, no un diagnóstico; si alguien marca la pregunta 9 del PHQ-9, la app le muestra al tiro los teléfonos de ayuda), tu avance en gráficos, el plan de seguridad (Stanley y Brown) y marcar cómo vas con la tarea. Todo es igual de privado y el psicólogo lo lee al empezar cada sesión. El único aviso es un recordatorio diario que la persona activa si quiere: le llega solo a ella, a la hora que elige, y dice «Un momento para ti» sin contar de qué se trata (lo manda `recordatorios`, así que hay que volver a publicarla).

### El termómetro de la relación

En la tarjeta de las sesiones de pareja: cada dos semanas, cada uno responde cuatro preguntas sobre cómo siente la relación (el CSI-4, de 0 a 21; bajo 13,5 es que está costando) y ven su avance en un gráfico. Lo ven los dos y Claude, el moderador, que lo usa para abrir la conversación; lo del otro se ve recién cuando uno ya respondió, para no influirse. No manda avisos.

1. Supabase → SQL Editor: corre `supabase/termometro.sql` (o `npx supabase db query --remote=<ref> -f supabase/termometro.sql`).
2. `npx supabase functions deploy sesion --no-verify-jwt --use-api` y publica la app. Pruebas de la base: `node supabase/pruebas/termometro.mjs`.

## Si ya tenías una versión anterior funcionando

Cada vez que llega una versión nueva:

1. `git push` (Vercel publica solo).
2. Supabase → SQL Editor: vuelve a correr **todo** `supabase/schema.sql` (no borra nada).
3. Vuelve a publicar las funciones:
   ```bash
   npx supabase functions deploy cuenta --no-verify-jwt
   npx supabase functions deploy notificar --no-verify-jwt
   npx supabase functions deploy recordatorios --no-verify-jwt
   npx supabase functions deploy sesion --no-verify-jwt
   ```
   (`sesion` solo si ya hiciste el paso 8.)
4. Si todavía no lo corriste, `supabase/avisos.sql` (paso 6): reemplaza a los Database Webhooks del panel y a `cron.sql` de versiones anteriores. Las funciones nuevas (señales, ánimo, pregunta del día, cartas, lista) **no necesitan avisos ni secretos nuevos**.
5. Para la batalla naval y el UNO: corre `supabase/batalla.sql` y `supabase/uno.sql` (después de `familia.sql`; se pueden repetir) y vuelve a publicar `notificar`.
6. Para los juegos para dos (Sintonía, Carta a ciegas y Constelaciones): corre `supabase/duos.sql` (se puede repetir) y vuelve a publicar `notificar`.
7. Para el Monopolio, en este orden (las reglas están en un solo archivo, `public/juegos/monopolio-motor.js`; si cambian, hay que copiarlo a `supabase/functions/monopolio/motor.js` y a `familia/juegos/`, y publicar las tres cosas):
   ```bash
   npx supabase db query --linked --project-ref lrsrmblmqvkpltajegqw -f supabase/monopolio.sql
   npx supabase functions deploy monopolio --project-ref lrsrmblmqvkpltajegqw --no-verify-jwt --use-api
   npx supabase functions deploy notificar --project-ref lrsrmblmqvkpltajegqw --no-verify-jwt --use-api
   ```
   y después las dos apps en Vercel (`npx vercel deploy --prod --yes` dentro de `public` y dentro de `familia`).

## Prueba

- Uno cierra la app y bloquea el teléfono. El otro abre la app. En pocos segundos debe sonar: "Fernando acaba de entrar ❤️ Y te extraña."
- Uno toca **Estoy libre para hablar**: al otro le llega "X está libre para una llamada ☎️" y en su Inicio aparece "X está libre ahora".
- Uno agenda una llamada para dentro de 40 minutos: al otro le llega "X agendó: …" y a los dos, unos 30 minutos antes, "En 30 min: …".
- Uno toca **Abrazo** 🤗: al otro le llega la push con vibración; si tenía la app abierta, llueven abrazos por la pantalla.
- Uno escribe una carta **sellada** para dentro de 10 minutos: el otro ve "🔒 Carta sellada de X · se abre…" y, cuando llega la hora (con un margen de hasta 5 minutos), le llega "Ya puedes abrir la carta de X".
- Agreguen el viaje que tengan planeado en **Calendario** con tipo *Viaje*: el corazón del Inicio empieza a contar los días. Con **Pon la hora exacta**, cuenta hasta el segundo en los dos teléfonos.
- **Batalla naval**: uno reta al otro desde Juegos. Al otro le llega "⚓ X te reta a una batalla naval"; cuando los dos acomodan su flota, empieza y los disparos se ven al instante en los dos teléfonos.
- **UNO**: uno reta al otro desde Juegos y ya están repartidas las cartas. Al otro le llega "🃏 X te reta a un UNO"; cada carta jugada se ve al instante en los dos teléfonos.
- **Monopolio**: uno arma la mesa desde Juegos (quiénes juegan, cuántas compus y la apuesta). Al otro le llega "🎩 X te invita a un Monopolio"; cuando entra, se ve tirar los dados y mover las fichas al instante en los dos teléfonos.
- **Con alguien del Recreo**: Juegos → UNO → en **Otros**, Eli. En su Recreo le aparece "🃏 Fernando te retó a un UNO" si lo tiene abierto; si no, toca **Avisarle por WhatsApp**. La partida se ve al instante en las dos apps.
- **Sintonía**, **Carta a ciegas** y **Constelaciones**: uno empieza una partida desde Juegos y al otro le llega "💞 X te invita a jugar Sintonía" (o la carta, o el cielo). Lo que juega cada uno se ve al instante en los dos teléfonos y, en la carta, a quien le toca le llega "💌 X dobló la carta". Las pruebas automáticas del SQL: `npm run test:duos` en `supabase/pruebas`.
- Para probar los juegos en vivo en el computador sin sesión (no toca la base): en la consola, `NosotrosJuegos.probar("uno")` (o `"batalla"`, o `"monopolio"`) en una pestaña y `NosotrosJuegos.probar("uno", { soy: "otro" })` en otra. En **Otros** salen Eli, Maritza y Max de mentira (sin nadie del otro lado: jugar con la familia se prueba en el modo prueba del Recreo, ver `familia/README.md`). Las pruebas automáticas: `cd supabase/pruebas && npm install && npm run test:batalla && npm run test:uno && npm run test:monopolio`.

Ajustes que ya trae (constantes al inicio de cada archivo):
- `MINUTOS_SIN_REPETIR = 15` en `notificar/index.ts`: si la misma persona entra varias veces en 15 minutos, solo se avisa la primera.
- `HORAS_LIBRE = 2` en `public/app.js`: cuánto dura "estoy libre".
- `MINUTOS_ANTES = 30` en `recordatorios/index.ts`: con cuánta anticipación llega el recordatorio.
- `public/preguntas.js`: la lista de preguntas del día. Agrega las tuyas al final. Ojo: al publicarlas cambia qué pregunta toca cada día desde ese momento; lo ya respondido conserva el texto de su pregunta, y si uno ya respondió la de hoy, los dos ven esa.

## Si algo no funciona

| Síntoma | Revisar |
|---|---|
| "No se pudo crear la cuenta" | Que la función `cuenta` esté publicada (paso 5). Si dice que ya están todas las cuentas, borra las **de prueba** en **Authentication → Users** (nunca las de ustedes dos: se borraría toda su historia) |
| "Usuario o contraseña incorrectos" | El usuario va en minúsculas y sin espacios; la contraseña distingue mayúsculas |
| "No pudimos abrir su rincón" | Que `schema.sql` esté corrido completo (trae la función `entrar_pareja`) y que se entre con usuario y contraseña de la app, no con otra cuenta |
| No aparece el botón de notificaciones en iPhone | La app se abrió desde Safari y no desde el ícono de la pantalla de inicio |
| La push no llega | Supabase → **Edge Functions → notificar → Logs**. Si dice "no autorizado", el header `x-webhook-secret` no coincide. Si dice `enviadas: 0`, la otra persona no activó notificaciones |
| Llega "te extraño" pero no lo del calendario | Falta correr `avisos.sql` (paso 6): trae el aviso de `eventos_cal` |
| Cada aviso llega dos veces | Quedaron los Database Webhooks del panel además de `avisos.sql`: vuelve a correr `avisos.sql` (los quita) |
| No llegan los recordatorios / "estoy libre" no se apaga solo | `select * from cron.job_run_details order by start_time desc limit 5;` en el SQL Editor. Si no hay filas, falta el paso 6; si dice `failed`, revisa la URL y el secreto con `select * from privado.config;` |
| Las horas de mi pareja salen mal | Cada uno revisa su zona horaria en **Ajustes** |
| El corazón no muestra la cuenta regresiva | El encuentro debe estar en Calendario con tipo **Viaje** o **Cita** |
| Al poner la hora exacta dice "falta actualizar la base" | Falta correr `supabase/hora-exacta.sql` (o `schema.sql` completo). El día y la hora sí quedan guardados; después, vuelve a poner la hora |
| Error al compartir ánimo, responder o mandar una señal nueva | Falta volver a correr `schema.sql` completo (crea las tablas nuevas y amplía los tipos de `eventos`) |
| No llega el aviso de "ya puedes abrir la carta" | Igual que los recordatorios: revisa `cron.job_run_details` (paso 6) |
| `schema.sql` da error | Córrelo completo, de arriba a abajo; está hecho para repetirse sin borrar datos |
| En Juntos no aparece la sesión de pareja | Falta correr `schema.sql` completo (paso 8) o la pareja todavía no está completa |
| "Falta conectar a Claude" / "La llave de Claude no funciona" | La llave del paso 8: que esté en `.env`, que se haya corrido `secrets set` y que no la hayan borrado en console.anthropic.com |
| "Se acabó el saldo de Claude" | Carga saldo en console.anthropic.com → Billing |
| Claude no contesta | Supabase → **Edge Functions → sesion → Logs**. En la app, «Pedirle a Claude que responda» lo vuelve a intentar |
| Vercel muestra 404 | *Root Directory* debe ser `public` |
