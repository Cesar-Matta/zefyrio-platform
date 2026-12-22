# Cambios y pendientes de Zefyrio

Este archivo guarda lo que se ha cambiado en la app y lo que falta. Se actualiza con cada tanda de trabajo.

- **Publicado:** ya está en la app en vivo (zefyrio.vercel.app).
- **En copia de prueba:** está hecho y revisado en una rama aparte, pero no se publica hasta que César diga que sí.

Para ver la app sin cuenta: zefyrio.vercel.app/demo

## Hecho

### 21 de diciembre de 2026 — Landing nueva (en copia de prueba, sin publicar ni commit)

- **Dónde:** carpeta `landing/` (Astro). Enfoque «cada vuelo, de principio a fin» (antes, durante, después): mapa real de fondo (vista casi plana, sin prometer 3D), semáforo en vivo (clima de Open-Meteo y zonas oficiales de la Aerocivil), alcance de ida y vuelta con el viento de hoy, ruta de ejemplo con perfil de terreno, bitácora, informe, funciones, para quién y cierre. El botón principal va a `/login` (Google).
- **Pendiente:** capturas reales de la app (3), imágenes del héroe, de «para quién» (3) y de compartir (`og.png`): ver `landing/IMAGENES_PROMPTS.md`. Falta medir la velocidad en un celular real y la clave de mapa para producción. Ya está en español (/zefyrio/) e inglés (/zefyrio/en/); portugués queda pendiente.

### 21 de diciembre de 2026 — Corrección adicional preparada — Controles del mapa

- Tras recibir la prueba real del dueño, se aisló el clic nativo de zoom de Leaflet y se excluyen controles/marcadores de la captura de puntos. Verificado en navegador: zoom+/− no crea puntos; tocar mapa crea exactamente uno.
- Ruta vacía centrada en la ubicación a zoom14 y controles44px por encima del pie del planificador en móvil. Singular/plural, ejemplos de coordenadas del lugar y último punto de batería como aterrizaje.
- El rediseño integral Ruta/Mapa/Dron/Resumen, colocación continua, mapa limpio y mejoras3D siguen pendientes; matriz completa en docs/revision-planificador-prueba-real.md. No se declara resuelta toda la prueba real.


### 21 de diciembre de 2026 — Publicado — Expedientes y bloqueo de misiones inviables

- Plan → Misiones: guardar, reabrir y reutilizar rutas con dron, permisos privados, checklist pre/postvuelo, vuelos vinculados e informes bajo un mismo OP. Cada guardado añade revisión; reutilizar reinicia controles y asigna otro OP.
- Validación común del plan en pantalla y servidor. Autonomía, viento, ráfagas y alcance fuera de límites bloquean guardar/emitir; datos sin comprobar no se presentan como plan viable. Advertencias cuantificadas al inicio del resumen y sin porcentajes negativos de batería.
- En el caso Spark recibido: 215,7 min frente a 12,0 disponibles, déficit 203,7; emisión, PDF, GeoJSON y guardado bloqueados. Reproducido con los mismos puntos/vectores en entorno aislado.
- Actualizaciones documentales de un expediente histórico no generan autorización ni permiten cambiar ruta/equipo/ventana sin recalcular. API con pertenencia, reintentos estables, control de revisión e historial privado.
- Aeródromos: clasificación militar visible únicamente cuando está confirmada. Se evita etiquetar como local-colombia una fuente que no se usa fuera de Colombia.
- Migraciones 0017/0018 aplicadas; regresión transaccional de números, historial, copias, RLS y sesiones aprobada con ROLLBACK. Navegador y PDF revisados con datos de prueba; producción READY `dpl_7stJAW7EgBDYL7UeU7QyJW99kfNR`, commit `d7bd80c`. Dominio, salud y endpoint de operaciones sin sesión comprobados.


### 21 de diciembre de 2026 — Publicado — Correcciones de Claude e informe numerado

- Revisión de los 21 tickets con escenarios funcionales aislados y regresiones. Se completaron referencias modelo/METAR, traducciones y límites de espera, incluido el cuerpo de las respuestas. Corregida reaparición de tareas al borrar la última.
- Informe con identidad del piloto, consecutivos anuales OP/IPV, snapshots e idempotencia; validación del dron y aislamiento por cuenta. Migración 0016 aplicada y probada con ROLLBACK.
- PDF con logo, páginas, tablas continuadas, descargo y declaración/espacio de firma para la operación. Revisados casos de 3 y70 puntos; sin vuelo real ni calibración energética.
- Dos rondas completas sobre el workspace aprobadas. Copia aislada: tipos/lint/i18n/regresiones aprobados; compilación local de esa copia bloqueada exclusivamente por DNS de Google Fonts. Preview y producción compilaron y desplegaron correctamente en Vercel. Commit `e0c7699`, producción READY `dpl_ECJhXU6vEJHG3GzdV1RT3qV7Tb7d`; dominio, salud, páginas públicas y rechazo sin sesión comprobados.
- Matriz y límites de verificación en docs/estado-correcciones-claude-20dic.md. Priorización de expediente, terreno/3D, cámara y offline en docs/estrategia-operaciones-y-terreno.md.
- La entrega no incorpora cambios administrativos ni eliminación automática de cuentas ajenos a estos tickets; las páginas públicas indican la solicitud de eliminación por soporte.


### 21 de diciembre de 2026 — En copia local — Informe de planificación y revisión del trabajo de Claude

- Informe del planificador con dron seleccionado, consumo por fase, batería por punto y al aterrizar, reserva, viento y tiempos por tramo, regresos directos, coordenadas, restricciones consultadas e hipótesis. Vista imprimible/PDF usa la misma revisión de datos; GeoJSON añade fases, trayectoria de batería e informe.
- Los regresos anticipados omiten trabajo aún no empezado. Si falta viento de un regreso, su margen permanece desconocido y se conservan los cálculos disponibles de la ruta. La ausencia de un tramo impide calcular falsa batería acumulada después. Se conservan valores negativos para advertir de insuficiencia; no se recortan a cero silenciosamente.
- Referencias guardadas del equipo tienen prioridad sobre catálogo. El informe explica que el consumo es una aproximación por tiempo, para salida inmediata, sin terreno/obstáculos/RTH verificados ni modelo energético calibrado.
- Dos rondas completas de `node scripts/validate-core.cjs` aprobadas: tipos, ESLint, i18n, regresiones de núcleo/misión/administración y compilación webpack. Nuevas pruebas de suma de fases, batería final, retornos parciales, viento vencido, referencia del dron, idiomas y escape HTML.
- Navegador aislado con cuenta/servicios simulados y escrituras externas bloqueadas: seleccionó el dron predeterminado entre dos, respetó carga 65 %, calculó consumo 9,7 % y llegada 55,3 %, mostró advertencia con carga 26 %, ES/EN/PT y mismo resultado en PDF. PDF de tres páginas revisado; no son datos de un vuelo real.
- Revisión de los 21 tickets de Claude en `docs/estado-correcciones-claude-20dic.md`: 17 con implementación encontrada y 4 parciales, sin dar por cerradas las pruebas funcionales pendientes. No se borraron registros de prueba ni se publicaron esas correcciones generales. No hubo nueva publicación en esta entrega.

### 20 de diciembre de 2026 — Publicado — Planificador a pantalla completa y editor de puntos

- **Publicado:** Plan abre una pantalla dedicada con vistas Ruta, Mapa y Resumen, cabecera y acciones fijas, desplazamiento independiente y márgenes seguros en móvil.
- **Editor visual:** secuencia de inicio, intermedios y destino, tarjetas redondeadas, coordenadas decimales/sexagesimales, edición, reordenación, eliminación, localización en mapa y deshacer. La ruta y la batería se conservan entre vistas y al cerrar sin abandonar el mapa.
- **Idiomas y accesibilidad:** ES/EN/PT-BR, controles táctiles de al menos 44 px, navegación por teclado y foco contenido en las vistas de edición/resumen.
- **Navegador:** importación GPX, edición DD/DMS, reordenación, eliminación/deshacer, colocación de un punto en el mapa y batería al 65 % comprobadas. Revisado a 390×600, 390×844, 844×390 y 1440×900 sin desbordamiento horizontal del planificador.
- **Validación automática de la copia completa:** dos rondas aprobadas con `node scripts/validate-core.cjs`. La entrega se separó después en 29 archivos para excluir trabajo previo de otros módulos: dos rondas de tipos, ESLint, i18n y regresiones sobre esa entrega. Su build local quedó bloqueado por DNS de Google Fonts; Vercel compiló correctamente la versión de prueba y producción. `npm run build` usa ahora webpack explícitamente.
- **También publicado:** ocho estaciones militares con prioridad SIMFAC y respaldo NOAA/AviationWeather, frescura de METAR, orientación de pistas, clasificación militar, traducciones de restricciones, tráfico ADS-B apagado por defecto y punto luminoso de ubicación. Publicación autorizada por César mediante la conexión GitHub, sin modificar la base de datos. Los cambios previos de otros módulos permanecen locales.
- **Ampliación pendiente:** el análisis de terreno, obstáculos por corredor, cámara, cobertura y 3D está propuesto en `docs/plan-analisis-integral-vuelo.md`; no forma parte de esta publicación.
- **Cierre verificado:** GitHub `master` en `9d421b0`; Vercel READY `dpl_6VpAeyfBcVHrgGfr18uvKrrFLbfK` con alias `zefyrio.nodyt.com`. Preview y producción finales compilaron con webpack. Salud y ficha SKPQ HTTP 200; la consulta de viento de misión también respondió HTTP 200. HEAD local permanece en `ab677ae` con trabajo previo pendiente, sin sobrescribirlo.

### 16 de diciembre de 2026 — Corrección de botón Atrás en Android y caché de `/login`

- **Navegación con flecha Atrás en Android (`src/app/page.tsx`):** cada cambio de pestaña (`Inicio`, `Vuelo`, `Clima`, `Mapa`, `Bitácora`) ahora registra su estado en `history.pushState` y escucha `popstate`, de modo que al pulsar Atrás en Android el usuario vuelve a la pestaña anterior (o cierra búsqueda/Windy) en lugar de salir hacia `/login`.
- **Bloqueo de `/login` en bfcache de Android (`src/app/login/page.tsx`, `src/proxy.ts`):** añadido `Cache-Control: no-store, no-cache, must-revalidate` en `/login`, verificación de sesión activa al cargar y en `pageshow` (`persisted`) con `window.location.replace('/')`, y reemplazo del historial tras verificar código por correo.
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — Foto de perfil en el Carnet y barra rápida de experiencia del piloto

- **Foto de perfil editable en el Carnet y Hoja de Vida (`src/components/profile/InspectionWallet.tsx`, `src/lib/carnetPrint.ts`, `src/components/profile/CoursesManager.tsx`):** el carnet de inspección y la hoja de vida PDF muestran automáticamente la foto de Google (`avatar_url` / `picture`) con `referrerPolicy="no-referrer"` cuando no hay foto personalizada; además se añadió el botón **Cambiar foto** (y toque directo sobre la foto del carnet) para subir y reemplazar la foto al instante desde el propio carnet.
- **Mini experiencia en el Carnet y limpieza visual (`src/components/profile/InspectionWallet.tsx`, `src/lib/carnetPrint.ts`):** añadido resumen compacto de 3 indicadores en el anverso (pantalla y PDF CR80): **Horas**, **Misiones** y **Drones** operados, 100 % trilingüe (`ES/EN/PT-BR`), y eliminado el pie de texto «Generado automáticamente desde Mi perfil...» del reverso.
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 17 de diciembre de 2026 — Sprint de seguridad, fase 2: límites de uso

- **Antes:** solo ADS-B tenía límite; cualquiera podía llenar la app de tickets, vuelos, suscripciones o firmas, o recorrer folios en `/api/verify`.
- **Ahora** (contador compartido en Supabase, `src/lib/rateLimit.ts`):
  - Firmar reportes: 30 cada 10 min por piloto.
  - Guardar/editar/borrar vuelos: 1000 cada 10 min por piloto; la sincronización se detiene al primer 429 y reintenta después.
  - Notificaciones: 20 cada 10 min (suscribir y probar por separado); darse de baja nunca se limita.
  - Tickets de soporte: 10/hora con sesión, 40/hora por red sin sesión; un envío que falla se devuelve.
  - Verificar folios: 300 consultas a la base cada 10 min por red.
  - Cuentas anónimas de la demo cuentan por red (con margen ×20), para que no se pueda esquivar creando cuentas.
  - Las IP se guardan como huella cifrada (HMAC), nunca en claro; IPv6 se agrupa por /64; solo se confía en las cabeceras que pone Vercel.
  - Si Supabase tarda más de 1,5 s el límite deja pasar (la app no se cae por esto).
- **Base de datos:** migración `0015_rate_limits.sql` **aplicada en producción** y probada (2 pasan, la 3.ª se bloquea, la devolución resta 1, `anon` no puede llamarla).
- **Auditoría en bucle:** 5 rondas de `/code-review` (máximo). La 5.ª solo dejó detalles menores, todos corregidos. Se descartó el límite en memoria dentro de `proxy.ts` porque la documentación de Next 16 advierte que el proxy no debe depender de variables globales.
- **Pendiente:**
  - Freno contra avalanchas de tráfico en lecturas públicas: hoy dependen de la caché de Vercel. Recomendado: regla de límite en el firewall de Vercel (requiere el plan Pro).
  - Variable opcional `RATE_LIMIT_SECRET` en Vercel (si no existe se usa la clave de servicio).

### 17 de diciembre de 2026 — Sprint de seguridad, fase 1: firma de reportes con QR

- **Antes:** `POST /api/verify/sign` no pedía sesión; cualquiera podía firmar datos falsos o **reemplazar el reporte verificado de otro piloto** enviando su folio (fácil de adivinar: fecha + 4 caracteres).
- **Ahora:**
  - Exige sesión y que el vuelo sea del usuario (RLS).
  - El servidor asigna un **folio aleatorio por emisión** (`ZEF-AAAAMMDD-XXXXXXXX`); cada emisión es un registro nuevo e inmutable, así que una copia impresa siempre verifica lo que muestra.
  - Horas, piloto, lugar, coordenadas e incidente salen del vuelo guardado; si la copia local difiere → 409 y el PDF lo explica.
  - Vuelos sin sincronizar o sin sesión imprimen una «Copia sin verificación» con aviso claro, en vez de un folio que se pudiera reclamar.
  - La firma ya no recurre a la clave pública ni a un texto fijo si falta el secreto (`reportVerifyServer.ts`).
  - La página `/verify` distingue «no disponible por ahora» de «firma inválida»; un error de base de datos ya no se muestra como reporte falso.
- **Base de datos:** migración `0014_verified_reports_owner.sql` **aplicada en producción** (columnas `user_id`, `session_id`; 1 de 2 reportes antiguos ligado a su dueño; el otro no coincide con ningún vuelo y queda congelado).
- **Auditoría en bucle:** 5 rondas de `/code-review` (máximo); se corrigieron 11 hallazgos importantes. No convergió a 2 rondas limpias. `tsc`, `eslint` y `next build` sin errores; en local la llamada antigua → 400, sin sesión → 401.
- **Pendiente:**
  - Licencia, dron, altura máxima, duración, clima, espacio aéreo y checklists siguen siendo lo que declara el piloto; firmarlos desde el servidor queda para la fase de planes.
  - Límite de uso en `/api/verify/sign` y `/api/verify` (fase 2), que también frena adivinar folios antiguos de 4 caracteres.
  - Aviso en `/verify` cuando existe una versión más reciente del mismo vuelo.
  - Reportes emitidos antes del arreglo pudieron ser falsificados por el fallo anterior: solo hay 2 en producción.

### 16 de diciembre de 2026 — Rediseño del panel de aeródromo con pistas reales, sitios críticos de México/Brasil y atribución exacta OSM

