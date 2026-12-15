# Plan de Implementación · Zefyrio «Hábito Diario» (Estilo Apple Premium)

> **Objetivo:** Convertir a Zefyrio en la herramienta que todo piloto de drones en Latinoamérica abre **todos los días** — desde el café de la mañana hasta la entrega del reporte al cliente — manteniendo el diseño limpio, táctil y a pantalla completa estilo **Apple HIG (iOS Weather / Wallet / Fitness)**.

---

## Principios de diseño (Apple Premium)

- **Pantallas limpias, cero saturación:** la vista principal conserva su simplicidad; cada herramienta abre en una hoja a pantalla completa de arriba hacia abajo (`fullScreen`) con cabecera translúcida, tipografía jerárquica y tarjetas redondeadas (`22–24px`).
- **Offline-first y rápido en campo:** todo funciona y se consulta al instante incluso con mala señal (caché local + sincronización automática en Supabase).
- **Cero costos por consulta externa:** todos los cálculos (altitud de densidad, punto de rocío, autonomía estimada, cotizaciones, ciclos de batería, medallas y PDFs) corren **100% gratis** en el dispositivo y en nuestra infraestructura actual.

---

## Fases de implementación y criterios de aceptación

### Fase 1 · «Carnet de Inspección» (Apple Wallet en 1 toque)
*Resuelve el momento de tensión cuando policía, seguridad o autoridad (AHAC / Aerocivil) solicita papeles en campo.*
- **Qué se construye:**
  - Acceso directo **«Carnet de Inspección»** en el menú principal y en Mi Perfil.
  - Vista a pantalla completa estilo **Apple Wallet** (tarjetas apiladas tocables):
    1. **Piloto:** foto, nombre, documento, país/ciudad, licencia RPAS y semáforo de vigencia.
    2. **Certificado médico y seguro RC:** número, vencimiento y botón para abrir el escaneo/PDF en 1 toque.
    3. **Aeronave activa:** foto del dron, modelo, serie, matrícula y vencimiento.
  - Disponible **sin internet** gracias a la caché local del dispositivo.
- **Criterio de aceptación:** en móvil `390×844` abre a pantalla completa en <1 s, muestra licencia + médico + seguro + matrícula con semáforo de vigencia (vigente / por vencer / vencido) y permite abrir los escaneos adjuntos.

---

### Fase 2 · Altitud de Densidad, Punto de Rocío y Autonomía Real
*Responde antes de salir de casa: «¿cuánto me va a rendir cada batería hoy y se me va a empañar la lente?»*
- **Qué se construye:**
  - **Punto de rocío (Dew Point) visible** y alerta de condensación/empañamiento en cámara y hélices (cuando `Temp - Rocío <= 2.5 °C`) dentro de la ficha animada de **Condiciones**.
  - **Altitud de densidad (Density Altitude)** calculada con elevación del terreno + temperatura + presión, con impacto claro para ciudades altas (ej. Tegucigalpa, Bogotá, Quito, CDMX).
  - **Estimador rápido de autonomía real** por batería (ajustando los minutos nominales de tu dron habitual según viento en altura y altitud de densidad).
- **Criterio de aceptación:** valores reales calculados sin inventar datos (si falta un dato se indica explícitamente), reflejados en las unidades del piloto (`°C/°F`, `ft/m`, `kt/km/h`), con alerta visual clara cuando hay riesgo de condensación o pérdida de sustentación.

---

### Fase 3 · Control de Baterías LiPo y Mantenimiento Preventivo
*Protege el componente más caro y delicado del dron (\$150–\$300 por batería).*
- **Qué se construye:**
  - Nueva sección **«Baterías y mantenimiento»** dentro de **Mis drones** (almacenada en `pilot_profiles.settings` / nube sin migración obligatoria).
  - Registro de baterías numeradas por dron (`B1`, `B2`, `B3`…) con:
    - Ciclos acumulados + barra de salud visual estilo Apple Battery.
    - Fecha de último uso/carga + alerta automática de **«Lleva X días cargada / sin usar — pasar a almacenamiento»**.
    - Incremento rápido de ciclo al guardar un vuelo en Bitácora.
  - Recordatorios de mantenimiento por horas acumuladas del dron (hélices cada 50 h, revisión general cada 100 h).
- **Criterio de aceptación:** agregar, editar y sumar ciclos a baterías por dron en 1 toque; alertas visibles en Perfil y en Bitácora cuando una batería necesita almacenamiento o mantenimiento.

---

