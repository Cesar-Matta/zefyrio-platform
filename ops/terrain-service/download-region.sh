#!/bin/sh
set -eu

download_box() {
  south="$1" north="$2" west="$3" east="$4"
  lat="$south"
  while [ "$lat" -le "$north" ]; do
    if [ "$lat" -ge 0 ]; then lat_prefix=N; else lat_prefix=S; fi
    lat_abs=$((lat < 0 ? -lat : lat))
    lat_dir=$(printf '%s%02d' "$lat_prefix" "$lat_abs")
    lon="$west"
    while [ "$lon" -le "$east" ]; do
      if [ "$lon" -ge 0 ]; then lon_prefix=E; else lon_prefix=W; fi
      lon_abs=$((lon < 0 ? -lon : lon))
      tile=$(printf '%s%02d%s%03d' "$lat_prefix" "$lat_abs" "$lon_prefix" "$lon_abs")
      dest="/data/mapzen/$tile.hgt"
      if [ ! -s "$dest" ]; then
        tmp="$dest.gz.part"
        code=$(curl -sS -L --retry 3 --retry-all-errors -o "$tmp" -w '%{http_code}' "https://s3.amazonaws.com/elevation-tiles-prod/skadi/$lat_dir/$tile.hgt.gz") || { rm -f "$tmp"; exit 1; }
        if [ "$code" = 200 ]; then
          gzip -dc "$tmp" > "$dest"
          rm -f "$tmp"
        elif [ "$code" = 404 ]; then
          rm -f "$tmp"
        else
          rm -f "$tmp"
          echo "Unexpected response $code for $tile" >&2
          exit 1
        fi
      fi
      lon=$((lon + 1))
    done
    lat=$((lat + 1))
  done
}

mkdir -p /data/mapzen
download_box -5 13 -83 -66
download_box 12 16 -90 -84
find /data/mapzen -name '*.hgt' -size 0 -delete
test -n "$(find /data/mapzen -name '*.hgt' -type f -print -quit)"
echo "Terrain tiles ready: $(find /data/mapzen -name '*.hgt' -type f | wc -l)"
