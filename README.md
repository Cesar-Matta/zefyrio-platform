# Zefyrio — Meteorología y espacio aéreo para pilotos de drones

Zefyrio es una app web instalable (PWA) que le dice a un piloto de drones si puede despegar donde está: junta el clima, el índice geomagnético Kp, el METAR más cercano y las zonas de espacio aéreo, y da un estado **GO / PRECAUCIÓN / NO-GO**. También lleva la bitácora de vuelos, el perfil del piloto y sus drones.

- **App en vivo:** <https://zefyrio.nodyt.com> (también <https://zefyrio.vercel.app>)
- **Probar sin cuenta:** <https://zefyrio.nodyt.com/demo>
- **Todo lo hecho y el detalle de cada pendiente:** [CHANGELOG.md](./CHANGELOG.md)

Regla de la app: **nunca inventa un dato**. Si una fuente no responde, lo dice, usa un respaldo real o la última lectura guardada con su hora, y no autoriza el vuelo con datos incompletos.

---

## 📋 Pendientes (al 14 de diciembre de 2026)

### Necesita una cuenta o clave

- **FAA, para los NOTAM** (`FAA_NOTAM_CLIENT_ID` y `FAA_NOTAM_CLIENT_SECRET`): hace falta abrir una cuenta en la FAA.

### Espacio aéreo oficial de otros países

- **Brasil:** el DECEA tiene todas las coordenadas, pero son cientos de zonas. Hay que descargarlas de `aisweb.decea.mil.br` y cargarlas con el script de `scripts/aip`, no a mano.
- **Colombia:** el AIP de la Aerocivil no publica las coordenadas. Se usa la copia de OpenAIP de enero de 2025.
- **México y Argentina:** no se encontró la sección ENR 5.1 oficial (SENEAM y ANAC).
- **CTR y TMA** todavía no se cargan del AIP (están en ENR 2.1 y AD 2).
- **Honduras:** confirmar si hay una edición más nueva que la del 20 de marzo de 2025.

### Por revisar

- **Alertas al móvil con los límites de cada dron:** hoy usan los de la app, porque la suscripción no está ligada a la cuenta.
- **Probar con una cuenta:** el editor de drones y los círculos de alcance.
- **Licencia de OpenAIP:** CC BY-NC 4.0 (no comercial). Si la app se cobra, pedir permiso a OpenAIP.

- **Prueba en un teléfono real** y **guardar un vuelo con una cuenta real** (hasta ahora: navegador, demo y la base de datos por dentro).
- **Aeródromos sin METAR:** decidir qué mostrar cuando el más cercano no publica METAR.
- **Supabase:** el revisor avisa que los nombres de las tablas se ven por GraphQL (los datos siguen protegidos; la app no usa GraphQL). **No apagar "Email"** en Supabase: el código por correo lo usa.
- **Correos:** Supabase permite 30 por hora; subirlo en Authentication → Rate Limits si la app crece.

### Ideas para decidir

- Lista antes de volar (batería, hélices, permiso y zona), guardada con cada vuelo.
- Lugares guardados, capa "Mis vuelos" en el mapa, clima de vuelos pasados, importar la ruta del vuelo (Airdata, Litchi).
- Satélites que el teléfono engancha de verdad: solo se puede leer en la app nativa de Android.

### Más adelante

- **Apps para Android e iOS** (por ejemplo con Capacitor). Para iOS, Apple exige "Entrar con Apple" si la app ofrece Google.

---

## Qué hace

### Pestaña Vuelo

- Estado de despegue: el peor entre el clima y el espacio aéreo. Dentro de una zona prohibida o restringida dice **VUELO CANCELADO** y nombra la zona.
- Seis tarjetas que abren un panel con el detalle: viento (en nudos), Kp, METAR más cercano, espacio aéreo, condiciones y luz del día.
- Aviso de obstáculos registrados a menos de 1 km (torres, edificios, aerogeneradores). Solo informa: no cambia la decisión de vuelo.

