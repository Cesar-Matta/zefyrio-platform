# Plan de ampliación: análisis integral de vuelo

Estado: plan aprobado por César. Primera entrega de informe y cálculos
implementada y validada localmente; todavía no publicada. Las ampliaciones de
pronóstico temporal, terreno, obstáculos, cámara y 3D siguen pendientes.

## Primera entrega completada

- Informe compartido entre pantalla, GeoJSON y vista imprimible/PDF.
- Dron predeterminado del piloto; autonomía/velocidad guardadas o referencia de
  catálogo. Batería inicial y reserva editables, sin volver a pedir el dron.
- Consumo por fase, batería por punto, viento frontal/de cola/cruzado, velocidad
  sobre el suelo, tiempo y regreso directo desde cada punto.
- La ausencia de viento de un regreso anticipado deja su margen pendiente sin
  borrar los datos conocidos de la ruta prevista. Un tramo desconocido impide
  inventar batería acumulada en los siguientes puntos.
- Dos rondas completas de validate-core aprobadas. Navegador con servicios y
  cuenta de prueba simulados: dron seleccionado entre dos, batería inicial 65 %,
  consumo 9,7 %, batería final 55,3 %, advertencia con carga 26 %, ES/EN/PT y
  comparación de pantalla/PDF. PDF de tres páginas revisado visualmente.
- La energía sigue siendo una estimación por tiempo. No modela potencia real,
  cambios de altura, carga o envejecimiento de batería; la consulta de viento
  corresponde a salida inmediata. Estas limitaciones aparecen en el informe.

## Resultado para el piloto

Después de elegir su dron y dibujar una ruta o un área, el piloto recibe un
informe de planificación con consumo y regreso estimados, condiciones durante
la misión, terreno, obstáculos conocidos, restricciones y resultado previsto
del trabajo de cámara. El resumen responde qué limita la misión, dónde ocurre,
por qué y qué alternativas conviene evaluar. Cada cifra debe conservar unidades,
referencia de altura, instante, hipótesis y cobertura de los datos usados.

## Base comprobada en el código

- MissionPlanner ya permite editar puntos, importar KML/KMZ/GPX y usar el dron
  seleccionado y la carga inicial. MissionPlanner/evaluateMission estiman tiempo,
  batería de aterrizaje y margen de regreso desde puntos de la ruta.
- El consumo actual es proporcional al tiempo y a la autonomía configurada.
  El viento modifica el tiempo por velocidad sobre el suelo. No es un modelo
  físico calibrado de energía, envejecimiento, temperatura, carga o ascenso.
- El servicio de viento toma la hora actual, hasta 24 muestras y alturas
  discretas 10/80/120 m; no cubre todavía una salida futura ni toda su evolución.
- Los cruces de restricciones son horizontales para la ruta prevista; todavía
  no evalúan el volumen de vuelo ni los regresos anticipados.
- Existen capas y una API de obstáculos; su presencia no demuestra cobertura
  completa. El archivo co-obstacles.geojson indica OpenStreetMap (ODbL), aunque
  un comentario de la API agrupa los archivos como oficiales. Corregir el
  contrato antes de reutilizarlo para decisiones de misión.
- Drone/DRONE_CATALOG no contienen sensor, focal, resolución ni límites de
  disparo. No se puede deducir un conteo fiable de fotos solo del nombre del dron.

## Datos que introduce el piloto

Reutilizar el dron seleccionado, sus límites y la información meteorológica.
Pedir solamente decisiones de esa misión: fecha/hora local, ruta o polígono,
altura y su referencia, objetivo (inspección, fotos, video o cartografía),
velocidad operativa y carga inicial. La configuración avanzada permite ajustar
reserva, esperas/trabajo por punto, cámara y solapes. Guardar la cámara en el
perfil para no volver a solicitarla. No inventar parámetros ausentes.

## Entregas propuestas

