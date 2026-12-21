# Corrección de interacción tras prueba real — 21 diciembre 2026

- César aportó una prueba real de16 puntos adicionales en Murrieta/Spark. Se leyó como evidencia y se contrastó en `docs/revision-planificador-prueba-real.md`; no se implementaron silenciosamente todas sus propuestas.
- El expediente ya está en producción: commit d7bd80cd837feb6c28acbcd949a000decb0c1313, deployment dpl_7stJAW7EgBDYL7UeU7QyJW99kfNR READY. Dominio/salud200 y operations anónimo401 verificados.
- Corrección adicional: aislamiento nativo Leaflet de zoom y rechazo de controles en capturador de puntos; botones44px por encima del footer; plan vacío centrado en ubicación a zoom14; singular/plural, coordenadas de ejemplo locales y último punto rotulado Aterrizaje/Landing/Pouso.
- Navegador aislado: activar colocación, pulsar zoom+/− deja0 puntos y modo activo; tocar mapa crea exactamente1. En393×852 zoom termina707px y footer empieza747px. Tesela inicial z=14. Sin escrituras externas reales.
- Dos rondas completas de validate-core aprobadas después de las correcciones de producto; regresión de las etiquetas de aterrizaje ES/EN/PT también aprobada.
- Corrección publicada: commit d6fbe2d8dba6a8d62ff1652e5b40de5ef05f6f7e, árbol92a49f90bb3521589d1b1821bf91be458b2682da, padre d7bd80c, rama codex/planner-native-controls. Preview READY dpl_CTW9tPEBLYte8FQ8WKjoYxzpu3ca; master avanzado con expected_sha sin forzar. Producción READY dpl_6S95m2jBoNH9UoeMLiGoB6n2J16o y alias zefyrio.nodyt.com confirmado. Salud200 y operations anónimo401 comprobados en preview y dominio público; no hubo emisión autenticada real en producción.
- Pendiente siguiente fase: navegación principal y tabs Ruta/Mapa/Dron/Resumen, acción única por paso, colocación continua, mapa limpio/leyenda, arrastre y recuperación de pestaña; después alturas/RTH/terreno/3D/exportación ejecutable. No presentar esos puntos como terminados.
- No hay copias temporales de release. HEAD local sigue ab677ae; conservar trabajo previo no publicado y no hacer push ciego. Manifiestos/payloads/actas en el directorio de visualizaciones de esta sesión.

---

# Expediente de operación y admisión del plan — 21 diciembre 2026

- César aclaró que el expediente sí debía implementarse, dejando las demás funciones premium solo en roadmap. También pidió bloquear planes inviables tras aportar GeoJSON/PDF y mostrar clasificación militar únicamente cuando esté confirmada.
- Implementación terminada y en publicación: commit `d7bd80cd837feb6c28acbcd949a000decb0c1313`, árbol `89fbfa3e5db821781d4d3d3d08d58a013f48f6ec`, padre remoto `e0c7699081775c69c18db1eb5a475738afccaf0c`, rama `codex/operation-files-and-plan-admission`. Master promovido con expected_sha tras preview READY `dpl_CTyVEJKnusszRS2D8wEByRBfMAEQ`; producción pendiente de READY y alias.
- Plan → Misiones: guardar/reabrir/reutilizar, permisos privados, checklist, vuelos vinculados e informes. Reutilizar limpia controles y obtiene otro OP al guardar. Snapshot de informes y revisiones conservados; API con sesión activa, propiedad, reintentos estables y control de versión.
- `missionDecision` bloquea guardar/emitir/PDF/GeoJSON ante autonomía/viento/ráfagas/alcance fuera de límites y comprobaciones sin completar. Caso Spark recibido reproducido: 215,7 min frente a12 disponibles y déficit203,7, con botones bloqueados. Resumen ahora advierte antes de ajustes; sin batería negativa presentada.
- Actualizar solo documentación histórica no permite cambiar ruta/equipo/ventana ni emitir un nuevo plan con clima viejo. Los aeródromos no muestran civil/no militar/sin confirmar.
- Migraciones0017/0018 aplicadas en Supabase. SQL de regresión de operaciones ejecutado con ROLLBACK; no se borraron registros reales ni se enviaron notificaciones. Dos rondas completas limpias de validate-core en workspace después del último cambio de producto. Copia aislada: dos rondas estáticas/regresiones aprobadas; preview Vercel compiló y está READY, salud200, operations401, planning-reports405, session-status401.
- Navegador aislado con servicios/cuenta simulados y escrituras interceptadas: guardó/reabrió tras reload con mismo OP, emitió informe con ese OP y reutilizó hacia OP nuevo sin alterar original. ES/EN/PT, móvil393×852 sin overflow. PDF real de composición revisado:4 páginas, mismo OP/IPV, permisos/checklist, sin cuadros cortados.
- Documentos: `docs/expediente-operacion.md` y `docs/roadmap-funciones-premium.md`. Offline total, nuevos QR, equipos/escuelas, solapamientos, terreno/3D/cámara y cobros siguen fuera de esta entrega.
- El workspace conserva cambios anteriores ajenos (administración y eliminación automática de cuentas). Release solo21 archivos explícitos, sobre árbol remoto. HEAD local sigue ab677ae; NO hacer push ciego. Copia .codex-release-operations temporal; manifiesto y payload en visualizaciones de esta sesión.

