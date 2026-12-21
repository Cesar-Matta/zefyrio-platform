# Plan de Implementación · Zefyrio «Hábito Diario» (Estilo Apple Premium)

> **Objetivo:** Convertir a Zefyrio en la herramienta que todo piloto de drones en Latinoamérica abre **todos los días** — desde el café de la mañana hasta la entrega del reporte al cliente — manteniendo el diseño limpio, táctil y a pantalla completa estilo **Apple HIG (iOS Weather / Wallet / Fitness)**.

---

## Principios de diseño (Apple Premium)

- **Pantallas limpias, cero saturación:** la vista principal conserva su simplicidad; cada herramienta abre en una hoja a pantalla completa de arriba hacia abajo (`fullScreen`) con cabecera translúcida, tipografía jerárquica y tarjetas redondeadas (`22–24px`).
- **Offline-first y rápido en campo:** todo funciona y se consulta al instante incluso con mala señal (caché local + sincronización automática en Supabase).
- **Cero costos por consulta externa:** todos los cálculos (altitud de densidad, punto de rocío, autonomía estimada, cotizaciones, ciclos de batería, medallas y PDFs) corren **100% gratis** en el dispositivo y en nuestra infraestructura actual.

---

## Fases de implementación y criterios de aceptación

### Fase 1 · «Carnet de Inspección» (Apple Wallet en 1 toque)
*Resuelve el momento de tensión cuando policía, seguridad o autoridad (AHAC / Aerocivil) solicita papeles en campo.*
- **Qué se construye:**
  - Acceso directo **«Carnet de Inspección»** en el menú principal y en Mi Perfil.
  - Vista a pantalla completa estilo **Apple Wallet** (tarjetas apiladas tocables):
    1. **Piloto:** foto, nombre, documento, país/ciudad, licencia RPAS y semáforo de vigencia.
    2. **Certificado médico y seguro RC:** número, vencimiento y botón para abrir el escaneo/PDF en 1 toque.
    3. **Aeronave activa:** foto del dron, modelo, serie, matrícula y vencimiento.
  - Disponible **sin internet** gracias a la caché local del dispositivo.
- **Criterio de aceptación:** en móvil `390×844` abre a pantalla completa en <1 s, muestra licencia + médico + seguro + matrícula con semáforo de vigencia (vigente / por vencer / vencido) y permite abrir los escaneos adjuntos.

---

### Fase 2 · Altitud de Densidad, Punto de Rocío y Autonomía Real
*Responde antes de salir de casa: «¿cuánto me va a rendir cada batería hoy y se me va a empañar la lente?»*
- **Qué se construye:**
  - **Punto de rocío (Dew Point) visible** y alerta de condensación/empañamiento en cámara y hélices (cuando `Temp - Rocío <= 2.5 °C`) dentro de la ficha animada de **Condiciones**.
  - **Altitud de densidad (Density Altitude)** calculada con elevación del terreno + temperatura + presión, con impacto claro para ciudades altas (ej. Tegucigalpa, Bogotá, Quito, CDMX).
  - **Estimador rápido de autonomía real** por batería (ajustando los minutos nominales de tu dron habitual según viento en altura y altitud de densidad).
- **Criterio de aceptación:** valores reales calculados sin inventar datos (si falta un dato se indica explícitamente), reflejados en las unidades del piloto (`°C/°F`, `ft/m`, `kt/km/h`), con alerta visual clara cuando hay riesgo de condensación o pérdida de sustentación.

---

### Fase 3 · Control de Baterías LiPo y Mantenimiento Preventivo
*Protege el componente más caro y delicado del dron (\$150–\$300 por batería).*
- **Qué se construye:**
  - Nueva sección **«Baterías y mantenimiento»** dentro de **Mis drones** (almacenada en `pilot_profiles.settings` / nube sin migración obligatoria).
  - Registro de baterías numeradas por dron (`B1`, `B2`, `B3`…) con:
    - Ciclos acumulados + barra de salud visual estilo Apple Battery.
    - Fecha de último uso/carga + alerta automática de **«Lleva X días cargada / sin usar — pasar a almacenamiento»**.
    - Incremento rápido de ciclo al guardar un vuelo en Bitácora.
  - Recordatorios de mantenimiento por horas acumuladas del dron (hélices cada 50 h, revisión general cada 100 h).
- **Criterio de aceptación:** agregar, editar y sumar ciclos a baterías por dron en 1 toque; alertas visibles en Perfil y en Bitácora cuando una batería necesita almacenamiento o mantenimiento.