| Fase | Contenido | Criterio de aceptación | Tamaño | Skills |
|---|---|---|---|---|
| 1 | Modelo de misión y resumen explicativo | Ruta y horario identificados; consumo, batería final, reserva, tiempo y peor regreso coinciden con las tablas; editar datos invalida el análisis anterior | M | project-bootstrap, ui-ux-pro-max |
| 2 | Meteorología a lo largo del vuelo | Viento/dirección/ráfagas por tramo y hora prevista, lluvia, visibilidad, temperatura y luz; ausencias y datos vencidos quedan pendientes | M | ui-ux-pro-max, playwright |
| 3 | Terreno, alturas, obstáculos y regresos | Perfil continuo muestreado también entre puntos, referencias de altura consistentes y evaluación del corredor de ida y regreso; un vacío no produce una conclusión favorable | L | ui-ux-pro-max, playwright |
| 4 | Cobertura y producción de cámara | Huellas y unión geométrica de área observada, GSD, solape, fotos y almacenamiento con cámara conocida; área objetivo y área cubierta se presentan por separado | L | ui-ux-pro-max, playwright |
| 5 | Vista 3D e informe exportable | Ruta sobre relieve, alturas, huellas y obstáculos disponibles; el resumen y PDF usan la misma revisión del análisis; vista 2D disponible en equipos sin WebGL | L | ui-ux-pro-max, playwright |

Ejecutor propuesto: trabajo secuencial en esta plataforma, con entregas pequeñas
y pruebas por módulo. Mantener Next.js/React/Supabase y el mapa 2D actual.
El visor 3D será un módulo independiente de carga diferida. La estimación
M/L describe complejidad de subsistema, no un plazo comprometido. La selección
de datos 3D y su coste condiciona la fase 5.

### 1. Energía y regreso

- Desglosar despegue, ascenso, tránsito, trabajo/espera, regreso y aterrizaje.
- Mostrar porcentaje inicial, consumo por fase, batería estimada al llegar a
  cada punto, batería al aterrizar, reserva y margen de tiempo.
- Identificar el punto/tramo limitante y evaluar regresos en muestras del
  recorrido, no únicamente en vértices. Incluir terreno y restricciones cuando
  estén disponibles; no confundir regreso geométrico directo con regreso viable.
- Ofrecer escenarios normal y conservador con hipótesis explícitas. No anunciar
  una precisión de batería ni una confianza estadística sin calibración.
- Permitir contrastar más adelante el cálculo con registros de vuelos reales
  del mismo equipo/batería, con consentimiento y sin reemplazar lo planeado.

### 2. Tiempo, clima y condiciones de operación

- Salida prevista y tiempos estimados de paso en UTC y hora local del sitio.
- Viento frontal, de cola y cruzado, velocidad sobre el suelo y duración por
  tramo, con interpolación temporal de pronóstico documentada.
- Límites del dron/piloto, ráfagas, precipitación, temperatura, visibilidad,
  nubosidad/base estimada cuando exista y luz durante toda la misión.
- Aeródromos próximos, restricciones consultadas, permisos pendientes y avisos
  operacionales disponibles. Tráfico ADS-B opcional y parcial, sin prometer
  separación de aeronaves ni detección de todo el tráfico.

### 3. Terreno, obstáculos y alcance

- Diferenciar elevación sobre nivel del mar, altura sobre terreno y altura
  relativa al despegue. No intercambiar referencias verticales sin conversión.
- Muestrear corredor e interior de los tramos y mostrar mínimos/máximos y margen
  estimado, resolución y huecos. Un punto inicial/final despejado no basta.
- Modelar primero una altura fija relativa al despegue. Una propuesta de seguir
  terreno se calcula como escenario distinto; no atribuir ejecución automática
  al dron ni enviarla como comandos sin una integración específica.
- Obstáculos conocidos con distancia lateral, altura/cota disponible y margen.
  Altura ausente permanece desconocida. Cables, árboles y objetos temporales
  requieren evaluación de campo; un inventario parcial no los descarta.
- Analizar el regreso/RTH propuesto con su altura, corredor y restricciones.
  Posibles lugares alternos deben ser propuestas confirmadas por el piloto.