---

# Publicación de QA e informe numerado — 21 diciembre 2026

- Entrega autorizada por César, contrastada con los21 tickets. Rama `codex/qa21-planning-report-release`, commit `e0c7699081775c69c18db1eb5a475738afccaf0c`, árbol `01861504f29d0244c1af5e9e27627dfed67cede6`, padre remoto `9d421b04e4a3d67a2f523a8c61d60378ee0d0aec`. Master avanzado con expected_sha, sin forzar. Producción READY `dpl_ECJhXU6vEJHG3GzdV1RT3qV7Tb7d`, alias `zefyrio.nodyt.com` confirmado. Salud/demo/legales200, session-status401 y POST planning-reports sin sesión401. No se ejecutó una emisión autenticada real ni vuelo en producción.
- Preview `dpl_6sbS9Y7XohKUrtcPxxd3kjuG43gX` READY. Salud200, demo/términos/privacidad200; session-status anónimo401 y planning-reports GET405.
- Dos rondas completas limpias en workspace después del último ajuste de producto; dos rondas aisladas de tipos/lint/i18n/regresiones. Build local aislado no obtuvo Google Fonts por DNS; el mismo código compiló y desplegó en Vercel.
- Matriz actualizada en docs/estado-correcciones-claude-20dic.md. Pruebas UI interceptaron escrituras y servicios: no borraron registros reales ni enviaron avisos. SQL de reportes probó reintentos/aislamiento/consecutivos en Supabase con ROLLBACK; migración0016 aplicada previamente.
- Informe con OP/IPV, snapshots, validación del dron del piloto, PDF logo/páginas/descargo/firma. No firma digital automática. Terreno/obstáculos/cámara/3D continúan pendientes.
- La entrega excluye modificaciones previas de admin/actions, admin/users, rateLimit y eliminación automática de cuenta. En la copia publicada se retiró DeleteAccountSection de ProfileSheet y las páginas públicas explican solicitud por soporte; originales locales preservados. Esas diferencias de selección son intencionales.
- HEAD local permanece en ab677ae, anterior al remoto; NO hacer push ciego ni reemplazar el árbol remoto con el workspace. La copia temporal .codex-release-qa21 fue eliminada al finalizar. Manifiesto y acta en el directorio de visualizaciones de esta sesión.
- Nuevo HTML de investigación leído como material de análisis. Diagnóstico de funciones incompleto: varias propuestas ya existen. Recomendación documentada en docs/estrategia-operaciones-y-terreno.md: expediente persistente y revisiones → terreno/perfil vertical → vista3D y cámara → offline por operación. No se implementaron esas ampliaciones ni se compraron servicios. Nueva versión `(1).html` leída: expediente persistente → offline por operación → verificación QR → avisos civiles de solapamiento voluntarios entre equipos → terreno/3D/cámara; propuesta ampliada en el mismo documento.