---

### Fase 4 · «Mis Spots» Favoritos + Briefing Matutino Automático
*Crea el hábito diario automático: el piloto abre Zefyrio cada mañana.*
- **Qué se construye:**
  - **«Mis spots»** (aprovechando la tabla existente `favorite_locations` en Supabase + caché local):
    - Guardar cualquier ubicación (GPS actual o buscada) con nombre y notas de campo (cables, permisos, parqueo, mejor hora de luz).
    - Tarjeta de **semáforo en vivo de tus spots** para saltar en 1 toque a su clima y mapa.
  - **Notificación diaria matutina (Web Push):**
    - Activable desde Alertas con hora preferida (ej. 06:30 a.m.): resume en 1 línea la mejor ventana del día, viento máximo, Kp y Golden Hour en tu ubicación/spot principal.
- **Criterio de aceptación:** guardar/editar/borrar spots sincronizados en la nube, saltar al clima/mapa de cualquier spot en 1 toque, y configurar el resumen matutino desde el menú de alertas.

---

### Fase 5 · «Pasaporte de Piloto» (Orgullo estilo Strava / Flighty)
*Fidelización emocional: ningún piloto quiere dejar de registrar un vuelo ni perder su historial.*
- **Qué se construye:**
  - Vista **«Pasaporte»** en Bitácora → Totales / Mapa:
    - Conteo de **ciudades, departamentos y países** donde has volado.
    - **Medallas e hitos desbloqueables** (Primer vuelo, 10 h, 25 h, 50 h, 100 h, 5 lugares, 10 lugares, Racha activa).
    - **Tarjeta visual premium compartible** (formato vertical 9:16 para historias de Instagram/WhatsApp con logo de Zefyrio, horas, lugares y mapa de puntos).
- **Criterio de aceptación:** medallas calculadas 100% con vuelos reales, exportación/compartición limpia sin errores en móvil y diseño estilo Apple Fitness.

---

### Fase 6 · Cotizador Rápido + Control de Ingresos de Misiones
*Convierte a Zefyrio en la oficina completa del piloto comercial/freelancer.*
- **Qué se construye:**
  - **Cotizador rápido de misión** (en Bitácora):
    - Calcula precio sugerido con: horas en campo, número de baterías, viáticos/traslado, tipo de servicio (inspección, fotogrametría, audiovisual) y edición.
    - Genera **Cotización PDF profesional** con los datos del piloto y el cliente.
    - Botón **«Convertir en Misión»** que precarga cliente, contrato y alcance directo en el flujo de Bitácora (Pre-vuelo → Vuelo → Post-vuelo → Reporte de Misión PDF).
  - **Resumen de ingresos mensuales** en Analítica (privado solo para el piloto).
- **Criterio de aceptación:** crear cotización en <30 s, exportar PDF limpio en móvil (`@media print`), convertir a misión sin reescribir datos y ver el total facturado por mes.

---

## Análisis real de costos para César

### 1. ¿Cuánto te cuesta **crear** todas estas 6 fases?
- **\$0 USD en dinero adicional** — es **solo tiempo** de desarrollo aquí.
- No requiere comprar ninguna API de pago, ni licencias nuevas, ni herramientas externas.

### 2. ¿Cuánto te cuesta cuando los pilotos **empiecen a usarlas**?

| Escala de pilotos activos | Vercel (Web/API) | Supabase (BD + Fotos + Auth) | Correos OTP (Resend) | Notificaciones Push | **Costo total / mes** |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **0 – 500 pilotos/mes** *(lanzamiento)* | \$0 (Hobby) | \$0 (Free: 500 MB BD, 1 GB fotos, 50k MAU) | \$0 (hasta 3.000/mes) | \$0 (Web Push nativo) | **\$0 USD/mes** |
| **500 – 2.500 pilotos/mes** *(crecimiento)* | \$20 (Pro) | \$25 (Pro: 8 GB BD, 100 GB fotos, 100k MAU) | \$0 – \$20 | \$0 | **\$45 – \$65 USD/mes** |
| **2.500 – 10.000 pilotos/mes** *(escala)* | \$20 – \$40 | \$25 – \$45 | \$20 | \$0 | **\$65 – \$105 USD/mes** |

