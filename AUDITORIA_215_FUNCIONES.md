# Auditoría preliminar de 215 funciones — ZEFYRIO

Fuente: PDF adjunto. Revisión estática: los estados requieren validación funcional y regional. Sí = código identificable; Parcial = cobertura limitada; No = integración no identificada. Necesidad 10 = máxima. Las capacidades de competidores del PDF no se verificaron independientemente.

## Drone Buddy

| # | Función | Estado | /10 | Decisión | Evidencia inicial |
|---:|---|---|---:|---|---|
| 1 | Velocidad del viento en tiempo real | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 2 | Dirección del viento | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 3 | Ráfagas de viento | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 4 | Pronóstico meteorológico por horas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 5 | Pronóstico extendido hasta diez días en Pro | No | 5 | Fase monetización | ROADMAP_COMERCIAL.md |
| 6 | Radar de lluvia | Parcial | 7 | Verificar capa | src/components/weather/WindyView.tsx |
| 7 | Animaciones meteorológicas de viento y precipitación | Parcial | 7 | Verificar capa | src/components/weather/WindyView.tsx |
| 8 | Cobertura nubosa | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 9 | Altura del techo de nubes | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 10 | Visibilidad | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 11 | Condiciones de luz diurna | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 12 | Evaluación combinada de condiciones meteorológicas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 13 | Identificación de las mejores ventanas horarias para volar | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 14 | Alertas de condiciones favorables o desfavorables | Parcial | 8 | Probar entrega | src/components/ui/PushNotificationManager.tsx |
| 15 | Pronósticos para ubicaciones seleccionadas en el mapa | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 16 | Mapa de aeropuertos internacionales | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 17 | Espacio aéreo estadounidense clases B, C, D y E | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 18 | Restricciones temporales de vuelo TFR | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 19 | Zonas restringidas para drones | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 20 | Parques nacionales de Estados Unidos, Canadá y Reino Unido | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 21 | Restricciones por eventos en estadios | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 22 | Mapa de referencia de zonas DJI | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 23 | Radio de seguridad configurable alrededor de áreas restringidas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 24 | Capas de viento, radar y precipitación | Parcial | 7 | Verificar capa | src/components/weather/WindyView.tsx |
| 25 | Búsqueda de ubicaciones | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 26 | Evaluación Go/No-Go | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 27 | Más de 3.000 sitios para volar compartidos por pilotos | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 28 | Fotografías y comentarios de lugares | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 29 | Calificaciones de sitios de vuelo | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 30 | Guardar lugares favoritos | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 31 | Compartir ubicaciones | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 32 | Noticias sobre drones | No | 2 | Descartar | Sin módulo identificado |
| 33 | Opciones de compra y suscripción Pro | No | 5 | Fase monetización | ROADMAP_COMERCIAL.md |
| 34 | Experiencia sin anuncios en determinados planes | No | 5 | Fase monetización | ROADMAP_COMERCIAL.md |

## Aloft Air Control