---

# Continuación local — informe y revisión de Claude, 21 diciembre de 2026

- César aprobó `docs/plan-analisis-integral-vuelo.md` y pidió iniciar por informe, consumo, batería de regreso y viento con su dron seleccionado. Implementado localmente: `missionBriefing.ts`, `MissionBriefingPanel.tsx`, ampliación de `missionPlanner.ts`/`missionDrone.ts` e integración en MissionPlanner. No publicado.
- Informe único para pantalla/GeoJSON/PDF: fases, batería por punto, viento y tiempos, retorno desde cada punto, configuración usada, restricciones e hipótesis. Consumo sigue siendo proporcional a tiempo/autonomía; salida inmediata, sin terreno/obstáculos/cámara/3D ni energía física calibrada. Regreso directo no se presenta como corredor seguro.
- Dos rondas completas de validate-core aprobadas sobre el workspace actual. Browser local 3007 con contexto separado, sesión/drones/viento/zonas simulados y escrituras Supabase bloqueadas: dron predeterminado entre dos, carga 65 %, consumo 9,7 % y llegada 55,3 %, aviso con 26 %, ES/EN/PT, pantalla/PDF coincidentes. PDF standalone de 3 páginas inspeccionado. No vuelo real ni prueba con cuenta de producción.
- César pegó la lista de 21 tickets y preguntó hasta dónde llegó Claude. Se auditó en `docs/estado-correcciones-claude-20dic.md`: 17 implementaciones encontradas y 4 parciales; pruebas funcionales y de permisos todavía pendientes. No borrar los registros PRUEBA CHUCKY solo porque el documento los menciona. Estas correcciones precedían al informe y se preservaron.
- Entrega local actual mezcla intencionalmente trabajo previo preservado y nuevo informe. Antes de publicar, separar o revisar todo el alcance contra GitHub; HEAD local sigue retrasado. No hacer push de un snapshot completo. No se modificó ningún dato ni se publicaron nuevos cambios en esta continuación.

---

# Publicación verificada — 20 diciembre de 2026, 21:35 America/Los_Angeles

- César autorizó publicar primero lo terminado y continuar después con el análisis integral de vuelo. GitHub `master`: `9d421b04e4a3d67a2f523a8c61d60378ee0d0aec`; producción READY `dpl_6VpAeyfBcVHrgGfr18uvKrrFLbfK`, dominio `zefyrio.nodyt.com`. Preview webpack READY `dpl_8PbpfUnPjaTGco1Bwr7d5JLay424`.
- Entrega aislada de 29 archivos: Plan en menú y pantalla completa móvil, editor DD/DMS, importación KML/KMZ/GPX, viento por tramo, estimación de batería y regreso, ocho estaciones SIMFAC prioritarias con NOAA/AWC de respaldo, pistas y uso militar, traducciones de restricciones, ADS-B desactivado por defecto y ubicación luminosa. No incluye el trabajo previo pendiente de otros módulos.
- Dos rondas completas de validate-core sobre la copia original habían pasado antes de separar la entrega. En la entrega aislada pasaron dos rondas de tipos, ESLint, i18n y regresiones; su compilación local falló por DNS de Google Fonts. Las compilaciones finales de preview y producción con webpack pasaron en Vercel. `package.json` ahora fija `next build --webpack`.
- Producción: login carga en navegador; salud HTTP 200 confirma Supabase; airport SKPQ HTTP 200 devuelve militar, pista 01/19 y eje 3°; mission-weather HTTP 200 devolvió viento a 80 m. No se hizo un vuelo real ni E2E de cálculo con una cuenta y dron guardado en producción.
- Publicado mediante conexión GitHub con control expected_sha, sin cambios de base de datos, correos, compras o revocación de sesiones. La aprobación automática de `git worktree add` falló por límite de uso, sin ejecutar ese comando; se usó una copia normal y la conexión GitHub. No se intentó eludir esa comprobación.
- IMPORTANTE: HEAD local sigue en `ab677ae9d00d201cd1019654fd47d48c71893d5c`. El workspace conserva trabajo anterior no publicado. No hacer push de un snapshot completo ni sobrescribir el remoto. Preservar esos cambios al sincronizar. Las copias temporales de compilación se eliminaron; el servidor original 3017 se mantuvo.
- Nueva ampliación documentada, sin código de producto: `docs/plan-analisis-integral-vuelo.md`. Propuesta: informe de energía y clima, terreno/obstáculos por corredor, cobertura y cámara, 3D/PDF. No confundir capacidad propuesta con implementada. `project-bootstrap` fue leído; su aprobación del plan concreto sigue pendiente. No se contrató fuente 3D.