### Fase 4 · «Mis Spots» Favoritos + Briefing Matutino Automático
*Crea el hábito diario automático: el piloto abre Zefyrio cada mañana.*
- **Qué se construye:**
  - **«Mis spots»** (aprovechando la tabla existente `favorite_locations` en Supabase + caché local):
    - Guardar cualquier ubicación (GPS actual o buscada) con nombre y notas de campo (cables, permisos, parqueo, mejor hora de luz).
    - Tarjeta de **semáforo en vivo de tus spots** para saltar en 1 toque a su clima y mapa.
  - **Notificación diaria matutina (Web Push):**
    - Activable desde Alertas con hora preferida (ej. 06:30 a.m.): resume en 1 línea la mejor ventana del día, viento máximo, Kp y Golden Hour en tu ubicación/spot principal.
- **Criterio de aceptación:** guardar/editar/borrar spots sincronizados en la nube, saltar al clima/mapa de cualquier spot en 1 toque, y configurar el resumen matutino desde el menú de alertas.

---

### Fase 5 · «Pasaporte de Piloto» (Orgullo estilo Strava / Flighty)
*Fidelización emocional: ningún piloto quiere dejar de registrar un vuelo ni perder su historial.*
- **Qué se construye:**
  - Vista **«Pasaporte»** en Bitácora → Totales / Mapa:
    - Conteo de **ciudades, departamentos y países** donde has volado.
    - **Medallas e hitos desbloqueables** (Primer vuelo, 10 h, 25 h, 50 h, 100 h, 5 lugares, 10 lugares, Racha activa).
    - **Tarjeta visual premium compartible** (formato vertical 9:16 para historias de Instagram/WhatsApp con logo de Zefyrio, horas, lugares y mapa de puntos).
- **Criterio de aceptación:** medallas calculadas 100% con vuelos reales, exportación/compartición limpia sin errores en móvil y diseño estilo Apple Fitness.

---

### Fase 6 · Cotizador Rápido + Control de Ingresos de Misiones
*Convierte a Zefyrio en la oficina completa del piloto comercial/freelancer.*
- **Qué se construye:**
  - **Cotizador rápido de misión** (en Bitácora):
    - Calcula precio sugerido con: horas en campo, número de baterías, viáticos/traslado, tipo de servicio (inspección, fotogrametría, audiovisual) y edición.
    - Genera **Cotización PDF profesional** con los datos del piloto y el cliente.
    - Botón **«Convertir en Misión»** que precarga cliente, contrato y alcance directo en el flujo de Bitácora (Pre-vuelo → Vuelo → Post-vuelo → Reporte de Misión PDF).
  - **Resumen de ingresos mensuales** en Analítica (privado solo para el piloto).
- **Criterio de aceptación:** crear cotización en <30 s, exportar PDF limpio en móvil (`@media print`), convertir a misión sin reescribir datos y ver el total facturado por mes.

---

## Análisis real de costos para César

### 1. ¿Cuánto te cuesta **crear** todas estas 6 fases?
- **\$0 USD en dinero adicional** — es **solo tiempo** de desarrollo aquí.
- No requiere comprar ninguna API de pago, ni licencias nuevas, ni herramientas externas.

### 2. ¿Cuánto te cuesta cuando los pilotos **empiecen a usarlas**?

| Escala de pilotos activos | Vercel (Web/API) | Supabase (BD + Fotos + Auth) | Correos OTP (Resend) | Notificaciones Push | **Costo total / mes** |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **0 – 500 pilotos/mes** *(lanzamiento)* | \$0 (Hobby) | \$0 (Free: 500 MB BD, 1 GB fotos, 50k MAU) | \$0 (hasta 3.000/mes) | \$0 (Web Push nativo) | **\$0 USD/mes** |
| **500 – 2.500 pilotos/mes** *(crecimiento)* | \$20 (Pro) | \$25 (Pro: 8 GB BD, 100 GB fotos, 100k MAU) | \$0 – \$20 | \$0 | **\$45 – \$65 USD/mes** |
| **2.500 – 10.000 pilotos/mes** *(escala)* | \$20 – \$40 | \$25 – \$45 | \$20 | \$0 | **\$65 – \$105 USD/mes** |

### Notas clave de rentabilidad
- **Punto de equilibrio bajísimo:** si pasas a los planes pagos (\$45/mes en total), se cubren con **apenas 10 pilotos Pro (\$4.99/mes)** o **2 Empresas (\$29/mes)**.
- **Lo único opcional de pago aparte:**
  - **Flightradar24 Explorer (\$9/mes):** solo si decides ampliar tráfico ADS-B en Latinoamérica.
  - **Tiendas móviles (solo cuando decidas publicar app nativa):** Google Play \$25 pago único + Apple App Store \$99/año.
  - **OpenAIP comercial:** consultar licencia comercial con OpenAIP antes de cobrar dinero por la app (o apoyarse solo en capas oficiales de gobiernos).
