# Plan de correcciones del planificador de vuelo

**Fecha:** 21 de diciembre de 2026  
**Base:** prueba real de Murrieta con DJI Spark y estado de producción d6fbe2d8.  
**Ejecución recomendada:** fases secuenciales con revisión funcional antes de abrir la siguiente. Tamaño estimado: L (40–100k tokens; calendario sujeto a integración de terreno y proveedor).

## Objetivo

Convertir el planificador en una herramienta clara para preparar una misión completa desde móvil y escritorio. Debe mostrar primero si el plan es viable con los datos disponibles, permitir dibujar y ajustar la ruta sin errores y explicar límites y supuestos. El relieve, obstáculos, cobertura fotográfica y vuelo 3D aparecerán únicamente cuando haya fuentes y cálculos que los respalden.

## Alcance ya entregado

En producción ya están los expedientes para guardar, reabrir y reutilizar misiones; el bloqueo al guardar o emitir un plan inviable o pendiente; el aviso de autonomía y déficit sin porcentajes negativos; la clasificación militar solo cuando está confirmada; y el arreglo del zoom que añadía puntos. Estos elementos son la base, no trabajo pendiente.

## Fases

| # | Fase | Tamaño | Entregable | Criterio de aceptación |
|---|---|---:|---|---|
| 0 | Reproducir y fijar contratos | S | Matriz de estados, flujo y casos reproducibles | Cada hallazgo 1–16 queda vinculado a estado actual, fase y comprobación; se conserva la barrera del servidor para planes inviables. |
| 1 | Navegación y pantalla móvil | M | Plan accesible desde navegación principal; experiencia a pantalla completa; vistas Ruta, Mapa, Dron y Resumen | En 390×844 usa el área útil, el mapa no queda tapado, volver/cerrar retorna a la pestaña previa sin perder borrador y cada vista tiene una acción principal. Foco, teclado y lector de pantalla siguen orden lógico. |
| 2 | Dibujo y edición de ruta | M | Añadir puntos consecutivamente, arrastrar, deshacer/rehacer, limpiar ruta, ordenar inicio/intermedios/final y distancia viva | N toques válidos crean N puntos; controles, tarjetas y marcadores no crean puntos. Arrastrar actualiza distancia/cálculo; regreso a casa se representa sin punto manual extra. |
| 3 | Mapa legible y contexto | M | Vista despejada con búsqueda/capas accesibles, controles sin solaparse, norte/escala y sentidos de ida/regreso diferenciados | Se distinguen ida y retorno; restricciones se entienden en ES/EN/PT; búsqueda/capas no bloquean el dibujo. Cerrar/reabrir no deja marcadores ni capas fantasma. |
| 4 | Resumen para decidir | M | Secciones para ruta, viento por tramo, batería/regreso, restricciones, dron y datos faltantes | Decisión y causas aparecen primero. Dato faltante = pendiente; límite excedido = bloqueado, con corrección sugerida. PDF, pantalla y API coinciden en estado y valores. |
| 5 | Altura, retorno y terreno | L | Altura objetivo por punto, RTH explícito y perfil longitudinal de elevación con proveedor evaluado | Se distingue altura sobre terreno de elevación del suelo. El perfil indica fuente, resolución y fecha; marca vacíos. RTH se calcula por segmento. Sin datos no se inventan cotas ni se declara despeje de obstáculos. |
| 6 | Cobertura y cámara | L | Estimaciones de área, huella, solape, fotos/video, duración y batería según cámara y patrón | Cada resultado expone cámara/sensor, altura, velocidad, intervalo y solape usados. Faltantes visibles. Misiones de referencia validan unidades y tolerancias. |
| 7 | Vista 3D y entrega | L | Relieve 3D opcional y exportaciones compatibles por aeronave/controlador | 3D identifica elevación y vacíos, sin insinuar detección de obstáculos ausente. Exportar solo formatos compatibles y validar reimportación; preservar OP, unidades, versión de cálculo y advertencias. |
| 8 | Idiomas y regresión de campo | M | Revisión ES/EN/PT y pruebas móvil/escritorio con matriz actualizada | Prueba de 16 puntos pasa en 390×844 y escritorio, sin mezcla de idiomas, cortes, solapamientos ni puntos espurios. Spark reproduce 215,7 min requeridos frente a 12,0 disponibles, déficit 203,7 y bloqueo de emisión. |

## Dependencias y decisiones

- Fases 1–4 se apoyan en fuentes y cálculos actuales. La fase 2 fija el gesto: toque añade un punto, arrastre lo mueve; controles claros terminan la ruta.
- Fases 5–7 requieren evaluar cobertura, licencia, resolución, disponibilidad, coste y cobertura geográfica de fuentes de terreno y parámetros de cámaras. Primero perfil; después relieve 3D y cobertura.
- Cambiar ruta, ventana, dron o altura invalida el análisis anterior hasta recalcular; preservar revisiones y compatibilidad OP.
- El clima actual debe rotularse como salida inmediata. Una hora futura requiere pronóstico horario y zona horaria del lugar; no reutilizar METAR actual silenciosamente.
- El expediente informa y documenta; no equivale a permiso oficial ni garantiza seguridad, enlace, ausencia de obstáculos o aptitud operativa.