### Notas clave de rentabilidad
- **Punto de equilibrio bajísimo:** si pasas a los planes pagos (\$45/mes en total), se cubren con **apenas 10 pilotos Pro (\$4.99/mes)** o **2 Empresas (\$29/mes)**.
- **Lo único opcional de pago aparte:**
  - **Flightradar24 Explorer (\$9/mes):** solo si decides ampliar tráfico ADS-B en Latinoamérica.
  - **Tiendas móviles (solo cuando decidas publicar app nativa):** Google Play \$25 pago único + Apple App Store \$99/año.
  - **OpenAIP comercial:** consultar licencia comercial con OpenAIP antes de cobrar dinero por la app (o apoyarse solo en capas oficiales de gobiernos).


---

## Plan de Monetización · Periodo de Gracia Dinámico y Publicidad 1-Clic

> **Documentos asociados:** [PRD.md](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/PRD.md), [ARCHITECTURE.md](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/ARCHITECTURE.md), [MANUAL_DE_INSTRUCCIONES.md](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/MANUAL_DE_INSTRUCCIONES.md).  
> **Principio:** Dejar la infraestructura montada con interruptor `ads_enabled = false` por defecto, lista para activar en 1 clic desde Superadmin.

### Fase M1 · Base de datos, periodo de gracia en servidor y endpoint comercial
- **Qué se construye:**
  - Migración SQL en `src/lib/supabase/migrations/` agregando `ads_enabled`, `default_grace_days` (default `30`, presets `30`, `20`, `14`), `ad_interstitial_cooldown_sec` e IDs de AdSense/AdMob en configuración de plataforma, más `trial_started_at` y `trial_ends_at` inmutables al crear perfil (con backfill para usuarios ya existentes).
  - Endpoint `GET /api/commercial/status` que calcula en servidor si el usuario está en gracia, en plan de pago o en `free` elegible para anuncios.
  - **Avisos periódicos en UI** (bienvenida, mitad del periodo, 3 días antes y último día) informando que después de ese tiempo se mostrará publicidad para mantener la aplicación gratuita, con enlace directo a Premium sin anuncios.
- **Criterio de aceptación:** un usuario nuevo recibe `default_grace_days` (`30`, `20` o `14` días) en servidor; los usuarios existentes reciben backfill limpio; cambiar `default_grace_days` a `20` o `14` en Superadmin aplica solo a registros posteriores sin recortar cuentas existentes; borrar `localStorage` no reinicia los días gratis.

### Fase M2 · Controles en Superadmin (Interruptor 1-Clic + Días de gracia)
- **Qué se construye:**
  - Pestaña/sección de Monetización en `/admin` para encender/apagar `ads_enabled` en 1 clic, ajustar `default_grace_days` (`30`, `20`, `14`), ajustar cooldown y guardar IDs de AdSense/AdMob con auditoría en bitácora administrativa.
- **Criterio de aceptación:** al apagar `ads_enabled`, ninguna respuesta de `/api/commercial/status` expone IDs ni activa scripts en clientes; al encenderlo, se refleja sin redeploy.

### Fase M3 · Motor de publicidad (`AdProvider`, `ConsentBanner`, `AdBanner`, `AdGateModal`)
- **Qué se construye:**
  - `AdProvider` y `ConsentBanner` (CMP) que solo cargan scripts de AdSense en web cuando `showAds === true` y respetan preferencia personalizada vs. no personalizada (`npa=1`).
  - `AdBanner` discreto estilo SkyVector en márgenes seguros (Clima, Mapa fuera del canvas, Bitácora, Perfil), más rutas públicas `/ads.txt` y `/app-ads.txt` en `src/proxy.ts`.
  - `AdGateModal` («Ver anuncio para continuar» / «Quitar anuncios con Premium») en herramientas de alto valor/productividad usando **AdMob Rewarded/Interstitial en iOS/Android** (y en Web únicamente aviso propio de Premium + formatos nativos AdSense sin incentivar clics, cumpliendo las políticas de AdSense), **nunca** bloqueando el semáforo operacional, METAR, NOTAM ni alertas de seguridad, y con fallback limpio offline.
  - Interfaz adaptadora para **Google AdMob** (`@capacitor-community/admob` + ATT en iOS) cuando la app se empaquete para App Store / Google Play.
- **Criterio de aceptación:** con `ads_enabled = false`, cero scripts de Google cargados; con `ads_enabled = true`, usuario `pro`/`trial` ve 0 anuncios, usuario `free` vencido ve banner + puerta con cooldown y fallback offline, y rechazo de cookies sirve anuncios no personalizados.

