# ARCHITECTURE · Periodo de Gracia Dinámico y Publicidad 1-Clic

> **Estado:** Diseño técnico auditado (pendiente de implementación).

---

## 1. Diagrama de componentes y flujo de decisión

```
Usuario autenticado
   │
   ▼
[Server: getCommercialState(userId)]  (Supabase + auth.getUser())
   ├── plan IN ('pro_monthly','pro_yearly','vip','enterprise') ──▶ adsAllowed = false (Premium)
   ├── now() < trial_ends_at                                  ──▶ adsAllowed = false (En Gracia)
   └── plan = 'free' AND now() >= trial_ends_at               ──▶ adsAllowed = true
                                                                     │
                                                                     ▼
                                                      [platform_settings.ads_enabled]
                                                        ├── false ──▶ No carga scripts/SDKs
                                                        └── true  ──▶ [AdRuntime]
                                                                        ├── Web/PWA ──▶ ConsentBanner (CMP) + AdSense
                                                                        └── App iOS/Android ──▶ ATT (iOS) + AdMob SDK
```

---

## 2. Modelo de datos propuesto (Nueva migración Supabase)

1. **`platform_settings` (o extensión de configuración global existente en `0009_superadmin_platform.sql`):**
   - `ads_enabled boolean NOT NULL DEFAULT false`
   - `default_grace_days integer NOT NULL DEFAULT 30 CHECK (default_grace_days BETWEEN 0 AND 90)`
   - `ad_interstitial_cooldown_sec integer NOT NULL DEFAULT 180`
   - `adsense_client_id text` (ej. `ca-pub-XXXXXXXXXXXXXXXX`, no secreto)
   - `adsense_slot_banner text`, `admob_banner_ios text`, `admob_banner_android text`, `admob_interstitial_ios text`, `admob_interstitial_android text`
2. **`pilot_profiles` (o tabla de suscripción/cuenta del piloto):**
   - `trial_started_at timestamptz`
   - `trial_ends_at timestamptz`
   - Trigger/función al crear perfil: fija `trial_started_at = now()` y `trial_ends_at = now() + (default_grace_days || ' days')::interval` **una sola vez** (nunca se sobrescribe al iniciar sesión ni al cambiar `default_grace_days`).
   - **Backfill de usuarios existentes:** al ejecutar la migración, asignar `trial_started_at = COALESCE(trial_started_at, created_at)` y `trial_ends_at = COALESCE(trial_ends_at, now() + interval '30 days')` para no afectar de golpe a los primeros usuarios registrados antes de la migración.
3. **Seguridad RLS y archivos públicos de verificación (`ads.txt` / `app-ads.txt`):**
   - El cliente solo puede leer su propio estado comercial (`plan`, `trial_ends_at`, `ads_enabled` efectivo) vía endpoint/RPC seguro; nunca puede modificar `trial_ends_at`, `plan` ni `platform_settings`.
   - Agregar `public/ads.txt` (AdSense) y `public/app-ads.txt` (AdMob) y excluir `/ads.txt` y `/app-ads.txt` de redirección en `src/proxy.ts` (`isPublicRoute`).

---

## 3. Capas de aplicación (Next.js + Capacitor futuro)

1. **Endpoint de estado comercial (`GET /api/commercial/status`):**
   - Devuelve `{ tier, isInGrace, graceDaysRemaining, trialEndsAt, showAds, adsConfig }` calculado 100 % en servidor.
   - Si `showAds === false`, no devuelve IDs ni habilita carga de scripts.
2. **Componentes UI en `src/components/ads/`:**
   - `AdProvider.tsx`: lee `/api/commercial/status`, gestiona el estado de consentimiento (`consent: 'granted' | 'npa' | 'pending'`) y evita inyectar `<script>` de AdSense si `showAds === false`.
   - `ConsentBanner.tsx`: se renderiza **únicamente** cuando `showAds === true` y el usuario aún no eligió preferencia. Guarda elección en `localStorage` (`zefyrio_ad_consent`) y permite reabrirla desde el pie de página (*Preferencias de cookies / privacidad*).
   - `AdBanner.tsx`: slot responsivo para bordes/pie en vistas no críticas; colapsa a `null` si `showAds === false` o si hay error/adblocker (sin romper el layout).
   - `AdGateModal.tsx`: puerta reutilizable para acciones de productividad (`Ver anuncio para continuar` / `Pasar a Premium`), con cooldown de frecuencia (`ad_interstitial_cooldown_sec`) y fallback limpio si el anuncio no carga (no dejar bloqueado al usuario por un fallo de red del proveedor de anuncios).
3. **Adaptador Móvil (Capacitor):**
   - Detección de entorno nativo (`Capacitor.isNativePlatform()`).
   - En Web → carga AdSense. En iOS/Android → invoca AdMob SDK (solicita ATT en iOS antes de anuncios personalizados).
4. **Panel Superadmin (`src/components/admin/`):**
   - Nuevo control en configuración de plataforma:
     - Toggle **«Activar publicidad para plan Gratis»** (`ads_enabled`).
     - Selector/input **«Días de periodo de gracia para nuevos registros»** (`30`, `20`, `14`).
     - Campos para IDs de AdSense/AdMob y cooldown entre intersticiales.

---

## 4. Manejo de fallos y modo sin conexión (Offline-first)

- Si el usuario está **sin conexión** (en campo volando) o la red de anuncios falla/tarda > 3 s:
  - `AdBanner` se oculta sin errores visuales.
  - `AdGateModal` permite continuar tras el aviso (o usa el cooldown) para no inutilizar la app offline.
- Ningún error de AdSense/AdMob debe bloquear el renderizado del HUD ni el registro en bitácora.


---

## 5. Tips Inteligentes de Descubrimiento (`feature_events`)

- **Fuente de datos:** tabla existente `feature_events` alimentada por `src/lib/telemetry/trackFeature.ts`.
- **Endpoint:** `GET /api/tips/next` calcula en servidor las funciones de alto valor que el usuario tiene en `0` usos (o menor frecuencia), ordenadas por prioridad configurada y menor adopción global.
- **Componente UI:** `src/components/ui/FeatureTipToast.tsx` — pill discreta con cooldown local/servidor (`last_tip_shown_at` y `dismissed_tips`), acción directa para abrir la herramienta correspondiente y control en `/admin` para activar/pausar tips.
