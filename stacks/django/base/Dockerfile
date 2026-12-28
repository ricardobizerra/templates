FROM python:3.13-slim

WORKDIR /app
RUN pip install --no-cache-dir uv
COPY pyproject.toml ./
RUN uv sync --no-dev
COPY . .
EXPOSE 3333
CMD ["uv", "run", "gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:3333"]
