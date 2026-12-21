# Revisión de la prueba real del planificador — 21 diciembre 2026

Documento recibido de César: prueba en Murrieta con DJI Spark. Se contrasta con la entrega de expedientes y admisión del plan, commit d7bd80c ya desplegado, y con una corrección adicional de interacción del mapa en validación. No equivale a aprobar o implementar todas las nuevas capacidades enumeradas en el adjunto.

| Punto | Estado contrastado |
|---|---|
| 1 · Acceso a Plan | Pendiente de rediseño. Sigue como tarjeta del menú; no se añadió a la navegación principal. |
| 2 · Acciones que compiten | Parcial: las acciones inviables están deshabilitadas. Falta reorganizar el flujo para una acción principal por paso. |
| 3 · Scroll | Pendiente de rediseño. Hay pestañas, pero Dron/Resumen/Expediente aún necesitan separar mejor su contenido. |
| 4 · Añadir continuamente | Pendiente. El modo actual sigue siendo una colocación por activación. |
| 5 · Zoom que crea un punto | Corregido adicionalmente: aislamiento nativo de controles Leaflet y rechazo explícito de clics sobre controles/marcadores en el capturador de puntos. Prueba de navegador: zoom+/− no añade puntos ni cancela la colocación; un clic en el mapa añade exactamente uno. |
| 6 · Zoom inicial | Corregido adicionalmente: una ruta vacía abre sobre la ubicación del lugar/piloto a zoom14; comprobado en las teselas solicitadas. La saturación de aeródromos corresponde al punto8 y sigue pendiente. |
| 7 · Controles tapados | Parcial: zoom elevado sobre el pie durante planificación,44px por botón. En móvil393×852, el zoom acaba en707px y el pie empieza en747px, sin solapamiento. Búsqueda/capas requieren el rediseño. |
| 8 · Mapa limpio | Pendiente. No se ha implementado un modo de capas independientes exclusivo del planificador. |
| 9 · Veredicto al principio | Corregido en la entrega del expediente: aviso grande antes de ajustes, con causa/acción y estado de bloqueo o comprobaciones pendientes. No declara permiso oficial. |
| 10 · Batería negativa | Corregido en la presentación. Muestra autonomía insuficiente y déficit en minutos; el valor matemático interno se conserva para detectar inviabilidad. |
| 11 · Informe con ruta imposible | Corregido en UI y API: no se admite emitir un plan nuevo con autonomía/viento/radio fuera de límites o datos pendientes. No se borran informes históricos. |
| 12 · Arrastre y distancia en vivo | Pendiente de rediseño y prueba específica. |
| 13 · Cierre y regreso a Inicio | Pendiente. Los marcadores propios están condicionados a panel abierto, pero no se reprodujo la H residual de esta prueba; el retorno a la pestaña de origen todavía falta. |
| 14 · Ida/regreso superpuestos | Pendiente de representación direccional y leyenda. |
| 15 · Esquema/3D | Pendiente: la visualización sobre mapa real y el análisis de terreno/3D no se implementaron en esta tanda. El esquema actual no debe presentarse como análisis de obstáculos o terreno. |
| 16 · Detalles e idiomas | Corrección adicional de singular/plural, ejemplos de coordenadas del lugar y último punto rotulado Aterrizaje/Landing/Pouso. Se probaron advertencias ES/EN/PT; la mezcla exacta de idioma del esquema descrita en la cuenta real requiere reproducir ese estado. |

El guardado con nombre, la biblioteca, reapertura y reutilización ya se implementaron en la entrega del expediente. Borrar todos los puntos de una vez/rehacer, alturas por punto, RTH, acciones de cámara, círculo de radio, búsqueda interna, pronóstico para hora futura y exportación ejecutable no se dan por hechos.

## Siguiente fase recomendada

1. Rediseñar la entrada visible a Plan y las vistas Ruta/Mapa/Dron/Resumen; la biblioteca puede abrirse desde un acceso propio sin competir con la acción del paso actual.
2. Colocación continua en orden de recorrido, distancia en vivo y arrastre sin conflicto con el mapa. Mantener regreso automático a H y no exigir un punto extra de regreso.
3. Mapa limpio con controles accesibles, leyenda/direcciones y ruta sobre cartografía real; recuperar pestaña de origen sin perder cambios.
4. Después: altura por punto/RTH/perfil de terreno y compatibilidad de exportación por aeronave y aplicación. Ningún archivo se declara ejecutable sin comprobar formato y modelo compatibles.

No convertir un cálculo equivalente a varias baterías en autorización para volar continuamente: dividir operaciones exige aterrizajes, ubicaciones de cambio y nuevo cálculo por tramo/operación. El caso Spark requiere rediseñar la misión, no mostrar un número de baterías como solución automática.