---

# Estado histórico de la sesión anterior

- 15 diciembre 2026, 20:31 America/Los_Angeles. Producción autorizada, GitHub master en `5c2cb0c4f83354a9c2675bb6f8d211abb8994ea6`, deployment `dpl_6maRQod8yCfTjykj6XSGhA1H7pwX` READY y dominio `zefyrio.nodyt.com`.
- Incluye seis correcciones administrativas, cierre revocable real, acceso con correo obligatorio y traducción de fichas de mapa. Dos rondas completas de validate-core aprobadas. SQL de renovación, idempotencia, reversión y totales probado con ROLLBACK. Migración 0012_reliability aplicada en Supabase, incluida vista security_invoker.
- CIERRE GLOBAL YA EJECUTADO: revoke_pilot_sessions(NULL) revocó 74 sesiones y 230 refresh tokens. Consulta posterior confirmó cero sesiones y cero tokens, 2026-12-16 04:31:10 UTC. Incluye administradores. No repetir sin necesidad o solicitud. No se borraron cuentas ni vuelos. La raíz dirige a login en navegador. Salud HTTP 200, session-status anónimo HTTP 401.
- El filesystem sigue impidiendo escribir .git/index.lock. Publicado vía conexión GitHub create_tree/create_commit/update_ref con expected_sha. HEAD local permanece cbaef7ec2fc99e448bdb4696e57672d5ead0e10c. NO sobrescribir remoto ni tratar los archivos publicados como trabajo nuevo. Sincronizar cuando se permita escribir .git. CHANGELOG incluye registro local de resultado posterior a publicación.
- No se probaron pagos reales ni se enviaron correos de acceso. El resto del plan general no queda completado por esta tanda.

---

La información siguiente es histórica y queda subordinada al estado anterior.

# Zefyrio - Handoff para Codex / Siguiente Sesión

## Actualización de producción del 15 de diciembre de 2026

- Publicación autorizada expresamente por César en esta sesión. Producción y GitHub `master` están en `3c9c54a01d20849a4e332237e63c25b790381a86`, despliegue `dpl_AwNTVH4BCzLhB4uZfV4thKo4X9r4`, estado READY y alias `zefyrio.nodyt.com` confirmado.
- Incluye fiabilidad de consultas y guardado, importación CSV completa, segundos de vuelo, límites en alertas, ajuste de pronóstico móvil y agrupación de secciones del reporte para impresión PDF.
- Dos rondas limpias de validación sobre esta versión. Producción `/login` y `/api/health` devolvieron HTTP 200. La comprobación de salud confirmó conexión a Supabase. La paginación final del PDF y la visualización en teléfono real requieren comprobación visual.
- IMPORTANTE. El filesystem impidió crear `.git/index.lock`. Se publicó por la conexión GitHub usando tree/commit/update_ref con comprobación del SHA previo. El HEAD local continúa en `4843e4b`, aunque los archivos de trabajo contienen las correcciones publicadas. No interpretar este desfase como cambios nuevos ni sobrescribir el remoto. Sincronizar Git local cuando el entorno permita escribir en `.git`.
- La publicación no completa el resto del plan de estabilización. Permanecen las limitaciones descritas en CHANGELOG y PLAN_MISION_ZEFYRIO.

