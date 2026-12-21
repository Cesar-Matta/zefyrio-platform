# ZEFYRIO: propuesta Gratis y Premium

Revisión: 16 de diciembre de 2026. Propuesta para decisión comercial; no se modificaron funciones, permisos ni cobros.

## Alcance y conclusión

Revisión estática de la estructura actual, pantallas, modelos, acceso a datos, APIs, migraciones comerciales y módulos de trabajo del piloto. No es una certificación de funcionamiento en producción ni una auditoría exhaustiva de seguridad. La aplicación actual ya contiene InicioHome y CompactFlightMap: esta propuesta considera esos componentes, además de Vuelo, Clima, Mapa y Bitácora.

Recomendación: Gratis debe servir para consultar y registrar vuelos ocasionales. Premium debe vender anticipación, ahorro de tiempo y entregables profesionales. Conservar la misma calidad visual en ambos planes.

## Estado comercial encontrado

- `src/lib/supabase/migrations/0009_superadmin_platform.sql` define `free`, `trial`, `pro_monthly`, `pro_yearly`, `vip`, `enterprise` y `plan_expires_at`.
- `src/app/api/admin/actions/route.ts` y `src/app/api/admin/payments/route.ts` permiten administrar planes y registrar pagos. `0012_reliability.sql` contiene activación/extensión de vigencia al registrar pagos.
- No se encontró un servicio general de permisos comerciales consumido por las funciones del piloto. La asignación administrativa de un plan no equivale a bloquear funciones.
- No se encontró checkout ni webhook de renovación automática en las rutas inventariadas. Enumerar Stripe, Apple o Google como proveedores en el registro de pagos no constituye su integración de cobro.
- La creación de metadatos de visita no inicia una prueba Premium de manera explícita. La fecha inicial, el uso único y la expiración automática requieren implementación.
- Los permisos de propiedad de filas no aplican por sí solos cuotas comerciales. Perfil y drones se escriben directamente desde el navegador en Supabase.

## Matriz comercial propuesta

Todas las cifras de cuotas y duración de prueba de esta tabla son propuestas nuevas, no límites ya implementados.

| Función existente | Gratis propuesto | Premium propuesto |
| --- | --- | --- |
| Inicio y navegación | Diseño completo y resumen actual | Mismo diseño, acceso a herramientas completas |
| Estado de vuelo y explicación | Estado actual y factores que lo determinan | Igual, más planificación disponible |
| Clima y viento actuales | Temperatura, ráfagas, visibilidad, lluvia y demás factores actuales | Igual |
| Pronóstico horario | Próximas 3 horas | Próximas 24 horas, horizonte del agregador actual |
| Pronóstico diario | Día actual | Hasta 8 días disponibles en el módulo diario |
| Mejor ventana | Dentro de las próximas 3 horas; explicar el horizonte | Dentro del horizonte de 24 horas disponible |
| Viento a la altura de referencia | Lectura actual que use el análisis, sin ocultar alertas | Perfil vertical completo y herramientas detalladas |
| GNSS | Estimación de la hora actual | 24 horas, constelaciones y máscaras de elevación |
| Kp | Lectura y alerta actuales | Comparación de fuentes y línea temporal completa |
| Espacio aéreo | Restricciones, avisos, obstáculos relevantes, fuentes y acceso a mapas oficiales | Igual, más herramientas de análisis |
| METAR / NOTAM / SIGMET disponibles | Avisos y consulta actual, conservando límites de cobertura | Igual; no cobrar por descubrir una advertencia ya detectada |
| Mapa y búsqueda | Navegar y buscar lugares, capas necesarias para advertencias | Herramientas adicionales, alcance estimado y paneles ampliados |
| Drones | 1 dron activo | Varios drones; definir cuota técnica razonable antes de vender |
| Límites y unidades | Ajustes de seguridad para el dron activo, idioma y unidades | Igual, más configuraciones para varios equipos |
| Spots | 2 favoritos | Más favoritos, con cuota técnica definida |
| Bitácora manual | 10 vuelos nuevos por mes calendario UTC | Sin esa cuota comercial; paginar y definir uso razonable |
| Historial previo | Lectura de todos los registros, incluidas misiones y evidencias de la prueba | Lectura y trabajo completo |
| Portabilidad | CSV básico de datos propios | Igual, más formatos profesionales |
| Importar archivos del dron | Bloqueado al terminar prueba | Importación CSV, SRT, KML, GPX y metadatos JPEG soportados por el parser |
| Operación profesional | Checklists básicos y registro manual | Orden de misión, cliente, contrato, evidencias y reporte profesional |
| Reportes | Leer documentos ya generados; no generar nuevos informes profesionales | Generar PDF de bitácora y misión, con verificación QR cuando esté configurada |
| Analítica | Total de vuelos y horas | Estadísticas detalladas y mapa del historial |
| Baterías y mantenimiento | Leer registros y avisos existentes | Crear y gestionar baterías, tareas e historial ampliado |
| Documentos y carnet | Consultar documentos propios, vencimientos y carnet en pantalla | Expediente ampliado y exportaciones profesionales |
| Cursos y CV del piloto | Consultar registros existentes | Gestionar expediente ampliado y generar CV profesional |
| Cotizaciones e ingresos | Consultar cotizaciones guardadas | Crear/editar cotizaciones, PDF, texto para WhatsApp y seguimiento de ingresos |
| Pasaporte y logros | Conservar progreso y compartir tarjeta básica | Opciones de presentación ampliadas si aportan valor |
| Notificaciones automáticas | Mensajes de cuenta y acceso | Alertas meteorológicas, después de validar frecuencia y entrega |