- **Rediseño del panel de aeródromo y pistas reales (`src/components/map/AirportAvionicsPanel.tsx`, `src/app/api/airport/route.ts`, `src/components/map/SmartAirportMarker.tsx`):** rediseñado el tablero METAR estilo cabina con barra única de 6 KPIs compactos en escritorio, brújula grande de `208 px` con **pista asfaltada negra, marcas blancas de cabecera (piano keys), línea central punteada, números reales de pista (`13/31`, `01/19`, etc.)** y selector de pistas cuando el aeropuerto tiene varias; arco izquierdo de velocidad del viento (`0–45 kt`) con aguja y marca de ráfaga; y perfil de techo de nubes (`0–5,000 ft`) alineado. `/api/airport` ahora conserva y entrega las pistas reales (`runways`) obtenidas de AviationWeather (FAA/NOAA) en lugar de descartarlas.
- **Sitios críticos de México y Brasil (`scripts/aip/build-mx-br-sensitive.mjs`, `public/data/aip/mx-sensitive.geojson`, `public/data/aip/br-sensitive.geojson`, `src/lib/aipBackup.ts`):** generados **123 sitios críticos en México** (98 KB: cárceles, bases militares, plantas eléctricas, puertos y embajadas) y **674 sitios críticos en Brasil** (547 KB: cárceles, bases militares, plantas eléctricas/nucleares/hidroeléctricas, puertos y embajadas) desde Wikidata (Dominio Público CC0). Integrados automáticamente dentro de la capa **No vuelo drones** (`type=135` → `znvd`) y en la evaluación de legalidad de `/api/notams`.
- **Atribución OpenStreetMap (`src/components/map/InteractiveMapView.tsx`):** actualizado el texto exacto a `© OpenStreetMap contributors` con enlace directo a `https://www.openstreetmap.org/copyright`.
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — Panel visual de aeródromo estilo cabina, Conos de pista en Honduras, aviones ADS-B amarillo dorado, TMAs, DJI FlySafe por ciudad y traducción total de Clima/NOTAMs

- **Panel visual de aeródromo estilo cabina y estación METAR más cercana (`src/components/map/AirportAvionicsPanel.tsx`, `src/app/api/aero/route.ts`, `src/components/map/SmartAirportMarker.tsx`):** nuevo tablero de instrumentos SVG nativo (barra de 6 KPIs, brújula 360° con pista real y componente de frente/cruzado, velocímetro `0–45 kt` con ráfagas, perfil de techo de nubes `0–5,000 ft` y METAR crudo) 100 % trilingüe (`ES/EN/PT-BR`). En `/api/aero?icao=...&lat=...&lon=...` se añadió consulta directa a FAA/NOAA AviationWeather + respaldo NOAA TGFTP + búsqueda automática de la estación METAR más cercana con distancia en km para bases militares y aeródromos sin estación propia (como `SKPQ` → `SKQU`).
- **Conos de pista de Honduras (`scripts/aip/build-hn-runways.mjs`, `public/data/aip/hn-runways.geojson`, `src/lib/aipBackup.ts`, `src/app/api/airspaces/route.ts`, `src/components/map/InteractiveMapView.tsx`):** 30 polígonos reales (núcleo carmesí `#E11D48` + conos cian eléctrico punteado `#06B6D4`/`#38BDF8`) para los 10 aeropuertos con pistas registradas en Honduras bajo la capa activable «Conos de pista».
- **Aviones ADS-B en amarillo dorado y TMAs en OpenAIP (`src/components/map/InteractiveMapView.tsx`, `src/lib/openaip.ts`):** cambiado el icono de aeronaves ADS-B a amarillo dorado de aviación (`#FACC15`) con contorno oscuro (`#0F172A`) y rumbo alineado al norte real para que destaque sobre zonas verdes, rojas y azules; promovidos automáticamente a `TMA`/`CTR` los espacios de OpenAIP registrados bajo `type=0` cuyo nombre contiene `TMA`, `CTA`, `CTR` o `ATZ`.
- **Zonas DJI FlySafe (`src/components/vuelo/OfficialMaps.tsx`, `src/components/vuelo/FlightHome.tsx`):** copia automáticamente el nombre de la ciudad para el buscador de DJI y ofrece botones «Copiar ciudad» y «GPS».
- **Traducción completa de Clima y NOTAMs (`src/components/weather/ForecastCards.tsx`, `src/lib/i18n/localizeDynamic.ts`, `src/components/map/SmartAirportMarker.tsx`, `src/components/telemetry/NotamAlert.tsx`):** 100 % `ES/EN/PT-BR` en las 6 tarjetas/modales de clima y restricciones/NOTAMs.
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — Filtro «Ocultar mi actividad» en Logbook y redirección `cfyro.vercel.app` → `zefyrio.nodyt.com`

- **Logbook sin ruido propio (`src/app/api/admin/activity/route.ts`, `src/components/admin/ActivityTab.tsx`):** añadido filtro `excludeSelf=1` (activado por defecto como «✓ Ocultando mi actividad») que excluye las sesiones y clics del propio superadministrador tanto de la lista como de los KPIs en vivo (`Activos últimos 15 min`, `Eventos última hora`, `Países hoy`), con botón de 1 clic para volver a verlos si se desea.
- **Dominio canónico (`next.config.ts`):** redirección permanente (308) de `cfyro.vercel.app` hacia `https://zefyrio.nodyt.com` para todas las rutas de usuario (conservando rutas `/api/*` y crons de Vercel intactos).
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — Traducción completa del PDF Resumen de Vuelos (`ES / EN / PT-BR`), sin publicar

- **PDF Resumen de Vuelos (`src/lib/pilotCardPrint.ts`, `src/components/log/FlightsMapView.tsx`, `src/components/telemetry/FlightAnalytics.tsx`):** localizados al 100 % encabezados, KPIs, tablas, meses, fechas, etiqueta «Sin dron anotado», pie de página, título del archivo PDF y texto al compartir según el idioma activo del usuario (`ES / EN / PT-BR`).
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — Creador automático «Mi dron no está en la lista» y textos limpios de catálogo, sin publicar

- **Dron fuera del catálogo (`src/components/profile/DroneManager.tsx`):** añadido botón «Mi dron no está en la lista · Crear automáticamente» debajo del buscador y en resultados vacíos; toma automáticamente el texto buscado, permite elegir tipo de dron (`Micro`, `Consumo`, `Pro`, `Enterprise`, `Agrícola`, `FPV`, `Ala fija`), asigna límites seguros de viento/peso/autonomía y permite guardar en 1 toque o editar detalles.
- **Copy limpio (`src/components/inicio/InicioHome.tsx`, `src/components/profile/DroneManager.tsx`):** eliminadas todas las menciones a «92 modelos reales» y «fotos reales» en español, inglés y portugués; ahora muestra directamente «Elige tu dron» y «Catálogo».
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — Scroll/impresión en `/verify` y mantenimiento específico por batería o componente

- **Página de verificación `/verify` (`src/app/verify/page.tsx`, `src/app/globals.css`):** habilitado el scroll táctil fluido en celular y PC (`flex-1 h-full overflow-y-auto overscroll-y-contain`) y corregida la regla `@media print` (`body:has(#zefyrio-print-root)`) para que imprimir o guardar copia PDF desde el certificado verificado funcione completo sin quedar en blanco.
- **Mantenimiento específico por batería y componente (`src/lib/batteries.ts`, `src/components/profile/BatteryManager.tsx`):** selector «¿A qué aplica?» al crear tareas y al registrar revisiones (`Dron completo`, `Batería` con selección exacta de `B1`, `B2`…, `Hélices`, `Motores`, `Cámara / Gimbal`, `Control remoto` u `Otro componente`), con etiqueta visible en cada tarea y en cada entrada del historial (100 % trilingüe `ES/EN/PT-BR`).
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — QR de enlace corto en Supabase (33×33) y corrección de Spanglish / idioma en carga, sin publicar

- **Verificación por enlace corto en Supabase (`0013_verified_reports.sql` aplicada en Supabase, `POST /api/verify/sign`, `GET /api/verify`, `src/app/verify/page.tsx`, `src/lib/missionReportPrint.ts`):** los reportes firmados ahora se guardan en `public.verified_reports` (RLS activo, acceso exclusivo `service_role`) y el QR codifica solo `https://zefyrio.nodyt.com/verify?f=<FOLIO>` (~52 caracteres · versión 4 · **33×33** cuadros grandes, escaneo inmediato desde cualquier celular o PDF). Se conserva compatibilidad con tokens `?t=` anteriores.
- **Spanglish e idioma al cargar (`src/lib/i18n/localizeDynamic.ts`, `src/lib/i18n/useTranslation.ts`, `src/app/page.tsx`, `src/components/profile/ProfileSheet.tsx`):** traducidas al inglés y portugués todas las zonas aéreas (`la zona de control (CTR)`, `TMA`, `TFR`, zonas de no vuelo/protegidas/sensibles) y estados de revisión (`Revisando`, `Sin ubicación`, `Sin verificar`); hidratación de idioma en `useLayoutEffect` con detección del idioma del navegador para evitar destellos en español; eliminados textos fijos en español (`INICIALIZANDO RADAR...` y mensajes de carga de cuenta).
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — QR vectorial compacto escaneable y purga de caché de imágenes PWA (v5), sin publicar

- **QR de verificación del reporte (`src/lib/reportVerifyServer.ts`, `src/lib/missionReportPrint.ts`):** compactado y comprimido el payload firmado con `deflateRaw` y llaves cortas (`v2`, compatible con tokens `v1` previos, recortando texto de clima/espacio aéreo para máxima legibilidad). Renderizado como PNG de alta resolución (`512×512 px`, negro puro sobre blanco, margen de 3 módulos) en cuadro `132×132 px` para evitar el fallo de `<img src="data:image/svg+xml">` en vista previa de impresión de Chrome.
- **Purga de caché PWA (`public/sw.js`):** incrementado `CACHE_VERSION` de `zefyrio-v4` a `zefyrio-v5` para limpiar la caché `Cache-First` de imágenes antiguas en navegadores y celulares y forzar la carga inmediata de las 92 fotos únicas de drones.
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — Vista previa multipágina en pantalla, PDF sin hoja 3 vacía y cache-buster de fotos de drones, sin publicar

- **Vista previa del reporte en pantalla (`src/app/globals.css`):** cambiado `#zefyrio-print-root.zpr-overlay` de `display: flex` a `display: block` y `.zpr-doc` de `overflow: hidden` a `overflow: visible` con separación entre portada y cuerpo, resolviendo el recorte a 1 sola página visible en PC y móvil antes de imprimir.
- **PDF sin página 3 huérfana (`src/lib/missionReportPrint.ts`):** compactados los márgenes de `.sigs` y `.ft` dentro de `.sigs-wrap` (`break-inside: avoid`) para que el reporte estándar cierre limpio en 2 páginas exactas.
- **Catálogo de drones (`src/lib/dronePhotos.ts`, `public/images/drones/yuneec-h850.jpg`):** reemplazada `yuneec-h850.jpg` (única coincidencia visual detectada por dHash respecto a `yuneec-h520e.jpg`) y añadido parámetro de caché `?v3` en `getDronePhoto()` para invalidar de inmediato las fotos antiguas en caché del navegador.
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `i18n-audit.mjs` con 0 fugas, `regression-core.cjs`, `regression-admin.cjs` y `next build --webpack`).

### 16 de diciembre de 2026 — 92/92 fotos únicas de drones (0 duplicados) y corrección de impresión PDF multipágina, sin publicar

- **92/92 fotografías únicas de drones (`src/lib/dronePhotos.ts`, `public/images/drones/*`):** eliminados los 24 duplicados detectados en el catálogo. Reemplazados con 13 fotografías de estudio dedicadas + 11 fotografías oficiales/reales por modelo, optimizadas a **4.58 MB en total** para mantener la app ligera para Play Store y App Store. Verificación automática por hash MD5: `CatalogIds: 92`, `MappedEntries: 92`, `MissingFiles: 0`, `UniqueMD5Hashes: 92`, `DuplicateGroups: 0`.
- **Impresión PDF multipágina del reporte de misión (`src/lib/printHtml.ts`, `src/app/globals.css`):** corregido el recorte a una sola página al imprimir o guardar como PDF. Se amplió el `iframe` de impresión de `1px × 1px` a tamaño carta (`816px × 1056px`) fuera de pantalla y se forzó `height: auto !important; overflow: visible !important; display: block !important;` en `@media print` para `html`, `body`, `.zpr-doc` y `.cover`.
- **Auditoría (`node scripts/validate-core.cjs`):** 2 rondas consecutivas aprobadas (`tsc --noEmit`, `eslint src --quiet`, `scripts/i18n-audit.mjs` con 0 fugas, `scripts/regression-core.cjs`, `scripts/regression-admin.cjs` y `next build --webpack`).

### 15 de diciembre de 2026 — Nueva pantalla Inicio visual y catálogo con fotos reales de los 92 drones, sin publicar

- **Fotos reales para los 92 modelos de drones (`scripts/fetch-drone-photos.mjs`, `public/images/drones/*`, `src/lib/dronePhotos.ts`, `src/lib/droneCatalog.ts`, `src/components/profile/DroneManager.tsx`):** eliminadas las ilustraciones SVG dibujadas por código y reemplazadas por fotografías reales descargadas de Wikimedia Commons (34 fotografías reales mapeadas a los 92 modelos + emparejamiento automático para drones guardados).
- **Nueva pantalla `Inicio` (`PLAN_INICIO_VISUAL.md`, `src/components/inicio/InicioHome.tsx`, `src/components/inicio/CompactFlightMap.tsx`, `src/app/page.tsx`, `src/components/ui/UserMenu.tsx`):** primera vista al entrar con selector de ubicación, selector rápido de dron con foto real (o acceso directo al catálogo), tarjeta hero de estado (`CONDICIONES FAVORABLES / PRECAUCIÓN / NO VOLAR` con viento, ráfagas y visibilidad), mapa compacto `500 m VLOS` sin bloquear scroll que abre `Mapa`, tarjeta `Mejor ventana hoy` con tira horaria, accesos rápidos a `Espacio aéreo` y `Actividad solar Kp`, tarjeta compacta `Satélites GNSS` al final y acceso directo a `Bitácora`. Se conserva `Vuelo` como análisis profundo, sin barra inferior y con las 5 secciones en el menú del usuario (`Inicio`, `Vuelo`, `Clima`, `Mapa`, `Bitácora`), 100 % trilingüe `ES/EN/PT-BR` y con telemetría `tab_inicio`.

### 15 de diciembre de 2026 — Sesiones revocables y correcciones de administración

- Cierre individual y global mediante revocación real de sesiones y tokens de renovación. El cierre global incluye al administrador que lo solicita. Las sesiones antiguas y anónimas quedan fuera del acceso privado, también al recargar y en las políticas de datos. Las comprobaciones del navegador se realizan al entrar, al recuperar foco y cada 30 segundos mientras esté visible.
- Migración `0012_reliability.sql` aplicada en Supabase. Nuevas funciones privadas de pagos y cierre, y función de comprobación de sesión propia. Las funciones administrativas solo admiten `service_role`. Las políticas de propiedad se conservan y se añade una condición restrictiva de sesión vigente.
- Registro de pago y activación del plan en una transacción, con identificador estable para reintentos y bloqueo por piloto. La renovación suma días desde el vencimiento vigente. El panel anuncia activación solo cuando el servidor la confirma.
- Totales de pagos calculados en base de datos sobre todo el historial, tanto en Facturación como en Resumen. La lista de Facturación sigue mostrando los últimos 200 registros del filtro.
- Bienvenida obligatoria permanece abierta si no se confirmó el guardado del perfil. El registro de actividad devuelve fallo cuando la inserción falla.
- El modo de desarrollo no puede desactivar la autenticación en producción. Se conserva Google y el código por correo, ambos con identidad de correo. Las cuentas, vuelos y documentos se conservan al revocar sesiones.
- Pruebas SQL con cambios sintéticos revertidos confirmaron renovación 60+30 días, reintento sin duplicado, reversión por fallo de activación, más de 200 pagos, permisos y rechazo de sesiones inexistentes. Pruebas de API en `scripts/regression-admin.cjs` incorporadas a las dos rondas de validación. Dos rondas completas consecutivas aprobadas con `node scripts/validate-core.cjs`, incluyendo TypeScript, ESLint, idiomas, regresiones y compilación webpack. Publicado en `5c2cb0c4f83354a9c2675bb6f8d211abb8994ea6`, despliegue `dpl_6maRQod8yCfTjykj6XSGhA1H7pwX` READY con alias `zefyrio.nodyt.com`. Cierre global ejecutado el 15 de diciembre a las 20:31 de Los Ángeles: 74 sesiones y 230 tokens revocados, cero restantes. `/api/health` HTTP 200, `/api/auth/session-status` HTTP 401 sin identidad y raíz redirigida a `/login` en navegador.

### 15 de diciembre de 2026 — Ficha 360° de usuario, Modo Soporte (Entrar como usuario) y Logbook en vivo, sin publicar

