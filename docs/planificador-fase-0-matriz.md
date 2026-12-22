# Planificador — matriz de contratos inicial

**Base de código:** commit `0180edb` (21 de diciembre de 2026); el workspace actual incluye cambios en curso de las fases 1–3 y una parte de 5.  
**Entrada de campo:** [revisión de la prueba real](./revision-planificador-prueba-real.md).  
**Regla de avance:** esta matriz fija alcance y comprobaciones; las fases de UI se abren en orden y se revisan funcionalmente antes de pasar a la siguiente.

| Hallazgo | Estado en la base | Fase | Comprobación de aceptación |
|---|---|---:|---|
| 1. Acceso a Plan | Hay tarjeta Plan en el menú y botón Plan visible en el encabezado del mapa. | 1 | Acceso visible y usable en 390×844 y escritorio, con tab order correcto. |
| 2. Acciones que compiten | Hay acciones deshabilitadas según estado, pero no una acción principal consistente por paso. | 1 | En Ruta, Mapa, Dron y Resumen se identifica una acción principal. |
| 3. Scroll | El planificador usa vistas, aunque partes de dron, resumen y expediente aún son extensas. | 1 | A 390×844 cada vista usa el área útil y mantiene navegación y acción a mano. |
| 4. Añadir continuamente | El modo de colocación queda activo tras cada toque y tiene control Cancelar. | 2 | N toques válidos consecutivos crean N puntos; cancelar termina la colocación. |
| 5. Zoom crea punto | Corregido en la base: se filtran controles y marcadores en el handler del mapa. | 2 (regresión) | Zoom y controles no agregan ni eliminan puntos; toque válido agrega uno. |
| 6. Zoom inicial | Corregido en la base: ruta vacía centra la ubicación inicial en zoom 14. | 3 (regresión) | Abrir sin ruta centra el lugar; encuadrar ruta muestra todos los puntos. |
| 7. Controles tapados | Pie del planificador contiene estado, norte, escala y leyenda; controles de capas se desplazan debajo de la cabecera al abrirse. | 3 | En 390×844 controles, leyenda y ruta no se tapan entre sí. |
| 8. Mapa limpio | Búsqueda y capas se abren desde el planificador; conserva las capas activas del mapa principal. | 3 | Controles de búsqueda/capas accesibles sin añadir puntos; cerrar/reabrir limpia capas propias. |
| 9. Veredicto al principio | Resumen ya muestra decisión, causas y bloqueo; API reevalúa antes de emitir. | 4 (regresión) | Pendiente y bloqueado se distinguen y aparecen antes de detalles; se verifica el mismo estado en API/PDF. |
| 10. Batería negativa | Presentación muestra déficit en minutos; el cálculo conserva el valor para detectar inviabilidad. | 4 (regresión) | Con autonomía insuficiente no aparece porcentaje negativo y sí déficit legible. |
| 11. Informe de ruta imposible | UI y endpoint usan `missionDecision`; el endpoint vuelve a evaluar antes de la RPC de emisión. | 0 (contrato preservado) | Solicitud inválida o pendiente recibe rechazo del servidor; ninguna UI puede saltarse la barrera. |
| 12. Arrastre y distancia viva | Marcadores editables y cálculo de distancia derivado de los puntos; falta prueba de interacción. | 2 | Arrastrar un punto actualiza distancia y cálculo; controles no alteran puntos por accidente. |
| 13. Cierre y retorno | Cerrar devuelve a la pestaña previa; el borrador de ruta y operación se guarda en sessionStorage por cuenta. | 1 | Comprobar restauración real al volver, privacidad entre cuentas y foco accesible. |
| 14. Ida y regreso | Ida sólida cian y regreso discontinuo naranja, con flechas y leyenda. | 3 | Verificar contraste en cartografía clara/oscura y distintas escalas. |
| 15. Terreno/3D | Perfil longitudinal 2D con muestra por tramo y vista MapLibre 3D opcional basada en Mapzen Terrarium; sin obstáculos ni garantía de despeje. | 5, 7 y 8 (regresión) | Confirmar proveedor, resolución/fecha del perfil y vacíos; revisar contraste y controles 3D en móvil y escritorio. Nunca declarar despeje. |
| 16. Detalles e idiomas | ES/EN/PT están presentes; queda reproducir la mezcla de idioma descrita en el estado real. | 8 | Regresión móvil/escritorio verifica 16 puntos sin mezcla, cortes, solapes ni puntos espurios. |

## Contrato de seguridad que se conserva

`POST /api/planning-reports` vuelve a construir el briefing desde el borrador de operación asociado al usuario y ejecuta `missionDecision` en servidor antes de emitir. La emisión de una misión nueva requiere `decision.canSave`; los informes históricos no se reemiten como nuevos. La UI deshabilita acciones equivalentes, pero no es la autoridad de admisión.

## Estado de aceptación

Los cambios descritos como presentes en el workspace todavía no tienen revisión funcional en navegador ni en dispositivo. `tsc --noEmit` pasó antes del último ajuste de efectos; eslint dirigido a los archivos del planificador quedó sin errores (con avisos). La corrida global de lint falla también en scripts, archivos generados y otros módulos ajenos a estos cambios.

## Punto de partida para Fase 1

Fases 0–4 y 8 dependen de los cálculos y datos actuales. Fase 1 debe reorganizar navegación y vistas sin cambiar el contrato de misión, ni descartar el borrador al cambiar de vista o cerrar el panel. Fase 2 queda después de la revisión funcional de Fase 1.
