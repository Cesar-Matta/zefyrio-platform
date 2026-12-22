# Planificador — evaluación de terreno y cámara

**Fecha de revisión:** 21 de diciembre de 2026.  
**Criterio:** no presentar elevación, cobertura ni despeje como reales sin fuente, licencia, resolución, zona disponible y parámetros reproducibles. No se autorizó un proveedor de pago.

## Terreno

| Fuente | Resolución/cobertura declarada | Licencia/uso | Decisión |
|---|---|---|---|
| Open-Meteo Elevation API | DEM de 90 m, consulta de coordenadas a nivel global. | El acceso API gratuito es solo para uso no comercial; sus términos clasifican como comercial una app con suscripción o anuncios. Los datos son CC BY 4.0, pero esa licencia no anula los términos del servicio API. | No conectar al producto comercial en su endpoint gratuito. Requerir licencia comercial o alojamiento propio antes de integrarlo. |
| OpenTopography Global Datasets | Agrega SRTM, NASADEM, Copernicus y otras fuentes; la API ofrece productos globales de 30/90 m y fuentes regionales más finas. | La documentación vigente prohíbe integrar claves estándar en productos comerciales. OpenTopography ofrece claves Enterprise para ese uso, con precio por consultar. | Cobertura global candidata, bloqueada para integración hasta obtener términos y precio Enterprise por escrito. No incrustar ni compartir una clave de usuario. |
| USGS EPQS / 3DEP | Servicio de elevación puntual para los Estados Unidos; el servicio interpola un DEM dinámico con resoluciones disponibles variables, incluyendo 1 m donde hay lidar y 1/3 arc-second en cobertura continua. La precisión no es homogénea ni es una cota topográfica medida. | Datos creados por USGS son de dominio público en EE. UU.; el servicio no promete disponibilidad continua. | Único candidato consultable sin compra para una prueba regional en EE. UU. No cubre la operación general de Zefyrio en Latinoamérica. Debe etiquetarse con fuente, fecha, resolución disponible y vacíos. |

## Cámara y cobertura

Los objetos de dron actuales guardan velocidad/autonomía, pero no un perfil verificable de cámara (sensor, dimensiones activas, resolución, focal, shutter ni intervalómetro). Por eso no es válido generar cobertura fotográfica o cantidad de fotos a partir del modelo comercial del dron sin confirmar fabricante, variante y parámetros. La fase 6 necesita entradas explícitas de cámara/patrón, unidades, altura, velocidad, solape e intervalo; cada resultado debe exponer esos valores y mantenerse como estimación.

## Consecuencia para las fases 5–7

- Perfil de terreno: ya se consulta USGS EPQS para rutas dentro de los límites del territorio continental de EE. UU. y se marcan datos parciales/no disponibles. La aplicación muestra fuente, hora de consulta, resolución reportada y espaciado de muestras; no extrapola el perfil a obstáculos/despeje. Aún falta comprobar la respuesta en producción y armonizar este perfil con el PDF del expediente.
- Altura por punto y 3D: requieren persistencia/versionado de alturas y una superficie fiable a lo largo de la ruta; todavía no hay fuente global aprobada.
- Cobertura de cámara: ya admite configuración manual por operación y la incluye en la pantalla/PDF. Sus cálculos son una estimación geométrica de franja plana; no certifican cobertura de cada foto ni son un patrón fotogramétrico ejecutable. Falta probar contra misiones de referencia y definir cámara/patrón completos.
- Mientras no haya cobertura verificable, el resultado correcto es «sin datos / pendiente», no una cota, número de fotos o garantía inventados.

## Avance de fase 5

- La ruta admite una altura AGL general y una altura objetivo opcional por punto (10–500 m). El perfil de terreno mantiene vacíos visibles y no interpreta la altura como despeje de obstáculos.
- El campo RTH debe coincidir con el ajuste configurado en el controlador. Si falta, la decisión queda pendiente. La estimación de autonomía no modela consumo vertical, obstáculos ni alturas RTH por segmento.
- La API actual está acotada por código al territorio continental de Estados Unidos, aunque 3DEP dispone también de otras áreas de EE. UU. fuera de ese rectángulo. No se debe afirmar cobertura global.
- OpenTopography queda como candidato global con clave Enterprise requerida para integrar una aplicación comercial. Precio y términos concretos siguen pendientes; no se compró ni activó acceso.
