# Hoja de Ruta Comercial y Plan a Futuro · Zefyrio

Documento de referencia para activar la monetización, tiendas móviles y el Perfil Empresa cuando Zefyrio esté validado con pilotos activos.

---

## 1. Modelo de cuentas y prueba gratuita

- **Registro obligatorio** al entrar (cuenta personal en Supabase) para guardar perfil, drones, documentos y bitácora en la nube.
- **Prueba gratuita Pro ilimitada (15 o 30 días):**
  - Durante la prueba, el piloto usa **todas las funciones Pro sin anuncios** (bitácora ilimitada, configuración completa, importador de logs/fotos y Reportes de Misión PDF).
  - Aviso amable en los últimos 3 días antes de vencer la prueba.
- **Al terminar la prueba (si no suscribe Pro):**
  - **Plan Gratis (\$0):** conserva sus datos y acceso a clima de hoy, mapa básico y límite en bitácora/exportación, con **publicidad discreta** (nunca tapando mapa, alertas de seguridad ni botón de despegar).
  - **Piloto Pro (\$4.99 USD/mes o \$39 USD/año · oferta de lanzamiento \$29/año):** quita anuncios, bitácora ilimitada, importador de logs/fotos, configuración avanzada y Reportes de Misión PDF ilimitados.

---

## 2. Perfil Empresa / Operador RPAS (fase futura al crecer la demanda)

**Precio sugerido en Latinoamérica:** desde **\$29 USD/mes** (hasta 5 pilotos/drones, +\$5 USD/mes por piloto adicional) o **\$250–\$600 USD/año** según tamaño de flota. Cobro B2B directo por web/factura (0% comisión de tiendas).

### Funciones diferenciales para empresas
1. **Gestión de flota y roles:** Administrador, Jefe de Operaciones, Piloto y Solo lectura; invitación de pilotos y asignación de aeronaves.
2. **Órdenes de misión desde oficina:** despacho de misiones (cliente, contrato, lugar, dron y piloto) que llegan listas al celular del piloto.
3. **Reportes de Misión PDF marca blanca (White-label):** logo, razón social y NIT/RTN de la empresa del cliente en cada reporte.
4. **Semáforo legal centralizado:** alertas automáticas de vencimiento de licencias, certificados médicos, pólizas RC, matrículas y permisos (AHAC / Aerocivil) para todo el equipo.
5. **Control de baterías y mantenimiento preventivo:** ciclos por batería numerada, horas por dron y alertas de mantenimiento por horas/ciclos.
6. **Analítica y costeo por contrato/cliente:** horas, baterías y jornadas por proyecto para controlar rentabilidad y cotizaciones.
7. **Trazabilidad auditable (HSE / aseguradoras):** registro inmutable de checklists firmados, clima, espacio aéreo e incidentes con exportación mensual en bloque.
8. **Propiedad corporativa del historial:** todos los vuelos, fotos y reportes permanecen en la cuenta de la empresa aunque un piloto cambie de equipo.

---

## 3. Publicación en tiendas (App Store y Google Play)

- **Empaquetado nativo con Capacitor** reutilizando la base actual de Next.js (acceso a GPS nativo, notificaciones push, compras in-app y AdMob).
- **Requisitos obligatorios App Store (Apple):** agregar «Iniciar sesión con Apple» (Regla 4.8, integrado gratis con Supabase Auth) y botón de «Eliminar mi cuenta» en *Mi perfil*.
- **Costos de publicación:** Google Play (\$25 pago único) y Apple App Store (\$99/año).
- **Programa de pequeños negocios:** comisión reducida del 15% en suscripciones dentro de la app.

---

## 4. Próximas mejoras operativas previas (Tanda 3)

- **Carnet de inspección rápida:** acceso en 1 toque a licencia, certificado médico, matrícula y seguro ante autoridad en campo.
- **Control de baterías y mantenimiento** por dron (ciclos y alertas básicas).
- **«Mis spots» favoritos:** guardar puntos habituales de vuelo con notas y salto directo a clima/mapa.
- **Altitud de densidad y punto de rocío visible** (calculados gratis con los datos actuales).
- **Botón de «Contacto y soporte»** en el menú principal para recibir dudas, reportes y solicitudes de empresas desde el día uno.

---

## 5. Expansión internacional #1: México

**Por qué primero México:** mayor volumen de pilotos comerciales de habla hispana (6,578+ drones comerciales registrados en AFAC a junio 2025), fuerte industria de fumigación agrícola con drones (Sinaloa, Jalisco, Michoacán, Bajío) y ciudades de alta elevación donde la altitud de densidad es crítica.

### Fuentes oficiales requeridas antes de lanzar pauta comercial en México (sin depender de OpenAIP)
1. **Regla oficial:** **NOM-107-SCT3-2019** (AFAC) — techo 122 m AGL, radio de **5 millas náuticas (9.26 km)** alrededor de aeródromos controlados y **0.5 MN (~900 m)** en helipuertos.
2. **Aeródromos y helipuertos:** catálogo oficial de la **AFAC** / **SENEAM** (`AD 2` / base de datos de aeródromos civiles de México).
3. **Zonas prohibidas, restringidas y peligrosas:** sección **`ENR 5.1`** del **eAIP México (SENEAM)** (polígonos oficiales con coordenadas y techos).
4. **Áreas Naturales Protegidas (ANP):** capas vectoriales abiertas oficiales de la **CONANP** (GeoJSON / Shapefile público del gobierno de México).
5. **Sitios sensibles / infraestructura crítica:** cárceles, bases militares, presas y centrales de energía (CFE / fuentes públicas + validación).

### Licencias comerciales antes de cobrar suscripciones o publicidad
- Confirmar que las capas de espacio aéreo de los países donde se cobre vengan 100 % de fuentes gubernamentales abiertas (o licencias comerciales vigentes), evitando usar capas no comerciales como OpenAIP en planes pagos.
- Revisar licencias comerciales de APIs de clima y tráfico aéreo (Open-Meteo comercial / Flightradar24 comercial) al activar cobros.
