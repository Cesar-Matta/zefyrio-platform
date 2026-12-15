# Plan Maestro del Superadministrador — Zefyrio (Nivel SaaS Profesional)

> **Estado:** Fases 1–5 implementadas en código y listas para activar (falta aplicar `0009_superadmin_platform.sql` en Supabase y agregar `SUPERADMIN_EMAILS=arexatc@gmail.com` + `SUPABASE_SERVICE_ROLE_KEY` en Vercel). Ver guía de operación en `MANUAL_SUPERADMIN.md`.
> **Enfoque:** Diseñado con las mejores prácticas de grandes plataformas SaaS (Stripe, Linear, Notion, Vercel), adaptado al tamaño y etapa actual de Zefyrio para que puedas operar todo el negocio desde `/admin` sin fricción y sin costo extra.
> **Cuentas de Empresas / Flotas:** Dejamos la base de datos preparada ("el enchufe") desde hoy para no rehacer nada después, pero su portal completo queda separado como **Fase Futura** para no desgastarnos ahora.

---

## 0. Qué existe hoy vs. qué vamos a construir

- **Ya existe en el proyecto (base inicial):**
  - Ruta protegida `/admin` (`src/app/admin/page.tsx`) y botón privado «Panel Superadmin» en `UserMenu.tsx` (invisible para pilotos normales).
  - Verificación en servidor por `SUPERADMIN_EMAILS` + cliente `service_role` aislado (`src/lib/admin/auth.ts`).
  - Directorio básico (hasta 500 usuarios), notas internas, envío de recuperación de contraseña, reenvío de confirmación, CSV básico, salud de servicios (`/api/admin/health`) y migración `0008_admin_support.sql` (`admin_user_notes`, `admin_audit_logs`).
- **Qué falta para tener un panel completo de nivel empresarial:**
  1. Activar variables privadas (`SUPERADMIN_EMAILS` y `SUPABASE_SERVICE_ROLE_KEY`) y aplicar migraciones en Supabase.
  2. **Medición real de entradas a la plataforma** (visitantes, sesiones `/demo`, usuarios activos diarios/semanales/mensuales, gráficas y embudo).
  3. **Administración total de usuarios** (paginación ilimitada, ficha completa, confirmar correo manualmente, suspender/reactivar, cerrar sesiones, invitar, eliminar con seguridad).
  4. **Gestión de Planes y Pruebas** alineada a `ROADMAP_COMERCIAL.md` (`Gratis`, `Trial Pro`, `Piloto Pro`, `Cortesía/VIP`, `Empresa`).
  5. **Módulo de Pagos e Ingresos** (registro manual para Nequi/PSE/transferencia desde el día 1 + estructura lista para Stripe / MercadoPago / App Store / Google Play, con métricas de MRR/ingresos).
  6. **Bandeja de Soporte y Mensajes de Contacto** (formulario in-app y en login/soporte que guarda tickets en tu bandeja de `/admin` con estados, prioridad y respuesta rápida).
  7. **Avisos Globales (Banners)** para comunicados a usuarios sin tocar código + bitácora de auditoría completa.
  8. **Base preparada para Cuentas de Empresas** (tablas listas sin construir aún el portal B2B).

---

## 1. Arquitectura de Seguridad y Privacidad (Estándar Enterprise)

1. **Verificación estricta en servidor:** toda página `/admin` y toda API `/api/admin/*` valida la sesión real de Supabase (`supabase.auth.getUser()`) contra `SUPERADMIN_EMAILS` (variable privada de servidor, jamás `NEXT_PUBLIC_`). Un usuario normal recibe redirección a `/` o `403 Forbidden`.
2. **`service_role` solo en backend:** la llave maestra de Supabase jamás sale al navegador.
3. **Aislamiento RLS:** todas las tablas administrativas (`admin_*`, `platform_visits`, `payments`, `support_tickets`, `global_announcements`, `organizations`) tienen RLS habilitado **sin políticas públicas de escritura/lectura indebida**.
4. **Privacidad de pilotos:** el panel muestra métricas, estado de cuenta y datos de soporte, **nunca documentos privados escaneados** (cédulas, licencias o fotos privadas).
5. **Controles anti-error humano:**
   - El Superadmin **no puede suspenderse ni eliminarse a sí mismo**.
   - Eliminar una cuenta exige escribir el correo exacto del usuario como doble confirmación.
   - Toda acción administrativa (cambio de plan, pago, suspensión, eliminación, cierre de ticket) queda registrada en `admin_audit_logs` con fecha, admin, usuario afectado y motivo.