| # | Función | Estado | /10 | Decisión | Evidencia inicial |
|---:|---|---|---:|---|---|
| 1 | Mapas de espacio aéreo | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 2 | Clasificación y consulta de restricciones | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 3 | Avisos y advertencias aeronáuticas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 4 | Información meteorológica asociada al lugar de operación | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 5 | Solicitudes de autorización LAANC | No | 9 | Investigar integración oficial | Sin integración identificada |
| 6 | Autorizaciones para operaciones recreativas y comerciales | No | 9 | Investigar integración oficial | Sin integración identificada |
| 7 | Solicitudes de coordinación anticipada para determinadas altitudes | No | 9 | Investigar integración oficial | Sin integración identificada |
| 8 | Capas de espacio aéreo personalizadas | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 9 | Integración de información UTM en tiempo real | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 10 | Mapas descargables para consulta sin conexión | Parcial | 8 | Probar persistencia | public/sw.js |
| 11 | Creación de misiones | Parcial | 8 | Completar flujo | src/components/log/FlightForm.tsx |
| 12 | Delimitación geográfica del área de misión | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 13 | Asignación de misiones a pilotos | No | 5 | Fase Empresa | ROADMAP_COMERCIAL.md |
| 14 | Flujos operacionales configurables | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 15 | Listas de verificación pre-vuelo | Parcial | 8 | Completar flujo | src/components/log/FlightForm.tsx |
| 16 | Evaluaciones de riesgos | Parcial | 8 | Completar flujo | src/components/log/FlightForm.tsx |
| 17 | Asociación de evaluaciones y checklists con una misión | Parcial | 8 | Completar flujo | src/components/log/FlightForm.tsx |
| 18 | Registro de condiciones meteorológicas y del espacio aéreo | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 19 | Procedimientos operativos según el rol del usuario | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 20 | Gestión de operaciones sin conexión | Parcial | 8 | Probar persistencia | public/sw.js |
| 21 | Sincronización automática al recuperar conectividad | Parcial | 8 | Probar persistencia | public/sw.js |
| 22 | Control del dron desde la aplicación en equipos compatibles | No | 5 | Fase Empresa | ROADMAP_COMERCIAL.md |
| 23 | Ejecución de vuelos automatizados | No | 3 | Posponer | Sin integración identificada |
| 24 | Telemetría en tiempo real | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 25 | Monitoreo de baterías | Parcial | 7 | Integrar datos reales | src/components/profile/BatteryManager.tsx |
| 26 | Control de determinadas cámaras térmicas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 27 | Transmisión de video en vivo | No | 3 | Posponer | Sin integración identificada |
| 28 | Audio bidireccional entre piloto y equipo | No | 3 | Posponer | Sin integración identificada |
| 29 | Transmisión cifrada | No | 3 | Posponer | Sin integración identificada |
| 30 | Registro automático de vuelos | No | 6 | Evaluar importación | Sin integración identificada |
| 31 | Registro manual de vuelos | Sí | 8 | Mantener | src/components/telemetry/FlightLog.tsx |
| 32 | Sincronización de datos de aeronaves DJI | No | 6 | Evaluar importación | Sin integración identificada |
| 33 | Inventario y administración de flotas | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 34 | Registro de aeronaves | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 35 | Gestión de pilotos y equipos | No | 5 | Fase Empresa | ROADMAP_COMERCIAL.md |
| 36 | Seguimiento de certificaciones FAA Part 107 | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 37 | Control de permisos y roles | No | 5 | Fase Empresa | ROADMAP_COMERCIAL.md |
| 38 | Historial de misiones y vuelos | Sí | 8 | Mantener | src/components/telemetry/FlightLog.tsx |
| 39 | Búsqueda y filtrado de registros | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 40 | Informes de cumplimiento | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 41 | Métricas operacionales de flota | No | 5 | Fase Empresa | ROADMAP_COMERCIAL.md |
| 42 | Informes automatizados para equipos | No | 5 | Fase Empresa | ROADMAP_COMERCIAL.md |
| 43 | Panel administrativo web | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 44 | Integraciones mediante API | No | 3 | Posponer | Sin integración identificada |
| 45 | Webhooks | No | 3 | Posponer | Sin integración identificada |
| 46 | Flujos empresariales personalizados | No | 5 | Fase Empresa | ROADMAP_COMERCIAL.md |

## Weather4Fly

