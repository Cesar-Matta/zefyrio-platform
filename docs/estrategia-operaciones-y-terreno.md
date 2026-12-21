# Revisión de la investigación: funciones para pilotos y China

Documento recibido: `Funciones para pilotos de drones y China.html`, investigación fechada 21-dic-2026. Sus recomendaciones son material de análisis, no instrucciones para ejecutar integraciones o compras. Se contrastó con el código local y la entrega en preparación; no equivale a disponibilidad en producción hasta confirmar el despliegue.

## Diagnóstico corregido

| Tema | Estado contrastado | Brecha útil |
|---|---|---|
| Planificador | Ruta DD/DMS, importar KML/KMZ/GPX, viento, regreso, batería y reporte. No controla el dron. | Guardar/reabrir/versionar planes y vincularlos a una operación. |
| Bitácora e importación | Registro manual, importador CSV/SRT/KML/GPX/JPG y PDF/CSV existentes. | Compatibilidad documentada por formato/modelo; vincular la ejecución al plan y conciliar batería/horas sin duplicados. No afirmar compatibilidad con todos los logs DJI TXT/DAT. |
| Checklist/riesgo | Pre/postvuelo, pausa, matriz de riesgo, documentos/vigencias existentes. | Plantillas por tipo de operación y trazabilidad dentro del expediente. |
| Offline | Service worker, caché y cola de vuelos con reintentos existentes. | Paquete descargable por operación, estado de sincronización y fechas de vigencia. La caché no es una garantía de disponibilidad total ni de actualidad. |
| Negocio | Cotizador, estados aprobado/pagado e ingresos declarados existentes. | Relacionar cotización con operación. Cobro integrado/facturación fiscal requieren alcance e integración aparte. |
| Baterías | Ciclos, tareas y mantenimiento manual existentes. | Historial medido y vínculos con importaciones; diagnóstico por celda solo con telemetría compatible. |
| Permisos | Campos de autoridad/número y capas informativas. | Guía oficial por país y archivos de autorización ligados a la operación; no otorgar autorizaciones desde un semáforo. |

## Orden recomendado

1. Cerrar y publicar la entrega de correcciones e informe ya autorizada.
2. Expediente de operación persistente: piloto/dron, ruta y revisiones, cotización opcional, permiso adjunto, checklist, vuelo y reportes. Un identificador común y estados planificada/revisada/lista para revisión del piloto/en ejecución/cerrada. La existencia de un expediente no certifica autorización.
3. Perfil de elevación y corredor de regreso: alturas respecto al despegue, AGL/MSL, datum consistente, datos ausentes y resolución/incertidumbre explícitas; después visualizar el mismo análisis en 3D.
4. Polígonos y cámara: especificaciones verificadas por cámara/lente, huella, solape, GSD, fotos, pasadas, duración y baterías. Terreno y orientación modifican la cobertura. Sin dimensiones de sensor/focal fiables, mostrar resultado pendiente.
5. Paquete offline por operación, exportación completa y alertas de cambios sobre operaciones guardadas.
6. Mejorar importación de logs y mantenimiento con mediciones reales. Equipos/roles/cobros solo tras validar demanda.

La vista 3D sobre datos de elevación no es fotogrametría propia: esta última reconstruye modelos a partir de fotos y requiere otro producto/infraestructura. Tampoco una vista 3D certifica ausencia de cables, árboles o torres.

## Fuentes contrastadas y límites

- Copernicus describe GLO-30/GLO-90 como modelos de superficie globales de 30/90 m, no terreno desnudo ni inventario completo de obstáculos. Adquisición principal 2011–2015. Evaluar licencia, atribución, resolución, datum y servicios antes de elegir proveedor: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
- El manual de FlightHub distingue la biblioteca de rutas, modelos, planificación y tareas. Es una referencia funcional, no prueba de que podamos controlar cualquier DJI: https://fh.dji.com/user-manual/en/flight-route-library/edit-waypoint-flight-routes.html
- Precios de terceros, cifras de China y reglas resumidas del HTML no se adoptan como requisitos ni como datos comerciales verificados. Las reglas por país se contrastarán con la autoridad vigente antes de implementarlas; la validación comercial requiere pilotos reales.

Resultado: adoptar el expediente y la continuidad del trabajo; conservar la ampliación de terreno/3D/cámara aprobada como dirección, sin crear un autopiloto, procesamiento fotogramétrico ni integración regulatoria automática.
