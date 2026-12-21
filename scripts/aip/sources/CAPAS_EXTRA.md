# Capas extra por país (revisado 2026-12-15)

Paracaidismo, aeromodelismo, parapente/ala delta, radioayudas, obstáculos y uso especial.
Secciones AIP: ENR 4.1 radioayudas · ENR 5.2 zonas militares/ADIZ · ENR 5.3 otras actividades peligrosas · ENR 5.4 obstáculos · ENR 5.5 deporte aéreo y recreo · ENR 5.6 aves. CTR/TMA: ENR 2.1/2.2.

## Brasil — la más completa (DECEA, datos de mapa listos)

GeoServer oficial: `https://geoaisweb.decea.mil.br/geoserver/ICA/ows?service=WFS&version=1.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&typeName=ICA:<capa>`
Copia descargada 2026-12-15 en `br/raw/decea-geoserver/` (196 MB; `opea.geojson` solo pesa 194 MB → no subir a git).

| Capa | Registros | Qué es |
|---|---|---|
| `eac_p` / `eac_r` / `eac_d` | 64 / 366 / 113 | Zonas prohibidas, restringidas, peligrosas (= ENR 5.1, ya en polígonos) |
| dentro de esas zonas | 10 paracaidismo · 32 vuelo libre/parapente/planeador · 8 globos · 1 aeromodelismo · 1 ultraligero | ENR 5.5 dice "Nil": las áreas deportivas están publicadas como SBR |
| `CTR` / `TMA` / `ATZ` / `fiz` | 66 / 62 / 20 / 30 | Espacio controlado alrededor de aeropuertos |
| `vor` / `ndb` / `dme` / `navaids` | 76 / 23 / 173 / 124 | Radioayudas |
| `opea` | 224,975 (7,598 ≥ 100 m) | Obstáculos (edificios, antenas, torres…), actualizado 2026-12-10, con aeródromos afectados |
| `rwydirection` / `runway_v2` | 2,066 / 1,021 | Cabeceras y pistas (para la cuña ZAD de la ICA 100-40) |
| `airport` / `heliport` | 4,519 / 1,641 | Aeródromos y helipuertos del DECEA |
| `zida` (no descargada) | 1 | ADIZ: franja de 80 NM en toda la frontera terrestre (ENR 5.2) |

## México — casi todo "en preparación" (AIP SENEAM, AIRAC 09/25)

| Sección | Estado |
|---|---|
| ENR 4.1 radioayudas | Sí: ~37 VOR/DME/NDB con coordenadas (`mx/raw/mx-enr-4.1_AIRAC0925.pdf`) |
| ENR 5.2 zonas militares | "Información confidencial" |
| ENR 5.3 otros riesgos | Solo volcanes (Bárcena, Ceboruco, Colima, Chichón, Evermann…), con coordenadas (`mx/raw/mx-enr-5.3_AIRAC0925.pdf`) |
| ENR 5.4 obstáculos | "En preparación" (desde 2005) |
| ENR 5.5 deporte y recreo | "En preparación" (desde 2005) → no hay zonas oficiales de paracaidismo/parapente/aeromodelismo |
| ENR 5.6 aves | "En preparación" |
| ENR 2.1 CTR/TMA | Sí, en PDF (`mx/raw/mx-enr-2.1_AIRAC0925.pdf`) |

## Honduras — parcial (eAIP AHAC/COCESNA, AIRAC 2026-11-26)

Páginas guardadas en `hn/raw/`.

| Sección | Estado |
|---|---|
| ENR 4.1 radioayudas | Sí, 5 estaciones con coordenadas |
| ENR 5.2 | ADIZ, sin coordenadas en el texto |
| ENR 5.3 | NIL |
| ENR 5.4 obstáculos | Sí, ~35 con coordenadas (≥ 100 m) |
| ENR 5.5 deporte y recreo | NIL |
| ENR 5.6 aves | Texto de migración (ago–may), sin polígonos |
| ENR 2.1 / 2.2 CTR, TMA, ATZ | Sí, con coordenadas |

## Colombia — la app usa OpenAIP para estas capas; hay fuente oficial mejor

Hoy `public/data/navaids.geojson` (61), `obstaculos.geojson` (56) y `hang_gliding.geojson` (9) son copia de **OpenAIP (enero 2025, licencia no comercial)**.
Servicios públicos de la Aerocivil (`https://services7.arcgis.com/oJtolNh5k8HxCVtB/arcgis/rest/services/`):

| Servicio | Registros | Uso en la app hoy |
|---|---|---|
| `UAS_WEBLAYER/90` AVIACIÓN_DEPORTIVA | 37 (29 parapente, 7 paramotor/paratrike, 1 paracaidismo) | Sí (ya se usa) |
| `UAS_WEBLAYER/100` INFRAESTRUCTURA_AERONAUTICA | 18 estaciones | **No** |
| `VOR/FeatureServer/0` | 51 | **No** (reemplazaría navaids de OpenAIP) |
| `ILS/FeatureServer/0` | 49 | **No** |
| `RADARES/FeatureServer/0` | 16 | **No** |
| `Registro_único_Nacional_de_Áreas_Protegidas_/0` (RUNAP) | 1,837 | **No** (Colombia no tiene capa de áreas protegidas; HN/MX/BR sí) |
| `parques_nacionales_naturales_de_colombia/0` | 58 | **No** |

Obstáculos oficiales de Colombia: no se encontró capa pública; siguen los de OpenAIP.
