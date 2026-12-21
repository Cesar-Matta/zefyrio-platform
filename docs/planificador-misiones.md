# Planificador de misiones y fuentes aeronáuticas

## Alcance aprobado e implementado localmente

Sesión del 20 de diciembre de 2026. El usuario aprobó dibujar una misión,
calcular viento por tramo, autonomía con reserva para regresar y cruces del
recorrido con restricciones. Ejecución en la sesión actual con project-bootstrap
y ui-ux-pro-max, sobre React, Next.js 16 y Leaflet existentes.

- Acceso desde la tarjeta «Plan» del menú Secciones, junto a Bitácora. Hasta 200 puntos editables,
  con primer punto de despegue y último tramo automático de regreso. Arrastre,
  edición de coordenadas en grados decimales o DMS, deshacer y encuadrar ruta.
- Flujo guiado: punto inicial, punto final, puntos intermedios insertados antes
  del destino, «Terminar recorrido», batería actual y «Calcular ruta». «Editar
  puntos» permite regresar al dibujo. No hay botón flotante ni «Añadir centro».
- Datos del dron tomados del dron activo; los datos guardados tienen prioridad
  sobre una coincidencia exacta de modelo en el catálogo. No se exige reintroducir
  características. La carga de batería inicial es editable y parte de 100 %;
  reserva, trabajo, ascenso y altura quedan en ajustes opcionales.
- Importación local KML/KMZ/GPX, máximo 5 MB. Si hay varios recorridos se elige uno.
  Se conservan los vértices, sin simplificación automática, con límites de 200
  puntos y radio de 20 km. Se importan coordenadas; no se asume la altura del archivo.
- La altura es de referencia sobre el terreno: 10, 80 o 120 m. Se consulta el
  modelo horario de Open-Meteo en los puntos medios de los tramos y regresos.
  Las rutas largas usan hasta 24 posiciones distribuidas; cada tramo toma el
  viento de la muestra más cercana. Es planificación para salida inmediata.
- Corrección vectorial por viento de frente/cola y cruzado, manteniendo la
  trayectoria respecto al suelo. Si no hay avance posible se marca bloqueo.
- Autonomía lineal por tiempo: el piloto confirma duración real al 100 %, velocidad
  respecto al aire, batería inicial, reserva final, trabajo estacionario y tiempo
  de ascenso/aterrizaje. Se descuenta la reserva absoluta, no un porcentaje de la
  carga restante. Reserva predeterminada 25 %, mínimo 20 %; sobretiempo mínimo 2 min.
- El presupuesto comprueba la misión completa y el regreso directo anticipado
  desde cada punto, conservando por prudencia todo el tiempo de trabajo indicado.
- Datos de viento ausentes, inválidos, vencidos o una duración superior a 60 min
  impiden presentar la estimación como completa. Reanalizar después de 15 min.
- Consulta de zonas para los límites de toda la ruta, independiente del encuadre
  del mapa y de las capas visibles. Intersección geométrica continua de segmentos
  con Polygon/MultiPolygon, incluidos huecos y contacto con bordes.
- Los cruces se muestran horizontalmente: revisar límites verticales, horarios,
  permisos y fuente. No se interpreta un cruce como prohibición automática.
  Cobertura parcial o sin datos se declara explícitamente.
- Descarga GeoJSON del recorrido, configuración y resumen con fuentes/fecha.
  El borrador permanece al cerrar el panel, pero se pierde al salir del mapa.
- Idiomas ES, EN y PT; misma apariencia y variables de color de la aplicación.

## Límites de esta primera versión

No controla el dron ni sube una misión a su controlador. No calcula potencia ni
consumo de batería con un modelo de fabricante. No verifica terreno, obstáculos,
visibilidad directa, enlace de radio real ni autorizaciones. Las ráfagas consultadas
son a 10 m, sin extrapolarlas a la altura de vuelo. Los regresos anticipados se
calculan para autonomía; sus cruces de zonas no se verifican en esta versión.
No incluye NOTAM operativos en el análisis de ruta. El alcance de radio declarado
del dron solo genera un aviso si algún punto lo excede, no una garantía de enlace.

La ruta debe quedar a menos de 20 km del despegue y no cruzar el meridiano 180°.
Se rechaza planificar con velocidad/autonomía vacías. No se usa viento cero cuando
la fuente falta. La revisión es orientativa y nunca sustituye la decisión del piloto.

