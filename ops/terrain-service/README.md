# Elevation service for Honduras and Colombia

This Easypanel Compose service loads Mapzen Terrain Tiles' 1 arc-second HGT data for the Colombia and Honduras bounding boxes into a persistent Docker volume. OpenTopoData serves the local tiles as `/v1/mapzen`; Caddy protects that endpoint with `X-Terrain-Token`.

The data loader can download up to 377 one-degree tiles. It skips sea tiles that are absent from the source bucket. First deployment therefore needs time and bandwidth to populate the regional volume. The API process is limited to 768 MB RAM and 0.75 CPU; the gateway is limited to 128 MB RAM and 0.20 CPU.

## Easypanel setup

1. Set the Git source to `Cesar-Matta/zefyrio-platform`, branch `master`, Compose path `ops/terrain-service/compose.yaml`.
2. Add a random `TERRAIN_API_TOKEN` in the Compose service environment. Do not commit the value.
3. Set the Compose service domain to route to `terrain-gateway` on port `80`.
4. After the loader completes, check `/v1/mapzen?locations=14.08,-87.21|4.71,-74.07` with the `X-Terrain-Token` header. Both locations must return numeric elevations.
5. Set the same endpoint in the Zefyrio app with `OPENTOPO_API_BASE_URL` and set `OPENTOPO_DATASET_ID=mapzen` plus the same `OPENTOPO_API_TOKEN`.

The terrain samples are computed at request time. The service does not store or cache mission requests. The HGT tiles are the preloaded reference terrain model, not per-flight telemetry or generated mission data.

## Data source and limitations

Mapzen Terrain Tiles provides 1 arc-second grid spacing (about 30 m at the equator), though some source areas are interpolated from coarser datasets. It is suitable for contextual terrain visualization and planning support. It is not an obstacle database, surveyed aeronautical terrain, or a clearance guarantee.

Source: [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). Follow the dataset attribution instructions at [Tilezen Joerd](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