Búsqueda libre significa que cada consulta cambia la ubicación; no implica procesamiento masivo o monitorización automática de ubicaciones ilimitadas. Las cuotas de adjuntos, almacenamiento, documentos y llamadas a proveedores deben fijarse midiendo costos. No publicar promesas de almacenamiento ilimitado.

## Prueba y transición

Propuesta inicial: **15 días de Premium, sin tarjeta**, iniciados una sola vez al primer acceso autenticado y validado. Guardar inicio y fin de manera duradera en servidor; no reiniciar por sesión, dispositivo o eliminación de caché.

1. Durante la prueba, habilitar las funciones Premium con cuotas operativas de archivos y APIs.
2. Mostrar fecha de vencimiento y avisos discretos cuando falten 3 días y el último día.
3. Si no paga, pasar a Gratis sin bloquear el acceso a la cuenta.
4. Deshabilitar nuevos reportes profesionales, importaciones, cotizaciones, configuración avanzada GNSS, planificación extendida y nuevas operaciones que superen las cuotas Gratis.
5. Conservar todos los datos. Si tiene varios drones, permitir elegir el que quedará activo; los demás permanecen consultables. Aplicar la misma regla a favoritos excedentes, sin borrarlos.
6. Los vuelos creados durante la prueba cuentan para la cuota del mes al pasar a Gratis. Si ya supera 10, detener nuevas altas hasta el siguiente mes o hasta pagar. La lectura, descarga básica y eliminación voluntaria siguen disponibles.
7. Permitir finalizar una misión iniciada con Premium aunque la prueba venza durante ella; definir y comprobar esa excepción en servidor.
8. Al renovar, restaurar capacidades sobre los datos originales. No exigir reconstruir el historial.

Mensaje sugerido: «Tu prueba Premium terminó. Tus vuelos y documentos siguen guardados. Puedes continuar con Gratis o activar Premium para recuperar la planificación completa y las herramientas profesionales».

No cobrar retroactivamente ni activar cargos automáticos en este modelo sin tarjeta. Para una futura suscripción con renovación, presentar sus condiciones antes del cobro.

## Bloqueos técnicos antes de cobrar