### Pestaña Clima

- Próximas horas, pronóstico de 8 días, y viento por altura junto con el Kp.

### Pestaña Mapa

- Un mapa con capas: espacio aéreo, METAR por aeropuerto, radar de lluvia, nubes, viento animado, tráfico aéreo cercano (ADS-B), obstáculos, sitios de parapente y ala delta, radioayudas y la carta aeronáutica de OpenAIP.

### Pestaña Bitácora

- **Iniciar / Terminar vuelo** (cronómetro que sigue aunque se cierre la app) o **Registrar vuelo** para anotar uno ya hecho.
- Cada vuelo guarda lugar, dron, piloto, operación, altura, baterías, permiso, incidentes y notas.
- Guarda solo el clima de ese momento (si el vuelo terminó hace menos de 3 h y a menos de 25 km de la lectura) y el **espacio aéreo del punto del vuelo**, con su fuente y la hora de la revisión. El estado del vuelo es el peor de los dos.
- Mapa de vuelos, totales por piloto y por dron, y exportación a CSV.

### Mi perfil

- Datos del piloto, licencias y certificados con avisos de vencimiento, y la lista de drones con su registro.

### Alertas

- Aviso diario a las 6 a. m. de Honduras con las mismas reglas de la app (notificaciones push).

---

## Reglas de decisión (drones)

Los límites están en un solo lugar: `src/lib/limits.ts`. Los usan el panel, la tabla de factores, las mejores horas y las alertas. Cada dron puede tener sus propios límites de ráfagas y de viento a 400 ft (Mis drones); las alertas siempre usan los de la app.

| Condición | Resultado |
| :--- | :--- |
| Lluvia (o lluvia reportada en el METAR) | NO-GO |
| Ráfagas en superficie > 30 km/h (16 kt) | NO-GO |
| Viento a 400 ft > 25 km/h (13 kt) | PRECAUCIÓN |
| Kp > 4.5 | PRECAUCIÓN |
| Ráfagas > 22 km/h (12 kt) | PRECAUCIÓN |
| Visibilidad < 3 km | PRECAUCIÓN |
| Falta un dato, Kp sin respuesta o lectura vieja | PRECAUCIÓN |

**Espacio aéreo** (`src/lib/airspaceDecision.ts`):

| Situación | Resultado |
| :--- | :--- |
| Dentro de zona prohibida, restringida o TFR | NO-GO |
| A menos de 0.5 NM del borde de una de esas zonas | PRECAUCIÓN |
| Dentro de zona peligrosa (si empieza desde el suelo), CTR o TMA desde el suelo | PRECAUCIÓN |
| Sin ubicación, servicio caído o país sin fuente | PRECAUCIÓN (nunca GO) |

---

## Fuentes de datos

| Dato | Principal | Respaldo |
| :--- | :--- | :--- |
| Clima y pronóstico | Open-Meteo | MET Norway, luego el METAR más cercano, luego la última lectura guardada |
| METAR / SIGMET | aviationweather.gov | — |
| Kp | NOAA SWPC | GFZ Potsdam |
| Espacio aéreo | OpenAIP, pedido por país (la búsqueda por zona la bloquea su Cloudflare) | AIP oficial del país (hoy: Honduras, AHAC, AIRAC 20 mar 2025). También cuando OpenAIP no tiene zonas del país o tiene más de 500 |
| Tráfico ADS-B | adsb.fi y ADSB.lol | Airplanes.live, AviationStack y OpenSky (según claves) |
| Obstáculos, vuelo libre, radioayudas | OpenAIP por país (en Colombia, sumada la copia de junio de 2026) | La copia de Colombia; fuera de Colombia, "no se pudo revisar" |
| Carta aeronáutica | Teselas de OpenAIP, pasadas por el servidor | — |
| País de la ubicación | BigDataCloud | OpenStreetMap |
| Satélites por hora | Órbitas de CelesTrak (grupo GNSS), calculadas con satellite.js | — (si no responde, lo dice) |