---

## 2. Los 6 Módulos del Panel `/admin`

El panel tendrá navegación limpia por pestañas (móvil y escritorio, estilo Apple coherente con Zefyrio):
`Resumen` · `Usuarios` · `Planes y Pagos` · `Soporte` · `Comunicados` · `Sistema`

### Módulo 1 · Resumen Ejecutivo, Registros y Entradas (Analytics & Funnel)
Responde al instante: **¿cuántas personas se registraron? ¿cuántas entraron hoy? ¿estamos creciendo?**
- **KPIs de Registros:**
  - Total usuarios reales registrados (excluyendo sesiones anónimas de `/demo`).
  - Nuevos registros: **Hoy / Últimos 7 días / Últimos 30 días** (con % de crecimiento).
  - Correos confirmados vs. sin confirmar.
  - Perfil completo vs. onboarding incompleto.
  - Personas que probaron **`/demo`** (medidas aparte para calcular conversión).
- **KPIs de Entradas a la Plataforma:**
  - **Entradas únicas:** Hoy / Últimos 7 días / Últimos 30 días (personas que realmente abrieron la plataforma, tengan sesión abierta o sean visitantes).
  - **Desglose:** Visitantes sin cuenta (`/login`, `/demo`, `/verify`) vs. Pilotos activos (**DAU / WAU / MAU**).
  - Dispositivo (Móvil vs. Escritorio) y Top países/ciudades (usando cabecera gratuita `x-vercel-ip-country` de Vercel).
- **Gráfica diaria (`7d / 30d / 90d`):**
  - Comparativa limpia de **Entradas diarias** y **Nuevos registros diarios**.
- **Embudo de Conversión (Funnel):**
  - `Visitantes` → `Probaron Demo` → `Registrados` → `Confirmados` → `Perfil completo` → `1er vuelo registrado` → `Plan Pro`.

### Módulo 2 · Administración Total de Usuarios (CRM de Pilotos)
- **Directorio escalable (sin límite de 500 usuarios):**
  - Paginación real y búsqueda rápida por correo, nombre, ciudad, país, proveedor o etiqueta.
  - Filtros combinables:
    - Estado: `Todos`, `Activos (7d)`, `Inactivos (+30d)`, `Sin perfil`, `Sin confirmar`, `Suspendidos`.
    - Plan: `Gratis`, `Trial Pro`, `Piloto Pro`, `Cortesía / VIP`, `Empresa`.
  - Ordenamiento: `Más recientes`, `Última entrada`, `Más entradas`, `Más vuelos`.
- **Ficha detallada del usuario (panel lateral / modal):**
  - Identidad y acceso: nombre, correo, proveedor (Google/Correo), país/ciudad, registro, último login, **última entrada real (`last_seen_at`)**, **total de entradas**, estado de cuenta.
  - Uso real: drones activos, vuelos registrados, baterías, lugares guardados y estado de Push.
  - Plan actual, fecha de vencimiento, historial de pagos, tickets de soporte abiertos, etiquetas (`Beta Tester`, `VIP`, `Instructor`, `Empresa interesada`) y notas internas.
  - Historial de auditoría de ese usuario.
