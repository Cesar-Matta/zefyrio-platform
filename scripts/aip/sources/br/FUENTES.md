# Brasil — fuentes oficiales descargadas el 2026-12-15

| Archivo (raw/) | Qué es | Fuente |
|---|---|---|
| `br-enr-5.1_AMDT23-2026_2026-11-26.html` | ENR 5.1 Áreas prohibidas (SBP, 65), restringidas (SBR, 367) y peligrosas (SBD, 113) | DECEA eAIP, AMDT 23/2026, vigente 26-NOV-2026: https://aisweb.decea.mil.br/eaip/ (carpeta `A 23-2026_2026_11_26/eAIP/ENR 5.1-pt-BR.html`). Próxima: AMDT 24-25/2026, vigente 24-DIC-2026. |
| `anac-publicos_2026-12-15.csv` | 496 aeródromos públicos (465 Cadastrado, 31 Interditado), con coordenadas | ANAC datos abiertos: https://sistemas.anac.gov.br/dadosabertos/Aerodromos/ |
| `anac-privados_2026-12-15.csv` | 3,968 aeródromos privados, con coordenadas y designación de pista (rumbo) | ídem, `Aeródromos Privados/Lista de aeródromos privados/Aerodromos Privados/` |
| `anac-helipontos_2026-12-15.csv` | 1,629 helipuertos privados, con coordenadas | ídem, `.../Heliponto/` |
| `anac-helidecks_2026-12-15.csv` | 209 helidecks (plataformas y barcos), **sin coordenadas** | ídem, `.../Helideck/` |
| `anac-pistas_2024-01-05.csv` | Pistas de aeródromos públicos (rumbos), edición 2024-01-05, sin cabecera | ídem, `Aeródromos Públicos/Pistas de Pouso e Decolagem/` |
| `ICA-100-40_2026.pdf` | Norma DECEA de drones, en vigor desde 01-JUL-2026 (Portaria DECEA nº 2.094/DNOR8) | https://publicacoes.decea.mil.br/publicacao/ica-100-40 |
| `shp_cnuc_2025_08.zip` (46 MB) | 3,122 Unidades de Conservación (CNUC/MMA), polígonos ago-2025, SIRGAS 2000, licencia CC-BY: 1,021 Protección Integral y 2,101 Uso Sostenible; 999 federales, 1,342 estatales y 781 municipales | https://dados.mma.gov.br/dataset/unidadesdeconservacao |

## Regla de distancias (ICA 100-40/2026, Art. 14 y 15, figuras 2 a 5)

La altura máxima permitida **baja al acercarse** (no es un círculo fijo). Distancias desde el aeródromo.

**Aeropuertos — ZEA (alrededor):**

| Sector | Altura máx. | Operación estándar¹ (IFR y VFR) | Especial² (IFR) / especial³ y en torno a estructura⁴ (VFR) |
|---|---|---|---|
| A | 0 ft (prohibido) | 0 – 1740 m | 0 – 1130 m |
| B | 100 ft | > 1740 m | > 1130 m |
| C | 200 ft | > 2350 m | > 1740 m |
| D | 300 ft | > 2960 m | > 2350 m |
| E | 400 ft | > 3570 m | > 2960 m |

**Aeropuertos — ZAD (aproximación: cuña de ±20° desde cada cabecera, a lo largo del eje de pista):**

| Sector | Altura máx. | Operación estándar¹ | Especial / estructura |
|---|---|---|---|
| F | 0 ft | 0 – 3550 m | 0 – 1700 m |
| G | 100 ft | > 3550 m | > 1700 m |
| H | 200 ft | > 4480 m | > 2630 m |
| I | 300 ft | > 5400 m | > 3550 m |
| J | 400 ft | > 6320 m | > 4480 m |

**Helipuertos — ZEH:**

| Sector | Altura máx. | IFR¹ | IFR² y VFR³⁴ |
|---|---|---|---|
| A | 0 ft | 0 – 1740 m | 0 – 1130 m |
| B | 100 ft | > 1740 m | > 1130 m |
| C | 200 ft | > 2350 m | > 1740 m |
| D | 300 ft | > 2960 m | > 2350 m |
| E | 400 ft | > 3570 m | > 2960 m |

¹ Estándar, aerolevantamiento, aeroagrícola, atípica y recreativa. ² Aérea especial y en torno a estructura. ³ (aeropuertos) Aérea especial; (helipuertos) estándar, aerolevantamiento, aeroagrícola, atípica, recreativa y aérea especial. ⁴ En torno a estructura: mantenerse a 500 m (aeropuertos) / 200 m (helipuertos) como mínimo.

Otras reglas: Art. 19 §4 — todo dron, **incluido el de menos de 250 g**, necesita autorización (SARPAS). Art. 13 — FRZ en "áreas de seguridad" (refinerías, plataformas, cárceles, áreas militares, sedes de gobierno, centrales, subestaciones y líneas, redes de agua y gas, represas, radares): sus límites se publican por producto AIS (Art. 16), no hay radio fijo.
