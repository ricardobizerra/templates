# Observability Module

Enabled via `--modules observability`.

Includes:
- Prometheus metrics scraping (`ops/prometheus/prometheus.yml`)
- Grafana Tempo OTel collector (`ops/tempo/tempo.yml`)
- Grafana UI (`docker compose --profile observability up -d`)
- Bugsink/Sentry DSN configuration via `SENTRY_DSN` environment variable