- **Logbook de actividad en tiempo real (`0011_activity_logbook.sql` aplicada en Supabase, `POST /api/telemetry/activity`, `GET /api/admin/activity`, `ActivityTab.tsx`, `VisitTracker.tsx`):** registra entradas, logins, cierres de sesión, funciones y clics en botones/enlaces con IP, país, ciudad, dispositivo y navegador/SO, con actualización automática cada 5 s en `/admin → Logbook en vivo`.
- **Ficha 360° del usuario (`GET /api/admin/users/[id]`, `UserDetailModal.tsx`):** 5 pestañas por piloto (`Resumen y Acciones`, `Vuelos`, `Drones y Spots`, `Licencias y Docs` con visor seguro de archivos vía URL firmada auditada `sign_file`, y `Actividad` individual).
- **Entrar como usuario — Modo Soporte (`POST /api/admin/actions` `impersonate_user`):** genera enlace temporal de 1 solo uso para abrir en ventana incógnito sin cerrar la sesión del Superadmin, exigiendo motivo para la bitácora de auditoría.

### 15 de diciembre de 2026 — Sin modo demo, Onboarding obligatorio (País/Perfil), Analítica de funciones y Cierre masivo de sesiones

- **Registro obligatorio (`src/app/login/page.tsx`, `src/app/demo/page.tsx`):** eliminado el botón «Probar demo sin cuenta» en `/login` y redirigido `/demo` → `/login`. Cualquier sesión anónima previa se cierra automáticamente al abrir la app.
- **Bienvenida rápida obligatoria (`src/components/ui/OnboardingGate.tsx`):** pantalla trilingüe (`ES/EN/PT-BR`) de 10 segundos para todo usuario que no tenga nombre y país en `pilot_profiles` (guarda nombre, país y ciudad).
- **Analítica de funciones y páginas más usadas (`0010_feature_analytics.sql` ya aplicada en Supabase, `POST /api/telemetry/event`, `src/lib/telemetry/trackFeature.ts`, `OverviewTab.tsx`):** mide pestañas principales (`Vuelo`, `Clima`, `Mapa`, `Bitácora`, `Windy`) y herramientas del Centro de Piloto, con ranking de usos y pilotos únicos en `/admin → Resumen`.
- **Cierre masivo de sesiones (`POST /api/admin/actions` `sign_out_all_users`, `AdminDashboard.tsx` → `Sistema`):** botón **«Cerrar sesión a todos»** que excluye a Superadmins y obliga al resto a iniciar sesión y completar su perfil/país.
- **Auditoría:** 2 rondas consecutivas limpias con `node scripts/validate-core.cjs` (`tsc`, `eslint`, `i18n-audit` 0 fugas, regresión y `next build --webpack` en 0 errores).

### 15 de diciembre de 2026 — Panel Superadministrador completo (Nivel SaaS)

- **Base de datos y seguridad (`src/lib/supabase/migrations/0009_superadmin_platform.sql`):** creadas las tablas `admin_user_meta`, `platform_visits`, `payments`, `support_tickets`, `global_announcements` y el enchufe futuro para cuentas de empresas (`organizations` y `organization_members`), todas con RLS estricto (solo servidor `service_role`). Configurado `SUPERADMIN_EMAILS=arexatc@gmail.com` en `.env.local`.
- **Registros, entradas reales y gráficas (`POST /api/telemetry/visit`, `src/components/VisitTracker.tsx`, `GET /api/admin/overview`, `OverviewTab.tsx`):** conteo privado de entradas únicas (visitantes, `/demo` y pilotos activos DAU/WAU/MAU), gráfica diaria `7d / 30d / 90d`, embudo de conversión, proveedores y top países.
- **Administración total de usuarios (`GET /api/admin/users`, `GET /api/admin/users/[id]`, `POST /api/admin/actions`, `UsersTab.tsx`, `UserDetailModal.tsx`):** listado paginado sin tope de 500, filtros combinables, ficha completa, confirmar correo manualmente, recuperación de clave, suspender/reactivar, forzar cierre de sesión, cambiar plan/vigencia/etiquetas, invitar usuarios, eliminar con doble confirmación (con bloqueo anti-auto-eliminación) y CSV completo.
- **Planes, pagos y facturación (`GET/POST/PATCH /api/admin/payments`, `BillingTab.tsx`):** KPIs de ingresos/MRR, registro manual de pagos (Nequi, PSE, transferencia, Stripe, etc.) con activación automática de plan y estructura lista para webhooks futuros.
- **Bandeja de soporte y comunicados (`POST /api/support/tickets`, `GET/PATCH /api/admin/tickets`, `SupportTicketForm.tsx`, `GET /api/announcements/active`, `GET/POST/PATCH/DELETE /api/admin/announcements`, `GlobalAnnouncementBanner.tsx`):** formulario trilingüe (`ES/EN/PT-BR`) integrado en `UserMenu.tsx` y `/login`, bandeja de tickets en `/admin` con contador de no leídos, y avisos globales activables desde `/admin`. Manual operativo en `MANUAL_SUPERADMIN.md`.
- **Pendiente de activación:** ejecutar `0009_superadmin_platform.sql` en Supabase y agregar `SUPERADMIN_EMAILS=arexatc@gmail.com` + `SUPABASE_SERVICE_ROLE_KEY` en Vercel (y `SUPABASE_SERVICE_ROLE_KEY` en `.env.local`). Publicación sujeta a aprobación explícita de César.

### 15 de diciembre de 2026 — Idiomas en fichas y puntos del mapa

- Las descripciones de obstáculos, alturas, elevaciones, sitios de vuelo libre y direcciones de viento usan el idioma activo ES/EN/PT. También se traducen los descriptores generados entre paréntesis en nombres de obstáculos, conservando nombres propios, códigos, frecuencias y cifras.
- Las capas de puntos de Leaflet se recrean al cambiar de idioma para actualizar el texto asociado a sus marcadores, sin volver a consultar los datos.
- Los límites y clases del espacio aéreo usan etiquetas trilingües. Las plantillas conocidas de restricciones de aeródromos, áreas protegidas y sitios sensibles tienen traducción. Se conserva íntegro y se identifica como original cualquier aviso externo sin traducción catalogada. Ya no se recortan las observaciones a 220 caracteres.
- Pruebas de regresión para los tres idiomas, nombres propios, frecuencias, unidades, direcciones cardinales, restricciones y escape HTML. Validación completa de dos rondas limpias con `node scripts/validate-core.cjs`, código 0. No se completó verificación visual en móvil.

### 15 de diciembre de 2026 — Correcciones locales de fiabilidad, sin publicar

- Preparación de publicación autorizada por César. El reporte de misión compacta la portada para conservar el QR en ella y agrupa sus siete secciones para evitar cortes dentro de bloques que caben en una hoja. Los títulos se mantienen con el contenido y las filas de checklist y firmas evitan cortes internos. Comprobada la generación HTML en ES, EN y PT. Pendiente confirmación visual de impresión en el navegador del usuario.

- El resumen de espacio aéreo rechaza respuestas HTTP fallidas o mal formadas y exige confirmación explícita antes de marcar la consulta como verificada.
- El registro aplica el margen de espacio aéreo configurado por el piloto. La importación CSV procesa todas las filas para conservar máximos y la última batería válida. Los horarios del formulario conservan los segundos.
- La sincronización combina los vuelos por identificador. El límite de caché conserva todos los registros pendientes. Si fallan nube y almacenamiento local, crear o editar rechaza el guardado y el formulario mantiene los datos y permite reintentar con el mismo identificador.
- Eliminar exige confirmación del servidor y muestra el fallo en la bitácora. Se conserva el registro cuando la solicitud falla. La eliminación sin conexión queda pendiente de una cola persistente de operaciones.
- El pronóstico horario contempla viento sostenido y tolerancia a lluvia. Para la referencia de 80 m, que la serie actual no incluye, muestra datos pendientes. Las alertas consultan los límites del piloto y su dron habitual, incluyen temperatura, nubosidad y viento de superficie y omiten el envío si no pueden recuperar la configuración.
- No se adjunta meteorología a un registro sin coordenadas válidas de ambos lugares. Sigue pendiente restringir la asociación por hora real de lectura.
- Pruebas reproducibles en `scripts/regression-core.cjs`. Comprobación completa de dos rondas en `scripts/validate-core.cjs`. Prueba de navegación con fallos simulados y configuración local aislada en `playwright.reliability.config.ts`. Esta configuración activa únicamente para su servidor local la opción de pruebas de autenticación existente.
- Corrección del pronóstico de 24 h en móvil. El cuerpo de los paneles conserva la altura de sus tarjetas y desplaza el contenido verticalmente, evitando que el pronóstico se comprima dentro del panel. El pronóstico conserva su altura y muestra un aviso trilingüe cuando no hay datos. La captura adjunta no pudo leerse desde Library, por lo que el diagnóstico se basa en el código.
- Validación final posterior al ajuste móvil y a las correcciones de alertas completada. `node scripts/validate-core.cjs` terminó con código 0 y dos rondas completas limpias de tipos, ESLint, traducciones, regresión y compilación con webpack. La prueba de demo autenticada no pudo completarse porque el servicio de autenticación no respondió desde el entorno. Playwright tampoco pudo completar la navegación local en Edge por cierre del proceso de navegador. No se verificaron envíos push reales ni escrituras con una cuenta de producción.
- La estabilización continúa con revisión previa al despegue, persistencia del temporizador y adjuntos, cobertura por capa y reportes basados en la revisión guardada. Este bloque no cierra todos los hallazgos de `PLAN_MISION_ZEFYRIO.md`.

### 15 de diciembre de 2026 · Publicado · Colombia 100 % Libre de OpenAIP (142 Obstáculos Comerciales OSM + Infraestructura Aeronáutica Aerocivil)

- **Obstáculos comerciales para Colombia ([co-obstacles.geojson](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/public/data/aip/co-obstacles.geojson), [build-co-obstacles-infra.mjs](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/scripts/aip/build-co-obstacles-infra.mjs), [openaip-points/route.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/app/api/openaip-points/route.ts)):** reemplazados los 56 obstáculos no comerciales de OpenAIP en Colombia por **142 obstáculos altos** (torres, mástiles de telecomunicaciones, chimeneas, aerogeneradores y edificios ≥ 30 pisos) de OpenStreetMap (licencia ODbL apta para uso comercial).
- **Infraestructura aeronáutica oficial de Aerocivil ([co-navaids.geojson](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/public/data/aip/co-navaids.geojson)):** integradas las 18 estaciones oficiales de `UAS_WEBLAYER/100` (`INFRAESTRUCTURA_AERONAUTICA`) deduplicadas contra los VOR/ILS/Radares existentes (+8 estaciones nuevas, total **122 estaciones oficiales**).
- **Auditoría (2 rondas limpias + prueba en vivo):** Ronda 1 y Ronda 2: `tsc --noEmit` (0), `eslint` (0), `next build --webpack` (OK). Prueba en vivo sobre Bogotá: `CO_OBS_SOURCE=file` (24 obstáculos en 25 km, cero OpenAIP) y `CO_NAV_SOURCE=file` (12 estaciones Aerocivil en 30 km).

### 15 de diciembre de 2026 · Publicado · Menú Superior Consistente en Modo Mapa + Ficha AIP y Clima Local en Aeródromos sin METAR

- **Menú consistente en Mapa ([page.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/app/page.tsx)):** la barra de pestañas en escritorio (`Vuelo | Clima | Mapa | Bitácora`) ahora permanece fija y con el mismo diseño tanto en el mapa aeronáutico como en la capa de viento animado.
- **Aeródromos sin METAR enriquecidos y menos ruido en el mapa ([InteractiveMapView.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/map/InteractiveMapView.tsx), [SmartAirportMarker.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/map/SmartAirportMarker.tsx)):**
  - Las pistas secundarias sin METAR ahora solo aparecen al acercar el mapa (`zoom ≥ 10`), evitando saturar la vista general en Honduras, México, Colombia y Brasil.
  - Al tocar cualquier aeródromo sin METAR se muestra su **Ficha AIP** (coordenadas ARP en DMS y decimal con botón copiar, elevación en m y ft MSL, tipo de pista, regla oficial de exclusión para drones, autoridad y ciclo AIRAC) junto con el **clima local estimado en vivo** (viento, ráfagas, dirección, visibilidad, temperatura/rocío y nubosidad) en lugar de cajas vacías, 100 % en `ES / EN / PT-BR`.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1 y Ronda 2: `tsc --noEmit` (0), `eslint` (0), `node scripts/i18n-audit.mjs` (0/0), auditoría PT (`0` faltantes), `next build --webpack` (OK).

### 15 de diciembre de 2026 · Publicado · Verificación QR Criptográfica (HMAC-SHA256) + PDFs Carta (Bitácora, Hoja de Vida 2 columnas, Carnet, Cotizador) + Catálogo Visual de 92 Drones + Pasaporte en Tabs + Auditoría Forense ES/EN/PT-BR

- **Verificación oficial por código QR (`HMAC-SHA256`) ([reportVerifyServer.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/reportVerifyServer.ts), [verify/page.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/app/verify/page.tsx), [api/verify/sign/route.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/app/api/verify/sign/route.ts), [api/verify/route.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/app/api/verify/route.ts), [missionReportPrint.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/missionReportPrint.ts), [proxy.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/proxy.ts)):** cada Reporte de Misión PDF lleva en la portada un código QR escaneable con firma criptográfica `HMAC-SHA256`; el cliente escanea sin iniciar sesión, confirma autenticidad en `/verify`, compara todos los datos y puede imprimir/guardar su copia PDF oficial.
- **Bitácora PDF Tamaño Carta horizontal + CSV trilingüe ([logPrint.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/logPrint.ts), [FlightLog.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/telemetry/FlightLog.tsx)):** rediseño completo del PDF de bitácora con encabezado aeroespacial, 4 tarjetas KPI y tabla legible en `ES/EN/PT`; CSV también exportado en el idioma activo.
- **Hoja de Vida (CV) profesional a 2 columnas Tamaño Carta ([courses.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/courses.ts), [CoursesManager.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/profile/CoursesManager.tsx)):** columna lateral oscura (foto/iniciales, contacto, estadísticas verificadas, especialidades, zonas operadas) y columna principal ejecutiva (perfil profesional automático, licencias, cursos y flota) 100 % en `ES/EN/PT`.
- **Carnet de Inspección PDF Tamaño Carta + Pasaporte de Piloto en 3 Tabs ([carnetPrint.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/carnetPrint.ts), [InspectionWallet.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/profile/InspectionWallet.tsx), [passport.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/passport.ts), [PilotPassport.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/profile/PilotPassport.tsx)):** Carnet anverso/reverso en Carta traducido a `ES/EN/PT`; Pasaporte reorganizado en 3 pestañas (`Logros | Carrera | Lugares`) a ancho completo sin scroll largo, con los 10 rangos y 18 logros traducidos.
- **Catálogo Visual de 92 Drones + Baterías y Mantenimiento ([DroneManager.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/profile/DroneManager.tsx), [BatteryManager.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/profile/BatteryManager.tsx), [batteries.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/batteries.ts)):** tarjetas visuales con ilustraciones aeroespaciales por categoría (`Micro`, `Consumo`, `Pro/Cine`, `Enterprise`, `Agrícola`, `FPV`, `Ala fija`), filtros rápidos y traducción completa `ES/EN/PT` en drones, baterías y tareas de mantenimiento.
- **Cotizador con moneda automática por país + Menú y Buscador mejorados ([quotes.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/quotes.ts), [QuoteCalculator.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/profile/QuoteCalculator.tsx), [UserMenu.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/ui/UserMenu.tsx), [LocationSearchSheet.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/ui/LocationSearchSheet.tsx), [ProfileSheet.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/profile/ProfileSheet.tsx)):** moneda y tarifas base automáticas según país registrado (`USD`, `COP`, `MXN`, `BRL`, `HNL`, `EUR`, `ARS`, `CLP`, `PEN`), `Configuración y límites` como tarjeta igual a las demás, banderas reales a color en menú y buscador a pantalla completa.
- **Auditoría forense ES/EN/PT-BR (2 rondas limpias consecutivas + prueba en vivo):** Ronda 1 y Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0), auditoría forense PT (`106/106` claves, `0` faltantes, `0` textos sin PT), `next build --webpack` (OK). Prueba en vivo `POST /api/verify/sign` + `GET /api/verify` (firma válida OK, alteración rechazada con `invalid_signature`, `/verify` HTTP 200).

### 15 de diciembre de 2026 · Publicado · Reporte de Misión Tamaño Carta con Portada de Maestría (ES/EN/PT) + Motor PDF Iframe + Registrar Misión en 4 Pestañas + Checklists Trilingües

- **Reporte de Misión PDF premium tamaño Carta ([missionReportPrint.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/missionReportPrint.ts), [printHtml.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/printHtml.ts)):**
  - Formato **US Letter (`8.5 × 11 in`)** con **Portada ejecutiva estilo tesis de maestría** (Página 1 completa con banda aeroespacial, folio, 4 KPIs y ficha de autoría) + cuerpo técnico en Página 2+.
  - 100 % en el idioma del usuario (`ES / EN / PT-BR`) incluyendo portada, secciones 1–7, clima, espacio aéreo, matriz de riesgo y checklists.
  - Nuevo motor de impresión/exportación PDF por `<iframe>` dedicado para que `Descargar / Imprimir PDF` abra siempre el diálogo nativo de Guardar como PDF sin descargar `.html`.
