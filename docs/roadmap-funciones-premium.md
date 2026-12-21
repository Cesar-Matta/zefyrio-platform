# Roadmap de funciones premium — Expediente de operación

Fecha: 21 de diciembre de 2026.

Estado: el expediente de operación se implementa por instrucción expresa de César; las demás funciones premium se mantienen como roadmap. Esta etapa no activa cobros ni modifica la disponibilidad comercial. Ver alcance y validación del expediente en [expediente de operación](expediente-operacion.md).

Referencias: [estrategia de operaciones y terreno](estrategia-operaciones-y-terreno.md), [análisis integral del vuelo](plan-analisis-integral-vuelo.md) y [roadmap comercial anterior](../ROADMAP_COMERCIAL.md). Este documento recoge la orientación comercial más reciente; los precios, pruebas gratuitas, anuncios y límites del roadmap anterior no se adoptan automáticamente.

## 1. Propuesta de valor y revisión de la nota

Idea aportada por César:

> No le cobres al piloto por registrarse ni por mirar el mapa. Cóbrale a quien pierde dinero si el vuelo no se puede probar.

La propuesta orienta el producto hacia el trabajo documentado: ayudar al operador a preparar una misión, conservar sus comprobaciones y entregar evidencia al cliente. El valor comercial está en la trazabilidad y en reducir trabajo administrativo repetido.

La frase «Zefyrio no vende permiso para volar. Vende la prueba de que volaste bien» expresa esa intención, pero promete más de lo que un expediente puede demostrar. Un PDF, un QR o un checklist completado no garantizan por sí solos que un vuelo haya sido legal, seguro o ejecutado como se declaró.

Mensaje recomendado:

> Zefyrio no vende permisos para volar. Organiza la evidencia de tu operación para que puedas demostrar tu trabajo.

El expediente distinguirá lo planificado, lo declarado por el piloto, lo importado de un registro y lo consultado en servicios externos. Esta distinción debe quedar clara en el informe sin llenar la edición del mapa de campos técnicos de procedencia.

Las referencias a India, China y Ucrania sirven como contexto de la investigación recibida. Las cifras, reglas y adopción de aplicaciones no se consideran verificadas por este roadmap ni se usan como prueba de disposición a pagar en Latinoamérica.

## 2. Qué se ofrece gratis y qué se propone cobrar

| Modalidad | Propuesta |
|---|---|
| Gratis | Registro sin costo, mapa básico y semáforo informativo de condiciones. Consultar la información básica no requiere una compra. Esto no define todavía si se permite navegar sin iniciar sesión. |
| Premium | Expedientes persistentes, reutilización de misiones, revisiones, documentos asociados, informes profesionales y verificación del documento. Después: paquetes de campo, alertas y colaboración. |
| Operador o equipo | Suscripción por organización/equipo, con capacidades y volumen por definir. |
| Escuela | Suscripción con gestión de alumnos, instructores, prácticas, documentos y vencimientos. |
| Uso ocasional | Alternativa a evaluar: pago por expediente emitido o paquete de expedientes. |

El semáforo expresa condiciones y comprobaciones disponibles; no concede autorización ni garantiza que se pueda volar. La ausencia de datos debe seguir siendo visible también en el plan gratuito.

No se fijan precios, cuotas, periodos de prueba ni un proveedor de pagos. Tampoco se retiran ahora funciones que ya estén disponibles. La transición de usuarios existentes debe definirse antes de activar monetización.

Regla comercial recomendada para validar: un expediente comprado o emitido debe poder volver a abrirse y descargarse sin cobrar cada reintento. Separar la generación de nuevos expedientes del acceso al historial ya adquirido.

## 3. Quién tendría motivos para pagar

| Segmento | Necesidad que debe validar Zefyrio |
|---|---|
| Operador de fumigación, mapeo o inspección | Entregar evidencia de la operación al cliente y relacionarla con el trabajo contratado. |
| Piloto profesional independiente | Reutilizar recorridos, preparar documentación y presentar informes con menos trabajo manual. |
| Escuela | Organizar prácticas, asignar instructor/alumno y controlar registros y vencimientos. |
| Empresa o municipio | Conservar expedientes por proyecto, controlar accesos y responder a revisiones internas o solicitudes de evidencia. |

Son segmentos e hipótesis de valor, no ventas confirmadas. Validar con operaciones reales qué documento pide el cliente, quién lo revisa, quién tiene presupuesto y si prefiere suscripción o pago por expediente.

## 4. Primera entrega: expediente persistente

Objetivo: guardar, reabrir y reutilizar una misión con su ruta, dron, permisos, checklist e informe bajo un mismo número de operación.

### Contenido mínimo

| Elemento | Información que conserva |
|---|---|
| Operación | Número OP, nombre, responsable, tipo de trabajo, lugar, ventana prevista, estado y cliente/proyecto opcional. |
| Piloto y dron | Referencias a los registros de la cuenta y copia de los datos utilizados en cada revisión emitida. Batería inicial y ajustes propios de esa misión. |
| Ruta | Puntos, orden, regreso previsto y configuración de planificación; importar y editar con las herramientas existentes. |
| Permisos y documentos | Autoridad, referencia, fechas, alcance declarado y archivos adjuntos cuando correspondan. Registrar «pendiente» o «no aplica» con explicación; adjuntar un archivo no equivale a validarlo oficialmente. |
| Checklist | Preparación y ejecución separadas, respuestas, responsable y fecha. Asociar los controles pre/postvuelo existentes. |
| Informe de planificación | Revisión de ruta/configuración, clima consultado, cálculos, restricciones, hipótesis y consecutivo IPV asociado al OP. |
| Ejecución y cierre | Vuelos de la bitácora vinculados, incidencias, evidencias y reporte de misión. Puede haber varios vuelos o baterías en una operación. |