## METAR: prioridad aprobada

Para SKAP, SKGB, SKMA, SKME, SKPQ, SKTI, SKTQ y SKUA la fuente prioritaria es
SIMFAC. Se integra en la consulta individual, las estaciones del mapa y el METAR
de respaldo de clima. Se conserva AviationWeather y NOAA como respaldo;
los ocho reportes adicionales llevan posición y nombre. Solo se aceptan
observaciones de hasta 120 min y un adelanto de reloj máximo de 5 min.
En NOAA se valida también el año/mes del encabezado del archivo: un reporte
de 2014 no se convierte en observación actual por coincidir el día del mes.

Fuente pública: https://simfac.fac.mil.co/modules_simfac/tiempoactual/metaresTA_D10.php
Posiciones de referencia contrastadas en OurAirports el 20 de diciembre de 2026.
La procedencia efectiva se conserva internamente, sin etiquetas técnicas en la
pantalla, según petición posterior del usuario.

Las ocho bases muestran uso militar explícito y disponen de pistas de referencia
de OurAirports. La consulta de aeródromos ya no descarta pistas locales y empareja
cabeceras recíprocas. El diagrama de la rosa usa rumbo verdadero cuando existe;
el eje deducido solo del designador se marca como aproximado. Clasificación
militar desconocida no se convierte automáticamente en civil.

Las cláusulas conocidas de Aerocivil/FAC se traducen en EN/PT preservando
contactos, enlaces y excepciones. Los nombres propios y textos no catalogados
se conservan. Al cambiar idioma se reconstruyen los tooltips del mapa.

## Tráfico: decisión posterior del usuario

La capa ADS-B queda desactivada por defecto. Solo consulta al activarla.
No se ha contratado ni pagado Flightradar24 ni otro proveedor en esta sesión.
El usuario está evaluando costos, cobertura y cuotas antes de pagar. La conexión
actual a ADSB.lol es sin clave. Acceso técnico gratuito no acredita una licencia
comercial ni disponibilidad continua. Revisar los planes y términos actuales
antes de ofrecer un servicio premium basado en estos datos.

## Cartografía y fichas de aeródromos: siguiente fase

El usuario quiere una presentación cartográfica semejante a SkyVector sobre datos
oficiales, no copiar sus teselas. Quiere ampliar fichas con pistas, cabeceras,
superficie, frecuencias, radioayudas y aeródromos secundarios. Tablón de Támara,
identificado como SQUJ por SkyVector, no se encontró en co_airports.geojson.
Verificar su identidad en las publicaciones oficiales antes de asignarle código OACI.

En esta sesión se identificaron fuentes; todavía no se descargó ni ingirió el AIP
completo ni se construyó la nueva cartografía:

| País | Fuente identificada | Punto de partida local |
|---|---|---|
| CO | eAIP Aerocivil: https://eaip-colombia.atnaerocivil.gov.co/eaip/default.html | Directorio OpenAIP y algunas capas oficiales, no fichas AD completas |
| HN | AHAC / eAIP COCESNA | Índice AD 1.3 y algunas zonas/corredores oficiales |
| MX | SENEAM / AFAC | Parte de coordenadas AD 2 extraída de edición 2025; verificar edición vigente |
| BR | AISWEB/DECEA, AIP/ROTAER y registros ANAC | Varias capas y directorios oficiales existentes |

La disponibilidad y vigencia se comprobarán en el índice oficial de cada país,
sin asumir que la última edición publicada ya entró en vigor. Los aeródromos
ausentes del AIP pueden requerir registros oficiales complementarios.

El usuario pidió tener en cuenta una herramienta general de ingesta para nuevos
países, dejando su construcción para una fase posterior. Arquitectura prevista:

1. Un formato común para aeródromos, pistas, frecuencias, radioayudas y zonas.
2. Un adaptador por país/fuente, con captura del documento original.
3. Procedencia por campo: URL, sección/página, edición, publicación y vigencia.
4. Validación de coordenadas, unidades, duplicados e identidad de aeródromos.
5. Comparación entre ediciones y revisión de cambios antes de reemplazar datos.
6. Publicación atómica y posibilidad de volver a la edición anterior.