| # | Función | Estado | /10 | Decisión | Evidencia inicial |
|---:|---|---|---:|---|---|
| 1 | Velocidad del viento | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 2 | Dirección del viento | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 3 | Ráfagas | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 4 | Viento a diferentes altitudes | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 5 | Niveles de viento configurables hasta 1.000 metros | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 6 | Temperatura | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 7 | Presión atmosférica | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 8 | Humedad | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 9 | Probabilidad y cantidad de precipitación | Parcial | 7 | Verificar capa | src/components/weather/WindyView.tsx |
| 10 | Radar de precipitación a corto plazo | Parcial | 7 | Verificar capa | src/components/weather/WindyView.tsx |
| 11 | Visibilidad | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 12 | Índice geomagnético Kp | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 13 | Tendencias meteorológicas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 14 | Pronóstico horario de 24 horas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 15 | Pronóstico extendido de nueve días | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 16 | Clasificación Safe, Caution o No Fly | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 17 | Explicación de las condiciones que originan la clasificación | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 18 | Evaluación según el modelo de dron | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 19 | Límites de viento de cada aeronave | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 20 | Consideración del peso | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 21 | Capacidad de carga útil | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 22 | Clase de aeronave | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 23 | Tipo de operación | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 24 | Especialización del dron | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 25 | Evaluación por hora | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 26 | Identificación de ventanas de menor riesgo | Parcial | 8 | Completar flujo | src/components/log/FlightForm.tsx |
| 27 | Evaluación de riesgo por día | Parcial | 8 | Completar flujo | src/components/log/FlightForm.tsx |
| 28 | Biblioteca de más de 90 modelos | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 29 | Compatibilidad con DJI, Autel, Skydio y Agras | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 30 | Perfiles personalizados | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 31 | Hangar de múltiples aeronaves | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 32 | Cambio rápido entre drones | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 33 | Mapas de zonas prohibidas NFZ | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 34 | Información de aeropuertos cercanos | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 35 | Búsqueda de ubicaciones internacionales | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 36 | Lugares guardados | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 37 | NOTAM oficiales de la FAA en Premium | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 38 | Visualización GNSS de satélites | Sí | 8 | Mantener | src/components/weather/GnssHours.tsx |
| 39 | Número de satélites visibles y fijados | Parcial | 5 | Aclarar estimación | src/app/api/gnss/route.ts |
| 40 | Intensidad de señal satelital | Parcial | 5 | Aclarar estimación | src/app/api/gnss/route.ts |
| 41 | Identificación de constelaciones GNSS | Sí | 8 | Mantener | src/components/weather/GnssHours.tsx |
| 42 | Informes meteorológicos diarios | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 43 | Notificaciones inteligentes | Parcial | 8 | Probar entrega | src/components/ui/PushNotificationManager.tsx |
| 44 | Apple Watch y complicaciones | No | 3 | Posponer | Sin integración identificada |
| 45 | Preferencias de unidades | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 46 | Configuración multilingüe | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 47 | Funcionamiento sin crear cuenta | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 48 | Almacenamiento local de preferencias | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 49 | Navegación temporal mediante gestos o inclinación del teléfono | No | 3 | Posponer | Sin integración identificada |

## Good to Fly

| # | Función | Estado | /10 | Decisión | Evidencia inicial |
|---:|---|---|---:|---|---|
| 1 | Velocidad del viento | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 2 | Dirección y ráfagas | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 3 | Viento a 33, 100, 200 y 400 pies | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 4 | Precipitación | Parcial | 7 | Verificar capa | src/components/weather/WindyView.tsx |
| 5 | Temperatura | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 6 | Visibilidad | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 7 | Horas de luz diurna | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 8 | Índice geomagnético Kp | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 9 | Pronóstico por horas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 10 | Pronóstico de siete días en Pro | No | 5 | Fase monetización | ROADMAP_COMERCIAL.md |
| 11 | Ventanas meteorológicas recomendadas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 12 | Estado Good to Fly | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 13 | Estado Fly with Care | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 14 | Estado Stay Grounded | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 15 | Explicación del resultado | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 16 | Duración estimada de las condiciones | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 17 | Comparación con límites del dron | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 18 | Configuración de márgenes normales o conservadores | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 19 | Selección de altura operacional | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 20 | Configuración específica para cada ubicación | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 21 | Modelos DJI Neo | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 22 | DJI Mini | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 23 | DJI Air | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 24 | DJI Mavic | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 25 | DJI Avata | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 26 | DJI Inspire | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 27 | Modelos Autel | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 28 | Modelos Potensic | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 29 | Perfiles personalizados | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 30 | Múltiples aeronaves y lugares en Pro | No | 5 | Fase monetización | ROADMAP_COMERCIAL.md |
| 31 | Espacio aéreo controlado FAA | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 32 | Altitudes máximas de las cuadrículas LAANC | No | 9 | Investigar integración oficial | Sin integración identificada |
| 33 | TFR | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 34 | Estadios | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 35 | Áreas de seguridad nacional | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 36 | Parques nacionales | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 37 | Mapa de restricciones | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 38 | Información de aeropuertos internacionales | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 39 | Cobertura adicional publicada para Canadá, Francia, Suiza, Portugal, Brasil, Japón y países nórdicos | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 40 | Alertas de cambios de viento | Parcial | 8 | Probar entrega | src/components/ui/PushNotificationManager.tsx |
| 41 | Widgets de pantalla de inicio | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 42 | Widgets de pantalla bloqueada | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 43 | Live Activities | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 44 | Dynamic Island | No | 3 | Posponer | Sin integración identificada |
| 45 | Apple Watch | No | 3 | Posponer | Sin integración identificada |
| 46 | Complicaciones de reloj | No | 3 | Posponer | Sin integración identificada |
| 47 | Integración con Siri | No | 3 | Posponer | Sin integración identificada |
| 48 | Integración con Shortcuts | No | 3 | Posponer | Sin integración identificada |
| 49 | Creación de un resumen de vuelo con fotos, videos, ruta, altura y meteorología | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 50 | Compartir contenido en Instagram Stories | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |

## Dronecast

| # | Función | Estado | /10 | Decisión | Evidencia inicial |
|---:|---|---|---:|---|---|
| 1 | Pronósticos meteorológicos hiperlocales | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 2 | Actualización frecuente de las condiciones | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 3 | Velocidad del viento | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 4 | Ráfagas de viento | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 5 | Viento a diferentes altitudes | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 6 | Brújula de viento | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 7 | Temperatura | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 8 | Probabilidad de lluvia | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 9 | Probabilidad de nieve | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 10 | Índice geomagnético Kp | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 11 | Pronóstico por horas | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 12 | Pronóstico extendido de siete días en Pro | No | 5 | Fase monetización | ROADMAP_COMERCIAL.md |
| 13 | Informe previo al vuelo | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 14 | Clasificación Good Flying Conditions | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 15 | Clasificación Poor Flying Conditions | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 16 | Indicadores de riesgo por colores | Parcial | 8 | Completar flujo | src/components/log/FlightForm.tsx |
| 17 | Umbrales configurables de viento | Sí | 8 | Mantener | src/components/telemetry/VerticalWindProfile.tsx |
| 18 | Umbrales configurables de ráfagas y precipitación | Parcial | 7 | Verificar capa | src/components/weather/WindyView.tsx |
| 19 | Evaluación de condiciones según límites personalizados | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 20 | Parámetros adaptables al modelo de dron | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 21 | Número estimado de satélites visibles | Sí | 8 | Mantener | src/components/weather/GnssHours.tsx |
| 22 | Selección de constelaciones GPS, GLONASS, Galileo y BeiDou | Sí | 8 | Mantener | src/components/weather/GnssHours.tsx |
| 23 | Mapa de zonas de exclusión de vuelo | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 24 | Zonas aeroportuarias internacionales | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 25 | Zonas geográficas DJI donde corresponda | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 26 | Avisos de restricciones de vuelo | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 27 | Búsqueda mundial de ubicaciones | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 28 | Zonas geográficas UAS y NOTAM en Reino Unido para usuarios Pro, según notas de versión | Parcial | 9 | Ampliar cobertura | src/components/map/InteractiveMapView.tsx |
| 29 | Selección de aeronave | Parcial | 7 | Evaluar alcance | src/components/profile/DroneManager.tsx |
| 30 | Configuración de límites meteorológicos | Sí | 8 | Mantener | src/components/weather/ForecastCards.tsx |
| 31 | Preferencias de seguridad | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 32 | Unidades de viento, incluida escala Beaufort | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 33 | Compatibilidad multilingüe, incluido portugués | Parcial | 6 | Revisar alcance | src/components/ui/LocationSearchSheet.tsx |
| 34 | Aplicación sin publicidad | No | 5 | Fase monetización | ROADMAP_COMERCIAL.md |
| 35 | Suscripción mensual o anual | No | 5 | Fase monetización | ROADMAP_COMERCIAL.md |
| 36 | Pronóstico gratuito limitado a cuatro horas, según preguntas frecuentes oficiales | No | 5 | Fase monetización | ROADMAP_COMERCIAL.md |