- **Registrar Misión en 4 pestañas ([FlightForm.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/log/FlightForm.tsx)):** organizado en `Misión | Vuelo | Seguridad | Evidencia` (sin scroll interminable) con botones de Guardar / PDF siempre visibles.
- **Checklists y Bitácora 100 % trilingües ([mission.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/mission.ts), [FlightLog.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/telemetry/FlightLog.tsx)):** traducidos los 8 ítems de Pre-vuelo, los 6 ítems de Post-vuelo, el cronómetro de misión activa y la tarjeta expandida de cada vuelo.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0), `next build --webpack` (OK). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0).

### 15 de diciembre de 2026 · Publicado · Rediseño Daylight + GNSS Vertical a Pantalla Completa + Cero Fugas en Kp, Airspace, Conditions, 8 días y Mapa

- **Luz del día / Daylight a pantalla completa ([FlightWindow.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/telemetry/FlightWindow.tsx), [FlightHome.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/vuelo/FlightHome.tsx)):** arco solar SVG animado, tiempo restante de luz, Amanecer / Mediodía / Atardecer y **4 tarjetas clicables** de Golden Hour y Blue Hour con ajustes pro de cámara/dron (`WB`, `ND`, `ISO` y consejo operativo) en ES/EN/PT.
- **Satélites GNSS vertical a pantalla completa ([GnssHours.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/weather/GnssHours.tsx)):** tarjeta hero, desglose por constelación (`GPS`/`GLONASS`/`Galileo`/`BeiDou`) y cobertura vertical hora por hora (24 h) llenando toda la pantalla en ES/EN/PT.
- **Traducciones finales en vistas internas (`KpMultiSourcePanel.tsx`, `KpTimelineScrubber.tsx`, `NotamAlert.tsx`, `WeatherCards.tsx`, `FlightPerformanceCards.tsx`, `ForecastBar8Day.tsx`, `WindForecastTable.tsx`, `localizeDynamic.ts`, `page.tsx`):** traducidas las 3 redes de Kp, pronóstico Kp (`Today`/`Estimated`/`Min.`/`Max.`), `Visual obstacle check`, `Feels like`/`Rain`/`Cloud cover`/`Dry air for optics`/reserva RTH, días de la semana y tarjeta expandida de 8 días, `Hour` en tabla de viento y botones `Viento`/`Mapa` sobre el mapa.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0), `next build --webpack` (OK). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0).

### 15 de diciembre de 2026 · Publicado · Cero Espanglish en Análisis + Diseño Escritorio + Controles +/- Mapa + Login + Copiar GPS

- **Cero espanglish en el modal de Análisis ([factors.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/api/factors.ts), [StatusFactorsModal.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/telemetry/StatusFactorsModal.tsx), [localizeDynamic.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/i18n/localizeDynamic.ts)):** traducidos los 11 factores (`Gusts`, `Surface wind`, `Rain`, `Visibility`, `Ceiling (est.)`, `Cloud cover`, `Temperature`, `Dew point`, `GPS accuracy`, `No GPS`, `Kp Index`), frase completa de espacio aéreo sin verificar en EN/PT y agregadas unidades faltantes (`≥ 3 km`, `≥ 400 ft`).
- **Diseño de escritorio y copiar GPS ([page.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/app/page.tsx)):** contenedor ancho en escritorio (`md:w-[min(94vw,920px)]`) con barra de navegación superior (`Vuelo | Clima | Mapa | Bitácora`) y botón de 1 toque para copiar coordenadas GPS.
- **Mapa ([InteractiveMapView.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/map/InteractiveMapView.tsx)):** controles flotantes visibles `+` / `−` de zoom y aviso de radar traducido.
- **Login ([login/page.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/app/login/page.tsx)):** validación de correo en el idioma elegido (`noValidate`), textos 100 % trilingües, enlaces en términos/privacidad y botón `"Probar demo sin cuenta →"`.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0), `next build --webpack` (OK). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0).

### 15 de diciembre de 2026 · Publicado · Bloque 3 (Fase A): Tarjeta 9:16 para Instagram/WhatsApp + Matriz de Riesgo Pre-vuelo y Radio de Misión

- **Tarjeta 9:16 compartible ([flightStoryCard.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/flightStoryCard.ts), [FlightLog.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/telemetry/FlightLog.tsx)):** botón `Story 9:16` en cada vuelo de la Bitácora que genera en el dispositivo una tarjeta PNG `1080×1920` con diseño aeroespacial, lista para compartir directo a Instagram Stories / WhatsApp o descargar (lugar, coordenadas, dron, duración, altura máx., baterías, fotos, viento/ráfagas/Kp/temp, espacio aéreo y piloto; costo servidor `\$0`).
- **Matriz de Riesgo pre-vuelo y Radio de Misión ([mission.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/mission.ts), [FlightForm.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/components/log/FlightForm.tsx), [missionReportPrint.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/missionReportPrint.ts)):** evalúa entorno (`rural`/`suburbano`/`urbano`), presencia de personas (`despejado`/`pocas`/`multitud`) y complejidad (`VLOS`/`obstáculos`/`nocturno`), calcula automáticamente `BAJO / MEDIO / ALTO`, guarda el radio de operación en metros y lo imprime en el **Reporte de Misión PDF**.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0), `next build --webpack` (OK). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0).

### 15 de diciembre de 2026 · Publicado · Capas Oficiales Extra de Brasil (DECEA) y Colombia (Aerocivil / RUNAP)

- **Brasil — DECEA oficial (`scripts/aip/build-br-extra.mjs`, `public/data/aip/br-ctl.geojson`, `br-navaids.geojson`, `br-obstacles.geojson`):**
  - **147 espacios controlados (`CTR`, `TMA`, `ATZ`)** integrados en el mapa y motor de decisión (`584 KB`).
  - **272 radioayudas oficiales (`VOR`, `NDB`, `DME`)** (`60 KB`).
  - **7,598 obstáculos oficiales OPEA ≥ 100 m** filtrados de 224,975 registros (`1.4 MB`).
- **Colombia — Aerocivil / RUNAP oficial (`scripts/aip/build-co-official.mjs`, `public/data/aip/co-pa.geojson`, `co-navaids.geojson`):**
  - **1,556 Áreas Protegidas oficiales** (`58` Parques Nacionales Naturales + `1,837` RUNAP deduplicadas y simplificadas a `1.6 MB`).
  - **114 radioayudas oficiales de la Aerocivil** (`51` VOR + `49` ILS + `16` radares, `18 KB`), reemplazando la copia no comercial de OpenAIP.
- **Conexión en servidor (`src/lib/aipBackup.ts`, `src/app/api/openaip-points/route.ts`):** prioridad automática a las capas oficiales de `BR` y `CO` sin dependencia no comercial de OpenAIP.
- **Auditoría (2 rondas limpias consecutivas):**
  - Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0), `next build --webpack` (OK).
  - Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0) + verificación en vivo en São Paulo (`597` zonas incl. `18` CTR/TMA, `2,047` obstáculos, `21` radioayudas) y Bogotá (`593` zonas incl. `235` áreas protegidas RUNAP, `23` radioayudas Aerocivil).

### 15 de diciembre de 2026 · Publicado · Traducción 100 % Trilingüe + Veredictos Seguros + QA Críticos/Altos (`ZEF-01`–`ZEF-12`) + OpenAIP Global + Catálogo 92 Drones

- **Traducción 100 % verificada (`scripts/i18n-audit.mjs`):** escáner automático que garantiza **0 componentes sin `useTranslation`** y **0 cadenas JSX/atributos en español sin traducir**.
- **Nuevos veredictos legales y claros (`es.ts`, `en.ts`, `pt.ts`):** `APTO PARA VOLAR / NO VOLAR AQUÍ` (`GOOD TO FLY / DO NOT FLY HERE` · `APTO PARA VOAR / NÃO VOAR AQUI`) en reemplazo de *Despegue autorizado / Vuelo cancelado*.
- **Correcciones Críticas del QA (`ZEF-01`–`ZEF-05`):**
  - `ZEF-01` (`FlightHome.tsx`): estado de carga inmediato (`ACTUALIZANDO UBICACIÓN…`) al cambiar de ciudad; nunca se muestra el GO/NO-GO de la ciudad anterior.
  - `ZEF-02` (`InspectionWallet.tsx`): el Carnet muestra `Documentación incompleta` (en naranja con la lista exacta de faltantes) si faltan nombre, licencia RPAS, certificado médico o seguro RC.
  - `ZEF-03` (`api/aero/route.ts`): METAR y TAF desacoplados con `hours=3` y ampliación automática si no hay estación cercana; Bogotá devuelve `SKBO` en el panel igual que en el mapa.
  - `ZEF-04` (`NoFlyZones.tsx`, `NotamAlert.tsx`): eliminados duplicados de zonas restringidas dentro de NOTAMs, orden monótono por distancia, leyenda de colores/candados, buscador, filtros (`Todas`/`Crítico`/`Precaución`) y paginación de 20 en 20.
  - `ZEF-05` (`FlightHome.tsx`, `localizeDynamic.ts`): en puntos sin cobertura de espacio aéreo se aclara explícitamente que no se puede confirmar la legalidad del vuelo (sin frases que parezcan GO).
- **Correcciones Altas del QA (`ZEF-06`–`ZEF-12`) + validaciones:**
  - `ZEF-06` (`FlightLog.tsx`, `ProfileSheet.tsx`, `QuoteCalculator.tsx`): reemplazo de `window.confirm` por confirmación en 2 toques en pantalla para borrar vuelos, documentos y cotizaciones.
  - `ZEF-07` (`PushNotificationManager.tsx`): límite de 8 s en Service Worker, suscripción push y API para que Activar alertas nunca se quede colgado.
  - `ZEF-08` (`ProfileSheet.tsx`): validación que impide guardar documentos completamente vacíos.
  - `ZEF-11` y `ZEF-12` (`LocationSearchSheet.tsx`, `InteractiveMapView.tsx`): ocultado dato centinela `-9,999 m`, búsqueda directa por coordenadas decimales (`4.6097, -74.0817`) y DMS, marcador del mapa siempre actualizado al punto seleccionado y aviso de zoom oculto cuando ya hay zonas visibles.
  - Validación de rango `0–100 %` en descuentos del Cotizador y mensajes claros de rango en Bitácora (`FlightForm.tsx`).
- **Mejoras de Producto (Fase A):** OpenAIP global paginado (hasta 6,000 zonas/país; Madrid devuelve 90 zonas sin `too_big`), capas `TMA` y `Militar` activas por defecto, catálogo de 92 drones con autocompletado (`droneCatalog.ts`, `DroneManager.tsx`), selector rápido de dron en 1 toque y brújula visual de viento (`FlightHome.tsx`), escala Beaufort (`units.ts`) y margen extra personalizable para zonas prohibidas (`airspaceDecision.ts`, `ProfileSheet.tsx`).
- **Auditoría (2 rondas limpias consecutivas):**
  - Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0), `next build --webpack` (OK).
  - Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0), `node scripts/i18n-audit.mjs` (0/0) + Playwright móvil `390×844` en vivo (`ZEF-03 Bogotá METAR hasSKBO=true`, `OpenAIP Madrid total=90`, `EN/PT hasNewVerdict=true, homeLeak=NONE, windLeak=NONE`, `ZEF-12 Coords found=true`, `0 page errors`).

### 15 de diciembre de 2026 · Publicado · Auditoría Forense de Traducción (`🇨🇴 ES` | `🇺🇸 EN` | `🇧🇷 PT`) — 0 fugas en veredictos y tarjetas

