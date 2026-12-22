FROM python:3.11.10-slim-bookworm AS builder
RUN apt-get update && apt-get install -y --no-install-recommends gcc python3.11-dev git ca-certificates && rm -rf /var/lib/apt/lists/*
RUN git clone --depth 1 --branch v1.10.0 https://github.com/ajnisbet/opentopodata.git /src
WORKDIR /src
RUN pip wheel --no-cache-dir --wheel-dir=/wheels uwsgi==2.0.28 regex==2024.11.6 && pip wheel --no-cache-dir --wheel-dir=/wheels -r requirements.txt

FROM python:3.11.10-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends inotify-tools nginx memcached supervisor ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=builder /src /app
COPY --from=builder /wheels /wheels
WORKDIR /app
RUN pip install --no-cache-dir --no-index --find-links=/wheels uwsgi regex -r requirements.txt && rm -rf /wheels && cp /app/docker/nginx.conf /etc/nginx/conf.d/nginx.conf && cp /app/docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY config.yaml /app/config.yaml
ENV CONFIG_PATH=/app/config.yaml GDAL_DISABLE_READDIR_ON_OPEN=TRUE GDAL_CACHEMAX=256 N_UWSGI_THREADS=2
EXPOSE 5000
CMD ["sh", "/app/docker/run.sh"]