### Fase M4 · Favicon, identidad en navegador y cumplimiento legal previo al encendido
- **Qué se construye:**
  - Favicon multi-resolución (`16×16`, `32×32`, `48×48`) en `public/favicon.ico` y `landing/public/favicon.ico` enlazado en `landing/src/layouts/Layout.astro` (ya creado; validar en navegador y metadatos PWA/tiendas).
  - Actualización de [privacidad/page.tsx](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/src/app/privacidad/page.tsx) listando Google AdSense/AdMob y habilitando enlace de preferencias de privacidad (*California Privacy Choices* / CMP) al activar publicidad.
  - Verificación de formularios *Data Safety* (Google Play) y *App Privacy Labels* (App Store).
- **Criterio de aceptación:** `/favicon.ico` carga sin 404 en app y landing; `/privacidad` refleja exactamente los socios publicitarios activos y permite reabrir las preferencias de consentimiento.


### Fase M5 · Tips Inteligentes de Descubrimiento (basados en `feature_events`)
- **Qué se construye:**
  - Endpoint `GET /api/tips/next` que cruza el catálogo de funciones (`TrackableFeature` en `src/lib/telemetry/trackFeature.ts`) con el historial real en `feature_events` del usuario y global, priorizando herramientas útiles con menor adopción (`tool_carnet`, `tool_batteries`, `tool_spots`, `tool_quotes`, `tool_passport`, `tool_courses`, `action_mission_pdf`, `tab_windy`).
  - Componente `FeatureTipToast.tsx`: pop-up/pill muy discreto con botón **«Probar ahora»** (abre directo la herramienta) y cierre **«×»** que guarda `dismissed_tips`.
  - Reglas anti-fatiga: máximo 1 tip cada 24–48 h, nunca al abrir un formulario o alerta crítica, y exclusión automática si el piloto ya usó la función.
- **Criterio de aceptación:** un piloto que usa mucho `tab_mapa` pero nunca abrió `tool_carnet` o `tool_batteries` recibe un tip discreto de esa función; al probarla o cerrarla con «×», no vuelve a mostrarse.


---

## Plan de Rediseño de Landing (`nodyt.com/zefyrio` · Producto de NODYT LLC)

> **Estado actual detectado:** `landing/src/pages/index.astro` solo tiene `Hero`, `Problem` y `Solution` en inglés, con secciones pendientes (`Capabilities`, `Weather Intelligence`, `Flight Profiles`, `Safety`, `Proof`, `FAQ`, `Final CTA`).

### Fase L1 · Arquitectura comercial, copy multi-idioma (`ES / EN / PT`) y showcase completo de funciones
- **Qué se construye:**
  - Posicionamiento claro bajo **NODYT LLC** (cabecera, prueba de marca y pie de página) y actualización de `APP_URL` en `landing/src/consts.ts` al dominio de producción (`https://zefyrio.nodyt.com`).
  - Secciones completas mostrando todas las funciones reales de Zefyrio:
    1. **Decisión de vuelo (`GO / CAUTION / NO-GO`)** + viento en altura (`80m/120m`), punto de rocío y altitud de densidad.
    2. **Espacio aéreo y tráfico:** capas aeronáuticas (`CO`, `BR`, `MX`, `HN`, `US`), `NOTAMs`, `SIGMET` y tráfico `ADS-B`.
    3. **Clima espacial y GNSS:** índice `Kp` y visibilidad de satélites.
    4. **Oficina del piloto:** **Carnet de Inspección offline**, gestión de **Drones y Baterías LiPo**, **Mis Spots** + alertas, **Bitácora**, **Cotizador PDF**, **Pasaporte** y **Reportes de misión con código QR verificable (`/verify`)**.
  - Comparativa transparente **Gratis (con periodo de gracia inicial sin anuncios) vs. Premium**, **FAQ** por país/tiendas y **CTA final**.
- **Criterio de aceptación:** la landing comunica todas las funciones reales sin prometer capacidades inexistentes, funciona en móvil y escritorio y enlaza correctamente a la app y a `/terminos`, `/privacidad`, `/seguridad` y `/cuenta/eliminar`.

### Fase L2 · Diseño visual premium, SEO técnico y optimización de conversión
- **Qué se construye:**
  - Capturas reales actualizadas del HUD/módulos (reemplazando placeholders), micro-animaciones limpias con `prefers-reduced-motion`, Open Graph (`og.png`), JSON-LD multi-idioma y verificación de rendimiento/accesibilidad (`lighthouse` / SEO).
- **Criterio de aceptación:** `npm --prefix landing run build` sin errores, `robots.txt` y `sitemap-index.xml` válidos, favicon e imágenes cargando sin 404 y enlaces verificados en navegador.
