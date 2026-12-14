-- Migration 0005 — Drone performance and the pilot's own wind limits.
-- Range circles on the map need flight time, speed and radio range; the
-- GO / NO-GO and the "best hours" use each drone's own wind limits when set
-- (NULL = the app's default limits). Safe to run more than once.

ALTER TABLE public.drones
  ADD COLUMN IF NOT EXISTS flight_time_min  INTEGER      CHECK (flight_time_min  IS NULL OR flight_time_min  BETWEEN 1 AND 300),
  ADD COLUMN IF NOT EXISTS cruise_speed_kmh NUMERIC(5,1) CHECK (cruise_speed_kmh IS NULL OR cruise_speed_kmh BETWEEN 1 AND 300),
  ADD COLUMN IF NOT EXISTS radio_range_km   NUMERIC(5,1) CHECK (radio_range_km   IS NULL OR radio_range_km   BETWEEN 0.1 AND 200),
  ADD COLUMN IF NOT EXISTS max_gust_kmh     NUMERIC(5,1) CHECK (max_gust_kmh     IS NULL OR max_gust_kmh     BETWEEN 5 AND 150),
  ADD COLUMN IF NOT EXISTS max_wind120_kmh  NUMERIC(5,1) CHECK (max_wind120_kmh  IS NULL OR max_wind120_kmh  BETWEEN 5 AND 150);