1. Crear un cálculo central de plan efectivo por usuario, permisos, vencimiento y cuotas. Revisarlo en cada operación relevante y no depender de un cron para cerrar la prueba.
2. Exponer al cliente únicamente su estado comercial. Mantener las tablas administrativas privadas; no enviar credenciales privilegiadas al navegador.
3. Aplicar controles en API y base de datos. Revisar RLS, funciones y escrituras directas de `src/lib/api/pilot.ts`, JSONB de settings, adjuntos y sesiones. Ocultar botones es insuficiente.
4. Eliminar datos Premium de respuestas Gratis: limitar forecast, GNSS, ventanas y series Kp en el servidor. Evitar filtrar el resumen completo en Inicio o en cachés compartidos entre planes.
5. Cuotas atómicas por usuario y período: impedir que dos pestañas o cargas simultáneas superen el límite. Definir importaciones, borrados y sincronización pendiente para que no reinicien contadores.
6. Resolver el modo sin conexión: conservar lectura y formularios, informar operaciones pendientes y reevaluar permisos al sincronizar. No descartar silenciosamente datos capturados.
7. Proteger `src/app/api/verify/sign/route.ts`: actualmente no comprueba sesión ni plan antes de firmar el payload recibido. Validar identidad, propiedad del vuelo y datos canónicos. Mantener pública la consulta de reportes emitidos; impedir nuevas emisiones no autorizadas.
8. Conservar la verificación de QR ya emitidos después de expirar una suscripción. La firma acredita el contenido firmado por el sistema, no una autorización aeronáutica ni validación independiente del vuelo.
9. Los PDFs e importadores actuales incluyen trabajo en navegador. Para controlar realmente emisión/cuotas de entregables oficiales, autorizar desde servidor las operaciones de producto correspondientes; no prometer impedir toda impresión o copia local.
10. Revisar `GET /api/sessions`, que devuelve hasta 500 registros: antes de ofrecer historial completo sin cuota comercial, añadir paginación y exportación completa. No confundir ese límite técnico con un límite de plan.
11. No vender todavía un briefing por spot y hora personalizado: hay preferencias en `SpotsManager`, pero el cron revisado consulta suscripciones push y está programado en `vercel.json` una vez al día a las 12:00 UTC. No implementa el horario local configurado ni vigilancia continua. Tampoco filtra actualmente por plan.
12. Revalidar disponibilidad, costos y condiciones comerciales de fuentes externas antes del lanzamiento pagado. No asumir que una respuesta de API gratuita equivale a capacidad ilimitada para usuarios de pago.
13. Probar expiración, reactivación, cuotas concurrentes, accesos directos, cambio de cuenta, caché, datos de prueba y reportes anteriores. La revisión actual no ejecutó estas pruebas ni confirmó las migraciones desplegadas.

## Funciones que no vendería como ya terminadas

- Pronóstico horario de 7 o 15 días: el agregador horario revisado entrega 24 horas; los 8 días pertenecen a otra respuesta diaria.
- Recepción GNSS medida por el dron: el módulo estima satélites visibles mediante órbitas de CelesTrak.
- Integración directa y automática con todo dron: el importador local lee formatos concretos; no demuestra compatibilidad universal con logs propietarios.
- Equipo empresarial completo: las tablas de organizaciones son preparación, no evidencia de un flujo operativo multiusuario terminado.
- Facturación recurrente automática: no basta con registrar un pago y asignar un plan manualmente.

## Referencias comerciales consultadas

- UAV Forecast: https://apps.apple.com/us/app/uav-forecast/id1050023752 — la descripción ofrece suscripciones con horizontes horarios de 24 horas, 7 y 15 días. Referencia para monetizar anticipación, sin atribuir esos horizontes a ZEFYRIO.
- DroneLogbook: https://www.dronelogbook.com/hp/1/pricing.php — separa uso básico gratuito de funciones de reporte/analítica profesionales. Referencia para monetizar entregables y gestión.

No se propone un precio definitivo: hace falta validar costos, uso y disposición de pago. El precio y la duración exacta de prueba de ROADMAP_COMERCIAL.md son propuestas anteriores, no evidencia de cobros activos.