- **Acciones en 1–2 toques (todas auditadas):**
  1. **Confirmar correo manualmente** (cuando el usuario no recibió el email).
  2. **Reenviar confirmación** o **enviar recuperación de contraseña**.
  3. **Suspender / Reactivar cuenta** (`ban_duration` en Supabase Auth; bloquea acceso y muestra mensaje de soporte).
  4. **Forzar cierre de sesión** (útil si el usuario perdió el celular o tiene sesión atascada).
  5. **Invitar / Crear usuario manualmente** (`+ Invitar usuario` para testers, socios o clientes).
  6. **Eliminar cuenta permanentemente** (doble confirmación escribiendo el correo; limpia `auth.users` y cascada).
  7. **Exportar a CSV** con los filtros actuales.

### Módulo 3 · Gestión de Planes y Pruebas (Subscriptions & Entitlements)
Alineado directamente con `ROADMAP_COMERCIAL.md`:
- **Catálogo de planes:**
  - `free` — **Plan Gratis (\$0)**
  - `trial` — **Trial Pro (15 o 30 días)**
  - `pro_monthly` — **Piloto Pro Mensual (\$4.99 USD/mes)**
  - `pro_yearly` — **Piloto Pro Anual (\$39 USD/año · lanzamiento \$29/año)**
  - `vip` — **Cortesía / VIP (vitalicio o por fecha)** para testers, embajadores y socios.
  - `enterprise` — **Empresa / Flota** (conectado a `organizations` en fase futura).
- **Qué puedes hacer desde `/admin`:**
  - Cambiar el plan de cualquier usuario en 1 toque.
  - Botones rápidos: `+15 días Trial`, `+30 días Pro`, `+1 año Pro`, `Cortesía VIP`, `Volver a Gratis`.
  - Ver alertas automáticas de **pruebas o suscripciones que vencen en los próximos 7 días** para seguimiento o renovación.
  - Exponer un endpoint ligero para la app (`GET /api/me/entitlements` en fase comercial) que lee el plan activo de forma segura desde el servidor.

### Módulo 4 · Pagos, Ingresos y Facturación (Billing & Revenue)
Así lo manejan las grandes SaaS cuando arrancan y luego escalan a pasarelas automáticas:
- **KPIs Financieros en tiempo real:**
  - **Ingresos del mes actual** y **Total histórico** (en USD equivalente + moneda original).
  - **MRR estimado** (Ingreso Mensual Recurrente) y **Suscriptores Pro activos**.
  - **Pagos pendientes / fallidos** y **Renovaciones próximas (7 días)**.
- **Historial de pagos (`payments`):**
  - Lista filtrable por estado (`Pagado`, `Pendiente`, `Fallido`, `Reembolsado`), método (`Manual / Transferencia`, `Nequi / PSE`, `Stripe`, `MercadoPago`, `App Store`, `Google Play`) y fechas.
  - Referencia/comprobante, moneda (`USD`, `COP`, `MXN`, `BRL`, etc.), monto, usuario y plan asociado.
- **Registrar pago manual (clave para empezar a cobrar ya):**
  - Botón `+ Registrar pago`: seleccionas el usuario, monto, moneda, método (transferencia, Nequi, efectivo, link de pago), referencia y si deseas **activar/renovar su plan Pro automáticamente** al guardar.
- **Preparado para automatización futura (Webhooks):**
  - La tabla `payments` ya incluye `provider` y `provider_tx_id` (único), de modo que cuando conectemos Stripe, MercadoPago, Apple o Google Play, sus webhooks insertarán pagos aquí automáticamente sin cambiar la pantalla de `/admin`.

### Módulo 5 · Bandeja de Soporte y Mensajes de Contacto (Inbox / Tickets)
Para que no pierdas mensajes ni dependas solo del correo disperso:
- **Entrada de mensajes desde la plataforma:**
  - En el botón de **Soporte / Contacto** dentro de la app (`UserMenu.tsx`) y en la pantalla de `/login` (para quienes tienen problemas al entrar o empresas interesadas), el usuario puede enviar un mensaje estructurado:
    - Categoría: `Soporte técnico`, `Problema de acceso`, `Pagos / Plan Pro`, `Sugerencia`, `Consulta Empresa / Flota`.
    - Asunto y mensaje (+ correo de contacto si no tiene sesión, o auto-completado si está logueado, más metadata útil automática: dispositivo, idioma y ruta).