- **Traductor dinámico instantáneo ([localizeDynamic.ts](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/lib/i18n/localizeDynamic.ts)):** traduce al instante (sin recargar APIs) todos los mensajes generados por `telemetry.ts`, `airspaceDecision.ts`, `derive.ts` y `bestHours.ts` (incluyendo frases combinadas de espacio aéreo + clima como *«Condiciones dentro de tus límites…»*).
- **Correcciones forenses (`FlightHome.tsx`, `StatusFactorsModal.tsx`, `WeatherCards.tsx`, `FlightPerformanceCards.tsx`, `InteractiveMapView.tsx`, `BestHours.tsx`, `page.tsx`):** traducidas las 32 capas del menú del Mapa, tarjeta de estado (`Condiciones de vuelo` / `Revisando el espacio aéreo`), `Hoy`/`Ayer` en el índice Kp, `Mi posición`, `HELIPORT`/`HELIPONTO`, autonomía real de batería y modal de factores.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build --webpack` (OK), barrido forense Playwright móvil `390×844` en EN y PT-BR (**0 fugas detectadas**, 0 errores). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Mapa Oficial de Brasil (DECEA ICA 100-40/2026 + ANAC + CNUC/MMA)

- **8,047 zonas oficiales generadas (`scripts/aip/build-br-zones.mjs`, `public/data/aip/br*.geojson`, `br-airports.json`, `aipBackup.ts`, `airspaces/route.ts`, `InteractiveMapView.tsx`):**
  - **541 zonas oficiales `ENR 5.1` de DECEA** (`br.geojson`, 311 KB — AMDT 23/2026 vigente 26-NOV-2026): prohibidas (`SBP`), restringidas (`SBR`) y peligrosas (`SBD`) con límites verticales y arcos reales.
  - **6,485 zonas de aeródromos y helipontos de ANAC** (`br-ad.geojson`, ICA 100-40/2026): 465 aeródromos públicos cadastrados con círculo NO-GO ZEA (`1,740 m`) + anillo escalonado de precaución ZEA (`1,740–3,570 m`, 100–300 ft AGL / SARPAS), 3,935 aeródromos privados (`1,740 m`) y 1,620 helipontos (`1,130 m` VFR / `1,740 m` IFR).
  - **1,021 Unidades de Conservación de Protección Integral** (`br-pa.geojson`, 914 KB — CNUC/MMA ago-2025, licencia CC-BY; simplificadas desde 46 MB a 914 KB).
  - **465 marcadores de aeropuertos públicos de Brasil** cargados en el mapa desde `br-airports.json` (solo 39 KB).
  - Las carpetas `scripts/aip/sources/*/raw/` (90 MB de archivos crudos de MX y BR) siguen excluidas en `.gitignore` y nunca se suben a Git.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build --webpack` (OK). Ronda 2: Playwright móvil `390×844` en São Paulo (**827 polígonos** de espacio aéreo y **27 marcadores** de aeropuertos, 0 errores) + API en vivo (São Paulo: 648 zonas; Río de Janeiro: 291 zonas) + `tsc --noEmit` (0) + `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Traducción Trilingüe (`🇨🇴 ES` | `🇺🇸 EN` | `🇧🇷 PT`) en Sub-pantallas del Centro de Piloto

- **Sub-pantallas traducidas (`BatteryManager.tsx`, `QuoteCalculator.tsx`, `PilotPassport.tsx`, `SpotsManager.tsx`, `CoursesManager.tsx`, `ProfileSheet.tsx`):** Baterías, Cotizador e Ingresos, Pasaporte de Piloto, Mis Spots, Cursos y Hoja de Vida PDF, y Configuración y Límites (incluyendo `🇧🇷 Português (Brasil)` en el selector de idioma dentro de Configuración).
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build --webpack` (OK). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Traducción Trilingüe Completa (`🇨🇴 ES` | `🇺🇸 EN` | `🇧🇷 PT`) en Clima, Mapa, Bitácora, Analítica, Carnet y Login

- **Clima (`ForecastCards.tsx`, `ForecastBar8Day.tsx`, `WindForecastTable.tsx`, `BestHours.tsx`):** tarjetas horarias, pronóstico de 8 días (con fechas localizadas), tabla de viento 24 h y mejores horas para volar traducidos a español, inglés y portugués de Brasil.
- **Mapa (`InteractiveMapView.tsx`):** grupos del menú de capas (*Zonas dron*, *Espacio aéreo*, *Tráfico y aeropuertos*, *Mapa y clima*) traducidos a los 3 idiomas.
- **Bitácora y Analítica (`FlightLog.tsx`, `FlightAnalytics.tsx`):** botones de misión (*Iniciar misión*, *Registrar vuelo*, *Terminar y hacer post-vuelo*), estado vacío, horas acumuladas, evolución Día/Mes/Año y botones de compartir/PDF traducidos a ES/EN/PT-BR.
- **Carnet y Login (`InspectionWallet.tsx`, `login/page.tsx`):** Carnet de inspección y pantalla de inicio de sesión traducidos a los 3 idiomas, con selector compacto de 3 banderas (`🇨🇴 ES` | `🇺🇸 EN` | `🇧🇷 PT`) visible desde el Login.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build --webpack` (OK). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Buscador estilo Meteoblue, Aeropuertos de México en el Mapa y Selector de 3 Idiomas con Banderas (`🇨🇴 ES` | `🇺🇸 EN` | `🇧🇷 PT`)

- **Aeropuertos y etiquetas de México en el mapa (`InteractiveMapView.tsx`, `openaip.ts`):**
  - El mapa ahora carga los **69 aeropuertos principales** y los **494 aeródromos vigentes de México** (`/data/aip/mx-ad.geojson`) directamente como marcadores clicables, además de Colombia y Honduras.
  - Los aeropuertos principales se muestran desde `zoom >= 5` (y todos los aeródromos desde `zoom >= 8`), resolviendo la ausencia de aeropuertos en el norte de México cuando no hay reporte METAR en vivo.
  - Se generalizaron las etiquetas de zonas de aeropuerto/aeródromo/helipuerto en `openaip.ts` para no mostrar distancias fijas de Honduras sobre las zonas de México (que muestran su regla `9.2 km NOM-107`).
- **Buscador interactivo estilo Meteoblue (`LocationSearchSheet.tsx`, `page.tsx`):**
  - Al escribir (desde 2 letras), despliega una lista en tiempo real de hasta 30 lugares coincidentes con **bandera del país**, **nombre**, **región/distrito**, **elevación (`m s.n.m.`)**, **coordenadas (Lat/Lon)** y **paginación** (8 por página), además de detectar códigos de aeropuerto OACI de 4 letras en la primera fila.
- **Portugués de Brasil (`pt`) y selector de 3 banderas (`🇨🇴 ES` | `🇺🇸 EN` | `🇧🇷 PT`) (`pt.ts`, `useStore.ts`, `useTranslation.ts`, `UserMenu.tsx`, `page.tsx`, `FlightHome.tsx`, `FlightPerformanceCards.tsx`, `ProfileSheet.tsx`, `BestHours.tsx`, `FlightLog.tsx`):**
  - Botón prominente de 3 banderas en el menú principal justo debajo de *Secciones*, *Centro de Piloto* y *Configuración y límites*, persistente en el dispositivo y con traducción en español, inglés y portugués de Brasil.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build --webpack` (OK), Playwright móvil `390×844` en `/demo` (3 banderas visibles, cambio ES/EN/PT-BR, buscador «la palma» con múltiples resultados y elevación, mapa en Monterrey México con **59 polígonos** de espacio aéreo y **26 marcadores** de aeropuertos, 0 errores). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build --webpack` (OK).

### 15 de diciembre de 2026 · En copia de prueba · Traducción ES / EN (Fase 1: idioma persistente, Menú, Pestañas, Buscador, Vuelo y Mi Perfil)

- **Selector `ES | EN` funcional y persistente (`useStore.ts`, `useTranslation.ts`, `UserMenu.tsx`):** nuevo botón `ES | EN` dentro del menú principal que guarda el idioma en el dispositivo (`localStorage`) y actualiza `html[lang]`.
- **Pantallas traducidas en Fase 1 (`page.tsx`, `UserMenu.tsx`, `FlightHome.tsx`, `FlightPerformanceCards.tsx`, `ProfileSheet.tsx`):** navegación principal, tarjetas 2×2 del Centro de Piloto, buscador, pestañas de Clima y Bitácora, pantalla completa de Vuelo (tarjetas de Viento, Kp, METAR, Espacio aéreo, Condiciones, Luz del día, Satélites GNSS y títulos de hojas), tarjetas de Punto de Rocío / Altitud de Densidad y menú de Mi Perfil.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build --webpack` (OK), Playwright móvil `390×844` (cambio ES→EN, traducción de Menú + Vuelo y persistencia tras recargar, 0 errores). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Mapa Oficial de México (NOM-107), Menú en tarjetas 2×2 sin scroll, Carnet minimalista, Baterías (-1/+1) + Mantenimiento administrable y Cursos/Hoja de Vida PDF

- **Mapa Oficial de México (`scripts/aip/build-mx-zones.mjs`, `public/data/aip/mx*.geojson`, `aipBackup.ts`, `airspaces/route.ts`):**
  - **1,208 zonas oficiales (solo 1.4 MB total)** según **NOM-107-SCT3-2019**: 145 zonas `ENR 5.1` de SENEAM (Zócalo, Marte, Santa Fe, reclusorios, Laguna Verde), 69 aeropuertos principales `AD 2` con radio NO-GO de 9.2 km + **anillo de PRECAUCIÓN 9.2–18.5 km (máx. 100 m AGL)**, 494 aeródromos vigentes AFAC (9.2 km), 201 helipuertos vigentes AFAC (900 m) y 230 Áreas Naturales Protegidas CONANP 2024 (simplificadas de 20 MB a 338 KB).
  - Las zonas oficiales `ENR 5.1` de México y Honduras ahora reemplazan siempre a las copias de OpenAIP en `/api/airspaces`.
  - `.gitignore` excluye `scripts/aip/sources/*/raw/` para nunca subir archivos crudos de 20 MB a Git.
- **Menú principal compacto en tarjetas 2×2 sin scroll (`UserMenu.tsx`):** tarjetas *Piloto*, *Equipo*, *Carnet* y *Cotizador* ordenadas por importancia + *Configuración y límites* afuera.
- **Carnet de Inspección minimalista (`InspectionWallet.tsx`, `ProfileSheet.tsx`):** muestra **solo el Carnet** (Anverso y Reverso juntos en la misma pantalla) con únicamente **«Editar datos»** (te lleva a *Mi perfil*, único lugar para editar) e **«Imprimir PDF»**.
- **Baterías y Mantenimiento Preventivo (`BatteryManager.tsx`, `batteries.ts`):** botones **`−1`** y **`+1` ciclo** en cada batería, y mantenimiento preventivo 100 % administrable (crear tareas con intervalo en horas, registrar revisiones con nota y ver historial por dron).
- **Cursos RPAS y Hoja de Vida PDF (`CoursesManager.tsx`, `courses.ts`, `ProfileSheet.tsx`):** registro de 12 especializaciones con drones (fotogrametría, termografía, LiDAR, HSE, nocturno, BVLOS, agricultura, etc.) + exportación en 1 toque de **Hoja de Vida RPAS (PDF)** automática.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build --webpack` (OK), Playwright móvil `390×844` (Carnet minimalista, Cursos + Hoja de Vida PDF, Baterías -1/+1 + Mantenimiento con historial, 0 errores) y verificación en vivo de `/api/airspaces` en Ciudad de México (`181` zonas MX, Zócalo, Marte y 5 anillos 18.5 km activos). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Corrección de Impresión PDF móvil/PWA y sesión Google en Perfil/Carnet

- **Impresión PDF confiable en celular y PWA (`printHtml.ts`, `globals.css`):** al tocar *Imprimir PDF* (en Carnet, Cotizador, Pasaporte o Reporte de Misión) ahora abre una **vista previa limpia en pantalla completa** con barra superior fija: **«Imprimir / PDF»** (100 % síncrono al toque para que Safari/Chrome móvil no lo bloquee) y **«Descargar»** (archivo HTML listo para abrir/compartir incluso si la app instalada bloquea `window.print()`).
- **Sesión de Google en Perfil y subida de foto (`pilot.ts`, `usePilotData.ts`, `InspectionWallet.tsx`, `ProfileSheet.tsx`):** `currentUserId()` ahora lee primero la sesión hidratada local (`getSession()`) evitando carreras al abrir la app; `usePilotData` ahora escucha `INITIAL_SESSION` y `TOKEN_REFRESHED` (antes solo `SIGNED_IN`); al subir foto en el Carnet verifica la sesión real en vivo y muestra el motivo exacto si Storage falla.
- **Compilación Next.js (`src/app/api/forecast/route.ts`):** quitado `export` innecesario de la función interna `parseMetNoHourly` para cumplir la regla estricta de rutas Next.js.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build --webpack` (OK), Playwright móvil `390×844` (OK: vista previa imprimible Anverso/Reverso, impresión síncrona, cierre y repetición 2x, 0 errores). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Carnet de Piloto RPAS doble cara (Anverso y Reverso) con foto directa e impresión PDF CR80

- **Foto tipo carnet en 1 toque (`InspectionWallet.tsx`):** recuadro vertical 3:4 clickeable y botón «Subir / cambiar foto» directo dentro del Carnet (con vista previa instantánea y guardado en Supabase Storage).
- **Dos caras en pantalla (`Anverso` | `Reverso`):** el Anverso muestra foto, nombre, documento, ciudad/país, horas y licencia RPAS con vencimiento; el Reverso muestra aeronave principal (matrícula, serie, MTOW), certificado médico, póliza de seguro RC, teléfono de emergencia y registro de operador.
- **Impresión / PDF ambos lados (`carnetPrint.ts`):** botón «Imprimir PDF» que genera Anverso y Reverso a tamaño credencial estándar **CR80 (85.6 × 54 mm)** con línea punteada de recorte y espacio de firma, listo para imprimir y plastificar.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build` (OK), Playwright móvil `390×844` (OK: foto, Anverso, Reverso y PDF doble cara verificados, 0 errores). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Mejoras UX: Cotizador claro + PDF repetible, Pasaporte por rangos (10 niveles / 18 hitos), Carnet editable y Mi Perfil organizado

- **Cotizador e ingresos (`QuoteCalculator.tsx`, `printHtml.ts`, `quotes.ts`):** guardado instantáneo optimista con botón claro «Guardar cotización» y confirmación visual; botón «Editar» en cotizaciones guardadas; selector explícito de 4 etapas (`1. Borrador` → `2. Enviada` → `3. Aprobada` → `4. Pagada`, que suma al ingreso del mes al instante); exportación a PDF corregida para conservar el gesto táctil en móvil y permitir exportar cuantas veces se quiera.
- **Pasaporte de Piloto gamificado (`passport.ts`, `PilotPassport.tsx`):** sistema de **10 rangos progresivos** (*Cadete RPAS → Piloto Rookie → Piloto Activo → Operador Avanzado → Especialista Aéreo → Capitán RPAS → Veterano Nivel I / II / III → Leyenda del Cielo*), barra de experiencia (XP), escalera desplegable de rangos y **18 hitos desbloqueables** organizados en 4 categorías.
- **Carnet de Inspección (`InspectionWallet.tsx`, `ProfileSheet.tsx`):** añadida guía rápida con accesos directos («Mis datos», «Licencias y docs», «Mis drones») para llenar el carnet fácilmente; al volver desde esas pantallas regresa al Carnet sin sacar al usuario al inicio.
- **Menú y Mi Perfil reorganizados (`UserMenu.tsx`, `ProfileSheet.tsx`):** eliminado el botón duplicado «Buscar aeropuerto o ciudad» del menú (ya está en la barra superior); «Mi perfil» y el menú divididos en 4 bloques limpios estilo Ajustes de iOS (*Credenciales del piloto*, *Mi equipo*, *Operación y negocio*, *Preferencias*).
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build` (OK), Playwright móvil `390×844` (5/5 escenarios OK, incluyendo doble exportación PDF y 0 errores). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Panel Superadministrador (Fase B: Soporte, Auditoría y Salud del sistema)

- **Acciones de soporte en 1 toque (`/api/admin/actions`):** guardar notas internas de soporte por usuario, enviar correo de recuperación de contraseña y reenviar correo de confirmación a cuentas pendientes, todo con registro automático en `admin_audit_logs`.
- **Salud del sistema en vivo (`/api/admin/health`):** tarjeta en `/admin` con estado y latencia en tiempo real de Supabase DB, Open-Meteo, OpenAIP y Notificaciones Push (VAPID).
- **Migración SQL (`src/lib/supabase/migrations/0008_admin_support.sql`):** crea `admin_user_notes` y `admin_audit_logs` con RLS activado sin políticas públicas (solo accesibles desde el servidor con `service_role`).
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build` (OK), prueba de bloqueo en vivo (`health=401`, `actions=401`, puerto 3019 limpio). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Panel Superadministrador (Fase A: Base segura y Directorio)

- **Verificación estricta en servidor (`src/lib/admin/auth.ts`):** valida la sesión real de Supabase contra la variable privada `SUPERADMIN_EMAILS`. Ningún usuario sin permiso puede abrir `/admin` (redirige `307` a `/`) ni consultar `/api/admin/users` (`401`/`403`).
- **Directorio de usuarios y KPIs (`/admin` y `/api/admin/users`):** muestra total de registrados, confirmados, activos en 7/30 días, cuentas sin completar perfil, total de vuelos y drones, buscador por correo/nombre/país/ciudad, filtros rápidos, botón de copiar correo, botón de soporte (`mailto:`) y exportación a CSV. Si falta `SUPABASE_SERVICE_ROLE_KEY` en Vercel, muestra una guía clara dentro del panel sin fallar.
- **Acceso discreto:** la opción «Panel Superadmin» en el menú de usuario solo aparece si `/api/admin/me` confirma que la cuenta actual es Superadministrador (invisible para pilotos normales).
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0, tras corregir pureza y efecto en `AdminDashboard.tsx`), `next build` (OK), prueba de bloqueo de seguridad contra servidor vivo (`me=200:{"isAdmin":false}`, `users=401`, `admin=307`). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Plan «Hábito Diario» (Fases 4–6) y Plan de Superadministrador

- **Fase 4 · «Mis Spots» Favoritos y Resumen Matutino Automático:** nueva pantalla completa desde el menú de usuario y perfil para guardar lugares habituales de vuelo en 1 toque (con notas de obstáculos/permisos), saltar directo a su clima o mapa, y configurar el aviso matutino automático (hora y spot preferido) con activación directa de notificaciones Push.
- **Fase 5 · «Pasaporte de Piloto»:** tarjeta compartible estilo Apple Fitness con horas acumuladas, vuelos, lugares volados y 8 logros desbloqueables automáticos, con exportación a PDF y texto listo para compartir (con ícono de dron).
- **Fase 6 · Cotizador Rápido y Control de Ingresos:** calculadora en 30 segundos (cliente, proyecto, servicio, moneda COP/USD/MXN/HNL/EUR, horas, baterías, desplazamiento, edición, descuento e impuestos), estados (`Borrador`, `Enviada`, `Aprobada`, `Pagada`), exportación a PDF con membrete Zefyrio, copiado rápido para WhatsApp y resumen de ingresos del mes tanto en el Cotizador como en Bitácora → Totales.
- **Plan de Superadministrador (`SUPERADMIN_PLAN.md`):** diseño de seguridad y fases listo para revisión antes de programar.
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0), `next build` (OK), prueba móvil Playwright `390×844` (OK: guardar spot, activar resumen matutino, abrir Pasaporte, crear cotización y marcar pagada actualizando ingresos del mes, 0 errores). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0).

### 15 de diciembre de 2026 · Publicado · Plan «Hábito Diario» (Fases 1–3) y limpieza de aviso ADS-B

- **Mapa limpio sin aviso flotante de tráfico aéreo:** retirado el cartel flotante de «TRÁFICO ADS-B NO DISPONIBLE / SIN TRÁFICO» (se conserva la protección contra respuestas viejas al mover el mapa). Si no hay aeronaves o el servicio no responde, el mapa simplemente permanece limpio.
- **Fase 1 · Carnet de Inspección (estilo Apple Wallet):** pase digital de pantalla completa accesible desde el menú de usuario y el perfil, listo sin señal en campo, con credencial del piloto, estado de cumplimiento, dron activo (matrícula, serie, MTOW) y documentos priorizados con alertas de vencimiento y apertura directa de PDFs/escaneos.
- **Fase 2 · Rendimiento de vuelo real (en tarjeta Condiciones):** cálculos en tiempo real de **Altitud de densidad**, **Punto de rocío y riesgo de condensación/empañamiento** y **Autonomía real estimada por batería** (descontando reserva RTH del 20 %, altura/calor y viento).
- **Fase 3 · Control de Baterías LiPo y Mantenimiento Preventivo:** pantalla completa estilo Apple Battery desde el menú de usuario y perfil para numerar baterías por dron (`B1`, `B2`…), sumar ciclos en 1 toque (`+1 ciclo volado`), alternar `Cargada 100% ↔ Almacenamiento` con alerta automática tras 5 días cargada o 45 días sin uso, y barras de mantenimiento preventivo (hélices cada 50 h y servicio general cada 100 h).
- **Auditoría (2 rondas limpias consecutivas):** Ronda 1: `tsc --noEmit` (0), `eslint src --quiet` (0, tras corregir memoización en `InspectionWallet.tsx` y usar `profileState` en `BatteryManager.tsx`), `next build` (OK), pruebas unitarias de densidad/rocío/autonomía/baterías (OK) y prueba móvil Playwright `390×844` (OK, 0 errores de consola). Ronda 2: `tsc --noEmit` (0), `eslint src --quiet` (0), revisión completa de diff sin código muerto.

