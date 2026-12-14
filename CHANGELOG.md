# Cambios y pendientes de Zefyrio

Este archivo guarda lo que se ha cambiado en la app y lo que falta. Se actualiza con cada tanda de trabajo.

- **Publicado:** ya está en la app en vivo (zefyrio.vercel.app).
- **En copia de prueba:** está hecho y revisado en la rama `fix/tanda-2`, pero no se publica hasta que César diga que sí.

## Hecho

### 13 de diciembre de 2026 · Publicado

- Los avisos SIGMET usan los internacionales y se filtran según dónde estás.
- El texto del botón "Entrar" ya se ve en la pantalla de inicio.
- Next.js actualizado a la versión 16.5.1, con los arreglos de seguridad de las librerías.
- Limpieza del repositorio: se quitaron archivos de configuración de Vercel, una ruta de prueba de inicio de sesión y archivos sueltos.
- Mapa: el espacio aéreo carga y se marca "sin verificar" cuando no se puede confirmar.
- Tráfico cercano (ADS-B) con datos reales de adsb.fi.
- METAR buscado en un radio alrededor de tu ubicación.
- Si no hay ubicación, la app lo dice en vez de quedarse en blanco.
- El panel ya no autoriza el vuelo ni muestra el espacio aéreo como libre cuando los datos son de ejemplo.
- Índice Kp real de NOAA, con GFZ como fuente de respaldo, mostrando su hora y su fuente.

### 14 de diciembre de 2026 · En copia de prueba (sin publicar)

- Clima con fuente de respaldo (MET Norway) cuando falla la principal (Open-Meteo). La app nunca inventa valores.
- METAR del aeropuerto más cercano como tercera fuente del clima. Llena los datos que falten y dice de qué estación y de hace cuánto son.
- Cuando todas las fuentes fallan, se muestra la última lectura real guardada, con "hace X min". Si es vieja, el vuelo no sale como GO.
- Viento y ráfagas en nudos en toda la app: panel, tablas, pronóstico, bitácora, estadísticas y alertas.
- Pronóstico de 8 días con fuente de respaldo, íconos del tiempo correctos y ráfaga máxima del día en nudos.
- Pronóstico por hora con MET Norway de respaldo y la última versión guardada si todo falla.
- Hora de salida y puesta del sol calculada cuando la fuente no la da.
- Lluvia reportada en el METAR pasa a NO-GO.
- La bitácora dice con claridad si un vuelo quedó guardado en la nube o solo en el teléfono, y reintenta los pendientes.
- **Tanda 3, alertas:** el aviso diario usa las mismas reglas que la app (lluvia, ráfagas, viento a 400 ft, Kp, visibilidad). Si no hay datos de un lugar, no se envía aviso. Sale a las 6 a. m. de Honduras y exige la clave secreta del servidor.
- **Tanda 3, activar alertas:** pide la ubicación antes de activarse y avisa si algo falla, en vez de quedar a medias.
- **Tanda 3, app instalable:** íconos nuevos para Android e iPhone, nombre "Zefyrio" y descripción en español. Se quitó "grado militar".
- **Tanda 3:** los límites de vuelo (ráfagas, viento a 400 ft, Kp, visibilidad) están en un solo lugar del código.
- **Sin barras de desplazamiento** en ninguna parte. Se sigue pudiendo deslizar con el dedo.
- **Rediseño al estilo de la app Tiempo de Apple:**
  - Menú de abajo con 4 pestañas del mismo ancho: Vuelo, Clima, Mapa y Bitácora. Ícono y texto ya no se montan.
  - **Vuelo:** una sola pantalla con el estado de vuelo y seis tarjetas: viento en nudos, Kp, METAR más cercano, espacio aéreo, condiciones y luz del día.
  - Cada tarjeta abre un panel desde abajo con todo el detalle. Se cierra deslizando hacia abajo, tocando fuera o con la X.
  - **Clima:** selector entre Próximas horas, 8 días y Viento y Kp.
  - **Mapa:** un solo mapa con capas, una capa nueva de radar de lluvia y un botón de viento animado. Ya no hay pestañas separadas de Radar y Viento.
  - **Bitácora:** selector entre Vuelos y Estadísticas.
  - La búsqueda de lugar pasa a una lupa arriba. Las alertas y el modo claro u oscuro están en el menú del avatar.
  - Revisión pieza por pieza contra la app publicada: se devolvieron las capas de nubes infrarrojas y nubes visibles (ahora en el mapa), el aviso "Modo Demo", la etiqueta "Mi posición", las opciones "Mi perfil" y "Configuración" (siguen marcadas "Pronto") y el texto que nombra las fuentes mientras se busca el clima.

## Pendiente

### Necesita una cuenta o clave nueva

- **Clave nueva de OpenAIP** para el espacio aéreo. La clave actual es rechazada. César la deja en espera por ahora.
- **Clave de la FAA** para los NOTAM. Hace falta abrir una cuenta en la FAA.

### Por revisar

- **Ver el rediseño en un teléfono real** antes de publicarlo. Desde aquí no se pudo abrir la app en un navegador.

- **Aeródromos sin METAR:** no se pudo comprobar desde aquí con la fuente de aviationweather.gov.

### Propuestas para decidir

- **Lista antes de volar:** batería, hélices, permiso y zona, guardada en la bitácora.
- **Mejores horas de hoy:** una franja por hora en verde, amarillo o rojo.
- **Lugares guardados:** sitios de vuelo frecuentes para abrirlos con un toque.
- **GNSS por constelación** (GPS, GLONASS, Galileo, BeiDou). Los datos reales solo se pueden leer en la app nativa de Android.

### Siguientes tandas

- **Tanda 4:** limpieza del código: errores del revisor de código, variables sin usar, archivo `middleware` que Next.js pide renombrar, la ruta `/api/geo` la bitácora guardada en el teléfono sin separar por usuario, y borrar las piezas que quedaron sin usar tras el rediseño.

### Más adelante

- **Apps para el teléfono** (Android e iOS), cuando todo lo anterior esté corregido.