- **Bandeja de tickets en `/admin`:**
  - Contador de **mensajes sin leer / abiertos** en la barra superior.
  - Filtros por estado (`Nuevo`, `En proceso`, `Resuelto`, `Cerrado`), categoría y prioridad (`Normal`, `Alta`, `Urgente`).
  - Vista de detalle con botón de **abrir ficha del usuario** (si tiene cuenta), cambiar estado/prioridad, agregar nota interna y **responder en 1 toque** por correo (`mailto:` prellenado con asunto `[Ticket #123]`) o WhatsApp si dejó teléfono.

### Módulo 6 · Comunicados Globales, Salud del Sistema y Auditoría
- **Avisos Globales (`global_announcements`):**
  - Crear un banner discreto visible dentro de Zefyrio (tipo `info`, `novedad`, `mantenimiento`, `promo`), con fecha de inicio/fin, idioma opcional y botón de activar/desactivar en 1 clic.
- **Salud del sistema en vivo (`/api/admin/health`):**
  - Estado y latencia de Supabase, Clima, Espacio Aéreo, Push y variables críticas.
- **Bitácora de Auditoría (`admin_audit_logs`):**
  - Historial filtrable por acción, admin o usuario objetivo, exportable a CSV.

---

## 3. Cuentas de Empresas / Flotas (Preparado Hoy · Portal en Fase Futura)

Para que hoy **no te desgastes** construyendo el portal completo de empresas, pero **nunca tengas que migrar ni romper la base de datos** cuando lo lancemos:

- **Qué SÍ dejamos listo desde hoy (en la migración `0009`):**
  1. Tabla `public.organizations`: `id`, `name`, `tax_id` (NIT/RTN/RFC), `country`, `contact_email`, `plan` (`trial | business | enterprise`), `max_seats` (ej. 5 pilotos), `status` (`active | suspended`), `plan_expires_at`, `created_at`.
  2. Tabla `public.organization_members`: `organization_id`, `user_id`, `role` (`owner | ops_manager | pilot | viewer`), `status` (`invited | active | removed`), `joined_at`.
  3. En la ficha del usuario en `/admin` (opcional y discreto), se muestra si pertenece a una empresa (cuando exista).
- **Qué dejamos para la Fase Futura (Portal Empresas B2B):**
  - Panel propio para el administrador de cada empresa (`/org` o `/empresa`): invitar/gestionar sus pilotos, asignar drones compartidos, despachar órdenes de misión, reportes PDF marca blanca (White-label), semáforo legal de todo el equipo y cobro por cupos (`max_seats`).
  - Cuando decidas activarlo, **la estructura de datos ya estará lista y probada**.

---

## 4. Diseño de Base de Datos (Migración `0009_superadmin_platform.sql`)

Complementa `0008_admin_support.sql` (`admin_user_notes`, `admin_audit_logs`). Todas las tablas con **RLS habilitado**:

1. **`public.admin_user_meta`** (estado comercial, etiquetas y actividad real por usuario):
   - `user_id UUID PRIMARY KEY`
   - `plan TEXT NOT NULL DEFAULT 'free'` (`free | trial | pro_monthly | pro_yearly | vip | enterprise`)
   - `plan_expires_at TIMESTAMPTZ`
   - `tags TEXT[] NOT NULL DEFAULT '{}'`
   - `last_seen_at TIMESTAMPTZ`
   - `total_visits INTEGER NOT NULL DEFAULT 0`
   - `updated_by TEXT`, `updated_at TIMESTAMPTZ`