### 14 de diciembre de 2026 · Publicado · Revisión a fondo de los últimos 8 cambios

Se revisó todo lo publicado desde el 14 de diciembre (zonas de Honduras, pantallas nuevas, bitácora guiada, importador, configuración del piloto). Se corrigió:

- **Tráfico aéreo:** si el servicio falla, vuelve el aviso «no disponible» en vez de parecer un cielo vacío. Una respuesta vieja ya no reemplaza la de la zona nueva.
- **Configuración del piloto:**
  - Con cuenta, se guarda solo en la cuenta y la app avisa si no se pudo. Los límites de otro piloto ya no se quedan en una tablet compartida.
  - Los límites hechos sin cuenta pasan a la cuenta nueva al entrar por primera vez.
- **Importador de registros:**
  - La altura máxima ya no confunde la altura sobre el mar con la del vuelo: fotos DJI, SRT, GPX y KML.
  - Las horas UTC de AirData ya no salen desfasadas.
- **Bitácora:**
  - El aterrizaje es cuando se toca «Terminar», sin sumar el tiempo del checklist post-vuelo.
  - «Dron revisado» exige los 4 puntos del dron. Al editar un vuelo antiguo se conservan sus respuestas.
- **Lluvia:** si el aeropuerto cercano reporta lluvia o tormenta, la app dice VUELO CANCELADO aunque el modelo del clima no dé cantidad.
- **Kp:** la pantalla de Kp muestra el mismo valor y usa el mismo límite del piloto que la tarjeta principal y la barra superior.
- **Sitios sensibles de Honduras:** los sitios grandes mapeados como relaciones mantienen su contorno real, sin recortarse a un círculo de 300 m. Ningún contorno se descarta como duplicado.
- **Auditoría:** 5 rondas de `/code-review high`. Ronda 1: 9 hallazgos importantes; ronda 2: 5; ronda 3: 6; ronda 4: 6; ronda 5: 3. Todos corregidos.
  - Por la regla de máximo 5 rondas, los arreglos de la ronda 5 no tienen una sexta revisión.
  - tsc, lint y build pasan.
  - Se probó el importador con archivos de ejemplo y la app en Tegucigalpa: VUELO CANCELADO por Toncontín y la pantalla de Kp.
- **Pendiente (menor):**
  - Cambiar la unidad del viento antes de guardar borra lo escrito.
  - La lluvia del aeropuerto cuenta igual aunque sea llovizna ligera o nieve arrastrada.
  - Un vuelo antiguo editado muestra los 4 puntos del dron marcados si se guardó como «dron revisado».
  - Los conteos por categoría de sitios sensibles cuentan cada parte por separado.

### 14 de diciembre de 2026 · Publicado · Nubes infrarrojas a colores y nuevo lema «Centro de Operaciones para Pilotos de Drones»

- **Nubes infrarrojas a colores (ambos hemisferios):** cambiada la capa infrarroja de escala de grises (`globalir`) a infrarrojo realzado a colores (`globalir-ott`), que resalta en **azul, verde, amarillo, naranja y rojo** los topes nubosos fríos y núcleos de tormenta las 24 h (día y noche) en todo el planeta, con leyenda discreta `IR · Tormenta` en la esquina inferior izquierda cuando la capa está activa.
- **Nuevo posicionamiento de marca:** actualizado el lema de inicio en `login`, metadatos y `manifest.json` de «Meteorología para Drones» a **«Centro de Operaciones para Pilotos de Drones»**.
- **Auditoría (2 rondas limpias):** `tsc --noEmit`, `eslint src --quiet`, `next build` y verificación visual de mosaicos IR a colores en ambos hemisferios.

### 14 de diciembre de 2026 · Publicado · Botón de «Contacto y soporte» y hoja de ruta comercial

- **Contacto y soporte en el menú principal:** añadido acceso directo **«Contacto y soporte»** con correo oficial `support@nodyt.com`, botón de copiado rápido y accesos de correo para soporte de pilotos y consultas de empresas/flotas RPAS.
- **Plan comercial y Perfil Empresa guardado:** creado `ROADMAP_COMERCIAL.md` en la raíz del proyecto con el plan de prueba gratuita Pro (15/30 días), versión gratis con anuncios discretos, escalera de precios LatAm, las 8 funciones del Perfil Empresa y publicación en App Store / Play Store.
- **Auditoría (2 rondas limpias):** `tsc --noEmit`, `eslint src --quiet`, `next build` y verificación Playwright móvil (`390×844`) abriendo el modal de «Contacto y soporte» con `support@nodyt.com`.

### 14 de diciembre de 2026 · Publicado · Configuración completa de piloto (unidades, límites y GNSS) + barra superior despejada en viento animado

- **Configuración completa en tu Perfil (`Configuración y límites`, pantalla completa):**
  - **Unidades de medida en vivo:** viento (`kt`, `km/h`, `m/s`, `mph`), temperatura (`°C` / `°F`), altura (`ft` / `m`) y distancia/visibilidad (`km` / `mi`), aplicadas de inmediato en Vuelo y Condiciones.
  - **Perfiles rápidos por tipo de dron (1 toque):** *Mini (<250g)*, *Estándar (Air/Mavic)*, *Industrial (IP54+)* y *Restablecer*.
  - **Umbrales personalizados conectados al veredicto Apto / Precaución / No volar:** altura de referencia del viento (superficie, 250 ft o 400 ft), viento sostenido máx., ráfagas máx., viento en altura máx., tolerancia de lluvia (0 mm/h estricto o 0.5 mm/h IP54+), índice Kp máx., visibilidad mínima, temperatura mín./máx. y cobertura máx. de nubes.
  - **Satélites GNSS configurables:** mínimo de satélites deseados, entorno por defecto (5° cielo abierto / 15° árboles / 25° edificios) y constelaciones activas (`GPS`, `GLONASS`, `Galileo`, `BeiDou`), aplicadas directo en la vista de Satélites GNSS.
  - **Persistencia local + nube:** aplica y guarda al instante en el dispositivo y se sincroniza en tu cuenta de Supabase cuando hay sesión.
- **Mapa de viento animado (Windy) sin botones encimados:** la barra compacta de Zefyrio (logo, botón «Mapa», lupa y menú de usuario) se ubica ahora **arriba** del mapa de viento animado, dejando 100% libre y tocable el menú móvil propio de Windy.
- **Auditoría (3 rondas; rondas 2 y 3 limpias):** ronda 1 corrigió `w.cloudPct` en el motor de decisión, el tipo de suma de constelaciones GNSS y la edición libre de números en móvil (validación `minTemp < maxTemp`); rondas 2 y 3 limpias (`tsc`, `eslint`, `next build`, pruebas unitarias de `limitsFor`/unidades y Playwright móvil `390×844` confirmando `km/h`, `°F`, filtro GNSS y `menuBottom=48 < windyTop=57`).

### 14 de diciembre de 2026 · Publicado · Navegación unificada sin barra inferior, fichas estilo Apple a pantalla completa, Kp multi-fuente, Clima interactivo, flujo Pre/Post vuelo y Reporte de Misión PDF

- **Cabecera fija en toda la app y menú completo unificado (sin barra inferior flotante):** eliminada la barra flotante inferior que tapaba contenido; el logo + **Zefyrio** + lupa + botón de usuario/menú permanecen visibles en todas las pantallas (incluido el Mapa, flotando sin estorbar). Al tocar el botón de usuario/menú se despliega el menú completo con todas las secciones, perfil, mis drones, licencias, configuración, alertas y tema.
- **Mapa corregido (ubicación fija y doble clic normal):** el doble clic acerca el mapa sin sacarte a Inicio; tocar o hacer doble clic en el mapa nunca sobrescribe tu ubicación (solo cambia por GPS o búsqueda). Se corrigió el geocodificador inverso para no mostrar «Estados Unidos contiguos» en lugar del nombre real de la ciudad.
- **Vuelo — fichas a pantalla completa estilo Apple (de arriba hacia abajo):**
  - **Viento:** panel completo con tarjeta hero, margen frente al límite del dron, perfil vertical y tabla 24 h.
  - **Índice Kp multi-fuente (`/api/kp-sources`):** compara en vivo 3 redes independientes (lectura 1 min, referencia planetaria 3 h y bloque oficial 3 h) con consenso, escala 0–9 y pronóstico.
  - **METAR:** ficha decodificada a pantalla completa (viento, techo, temp/rocío, QNH) y lista interactiva de estaciones cercanas.
  - **Espacio aéreo:** recordatorio visual de obstáculos adaptado a zona urbana o abierta (en lugar del aviso negativo anterior) y visor **DJI FlySafe embebido** dentro de la app con copiado automático de coordenadas.
  - **Condiciones animadas:** tarjetas estilo Apple Weather con animaciones acordes al dato real (sol/calor/frío en temperatura, gotas de lluvia, horizonte con bruma en visibilidad y nubes en movimiento en techo). «Luz del día» se mantuvo intacta.
- **Clima reorganizado e interactivo:** «Satélites GNSS» salió de Clima y quedó como acceso discreto en Vuelo; las 6 tarjetas climáticas ahora se abren al tocarlas mostrando su evolución **hora por hora** a pantalla completa; «8 días» llena toda la pantalla con barras de rango térmico y filas expandibles; «Viento y Kp» muestra curva 24 h (superficie, ráfagas, 400 ft) y gráfica interactiva de barras Kp.
- **Bitácora, flujo Pre/Post vuelo, Reporte de Misión PDF y Analítica:**
  - Cabecera en dos filas limpias sin botones remontados en móvil.
  - **Flujo guiado de misión:** al pulsar «Iniciar misión» se abre primero la **Checklist Pre-vuelo (8 puntos)** antes de habilitar el despegue; al finalizar el vuelo se exige la **Checklist Post-vuelo (6 puntos)** antes de guardar.
  - **Misión comercial e importador del dron:** orden de vuelo, empresa, contrato, tiempos de llegada/checklist/vuelo, conteo de fotos/videos, fotos de evidencia e incidente, e importador local de logs `.csv`, `.srt`, `.kml`, `.gpx` y fotos `.jpg` (EXIF).
  - **PDF móvil corregido (`@media print`):** Bitácora PDF, Resumen de Vuelos PDF y **«Reporte de Misión · Zefyrio»** (con logo, licencia, fotos y bloque de firmas) imprimen/guardan siempre el reporte limpio y nunca la pantalla de la app.
  - **Compartir y Analítica:** quitado el helicóptero del texto al compartir; tablero de **Analítica de vuelo** rediseñado en tarjetas estilo Apple con **Horas acumuladas del piloto** y progreso a siguiente hito (sin «Horas por piloto»).
- **Auditoría (3 rondas; rondas 2 y 3 limpias):**
  - Ronda 1 (8 hallazgos, todos corregidos): `prefer-const` en `droneImport.ts`; limpieza de `mission` al vaciar campos en edición; ocultamiento de grilla vacía de clima cuando solo existe `mission`; texto de estado vacío en bitácora; coincidencia `manufacturer` en `Drone` y nulabilidad `kpTime`/`kpSource`; corrección crítica de vuelos terminados en el mismo minuto donde `end === start` impedía guardar.
  - Rondas 2 y 3: sin hallazgos (`tsc --noEmit`, `eslint src --quiet`, `next build`, pruebas unitarias CSV/SRT/KML, `/api/kp-sources` 3/3 redes en vivo, y Playwright completo en móvil `390×844`, PC `1280×720` y `@media print`).

### 14 de diciembre de 2026 · Publicado · Ficha de aeropuerto a pantalla completa, analítica por día/mes/año, mapa de orgullo y Golden/Blue Hour

- **Ficha de aeropuerto a pantalla completa en móvil:** al tocar cualquier aeropuerto en el mapa se abre un panel a pantalla completa con botón `X` y desplazamiento fluido para ver sin recortes el clima, datos del aeródromo (elevación, pistas, frecuencias), METAR, TAF y NOTAMs/restricciones activas. Se corrigió el orden de capas (`z-index`) de los paneles sobre el mapa y el menú inferior.
- **Analítica completa en Bitácora → Totales:** gráfica interactiva de horas por **Día**, **Mes** y **Año**; totales de este mes, este año y últimos 30 días; baterías usadas; **récords del piloto** (vuelo más largo, altura máxima y días volados); y desglose por dron, por cliente/trabajo y por piloto.
- **Tarjeta y «Mapa de orgullo» del piloto:** resumen compartible e imprimible en PDF («Resumen de Piloto · Zefyrio», con logo, horas totales, vuelos, drones, actividad por mes y lista de lugares volados).
- **Luz para foto y video (Golden Hour y Blue Hour):** la tarjeta «Luz del día» ahora calcula y muestra la hora dorada y la hora azul de la mañana y la tarde, además de las horas totales de luz diurna.
- **Auditoría (3 rondas; rondas 2 y 3 limpias):** ronda 1 detectó y corrigió el `z-index` de `#phone-modal-root` (ahora por encima de Leaflet y de la barra inferior) y ajustó el espaciado de las 14 barras diarias en móviles pequeños; rondas 2 y 3 sin hallazgos (`tsc`, `eslint`, `next build` y pruebas reales en móvil 390×844).

### 14 de diciembre de 2026 · Publicado · Honduras: áreas protegidas, reservas biológicas y sitios sensibles

- **Áreas protegidas oficiales de Honduras (SINAPH / ICF):** cargadas las 75 áreas protegidas declaradas. Las **12 reservas biológicas** (como Cerro de Uyuca, El Chile, Misoco, Opalaca o Güisayote) marcan **VUELO CANCELADO** dentro y **PRECAUCIÓN** cerca del borde; las otras **63 áreas protegidas** (como Parque Nacional La Tigra o Cayos Cochinos) marcan **PRECAUCIÓN** dentro.
- **451 sitios sensibles de Honduras (regla 11 de la Circular AHAC):** hospitales (174), subestaciones (67), sedes de gobierno y tribunales (55), plantas eléctricas (46), instalaciones militares (38), embajadas y consulados (24), centros penitenciarios (22), represas (21) y puertos (4). Marcan **VUELO CANCELADO** sobre el sitio y **PRECAUCIÓN** a menos de 0.1 NM del borde.
- **Aviso de cobertura incompleta y crédito de mapa:** el panel de espacio aéreo en Honduras advierte que la lista de sitios sensibles puede estar incompleta; el mapa muestra el crédito mínimo `© OpenStreetMap` cuando hay sitios sensibles visibles.
- **Mapa:** tres capas nuevas activas por defecto en *Zonas dron* (*Reservas biológicas*, *Áreas protegidas* y *Sitios sensibles*); soporte completo para polígonos grandes (`MultiPolygon`) aunque el usuario haga zoom dentro de un parque.
- **Auditoría (2 rondas limpias):** `tsc`, `eslint`, `next build` y pruebas reales de API y navegador en Reserva Biológica Cerro de Uyuca (NO-GO), Hospital San Felipe (NO-GO), Represa José Cecilio del Valle (NO-GO), Parque Nacional La Tigra (PRECAUCIÓN por área protegida) y mapa de Tegucigalpa (`© OpenStreetMap` visible, cero fugas de nombres de fuente en textos).
- **Generador:** `scripts/aip/build-hn-zones.mjs` genera `public/data/aip/hn-pa.geojson` (834 KB) y `public/data/aip/hn-sensitive.geojson` (361 KB).

### 14 de diciembre de 2026 · Publicado · Pantalla completa, mapa 16:9, capas ordenadas, aeropuertos, nubes globales e íconos de dron

