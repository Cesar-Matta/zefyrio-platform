# Plan de implementación: nueva pantalla Inicio

Fecha: 15 de diciembre de 2026.
Estado: planificación. Este documento no implementa cambios en la aplicación.

## 1. Resultado acordado

Crear **Inicio** como primera pantalla después del acceso a la aplicación. Conservar **Vuelo** como pantalla interna con su análisis completo. Inicio resume y da acceso a las herramientas existentes.

Referencia visual: imagen aprobada en esta conversación, **ZEFYRIO Coastal Drone Flight Planner.png**, Library ID `libfile_d86884b85e7c8191b35603c69989b125`.

Correcciones posteriores a la imagen, que tienen prioridad sobre ella:

- Eliminar la navegación inferior del diseño conceptual. Mantener la navegación dentro del botón del usuario.
- Incluir Inicio, Vuelo, Clima, Mapa y Bitácora en ese menú.
- Colocar una tarjeta compacta de Satélites GNSS al final del contenido. Abrir desde ella el detalle por horas existente.
- La tarjeta GNSS forma parte del desplazamiento vertical; no será una barra fija.

El objetivo de fidelidad es conservar composición, jerarquía, paleta, legibilidad y protagonismo del mapa. La carcasa del teléfono y la barra de estado de iOS de la imagen son presentación del mockup, no elementos que deba dibujar la web. La cartografía real y los datos cambiarán con la ubicación.

## 2. Orden de la nueva pantalla

| Orden | Bloque | Contenido y acción |
| --- | --- | --- |
| 1 | Cabecera | Logo ZEFYRIO y botón del usuario con acceso al menú existente. |
| 2 | Ubicación | Nombre del lugar y búsqueda. Mantener la ubicación seleccionada al cambiar de pantalla. |
| 3 | Dron | Selector del dron activo. Si no hay uno configurado, ofrecer configurarlo. |
| 4 | Estado principal | Estado real, motivo breve y tres métricas: viento, ráfagas y visibilidad. Tocar abre el análisis en Vuelo. |
| 5 | Mapa compacto | Ubicación, contexto geográfico y acceso a Mapa con las mismas coordenadas. |
| 6 | Mejor ventana | Franja recomendada y resumen horario compacto. Acceso al pronóstico completo en Clima. |
| 7 | Dos tarjetas | Espacio aéreo y actividad solar, con acceso al detalle correspondiente. |
| 8 | Satélites GNSS | Tarjeta horizontal compacta con icono, título, explicación breve y flecha. Abre el detalle por horas. |

No trasladar todo el contenido de Vuelo a Inicio. METAR, perfil vertical, condiciones ampliadas, mapas oficiales y demás herramientas siguen accesibles en las pantallas y paneles actuales.

## 3. Contrato visual

Los siguientes valores son una especificación inicial para reproducir la referencia; deben ajustarse contra la imagen a tamaño real, no presentarse como colores extraídos de sus píxeles.

| Elemento | Especificación inicial |
| --- | --- |
| Fondo | Azul noche cercano a `#0B1220`, con profundidad sutil. |
| Tarjetas | Azul pizarra oscuro, bordes finos y elevación suave. |
| Acento | Cian cercano a `#20DCEB` para ubicación, iconos y acciones. |
| Favorable | Verde con fondo translúcido y brillo contenido. |
| Precaución / desfavorable | Ámbar / rojo, manteniendo la misma geometría del bloque. |
| Texto | Blanco para información principal, gris azulado legible para apoyo. |
| Radio | 16–20 px en tarjetas; mapa de 18–22 px. |
| Espaciado | Márgenes laterales de 16 px; separación entre bloques de 10–12 px. |
| Tipografía | Usar la fuente de la app; títulos de 18–22 px, datos de 24–28 px y texto auxiliar de 12–14 px como punto de partida. |
| Iconos | Familia coherente con Lucide y activos de marca existentes. |