## Orden de entrega

Publicar fases 1–4 y 8 como una mejora integral del flujo, con ambiente de prueba y revisión de campo. Luego implementar 5, 6 y 7 en incrementos condicionados a una fuente viable y resultados reproducibles. Actualizar la matriz en cada despliegue y marcar completas solo las funciones verificadas.

## Riesgos y mitigaciones

- **Cobertura de terreno desigual:** declarar disponibilidad y resolución; dejar análisis pendiente donde no haya datos.
- **3D interpretado como garantía:** separar elevación del terreno y obstáculos en textos y leyenda.
- **Exportación incompatible:** publicar formatos por compatibilidad comprobada; conservar GeoJSON como intercambio general.
- **Pérdida de edición al navegar:** preservar borrador, OP y revisión; comprobar volver, cerrar, recargar y reutilizar.
- **Scroll excesivo:** vistas progresivas y navegación persistente; opciones avanzadas bajo demanda.

## Skills por fase

Fases 0–4 y 8: ui-ux-pro-max para estructura, interacción, accesibilidad y respuesta móvil; reglas locales del proyecto/Next.js para implementación. Fases 5–7: investigación de fuentes y diseño de cálculo junto con ui-ux-pro-max para presentar resultados. Consultar documentación oficial del proveedor elegido antes de integrarlo.

## Registro de ejecución

| Fase | Estado | Evidencia / siguiente comprobación |
|---|---|---|
| 0 | Contratos mapeados | [Matriz de 16 hallazgos](./planificador-fase-0-matriz.md). Se conserva la reevaluación en servidor antes de emitir. |
| 1 | Implementación en curso | Acceso Plan visible en el mapa, retorno a pestaña previa y borrador de ruta/operación en sessionStorage por cuenta. Falta comprobar foco, vuelta y borrador en móvil/escritorio. |
| 2 | Implementación en curso | Colocación continua, arrastre existente, distancia derivada, deshacer/rehacer y limpiar. Falta confirmar interacciones con pruebas de campo. |
| 3 | Implementación en curso | Búsqueda/capas desde el planificador, sentidos de ida/regreso, norte y escala. Falta revisar solapamiento y contraste en 390×844. |
| 4 | Base existente; veredicto y coherencia con PDF/API regresionados | Resumen antepone decisión y causas a los detalles; PDF conserva el mismo veredicto; API vuelve a evaluar y devuelve 422 con decisión `pending` si faltan comprobaciones. Regresiones verificadas para estado bloqueado y pendiente. Falta revisión funcional visual end-to-end. |
| 5 | Completa | Altura AGL general y por waypoint; perfil 2D EPQS/OpenTopoData con fuente, resolución ~30 m, hora de consulta y vacíos visibles. OpenTopoData propio con Mapzen desplegado y protegido por token. Prueba real desde Vercel: elevaciones disponibles en Colombia y Honduras. Altura RTH solicitada/bloquea si falta; regreso directo, viento y batería estimados desde cada punto. El cálculo no confirma ajustes del controlador, despeje de obstáculos ni energía vertical. |
| 6 | Completa (estimaciones de planificación) | Huella/GSD, solape frontal calculado, solape lateral con separación ingresada, patrón rectangular, capturas/fotogramas, duración de ida y batería estimados. Misión de referencia valida unidades y tolerancias; faltantes visibles. No incluye calibración con telemetría de vuelo, viento en el cálculo de cámara, giros adicionales, nitidez ni geometría real de polígonos. |
| 7 | Parcial; relieve e intercambio implementados | Vista 3D MapLibre opcional y bajo demanda con Terrarium, ruta de ida/regreso, puntos y vacíos del perfil; avisa de fallos de teselas y declara que no representa obstáculos. Atribución enlaza a Tilezen. GeoJSON versión 1 reimportable conserva OP/revisión, WGS84, km, m AGL, expediente, estimación, análisis, versión del cálculo y advertencias. No se genera archivo ejecutable de controlador: DJI documenta que Spark no soporta waypoints; no se ha validado compatibilidad de otro modelo/controlador ni los términos comerciales de cada fuente DEM. |
| 8 | Parcial; regresión automatizada local aprobada | Dos rondas de `scripts/validate-core.cjs` pasan: TypeScript, ESLint de `src`, auditoría ES/EN/PT, regresiones core/misión/QA/operaciones/admin y build de producción. QA confirma rechazo 422 si falta RTH y emisión válida si está configurado. El caso Spark de 215,7/12,0/203,7 min está cubierto en regresión de operaciones. Falta revisión visual interactiva de los 16 casos en 390×844 y escritorio con sesión autenticada; no marcar completa hasta esa evidencia. |

Los cambios en curso no se consideran fases completas hasta pasar sus criterios de aceptación. La evaluación de fuentes y licencias está en [planificador-fuentes-evaluacion.md](./planificador-fuentes-evaluacion.md).