- **Menú inferior siempre visible al abrir:** ajustado el alto real de la app (`100dvh`) en móvil y en PC para que la barra de menú de abajo se vea desde el primer momento sin tener que deslizar.
- **Mapa mucho más grande (pantalla completa en móvil y 16:9 en PC):** en la pestaña Mapa se oculta la cabecera fija superior y se quitan los márgenes desperdiciados; la búsqueda y el viento animado pasan a botones flotantes compactos arriba.
- **Menú de capas del mapa ordenado y desplazable en móvil:** las capas ahora se agrupan en 4 secciones claras (*Zonas dron*, *Espacio aéreo*, *Tráfico y aeropuertos*, *Mapa y clima*), con desplazamiento interno para acceder a todas sin que se corten. Se unificaron las capas repetidas de aeropuertos y helipuertos entre países.
- **Aeropuertos y METAR en el mapa:** ahora los aeropuertos aparecen con etiquetas visibles de su código OACI (con color según condición VFR/MVFR/IFR), se amplía el radio al hacer zoom para que no desaparezcan y al tocar cualquiera muestra su ficha completa con elevación, pistas/frecuencias (cuando hay dato), METAR, TAF y NOTAMs/restricciones activas.
- **Nubes infrarrojas y visibles en ambos hemisferios:** reemplazadas las imágenes que se cortaban en el ecuador por capas globales que cubren norte y sur.
- **Sin tarjetas flotantes molestas sobre el mapa:** se quitó el aviso persistente de «Tráfico ADS-B no disponible ahora · reintentando» y la tarjeta flotante de la carta aeronáutica (su crédito mínimo requerido por licencia queda discreto en la esquina inferior derecha).
- **Bitácora:** cuando no hay vuelos, el mapa se centra en tu ubicación actual con el marcador «Mi ubicación»; el botón **«Exportar PDF»** ahora está siempre visible y claro.
- **Íconos de dron en toda la app:** sustituidos los íconos de avión en la barra inferior, perfil, «Mis drones», bitácora y pantalla de entrada por un ícono de dron (el avión queda solo para tráfico aéreo tripulado ADS-B).
- **Auditoría (4 rondas; rondas 3 y 4 limpias):**
  - Ronda 1 (2 hallazgos, corregidos): un error pasajero en `/api/aero` bloqueaba reintentos posteriores; los aeródromos locales sin METAR podían saturar el mapa alejado (ahora se filtran al área visible desde zoom 8).
  - Ronda 2 (1 hallazgo, corregido): el marcador de aeropuerto tenía `iconSize [0,0]` (corregido a `56×22` para toque cómodo en móvil).
  - Rondas 3 y 4: sin hallazgos (`tsc`, `eslint`, `next build` y pruebas reales con Playwright en móvil 375×667 y PC 1280×720).

### 14 de diciembre de 2026 · Publicado · Honduras: aeropuertos, aeródromos y helipuertos

- El AIP de Honduras pasa a la edición del 26 de noviembre de 2026 (ahora lo publica COCESNA). Las 14 zonas P, R y D se revisaron una por una: solo cambió el techo de MHD3 y MHD4.
- Nuevas zonas de no vuelo, según la norma de la AHAC: 5 km alrededor de los 5 aeropuertos, 3 km alrededor de 128 aeródromos y 1 km alrededor de 23 helipuertos (de la lista oficial AD 1.3).
- Dentro de un círculo la app dice VUELO CANCELADO; cerca del borde, PRECAUCIÓN. En el mapa hay tres capas nuevas: Aeropuertos · 5 km, Aeródromos · 3 km y Helipuertos · 1 km.
- Probado en Tegucigalpa, San Pedro Sula, La Ceiba, Roatán y una zona rural.
- Auditoría (4 rondas; rondas 3 y 4 limpias):
  - Ronda 1 (6 hallazgos, corregidos): con claves de la FAA Honduras habría perdido sus zonas; aeródromos sin coordenadas ahora quedan anotados en los datos; el generador sirve para países con solo lista de aeródromos y avisa si falta el encabezado; se quitó un import sin uso; formato de nombres con letras acentuadas; faltaba esta entrada en el CHANGELOG.
  - Ronda 2 (5 hallazgos + 1 nota, corregidos): si falla la carga de aeródromos el espacio aéreo pasa a «sin verificar» en vez de poder dar GO; quitado el doble punto final en los avisos («aeropuerto..»); artículos y conectores (de, del, la, el, los, las, y) en minúscula dentro de los nombres («Alas del Socorro»); el generador ahora da error con países desconocidos o sin reglas y crea la carpeta de salida si falta; quitados comentarios redundantes.
  - Rondas 3 y 4: sin hallazgos (revisión de tipos, lint, compilación y pruebas reales en Tegucigalpa, SPS, La Ceiba, Roatán, Alas del Socorro y zona rural).
- Pendiente:
  - Sitios sensibles (hospitales, cárceles, embajadas, plantas eléctricas, represas, puertos, instalaciones militares y de gobierno).
  - Reservas biológicas y áreas protegidas.
  - Tres aeródromos sin coordenadas oficiales: MHGC, MHLV y MHPJ.

### 14 de diciembre de 2026 · Publicado · Zonas oficiales de Colombia, bitácora más completa y botón de DJI

- **Colombia usa las zonas oficiales de la Aerocivil** (su Visor Geográfico UAS, actualizado el 3 de diciembre de 2026): 2.896 zonas de no vuelo para drones, aeropuertos a 6 km y de 6 a 9 km, helipuertos a 3 km, zonas de aviación deportiva y las áreas del AIP. Con la regla que ella misma publica: dentro de 6 km de un aeropuerto o 3 km de un helipuerto, no se vuela; entre 6 y 9 km, máximo 200 ft. Las zonas de control (CTR) y las restricciones temporales siguen saliendo de OpenAIP (o de la copia guardada si OpenAIP falla).
- **Mapa:** capas nuevas para cada tipo de zona de la Aerocivil. Si el mapa está muy alejado (la Aerocivil entrega como máximo 2.000 zonas por vez) o el visor no responde, sale un aviso.
- **Botón "Ver zonas DJI (FlySafe)"** en el panel de espacio aéreo: copia tus coordenadas y abre el mapa de DJI. No se pueden traer sus datos: DJI no tiene un servicio público y su página pide captcha. En Colombia también hay un enlace al visor de la Aerocivil.
- **Bitácora más completa** (ideas de una bitácora en papel tipo FAA Part 107): observador, cliente o trabajo, batería al aterrizar y dos casillas "Antes de volar". Los vuelos viejos quedan "sin dato", no "no revisado".
- **Bitácora en PDF:** botón PDF que abre la impresión con formato de bitácora en papel (10 vuelos por hoja, total de la hoja, lo traído de antes y el total a la fecha). Usa la unidad de altura del piloto.
- Base de datos: 5 columnas nuevas en `flight_sessions` (migración 0006, ya aplicada).
- Comprobado en el PC: Mosquera (de 6 a 9 km de El Dorado), El Dorado (dentro de 6 km), 260 m fuera de los 6 km (aviso de borde), Bogotá centro y Parque Simón Bolívar (helipuerto a 3 km), Rionegro (CTR), Honduras sin cambios, OpenAIP caído (CTR de la copia), botón DJI (copia y abre), formulario y validación de la bitácora, PDF con textos larguísimos (cada hoja cabe en una página). Revisión de tipos, lint y compilación sin errores.
- **Auditoría:** 5 rondas de revisión de código (el máximo). Corregido, entre otros: una CTR podía quedar oculta si OpenAIP fallaba; la lista de la FAA, vacía fuera de EE. UU., se habría leído como "libre" en Colombia; a 70 m de una zona pequeña la app decía "estás dentro" (redondeo); el aviso de borde de 0.5 NM saltaba en casi toda Bogotá (ahora 0.1 NM para zonas pequeñas); no avisaba al estar justo fuera de los 6 km de un aeropuerto; el mensaje callaba una CTR, zona peligrosa o deportiva al estar entre 6 y 9 km; los contornos no se afinaban al acercar el mapa; la lista ponía zonas lejanas antes que la zona donde estás; editar un vuelo viejo lo marcaba "no revisado"; el PDF ignoraba metros y podía partirse en más hojas que sus totales; el botón DJI decía "copiado" sin haber copiado.
- **Sin nombres de fuentes en pantalla** (pedido de César): avisos, tarjetas, mapa, clima, Kp, satélites, bitácora y exportación CSV ya no dicen de dónde sale cada dato. Solo queda el crédito pequeño de la carta aeronáutica en el mapa, que su licencia exige.
- **Avisos del mapa** ("Sin datos aquí", zonas de no vuelo sin cargar): se cierran solos a los pocos segundos o con su X, para no tapar lo que se abre en el mapa.
- **Pendiente:** guardar un vuelo real con cuenta y probar el PDF con vuelos reales; con claves de la FAA, cambiar cómo se lee su lista fuera de Colombia (ver README). La vista `flight_sessions_recent` no muestra las columnas nuevas (la app no la usa).

### 14 de diciembre de 2026 · Publicado · Datos de cada dron, mejores horas, satélites y alcance

Ideas sacadas de revisar la app UAV Forecast (sin copiar su código ni usar su servidor), hechas con fuentes públicas propias.

- **Mis drones:** cada dron guarda sus minutos de vuelo, su velocidad, el alcance de su radio y, si quieres, sus propios límites de viento (ráfagas y viento a 400 ft, en nudos). Vacío = los de la app.
- **La decisión de vuelo usa los límites de tu dron habitual.** El panel, la tabla de factores y la barra del viento usan los mismos números. Si cambias de dron, el lugar se vuelve a juzgar. Las alertas al móvil siguen con los límites de la app (las suscripciones no están ligadas a la cuenta).
- **Clima → Horas → Mejores horas para volar:** una franja de 24 horas en verde, ámbar o rojo con las mismas reglas del semáforo (lluvia, ráfagas, viento a 400 ft, Kp, probabilidad de lluvia de 50 % o más, visibilidad). Marca la noche y dice el mejor tramo con luz. Al tocar una hora dice por qué. Solo mira el clima: las zonas restringidas siguen aplicando.
- **Clima → Horas → Satélites a la vista por hora:** GPS, GLONASS, Galileo y BeiDou sobre el horizonte, calculados con las órbitas públicas de CelesTrak. Botones "cielo abierto", "con árboles" y "entre edificios" (ángulo mínimo de 5°, 15° y 25°). No inventa cuántos enganchará el dron.
- **Mapa → Navegación → Alcance de tu dron:** un círculo con el alcance de la radio y otro con la distancia de ida y vuelta con el viento a 400 ft de ahora y un 25 % de batería de reserva. Si faltan datos del dron, o el viento supera su velocidad, lo dice.
- **Botón Mapa:** muestra cuántas zonas o avisos hay cerca.
- Base de datos: columnas nuevas en `drones` (migración 0005, ya aplicada).
- Comprobado en el PC: Bogotá (mejores horas, 38 a 42 satélites con cielo abierto y unos 20 entre edificios, insignia "1" en Mapa, aviso del alcance sin dron). Revisión de tipos, lint y compilación sin errores. Los círculos con un dron guardado y el editor de drones necesitan una cuenta: quedan por probar en la app publicada.
- **Auditoría:** ronda 1 de revisión automática con 10 hallazgos, todos corregidos (una carga vieja podía pisar a una nueva al cambiar de dron, la barra del viento usaba límites fijos, la lluvia de Open-Meteo salía una hora tarde, faltaba el Kp de las últimas horas, los nudos se redondeaban al guardar, un error de CelesTrak podía quedar guardado 6 horas y un mensaje confuso con MET Norway). La ronda 2 automática no corrió (se agotó el cupo de la herramienta): se revisó a mano y se repitió la prueba real.

### 14 de diciembre de 2026 · Publicado · Obstáculos, vuelo libre y carta aeronáutica de OpenAIP

- **Aviso de obstáculos cerca del vuelo:** en la tarjeta de espacio aéreo sale el obstáculo registrado más cercano (por ejemplo "edificio a 410 m"). Su panel lista los de menos de 1 km con su tipo (torre, edificio, aerogenerador, chimenea), su distancia y su altura. Es solo un aviso: la lista de OpenAIP está incompleta y no cambia la decisión de vuelo. Si no se pudo revisar, lo dice; nunca dice "no hay" sin haber revisado.
- **Mapa:** las capas de obstáculos, parapente y ala delta, y radioayudas ya no salen de archivos fijos de Colombia, sino de OpenAIP en vivo, del país del centro del mapa. Los sitios de vuelo libre muestran si son despegue o aterrizaje y con qué vientos sirven; las radioayudas, su tipo y frecuencia. Si OpenAIP no entrega datos de ese país, sale el aviso "Sin datos de OpenAIP aquí".
- **Carta aeronáutica** (Mapa → Mapa base): la capa de OpenAIP encima del mapa, con su crédito. La clave no llega al teléfono: las imágenes pasan por el servidor y se guardan un día.
- En Colombia se suma siempre la copia guardada de junio de 2026, porque OpenAIP en vivo tiene menos datos (obstáculos: 11 en vivo y 56 en la copia, entre ellos la torre BD Bacatá de 216 m).
- Comprobado en el PC: Bogotá (BD Bacatá a menos de 10 m, 216 m de altura), Honduras (aerogeneradores en vivo), Alemania y EE. UU. ("no se pudo revisar"), la carta en el mapa y las capas encendidas. Revisión de tipos, lint y compilación sin errores.
- **Auditoría:** 5 rondas de revisión de código (el máximo). Corregido: decir "no hay" cuando no se pudo revisar (varios casos), duplicados entre la copia y OpenAIP, fallos pasajeros guardados una hora, capas viejas tras un fallo, búsqueda reiniciada por el GPS y la fuente mal indicada. Descartado: el aviso de pies contra metros, porque OpenAIP documenta que esas alturas siempre vienen en metros.

### 14 de diciembre de 2026 · Publicado · OpenAIP vuelve a funcionar

- **La causa:** la cuenta y la clave de OpenAIP estaban bien. La protección de OpenAIP (Cloudflare) bloquea toda búsqueda "por zona del mapa", con clave o sin ella. La búsqueda "por país" sí responde.
- **El arreglo:** la app pide a OpenAIP las zonas del país del piloto (o del centro del mapa) y elige en su servidor las que están cerca.
- Si OpenAIP no tiene zonas de ese país (Honduras, por ejemplo), se usa el AIP oficial como antes. Una lista vacía nunca se lee como "zona libre".
- Los países con más de 500 zonas (EE. UU. tiene 7.730) siguen con su respaldo, para no descargar demasiado.
- Comprobado en el PC: Bogotá sale en vivo de OpenAIP (zona SKR40 a 6,1 NM), Tegucigalpa con el AIP oficial (MHR4) y Florida con la FAA. El mapa pide el país y recibe 48 zonas de OpenAIP. Revisión de tipos, lint y compilación sin errores. La revisión de código muerto (knip) no arranca en este PC; se revisó a mano.
- Límite conocido: cerca de una frontera solo se ven las zonas del país donde estás.

### 13 de diciembre de 2026 · Publicado

- Los avisos SIGMET usan los internacionales y se filtran según dónde estás.
- El texto del botón "Entrar" ya se ve en la pantalla de inicio.
- Next.js actualizado a la versión 16.5.1, con los arreglos de seguridad de las librerías.
- Limpieza del repositorio: se quitaron archivos de configuración de Vercel, una ruta de prueba de inicio de sesión y archivos sueltos.
- Mapa: el espacio aéreo carga y se marca "sin verificar" cuando no se puede confirmar.
- Tráfico cercano (ADS-B) con datos reales de adsb.fi.
- METAR buscado en un radio alrededor de tu ubicación.
- Si no hay ubicación, la app lo dice en vez de quedarse en blanco.
- El panel ya no autoriza el vuelo ni muestra el espacio aéreo como libre cuando los datos son de ejemplo.
- Índice Kp real de NOAA, con GFZ como fuente de respaldo, mostrando su hora y su fuente.

### 14 de diciembre de 2026 · Publicado