La información de estado que sigue describe el punto de partida anterior a esta publicación.

**Fecha:** 15 de diciembre de 2026  
**Workspace:** `c:\Users\csarm\Documents\Proyectos\ANTIGRAVITY\proyectos\zefyrio`  
**Producción (Vercel):** `https://zefyrio.nodyt.com` (demo sin cuenta: `https://zefyrio.nodyt.com/demo`)  
**Rama y commit sincronizado (Local = GitHub = Vercel):** `master` @ `4843e4b` (`0` ahead, `0` behind)

---

## 1. Reglas Críticas del Proyecto y del Usuario (César)

1. **Comunicación:** César es fundador no técnico. Responder siempre en **español claro, directo y conciso**, sin jerga innecesaria.
2. **NO subir a Git estos archivos locales:** `AGENTS.md`, `RESUME.md`, `HANDOFF.md`, `next-env.d.ts`, `scripts/aip/sources/CAPAS_EXTRA.md`, ni carpetas `scripts/aip/sources/*/raw/`.
3. **Nunca hacer `git push` sin aprobación explícita** de César.
4. **Comandos en Windows PowerShell 5.1:**
   - No usar `&&` ni `||` (usar `;` y revisar `$LASTEXITCODE`).
   - Compilar SIEMPRE con webpack: `npx next build --webpack`.
   - Push a GitHub SIEMPRE con OpenSSL: `git -c http.sslbackend=openssl push origin master`.
5. **Auditoría obligatoria antes de dar por cerrada una fase (2 rondas limpias consecutivas):**
   - `npx tsc --noEmit` (0 errores)
   - `npx eslint src --quiet` (0 errores)
   - `node scripts/i18n-audit.mjs` (0 textos JSX en español sin traducir)
   - `npx next build --webpack` (compilación limpia)
   - Registrar cambios y resultados en `CHANGELOG.md`.
6. **Trilingüe estricto (`ES / EN / PT-BR`):**
   - Todo texto visible al usuario, tooltips, PDFs, CSVs, mensajes de validación y etiquetas `aria-label` deben soportar `ES`, `EN` y `PT-BR` usando `tr(es, en, pt)` de `src/lib/i18n/useTranslation.ts` (o `L(es, en, pt)` en helpers de `src/lib/`).
   - Nunca olvidar el 3er argumento (`pt`).
   - En Windows Chrome los emojis de banderas (`🇨🇴`, `🇺🇸`, `🇧🇷`) se ven como letras grises; usar siempre imágenes reales `https://flagcdn.com/w40/{cc}.png`.
7. **Fuentes de datos en la UI:** no mencionar nombres de proveedores de datos en la interfaz principal (salvo créditos mínimos legalmente requeridos en esquinas del mapa).
8. **Next.js 16.5.1:** recordar el aviso en `AGENTS.md` (middleware vive en `src/proxy.ts`, React 19 con reglas estrictas de pureza en ESLint — no llamar `Date.now()` directo en render).

---

## 2. Estado Actual (Todo Publicado y Verificado en Producción)

### A. Verificación Criptográfica QR (`HMAC-SHA256`) y Reportes PDF Tamaño Carta
- **Reporte de Misión PDF (`src/lib/missionReportPrint.ts` + `src/lib/printHtml.ts`):**
  - Formato **US Letter (`8.5 × 11 in`)** con portada estilo tesis de maestría + cuerpo técnico en página 2+, 100 % `ES/EN/PT-BR`.
  - Motor de impresión por `<iframe>` dedicado (`src/lib/printHtml.ts`) para que abrir Guardar como PDF sea confiable en escritorio y móvil.
  - Firma criptográfica `HMAC-SHA256` vía `POST /api/verify/sign` (`src/lib/reportVerifyServer.ts`), QR generado localmente con el paquete `qrcode`, y verificación pública sin login en `/verify` (`src/app/verify/page.tsx`, `GET /api/verify?t=...`, ruta pública habilitada en `src/proxy.ts`).