- Separar límite nominal de radio, visibilidad visual y línea de vista con el
  terreno. Esta última no garantiza enlace radioeléctrico ni evalúa interferencia.

### 4. Fotos, video y cobertura

- Separar recorrido, polígono objetivo, huellas de cámara y superficie cubierta
  sin duplicar solapes. No convertir el polígono que une puntos en cobertura.
- Con sensor/focal/resolución, orientación del gimbal, altura y terreno:
  tamaño de huella, cm/píxel, separación de tomas y solape frontal/lateral.
- Estimar fotos mediante eventos de disparo y tiempo de trabajo, considerando
  capacidad/intervalo de cámara. Distinguir fotos de tránsito y del área objetivo.
- Para video: duración útil, resolución/fps, bitrate y almacenamiento. El número
  de clips depende de cómo se divida la grabación; no existe un conteo universal.
- Para barrido/cartografía: generar pasadas dentro del polígono, añadir giros,
  tránsito y regreso, y recalcular energía de la ruta que realmente se genera.
- Reportar área que cabe en una batería y número estimado de salidas si se
  divide el trabajo; conservar la reserva en cada salida.

### 5. Presentación y reporte

Resumen inicial breve con estado de cada análisis y asuntos pendientes;
detalle desplegable por tema y tabla por tramo. Gráficas de batería, viento y
perfil de terreno comparten la misma distancia/tiempo. Pulsar un hallazgo
enfoca el tramo correspondiente en 2D/3D.

El informe imprimible/PDF incorpora mapa, perfil, parámetros efectivos del
dron/cámara, fecha/hora, resultados, limitaciones y comprobaciones pendientes.
Guardar una revisión reproducible; no recalcular silenciosamente un PDF
anterior con clima nuevo. ES/EN/PT-BR y unidades del piloto en pantalla y PDF.

## Fuentes candidatas y límites comprobados

- [Elevación Open-Meteo](https://open-meteo.com/en/docs/elevation-api): modelo
  Copernicus GLO-90 de 90 m. Sirve como referencia de relieve regional, pero no
  resuelve obstáculos pequeños ni permite asegurar separación cercana. Revisar
  condiciones de uso comercial, atribución, cuotas y alternativas antes de integrar.
- [CesiumJS y terreno](https://cesium.com/learn/cesiumjs-learn/cesiumjs-terrain/):
  permite visualización de terreno 3D. Un relieve atractivo no demuestra precisión
  suficiente para la evaluación; revisar datos, cobertura, atribución, rendimiento
  y coste del servicio. No se ha contratado ningún proveedor.
- Mantener procedencia/edición internamente y los créditos exigidos. Mostrar al
  piloto estado, vigencia y limitaciones útiles sin introducir formularios de
  verificación o campos de fuente que el usuario ya pidió quitar.

## Verificación y riesgos

Casos de terreno ascendente entre puntos bajos, obstáculos sin altura, viento
que impide regresar, batería inicial reducida, cámara desconocida, solape alto,
cambio de fecha/zona horaria, servicios caídos y datos parciales. Comparar la
misma revisión en tablas, mapa y PDF. Comprobar móvil/escritorio, tres idiomas,
teclado y reducción de movimiento. Dos rondas de validación según HANDOFF.

No presentar datos faltantes como ausencia de riesgo ni una recomendación
informativa como autorización de vuelo. La incorporación de modelos de energía
calibrados, fuentes de terreno adecuadas y datos de obstáculos de cada país es
parte del trabajo; no una capacidad que la plataforma ya tenga.

## Decisión aprobada y continuación

César aprobó el plan y pidió empezar por el informe y los cálculos de consumo,
regreso y viento con el dron seleccionado. Terreno y obstáculos preceden a las afirmaciones de
separación vertical; la cobertura de cámara requiere perfil técnico de cámara;
la visualización 3D se implementa después de definir las fuentes y sus costes.
No comprar servicios ni publicar futuras entregas sin autorización específica.