El estado y el mapa deben seguir siendo los dos focos principales. Evitar añadir botones, insignias o información secundaria en el primer bloque. No convertir el mapa en una miniatura ni reducir las letras para hacer caber toda la pantalla.

La frase del estado puede ocupar dos líneas en móviles estrechos. Mantener completas las unidades y la explicación principal. Los tres indicadores deben conservar alineación y legibilidad.

La versión oscura es la referencia aprobada. Mantener la preferencia de tema del usuario y diseñar una adaptación clara equivalente. Evitar cambiar de golpe los tokens globales de todas las pantallas: comenzar con variables específicas de Inicio.

## 4. Tamaños y comportamiento

- Base de revisión: viewport móvil de 390 × 844 CSS px, comparando el contenido útil del mockup sin su carcasa.
- Revisar también 360 × 800, 430 × 932, tablet y escritorio.
- En móvil, una columna y desplazamiento natural. El estado y una porción sustancial del mapa deben verse en la primera vista de referencia.
- Eliminar la barra inferior libera espacio; distribuirlo entre el mapa y el espaciado, sin agrandar innecesariamente la cabecera.
- Altura inicial del mapa: aproximadamente 180–220 px en el móvil de referencia. Ajustar con capturas comparativas.
- Respetar áreas seguras de iOS. Ningún bloque flotante debe cubrir contenido o controles del mapa.
- En escritorio, mantener una composición centrada y proporcionada. Una distribución de dos columnas podrá mostrar estado y resumen junto al mapa sin alterar el orden de lectura lógico.
- No garantizar que todo quepa sin desplazamiento en todos los dispositivos. Priorizar tamaño de texto y mapa sobre compresión.

## 5. Integración con la aplicación actual

| Archivo o módulo actual | Trabajo previsto |
| --- | --- |
| `src/app/page.tsx` | Agregar Inicio al estado de navegación, abrirlo por defecto y renderizar su contenido. Compartir ubicación, telemetría y dron activo. |
| `src/components/ui/UserMenu.tsx` | Ampliar `TabId` y el menú con Inicio. Mantener el acceso a Vuelo y los demás destinos. Revisar todos los consumidores del tipo. |
| Nuevo componente en `src/components/inicio/` | Componer Inicio con bloques pequeños y estilos delimitados. Nombres finales a definir durante implementación. |
| `src/components/vuelo/FlightHome.tsx` | Conservar como análisis interno. Reutilizar o extraer accesos a sus paneles cuando Inicio necesite abrirlos. |
| `src/components/map/InteractiveMapView.tsx` | Conservar el mapa completo. Usar una vista compacta liviana o un modo compacto compartido, evitando cargar todos sus controles en Inicio. |
| `src/components/weather/BestHours.tsx` y `src/lib/bestHours` | Reutilizar cálculo de horas y mejor ventana; crear presentación resumida sin duplicar reglas. |
| `src/components/weather/GnssHours.tsx` | Reutilizar el detalle GNSS desde la tarjeta final. |
| `src/app/globals.css` | Incorporar estilos de Inicio con alcance controlado y variantes de tema. |
| `src/lib/i18n/` | Añadir textos ES, EN y PT-BR, incluyendo Inicio y todos los estados. |
| Telemetría de uso | Revisar el registro de la nueva pantalla y acciones con el mecanismo existente. |

Antes de escribir código, leer las guías pertinentes de la versión instalada en `node_modules/next/dist/docs/`, según las instrucciones de AGENTS.md. El repositorio ya tiene modificaciones locales: respetarlas y delimitar el cambio de Inicio.

## 6. Datos y estados