2. **`public.platform_visits`** (entradas reales a la plataforma, privacidad por diseño):
   - `id BIGSERIAL PRIMARY KEY`
   - `visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `visit_day DATE NOT NULL DEFAULT CURRENT_DATE`
   - `visitor_hash TEXT NOT NULL` (hash anónimo diario, sin IPs ni PII)
   - `user_id UUID` (nulo si visitante)
   - `route TEXT NOT NULL` (`/`, `/login`, `/demo`, `/verify`)
   - `is_demo BOOLEAN NOT NULL DEFAULT FALSE`
   - `device TEXT` (`mobile | desktop`)
   - `country TEXT`
3. **`public.payments`** (registro de pagos manuales y pasarelas futuras):
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `user_id UUID` (nullable si es pago de empresa)
   - `organization_id UUID` (nullable, listo para empresas)
   - `amount_cents INTEGER NOT NULL`
   - `currency TEXT NOT NULL DEFAULT 'USD'`
   - `amount_usd_cents INTEGER` (para consolidar MRR/ingresos)
   - `plan_granted TEXT`
   - `period_days INTEGER` (ej. 30 o 365)
   - `status TEXT NOT NULL DEFAULT 'paid'` (`paid | pending | failed | refunded`)
   - `provider TEXT NOT NULL DEFAULT 'manual'` (`manual | nequi | pse | stripe | mercadopago | apple | google`)
   - `provider_tx_id TEXT UNIQUE`
   - `reference TEXT`
   - `notes TEXT`
   - `created_by TEXT`, `paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
