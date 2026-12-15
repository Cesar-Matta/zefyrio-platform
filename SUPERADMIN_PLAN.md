# Plan de Perfil Superadministrador — Zefyrio

> **Estado:** Borrador para revisión y aprobación de César (sin código aún).
> **Objetivo:** Dar al fundador (y futuros agentes de soporte autorizados) un panel privado y seguro para ver usuarios registrados, diagnosticar problemas de soporte y gestionar pruebas/planes, **sin romper nunca la privacidad ni la seguridad RLS de los pilotos**.

---

## 1. Arquitectura de seguridad (lo más importante)

1. **Verificación doble en servidor (nunca solo en el navegador):**
   - Variable de entorno privada en Vercel: `SUPERADMIN_EMAILS` (por ejemplo `tu-correo@nodyt.com`), nunca expuesta con `NEXT_PUBLIC_`.
   - Opcionalmente, columna `role TEXT DEFAULT 'pilot'` en `public.pilot_profiles` con protección RLS para que **ningún usuario pueda cambiarse su propio `role`** desde el cliente.
   - Todas las rutas `/api/admin/*` verifican la sesión real de Supabase (`supabase.auth.getUser()`) y comprueban que el correo esté en `SUPERADMIN_EMAILS`. Si no, responden `403 Forbidden` inmediatamente.
2. **Cliente `service_role` solo en el servidor:**
   - Para listar usuarios de `auth.users` (incluyendo quiénes crearon cuenta pero aún no completan su perfil), solo las rutas `/api/admin/*` usan `SUPABASE_SERVICE_ROLE_KEY` en el servidor. Esa clave jamás llega al navegador.
3. **Registro de auditoría (`admin_audit_logs`):**
   - Cada acción sensible (extender prueba, cambiar plan, enviar correo de recuperación, ver detalle de soporte) guarda fecha, admin, usuario objetivo y acción.

---

## 2. Qué podrás ver y hacer en `/admin` (estilo Apple, móvil y escritorio)

### A. Resumen general (KPIs en tiempo real)
- Total de cuentas registradas en Supabase (`auth.users`).
- Usuarios activos últimos 7 / 30 días (según `last_sign_in_at`).
- Pilotos con perfil completo vs. cuentas que se registraron y no terminaron onboarding.
- Total de vuelos registrados y drones activos en la plataforma.
- Alertas de soporte o cuentas con prueba próxima a vencer.

### B. Directorio de usuarios (búsqueda y filtros)
- Buscar por **correo, nombre, país o ciudad**.
- Filtrar por estado:
  - `Todos`
  - `Activos (7 días)`
  - `Sin perfil / incompletos`
  - `En prueba (Trial)` / `Pro` / `Gratis`
- Por cada usuario verás:
  - Correo, fecha de registro, último ingreso, proveedor (Google / correo), estado de confirmación de email.
  - Si completó perfil, cantidad de drones, cantidad de vuelos y si tiene notificaciones activas.
  - **Privacidad:** no muestra documentos privados escaneados (cédulas/licencias) por defecto, solo conteos y metadatos de soporte.

### C. Herramientas de soporte en 1 toque
- **Reenviar correo de confirmación / recuperación de contraseña** (vía Supabase Auth Admin API).
- **Activar o extender días de prueba Pro** (ej. `+15 días`, `+30 días`, `Pro vitalicio / cortesía` para testers o socios).
- **Suspender / reactivar cuenta** en caso de abuso.
- **Notas internas de soporte** por usuario (ej. "Reportó problema con mapa en iOS, resuelto el 15/12").
- **Exportar lista de usuarios a CSV** (correos, país, fecha de registro, último acceso) para seguimiento comercial o soporte.

### D. Salud del sistema (diagnóstico rápido)
- Estado en vivo de `/api/health`, Supabase, Open-Meteo, OpenAIP, tráfico aéreo y notificaciones Push, para saber en 2 segundos si un reporte de soporte es falla externa o del teléfono del usuario.

---

## 3. Acceso desde la app (invisible para pilotos normales)

- Para un piloto normal: **no existe ningún botón ni mención** de administrador en el menú.
- Para tu cuenta (`SUPERADMIN_EMAILS`): aparece una opción discreta **«Panel Superadmin»** al final del menú de usuario que abre `/admin`.
- Si alguien sin permiso intenta entrar directo a `/admin`, el middleware/servidor lo redirige a `/` sin mostrar nada.

---

## 4. Fases de implementación propuestas

| Fase | Alcance | Tiempo estimado |
|---|---|---|
| **Fase A · Base segura y Directorio** | Verificación `SUPERADMIN_EMAILS` en servidor, ruta protegida `/admin`, KPIs de registros (`auth.users` + `pilot_profiles` + conteo de vuelos/drones), buscador y filtros («registrados vs. sin completar»). | 1 sesión corta |
| **Fase B · Acciones de soporte y CSV** | Reenviar confirmación/recuperación, notas internas de soporte, tabla `admin_audit_logs`, exportar CSV y tarjeta de salud de servicios. | 1 sesión corta |
| **Fase C · Gestión de Planes y Pruebas** | Conectar con el modelo comercial (`trial_ends_at`, `plan`: Gratis / Pro / Empresa) para dar cortesías, extender pruebas o activar empresas manualmente. | Cuando activemos el modelo comercial |

---

## 5. Requisitos antes de empezar (0 costo extra)
- Confirmar el correo principal que será Superadministrador (ej. `support@nodyt.com` o tu correo personal de Google con el que entras a Zefyrio).
- Agregar dos variables privadas en Vercel (y `.env.local` en local):
  - `SUPERADMIN_EMAILS=tu-correo@...`
  - `SUPABASE_SERVICE_ROLE_KEY=...` (la clave de servicio que ya viene gratis en tu proyecto de Supabase).