- Usar la misma telemetría, límites de dron y configuración del piloto que Vuelo. Ambas pantallas deben presentar resultados coherentes.
- El verde de la imagen es un ejemplo visual, no un estado fijo. Mostrar precaución, desfavorable o sin verificar según los datos y la lógica existente.
- El resumen no constituye una autorización de vuelo. Mantener visible el acceso a restricciones y sus estados de verificación.
- Mostrar carga, ausencia de ubicación, error de proveedor, modo sin conexión y datos de muestra de forma explícita, con la misma estructura visual para evitar saltos.
- Datos faltantes se muestran como no disponibles, no como cero ni como favorables.
- La mejor ventana se calcula con el motor existente; confirmar el manejo de zona horaria para la ubicación seleccionada. No fijar las horas de la imagen.
- El círculo del mapa debe representar una distancia o área definida y rotulada. No dibujar una zona decorativa que pueda confundirse con un permiso o límite operativo.
- Mantener la atribución del proveedor cartográfico. La composición real puede diferir del mapa ilustrado.
- La tarjeta GNSS abre el panel existente. Si se añade un conteo, debe proceder del cálculo disponible y marcarse como estimado; no atribuirlo a recepción medida del dron.
- No incluir la leyenda de datos ilustrativos en la experiencia real. Usarla exclusivamente en prototipos o escenarios de prueba con datos de ejemplo.

## 7. Secuencia de implementación

1. **Cerrar la referencia:** conservar la imagen y esta lista de correcciones; preparar una composición sin barra inferior y con GNSS para comparación visual antes de dar por terminada la interfaz.
2. **Construir la composición:** Inicio con datos de prueba controlados, paleta, proporciones, mapa y tarjetas. Verificar primero el móvil de referencia.
3. **Integrar navegación:** Inicio por defecto, menú del usuario y acceso a Vuelo, Clima, Mapa, Bitácora y detalle GNSS. Mantener contexto al navegar.
4. **Conectar datos reales:** reutilizar cálculos y estado compartido; completar carga, errores, límites y traducciones.
5. **Comparar y corregir:** capturas a escala equivalente, superposición de imágenes y revisión de color, tamaño, orden, alineación y espacio ocupado. Enmascarar únicamente contenido variable al automatizar comparaciones.
6. **Validar y entregar:** ejecutar comprobaciones apropiadas y documentar qué cambió. Preparar la versión revisable; el presente plan no publica ni despliega nada.

## 8. Criterios de aceptación

- [ ] Inicio es la primera pantalla de la app después del acceso.
- [ ] Vuelo continúa como pantalla interna con su análisis completo.
- [ ] No hay barra inferior de navegación ni elemento fijo equivalente.
- [ ] El menú del usuario permite acceder a las cinco pantallas.
- [ ] Cabecera, estado, mapa y ventana conservan el orden y el protagonismo de la referencia.
- [ ] La tarjeta GNSS está al final y abre el detalle por horas.
- [ ] Cada acción abre el destino correcto conservando ubicación y dron.
- [ ] Estados y unidades coinciden entre Inicio y Vuelo.
- [ ] No se presenta un estado favorable con datos ausentes o sin verificar que deban impedirlo según la lógica existente.
- [ ] ES, EN y PT-BR caben sin truncar mensajes esenciales.
- [ ] No hay desplazamiento horizontal, contenido tapado ni texto reducido para forzar el encaje.
- [ ] Controles táctiles de al menos 44 px, foco visible, estados comprensibles sin depender solo del color y contraste adecuado.
- [ ] Tema claro y oscuro funcionan sin parpadeos nuevos de hidratación.
- [ ] El resumen no dispara cargas duplicadas innecesarias de meteorología, GNSS o mapa completo.
- [ ] Capturas de referencia verifican la composición en móvil; capturas adicionales verifican tamaños estrechos y escritorio.
- [ ] Lint, build y verificaciones funcionales pertinentes pasan. Usar Playwright para navegación, estados importantes y regresión visual con datos estables; no comparar píxeles de proveedores externos variables.

## 9. Entrega esperada

Implementación de Inicio, capturas comparativas con la referencia corregida, lista de verificaciones realizadas y diferencias justificadas por contenido real o tamaños de pantalla. La fidelidad visual se verifica con evidencia a escala real; no se declara a partir de que existan los mismos bloques.
