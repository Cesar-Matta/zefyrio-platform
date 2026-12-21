# Expediente de operación y admisión del plan

Entrega del 21 de diciembre de 2026. Implementación autorizada expresamente por César. Las demás funciones premium permanecen propuestas en el roadmap; no se activaron cobros.

## Flujo implementado

- Plan → Misiones: nombre, dron, ventana prevista, notas, permisos privados y checklist pre/postvuelo. Se pueden vincular vuelos existentes de la bitácora sin duplicar sus horas.
- Guardar crea un OP anual usando el contador existente; cada guardado confirmado añade una revisión. Un reintento recupera el mismo guardado y un conflicto de versión no sobrescribe otro dispositivo.
- Abrir recupera ruta, equipo, permisos y checklist de la cuenta. La meteorología se consulta de nuevo antes de otro vuelo o informe; la consulta histórica no se presenta como vigente.
- Reutilizar crea un plan nuevo con referencia al expediente original, otra identidad y otro OP al guardar. Copia ruta/equipo; reinicia batería al100 %, ventana, vuelos vinculados y checklist. Los permisos copian su título/autoridad, pero quedan pendientes sin referencias, fechas ni adjuntos reutilizados automáticamente.
- El informe de planificación y el historial de informes quedan ligados al OP. Cada documento conserva su IPV propio y el snapshot utilizado. El servidor incorpora los permisos/checklist guardados, no una versión enviada arbitrariamente como texto por el navegador.
- Quitar un adjunto del expediente no borra el archivo privado, para no romper referencias de revisiones anteriores. Permite PDF/imágenes con las restricciones existentes de pilot-files.
- La biblioteca y los informes tienen paginación; solo devuelve datos de la cuenta y exige sesión activa. Se preservan informes y revisiones anteriores.
- Los datos editables siguen vivos al cerrar el panel, pero hay que confirmar Guardar antes de abandonar el mapa. No se implementó autosave ni un paquete offline completo.

## Admisión y explicación al piloto

La decisión común `missionDecision` se usa en pantalla y en los endpoints de guardar/emitir:

- **Bloqueada:** falta autonomía/reserva, viento o ráfagas fuera del límite, avance imposible o puntos fuera del alcance nominal conocido. Muestra causas cuantificadas, corrección sugerida y déficit en minutos. Deshabilita Guardar, emisión, PDF borrador y GeoJSON; el servidor rechaza guardar/emitir con 422.
- **Pendiente:** ruta/configuración incompleta, viento/retornos sin datos vigentes, horizonte de viento insuficiente o cobertura de restricciones parcial. No se presenta como viable ni se emite/guarda un plan nuevo.
- **Dentro de los límites calculados:** puede guardarse/emitirse, con revisión del piloto pendiente. No es permiso oficial ni comprobación completa de terreno, obstáculos, NOTAM o enlace. El cálculo conserva el modelo por tiempo/autonomía existente.

Se conserva internamente el déficit numérico para detectar insuficiencia, pero no se muestran porcentajes negativos como si fueran batería física. No se inventan números para datos ausentes.

Actualizar únicamente documentación de un expediente existente es una acción separada: no permite cambiar ruta, dron, ajustes ni ventana, ni iniciar otra ejecución sin recalcular. Conserva el análisis histórico y no emite un plan nuevo. Permite registrar el cierre o postvuelo sin convertir una consulta antigua en autorización actual.

El resumen muestra la advertencia antes de los ajustes del dron, para que la conclusión no quede debajo de una pantalla de datos.

## Caso que motivó la corrección

GeoJSON/PDF proporcionados por César: Spark,16 min de referencia,100 % de carga y25 % de reserva;35,385 km con regreso y viento de frente elevado. Reproducción de los mismos puntos y vectores en navegador aislado:

- 215,7 min requeridos;12,0 min disponibles conservando reserva; déficit de 203,7 min.
- Viento de 47,7 km/h frente a límite de 32; ráfagas de 55,1 frente a30.
- Punto a 13,23 km frente a alcance nominal guardado de 2 km.
- Resultado: «Misión no viable · no vueles este plan». Guardar, emitir, PDF y exportar deshabilitados. No se planificó ni ejecutó un vuelo real.

## Aeródromos

La ficha y el subtítulo solo muestran «Aeródromo militar» cuando el dato es explícitamente true. Se eliminaron las etiquetas civil/no militar/sin confirmar. El fallback de restricciones de otro país no se etiqueta como local-colombia si no se usa realmente esa fuente.

## Validación

- `regression-operations.cjs`: admisión, causas y déficit, bloqueo de datos ausentes, ausencia de batería negativa presentada, copia que reinicia controles, validación de archivos/propiedad, datos reales del dron en servidor, idempotencia, conflictos y actualización documental sin cambiar el plan.
- `regression-operation-files.sql`: número de operación, revisiones y copia, reintentos, conflictos, historial, privilegios y aislamiento entre cuentas/sesiones. Ejecutado en Supabase con ROLLBACK de todas las escrituras de prueba.
- Navegador con servicios/cuenta simulados y escrituras interceptadas: guardar/reabrir tras recarga conservó OP y equipo; el informe usó el mismo OP; reutilizar generó OP nuevo y limpió checklist/permisos sin alterar el original. Caso Spark bloqueado, móvil 393×852 y textos ES/EN/PT sin desbordamiento horizontal.
- PDF generado con el código real de composición: 4 páginas, sin desbordamiento medido, OP/IPV, permisos y checklist. Revisión visual de las cuatro páginas aprobada; logo, OP/IPV y numeración presentes en todas.
- Las migraciones 0017 y 0018 ya se aplicaron. La compilación y publicación final se registran en HANDOFF y el acta del despliegue.

No se enviaron notificaciones ni se borraron registros reales de pilotos en estas pruebas. No se certificó precisión de un vuelo real, vigencia jurídica de permisos aportados ni cobertura aeronáutica completa.
