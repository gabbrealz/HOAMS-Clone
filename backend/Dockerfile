# ==========================================
# 1. Build Stage
# ==========================================
FROM python:3.12-slim AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements/base.txt .

RUN pip install --upgrade pip && \
    pip install --no-cache-dir --prefix=/install -r base.txt

# ==========================================
# 2. Runtime Stage
# ==========================================
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_SETTINGS_MODULE=config.settings.prod

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    netcat-openbsd \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /install /usr/local
COPY . /app/

# Strip Windows CRLF so the shell script runs, then make it executable
RUN sed -i 's/\r$//' /app/docker-entrypoint.sh && \
    chmod +x /app/docker-entrypoint.sh

RUN adduser --disabled-password --gecos "" django-user && \
    chown -R django-user:django-user /app

USER django-user

# Migrates, ensures the admin exists, then starts Gunicorn on Render's $PORT
CMD ["sh", "/app/docker-entrypoint.sh"]