4. **`public.support_tickets`** (mensajes de contacto y soporte):
   - `id BIGSERIAL PRIMARY KEY`
   - `user_id UUID` (nullable si escribe desde `/login` sin cuenta)
   - `email TEXT NOT NULL`
   - `name TEXT`
   - `phone TEXT`
   - `category TEXT NOT NULL DEFAULT 'support'` (`support | access | billing | feature | enterprise`)
   - `priority TEXT NOT NULL DEFAULT 'normal'` (`normal | high | urgent`)
   - `status TEXT NOT NULL DEFAULT 'new'` (`new | in_progress | resolved | closed`)
   - `subject TEXT NOT NULL`
   - `message TEXT NOT NULL`
   - `meta JSONB NOT NULL DEFAULT '{}'::jsonb` (dispositivo, idioma, ruta)
   - `admin_notes TEXT NOT NULL DEFAULT ''`
   - `assigned_to TEXT`, `resolved_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
5. **`public.global_announcements`** (avisos globales en la app):
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `title TEXT NOT NULL`, `body TEXT NOT NULL`
   - `tone TEXT NOT NULL DEFAULT 'info'` (`info | success | warning`)
   - `active BOOLEAN NOT NULL DEFAULT FALSE`
   - `starts_at TIMESTAMPTZ`, `ends_at TIMESTAMPTZ`
   - `created_by TEXT`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
6. **`public.organizations` y `public.organization_members`** *(enchufe listo para Cuentas de Empresas futuras)*.

---

## 5. Mapa de Endpoints Backend

| Endpoint | Método | Función |
|---|---|---|
| `/api/telemetry/visit` | `POST` | Registra 1 entrada por sesión (visitante o piloto logueado) y actualiza `last_seen_at` + `total_visits`. |
| `/api/support/tickets` | `POST` | Permite a usuarios o visitantes enviar un mensaje de soporte/contacto (con validación y anti-spam básico). |
| `/api/announcements/active` | `GET` | Devuelve el aviso global activo (si existe) para mostrar en la app. |
| `/api/admin/me` | `GET` | *(Existe)* Valida si el usuario actual es Superadmin. |
| `/api/admin/overview` | `GET` | KPIs de registros, entradas (hoy/7d/30d), demo, embudo, series diarias (`7d/30d/90d`), top países y resumen financiero (MRR/ingresos/tickets abiertos). |
| `/api/admin/users` | `GET` | *(Ampliar)* Listado paginado sin límite de 500, filtros combinables, ordenamiento, plan, estado suspendido, `lastSeenAt` y `totalVisits`. |
| `/api/admin/users/[id]` | `GET` | Ficha detallada de soporte, uso, plan, pagos, tickets y auditoría de un usuario. |
| `/api/admin/actions` | `POST` | *(Ampliar)* `save_note`, `send_recovery`, `resend_confirmation`, `confirm_email`, `suspend_user`, `reactivate_user`, `sign_out_user`, `update_plan_tags`, `invite_user`, `delete_user`. |
| `/api/admin/payments` | `GET / POST / PATCH` | Listar pagos + KPIs financieros, registrar pago manual (con activación opcional de plan) y marcar reembolso/estado. |
| `/api/admin/tickets` | `GET / PATCH` | Listar bandeja de soporte/contacto, filtrar por estado/categoría, actualizar estado/prioridad/notas. |
| `/api/admin/announcements` | `GET / POST / PATCH / DELETE` | Gestionar comunicados globales. |
| `/api/admin/health` | `GET` | *(Existe)* Salud en vivo de servicios externos y Supabase. |

---

## 6. Plan de Implementación por Fases (Ordenado por Valor)

Cada fase se entrega funcionando, probada y pasando el ciclo completo de auditoría (`tsc`, `eslint`, `i18n-audit`, `next build --webpack`) antes de pasar a la siguiente:

| Fase | Alcance | Criterio de aceptación verificable |
|---|---|---|
| **Fase 1 · Base de Datos y Seguridad** | Configurar `SUPERADMIN_EMAILS` y `SUPABASE_SERVICE_ROLE_KEY`, aplicar `0008_admin_support.sql` y crear/aplicar `0009_superadmin_platform.sql` (incluyendo tablas preparadas de `organizations`). | `/admin` solo abre con tu cuenta; bloquea cualquier otra; tablas creadas con RLS activo. |
| **Fase 2 · Registros, Entradas y Gráficas** | `POST /api/telemetry/visit`, seguimiento ligero en la app, `GET /api/admin/overview` y pestaña **Resumen** con KPIs, gráfica `7d/30d/90d`, demo y embudo de conversión. | Entrar a `/login`, `/demo` y `/` actualiza entradas, DAU y gráfica en tiempo real. |
| **Fase 3 · Administración Total de Usuarios** | Paginación ilimitada, filtros combinables, ficha detallada de usuario y todas las acciones auditadas (confirmar correo, suspender/reactivar, cerrar sesiones, invitar, eliminar con doble confirmación, CSV completo). | Cada acción funciona contra Supabase Auth, protege al superadmin de auto-bloqueo y queda en `admin_audit_logs`. |
| **Fase 4 · Planes y Pagos (Billing)** | Pestaña **Planes y Pagos**, cambio rápido de plan/pruebas/VIP, alertas de vencimientos próximos, registro de pagos manuales (con activación automática de plan) y KPIs de ingresos/MRR. | Registrar un pago manual actualiza ingresos/MRR, asigna el plan al piloto y queda auditado. |
| **Fase 5 · Bandeja de Soporte, Comunicados y Manual** | Formulario de contacto/soporte in-app y en `/login`, pestaña **Soporte** con tickets y contador sin leer, pestaña **Comunicados** (banner global) y `MANUAL_SUPERADMIN.md`. | Enviar un mensaje desde la app aparece al instante en `/admin → Soporte`; activar un comunicado lo muestra en la app. |
| **Fase Futura · Portal Empresas / Flotas (B2B)** | *(Cuando decidas activarlo)* Portal `/empresa` usando las tablas `organizations` y `organization_members` ya creadas en Fase 1: gestión de pilotos, flota compartida, órdenes de misión y PDF marca blanca. | Sin migraciones destructivas ni retrabajo sobre los pilotos existentes. |

---

## 7. Solo 3 confirmaciones para arrancar Fase 1

1. **¿Aprobado este plan maestro?** (o dime si quieres añadir o quitar algo).
2. **¿Cuál es tu correo principal** con el que entras a Zefyrio para configurarlo como Superadmin?
3. **¿Dejamos `/admin` solo en español** (uso interno tuyo) **o también en inglés y portugués**? (El formulario de Contacto/Soporte y los avisos que ven los pilotos sí irán 100 % trilingües `ES / EN / PT-BR`).
