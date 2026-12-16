# ZEFYRIO: revisión de seguridad y requisitos de App Store / Play Store

Revisión: 16 de diciembre de 2026. Revisión del código, la configuración y los avisos de seguridad de Supabase en producción. Todavía no se ha hecho una prueba de ataque (pentest).

## 1. Cómo lo hacen las empresas serias

No existe una única «norma». Las empresas combinan estas capas:

| Capa | Qué hacen | Referencia |
|---|---|---|
| Lista de control | Revisan la app contra una lista estándar antes de cada lanzamiento | OWASP ASVS (web/API), OWASP MASVS (móvil), OWASP Top 10 |
| Acceso mínimo | Cada persona y cada pieza ve solo lo que necesita; las claves maestras nunca llegan al teléfono | Principio de mínimo privilegio |
| Doble factor (2FA) | Obligatorio en GitHub, Vercel, Supabase, Apple, Google y en el panel de administración | — |
| Revisión antes de publicar | Revisión de código y búsqueda automática de librerías vulnerables y de claves filtradas | Dependabot, secret scanning |
| Defensa en el servidor | Límites de uso (rate limiting), cabeceras de seguridad y validación de todo lo que llega | — |
| Vigilancia | Registro de errores y alertas cuando algo raro pasa (picos, accesos admin) | Sentry, logs de Vercel/Supabase |
| Copias y plan de incidente | Copias de seguridad probadas y un plan escrito de qué hacer si hay una fuga (a quién avisar, en cuántas horas) | Leyes de datos personales |
| Prueba externa | Pentest antes del lanzamiento pagado; después, programa de reporte de fallos | — |
| Certificación (más adelante) | Solo cuando se venda a empresas grandes | SOC 2, ISO 27001 |

## 2. Lo que ZEFYRIO ya hace bien (comprobado)

- Todas las tablas tienen seguridad por fila (RLS); las administrativas están cerradas a usuarios.
- No hay claves secretas en Git; el navegador solo recibe claves públicas. La clave maestra de Supabase solo se usa en el servidor.
- Archivos del piloto en un almacén privado, con límite de 10 MB y tipos permitidos.
- `npm audit`: 0 vulnerabilidades conocidas en librerías.
- El cron está protegido con `CRON_SECRET`.
- HTTPS obligatorio (HSTS).
- El panel de superadmin comprueba sesión real y lista de correos autorizados.
- El HTML de los informes se escapa antes de imprimir.

## 3. Hallazgos, por prioridad

### Alta (antes de cobrar o subir a tiendas)

1. **Firma de informes QR**: corregida en código, **sin publicar** (ver CHANGELOG). Requiere aplicar la migración `0014`.
2. **No hay borrado de cuenta por el propio usuario** (solo el superadmin puede). Apple (guía 5.1.1(v)) y Google lo exigen; Google además pide un enlace web para solicitarlo.
3. **No hay política de privacidad ni términos reales**: en `login` son solo enlaces a un correo. Ambas tiendas rechazan la app sin una URL pública de política de privacidad, y las leyes de datos la exigen.
4. **Superadmin sin doble factor (2FA)**: una contraseña robada da acceso a los datos de todos los pilotos.
5. **Sin límites de uso** en casi todas las rutas (solo ADS-B tiene). Riesgos: spam de tickets/telemetría y abuso de `openaip-tiles`, que usa la clave de pago de OpenAIP desde el servidor (costos o bloqueo de la cuenta).

### Media

6. **Faltan cabeceras de seguridad**: solo hay HSTS. Faltan `Content-Security-Policy`, `frame-ancestors`/`X-Frame-Options` (evita que incrusten la app para engañar clics), `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy`.
7. **Protección de contraseñas filtradas apagada** en Supabase Auth (comprobación contra HaveIBeenPwned).
8. **GraphQL de Supabase deja ver nombres de tablas** (no su contenido, que sigue protegido por RLS). Si la app no usa GraphQL, desactivarlo o quitar permisos de `SELECT` a `anon`.
9. **Sin vigilancia de errores ni alertas**, sin plan de incidente escrito y sin copias de seguridad probadas.

