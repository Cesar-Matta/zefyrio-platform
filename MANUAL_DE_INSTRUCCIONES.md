# MANUAL DE INSTRUCCIONES · Gestión de Periodo de Gracia y Publicidad

> Este manual describe cómo operará el administrador (Superadmin) y qué verá el piloto una vez implementada esta funcionalidad.

---

## 1. Cómo activar la publicidad en 1 clic (Superadmin)

1. Inicia sesión con tu cuenta de **Superadmin** y abre `/admin`.
2. Entra a la pestaña de **Configuración / Monetización**.
3. Verifica que hayas cargado previamente tus identificadores reales:
   - **Web:** ID de cliente de Google AdSense (`ca-pub-...`) y los IDs de bloques (*slots*).
   - **Móvil (cuando publiques en tiendas):** IDs de unidades de banner e intersticial de **Google AdMob** para iOS y Android.
4. Cambia el interruptor **«Publicidad en plan Gratis»** a **Activado (ON)** y guarda.
   - **Efecto inmediato:** los usuarios cuyo periodo de gracia ya venció y que no tengan plan Premium comenzarán a ver el banner de consentimiento de cookies y los espacios publicitarios.
   - Si necesitas apagar toda la publicidad de emergencia, vuelve el interruptor a **Desactivado (OFF)** y la app dejará de cargar anuncios al instante.

---

## 2. Cómo bajar los días gratis (30 → 20 → 14 días)

1. En `/admin` → **Configuración / Monetización**, ubica el campo **«Días de periodo de gracia (nuevos usuarios)»**.
2. Cambia el valor de `30` a `20` o `14` y guarda.
3. **Qué ocurre con los usuarios:**
   - **Nuevos registros a partir de ese momento:** recibirán la nueva cantidad de días sin anuncios.
   - **Usuarios ya registrados:** conservan intacta su fecha de vencimiento original (`trial_ends_at`), evitando quejas por recorte retroactivo.

---

## 3. Experiencia del piloto

- **Durante los días de gracia (ej. 30, 20 o 14 días):** el piloto usa Zefyrio limpio, sin anuncios. Recibe avisos periódicos (bienvenida, mitad del periodo, 3 días antes y el último día) explicando que después de ese tiempo se mostrará publicidad para mantener la app gratuita, con acceso directo para pasar a Premium.
- **Al vencer el periodo de gracia (Plan Gratis):**
  - El acceso a sus vuelos, drones, documentos y semáforo de seguridad sigue intacto.
  - Aparecen banners discretos en márgenes/pie de página y, al usar herramientas profesionales/avanzadas, una opción rápida para continuar viendo un anuncio o quitar la publicidad para siempre activando **Premium**.
- **Al suscribirse a Premium (o recibir plan VIP/Enterprise):**
  - Los anuncios desaparecen automáticamente en web y en la app móvil.

---

## 4. Checklist obligatorio antes de encender en producción

- [ ] Tener aprobada la cuenta de **Google AdSense** (para el dominio web) y/o **Google AdMob** (para iOS/Android), y publicados `ads.txt` / `app-ads.txt` en la raíz del dominio.
- [ ] Actualizar `/privacidad` para listar a Google como socio publicitario y habilitar el enlace de preferencias de privacidad (*California Privacy Choices* / CMP).
- [ ] Actualizar los formularios de **Data Safety** (Google Play) y **App Privacy Labels** (App Store) declarando datos publicitarios.
- [ ] Asegurar que el botón «Quitar anuncios con Premium» dentro de iOS/Android use Apple IAP / Google Play Billing (sin enlaces externos prohibidos).
- [ ] Probar en cuenta de prueba `free` (con `trial_ends_at` vencido) y en cuenta `pro` (verificando cero anuncios).


---

## 5. Cómo gestionar los Tips Inteligentes de Descubrimiento

1. En `/admin`, consulta el ranking de funciones menos utilizadas (basado en `feature_events`).
2. Activa o ajusta los tips para esas funciones subutilizadas (por ejemplo: *Carnet de Inspección*, *Baterías LiPo*, *Mis Spots*, *Cotizador* o *Reportes PDF*).
3. El sistema mostrará automáticamente 1 tip discreto como máximo por sesión/día únicamente a los pilotos que todavía no hayan probado esa herramienta.
