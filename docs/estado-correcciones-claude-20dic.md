# Verificación de las 21 correcciones de Claude — 21 diciembre 2026

Se revisaron los 21 tickets contra sus componentes y servicios propietarios. Se preservaron los cambios anteriores. Las pruebas de interfaz usan cuentas/drones y respuestas de servicio simuladas, con todas las escrituras interceptadas; no se borró equipo de un piloto real ni se enviaron notificaciones. Las pruebas SQL del nuevo informe se ejecutaron en Supabase dentro de una transacción con ROLLBACK.

| Ticket | Verificación y resultado |
|---|---|
| 01 Kp | UI: mismo 5.0 en Vuelo y detalle con lecturas 1/5, explicación del mayor reciente y actualización funcional. Regresión de fuentes/caducidad. |
| 02 Luz/hora | Regresión de hora y ventana con luz completa; UI Bogotá UTC−5, Tegucigalpa UTC−6 y Los Ángeles UTC−8; Barichara local UTC−5. |
| 03 Cambio de ciudad | UI con red lenta: Barichara limpia viento, Kp, METAR, zonas y sol de Los Ángeles inmediatamente; llega SKBA al terminar. |
| 04 Modelo/METAR | UI: modelo 10+ km frente METAR 9.7 km; base estimada ~4101 ft frente techo observado 3000 ft, fuentes y horas separadas. Conversión SM→km existente confirmada. |
| 05 Consulta de zonas | UI con HTTP503 y respuesta no verificada: precaución/sin verificar, sin antiguo GO; botón de reintento ante error de servicio. Hook con plazo de15s; regresiones de fallos. |
| 06 Demo | Navegador: /demo es aviso público sin cuenta/datos del piloto; indica que continuar usa su cuenta real. No es un sandbox operativo. |
| 07 Eliminar | UI: curso, batería, tarea y dron con confirmación; dron rechazado403 permanece y muestra error. Se encontró/corrigió la reaparición de tareas predeterminadas al eliminar la última; reapertura conserva lista vacía. |
| 08 Guardados | Regresión del transporte con cabeceras/cuerpo bloqueados, abortos y reintento estable; UI de guardado de vuelo confirma éxito. Subidas: progreso por archivo y plazo90s revisados en código; no se subieron archivos reales. |
| 09 Zonas/NOTAM | UI: dos zonas únicas de tres entradas duplicadas y un NOTAM real separado, con hora de consulta. Regresión de conteos. |
| 10 Geometrías | API/leyenda revisadas; UI muestra explícitamente conteo sin dibujo. No se certifica cobertura completa de Los Ángeles ni de otro país. |
| 11 Alertas | Sin permiso/GPS real: suscripción simulada envía coordenadas del punto seleccionado4.711/−74.072. No se envió aviso real. |
| 12 Totales/XP | UI:350h previas +40min de dos vuelos, explicación de lista y7696XP restantes positivos. Límite no negativo revisado. |
| 13 Compartir/Story | UI: compartir invoca canal simulado y muestra Compartido. Flujo Story revisado en código (descarga/compartir/error); no se publicó a redes. |
| 14 Legales | Login usa /terminos y /privacidad; navegador abre términos y demo. Texto no constituye revisión jurídica. Páginas de publicación explican solicitud de eliminación por soporte; función de eliminación automática ajena a estos tickets se conserva local. |
| 15 Gráficas | UI muestra Cargando, luego detalle horario con24 posiciones; previsión8 días carga con datos. Estado de carga/error revisado. |
| 16 GNSS/Kp | UI GNSS10AM UTC−5; KpActualizar funciona y explica lectura guardada/error. Horas según el lugar, no zona del navegador. |
| 17 Cliente/pausa | UI guarda misión sin cliente; cronómetro cambia Pausa→Seguir→Pausa y se descarta sin guardar. Regresión descuenta tiempo pausado. |
| 18 Validaciones | UI bloquea altura−50, batería150, horas−2 y descuento150; corrigiéndolos habilita guardado. Campos comerciales vacíos. Regresiones de importación/sesiones. |
| 19 Persistencia | UI: seleccionar Tegucigalpa y recargar conserva lugar/UTC−6. Barichara queda en almacenamiento de selección; logout limpia selección según código. |
| 20 Idiomas | Auditoría JSX sin cadenas pendientes; UI menú/Clima ES/EN/PT, fechas y horas; informe ES/EN/PT probado en la fase anterior. No es garantía de traducción humana de todas las descripciones aeronáuticas publicadas. |
| 21 Presentación | Móvil393×852: planificador ocupa pantalla completa, sin desbordamiento horizontal. Menú Plan en la cuadrícula; escritorio ampliado. Buscador colapsa duplicados (Barichara1);0/8 días aptos se pinta rojo. Leyenda y textos de avisos revisados. |

## Informe de planificación

- Consumo y batería calculados con el dron guardado; servidor vuelve a resolver autonomía/velocidad desde esa cuenta.
- API con sesión válida, pertenencia, validación de entradas, identificador estable, snapshot y consecutivos OP/IPV. SQL probó reintentos, revisiones, aislamiento entre cuentas y rechazo sin sesión activa con ROLLBACK.
- PDF de3puntos:4 páginas; ruta de70 puntos:16 páginas/291 filas completas. Paginación medida en navegador, filas indivisibles, encabezados repetidos, logo, páginas, descargo y firma con nombre/operación. Se corrigió fragmentación de páginas físicas durante impresión.
- La firma es espacio para revisión/firma del piloto, no una firma digital aplicada automáticamente.
- No se ha hecho un vuelo real ni calibrado el consumo con telemetría. El cálculo usa tiempo/autonomía y el viento cambia la duración. Terreno, obstáculos, cámara y3D son ampliaciones futuras.

## Validación técnica

Dos rondas completas aprobadas en el workspace después de los últimos ajustes de producto: TypeScript, ESLint, auditoría i18n, regresiones core/misión/QA/admin y build webpack. La copia aislada de publicación vuelve a validarse antes de promover a producción. El estado final del despliegue se registra en HANDOFF y en el acta de publicación.