Para actualizar el AIP de Honduras: copiar el texto de ENR 5.1 en `scripts/aip/sources/hn-enr-5.1.txt` y correr `node scripts/aip/build-aip.mjs hn`.

---

## Cuentas y seguridad

- **Entrar:** con Google o con un **código por correo** (sin contraseñas). Los correos salen de `Zefyrio <no-reply@nodyt.com>` por Resend (dominio nodyt.com), configurado en Supabase → Authentication → Emails.
- **Base de datos:** Supabase (PostgreSQL) con seguridad por fila: cada piloto solo ve y cambia sus propios datos y archivos.
- Tablas: `profiles`, `flight_profiles`, `flight_sessions`, `pilot_profiles`, `pilot_documents`, `drones`, `favorite_locations`, `push_subscriptions`, y un bucket privado para fotos y documentos.
- Cambios de la base de datos: `src/lib/supabase/schema.sql` y `src/lib/supabase/migrations/`. Las migraciones 0002, 0003 y 0004 ya están aplicadas en producción; no hay que correrlas otra vez.

---

## Tecnología

Next.js 16.5 (App Router) · React 19.2 · TypeScript 5 · Tailwind CSS 4 · Zustand 5 · Leaflet / React-Leaflet · Supabase · Web Push · desplegada en Vercel.

```
src/
├── app/            Pantallas (/, /login, /demo) y rutas de la API (/api/...)
├── components/     vuelo/, weather/, map/, log/, profile/, telemetry/, ui/
├── lib/            Reglas de decisión, fuentes de datos, unidades, Supabase
└── store/          Estado global (Zustand)
scripts/aip/        Generador del AIP oficial de respaldo
```

---

## 💻 Cómo seguir desde el PC

1. **Trae la última versión** antes de cambiar nada: `git pull origin master` (o clona en una carpeta nueva con `git clone https://github.com/Cesar-Matta/zefyrio-platform.git`).
2. **Instala y arranca:**
   ```bash
   npm install
   npm run dev        # http://localhost:3007 · demo en /demo
   npm run build      # compilación de producción
   npm run lint
   ```
3. **Variables de entorno:** crea `.env.local` con los nombres de la tabla de abajo. Los valores están en Vercel (Settings → Environment Variables); nunca se suben al repositorio.
4. **Publicar:** cada `git push` a `master` publica en zefyrio.nodyt.com y zefyrio.vercel.app. Haz `git pull` antes de subir, porque puede haber cambios nuevos.

### Variables de entorno (`.env.local`)

| Variable | Para qué |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Conexión a Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo servidor: el aviso diario |
| `NEXT_PUBLIC_DEV_BYPASS_AUTH` | `true` salta el inicio de sesión en desarrollo. **Nunca en producción.** |
| `OPENAIP_API_KEY` | Espacio aéreo de OpenAIP (sin ella se usa el AIP de respaldo) |
| `FAA_NOTAM_CLIENT_ID`, `FAA_NOTAM_CLIENT_SECRET` | NOTAM de la FAA (opcional) |
| `AIRPLANES_LIVE_API_KEY`, `AVIATIONSTACK_API_KEY` | Fuentes extra de ADS-B (opcional) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Notificaciones push (`npx web-push generate-vapid-keys`) |
| `CRON_SECRET` | Protege la ruta del aviso diario (`/api/cron/weather-alert`, todos los días a las 12:00 UTC) |

---

## 📱 Instalar en el teléfono

- **iPhone (Safari):** Compartir → «Añadir a la pantalla de inicio».
- **Android (Chrome):** menú ⋮ → «Instalar aplicación».

Las pantallas principales cargan sin señal; los datos se actualizan al volver la conexión.

---

Desarrollado por **Cesar Matta** · NODYT LLC · <https://nodyt.com>