La actualización de documentos o imágenes no equivale a tener geometrías vectoriales
interactivas. Las cartas raster necesitan georreferenciación; los objetos del mapa
requieren datos estructurados y controles de vigencia independientes.

## Validación

### Interfaz del planificador

Plan abre un espacio dedicado que ocupa todo el marco de la aplicación; en
móvil vertical ocupa la pantalla completa. Las vistas Ruta, Mapa y Resumen
comparten una cabecera y acciones fijas. El contenido central tiene su propio
desplazamiento, de modo que la lista de puntos y los resultados no quedan
recortados dentro de una tarjeta flotante.

Ruta muestra inicio, destino e intermedios como una secuencia visual. Cada punto
permite editar coordenadas decimales o sexagesimales, cambiar su orden,
eliminarlo y localizarlo en el mapa. Deshacer recupera cambios recientes.
Mapa mantiene el mapa interactivo y permite marcar o arrastrar puntos.
Terminar recorrido abre Resumen, con la batería inicial y Calcular ruta.
Los puntos y la batería se conservan al alternar vistas y cerrar el planificador
sin salir del mapa. Todos los controles nuevos incluyen ES, EN y PT.

`node scripts/regression-mission.cjs` comprueba viento vectorial, regreso,
reserva, datos ausentes/vencidos, cruces estrechos/huecos/bordes, prioridad
SIMFAC, cambio de mes y rechazo de archivos NOAA antiguos. Está incorporado
en `node scripts/validate-core.cjs`, junto con las dos rondas de TypeScript,
ESLint, auditoría de traducciones, regresiones existentes y build con webpack.

Las pruebas de navegador y la consulta real de fuentes se registran en el informe
de cierre de esta sesión. César autorizó posteriormente la publicación de la
entrega aislada; véase el cierre actualizado en CHANGELOG.md y HANDOFF.md.

### Resultado de la validación local

- Dos rondas completas de validate-core terminaron correctamente durante la
  integración: TypeScript, ESLint, auditoría i18n, regresiones de núcleo,
  misión y administración, y compilación Next.js con webpack.
- Repetición posterior de regression-mission y auditoría i18n: aprobadas.
- La consulta real /api/aero de SKPQ devolvió fuente SIMFAC y campos decodificados.
  /api/mission-weather devolvió viento/dirección a 80 m desde Open-Meteo.
- Navegador: el primer cálculo de prueba incluyó regreso y detectó las zonas
  FAC, SKP31 y SKR10 en Palanquero. Se comprobó después el flujo guiado y la
  ausencia de preguntas por las características del dron. El navegador de prueba
  no tiene una cuenta con dron guardado; la selección automática se verificó
  mediante código y pruebas unitarias de configuración del dron.
- La ficha SKPQ dibujó la pista 01/19 con rotación de 3° y clasificación militar.
- Importaciones reales de KML y KMZ con 20 vértices y GPX con 3 vértices;
  conversión DMS visible y descarga del GeoJSON confirmadas en navegador.
- Batería inicial editable al 65 % y conservación del borrador al cerrar y
  reabrir el panel, también al cambiar EN/PT. El cálculo de porcentajes se cubre
  con regresiones; no se recibe telemetría de batería real del equipo.
- Tooltips de FAC consultados en EN y PT: «MILITARY UNIT Contact» y
  «UNIDADE MILITAR Contato», manteniendo el teléfono.
- A 390 × 844, Plan y Bitácora comparten fila y dimensiones, sin desbordamiento
  horizontal. Captura: menu-plan-es.png en el directorio de visualizaciones
  de la sesión. La etiqueta permanente de punto seleccionado ya no aparece.
- La revisión global git diff --check detecta espacios/CRLF en cambios que ya
  existían en el workspace. No se normalizó el trabajo ajeno para corregirlos.

La aplicación de prueba conserva avisos HTTP 401 de comprobación de sesión en
modo dev sin cuenta y fallos puntuales de servicios externos. Estos resultados
no certifican disponibilidad permanente de los proveedores ni operación real
de una aeronave. No se compraron suscripciones. La publicación posterior
autorizada está en `master` en `9d421b0`, despliegue READY
`dpl_6VpAeyfBcVHrgGfr18uvKrrFLbfK`; los cambios pendientes de otros módulos
quedaron fuera. El análisis integral de terreno, cámara y 3D sigue propuesto.