- Clima con fuente de respaldo (MET Norway) cuando falla la principal (Open-Meteo). La app nunca inventa valores.
- METAR del aeropuerto más cercano como tercera fuente del clima. Llena los datos que falten y dice de qué estación y de hace cuánto son.
- Cuando todas las fuentes fallan, se muestra la última lectura real guardada, con "hace X min". Si es vieja, el vuelo no sale como GO.
- Viento y ráfagas en nudos en toda la app: panel, tablas, pronóstico, bitácora, estadísticas y alertas.
- Pronóstico de 8 días con fuente de respaldo, íconos del tiempo correctos y ráfaga máxima del día en nudos.
- Pronóstico por hora con MET Norway de respaldo y la última versión guardada si todo falla.
- Hora de salida y puesta del sol calculada cuando la fuente no la da.
- Lluvia reportada en el METAR pasa a NO-GO.
- La bitácora dice con claridad si un vuelo quedó guardado en la nube o solo en el teléfono, y reintenta los pendientes.
- **Tanda 3, alertas:** el aviso diario usa las mismas reglas que la app (lluvia, ráfagas, viento a 400 ft, Kp, visibilidad). Si no hay datos de un lugar, no se envía aviso. Sale a las 6 a. m. de Honduras y exige la clave secreta del servidor.
- **Tanda 3, activar alertas:** pide la ubicación antes de activarse y avisa si algo falla, en vez de quedar a medias.
- **Tanda 3, app instalable:** íconos nuevos para Android e iPhone, nombre "Zefyrio" y descripción en español. Se quitó "grado militar".
- **Tanda 3:** los límites de vuelo (ráfagas, viento a 400 ft, Kp, visibilidad) están en un solo lugar del código.
- **Sin barras de desplazamiento** en ninguna parte. Se sigue pudiendo deslizar con el dedo.
- **Rediseño al estilo de la app Tiempo de Apple:**
  - Menú de abajo con 4 pestañas del mismo ancho: Vuelo, Clima, Mapa y Bitácora. Ícono y texto ya no se montan.
  - **Vuelo:** una sola pantalla con el estado de vuelo y seis tarjetas: viento en nudos, Kp, METAR más cercano, espacio aéreo, condiciones y luz del día.
  - Cada tarjeta abre un panel desde abajo con todo el detalle. Se cierra deslizando hacia abajo, tocando fuera o con la X.
  - **Clima:** selector entre Próximas horas, 8 días y Viento y Kp.
  - **Mapa:** un solo mapa con capas, una capa nueva de radar de lluvia y un botón de viento animado. Ya no hay pestañas separadas de Radar y Viento.
  - **Bitácora:** selector entre Vuelos y Estadísticas.
  - La búsqueda de lugar pasa a una lupa arriba. Las alertas y el modo claro u oscuro están en el menú del avatar.
  - Revisión pieza por pieza contra la app publicada: se devolvieron las capas de nubes infrarrojas y nubes visibles (ahora en el mapa), el aviso "Modo Demo", la etiqueta "Mi posición", las opciones "Mi perfil" y "Configuración" (siguen marcadas "Pronto") y el texto que nombra las fuentes mientras se busca el clima.
- **Tanda 4, limpieza del código:**
  - Se quitaron 9 piezas que ninguna pantalla usaba desde el rediseño (el panel de estado viejo, la pestaña METAR vieja con su radar, el aviso SIGMET que ya estaba apagado y botones sueltos).
  - El revisor de código queda sin errores: tipos claros en tráfico ADS-B, aeropuertos, espacio aéreo y mapa, y variables sin usar borradas.
  - El archivo `middleware` pasa a llamarse `proxy`, como pide Next.js 16.
  - La ruta que ubica al usuario por su conexión (`/api/geo`) deja el modo "edge", que Next.js ya no recomienda. Sigue usando la ubicación que da Vercel.
  - La bitácora guardada en el teléfono queda separada por usuario. Si dos personas usan el mismo teléfono, o el demo y una cuenta real, no ven los vuelos del otro.
  - Antes de publicar se comparó otra vez con la app en vivo: no se perdió ninguna función.

### 14 de diciembre de 2026 · Bitácora y perfil · Publicado

El cambio de la base de datos (migración 0003) se aplicó el 14 de diciembre antes de publicar. Los 2 vuelos que ya había se conservaron.

- **Bitácora para pilotos de drones:**
  - **Iniciar vuelo / Terminar vuelo:** un cronómetro que sigue contando aunque se cierre la app. Al terminar se abre el formulario.
  - **Registrar vuelo:** para anotar un vuelo que ya se hizo, con fecha y hora de inicio y fin.
  - **Formulario:** lugar y coordenadas (del GPS, corregibles tocando el mapa), dron, piloto, función (piloto, observador, instructor, alumno), tipo de operación, altura máxima, baterías, permiso con autoridad y número, incidentes y notas.
  - **Clima automático:** estado de vuelo, viento y ráfagas en nudos, Kp, visibilidad, temperatura, lluvia y el METAR más cercano. Solo se guarda si el vuelo terminó hace menos de 3 horas y a menos de 25 km de la lectura. Si no, el vuelo queda sin clima y lo dice; la app no pone el clima de otro momento.
  - Cada vuelo se puede abrir, editar y borrar. El archivo CSV para Excel trae todas las columnas nuevas.
  - Los registros de la versión anterior se conservan y se marcan como "Registro rápido": su "duración" era el tiempo con la app abierta, así que no suman horas.
  - **Mapa de vuelos:** nueva sección "Mapa" en Bitácora, con un punto por vuelo en cualquier país. Al tocar un punto se abre ese vuelo.
  - **Totales:** horas de vuelo, últimos 30 días, vuelos, lugares e incidentes; horas por piloto y por dron. Suma las horas anteriores que el piloto anote en su perfil.
- **Mi perfil y Configuración** (ya no dicen "Pronto"):
  - **Foto del piloto**, que también aparece en el botón del avatar.
  - **Datos personales:** nombre, fecha de nacimiento, teléfono, país y ciudad, documento de identidad (tipo y número), operador o empresa y horas anteriores.
  - **Licencias y certificados:** licencia o certificado de piloto, certificado médico, seguro de responsabilidad civil, permiso de operador, documento de identidad y otros. Cada uno con autoridad, categoría o clase, número, fechas de expedición y vencimiento, fotos o PDF y notas.
  - **Avisos de vencimiento** de documentos y registros de drones (15, 30, 60 o 90 días antes, a elegir).
  - **Mis drones:** fabricante, modelo, nombre corto, número de serie, peso al despegue, matrícula o registro con vencimiento, fotos, notas y "retirado". Es la misma lista en el perfil y en la bitácora.
  - **Configuración:** modo oscuro, idioma, altura en pies o metros, dron y operación habituales, y días de aviso.
  - Todo es privado: cada piloto solo puede ver y cambiar sus propios datos y archivos.

### 14 de diciembre de 2026 · Espacio aéreo con el AIP oficial · Publicado

- **Respaldo oficial del espacio aéreo:** cuando OpenAIP no responde, la app usa las zonas prohibidas, restringidas y peligrosas (sección ENR 5.1) que publica la autoridad del país. Cada zona lleva sus límites verticales, sus observaciones, la autoridad y la fecha AIRAC.
- **Honduras cargado:** 14 zonas del eAIP de la AHAC, edición AIRAC del 20 de marzo de 2025 (5 prohibidas o restringidas, como Toncontín, Cerro La Mole y Copán Ruinas, y 9 peligrosas). Los arcos y círculos se comprobaron contra el radio publicado.
- En vez de "Sin verificar", la tarjeta de espacio aéreo dice "AIP Honduras · AIRAC 20 mar 2025" cuando la respuesta viene de ahí, y aclara que solo cubre zonas de ese país.
- La app reconoce en qué país estás (BigDataCloud y, de respaldo, OpenStreetMap). Si no sabe el país, el espacio aéreo sigue "sin verificar".
- **Distancia a las zonas corregida:** antes se medía hasta el centro de la zona, y un piloto dentro de una zona grande podía no verla. Ahora, si estás dentro, dice "Estás dentro"; si no, mide hasta el borde.
- El mapa también muestra las zonas del AIP con su fuente y fecha cuando OpenAIP falla.
- Para actualizar Honduras con una edición nueva: copiar el texto de ENR 5.1 en `scripts/aip/sources/hn-enr-5.1.txt` y correr `node scripts/aip/build-aip.mjs hn`.

### 14 de diciembre de 2026 · Aviso de despegue según el espacio aéreo · Publicado

- **Arreglo de seguridad:** antes el aviso de arriba solo miraba el clima y podía decir "DESPEGUE AUTORIZADO" con el piloto dentro de una zona restringida. Ahora el aviso toma lo peor entre el clima y el espacio aéreo.
- **Dentro de una zona prohibida, restringida o TFR:** dice "VUELO CANCELADO" y nombra la zona, por ejemplo "Estás dentro de la zona restringida MHR4 TONCONTIN. No se puede volar aquí sin permiso de la autoridad."
- **A menos de 0.5 NM del borde** de una de esas zonas: "PRECAUCIÓN", porque el error del GPS y el viento pueden meter al dron.
- **Dentro de una zona peligrosa:** "PRECAUCIÓN". El AIP la define como zona donde puede haber actividad peligrosa para el vuelo, pero no prohíbe entrar. Si la zona empieza alto (por ejemplo, desde 10000 ft sobre el nivel del mar), no cambia el aviso, porque un dron no llega ahí.
- **Dentro de un CTR:** "PRECAUCIÓN", porque hace falta permiso del control de tránsito aéreo. El TMA solo cuenta si empieza desde el suelo.
- **Espacio aéreo sin verificar** (sin ubicación, servicio caído o país sin fuente): nunca dice "DESPEGUE AUTORIZADO"; como máximo "PRECAUCIÓN". Mientras se revisa, dice "REVISANDO EL ESPACIO AÉREO".
- La tarjeta de espacio aéreo muestra primero la zona en la que estás, aunque haya otra más grave a varias millas.
- En el detalle del aviso, el espacio aéreo aparece como el primer factor.

### 14 de diciembre de 2026 · Seguridad de la base de datos · Publicado

- Las dos funciones internas (`handle_new_user`, que crea el perfil al registrarse, y `rls_auto_enable`, que protege cada tabla nueva) ya no se pueden llamar desde afuera, ni con sesión ni sin ella. Siguen funcionando por dentro.
- `handle_new_user` fija su ruta de búsqueda, para que nadie pueda colarle otra tabla con el mismo nombre.
- Comprobado: un registro de prueba (deshecho al final) sigue creando el perfil y el dron por defecto. El revisor de Supabase ya no marca esas dos funciones.
- Migración 0004 en `src/lib/supabase/migrations/`.

### 14 de diciembre de 2026 · Entrar solo con Google · Publicado

- La pantalla de entrada tiene solo el botón **Continuar con Google**. Se quitó el formulario de correo y contraseña: Zefyrio ya no guarda contraseñas, así que no hace falta revisar si están filtradas.
- La primera vez que alguien entra con Google se crea su cuenta de Zefyrio, igual que antes.
- De las 3 cuentas con contraseña, las 2 de Gmail ya tenían Google conectado y siguen entrando con Google (sus vuelos se conservan). La tercera (`info@cesarmatta.com`) era de prueba, sin vuelos, y se borró.
- Comprobado: la compilación pasa, la pantalla se ve bien en un teléfono y el botón lleva al inicio de sesión de Google.

### 14 de diciembre de 2026 · Entrar con un código por correo · Publicado

- Además de Google, se puede entrar con **cualquier correo**: se escribe el correo, llega un código y se entra con él. Sin contraseñas.
- La primera vez se crea la cuenta. Se puede reenviar el código cada minuto o cambiar el correo.
- Los correos salen de **Zefyrio <no-reply@nodyt.com>** por Resend (el dominio nodyt.com ya estaba verificado ahí). La clave de Resend es de solo envío y solo para nodyt.com ("Zefyrio Supabase SMTP").
- Plantillas "Magic link or OTP" y "Confirm sign up" en español, con el código. El código trae 8 números; la app acepta de 6 a 10.
- Comprobado: el correo llega a contact@nodyt.com con el asunto y texto nuevos, el código abre la sesión, y el aviso de "espera un minuto" aparece si se pide otro muy rápido. Quedó creada la cuenta de Zefyrio de contact@nodyt.com.
- Supabase permite 30 correos por hora con este servicio; se puede subir en Authentication → Rate Limits.

### 14 de diciembre de 2026 · Espacio aéreo en cada vuelo de la bitácora · Publicado

- Al guardar un vuelo nuevo se revisa el espacio aéreo **en el punto del vuelo** (el del GPS o el que se marque en el mapa) y se guarda: la zona, el mensaje, la fuente (OpenAIP o el AIP del país con su fecha AIRAC), las 5 zonas más cercanas y la hora de la revisión.
- El **estado del vuelo** ahora es el peor entre el clima y el espacio aéreo, igual que el aviso del panel Vuelo. Antes un vuelo dentro de una zona restringida con buen clima quedaba como "Se podía volar"; ahora queda "No volar" y nombra la zona.
- Si el vuelo se anota después, el espacio aéreo se guarda igual, con la aclaración "revisado ahora, no a la hora del vuelo" (las zonas no cambian con la hora; las restricciones temporales sí podrían).
- Mientras se revisa, el botón dice que espere. Si no hay señal y el servicio no responde en 8 segundos, el vuelo se guarda como "Sin verificar" (Precaución): la bitácora nunca queda bloqueada en el campo.
- El detalle del vuelo muestra un recuadro "Espacio aéreo" con la fuente y la hora de revisión. El CSV trae dos columnas nuevas: `espacio_aereo` y `espacio_aereo_fuente`.
- Los vuelos ya guardados no cambian; al editarlos se conserva lo que tenían.
- Comprobado en el demo con la posición en Toncontín: el formulario muestra la zona MHR4, el vuelo queda "No volar" y al editarlo se conserva. Con el servicio bloqueado, a los 8 segundos se guarda como "Sin verificar". Pruebas de la lógica: 7 de 7.

## Pendiente

### Necesita una cuenta o clave nueva

- **Clave de la FAA** para los NOTAM. Hace falta abrir una cuenta en la FAA.

### Espacio aéreo oficial de otros países

- **Brasil:** la fuente oficial (DECEA, edición AIRAC del 26 de noviembre de 2026) tiene todas las coordenadas, pero son cientos de zonas. Copiarlas a mano no es seguro; hace falta poder descargar la página `aisweb.decea.mil.br` desde aquí para cargarlas exactas.
- **Colombia:** el AIP de la Aerocivil (AIRAC AMDT 67/24) lista las zonas pero no publica sus coordenadas; remite a la norma RAC 5 y a las cartas. Por ahora sigue la copia de OpenAIP de enero de 2025 que ya tenía la app.
- **México y Argentina:** no se encontró en internet la sección ENR 5.1 oficial (SENEAM y ANAC). Solo hay copias de terceros, que no se usan.
- **CTR y TMA** (zonas de control de aeropuertos) todavía no se cargan del AIP; están en otra sección (ENR 2.1 y AD 2).
- **Honduras:** no se pudo confirmar si hay una edición más nueva que la del 20 de marzo de 2025, porque la página de la AHAC no terminó de cargar.

### Avisos de seguridad de la base de datos (Supabase)

El revisor de seguridad de Supabase no marca errores, solo estos avisos:

- **No apagar "Email" en Supabase:** el código por correo lo usa. Alguien con conocimientos técnicos aún podría crear una cuenta con contraseña por fuera de la app; solo se afectaría a sí mismo.
- Las tablas se pueden ver por GraphQL (sus nombres, no los datos de otros pilotos: cada fila sigue protegida). La app no usa GraphQL.

### Por revisar

- **OpenAIP, detalles menores que quedan de la auditoría:** el mapa solo pide el país del centro (no los vecinos que se ven), al volver a encender una capa se ven un momento los puntos de la zona anterior, y la ruta de la carta no tiene límite de uso (cualquiera podría gastar la cuota de la clave). En países con más de 1.000 obstáculos (EE. UU., Alemania) no se pueden revisar por ahora.
- **Licencia de OpenAIP:** sus datos son CC BY-NC 4.0 (no comercial). Si Zefyrio se cobra, hay que pedir permiso a OpenAIP.

- **Ver la app publicada en un teléfono real.** Desde aquí solo se puede revisar en un navegador.
- **Guardar un vuelo y el perfil en la nube con una cuenta real.** Desde aquí no se entra con cuentas; se revisó la base de datos por dentro y el demo.

- **Aeródromos sin METAR:** no se pudo comprobar desde aquí con la fuente de aviationweather.gov.

### Propuestas para decidir

- **Lista antes de volar:** batería, hélices, permiso y zona, guardada en la bitácora.
- **Ruta exacta de cada vuelo:** importar el archivo de vuelo que exportan apps como Airdata o Litchi. Los registros propios de DJI vienen cifrados.
- **Clima de vuelos pasados:** buscar el clima histórico de la fecha y el lugar cuando el vuelo se anota después.
- **Capa "Mis vuelos" en el Mapa principal.**
- **Mejores horas de hoy:** una franja por hora en verde, amarillo o rojo.
- **Lugares guardados:** sitios de vuelo frecuentes para abrirlos con un toque.
- **GNSS por constelación** (GPS, GLONASS, Galileo, BeiDou). Los datos reales solo se pueden leer en la app nativa de Android.

### Quedan avisos menores del revisor de código

- La pantalla de inicio de sesión recarga la página completa después de entrar. Es a propósito, para que la sesión quede activa.
- Dos imágenes usan la etiqueta `<img>` en lugar de la de Next.js. No afecta el funcionamiento.

### Más adelante

- **Plan comercial, prueba gratuita Pro, tiendas móviles y Perfil Empresa:** guardado completo en `ROADMAP_COMERCIAL.md` (registro obligatorio + prueba Pro 15/30 días, versión gratis con anuncios discretos, Piloto Pro, Perfil Empresa con flota/roles/órdenes/PDF marca blanca/baterías, y publicación en Play Store / App Store con Capacitor).
- **Apps para el teléfono** (Android e iOS), cuando todo lo anterior esté corregido.