## 4. Requisitos para App Store y Play Store

ZEFYRIO hoy es una app web (PWA). Para las tiendas hay que empaquetarla (por ejemplo, con Capacitor).

| Requisito | Apple | Google |
|---|---|---|
| Que no sea «solo una web dentro de una app» | Guía 4.2: rechazan envoltorios simples; necesita funciones nativas (GPS, notificaciones, uso sin conexión) | Política de funcionalidad mínima |
| Borrar la cuenta desde la app | Obligatorio (5.1.1(v)) | Obligatorio, más un enlace web |
| Política de privacidad pública | Obligatoria | Obligatoria |
| Declarar qué datos se recogen | «Etiquetas de privacidad» y manifiesto de privacidad (`PrivacyInfo.xcprivacy`) | Formulario «Seguridad de los datos» |
| Ubicación | Explicar para qué se usa; la ubicación en segundo plano se revisa con más rigor | Igual; segundo plano requiere justificación y video |
| Cobro de Premium | Para funciones digitales: compra dentro de la app (IAP). En EE. UU. desde 2025 se permite además un enlace a pago web | Google Play Billing para funciones digitales |
| Comisión | 30 %, o 15 % en el programa para pequeñas empresas | 15 % en suscripciones |
| Versión de Android | — | Apps nuevas: Android 16 (API 36) |
| Cuenta de prueba para el revisor | Obligatoria si hay login | Recomendada/obligatoria |
| Rastreo publicitario | Pedir permiso (ATT) solo si se rastrea; hoy no aplica | — |

Importante para precios: si se cobra Premium dentro de las tiendas, la comisión se descuenta del ingreso.

## 5. Leyes de datos personales que aplican

ZEFYRIO guarda ubicación, vuelos, documentos y fotos de pilotos en ES/EN/PT. Según dónde estén los usuarios:

- Brasil: LGPD.
- México: Ley Federal de Protección de Datos Personales (nueva versión de 2025).
- Colombia: Ley 1581 de 2012.
- Unión Europea: RGPD, si hay usuarios allí.
- EE. UU.: leyes estatales (por ejemplo, California CCPA/CPRA). NODYT LLC está en Florida.

Todas piden lo mismo en lo básico: decir qué datos se guardan y para qué, permitir ver/descargar/borrar, proteger los datos y avisar si hay una fuga. La política de privacidad debe nombrar a NODYT LLC como responsable.

## 6. Plan recomendado

1. Publicar el arreglo del QR (migración `0014` + código).
2. Borrado de cuenta en la app + página web de solicitud.
3. Páginas de política de privacidad y términos (NODYT LLC).
4. 2FA obligatorio para el superadmin, y en GitHub/Vercel/Supabase.
5. Límites de uso en rutas públicas y de escritura.
6. Cabeceras de seguridad y protección de contraseñas filtradas.
7. Vigilancia de errores, copias probadas y plan de incidente.
8. Pentest externo antes de cobrar.
9. Empaquetado móvil y formularios de las tiendas, junto con la fase de cobro.

## Fuentes

- [Google Play — requisito de API objetivo](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)
- [Apple — cambios de pago externo en EE. UU. (TechCrunch, mayo 2025)](https://techcrunch.com/2025/05/02/apple-changes-us-app-store-rules-to-let-apps-redirect-users-to-their-own-websites-for-payments)
- [Apple — pagos alternativos en la UE](https://developer-mdn.apple.com/support/alternative-payment-options-on-the-app-store-in-the-eu)
- [Supabase — protección de contraseñas filtradas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
- [Supabase — exposición en GraphQL](https://supabase.com/docs/guides/database/database-linter?lint=0026_pg_graphql_anon_table_exposed)