- **Otros PDFs y exportaciones en Tamaño Carta (`ES/EN/PT-BR`):**
  - **Bitácora de vuelos PDF (Carta horizontal) + CSV localizado:** `src/lib/logPrint.ts` y `src/components/telemetry/FlightLog.tsx`.
  - **Hoja de Vida (CV) de Piloto RPAS a 2 columnas:** `src/lib/courses.ts` y `src/components/profile/CoursesManager.tsx`.
  - **Carnet de Inspección (CR80 Anverso y Reverso en Carta):** `src/lib/carnetPrint.ts` y `src/components/profile/InspectionWallet.tsx`.
  - **Cotizador PDF + WhatsApp + moneda y tarifas automáticas por país registrado (`USD`, `COP`, `MXN`, `BRL`, `HNL`, `EUR`, `ARS`, `CLP`, `PEN`):** `src/lib/quotes.ts` y `src/components/profile/QuoteCalculator.tsx`.
  - **Tarjeta 9:16 PNG compartible para Instagram/WhatsApp:** `src/lib/flightStoryCard.ts`.

### B. UX, Navegación y Pantallas a Ancho Completo
- **Menú superior consistente (`src/app/page.tsx`):** barra `Vuelo | Clima | Mapa | Bitácora` visible en escritorio en todas las pestañas, incluyendo **Mapa aeronáutico** y **Modo Viento (Windy)**. Mapa a altura completa `calc(100dvh-2rem)`.
- **Menú desplegable (`src/components/ui/UserMenu.tsx`):** `fixed` con `z-[2000]` y bloqueo de scroll (`onWheel` / `onTouchMove` `stopPropagation`) para que Leaflet nunca lo recorte ni robe el scroll. `Configuración y límites` es tarjeta igual a las del Pilot Hub, y el selector de idioma usa banderas reales (`flagcdn.com`).
- **Buscador de lugares (`src/components/ui/LocationSearchSheet.tsx`):** pantalla completa (`fullScreen`), acepta coordenadas decimales y DMS, oculta elevaciones centinela (`-9999`), muestra banderas a color.
- **Vistas sin scroll largo:**
  - **Registrar Misión (`src/components/log/FlightForm.tsx`):** 4 pestañas (`Misión | Vuelo | Seguridad | Evidencia`) con Matriz de Riesgo pre-vuelo (`BAJO/MEDIO/ALTO`) y radio de misión.
  - **Pasaporte de Piloto (`src/components/profile/PilotPassport.tsx`, `src/lib/passport.ts`):** 3 pestañas (`Logros | Carrera | Lugares`) con 10 rangos y 18 logros trilingües.
  - **Catálogo Visual de 92 Drones (`src/components/profile/DroneManager.tsx`, `src/lib/droneCatalog.ts`):** tarjetas con ilustraciones SVG aeroespaciales por categoría (`micro`, `consumer`, `pro`, `enterprise`, `agri`, `fpv`, `fixed-wing`) y filtros.
  - **Baterías y Mantenimiento (`src/components/profile/BatteryManager.tsx`, `src/lib/batteries.ts`):** controles `-1 / +1` ciclo y mantenimiento preventivo administrable 100 % trilingüe.
  - **Daylight (`src/components/telemetry/FlightWindow.tsx`):** arco solar SVG + 4 tarjetas clicables de Golden/Blue Hour con ajustes de cámara.
  - **Satélites GNSS (`src/components/weather/GnssHours.tsx`):** vista vertical de 24 h a pantalla completa.

### C. Espacio Aéreo, Aeródromos y Datos Oficiales (Comercial-Safe)
- **Colombia (100 % libre de OpenAIP):**
  - Zonas, aeródromos y deportes aéreos de Aerocivil (`public/data/co_asp.geojson`, `co_airports.geojson`).
  - Áreas Protegidas oficiales RUNAP (`public/data/aip/co-pa.geojson`, 1,556 áreas).
  - Radioayudas + Infraestructura Aeronáutica oficial de Aerocivil (`public/data/aip/co-navaids.geojson`, 122 estaciones).
  - **Obstáculos comerciales (`public/data/aip/co-obstacles.geojson`, 142 obstáculos altos de OpenStreetMap ODbL)** conectados en `src/app/api/openaip-points/route.ts` (`OFFICIAL_POINT_FILES.CO.obstacles`).
