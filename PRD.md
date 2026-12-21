# PRD · Sistema de Periodo de Gracia Dinámico y Publicidad 1-Clic (Zefyrio)

> **Estado:** Borrador auditado para aprobación (sin código implementado aún).  
> **Empresa / Producto:** NODYT LLC · Zefyrio (Web / PWA + futuras apps iOS y Android).  
> **Relación con otros documentos:** Complementa [PROPUESTA_GRATIS_PREMIUM.md](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/PROPUESTA_GRATIS_PREMIUM.md) y [SEGURIDAD_Y_TIENDAS.md](file:///c:/Users/csarm/Documents/Proyectos/ANTIGRAVITY/proyectos/zefyrio/SEGURIDAD_Y_TIENDAS.md).

---

## 1. Objetivo y visión comercial

Permitir que cada piloto nuevo disfrute de Zefyrio **sin publicidad** durante un periodo de gracia configurable (inicialmente **30 días**, ajustable desde Superadmin a **20 → 14 días** según crezca la base de usuarios). Al vencer ese periodo sin pasar a un plan de pago, la cuenta transiciona automáticamente a **Gratis con publicidad** (Google AdSense en web y Google AdMob en iOS/Android), generando fricción controlada en herramientas de alto valor para impulsar la conversión a **Premium sin anuncios**.

Todo el sistema se deja montado detrás de un **interruptor maestro de 1 clic (`ads_enabled = false` por defecto)** para activarlo solo cuando el negocio y las cuentas de AdSense/AdMob estén listas.

---

## 2. Usuarios y estados de cuenta

1. **Usuario en Periodo de Gracia (`trial`):**
   - Cuenta recién creada (`trial_ends_at = created_at + grace_days` vigente en el momento del registro).
   - Ve **cero anuncios**.
   - Recibe **avisos periódicos** transparentes (ej. bienvenida, mitad del periodo, **3 días antes** y **último día**) explicando que al finalizar ese tiempo se mostrará publicidad para mantener la aplicación gratuita, con acceso directo para pasar a Premium sin anuncios.
2. **Usuario Gratis (`free` con periodo vencido):**
   - Conserva acceso a todos sus vuelos, drones, documentos y funciones de seguridad de vuelo.
   - Si `ads_enabled = true`, ve banners discretos estilo SkyVector y puertas «Ver anuncio para continuar» en acciones de productividad/alto valor (con botón directo para pasar a Premium sin anuncios).
3. **Usuario de Pago (`pro_monthly`, `pro_yearly`, `vip`, `enterprise`):**
   - **Cero anuncios** (ni scripts ni SDKs publicitarios cargados).
4. **Superadmin:**
   - Controla en 1 clic `ads_enabled` (ON/OFF), `default_grace_days` (`30`, `20`, `14`), y los IDs de bloques de anuncios sin necesidad de desplegar código nuevo.

---

## 3. Reglas de negocio y experiencia de usuario (UX)

### 3.1 Periodo de gracia decreciente (30 → 20 → 14 días)
- **Inmutabilidad por cohorte:** cambiar `default_grace_days` de 30 a 14 días afecta **únicamente a cuentas nuevas**; a los usuarios existentes no se les acorta retroactivamente su `trial_ends_at`.
- **Fuente única de verdad en servidor:** `trial_ends_at` se calcula y guarda en Supabase al crear la cuenta. Limpiar caché, cambiar de navegador o reinstalar la app **no** reinicia los días gratis.
- **Transición automática sin cron frágil:** la elegibilidad (`isAdFree`) se evalúa en cada petición/sesión comparando `now() < trial_ends_at` o plan de pago activo.

### 3.2 Ubicación de anuncios y seguridad operacional
- **Regla de oro de seguridad aérea:** NUNCA se bloqueará con un anuncio intersticial el semáforo operacional («se puede volar / precaución / no volar»), METAR, NOTAM, SIGMET ni alertas de espacio aéreo.
- **Capa 1 — Banners fijos discretos (estilo SkyVector):**
  - En bordes seguros o al pie de vistas de **Clima**, **Mapa** (fuera del canvas del mapa), **Bitácora** y **Perfil**, sin tapar controles críticos.
- **Capa 2 — Puerta de valor y formatos por plataforma (cumpliendo políticas de Google):**
  - **En App Móvil (Google AdMob):** se permiten anuncios **Intersticiales** y **Recompensados (*Rewarded*)** antes de acciones de productividad/pro (por ejemplo: generar reporte PDF/QR, abrir pronóstico extendido, cotizador o analítica avanzada), ofreciendo dos botones: **«Continuar gratis viendo un anuncio»** o **«Quitar anuncios con Premium»**.
  - **En Web (Google AdSense):** Google AdSense **prohíbe** incentivar clics o bloquear acciones detrás de un banner web personalizado. Por ello, en Web se usarán únicamente formatos permitidos por AdSense (**banners display** estilo SkyVector + **viñetas/anclas automáticas de AdSense**), combinados con avisos propios de **«Pasa a Premium para quitar la publicidad»** sin exigir clics en anuncios.
  - Con límite de frecuencia (*frequency cap*, ej. máximo 1 intersticial cada X minutos) para no romper la usabilidad.

---

## 4. Requisitos legales y de tiendas (Apple App Store & Google Play)

1. **Separación estricta Web vs. App móvil:**
   - **Web / PWA:** Google **AdSense**.
   - **iOS / Android (empaquetado nativo/Capacitor):** Google **AdMob** (Google prohíbe etiquetas web de AdSense dentro de apps móviles).
2. **Consentimiento y privacidad cuando `ads_enabled = true`:**
   - **Web (CMP / Banner de cookies):** al encender `ads_enabled`, se muestra automáticamente un banner de consentimiento para cookies publicitarias (Colombia, Brasil LGPD, México, Honduras, EE. UU.). Si el usuario rechaza cookies personalizadas, se solicitan **anuncios no personalizados** (`npa=1`).
   - **iOS (App Tracking Transparency — ATT):** si se usan anuncios personalizados en iOS, disparar el prompt nativo ATT antes de inicializar IDFA.
   - **CCPA/CPRA (California):** habilitar enlace/opción *«No vender ni compartir mi información personal / Preferencias de privacidad»* cuando haya anuncios personalizados activos.
   - **Actualización de `/privacidad` y formularios de tiendas:** antes de encender `ads_enabled` en producción, listar Google AdSense / AdMob como socios publicitarios en `/privacidad` y actualizar *Data Safety* (Google Play) y *App Privacy Labels* (App Store).
3. **Respeto a pagos de tiendas:** si se cobra Premium dentro de iOS o Android, usar **Apple In-App Purchase** / **Google Play Billing** (o el flujo permitido por cada tienda).

---

## 5. Criterios de éxito

- Interruptor `ads_enabled = false` por defecto: **cero** scripts, cookies ni llamadas publicitarias en producción hasta que el administrador lo active.
- Activación en **1 clic** desde Superadmin (y respaldo por variables de entorno).
- **0 % de anuncios** para usuarios en periodo de gracia o con plan de pago activo.
- Transición automática exacta al vencer `trial_ends_at`.


---

## 6. Tips Inteligentes de Descubrimiento (basados en el log de uso)

- **Objetivo:** Aumentar el valor percibido de Zefyrio recomendando de forma muy discreta las herramientas que el piloto **aún no usa** (según `feature_events` en `trackFeature.ts`, por ejemplo `tool_carnet`, `tool_batteries`, `tool_spots`, `tool_quotes`, `tool_passport`, `tool_courses`, `action_mission_pdf`, `tab_windy`), en lugar de sugerir funciones que ya domina como el mapa.
- **Formato:** Tarjeta/pill discreta no bloqueante con beneficio en 1 línea, botón **«Probar ahora»** (navega directo a la función) y **«×»** para descartar.
- **Reglas anti-fatiga:** máximo 1 tip por sesión o cada 24–48 h; nunca durante formularios activos ni sobre alertas de seguridad; si el usuario ya usó la función o la descartó, deja de aparecer.


---

## 7. Rediseño de la Landing (`nodyt.com/zefyrio`)

- **Objetivo:** Rehacer `landing/` (actualmente solo `Hero`, `Problem` y `Solution` en inglés) para que Zefyrio se venda solo como producto insignia de **NODYT LLC**, mostrando todas sus capacidades reales en **ES / EN / PT** con conversión directa a la app.
- **Bloques clave:** Hero con captura real del HUD + sello *NODYT LLC*, tour interactivo/visual de módulos (Clima/Viento en altura, Kp/GNSS, Espacio Aéreo/ADS-B/NOTAMs, Bitácora + Reportes QR verificables, Carnet offline, Baterías LiPo, Cotizador y Pasaporte), comparativa **Gratis (30 días sin anuncios) vs. Premium**, FAQ (aviación en CO/BR/MX/HN/USA + privacidad), CTA final y enlaces legales completos.
