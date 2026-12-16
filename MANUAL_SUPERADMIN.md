# Manual Operativo del Superadministrador — Zefyrio

Guía práctica en español para operar `/admin` día a día.

---

## 1. Activación Inicial (Una sola vez)

1. **En Supabase → SQL Editor:**
   - Abre el archivo `src/lib/supabase/migrations/0009_superadmin_platform.sql`, copia todo su contenido y ejecútalo.
   - Esto crea de forma segura todas las tablas (`admin_user_meta`, `platform_visits`, `payments`, `support_tickets`, `global_announcements`, `organizations`, `organization_members`, más `admin_user_notes` y `admin_audit_logs` si aún no existían) con seguridad RLS estricta.
2. **En Vercel → Settings → Environment Variables (y en `.env.local` en tu PC):**
   - `SUPERADMIN_EMAILS` = `arexatc@gmail.com`
   - `SUPABASE_SERVICE_ROLE_KEY` = *(tu clave `service_role` de Supabase → Project Settings → API)*.
   - **Importante:** nunca agregues `NEXT_PUBLIC_` a estas dos variables.
3. **Acceso:**
   - Inicia sesión en Zefyrio con `arexatc@gmail.com`.
   - Abre el menú de usuario (arriba a la derecha) → verás **Panel Superadmin** (invisible para cualquier otro piloto) o entra directo a `/admin`.

---

## 2. Cómo usar las 6 pestañas de `/admin`

### 1. Resumen
- **Registrados:** total de cuentas reales + nuevos hoy / 7d / 30d.
- **Entradas a la plataforma:** cuántas personas únicas abrieron Zefyrio hoy / 7d / 30d (incluyendo visitantes y pruebas `/demo`).
- **Pilotos activos:** DAU (hoy), WAU (7 días) y MAU (30 días).
- **Gráfica diaria (`7d / 30d / 90d`):** alterna entre **Entradas** y **Registros**.
- **Embudo de conversión:** te muestra en qué paso se quedan los usuarios (`Entraron → Demo → Registrados → Confirmados → Perfil → 1er vuelo → Pro/VIP`).

### 2. Usuarios
- Busca por correo, nombre, ciudad, país o etiqueta, y filtra por estado o plan.
- **Toca cualquier usuario** para abrir su **Ficha completa**:
  - **Si dice "no me llegó el correo de confirmación":** toca **Confirmar correo manualmente** o **Reenviar confirmación**.
  - **Si olvidó su contraseña:** toca **Enviar recuperación de clave**.
  - **Dar días de prueba, Pro o Cortesía VIP:** elige uno de los botones rápidos (`+15d Trial`, `+30d Pro`, `+1 año Pro`, `Cortesía VIP`) y guarda.
  - **Suspender / Reactivar cuenta:** bloquea o restaura el acceso inmediatamente.
  - **Eliminar cuenta:** zona roja al final de la ficha; te pedirá escribir el correo exacto para evitar errores.
- **Botón `+ Invitar`:** envía acceso directo por correo a testers, instructores o clientes.
- **Botón `CSV`:** descarga todos los usuarios que coincidan con tus filtros actuales.

### 3. Planes y Pagos
- Ve tus **ingresos del mes**, **total histórico** y **MRR estimado**.
- **Registrar pago manual:** si un piloto te paga por Nequi, PSE, transferencia o efectivo, pulsa **+ Registrar pago manual**, escribe su correo, monto, método y deja marcada la casilla **Activar / renovar automáticamente este plan**. En un clic queda registrado el pago y activado su plan Pro.

### 4. Soporte
- Cada mensaje que un piloto envíe desde **Menú → Contacto y soporte** llega directo aquí con número de ticket (`#1`, `#2`, etc.).
- Cambia estado (`Nuevo → En proceso → Resuelto`), prioridad, guarda notas internas, salta a la **Ficha del usuario** o responde en 1 clic por correo o WhatsApp.

### 5. Comunicados
- Publica un aviso global visible en la app (novedades, mantenimiento o promociones) con fecha de vencimiento y botón para pausar o eliminar al instante.

### 6. Sistema
- Revisa el estado en vivo de Supabase, Clima, Espacio Aéreo y Push, y consulta la **Bitácora de auditoría** con cada acción ejecutada.


## Actualización del 15 de diciembre de 2026

- Cerrar sesión a todos revoca todas las sesiones, incluida la del administrador que pulsa el botón. Al recargar se exige Google o código enviado al correo. Se conservan las cuentas, vuelos y documentos.
- El registro de pago y la activación del plan se confirman juntos. Si falla la activación, el pago tampoco se registra. Reintentar el mismo envío no duplica el pago.
- Renovar añade los días al vencimiento vigente cuando todavía queda tiempo. Un plan ilimitado del mismo tipo conserva su duración ilimitada.
- Los totales de Facturación y Resumen abarcan todo el historial. La tabla de Facturación muestra como máximo los últimos 200 registros del filtro.