- **Brasil:** espacio aéreo oficial DECEA (`br-ctl.geojson`, `br-navaids.geojson`, `br-obstacles.geojson`, `br-pa.geojson`, `br-airports.json`).
- **Honduras y México:** zonas AIP oficiales (`hn*.geojson`, `mx*.geojson`).
- **Aeródromos sin METAR (`src/components/map/InteractiveMapView.tsx`, `src/components/map/SmartAirportMarker.tsx`):**
  - Pistas pequeñas sin METAR solo se muestran al acercar (`zoom ≥ 10`) para evitar ruido visual.
  - Al tocar cualquier aeródromo sin METAR se muestra su **Ficha AIP** (coordenadas ARP copiables en DMS/decimal, elevación m/ft, tipo, regla AIP y ciclo AIRAC) + **clima local estimado en vivo** desde `/api/weather`.

---

## 3. Pendientes Conocidos / Roadmap Futuro (Solo si César los pide)

1. **Pruebas E2E con cuenta real (no demo):** login con Google / magic link, guardar un vuelo real en Supabase, subir foto de perfil/vuelo y descargar PDF real con datos reales.
2. **Publicación en App Store / Play Store y Monetización (`ROADMAP_COMERCIAL.md`):**
   - Sign in with Apple (requisito obligatorio de Apple si hay login con Google).
   - Trial gratuito (15 o 30 días) → plan Piloto Pro (sin anuncios) vs versión gratuita con anuncios.
   - Perfil **Empresa / Flota** (múltiples pilotos, flota compartida, reportes corporativos) — documentado en `ROADMAP_COMERCIAL.md` como fase futura.
3. **Panel Superadmin:** ya existen rutas `/admin` y `/api/admin/*`, pero revisar/ampliar según lo que César necesite para soporte de usuarios registrados.
4. **Tráfico aéreo ADS-B:** actualmente si falla no muestra alerta intrusiva; pendiente activar suscripción paga de FlightRadar24 (\$9) cuando César decida.
5. **Licencias comerciales antes de cobrar:** revisar términos de suscripción del AIP de México (SENEAM) si se comercializa en México. Colombia, Honduras y Brasil ya están limpios con fuentes oficiales + OpenStreetMap (ODbL).

---

## 4. Arquitectura Rápida de Archivos Clave

- `src/app/page.tsx` — Shell principal, navegación de escritorio, mapa y tabs (`vuelo`, `clima`, `mapa`, `bitacora`).
- `src/proxy.ts` — Control de rutas públicas (`/login`, `/demo`, `/verify`, `/api/verify*`, etc.).
- `src/components/map/InteractiveMapView.tsx` & `SmartAirportMarker.tsx` — Mapa Leaflet, capas de espacio aéreo, aeropuertos y ficha AIP/METAR.
- `src/components/ui/UserMenu.tsx` — Menú principal, selector de idioma (`ES/EN/PT-BR`), acceso a `ProfileSheet` y soporte (`support@nodyt.com`).
- `src/components/profile/ProfileSheet.tsx` — Contenedor del Centro de Piloto (`InspectionWallet`, `CoursesManager`, `PilotPassport`, `DroneManager`, `BatteryManager`, `SpotsManager`, `QuoteCalculator`, `ConfigForm`).
- `src/lib/i18n/useTranslation.ts` & `locales/{es,en,pt}.ts` — Motor trilingüe (106 claves sincronizadas al 100 %).
- `scripts/i18n-audit.mjs` — Auditoría automática de textos JSX en español.
- `scripts/aip/` — Scripts reproducibles para regenerar capas oficiales de CO, HN, MX y BR.