### Identidad y reutilización

- **Guardar y reabrir:** conserva el mismo OP y recupera los cambios confirmados en otro dispositivo de la misma cuenta.
- **Revisar la misma operación:** conserva el OP y crea una nueva revisión. Los informes ya emitidos mantienen sus datos; no se reescriben con el clima, perfil o dron actualizados.
- **Reutilizar para otro trabajo o fecha:** crea una operación nueva con OP propio y referencia a la operación de origen. Copia la ruta y los datos reutilizables; reinicia ejecución, firmas y respuestas de checklist. Permisos y condiciones meteorológicas deben revisarse nuevamente.
- **Informes:** cada documento mantiene su folio o consecutivo propio y muestra el OP común. Por ejemplo, `OP-2026-000123` puede asociar `IPV-2026-000456` y un reporte posterior de ejecución. No renumerar documentos anteriores.
- **Estado:** borrador → planificada → en ejecución → cerrada; cancelada cuando corresponda. «Planificada» no significa «autorizada».
- **Guardado:** distinguir cambios pendientes de cambios confirmados y permitir reintentar sin duplicar la operación ni sus documentos.

### Criterios de aceptación de la primera entrega

1. Crear una operación, guardar ruta/dron/batería y reabrirla después de recargar o desde otro dispositivo autorizado.
2. Asociar permisos/documentos y checklist, conservando el mismo OP en pantalla y en sus informes.
3. Vincular un vuelo de bitácora y su reporte al expediente sin copiarlo como un segundo vuelo.
4. Modificar la planificación y emitir una revisión conservando accesibles los informes anteriores.
5. Reutilizar una misión genera otro OP y deja sin confirmar los controles que deben repetirse.
6. Un error de red no muestra un guardado confirmado ni crea duplicados al reintentar.
7. Otra cuenta no puede consultar rutas, documentos o informes privados del expediente.
8. Actualizar o retirar un dron no altera los datos históricos de los documentos emitidos; reabrir un plan editable exige revisar su equipo actual.
9. Móvil a pantalla completa, escritorio y textos ES/EN/PT mantienen el flujo y las referencias del expediente.

## 5. Nuevas funciones premium, en orden

| Prioridad | Función | Entrega concreta y dependencia |
|---|---|---|
| P1 · Implementación actual | Expediente de operación | Persistencia, reapertura, revisiones, permisos, checklist, informes y reutilización. Base de las demás funciones. |
| P2 | Paquete de campo offline | Descargar la operación y los recursos seleccionados, mostrar qué quedó disponible y registrar sin red. Sincronizar al volver sin duplicados. Mapas sujetos a licencia de descarga. |
| P2 | Expediente verificable PDF/QR | Extender la verificación existente al documento de planificación y sus revisiones: emisor, OP, folio, fecha y estado del documento. Compartición controlada y datos personales mínimos. |
| P3 | Alertas por operación | Vencimientos, cambios relevantes de clima/restricciones y preparación pendiente sobre misiones guardadas. Definir fuentes, frecuencia y costos antes de prometer cobertura. |
| P3 | Equipos y escuelas | Roles, asignación de misiones/prácticas y revisión por responsables. Definir propiedad y acceso por operación, sin dar a una organización acceso automático a todo el historial personal del piloto. |
| P3 | Avisos de solapamiento | Comparar área y ventana de operaciones compartidas voluntariamente dentro de equipos autorizados. Depende de colaboración, permisos y planes actualizados. |
| P4 | Terreno y regreso | Perfil de elevación, referencias de altura y corredor de regreso con resolución, incertidumbre y datos ausentes explícitos. |
| P4 | Vista 3D y cobertura | Visualizar el análisis anterior y estimar huella de cámara, solape, fotos, pasadas y duración con datos compatibles del equipo. |
| P5 | Evidencias y cierre comercial | Relacionar evidencias, cotización y entrega del trabajo. Aceptación del cliente, facturación y cobros son integraciones posteriores, no pagos automáticos por subir un archivo. |
| P5 | Logs y mantenimiento medido | Ampliar formatos compatibles y relacionar vuelos/baterías. Diagnóstico por celda solo cuando existan mediciones suficientes. |

Offline y QR tienen prioridad inmediatamente después de la base persistente. Su ubicación comercial debe preservar la utilidad de campo y el acceso a documentos ya adquiridos; no se activan restricciones ni cobros en esta entrega.

## 6. Límites y decisiones pendientes

- Un documento verificable acredita la revisión almacenada y su emisor; no convierte declaraciones en hechos comprobados ni sustituye permisos oficiales o la revisión del piloto.
- Sin conexión se conserva información descargada, pero no se conocen nuevos NOTAM, cambios meteorológicos ni nuevas operaciones de otros equipos. Mostrar vigencia y comprobaciones pendientes; no conservar una falsa confirmación de condiciones actuales.
- El PDF offline conserva su revisión. Consultar en el servidor si fue reemplazado o retirado requiere conexión. El QR no aplica automáticamente la firma del piloto.
- Un aviso de solapamiento cubre únicamente operaciones compartidas y sincronizadas en Zefyrio. No es un radar ni un servicio de control de tráfico; ausencia de aviso no significa zona libre.
- Antes de cobrar: validar demanda, unidad facturable, costos y licencias de fuentes, almacenamiento y mapas; definir cuotas, propiedad de expedientes, conservación y acceso tras cancelar una suscripción.
- No forman parte de este roadmap inicial el control del dron, bloqueo por firmware, autorización regulatoria automática, procesamiento fotogramétrico propio ni operación BVLOS.

La siguiente implementación deberá empezar por los criterios de aceptación del expediente, reutilizando el planificador, bitácora, checklist y reportes existentes.
